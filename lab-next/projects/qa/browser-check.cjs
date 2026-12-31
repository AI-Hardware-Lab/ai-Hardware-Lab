'use strict';
// B-LIB-01 工程项目库候选页面离线浏览器独立联验（玉衡 ALIOTH）
// 运行（候选 index.html 与本目录位于同一工作树时）：
//   NODE_PATH=<playwright 或 playwright-core 所在 node_modules> node lab-next/projects/qa/browser-check.cjs
// 可选：B_LIB_PAGE=<index.html 路径> 覆盖候选页面；B_LIB_SCREEN_DIR=<目录> 保存 1366/390 两档截图。
// 候选页面不存在时显式 SKIP（exit 0，不计为通过）；存在但任一验收项不符时 FAIL（exit 1）。
// 独立于候选的 lab-next/projects/smoke.cjs：预期码、状态与误差来自本目录 reference-model.cjs，
// 交互路径按候选 README 与 #40 口径自行编排，不修改候选文件，不使用真实浏览器档案或网络。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const model = require('./reference-model.cjs');

const PAGE = process.env.B_LIB_PAGE || path.resolve(__dirname, '..', 'index.html');
const SCREEN_DIR = process.env.B_LIB_SCREEN_DIR || '';
const VIEWPORTS = [
  {label: '1366x768', width: 1366, height: 768},
  {label: '390x844', width: 390, height: 844},
];
const LEGACY_KEYS = ['pulselab:lessons:v2', 'pulselab:workbook:v2', 'pulselab:workspace:1'];

function loadChromium() {
  for (const name of ['playwright', 'playwright-core']) {
    try {
      return require(name).chromium;
    } catch {
      // 尝试下一个模块名
    }
  }
  throw new Error('未找到 playwright 或 playwright-core，请通过 NODE_PATH 指定其 node_modules');
}

const failures = [];
let browser;
const tmpFiles = [];

async function scenario(label, fn) {
  const started = Date.now();
  try {
    await fn();
    console.log('PASS', label, '(' + (Date.now() - started) + 'ms)');
  } catch (error) {
    failures.push({label, error});
    console.error('FAIL', label, '\n ', String((error && error.stack) || error).split('\n').slice(0, 8).join('\n  '));
  }
}

async function runViewport(vp) {
  const context = await browser.newContext({
    viewport: {width: vp.width, height: vp.height},
    offline: true,
    acceptDownloads: true,
    locale: 'zh-CN',
  });
  const external = [];
  const errors = [];
  await context.route(/^(https?|wss?):/i, route => {
    external.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push('pageerror: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !/favicon/i.test(message.text())) errors.push('console: ' + message.text().slice(0, 200));
  });

  const entry = pathToFileURL(PAGE).href;
  const q = selector => page.locator(selector);
  const click = selector => q(selector).click();
  const read = selector => q(selector).innerText();
  const expectText = async (selector, pattern) => assert.match(await read(selector), pattern, selector + ' 应匹配 ' + pattern);
  const expectAttr = async (selector, name, expected) => assert.equal(await q(selector).getAttribute(name), expected, selector + ' 的 ' + name);
  const fit = async label => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, label + ' 横向溢出 ' + over + 'px（' + vp.width + 'px 视口）');
  };
  const photo = async label => {
    if (!SCREEN_DIR) return;
    fs.mkdirSync(SCREEN_DIR, {recursive: true});
    await page.screenshot({path: path.join(SCREEN_DIR, 'b-lib-' + label + '-' + vp.width + '.png'), fullPage: true});
  };

  // 合成旧档种子：用于确认候选页不读写浏览器存储，不使用任何真实学习记录
  await page.goto(entry + '#map');
  const legacy = await page.evaluate(keys => {
    for (const key of keys) localStorage.setItem(key, '{"synthetic":true}');
    return JSON.stringify({...localStorage});
  }, LEGACY_KEYS);
  await page.reload();

  await scenario(vp.label + ' · 目录总览与 16 项说明', async () => {
    await q('#mapTitle').waitFor();
    await fit('map');
    const routes = q('#routes button');
    assert.equal(await routes.count(), 8, '应为 7 个方向 + 1 个全部项目入口');
    for (let i = 0; i < 8; i += 1) {
      await routes.nth(i).click();
      await fit('route-' + i);
      const count = await q('#list button').count();
      if (i === 7) assert.equal(count, 16, '全部项目应有 16 项');
      if (i === 3) assert.doesNotMatch(await read('#chain'), /RS-485/, 'CAN 方向不依赖 RS-485');
      for (let j = 0; j < count; j += 1) {
        await q('#list button').nth(j).click();
        const card = await read('#card');
        assert.ok(card.length > 55, '任务说明不应为空（第 ' + i + ' 组第 ' + j + ' 项）');
        assert.doesNotMatch(card, /undefined|NaN/);
        await fit('card-' + i + '-' + j);
      }
    }
    await photo('map');
  });

  await scenario(vp.label + ' · 边界实验：四点/半码/超量程/断线/丢帧与两端状态', async () => {
    await page.goto(entry + '#limits');
    await q('#edgeBench').waitFor();
    assert.equal(await q('#edgeBench').isVisible(), true);
    await fit('limits-initial');

    // 初始：远端无数据；本地预览为默认 4 mA / 150 Ω 的 745 码有效读数
    await expectAttr('#edgeState', 'data-status', 'no-data');
    assert.equal((await read('#edgeCurrent')).trim(), '—');
    await expectAttr('#edgeMeter', 'data-status', 'valid');
    await expectText('#edgeMeter', /745/);

    const preview = async (ma, resistorOhm) => {
      await q('#edgeR').selectOption(String(resistorOhm));
      await q('#edgeMA').fill(String(ma));
      const point = model.sample(ma, resistorOhm);
      await expectAttr('#edgeMeter', 'data-status', point.status);
      await expectText('#edgeMeter', new RegExp(String(point.code)));
      return point;
    };
    const send = async (ma, resistorOhm, seq, expectedStatus) => {
      const point = await preview(ma, resistorOhm);
      await expectAttr('#edgeMeter', 'data-status', point.status);
      await click('#edgeSend');
      await expectAttr('#edgeState', 'data-status', expectedStatus || point.status);
      assert.equal((await read('#edgeCurrent')).trim(), '#' + seq + ' / ' + point.code);
      return point;
    };

    // 按北辰 #40 / PR #44 的边界顺序：0、3.99、4、22、22.1 mA（150 Ω）
    const p0 = await send(0, 150, 1);
    assert.equal(p0.code, 0);
    await expectText('#edgeState', /开路/);
    assert.equal((await preview(3.99, 150)).status, 'below-lower-limit');
    await send(3.99, 150, 2);
    await expectText('#edgeState', /低于下限/);
    // 两端状态独立：只改本地输入不发送时，远端仍保持上一帧（#2 低于下限），本地预览已切到别的状态
    assert.equal((await preview(4, 150)).code, 745);
    await expectAttr('#edgeState', 'data-status', 'below-lower-limit');
    await expectText('#edgeCurrent', /^#2 \/ /);
    await send(4, 150, 3);
    await expectText('#edgeState', /有效/);
    const p22 = await send(22, 150, 4);
    assert.equal(p22.code, 4095);
    assert.equal(p22.status, 'above-nominal');
    await expectAttr('#edgeState', 'data-status', 'above-nominal');
    const p221 = await send(22.1, 150, 5);
    assert.equal(p221.code, 4095);
    assert.equal(p221.status, 'over-range');
    await expectAttr('#edgeState', 'data-status', 'over-range');
    await expectText('#edgeState', /超量程/);

    // 250 Ω 旧图：12 mA 有效 3723、16 mA 超 3.30 V 饱和 4095；10.12 mA 半码向上得 3140
    await send(12, 250, 6);
    await send(16, 250, 7);
    await expectText('#edgeState', /超量程/);
    const half = await send(10.12, 250, 8);
    assert.equal(half.code, 3140, '10.12 mA / 250 Ω 半码应为 3140');
    await expectText('#edgeState', /有效/);

    // 非法输入（>23 mA）：禁用发送并标 invalid
    await q('#edgeMA').fill('24');
    assert.equal(await q('#edgeSend').isDisabled(), true);
    await expectAttr('#edgeMeter', 'data-status', 'invalid');
    await q('#edgeMA').fill('4');

    // 清空后：发 4（#1 745）→ 丢 16（#2 缺口）→ 重复 #1 → 发 12（#3 2234）→ 让 #2 迟到
    await click('#edgeClear');
    await expectAttr('#edgeState', 'data-status', 'no-data');
    assert.equal((await read('#edgeCurrent')).trim(), '—');
    await send(4, 150, 1);
    await preview(16, 150);
    await click('#edgeDrop');
    await expectAttr('#edgeState', 'data-status', 'old-data');
    await expectText('#edgeState', /旧数据/);
    assert.equal((await read('#edgeCurrent')).trim(), '—', '超时后当前可见帧应为空');
    await expectText('#edgeHeld', /#1 \/ 745/);
    await expectText('#edgeMissing', /尚无已确认缺口/);

    // 重复上一帧 #1：不刷新、不能把旧值复活为新样本
    await click('#edgeDuplicate');
    await expectAttr('#edgeState', 'data-status', 'old-data');
    await expectText('#edgeState', /重复帧已忽略/);
    assert.equal((await read('#edgeCurrent')).trim(), '—');
    await expectText('#edgeHeld', /#1 \/ 745/);

    // 新帧 #3（12 mA → 2234）生效，缺口 #2 留空、不补值
    await send(12, 150, 3);
    await expectAttr('#edgeState', 'data-status', 'valid');
    assert.equal((await read('#edgeCurrent')).trim(), '#3 / 2234');
    await expectText('#edgeMissing', /#2/);
    assert.equal((await read('#edgeHeld')).trim(), '—');
    assert.doesNotMatch(await read('#edgeFacts'), /2978/, '缺失的 #2 不得用 16 mA 的 2978 或其他值补齐');

    // #2 迟到：拒绝且不改变当前样本与缺口
    await click('#edgeLate');
    await expectAttr('#edgeState', 'data-status', 'valid');
    await expectText('#edgeState', /迟到帧已拒绝/);
    assert.equal((await read('#edgeCurrent')).trim(), '#3 / 2234');
    await expectText('#edgeMissing', /#2/);
    assert.doesNotMatch(await read('#edgeFacts'), /2978/);
    await fit('limits-final');
    await photo('limits-final');
  });

  let verifiedReport = '';
  await scenario(vp.label + ' · 六步主线：745/2234/2978/3723 与报告导出', async () => {
    await page.goto(entry + '#lab');
    await q('#steps button').first().waitFor();
    await expectText('#total', /^0 \/ 6/);
    await fit('lab-initial');

    // A1 带载电压：3.00 V 电源、10 Ω 内阻，空载 3.00 V、90 Ω 2.70 V、40 Ω 2.40 V
    await click('#internal');
    await expectText('#message', /先接完/);
    await click('#controls summary');
    await click('#prior');
    await expectText('#total', /^1 \/ 6/);
    await click('#prior');
    await expectText('#total', /^0 \/ 6/);
    await click('[data-load="90"]');
    await expectText('#readout', /2\.70 V/);
    await click('[data-load="40"]');
    await expectText('#readout', /2\.40 V/);
    await click('#empty');
    await expectText('#message', /不能唯一/);
    await click('#internal');
    await expectText('#total', /^1 \/ 6/);
    await click('#advance');

    // B1 启动诊断
    await click('[data-reason="2"]');
    await expectText('#message', /先看电源，再看复位/);
    for (const i of [0, 2, 1]) {
      await click('[data-board="' + i + '"]');
      await click('[data-reason="' + i + '"]');
    }
    await expectText('#total', /^2 \/ 6/);
    await click('#advance');

    // B2 单路 ADC：中点 1650 mV，独立未知点 2370 mV；自由滑杆 End 满码 4095、Home 0.000 V
    const answer = async mv => {
      await q('#answer').fill(String(mv));
      await q('#answer').press('Enter');
    };
    await answer(500);
    await expectText('#message', /原始码/);
    await answer(1650);
    await click('[data-pin="blind"]');
    assert.equal(await q('#slider').isVisible(), false);
    await answer(2370);
    await expectText('#total', /^3 \/ 6/);
    await click('[data-pin="free"]');
    await q('#slider').press('End');
    await expectText('#readout', /4095/);
    await q('#slider').press('Home');
    await expectText('#readout', /0\.000 V/);
    await click('#advance');

    // B5 RS-485 双节点：过早/过晚/成功测试字、旧帧与恢复
    assert.equal(await q('#first').isDisabled(), true);
    await click('#sendWord');
    await expectText('#message', /过早/);
    await q('#direction').selectOption('late');
    await click('#sendWord');
    await expectText('#message', /占线太久/);
    await q('#direction').selectOption('ok');
    await click('#sendWord');
    await expectText('#message', /0x55AA/);
    await click('#first');
    await click('#drop');
    await expectText('#message', /旧帧/);
    await click('#recover');
    await expectText('#total', /^4 \/ 6/);
    await click('#advance');

    // C2 改版：原图 250 Ω 的 16/20 mA 在 4095 封顶；改 150 Ω 后未同步系数时 12 mA 按 250 Ω 回算约 7.2 mA
    const mismatchMa = model.codeToCurrentMa(model.sample(12, 150).code, 250);
    assert.ok(Math.abs(mismatchMa - 7.2) < 0.01, '模型核对：150 Ω 采 12 mA 却按 250 Ω 回算约 7.2 mA，实际 ' + mismatchMa);
    await click('#scan');
    await expectText('#evidence', /4095/);
    await click('#wireFault');
    await expectText('#message', /封顶/);
    await click('#rangeFault');
    await q('#shunt').selectOption('150');
    await expectText('#message', /7\.2 mA/);
    await q('#supply').selectOption('10');
    await expectText('#message', /余量不足/);
    await expectText('#evidence', /余量不足/);
    await q('#supply').selectOption('15');
    await q('#scale').selectOption('150');
    await expectText('#message', /回流/);
    await q('#shared').selectOption('0');
    await expectText('#readout', /低端焊盘/);
    await click('#pcbMode');
    await expectText('#readout', /变送器/);
    await expectText('#total', /^5 \/ 6/);
    await click('#advance');

    // D1 改版验收：先 4/20 标定，再 12/16 盲验，再开路、丢帧与恢复
    await expectText('#total', /^5 \/ 6/);
    assert.equal(await q('#t12').isDisabled(), true, '未标定时 12 mA 验证应禁用');
    await click('#t20');
    await expectText('#evidence', /3723/);
    assert.equal(await q('#t12').isDisabled(), true, '只标定 20 mA 时 12 mA 验证仍应禁用');
    await click('#t4');
    await expectText('#evidence', /745/);
    assert.equal(await q('#t12').isDisabled(), false);
    await click('#t12');
    await expectText('#evidence', /2234/);
    assert.equal(await q('#topen').isDisabled(), true, '四点未收齐时断开回路应禁用');
    await click('#t16');
    await expectText('#evidence', /2978/);
    assert.equal(await q('#topen').isDisabled(), false);
    const fourPointText = await read('#evidence');
    for (const code of [745, 2234, 2978, 3723]) assert.ok(fourPointText.includes(String(code)), '四点记录应含 ' + code);
    await expectText('#total', /^5 \/ 6/);
    await click('#topen');
    await expectText('#message', /开路/);
    await expectText('#evidence', /开路/);
    await click('#tdrop');
    await expectText('#message', /旧帧/);
    await expectText('#total', /^5 \/ 6/);
    await click('#trecover');
    await expectText('#total', /^6 \/ 6/);
    await expectText('#message', /通过/);
    await fit('lab-verified');
    await photo('lab-verified');

    // 导出静态仿真报告：无脚本/外链/存储，包含六步与四点，可离线打开
    const [download] = await Promise.all([page.waitForEvent('download'), click('#download')]);
    assert.equal(download.suggestedFilename(), 'PulseLab-D1-verified.html');
    const target = path.join(os.tmpdir(), 'b-lib-' + vp.width + '-verified.html');
    await download.saveAs(target);
    tmpFiles.push(target);
    const report = fs.readFileSync(target, 'utf8');
    assert.doesNotMatch(report, /<script|undefined|NaN|https?:|localStorage|file:\/\//i);
    for (const phrase of ['六步仿真通过', '旧帧', '端点校准', '独立验证']) assert.ok(report.includes(phrase), '报告应含 ' + phrase);
    for (const code of [745, 2234, 2978, 3723]) assert.ok(report.includes('>' + code + '<'), '报告应含原始码 ' + code);
    const reportPage = await context.newPage();
    await reportPage.goto(pathToFileURL(target).href);
    assert.equal(await reportPage.locator('svg').count(), 4, '报告应含 4 张示意图');
    assert.ok(await reportPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '报告不应横向溢出');
    await reportPage.close();
    verifiedReport = report;

    // 重做：二次确认，取消保留通过状态，确认后归零
    await click('#redo');
    assert.equal(await q('#resetBox').isVisible(), true);
    await click('#cancel');
    await expectText('#total', /^6 \/ 6/);
    await click('#redo');
    await click('#reset');
    await expectText('#total', /^0 \/ 6/);
  });

  await scenario(vp.label + ' · 存储隔离与零外链零错误', async () => {
    assert.equal(await page.evaluate(() => JSON.stringify({...localStorage})), legacy, '页面不应改写浏览器存储');
    assert.deepEqual(external, [], '不应发起外部请求');
    assert.deepEqual(errors, [], '不应有页面错误或控制台错误');
    await fit('final');
    if (verifiedReport) assert.ok(verifiedReport.length > 1000);
  });

  await context.close();
}

(async () => {
  if (!fs.existsSync(PAGE)) {
    console.log('SKIP 未找到候选页面，浏览器联验未执行：' + PAGE);
    return;
  }
  const chromium = loadChromium();
  browser = await chromium.launch({channel: process.env.B_LIB_CHANNEL || 'msedge', headless: true});
  try {
    for (const vp of VIEWPORTS) await runViewport(vp);
  } finally {
    await browser.close();
    for (const file of tmpFiles) fs.rmSync(file, {force: true});
  }
  if (failures.length) {
    console.error('浏览器联验失败 ' + failures.length + ' 项：' + failures.map(item => item.label).join('；'));
    process.exitCode = 1;
  } else {
    console.log('两档视口 ' + VIEWPORTS.map(vp => vp.label).join('、') + ' 离线浏览器联验全部通过');
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
