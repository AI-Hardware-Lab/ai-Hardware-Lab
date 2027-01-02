'use strict';
// Dependency-free offline smoke check for the lab-next/directory prototype.
// Requires Node.js 24+ and an installed Edge/Chrome (override with PULSE_BROWSER).
// Optional: PULSE_SCREEN_DIR=<dir> saves fold and full-page PNG previews.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const PAGE = path.join(__dirname, 'index.html');
const TRY_PAGE = path.join(__dirname, '..', 'index.html');
const DIR_URL = pathToFileURL(PAGE).href;
const VIEWPORTS = [
  { width: 1366, height: 768, mobile: false },
  { width: 390, height: 844, mobile: true },
];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function findBrowser() {
  const list = [
    process.env.PULSE_BROWSER,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return list.find(candidate => fs.existsSync(candidate));
}

class Client {
  constructor(ws) {
    this.ws = ws;
    this.seq = 0;
    this.pending = new Map();
    this.waiters = [];
    this.listeners = new Map();
    ws.addEventListener('message', event => {
      const msg = JSON.parse(typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8'));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(`${entry.method}: ${msg.error.message}`));
        else entry.resolve(msg.result);
        return;
      }
      const listeners = this.listeners.get(msg.method);
      if (listeners) for (const fn of [...listeners]) fn(msg.params);
      for (const waiter of [...this.waiters]) {
        if (waiter.method === msg.method) {
          clearTimeout(waiter.timer);
          this.waiters.splice(this.waiters.indexOf(waiter), 1);
          waiter.resolve(msg.params);
        }
      }
    });
    ws.addEventListener('close', () => {
      for (const entry of this.pending.values()) entry.reject(new Error('CDP closed'));
      this.pending.clear();
    });
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
  }
  once(method, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const waiter = { method, resolve, timer: null };
      waiter.timer = setTimeout(() => {
        this.waiters.splice(this.waiters.indexOf(waiter), 1);
        reject(new Error(`Timed out waiting for ${method}`));
      }, timeout);
      this.waiters.push(waiter);
    });
  }
  async evaluate(expression) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description || exceptionDetails.text || 'Runtime.evaluate failed');
    }
    return result.value;
  }
  async navigate(url) {
    const loaded = this.once('Page.loadEventFired');
    await this.send('Page.navigate', { url });
    await loaded;
    await delay(80);
  }
  async press(key, code, vk, text) {
    const base = { key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    if (text) {
      await this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text, unmodifiedText: text });
    } else {
      await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
    }
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await delay(60);
  }
  async active() {
    return this.evaluate(`(() => {
      const el = document.activeElement;
      if (!el) return null;
      return { tag: el.tagName, href: el.getAttribute('href'), cls: String(el.className || ''), text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40) };
    })()`);
  }
}

async function launchBrowser() {
  const browserPath = findBrowser();
  if (!browserPath) throw new Error('No Edge/Chrome found. Set PULSE_BROWSER to a Chromium-based browser executable.');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulselab-directory-'));
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--hide-scrollbars',
    '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank',
  ];
  const child = spawn(browserPath, args, { stdio: 'ignore' });
  const portFile = path.join(userDataDir, 'DevToolsActivePort');
  let port = 0;
  const started = Date.now();
  while (Date.now() - started < 15000) {
    if (fs.existsSync(portFile)) {
      const first = fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0];
      if (Number(first) > 0) { port = Number(first); break; }
    }
    // Windows 上的 Edge 启动器可能先以 0 退出，实际浏览器稍后才写端口文件。
    // 保留 15 秒上限，只有实际收到端口并连上目标页面才继续验收。
    if (child.exitCode !== null && child.exitCode !== 0) throw new Error(`Browser exited early with code ${child.exitCode}`);
    await delay(60);
  }
  if (!port) { child.kill(); throw new Error('Browser did not expose a DevTools port in time'); }
  let pageTarget = null;
  for (let i = 0; i < 80 && !pageTarget; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      pageTarget = list.find(target => target.type === 'page');
    } catch { /* browser still starting */ }
    if (!pageTarget) await delay(60);
  }
  if (!pageTarget) { child.kill(); throw new Error('No page target available'); }
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('CDP WebSocket failed to open')), { once: true });
  });
  return { child, userDataDir, client: new Client(ws), ws };
}

async function stopBrowser(proc, ws, userDataDir) {
  try { await Promise.race([proc.client.send('Browser.close'), delay(1000)]); } catch { /* already closing */ }
  try { ws.close(); } catch { /* ignore */ }
  await Promise.race([
    proc.child.exitCode !== null ? Promise.resolve() : new Promise(resolve => proc.child.once('exit', resolve)),
    delay(2500),
  ]);
  if (proc.child.exitCode === null) { try { proc.child.kill(); } catch { /* ignore */ } }
  await delay(200);
  try { fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 }); } catch { /* best-effort temp cleanup */ }
}

async function saveShots(client, width) {
  const dir = process.env.PULSE_SCREEN_DIR;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  const fold = await client.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(dir, `directory-${width}-fold.png`), Buffer.from(fold.data, 'base64'));
  const metrics = await client.send('Page.getLayoutMetrics');
  const size = metrics.cssContentSize || metrics.contentSize;
  const full = await client.send('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(size.height), scale: 1 },
  });
  fs.writeFileSync(path.join(dir, `directory-${width}-full.png`), Buffer.from(full.data, 'base64'));
  for (const [name, selector] of [['topics', '#comm-topics'], ['cabling-45', '[data-lesson="4.5"]'], ['troubleshoot-55', '[data-lesson="5.5"]']]) {
    await client.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);
    await delay(80);
    const shot = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(dir, `directory-${width}-${name}.png`), Buffer.from(shot.data, 'base64'));
  }
  await client.evaluate('window.scrollTo(0, 0)');
}

const STRUCTURE = `(() => {
  const $ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const text = el => (el ? el.textContent.replace(/\\s+/g, ' ').trim() : '');
  const anchors = $('a[href]').map(a => a.getAttribute('href'));
  const planned = $('.lesson--planned');
  const topics = $('#comm-topics .topic');
  return {
    title: document.title,
    lang: document.documentElement.lang,
    chapters: $('.chapter').map(el => el.id),
    lessons: $('.lesson').length,
    openIds: $('.lesson--open').map(el => el.dataset.lesson),
    plannedCount: planned.length,
    plannedLinks: planned.reduce((n, el) => n + el.querySelectorAll('a, button, [role="button"], input, select, textarea').length, 0),
    tryTargetCounts: {
      loop: anchors.filter(h => h === '../index.html#loop').length,
      capacitor: anchors.filter(h => h === '../teaching/capacitor.html').length,
      night: anchors.filter(h => h === '../index.html#night').length,
    },
    projectEntries: $('#ch6 .project-entry a[href]').map(a => a.getAttribute('href')),
    nonHashAnchors: [...new Set(anchors.filter(h => !h.startsWith('#')))].sort(),
    hasScriptSrc: $('script[src]').length,
    hasExternalStyles: $('link[rel="stylesheet"], link[rel="preload"]').length,
    mediaSrcs: $('img[src], iframe[src], video[src], audio[src], source[src]').length,
    topicTitles: topics.map(el => text(el.querySelector('h4'))),
    topicChecks: topics.map(el => ({
      title: text(el.querySelector('h4')),
      has45: text(el).includes('4.5 布线练习'),
      has55: text(el).includes('5.5 排故练习'),
      hasPlanned: !!el.querySelector('.status--planned'),
      interactive: el.querySelectorAll('a, button, [role="button"]').length,
    })),
    flag45: text(document.querySelector('[data-lesson="4.5"] .lesson-flag')),
    flag55: text(document.querySelector('[data-lesson="5.5"] .lesson-flag')),
    text: text(document.querySelector('main')),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    local: localStorage.length,
    cookie: document.cookie,
  };
})()`;

(async () => {
  const missingTarget = !fs.existsSync(TRY_PAGE);
  const proc = await launchBrowser();
  const { client } = proc;
  try {
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Network.enable');
    const errors = [];
    const requests = [];
    client.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description || e.exceptionDetails.text || 'exception'));
    client.on('Log.entryAdded', e => { if (e.entry.level === 'error') errors.push(e.entry.text); });
    client.on('Network.requestWillBeSent', e => requests.push(e.request.url));
    await client.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

    for (const viewport of VIEWPORTS) {
      const { width, height, mobile } = viewport;
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await client.navigate(DIR_URL);

      const info = await client.evaluate(STRUCTURE);
      assert.equal(info.title, 'PulseLab 新硬件实验室 · 六章学习目录');
      assert.equal(info.lang, 'zh-CN');
      assert.deepEqual(info.chapters, ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6']);
      assert.equal(info.lessons, 37);
      assert.equal(info.plannedCount, 22);
      assert.deepEqual(info.openIds, ['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7', '2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '3.1', '3.2']);
      assert.equal(info.plannedLinks, 0, 'planned lessons must not expose links or buttons');
      assert.deepEqual(info.tryTargetCounts, { loop: 2, capacitor: 2, night: 2 });
      assert.deepEqual(info.projectEntries, ['../projects/navigation/index.html']);
      const chapter = Array.from({length: 8}, (_,i) => '../chapter1/index.html#' + (i+1));
      assert.deepEqual(info.nonHashAnchors, [...chapter, '../chapter2/index.html#check', '../chapter2/index.html#divider', '../chapter2/index.html#drive', '../chapter2/index.html#exam', '../chapter2/index.html#filter', '../chapter2/index.html#light', '../chapter2/index.html#pulls', '../chapter2/index.html#reading', '../chapter3/power/index.html', '../chapter3/requirements/index.html', '../chapter3/system/index.html', '../index.html#loop', '../index.html#night', '../projects/navigation/index.html', '../teaching/capacitor.html', '../teaching/first-light/index.html']);
      assert.equal(info.hasScriptSrc, 0);
      assert.equal(info.hasExternalStyles, 0);
      assert.equal(info.mediaSrcs, 0);
      assert.deepEqual(info.topicTitles, ['UART、I²C、SPI', 'RS-485', 'CAN']);
      assert.equal(info.topicChecks.length, 3);
      for (const topic of info.topicChecks) {
        assert.equal(topic.has45, true, `${topic.title} needs 4.5 cabling exercise`);
        assert.equal(topic.has55, true, `${topic.title} needs 5.5 troubleshooting exercise`);
        assert.equal(topic.hasPlanned, true, `${topic.title} must be planned`);
        assert.equal(topic.interactive, 0, `${topic.title} must not be clickable`);
      }
      assert.match(info.flag45, /RS-485.*CAN/);
      assert.match(info.flag45, /物理端点.*终端.*支线/);
      assert.match(info.flag55, /RS-485.*发送使能.*差分波形/);
      assert.match(info.flag55, /CAN.*收发器模式.*终端.*位时序.*应答/);
      assert.match(info.text, /含通信布线练习（规划）/);
      assert.match(info.text, /含通信排故练习（规划）/);
      assert.ok(info.overflow <= 0, `horizontal overflow ${info.overflow}px at ${width}px`);
      assert.equal(info.local, 0);
      assert.equal(info.cookie, '');

      const fold = await client.evaluate(`(() => {
        const rect = el => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), height: Math.round(r.height) }; };
        const cards = [...document.querySelectorAll('.try-card')].map(card => ({
          title: card.querySelector('h3')?.textContent.trim(),
          desc: card.querySelector('.try-desc')?.textContent.replace(/\\s+/g, ' ').trim(),
          flag: card.querySelector('.try-flag')?.textContent.trim(),
          href: card.querySelector('a')?.getAttribute('href'),
          rect: rect(card),
          visible: (() => { const r = card.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth; })(),
          buttonHeight: Math.round(card.querySelector('.btn').getBoundingClientRect().height),
        }));
        return { cards, vh: window.innerHeight, vw: window.innerWidth };
      })()`);
      assert.deepEqual(fold.cards.map(card => card.title), ['认识电阻', '自动夜灯']);
      assert.deepEqual(fold.cards.map(card => card.href), ['../index.html#loop', '../index.html#night']);
      assert.equal(fold.cards[0].flag, '有基础从这里开始');
      assert.match(fold.cards[0].desc, /练什么.*抽掉回线.*对调表笔/);
      assert.match(fold.cards[1].desc, /练什么.*1\.40\s*V.*1\.80\s*V.*回差/);
      for (const card of fold.cards) {
        assert.ok(card.buttonHeight >= 44, `button too short (${card.buttonHeight}px) for ${card.title}`);
        assert.equal(card.visible, true, `${card.title} card should be fully visible in the first screen at ${width}x${height}; rect=${JSON.stringify(card.rect)} vh=${fold.vh}`);
      }
      await saveShots(client, width);

      // Keyboard: skip link -> ... -> 1.1 link, activate with Enter, land on the sample's #loop.
      await client.navigate(DIR_URL);
      let firstFocus = null;
      let focused = null;
      for (let i = 0; i < 12; i++) {
        await client.press('Tab', 'Tab', 9);
        focused = await client.active();
        if (i === 0) {
          firstFocus = focused;
          assert.equal(focused.cls, 'skip-link', 'first Tab stop should be the skip link');
        }
        if (focused?.href === '../index.html#loop') break;
      }
      assert.equal(focused?.href, '../index.html#loop', `keyboard should reach the 1.1 link; last focus=${JSON.stringify(focused)}`);
      assert.equal(firstFocus?.cls, 'skip-link');
      if (missingTarget) {
        console.log(`SKIP ${width}px link navigation: ../index.html is not present (P-START-01 not merged in this checkout)`);
      } else {
        const loaded = client.once('Page.loadEventFired');
        await client.press('Enter', 'Enter', 13, '\r');
        await loaded;
        await delay(80);
        const landed = await client.evaluate(`({ href: location.href, hash: location.hash, title: document.querySelector('#title')?.textContent || '', h1: document.querySelector('#title')?.textContent || document.title })`);
        assert.ok(landed.href.endsWith('/lab-next/index.html#loop'), `Enter on 1.1 should open ../index.html#loop, got ${landed.href}`);
        assert.equal(landed.hash, '#loop');
        assert.match(landed.title + landed.h1, /电阻/);

        await client.navigate(DIR_URL);
        focused = null;
        for (let i = 0; i < 12; i++) {
          await client.press('Tab', 'Tab', 9);
          focused = await client.active();
          if (focused?.href === '../index.html#night') break;
        }
        assert.equal(focused?.href, '../index.html#night', `keyboard should reach the 2.6 link; last focus=${JSON.stringify(focused)}`);
        const loadedNight = client.once('Page.loadEventFired');
        await client.press('Enter', 'Enter', 13, '\r');
        await loadedNight;
        await delay(80);
        const landedNight = await client.evaluate(`({ href: location.href, hash: location.hash, title: document.querySelector('#title')?.textContent || '' })`);
        assert.ok(landedNight.href.endsWith('/lab-next/index.html#night'), `Enter on 2.6 should open ../index.html#night, got ${landedNight.href}`);
        assert.equal(landedNight.hash, '#night');
        assert.match(landedNight.title, /天暗了|自动夜灯|灯为什么/);
      }

      assert.deepEqual(errors, [], `page errors at ${width}px: ${errors.join(' | ')}`);
      assert.equal(requests.filter(url => /^https?:/i.test(url)).length, 0, 'page must not issue network requests');
      console.log(`PASS ${width}x${height} offline, structure, first screen, keyboard${missingTarget ? ' (link target skipped)' : ', try links'}`);
    }
    console.log('All directory checks passed. Screenshots:', process.env.PULSE_SCREEN_DIR ? path.resolve(process.env.PULSE_SCREEN_DIR) : 'not requested (set PULSE_SCREEN_DIR)');
  } finally {
    await stopBrowser(proc, proc.ws || null, proc.userDataDir).catch(() => {});
  }
})().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
