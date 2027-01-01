'use strict';
// B-START-01 试学样章浏览器验收（玉衡 ALIOTH，独立于北辰的 lab-next/smoke.cjs）。
// 运行（样章与 lab-next/qa 在同一工作树时）：
//   NODE_PATH=<playwright 所在 node_modules> node lab-next/qa/start-ui.cjs
// 可选：LAB_NEXT_SAMPLE=<index.html 路径> 覆盖默认 lab-next/index.html。
// 样章未提供时显式 SKIP（exit 0，不计为通过，也不需要 Playwright）；样章存在但缺少本脚本依赖的接口时 FAIL（exit 1）。
// 当前接口按北辰样章 polaris/p-start-33@ee9581 的 DOM（#aLoop/#aNight/#cut/#wrong/#correct/#flat/#drop/#swap/#light 等）编写。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const M = require('./reference-model.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const SAMPLE = process.env.LAB_NEXT_SAMPLE || path.join(ROOT, 'lab-next', 'index.html');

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

async function meter(page) {
  return await page.locator('#meter > div').evaluateAll(items => {
    const out = {};
    for (const item of items) out[item.querySelector('small').textContent.trim()] = item.querySelector('b').textContent.trim();
    return out;
  });
}

async function lampState(page) {
  const text = (await page.locator('#lamp').innerText()).trim();
  assert.match(text, /灯亮|灯灭/, '灯态文本异常：' + text);
  return text.includes('灯亮') ? 'on' : 'off';
}

function voltageOf(text) {
  const normalized = String(text).replace('−', '-').trim();
  const m = normalized.match(/^(-?\d+(?:\.\d+)?)\s*V$/);
  assert.ok(m, '读数格式异常：' + JSON.stringify(String(text)));
  return Number(m[1]);
}

function kOhmOf(text) {
  const m = String(text).match(/^(\d+(?:\.\d+)?)\s*kΩ$/);
  assert.ok(m, '阻值格式异常：' + JSON.stringify(String(text)));
  return Number(m[1]);
}

async function setSlider(page, mv) {
  assert.ok(Number.isInteger(mv), '输入应为毫伏整数');
  await page.locator('#light').evaluate((slider, value) => {
    slider.value = String(value);
    slider.dispatchEvent(new Event('input', {bubbles: true}));
  }, mv);
  await page.waitForTimeout(25);
}

async function readNightState(page, mv, expected, note) {
  // 只读核对：不写滑块、不派发 input，只读取当前滑块值、读数、灯态与 ARIA 同步状态。
  // 键盘场景必须用它，避免按键失效时测试自己把目标值写进去造成假通过（SIRIUS #38 复核意见）。
  const m = await meter(page);
  // 独立分压/反算预期（不引用样章实现）。
  const expectedV = (mv / 1000).toFixed(3) + ' V';
  assert.equal(await page.locator('#light').inputValue(), String(mv),
    '滑块值应为 ' + mv + ' mV，实际 ' + (await page.locator('#light').inputValue()) + '（' + (note || '') + '）');
  assert.equal(m['采样点对地'], expectedV, mv + ' mV 采样点读数应 ' + expectedV + '（' + (note || '') + '）');
  assert.equal((await page.locator('#reading').innerText()).trim(), expectedV, '滑块读数与采样点不一致');
  const rup = 10 * (3300 - mv) / mv;
  assert.ok(Math.abs(kOhmOf(m['上臂光敏电阻']) - rup) <= 0.002,
    mv + ' mV 上臂阻值应约 ' + rup.toFixed(3) + ' kΩ，实际 ' + m['上臂光敏电阻']);
  assert.equal(m['输出状态'], expected === 'on' ? 'ON' : 'OFF', mv + ' mV 输出状态应为 ' + expected);
  assert.equal(await lampState(page), expected, '灯态文本与独立回差判定不一致');
  const expectedAttr = (mv / 1000).toFixed(3) + ' 伏';
  assert.equal(await page.locator('#light').getAttribute('aria-valuetext'), expectedAttr, 'aria-valuetext 未同步');
  return expected;
}

async function expectNight(page, mv, expected, note) {
  await setSlider(page, mv);
  return readNightState(page, mv, expected, note);
}

async function loopScenario(url) {
  const env = await openEnv({width: 1440, height: 960});
  try {
    const {page} = env;
    await page.goto(url + '#loop');
    await page.locator('#intro').waitFor({state:'visible'});
    assert.match(await page.innerText('#lead'), /限制电流.*保护/);
    assert.match(await page.innerText('#intro'), /引脚.*不分正负/s);
    assert.equal(await page.locator('#circuit').isVisible(), false);
    assert.equal(await page.locator('#practice').isVisible(), false);
    await page.locator('#moreBasics summary').first().press('Enter');
    const bands = {220:'红、红、棕、金',330:'橙、橙、棕、金',1000:'棕、黑、红、金'};
    let previous = 0;
    for (const [ohms, brightness] of [[1000,'更暗'], [330,'原来的亮度'], [220,'更亮']]) {
      const option = page.locator('[data-ohms="' + ohms + '"]');
      await option.press('Enter');
      assert.equal(await option.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('[data-ohms][aria-pressed=true]').count(), 1);
      assert.equal(await page.innerText('#current'), (1300 / ohms).toFixed(2) + ' mA');
      assert.equal(await page.innerText('#brightness'), brightness);
      const reading = await page.innerText('#bandReading');
      assert.ok(reading.startsWith(bands[ohms]) && reading.endsWith(ohms+' Ω。'));
      const intensity = Number(await page.getAttribute('#bloom', 'opacity'));
      assert.ok(intensity > previous && intensity <= 1);
      previous = intensity;
    }
    await page.locator('#beginLoop').press('Enter');
    await page.locator('#loopTools').waitFor({state: 'visible'});
    assert.match(await page.textContent('#circuit'), /330 Ω/);
    assert.equal(await page.locator('#nightTools').isVisible(), false, '1.1 下不应显示 2.6 面板');

    // 初态：先给一盏已亮的灯；3.30 V、R1 330 Ω、LED 2.00 V → 3.94 mA。
    assert.equal(await lampState(page), 'on', '1.1 初始应为已点亮的灯');
    let m = await meter(page);
    assert.equal(m['电源'], '3.30 V');
    assert.equal(m['预置电流探头'], '3.94 mA');
    assert.equal(m['电压表'], '—');
    assert.equal(await page.locator('#cut').isVisible(), true);

    // 断线：灯灭、电流 0.00 mA、只出现两个候选线。
    await page.locator('#cut').click();
    assert.equal(await lampState(page), 'off', '抽掉回线后灯应灭');
    m = await meter(page);
    assert.equal(m['预置电流探头'], '0.00 mA', '断线后电流应为 0.00 mA');
    assert.equal(m['电压表'], '—');
    assert.equal(await page.locator('#wrong').isVisible(), true);
    assert.equal(await page.locator('#correct').isVisible(), true);
    const noteCut = (await page.locator('#loopNote').innerText()).trim();
    assert.ok(noteCut.length > 0, '断线反馈缺失');
    assert.match(await page.locator('#task').innerText(), /接回/);

    // 错误候选 A 接到正端。回看时换预览电阻，不能重置错误接线或改动 R1。
    await page.locator('#wrong').click();
    await page.locator('#review').press('Enter');
    assert.equal(await page.textContent('#resistance'), '220 Ω');
    assert.match(await page.innerText('#wiringNote'), /220 Ω.*固定.*330 Ω/);
    await page.locator('[data-ohms="330"]').press('Enter');
    assert.ok(await page.locator('#wiringNote').isHidden());
    await page.locator('[data-ohms="1000"]').press('Enter');
    assert.match(await page.innerText('#wiringNote'), /1000 Ω.*固定.*330 Ω/);
    await page.locator('#beginLoop').press('Enter');
    assert.match(await page.textContent('#circuit'), /330 Ω/);
    assert.equal(await lampState(page), 'off', '错误候选 A 不应点亮');
    assert.equal((await meter(page))['预置电流探头'], '0.00 mA', '错误候选 A 电流应为 0');
    const noteWrong = (await page.locator('#loopNote').innerText()).trim();
    assert.ok(noteWrong.length > 0 && noteWrong !== noteCut, '错误候选反馈应更新：' + noteWrong);

    // 正确候选 B（回负端）：直接改接即恢复亮灯与 3.94 mA。
    await page.locator('#correct').click();
    assert.equal(await lampState(page), 'on', '接回正确回线后灯应亮');
    m = await meter(page);
    assert.equal(m['预置电流探头'], '3.94 mA', '接回后电流应恢复 3.94 mA');
    assert.equal(await page.locator('#testTools').isVisible(), true);
    assert.match(await page.locator('#task').innerText(), /表笔/);

    // 换画法（左右镜像）：连接与读数保持。
    assert.equal(await page.locator('#circuit g[transform*="scale(-1 1)"]').count(), 0);
    await page.locator('#rotate').click();
    assert.equal(await page.locator('#circuit g[transform*="scale(-1 1)"]').count(), 1, '换画法应镜像电路');
    assert.equal(await lampState(page), 'on', '镜像后灯不应熄灭');
    m = await meter(page);
    assert.equal(m['预置电流探头'], '3.94 mA', '镜像后电流读数应不变');
    assert.ok(m['电压表'].includes('0.00 V'), '镜像后默认测点读数应仍为 0.00 V');

    // 表笔：先理想导线（两种方向都为 0.00 V），再 R1（−1.30 V / 1.30 V 只变号）。
    assert.equal(await page.locator('#flat').getAttribute('aria-pressed'), 'true');
    assert.equal((await meter(page))['电压表'], '0.00 V', '理想导线正接应 0.00 V');
    await page.locator('#swap').click();
    assert.equal((await meter(page))['电压表'], '0.00 V', '理想导线对调表笔仍应 0.00 V');
    await page.locator('#drop').click();
    assert.equal(await page.locator('#drop').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#flat').getAttribute('aria-pressed'), 'false');
    let shown = (await meter(page))['电压表'];
    assert.equal(shown, '−1.30 V', 'R1 对调后应显示 −1.30 V，实际 ' + shown);
    assert.ok(Math.abs(voltageOf(shown) - M.swapMeterLeads(1.30)) < 1e-9);
    await page.locator('#swap').click();
    shown = (await meter(page))['电压表'];
    assert.equal(shown, '1.30 V', 'R1 正接应显示 1.30 V，实际 ' + shown);
    assert.ok(Math.abs(voltageOf(shown) - M.REFERENCE.loop.resistorDrop) < 1e-9);

    // 四次测量完成：只出现一次。
    assert.equal(await page.locator('#next').isVisible(), true, '四次测量完成后应出现下一步按钮');
    assert.match(await page.locator('#loopNote').innerText(), /四次测量完成|等电位|只有正负号改变/);

    // 清空重试：回到断线前已点亮初态，并可用键盘重新抽线。
    await page.locator('#reset').click();
    assert.equal(await page.textContent('#resistance'), '330 Ω');
    assert.equal(await page.locator('#bandReading').isVisible(), false);
    await page.locator('#beginLoop').press('Enter');
    assert.equal(await lampState(page), 'on', '重做后应回到已点亮初态');
    assert.equal((await meter(page))['预置电流探头'], '3.94 mA');
    assert.equal(await page.locator('#cut').isVisible(), true);
    assert.equal(await page.locator('#next').isVisible(), false, '重做后不应保留完成态');
    await page.locator('#cut').focus();
    await page.keyboard.press('Space');
    assert.equal(await lampState(page), 'off', '键盘 Space 应可抽掉回线');
    assert.equal(await page.locator('#wrong').isVisible(), true);
    checkClean(env);
  } finally {
    await env.context.close();
  }
}

async function nightScenario(url) {
  const env = await openEnv({width: 1440, height: 960});
  try {
    const {page} = env;
    await page.goto(url + '#night');
    await page.locator('#nightTools').waitFor({state: 'visible'});
    assert.equal(await page.locator('#loopTools').isVisible(), false, '2.6 下不应显示 1.1 面板');

    // 默认初态：1600 mV、初始灭、上臂 10.625 kΩ、无记录。
    let m = await meter(page);
    assert.equal(m['采样点对地'], '1.600 V');
    assert.equal(m['上臂光敏电阻'], '10.625 kΩ');
    assert.equal(m['输出状态'], 'OFF');
    assert.equal(await lampState(page), 'off');
    assert.equal(await page.locator('#light').inputValue(), '1600');
    assert.equal(await page.locator('#offBoot').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('#tracks').innerText(), /待记录[\s\S]*待记录/);
    assert.equal(await page.locator('#middle').isDisabled(), true, '未选出发点时不应可记录');

    // 两种初态：相同 1600 mV，初始亮对照为 ON；再回到初始灭为 OFF。
    await page.locator('#onBoot').click();
    assert.equal((await meter(page))['输出状态'], 'ON', '初始亮对照应为 ON');
    assert.equal(await lampState(page), 'on');
    assert.equal(await page.locator('#onBoot').getAttribute('aria-pressed'), 'true');
    await page.locator('#offBoot').click();
    assert.equal((await meter(page))['输出状态'], 'OFF', '切回初始灭应为 OFF');
    assert.equal(await lampState(page), 'off');

    // 判别用例（北辰 #35）：从默认灭出发，1404 仍灭 → 1396 点亮 → 返回 1404 保持亮。
    await expectNight(page, 1404, 'off', '回差带内保持灭');
    await expectNight(page, 1396, 'on', '下降越过 1400 mV 开灯');
    await expectNight(page, 1404, 'on', '回差带内保持亮');
    // 门限等号：1400 开、1800 关；邻近值不误判。
    await page.locator('#offBoot').click();
    await expectNight(page, 1401, 'off', '1401 mV 仍高于 1400 门限，保持灭');
    await expectNight(page, 1400, 'on', '恰在 1400 mV 应开灯');
    await expectNight(page, 1401, 'on', '开灯后 1401 mV 保持亮');
    await expectNight(page, 1799, 'on', '1799 mV 未到 1800 门限，保持亮');
    await expectNight(page, 1800, 'off', '恰在 1800 mV 应关灯');
    await expectNight(page, 1796, 'off', '关灯后 1796 mV 保持灭');
    await page.locator('#onBoot').click();
    await expectNight(page, 1799, 'on', '从初始亮到 1799 mV 保持亮');
    await expectNight(page, 1800, 'off', '从初始亮恰在 1800 mV 也应关灯');

    // 两条回到 1600 mV 的路径：终值相同、灯态不同，记录到 #tracks。
    await page.locator('#offBoot').click();
    await page.locator('#bright').click();
    assert.equal(await lampState(page), 'off', '亮处 2200 mV 应关灯');
    await page.locator('#middle').click();
    assert.equal(await lampState(page), 'off', '从亮处回到 1600 mV 应保持灭');
    assert.equal((await meter(page))['采样点对地'], '1.600 V');
    let tracks = await page.locator('#tracks').innerText();
    assert.match(tracks, /亮处 2\.20[\s\S]*仍灭/, '亮处回 1.60 V 记录应为仍灭：' + tracks.replace(/\n/g, ' | '));
    assert.match(tracks, /暗处 1\.10[\s\S]*待记录/);

    await page.locator('#dark').click();
    assert.equal(await lampState(page), 'on', '暗处 1100 mV 应开灯');
    await page.locator('#middle').click();
    assert.equal(await lampState(page), 'on', '从暗处回到 1600 mV 应保持亮');
    tracks = await page.locator('#tracks').innerText();
    assert.match(tracks, /亮处 2\.20[\s\S]*仍灭[\s\S]*暗处 1\.10[\s\S]*仍亮/, '两组记录应为仍灭/仍亮：' + tracks.replace(/\n/g, ' | '));
    assert.match(await page.locator('#nightNote').innerText(), /同样是 1\.60 V|回差/, '记录完成后应有回差反馈');

    // 排除“越过另一门限后再回 1600 mV”的伪记录；按天狼 #39 意见，越界后可拖回 1600 mV 观察但记录键保持禁用。
    await page.locator('#bright').click();
    await setSlider(page, 1300);
    assert.equal(await lampState(page), 'on');
    assert.equal(await page.locator('#middle').isDisabled(), true, '已越过另一门限时不应允许记录');
    assert.match(await page.locator('#nightNote').innerText(), /越过另一个门限|重新选起点|灯已翻转/);
    await expectNight(page, 1600, 'on', '越界后拖回 1600 mV 仅观察，保持亮');
    assert.equal(await page.locator('#middle').isDisabled(), true, '越界观察后记录键应保持禁用');

    // 反复移动（直接调电压，不经过出发点）：按独立回差状态机逐步核对。
    await page.locator('#offBoot').click();
    let state = 'off';
    for (const mv of [1600, 2200, 1600, 1100, 1600, 1404, 1396, 1404, 1796, 1800, 1600, 2200, 1100, 1600]) {
      state = M.nextLampStateMv(state, mv);
      await expectNight(page, mv, state, '反复移动');
    }

    // 键盘步进与 Home/End；步长为 1 mV。按完键后只读核对，绝不写滑块或派发 input（SIRIUS #38 复核意见）。
    assert.equal(await page.locator('#light').getAttribute('min'), '1000');
    assert.equal(await page.locator('#light').getAttribute('max'), '2200');
    assert.equal(await page.locator('#light').getAttribute('step'), '1');
    await page.locator('#light').focus();
    await page.keyboard.press('Home');
    await readNightState(page, 1000, 'on', 'Home 到 1000 mV 开灯');
    await page.keyboard.press('End');
    await readNightState(page, 2200, 'off', 'End 到 2200 mV 关灯');
    await setSlider(page, 1401);
    await readNightState(page, 1401, 'off', '键盘前置：1401 mV 灯灭');
    await page.locator('#light').focus();
    await page.keyboard.press('ArrowLeft');
    await readNightState(page, 1400, 'on', '按住焦点左移 1 mV 到 1400 应开灯');
    await page.keyboard.press('ArrowRight');
    await readNightState(page, 1401, 'on', '右移 1 mV 回 1401 应保持亮');
    await page.keyboard.press('ArrowRight');
    await readNightState(page, 1402, 'on', '再右移到 1402 仍保持亮');

    // 重置：回到 1600 mV 初始灭并清空记录。
    await page.locator('#reset').click();
    m = await meter(page);
    assert.equal(m['采样点对地'], '1.600 V');
    assert.equal(m['输出状态'], 'OFF');
    assert.equal(await lampState(page), 'off');
    assert.match(await page.locator('#tracks').innerText(), /待记录[\s\S]*待记录/, '重置应清空记录');
    assert.equal(await page.locator('#middle').isDisabled(), true);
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
      await page.goto(url + '#loop');
      await page.locator('#intro').waitFor({state: 'visible'});
      await page.evaluate(keys => { for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v); }, oldKeys);
      await page.reload();
      await page.locator('#intro').waitFor({state: 'visible'});

      // 键盘切换小节：焦点依次落在两个入口，Enter 触发。
      await page.locator('#aLoop').focus();
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'aNight', 'Tab 应移到 2.6 入口');
      await page.keyboard.press('Enter');
      await page.locator('#nightTools').waitFor({state: 'visible'});
      assert.equal(new URL(page.url()).hash, '#night');
      await page.locator('#aNight').focus();
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'aLoop', 'Shift+Tab 应回到 1.1 入口');
      await page.keyboard.press('Enter');
      // hashchange 异步切换到导学，第二次回车必须等导学可见。
      await page.locator('#intro').waitFor({state: 'visible'});
      await page.locator('#beginLoop').press('Enter');
      await page.locator('#loopTools').waitFor({state: 'visible'});
      assert.equal(new URL(page.url()).hash, '#loop');

      // 关键路径走一遍（两种小节各做一次代表性交互）。
      await page.locator('#cut').click();
      await page.locator('#wrong').click();
      await page.locator('#correct').click();
      await page.locator('#flat').click();
      await page.locator('#drop').click();
      await page.locator('#swap').click();
      await page.locator('#other').click();
      await page.locator('#nightTools').waitFor({state: 'visible'});
      await page.locator('#bright').click();
      await page.locator('#middle').click();
      await page.locator('#dark').click();
      await page.locator('#middle').click();
      await setSlider(page, 1400);
      assert.equal(await lampState(page), 'on');
      assert.match(await page.locator('#nightNote').innerText(), /1\.4|门限|灯/);
      // 原理折叠区：键盘 Enter 可展开。
      await page.locator('#summary').focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#theory').evaluate(el => el.open), true, '原理 details 应可键盘展开');
      assert.ok((await page.locator('#explain').innerText()).length > 20, '原理内容为空');

      // 无横向溢出（两个小节都要看一遍）；切回 1.1 时应重做目标实验（回到初始亮灯）。
      for (const section of ['loop', 'night']) {
        await page.locator(section === 'loop' ? '#aLoop' : '#aNight').click();
        if (section === 'loop') await page.locator('#beginLoop').click();
        await page.locator(section === 'loop' ? '#loopTools' : '#nightTools').waitFor({state: 'visible'});
        if (section === 'loop') {
          assert.equal(await page.locator('#cut').isVisible(), true, '切回 1.1 应重做实验并回到抽线前');
          assert.equal(await lampState(page), 'on', '切回 1.1 重做后初始灯应亮');
          assert.equal(await page.locator('#next').isVisible(), false, '切回 1.1 后不应保留完成态');
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 1, label + ' ' + section + ' 横向溢出 ' + overflow);
      }

      // 旧版个人进度键必须原样保留，且不得新增写入。
      const stored = await page.evaluate(() => {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          out[k] = localStorage.getItem(k);
        }
        return out;
      });
      assert.deepEqual(stored, oldKeys, label + '：旧版个人进度被写入、改写或新增了存储键');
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
    await scenario('1.1 认识电阻 · 接回回线：回看预览/断线/错误候选/接回/换画法镜像/等电位与压降/表笔对调/键盘重试', () => loopScenario(url));
    await scenario('2.6 独立复算与回差：初态/边界/两路回到 1600 mV/反复移动/键盘/重置', () => nightScenario(url));
    await scenario('断网桌面 1440×960 与窄屏 390×844：切小节、键盘、反馈、零外链、旧版进度隔离', () => uxScenario(url));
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
