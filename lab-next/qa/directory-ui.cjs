'use strict';
// A-START-01 六章学习目录浏览器验收（玉衡 ALIOTH，独立于织女 lab-next/directory/smoke.cjs）。
// 运行（目录、样章与 lab-next/qa 在同一工作树时）：
//   NODE_PATH=<playwright 所在 node_modules> node lab-next/qa/directory-ui.cjs
// 可选：LAB_NEXT_DIR=<directory/index.html 路径> 覆盖目录位置；LAB_NEXT_SAMPLE=<index.html 路径> 覆盖样章位置。
// 目录未提供时显式 SKIP（exit 0，不计为通过，也不需要 Playwright）；目录存在但缺少约定结构或链接时 FAIL（exit 1）。
// 第一、二章与 3.1、3.2 可试学，其余 22 节规划中且无交互入口；
// 3.5 含 RS-485 与 CAN 专题，4.5 标布线练习，5.5 标排故练习；不伪造进度，不读写浏览器存储。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');

const ROOT = path.resolve(__dirname, '..', '..');
const DIRECTORY = process.env.LAB_NEXT_DIR || path.join(ROOT, 'lab-next', 'directory', 'index.html');
const SAMPLE = process.env.LAB_NEXT_SAMPLE || path.join(ROOT, 'lab-next', 'index.html');
const VIEWPORTS = [
  {label: '1366x768', width: 1366, height: 768},
  {label: '390x844', width: 390, height: 844},
];

let chromium;
async function loadChromium() {
  try {
    chromium = require('playwright').chromium;
  } catch {
    chromium = require(path.resolve(process.execPath, '../../node_modules/playwright')).chromium;
  }
  return chromium;
}

const failures = [];
let browser;

async function scenario(name, fn) {
  const started = Date.now();
  try {
    await fn();
    console.log('PASS', name, '(' + (Date.now() - started) + 'ms)');
  } catch (error) {
    failures.push({name, error});
    console.error('FAIL', name, '\n ', String(error && error.stack || error).split('\n').slice(0, 6).join('\n  '));
  }
}

async function openEnv(viewport) {
  const context = await browser.newContext({viewport, offline: true, locale: 'zh-CN'});
  const external = [];
  const errors = [];
  await context.route(/^(https?|wss?):/i, route => {
    external.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push('pageerror: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !/favicon/i.test(message.text())) errors.push('console: ' + message.text().slice(0, 240));
  });
  return {context, page, external, errors};
}

function checkClean(env) {
  assert.deepEqual(env.external, [], '离线页面出现外部请求：' + env.external.join(', '));
  assert.deepEqual(env.errors, [], '页面错误：\n' + env.errors.join('\n'));
}

async function storageState(page) {
  return await page.evaluate(() => ({
    local: localStorage.length,
    session: sessionStorage.length,
    cookie: document.cookie,
    keys: Object.keys(localStorage),
  }));
}

async function activeInfo(page) {
  return await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return {tag: el ? el.tagName : null, href: null, cls: '', inTry: false, rect: null};
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName,
      href: el.getAttribute('href'),
      cls: String(el.className || ''),
      text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      inTry: !!el.closest('#try'),
      rect: {left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom)},
      inViewportX: r.left >= -0.5 && r.right <= window.innerWidth + 0.5,
      width: window.innerWidth,
    };
  });
}

async function tabUntilHref(page, href, max = 30) {
  const seen = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const info = await activeInfo(page);
    seen.push(info);
    if (info.href === href) return {hit: info, seen};
  }
  return {hit: null, seen};
}

const STRUCTURE = `(() => {
  const all = (sel, root = document) => [...root.querySelectorAll(sel)];
  const txt = el => el ? el.textContent.replace(/\\s+/g, ' ').trim() : '';
  const anchors = all('a[href]');
  const lessonEls = all('li.lesson[data-lesson]');
  const lessons = lessonEls.map(li => ({
    id: li.dataset.lesson,
    open: li.classList.contains('lesson--open'),
    planned: li.classList.contains('lesson--planned'),
    status: txt(li.querySelector('.lesson-side > .status')),
    interactive: li.querySelectorAll('a, button, input, select, textarea, [role="button"], [tabindex]').length,
    links: all('a[href]', li).map(a => a.getAttribute('href')),
    flag: txt(li.querySelector('.lesson-flag')),
    text: txt(li),
  }));
  const chapters = all('section.chapter').map(ch => ({
    id: ch.id,
    lessons: ch.querySelectorAll('li.lesson[data-lesson]').length,
  }));
  const cards = all('#try .try-card').map(card => {
    const r = card.getBoundingClientRect();
    const btn = card.querySelector('a[href]');
    const br = btn ? btn.getBoundingClientRect() : null;
    const desc = card.querySelector('.try-desc');
    const descR = desc ? desc.getBoundingClientRect() : null;
    return {
      num: txt(card.querySelector('.try-num')),
      title: txt(card.querySelector('h3')),
      desc: txt(desc),
      skill: txt(card.querySelector('.try-skill')),
      flag: txt(card.querySelector('.try-flag')),
      status: txt(card.querySelector('.status')),
      href: btn ? btn.getAttribute('href') : null,
      rect: {top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right)},
      visible: r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth,
      descVisible: !!descR && descR.top >= 0 && descR.bottom <= window.innerHeight,
      buttonHeight: br ? Math.round(br.height) : 0,
    };
  });
  const topics = all('#comm-topics .topic').map(t => ({
    code: txt(t.querySelector('.topic-code')),
    title: txt(t.querySelector('h4')),
    status: txt(t.querySelector('.status')),
    interactive: t.querySelectorAll('a, button, input, select, textarea, [role="button"], [tabindex]').length,
    text: txt(t),
  }));
  const tryIntro = txt(document.querySelector('#try .section-head'));
  return {
    title: document.title,
    lang: document.documentElement.lang,
    chapters,
    lessons,
    cards,
    tryIntro,
    topicNote: txt(document.querySelector('#comm-topics .topics-note')),
    topics,
    anchors: anchors.map(a => a.getAttribute('href')),
    projectEntries: all('#ch6 > .project-entry a[href]').map(a => a.getAttribute('href')),
    nonHashAnchors: [...new Set(anchors.map(a => a.getAttribute('href')).filter(h => !h.startsWith('#')))].sort(),
    scriptCount: all('script').length,
    scriptSrcCount: all('script[src]').length,
    externalStyles: all('link[rel="stylesheet"], link[rel="preload"]').length,
    mediaCount: all('img[src], iframe[src], video[src], audio[src], source[src], object, embed').length,
    progressCount: all('progress, meter, [role="progressbar"]').length,
    mainText: txt(document.querySelector('main')),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  };
})()`;

async function structureScenario(url) {
  for (const viewport of VIEWPORTS) {
    const env = await openEnv({width: viewport.width, height: viewport.height});
    try {
      const {page} = env;
      await page.goto(url);
      await page.locator('#try-title').waitFor({state: 'visible'});
      const info = await page.evaluate(STRUCTURE);

      // 基本文档与六章结构（#33 确认版：7/6/7/7/7/3，共 37 节）。
      assert.equal(info.lang, 'zh-CN');
      assert.match(info.title, /六章学习目录/);
      assert.deepEqual(info.chapters, [
        {id: 'ch1', lessons: 7}, {id: 'ch2', lessons: 6}, {id: 'ch3', lessons: 7},
        {id: 'ch4', lessons: 7}, {id: 'ch5', lessons: 7}, {id: 'ch6', lessons: 3},
      ], '六章小节数应为 7/6/7/7/7/3');

      // 保留各规划小节的无交互约束。
      const open = info.lessons.filter(l => l.open);
      const planned = info.lessons.filter(l => l.planned);
      assert.equal(info.lessons.length, 37);
      assert.deepEqual(open.map(l => l.id), ['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7', '2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '3.1', '3.2']);
      assert.equal(planned.length, 22);
      for (const lesson of open) {
        assert.equal(lesson.status, '可试学', lesson.id + ' 应标为可试学');
        assert.ok(lesson.links.length >= 1, lesson.id + ' 应提供试学链接');
      }
      for (const lesson of planned) {
        assert.equal(lesson.status, '规划中', lesson.id + ' 规划小节应标为规划中');
        assert.equal(lesson.interactive, 0, lesson.id + ' 规划小节不应有链接、按钮或可聚焦入口');
        assert.ok(!/可试学/.test(lesson.text), lesson.id + ' 规划小节不应声称可试学');
      }

      // 独立验证章末工程入口，不把它计入试学小节。
      const gateway = '../projects/navigation/index.html';
      assert.deepEqual(info.projectEntries, [gateway]);
      assert.equal(info.anchors.filter(h => h === gateway).length, 1);
      const chapterLinks = Array.from({length: 8}, (_,i) => '../chapter1/index.html#' + (i+1));
      const capacitor = '../teaching/capacitor.html';
      assert.deepEqual(info.nonHashAnchors.filter(h => h !== gateway), [...chapterLinks, '../chapter2/index.html#check', '../chapter2/index.html#divider', '../chapter2/index.html#drive', '../chapter2/index.html#exam', '../chapter2/index.html#filter', '../chapter2/index.html#light', '../chapter2/index.html#pulls', '../chapter2/index.html#reading', '../chapter3/power/index.html', '../chapter3/requirements/index.html', '../chapter3/system/index.html', '../index.html#loop', '../index.html#night', capacitor, '../teaching/first-light/index.html']);
      assert.deepEqual(info.lessons.find(l => l.id === '1.2').links, [capacitor, chapterLinks[1]]);
      assert.equal(info.anchors.filter(h => h === capacitor).length, 2);
      const l11 = info.lessons.find(l => l.id === '1.1');
      const l26 = info.lessons.find(l => l.id === '2.6');
      for (let n = 3; n <= 7; n++) assert.deepEqual(info.lessons.find(l => l.id === '1.' + n).links, [chapterLinks[n-1]]);
      assert.deepEqual(l11.links, ['../index.html#loop', chapterLinks[0]], '1.1 小节链接应为 ../index.html#loop');
      assert.deepEqual(l26.links, ['../chapter2/index.html#light','../index.html#night'], '2.6 小节链接应为 ../index.html#night');
      assert.ok(!info.anchors.some(h => /^https?:|^javascript:|^\/\//i.test(h)), '不应含外部或脚本链接');

      // 首屏：两张试学卡片说明“练什么”，1.1 明确作为已有基础的起点。
      assert.equal(info.cards.length, 2, '首屏应有两张试学卡片');
      const [first, second] = info.cards;
      assert.equal(first.num, '1.1');
      assert.equal(first.title, '认识电阻');
      assert.match(first.desc, /换一颗电阻.*抽掉回线/);
      assert.match(first.flag, /从这里开始/, '1.1 卡片应标明已有基础的起点：' + first.flag);
      assert.match(first.desc, /练什么/, '1.1 卡片应说明练什么');
      assert.match(first.desc, /抽掉回线/, '1.1 卡片应说明抽掉回线');
      assert.match(first.desc, /对调表笔/, '1.1 卡片应说明对调表笔');
      assert.equal(first.status, '可试学');
      assert.equal(first.href, '../index.html#loop');
      assert.equal(second.num, '2.6');
      assert.equal(second.title, '自动夜灯');
      assert.match(second.desc, /练什么/, '2.6 卡片应说明练什么');
      assert.match(second.desc, /1\.40\s*V/, '2.6 卡片应包含 1.40 V 门限');
      assert.match(second.desc, /1\.80\s*V/, '2.6 卡片应包含 1.80 V 门限');
      assert.match(second.desc, /回差/, '2.6 卡片应包含回差');
      assert.equal(second.status, '可试学');
      assert.equal(second.href, '../index.html#night');
      assert.match(info.tryIntro, /第一次打开先试入门篇[\s\S]*1\.1[\s\S]*认识电阻/, '首屏应写明基础课程从 1.1 认识电阻开始');
      assert.match(info.tryIntro, /2\.6[\s\S]*自动夜灯/, '首屏应写明接着试 2.6 自动夜灯');
      for (const card of info.cards) {
        assert.equal(card.visible, true, `${viewport.label} 首屏应完整显示 ${card.title} 卡片：` + JSON.stringify(card.rect));
        assert.equal(card.descVisible, true, `${viewport.label} 首屏应显示 ${card.title} 的“练什么”说明`);
        assert.ok(card.buttonHeight >= 44, `${card.title} 试学按钮高度应不小于 44px，实际 ${card.buttonHeight}`);
      }

      // 3.5 通信专题：UART/I²C/SPI、RS-485、CAN，均为规划内容，标出 4.5 布线与 5.5 排故。
      const l35 = info.lessons.find(l => l.id === '3.5');
      assert.match(l35.text, /通信专题/, '3.5 应包含通信专题区');
      assert.equal(info.topics.length, 3, '3.5 应有三个通信专题');
      assert.deepEqual(info.topics.map(t => t.code), ['3.5 A', '3.5 B', '3.5 C']);
      assert.match(info.topics[0].title, /UART/i);
      assert.match(info.topics[0].title, /I²C|I2C/i);
      assert.match(info.topics[0].title, /SPI/i);
      assert.equal(info.topics[1].title, 'RS-485');
      assert.equal(info.topics[2].title, 'CAN');
      for (const topic of info.topics) {
        assert.equal(topic.status, '规划中', topic.code + ' 应标为规划中');
        assert.equal(topic.interactive, 0, topic.code + ' 不应有可点击入口');
        assert.match(topic.text, /4\.5 布线练习/, topic.code + ' 应标出 4.5 布线练习');
        assert.match(topic.text, /5\.5 排故练习/, topic.code + ' 应标出 5.5 排故练习');
      }
      const rs485 = info.topics[1].text;
      assert.match(rs485, /发送使能/, 'RS-485 排故应包含发送使能');
      assert.match(rs485, /差分波形/, 'RS-485 排故应包含差分波形');
      assert.match(rs485, /物理|端点|终端|支线/, 'RS-485 布线应包含物理端点/终端/支线');
      const can = info.topics[2].text;
      for (const keyword of [/模式/, /终端/, /位时序/, /应答/]) {
        assert.match(can, keyword, 'CAN 专题应包含 ' + keyword);
      }
      assert.match(info.topicNote, /3\.5[\s\S]*4\.5[\s\S]*5\.5/, '专题说明应串联 3.5 学、4.5 练布线、5.5 练排故');

      // 4.5 布线、5.5 排故的明确标记（含规划字样）与 RS-485 / CAN 覆盖。
      assert.equal(l35.planned, true);
      const l45 = info.lessons.find(l => l.id === '4.5');
      const l55 = info.lessons.find(l => l.id === '5.5');
      assert.match(l45.flag, /通信布线练习/, '4.5 应标出通信布线练习');
      assert.match(l45.flag, /规划/, '4.5 通信布线练习应标为规划');
      assert.match(l45.flag, /RS-485[\s\S]*CAN/, '4.5 布线练习应同时提到 RS-485 与 CAN');
      assert.match(l45.flag, /物理端点/, '4.5 应标出物理端点');
      assert.match(l45.flag, /终端/, '4.5 应标出终端');
      assert.match(l45.flag, /支线/, '4.5 应标出支线');
      assert.match(l55.flag, /通信排故练习/, '5.5 应标出通信排故练习');
      assert.match(l55.flag, /规划/, '5.5 通信排故练习应标为规划');
      assert.match(l55.flag, /RS-485[\s\S]*发送使能[\s\S]*差分波形/, '5.5 应标出 RS-485 发送使能/差分波形');
      assert.match(l55.flag, /CAN[\s\S]*模式[\s\S]*终端[\s\S]*位时序[\s\S]*应答/, '5.5 应标出 CAN 模式/终端/位时序/应答');

      // 不伪造进度、无脚本、无外部资源、无存储写入。
      assert.equal(info.scriptCount, 0, '目录原型不应包含脚本');
      assert.equal(info.scriptSrcCount, 0);
      assert.equal(info.externalStyles, 0, '目录不应外链样式');
      assert.equal(info.mediaCount, 0, '目录不应含图片/框架等外部媒体元素');
      assert.equal(info.progressCount, 0, '目录不应含进度条或进度语义元素');
      assert.ok(!/%/.test(info.mainText), '目录正文不应展示完成百分比');
      assert.ok(info.overflow <= 1, `${viewport.label} 横向溢出 ${info.overflow}px`);
      const stored = await storageState(page);
      assert.equal(stored.local, 0, '目录不应写入 localStorage');
      assert.equal(stored.session, 0, '目录不应写入 sessionStorage');
      assert.equal(stored.cookie, '', '目录不应写入 cookie');
      checkClean(env);
    } finally {
      await env.context.close();
    }
  }
}

async function keyboardScenario(url, sampleExists) {
  for (const viewport of VIEWPORTS) {
    const env = await openEnv({width: viewport.width, height: viewport.height});
    try {
      const {page} = env;

      // 1) 首个 Tab 焦点为 skip-link，Enter 跳到六章目录锚点。
      await page.goto(url);
      await page.locator('#try-title').waitFor({state: 'visible'});
      await page.keyboard.press('Tab');
      const firstFocus = await activeInfo(page);
      assert.equal(firstFocus.cls, 'skip-link', '首个 Tab 焦点应为跳到目录的 skip-link：' + JSON.stringify(firstFocus));
      assert.equal(firstFocus.href, '#catalog');
      await page.keyboard.press('Enter');
      assert.equal(new URL(page.url()).hash, '#catalog', 'skip-link Enter 应跳到 #catalog');
      assert.equal(await page.locator('#catalog').isVisible(), true);

      // 2) 首屏卡片入口：Tab 顺序可达，焦点未被横向裁切；Enter 打开样章对应小节。
      await page.goto(url);
      await page.locator('#try-title').waitFor({state: 'visible'});
      const loopTab = await tabUntilHref(page, '../index.html#loop');
      assert.ok(loopTab.hit, '键盘应能 Tab 到 1.1 试学入口；已见：' + loopTab.seen.map(s => s.href || s.tag).join(' → '));
      assert.equal(loopTab.seen[0].cls, 'skip-link', 'Tab 顺序应从 skip-link 开始');
      assert.equal(loopTab.hit.inTry, true, '首个 1.1 入口应位于首屏试学卡片');
      assert.equal(loopTab.hit.inViewportX, true, viewport.label + ' 焦点 1.1 入口被横向裁切');
      assert.equal((await storageState(page)).local, 0, 'Tab 浏览不应写入存储');

      if (!sampleExists) {
        console.log(`SKIP ${viewport.label} 试学跳转：lab-next/index.html 未提供（P-START-01 未合入此检出）`);
        checkClean(env);
        continue;
      }

      await page.keyboard.press('Enter');
      await page.waitForURL(/#loop$/, {timeout: 5000});
      await page.locator('#intro').waitFor({state: 'visible'});
      assert.ok(page.url().endsWith('/lab-next/index.html#loop'), '1.1 入口应打开 ../index.html#loop，实际 ' + page.url());
      assert.match(await page.locator('#title').innerText(), /电阻/, '1.1 落地页标题不符');
      assert.equal(await page.locator('#circuit').isVisible(), false);
      await page.locator('#beginLoop').press('Enter');
      await page.locator('#loopTools').waitFor({state: 'visible'});
      assert.equal(await page.locator('#aLoop').getAttribute('aria-current'), 'page');

      // 返回目录，Tab 到 2.6 卡片入口并用 Enter 打开样章 #night。
      await page.goBack();
      await page.locator('#try-title').waitFor({state: 'visible'});
      const nightTab = await tabUntilHref(page, '../index.html#night');
      assert.ok(nightTab.hit, '键盘应能 Tab 到 2.6 试学入口');
      assert.equal(nightTab.hit.inTry, true, '首个 2.6 入口应位于首屏试学卡片');
      assert.equal(nightTab.hit.inViewportX, true, viewport.label + ' 焦点 2.6 入口被横向裁切');
      await page.keyboard.press('Enter');
      await page.waitForURL(/#night$/, {timeout: 5000});
      await page.locator('#nightTools').waitFor({state: 'visible'});
      assert.ok(page.url().endsWith('/lab-next/index.html#night'), '2.6 入口应打开 ../index.html#night，实际 ' + page.url());
      assert.match(await page.locator('#title').innerText(), /天暗|灯/, '2.6 落地页标题不符');
      assert.equal(await page.locator('#aNight').getAttribute('aria-current'), 'page');

      // 3) 小节行入口（1.1 / 2.6 的“去试学”）同样可用键盘激活并落到对应小节。
      for (const [lessonId, target, tools] of [['1.1', '#loop', '#intro'], ['2.6', '#night', '#nightTools']]) {
        await page.goBack();
        await page.locator('#try-title').waitFor({state: 'visible'});
        const rowLink = page.locator(`li[data-lesson="${lessonId}"] a[href$="${target}"]`);
        assert.equal(await rowLink.count(), 1, lessonId + ' 小节行应恰有一个试学链接');
        await rowLink.focus();
        const focused = await activeInfo(page);
        assert.equal(focused.href, '../index.html' + target);
        await page.keyboard.press('Enter');
        await page.waitForURL(new RegExp(target.replace('#', '#') + '$'), {timeout: 5000});
        await page.locator(tools).waitFor({state: 'visible'});
        assert.ok(page.url().endsWith('/lab-next/index.html' + target), lessonId + ' 行内入口应打开 ../index.html' + target);
      }

      // 回到目录后仍不写入任何存储，且全程零外部请求/零页面错误。
      await page.goBack();
      await page.locator('#try-title').waitFor({state: 'visible'});
      const stored = await storageState(page);
      assert.equal(stored.local, 0, '目录与试学往返后不应留下 localStorage 记录');
      checkClean(env);
    } finally {
      await env.context.close();
    }
  }
}


async function capacitorScenario(url) {
  for (const [width, height] of [[1366, 768], [390, 844], [320, 740]]) {
    const env = await openEnv({width, height});
    const {page} = env;
    const enter = selector => page.locator(selector).press('Enter');
    const read = async (ms, volts, current, charge) => {
      const values = await page.locator('#timeLabel, #volts, #amps, #charge').allTextContents();
      assert.deepEqual(values, [volts + ' V', current + ' mA', charge + ' µC', ms + ' ms']);
    };
    try {
      await page.goto(url);
      await enter('#try a[href="../teaching/capacitor.html"]');
      await page.waitForURL(new URL('../teaching/capacitor.html', url).href);
      await read(0, '0.00', '3.30', '0.0');
      await enter('#back');
      await page.waitForURL(url + '#ch1');
      await enter('[data-lesson="1.2"] a[href$="capacitor.html"]');
      await page.locator('#time').waitFor();

      // 独立用 1 µs 步长累加 I × Δt，再按 Q/C 复算，保留页面显示精度。
      await enter('[data-guess="high"]');
      await read(100, '2.09', '1.21', '208.6');
      assert.match(await page.innerText('#comparison'), /更大|越大/);
      await enter('[data-cap="220"]');
      await read(100, '1.21', '2.09', '265.2');
      await enter('[data-time="300"]');
      await page.locator('#time').press('ArrowLeft');
      await read(299, '2.45', '0.85', '539.5');
      await page.locator('#time').press('ArrowRight');
      await read(300, '2.46', '0.00', '540.3');
      await enter('[data-time="500"]');
      await page.locator('#time').press('ArrowLeft');
      await read(499, '2.46', '0.00', '540.3');
      await page.locator('#time').press('ArrowRight');
      await read(500, '2.46', '-2.46', '540.3');
      await page.locator('#time').press('End');
      await read(1000, '0.25', '-0.25', '55.7');
      await enter('#reset');
      await read(0, '0.00', '3.30', '0.0');
      assert.equal(await page.innerText('#comparison'), '');
      await enter('#play');
      await page.waitForFunction(() => Number(document.querySelector('#time').value) > 0);
      await enter('#play');
      assert.equal(await page.innerText('#play'), '继续慢放');
      await enter('[data-time="500"]');
      await read(500, '3.14', '-3.14', '313.6');

      await enter('[data-choice="a"]');
      assert.equal(await page.getAttribute('#result', 'data-pass'), 'false');
      await enter('[data-choice="b"]');
      assert.match(await page.innerText('#result'), /判断正确.*3\.050 V.*3\.175 V.*50 µF/);
      await enter('[data-gap="2"]');
      assert.equal(await page.innerText('#result'), '');
      await enter('[data-choice="neither"]');
      assert.match(await page.innerText('#result'), /判断正确.*2\.800 V.*3\.050 V.*100 µF/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + 'px 横向溢出');
      assert.equal((await storageState(page)).local, 0);
      await enter('footer a');
      await page.locator('#nightTools').waitFor({state: 'visible'});
      checkClean(env);
    } finally {
      await env.context.close();
    }
  }
}

async function projectsScenario(url) {
  const entry = new URL('../projects/navigation/index.html',url).href;
  for (const [width,height] of [[1366,768],[390,844],[320,740]]) {
    const env = await openEnv({width,height});
    const {page} = env;
    const fit = async () => assert.ok(await page.evaluate(()=>
      document.documentElement.scrollWidth <= innerWidth), width+'px 出现横向溢出');
    const enter = async (selector,destination) => {
      const link=page.locator(selector);
      await link.focus();
      assert.ok(await link.evaluate(a=>a===document.activeElement));
      await page.keyboard.press('Enter');
      await page.waitForURL(destination,{timeout:5000});
      await fit();
    };
    try {
      await page.goto(url+'#ch6');
      const start=page.locator('#go-projects');
      await start.scrollIntoViewIfNeeded();
      if(process.env.PULSE_SCREEN_DIR) await page.screenshot({
        path:path.join(process.env.PULSE_SCREEN_DIR,'chapter6-'+width+'.png')
      });
      await enter('#go-projects',entry);
      await enter('a[href="../../directory/index.html#ch6"]',url+'#ch6');
      await enter('#go-projects',entry);
      for (const [fragment,selector] of [
        ['lab','#internal'],['map','#routes'],['c2','#scan'],['d1','#fix']
      ]) {
        const path='../index.html#'+fragment;
        await enter('a[href="'+path+'"]',new URL(path,entry).href);
        await page.locator(selector).waitFor({state:'visible',timeout:5000});
        await page.goBack();
        await page.waitForURL(entry,{timeout:5000});
        await fit();
      }
      await enter('a[href="../../directory/index.html#ch6"]',url+'#ch6');
      assert.equal((await storageState(page)).local,0);
      checkClean(env);
    } finally {
      await env.context.close();
    }
  }
}

(async () => {
  if (!fs.existsSync(DIRECTORY)) {
    console.log('SKIP lab-next/directory/index.html 尚未提供（等待织女 A-START-01 目录候选）。');
    console.log('SUMMARY pass=0 fail=0 skip=4 (六章目录、试学和工程库入口)');
    return;
  }
  await loadChromium();
  browser = await chromium.launch({channel: 'msedge', headless: true});
  try {
    const url = pathToFileURL(DIRECTORY).href;
    const sampleExists = fs.existsSync(SAMPLE);
    await scenario('目录结构与两档首屏（1366×768、390×844）：37 节/第一、二章与 3.1、3.2 可试学/相对链接/RS-485 与 CAN 专题/零外链/零存储', () => structureScenario(url));
    await scenario('键盘可达性与试学跳转：skip-link/卡片 Enter/小节行 Enter → ../index.html#loop 与 #night', () => keyboardScenario(url, sampleExists));
    await scenario('1.2 电容两处入口、断开放电边界、容量对照、选型和键盘往返', () => capacitorScenario(url));
    await scenario('第六章、工程过渡页、四个入口与返回，1366 / 390 / 320 断网键盘操作',()=>projectsScenario(url));
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error('\n' + failures.length + ' 个场景失败');
    process.exitCode = 1;
  } else {
    console.log('\nA-START-01 directory acceptance PASS');
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
