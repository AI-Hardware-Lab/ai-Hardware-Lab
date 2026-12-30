'use strict';
// B-START-01 试学样章浏览器验收（玉衡 ALIOTH）。
// 运行（样例到位后）：
//   NODE_PATH=<playwright 所在 node_modules> node lab-next/qa/start-ui.cjs
// 可选环境变量：
//   LAB_NEXT_SAMPLE=<html 路径>  默认 <repo>/lab-next/index.html
//   LAB_NEXT_CONTRACT=<json>     覆盖下面 CONTRACT 的定位器（键为点号路径，如 loop.candidates）
// 样章未提供时显式 SKIP（exit 0，不计为通过，且不需要 Playwright）；样章存在但缺约定定位器时 FAIL（exit 1）。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const M = require('./reference-model.cjs');

let chromium;
function loadChromium() {
  try {
    chromium = require('playwright').chromium;
  } catch {
    chromium = require(path.resolve(process.execPath, '../../node_modules/playwright')).chromium;
  }
  return chromium;
}

const ROOT = path.resolve(__dirname, '..', '..');
const SAMPLE = process.env.LAB_NEXT_SAMPLE || path.join(ROOT, 'lab-next', 'index.html');

// 样章 DOM 契约（提议版本；北辰样章推送后如命名不同，只改这一处映射）。
const CONTRACT = {
  root: '[data-lab-root]',
  tab: name => '[data-lab-tab="' + name + '"]',
  section: name => '[data-lab-section="' + name + '"]',
  loop: {
    candidates: '[data-loop-candidate]',
    lamp: '[data-loop-lamp]',
    feedback: '[data-loop-feedback]',
    paper: '[data-loop-paper]',
    view: '[data-loop-view]',
    probes: '[data-loop-probe]',
    swap: '[data-loop-swap]',
    meter: '[data-loop-meter]',
    reset: '[data-loop-reset]',
  },
  night: {
    sample: '[data-night-sample]',
    rup: '[data-night-rup]',
    apply: '[data-night-apply]',
    preset: name => '[data-night-preset="' + name + '"]',
    initial: '[data-night-initial]',
    vout: '[data-night-vout]',
    lamp: '[data-night-lamp]',
    feedback: '[data-night-feedback]',
    reset: '[data-night-reset]',
  },
};
if (process.env.LAB_NEXT_CONTRACT) {
  Object.assign(CONTRACT, JSON.parse(process.env.LAB_NEXT_CONTRACT));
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
    console.error('FAIL', name, '\n ', String(error && error.stack || error).split('\n').slice(0, 5).join('\n  '));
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

async function openSample(page, url) {
  await page.goto(url);
  await page.locator(CONTRACT.root).first().waitFor({state: 'attached'});
}

async function showSection(page, name) {
  const section = page.locator(CONTRACT.section(name)).first();
  if (!(await section.isVisible().catch(() => false))) {
    await page.locator(CONTRACT.tab(name)).first().click();
  }
  await section.waitFor({state: 'visible'});
  return section;
}

async function readLamp(page, selector) {
  const el = page.locator(selector).first();
  const on = await el.getAttribute('data-on');
  if (on === 'true' || on === 'false') return on === 'true';
  const pressed = await el.getAttribute('aria-pressed');
  if (pressed === 'true' || pressed === 'false') return pressed === 'true';
  const text = (await el.innerText().catch(() => '')).trim();
  return /亮|开|ON|on/.test(text);
}

function parseNumber(text) {
  const m = String(text || '').match(/-?\d+(?:\.\d+)?/);
  assert.ok(m, '读不到数值：' + JSON.stringify(String(text).slice(0, 80)));
  return Number(m[0]);
}

async function driveNightByVoltage(page, vout) {
  const input = page.locator(CONTRACT.night.sample).first();
  await input.fill(String(vout));
  if (await page.locator(CONTRACT.night.apply).count()) await page.locator(CONTRACT.night.apply).first().click();
  await page.waitForTimeout(60);
}

async function driveNightByRup(page, rUp) {
  const input = page.locator(CONTRACT.night.rup).first();
  // 契约约定输入单位为 Ω（如 5000、20000、10625）；若样章用 kΩ 在映射或此处适配。
  await input.fill(String(Math.round(rUp * 1000) / 1000));
  if (await page.locator(CONTRACT.night.apply).count()) await page.locator(CONTRACT.night.apply).first().click();
  await page.waitForTimeout(60);
}

async function haveVoltageInput(page) {
  return await page.locator(CONTRACT.night.sample).count() > 0;
}

async function hitNight(page, vout, prev, expected) {
  if (await haveVoltageInput(page)) {
    await driveNightByVoltage(page, vout);
  } else {
    await driveNightByRup(page, M.rUpForVoltage(vout));
  }
  const shown = await page.locator(CONTRACT.night.vout).first().innerText();
  const shownV = parseNumber(shown);
  assert.ok(Math.abs(shownV - vout) <= 0.011, '采样显示 ' + shownV + ' V 与输入 ' + vout + ' V 偏差过大');
  const on = await readLamp(page, CONTRACT.night.lamp);
  assert.equal(on ? 'on' : 'off', expected, vout + ' V，前一状态 ' + prev + ' 时灯态应为 ' + expected);
  return on ? 'on' : 'off';
}

async function loopScenario(url) {
  const env = await openEnv({width: 1440, height: 960});
  try {
    const {page} = env;
    await openSample(page, url);
    await showSection(page, 'loop');

    // 断线初态：灯灭，两个候选回线可操作。
    assert.equal(await readLamp(page, CONTRACT.loop.lamp), false, '断线初态灯不应亮');
    const candidates = page.locator(CONTRACT.loop.candidates);
    assert.equal(await candidates.count(), 2, '应有两条候选回线');

    // 错误候选：灯保持灭且给出反馈（若界面以重置或选另一条恢复，也允许直接继续）。
    let wrongIndex = -1;
    let rightIndex = -1;
    for (let i = 0; i < 2; i++) {
      await candidates.nth(i).click();
      await page.waitForTimeout(80);
      if (await readLamp(page, CONTRACT.loop.lamp)) {
        rightIndex = i;
        await page.locator(CONTRACT.loop.reset).first().click();
        await page.waitForTimeout(60);
        assert.equal(await readLamp(page, CONTRACT.loop.lamp), false, '清空重试后应回到灯灭初态');
      } else {
        wrongIndex = i;
        const feedback = (await page.locator(CONTRACT.loop.feedback).first().innerText().catch(() => '')).trim();
        assert.ok(feedback.length > 0, '错误候选接线后应有反馈');
      }
    }
    assert.ok(rightIndex >= 0 && wrongIndex >= 0, '两条候选中应恰好一条能接回亮灯（当前 right=' + rightIndex + ', wrong=' + wrongIndex + '）');

    // 接回正确候选：灯亮，反馈更新。
    await candidates.nth(rightIndex).click();
    await page.waitForTimeout(80);
    assert.equal(await readLamp(page, CONTRACT.loop.lamp), true, '接回正确回线后灯应亮');

    // 换画法：旋转/拉直后连接保持，灯仍亮。
    const views = page.locator(CONTRACT.loop.view);
    const viewCount = await views.count();
    if (viewCount >= 2) {
      await views.nth(1).click();
      await page.waitForTimeout(80);
      assert.equal(await readLamp(page, CONTRACT.loop.lamp), true, '换画法后灯不应熄灭');
    }

    // 理想导线等电位与电阻压降、表笔对调。
    const probes = page.locator(CONTRACT.loop.probes);
    const probeCount = await probes.count();
    assert.ok(probeCount >= 2, '至少应能选择理想导线两端与限流电阻两端两组测点');
    const readMeter = async () => parseNumber(await page.locator(CONTRACT.loop.meter).first().innerText());
    await probes.nth(0).click();
    await page.waitForTimeout(60);
    const wireA = await readMeter();
    assert.ok(Math.abs(wireA) <= 0.001, '理想导线两端压降应为 0，实际 ' + wireA);
    await page.locator(CONTRACT.loop.swap).first().click();
    await page.waitForTimeout(60);
    const wireB = await readMeter();
    assert.ok(Math.abs(wireB) <= 0.001, '对调表笔后理想导线仍应为 0，实际 ' + wireB);

    await probes.nth(1).click();
    await page.waitForTimeout(60);
    const resistorA = await readMeter();
    assert.ok(Math.abs(resistorA) > 0.001, '限流电阻两端应有非零压降');
    await page.locator(CONTRACT.loop.swap).first().click();
    await page.waitForTimeout(60);
    const resistorB = await readMeter();
    assert.ok(Math.abs(resistorA + resistorB) <= 0.002 && Math.abs(Math.abs(resistorA) - Math.abs(resistorB)) <= 0.002,
      '对调表笔后电阻读数应只变号：' + resistorA + ' → ' + resistorB);

    // 清空重试：回到断线灯灭，可再次接回。
    await page.locator(CONTRACT.loop.reset).first().click();
    await page.waitForTimeout(80);
    assert.equal(await readLamp(page, CONTRACT.loop.lamp), false, '清空重试后灯应灭');
    checkClean(env);
  } finally {
    await env.context.close();
  }
}

async function nightScenario(url) {
  const env = await openEnv({width: 1440, height: 960});
  try {
    const {page} = env;
    await openSample(page, url);
    await showSection(page, 'night');
    assert.ok(await haveVoltageInput(page) || await page.locator(CONTRACT.night.rup).count() > 0, '缺少采样电压或上臂阻值输入');

    // 亮/暗标定点（独立复算 2.20 / 1.10 V）。
    await page.locator(CONTRACT.night.reset).first().click();
    await page.waitForTimeout(60);
    await hitNight(page, M.REFERENCE.bright.vout, 'off', 'off');
    await page.locator(CONTRACT.night.reset).first().click();
    await hitNight(page, M.REFERENCE.dark.vout, 'off', 'on');

    // 两种初态 + 恰在 1.40 / 1.80 V 边界 + 未舍入邻近值。
    await page.locator(CONTRACT.night.reset).first().click();
    await page.waitForTimeout(60);
    // 默认上电/重置位于 1.60 V：应灭（若样章默认初态不同，先记录并对照 initial 切换）。
    const defaultState = await hitNight(page, 1.60, 'off', 'off');
    await hitNight(page, 1.40, defaultState, 'on');
    await hitNight(page, 1.80, 'on', 'off');
    await hitNight(page, 1.404, 'off', 'off');
    await hitNight(page, 1.396, 'off', 'on');
    await hitNight(page, 1.796, 'on', 'on');
    await hitNight(page, 1.804, 'on', 'off');

    // 从亮侧与暗侧各回到 1.60 V：终值相同、灯态不同；反复移动不触发重置。
    await page.locator(CONTRACT.night.reset).first().click();
    await hitNight(page, 2.20, 'off', 'off');
    await hitNight(page, 1.60, 'off', 'off');
    await hitNight(page, 2.20, 'off', 'off');
    await hitNight(page, 1.60, 'off', 'off');
    await page.locator(CONTRACT.night.reset).first().click();
    await hitNight(page, 1.10, 'off', 'on');
    await hitNight(page, 1.60, 'on', 'on');
    await hitNight(page, 1.10, 'on', 'on');
    await hitNight(page, 1.60, 'on', 'on');

    // 初始亮对照（若样章提供）。
    const init = page.locator(CONTRACT.night.initial);
    if (await init.count()) {
      await init.first().click();
      await page.waitForTimeout(60);
      await hitNight(page, 1.60, 'off', 'on');
      await hitNight(page, 1.80, 'on', 'off');
    }

    // 重置：回到默认初态（灭）。
    await page.locator(CONTRACT.night.reset).first().click();
    await page.waitForTimeout(60);
    assert.equal(await readLamp(page, CONTRACT.night.lamp), false, '重置后应回到默认灭');
    checkClean(env);
  } finally {
    await env.context.close();
  }
}

async function uxScenario(url) {
  const oldKeys = {
    'pulselab:lessons:v2': JSON.stringify({lastLesson: 39, 0: {note: 'B-START-01 合成旧档，不应被改动'}}),
    'pulselab:workbook:v2': JSON.stringify({goal: 35, saved: [{q: 'R1 起什么作用'}]}),
    'pulselab:workspace:1': JSON.stringify({name: 'B-START-01 合成工程', parts: []}),
  };
  for (const [label, viewport] of [['desktop', {width: 1440, height: 960}], ['narrow', {width: 390, height: 844}]]) {
    const env = await openEnv(viewport);
    try {
      const {page} = env;
      await openSample(page, url);
      // 种入合成旧档，刷新后再操作。
      await page.evaluate(keys => { for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v); }, oldKeys);
      await page.reload();
      await page.locator(CONTRACT.root).first().waitFor({state: 'attached'});

      // 小节切换 + 键盘操作。
      await page.locator(CONTRACT.tab('night')).first().focus();
      await page.keyboard.press('Enter');
      await page.locator(CONTRACT.section('night')).first().waitFor({state: 'visible'});
      await page.locator(CONTRACT.tab('loop')).first().focus();
      await page.keyboard.press('Space');
      await page.locator(CONTRACT.section('loop')).first().waitFor({state: 'visible'});

      // 基本交互与提示/反馈。
      await page.locator(CONTRACT.loop.candidates).first().click();
      await page.waitForTimeout(80);
      const anyHint = await page.locator(CONTRACT.loop.feedback).first().innerText().catch(() => '');
      assert.ok(String(anyHint).trim().length > 0 || (await page.locator(CONTRACT.loop.lamp).first().isVisible()), '操作后应有反馈或灯态可见');

      // 无横向溢出。
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, label + ' 横向溢出 ' + overflow);

      // 旧版个人进度键必须原样保留，且不得新增 pulselab:* 写入。
      const stored = await page.evaluate(() => {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k.startsWith('pulselab:')) out[k] = localStorage.getItem(k);
        }
        return out;
      });
      assert.deepEqual(stored, oldKeys, label + '：旧版个人进度被写入或改写');
      checkClean(env);
    } finally {
      await env.context.close();
    }
  }
}

(async () => {
  if (!fs.existsSync(SAMPLE)) {
    console.log('SKIP lab-next/index.html 尚未提供（等待北辰样章）；独立参照模型见 start-logic.test.cjs。');
    console.log('SUMMARY pass=0 fail=0 skip=3 (1.1、2.6、桌面/窄屏体验与旧档隔离)');
    return;
  }
  await loadChromium();
  browser = await chromium.launch({channel: 'msedge', headless: true});
  try {
    const url = pathToFileURL(SAMPLE).href;
    await scenario('1.1 接回回线：断线/错误候选/接回/换画法/等电位与压降/表笔对调/清空重试', () => loopScenario(url));
    await scenario('2.6 独立复算与回差：初态/边界/两路回到 1.60 V/反复移动/重置', () => nightScenario(url));
    await scenario('断网桌面与窄屏：切小节、键盘、反馈、旧版进度隔离', () => uxScenario(url));
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error('\n' + failures.length + ' 个场景失败');
    process.exitCode = 1;
  } else {
    console.log('\nB-START-01 browser acceptance PASS');
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
