'use strict';
// B-QA-01 浏览器回归（隔离 Edge/Chrome，断网 file://）。
// 覆盖：课堂/内嵌工作台/独立仿真器离线问答、首课分步、桌面与 390px 学习目录、合成旧档、收藏计提示及 40/59/60 边界。
// 运行：node tests/ask-nav-ui.cjs（需本机 Playwright 与 Edge/Chrome；脚本自带构建，无需个人浏览器档案）。
// 默认按 #23 的候选组合（S-LEARN-01 c947f01 + P-ASK-01 + A-NAV-01）严格验收；合入候选前可设 BQA_BASELINE=1 跑基线可验部分，候选专属场景会显式 SKIP。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {execFileSync} = require('node:child_process');

let chromium;
try {
  chromium = require('playwright').chromium;
} catch {
  chromium = require(path.resolve(process.execPath, '../../node_modules/playwright')).chromium;
}

const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = process.env.PULSE_SCREEN_DIR || '';
const STEPS_FILE = path.join(ROOT, 'sirius', 'content', 'learning-steps.json');
// 默认按 #23 的候选组合严格验收；BQA_BASELINE=1 只跑合入候选前的基线可验证部分并显式 SKIP 候选专属场景。
const BASELINE = process.env.BQA_BASELINE === '1';
const failures = [];
let browser;

function skipCandidate(name) {
  console.log('SKIP', name, '（候选未合入，BQA_BASELINE=1）');
}

function shot(page, name) {
  if (SHOT_DIR) return page.screenshot({path: path.join(SHOT_DIR, 'bqa-' + name + '.png')});
  return Promise.resolve();
}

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
  const context = await browser.newContext({viewport, acceptDownloads: true, offline: true, locale: 'zh-CN'});
  const external = [];
  const errors = [];
  await context.route(/^(https?|wss?):/i, route => {
    external.push(route.request().url());
    return route.abort();
  });
  return {context, external, errors};
}

function watch(page, errors) {
  page.on('pageerror', error => errors.push('pageerror: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !/favicon/i.test(message.text())) errors.push('console: ' + message.text().slice(0, 240));
  });
}

function checkClean(env) {
  assert.deepEqual(env.external, [], '离线页面出现外部请求：' + env.external.join(', '));
  assert.deepEqual(env.errors, [], '页面错误：\n' + env.errors.join('\n'));
}

async function waitAnswerText(root, pattern, timeout = 5000) {
  const box = root.locator('.qaAnswer').first();
  const page = typeof root.page === 'function' ? root.page() : root;
  const deadline = Date.now() + timeout;
  let text = '';
  while (Date.now() < deadline) {
    text = (await box.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    if (pattern.test(text)) return text;
    await page.waitForTimeout(80);
  }
  return text;
}

async function answerIn(root, query) {
  const input = root.locator('.qaQuery, [data-qa="query"]').first();
  const page = typeof root.page === 'function' ? root.page() : root;
  if (!(await input.isVisible().catch(() => false))) {
    const toggle = root.locator('#askSelected');
    if (await toggle.count() && await toggle.first().isVisible().catch(() => false)) await toggle.first().click();
  }
  await input.waitFor({state: 'visible'});
  await input.fill(query);
  await input.press('Enter');
  await page.waitForTimeout(120);
  const box = root.locator('.qaAnswer').first();
  const text = await box.innerText();
  return text.replace(/\s+/g, ' ').trim();
}

async function openEmbedded(page) {
  await page.locator('#openFree').click();
  await page.waitForFunction(() => !!document.querySelector('iframe')?.contentWindow?.PulseWorkbench);
  await page.locator('#loadingBoard').waitFor({state: 'hidden'});
  return page.frames().find(frame => frame.url() === 'about:srcdoc');
}

async function loadSample(page, frame, index, namePattern) {
  const dialogOpen = await page.locator('#allSamples').evaluate(el => el.open).catch(() => false);
  if (!dialogOpen) {
    // 自由搭建的“示例电路”按钮与实搭共用 #benchGrade。
    await page.locator('#benchGrade').click();
    await page.locator('#allSamples').waitFor({state: 'visible'});
  }
  await page.locator('[data-sample="' + index + '"]').click();
  await page.waitForFunction(pattern => {
    const name = document.querySelector('iframe')?.contentWindow?.PulseWorkbench?.current()?.name || '';
    return new RegExp(pattern).test(name);
  }, namePattern);
  await page.waitForTimeout(120);
  return frame;
}

async function ensureDockOpen(frame) {
  const dock = frame.locator('.qaDock');
  if (!(await dock.isVisible().catch(() => false))) {
    const toggle = frame.locator('#askSelected');
    if (await toggle.isVisible().catch(() => false)) await toggle.click();
  }
  await dock.waitFor({state: 'visible'});
}

async function selectPart(frame, id) {
  // 与画布点选等价的公开选择接口，避免侧栏/助手浮层挡住画布中心。
  await frame.evaluate(partId => PulseWorkbench.select(partId), id);
  await frame.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function classroomOfflineQa(url) {
  for (const [label, viewport] of [['desktop', {width: 1440, height: 960}], ['narrow', {width: 390, height: 844}]]) {
    await scenario('课堂离线问答 · ' + label, async () => {
      const env = await openEnv(viewport);
      const page = await env.context.newPage();
      watch(page, env.errors);
      try {
        await page.goto(url + '#1');
        await page.waitForFunction(() => window.PulseHub && id === 0);
        await page.locator('#openGuide').click();
        const dialog = page.locator('#partHelp');
        await dialog.waitFor({state: 'visible'});
        const hasSteps = await dialog.locator('[data-qa-step="role"]').count() === 1;
        if (!hasSteps && !BASELINE) {
          throw new Error('课堂缺少首课分步按钮 [data-qa-step="role"]（需合入 P-ASK-01 候选）');
        }
        if (hasSteps) {
          // 首课四步：作用 → 预测 → 测量 → 复盘，可回看并直接问引脚。
          for (const name of ['role', 'predict', 'measure', 'review']) {
            assert.equal(await dialog.locator('[data-qa-step="' + name + '"]').count(), 1, '缺少首课分步按钮 ' + name);
          }
          await dialog.locator('[data-qa-step="role"]').click();
          assert.match(await waitAnswerText(dialog, /分压上臂/), /分压上臂/);
          await dialog.locator('[data-qa-step="predict"]').click();
          const predictText = await waitAnswerText(dialog, /20\s*kΩ/);
          assert.match(predictText, /10\s*kΩ/, '预测步骤应提到原值 10 kΩ');
          assert.match(predictText, /20\s*kΩ/, '预测步骤应提到改值 20 kΩ');
          await dialog.locator('[data-qa-step="measure"]').click();
          assert.match(await waitAnswerText(dialog, /R2|公共端|副本/), /R2|公共端|副本/);
          await dialog.locator('[data-qa-step="review"]').click();
          const reviewText = await waitAnswerText(dialog, /1\.67\s*V/);
          assert.match(reviewText, /1\.00\s*V/, '复盘步骤应核对改值后的中点读数');
          await dialog.locator('[data-qa-step="role"]').click();
          assert.match(await waitAnswerText(dialog, /分压上臂/), /分压上臂/, '四步之间应能回看作用');
          await dialog.locator('[data-qact="pin"]').first().click();
          assert.match(await waitAnswerText(dialog, /左端|右端|V1|端子/), /左端|右端|V1|R2|端子/);
        } else {
          skipCandidate('课堂首课四步与引脚查询');
        }
        assert.match(await answerIn(dialog, 'R1 起什么作用'), /分压上臂|上臂/);
        assert.match(await answerIn(dialog, '单独把 R1 从 10 kΩ 调到 20 kΩ，中点电压怎么变'), /降低|变小|降/);
        assert.match(await answerIn(dialog, '电容有什么用'), /储能|电容/);
        assert.match(await answerIn(dialog, 'R1 怎么测'), /地|中点/);
        assert.match(await answerIn(dialog, 'R99 怎么测'), /没有 R99/);
        await shot(page, 'classroom-' + label);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 1, label + ' 横向溢出 ' + overflow);
        await page.keyboard.press('Escape');
        assert.equal(await dialog.evaluate(el => el.open), false);
        checkClean(env);
      } finally {
        await env.context.close();
      }
    });
  }
}

async function embeddedOfflineQa(url) {
  await scenario('内嵌工作台离线问答 · 选器件/换图/悬空/快照', async () => {
    const env = await openEnv({width: 1440, height: 960});
    const page = await env.context.newPage();
    watch(page, env.errors);
    try {
      await page.goto(url);
      await page.waitForFunction(() => window.PulseHub);
      const frame = await openEmbedded(page);
      await loadSample(page, frame, 3, '可调稳压');
      assert.equal(await page.locator('#askSelected').count(), 0, '父页面不应出现第二个助手入口');
      assert.equal(await frame.locator('#askSelected').count(), 1);

      await selectPart(frame, 'R1');
      await ensureDockOpen(frame);
      const before = JSON.stringify(await frame.evaluate(() => PulseWorkbench.current()));
      assert.match(await answerIn(frame, 'R1 起什么作用'), /稳压反馈上臂|反馈分压/);
      assert.match(await answerIn(frame, '电容有什么用'), /储能|电容/);
      assert.match(await answerIn(frame, 'MOS 管工作原理'), /栅极|源极/);
      assert.match(await answerIn(frame, 'R99 怎么测'), /没有 R99/);
      assert.equal(JSON.stringify(await frame.evaluate(() => PulseWorkbench.current())), before, '提问改动了电路快照');

      // 换图：可调稳压 → RC 低通，R1 的作用与快照都要跟着当前接法更新。
      await loadSample(page, frame, 28, 'RC 低通');
      await selectPart(frame, 'R1');
      await ensureDockOpen(frame);
      const beforeRc = JSON.stringify(await frame.evaluate(() => PulseWorkbench.current()));
      const rcAnswer = await answerIn(frame, 'R1 起什么作用');
      assert.match(rcAnswer, /RC 低通|充放电/);
      assert.doesNotMatch(rcAnswer, /稳压反馈上臂/);
      await selectPart(frame, 'C1');
      assert.match(await answerIn(frame, 'C1 起什么作用'), /RC 低通|充放电/);
      assert.equal(JSON.stringify(await frame.evaluate(() => PulseWorkbench.current())), beforeRc);

      // 悬空端子：只改隔离页面的临时副本，不保存草稿。
      await frame.evaluate(() => {
        const copy = JSON.parse(JSON.stringify(PulseWorkbench.current()));
        copy.wires = copy.wires.filter(wire => !wire.from.startsWith('R1:') && !wire.to.startsWith('R1:'));
        PulseWorkbench.open(copy);
      });
      await page.waitForTimeout(200);
      await selectPart(frame, 'R1');
      assert.match(await answerIn(frame, 'R1 起什么作用'), /接法尚未确认|核对|未接/);
      await shot(page, 'embedded-qa');
      checkClean(env);
    } finally {
      await env.context.close();
    }
  });
}

function syntheticArchive() {
  const exercises = (ok, wrong) => [0, 1, 2, 3].map(i => ({
    value: ok ? '合成值 ' + i : i === 0 ? '0' : '',
    last: ok ? '合成值 ' + i : i === 0 ? '0' : '',
    ok: ok ? true : i === 0 ? false : null,
    checked: ok || i === 0,
    wrong: wrong && i === 0,
    tries: ok || i === 0 ? 1 : 0,
  }));
  return {
    format: 'PulseLab.study',
    version: 5,
    date: '2026-12-30T00:00:00.000Z',
    lessons: {
      lastLesson: 39,
      0: {p: {}, reference: null, seen: {}, done: true, answer: 1, note: '合成旧档：第 1 课分压记录', cursor: 0.1, current: 2, exercises: exercises(true, false)},
      1: {p: {}, reference: null, seen: {}, done: false, answer: null, note: '合成旧档：第 2 课错题记录', cursor: 0.1, current: 0, exercises: exercises(false, true)},
      39: {p: {}, reference: null, seen: {}, done: true, answer: 1, note: '合成旧档：第 40 课原课笔记', cursor: 0.1, current: 1, exercises: exercises(true, false)},
    },
    book: {
      slots: {},
      progress: {},
      growth: {
        goal: 35,
        days: {'2026-12-29': {sec: 300, a: 2, k: 1, ids: [1]}},
        lessons: {
          1: {sec: 300, done: 15, miss: 0, last: '2026-12-29', due: '2026-12-30', stage: 1, stats: Array(12).fill(0), revision: 0, examMiss: 0},
          2: {sec: 60, done: 0, miss: 1, last: '2026-12-29', due: '2026-12-30', stage: 0, stats: Array(12).fill(0), revision: 0, examMiss: 0},
        },
        exams: {},
        projects: {},
        sheets: {},
        layouts: {},
        path: {
          course: {
            1: {tasks: {}, errors: {}, first: 1, correct: 1, independent: 1, solved: 1, hints: 2, delayed: 0, retained: 0, failed: 0, recall: 0, assisted: 0},
          },
          partCoach: {
            attempts: 4,
            correct: 3,
            saved: [{date: '2026-12-30', title: 'R1 · 电阻', q: 'R1 起什么作用', answer: '分压上臂，中点 1.667 V'}],
          },
        },
      },
    },
  };
}

async function importArchive(page, url, data) {
  await page.goto(url);
  await page.waitForFunction(() => window.PulseHub);
  await page.locator('#backupBtn').click();
  await page.locator('#packFile').setInputFiles({name: '合成旧档-v5.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))});
  await page.locator('#applyPack').click();
  await page.locator('#importState').waitFor({state: 'visible'});
  assert.match(await page.locator('#importState').innerText(), /已恢复/);
  await page.locator('[data-close="restoreDialog"]').click();
}

async function archiveRoundTrip(url) {
  await scenario('合成旧档导入、收藏与计提示、导出回读', async () => {
    const archive = syntheticArchive();
    const env = await openEnv({width: 1440, height: 960});
    const page = await env.context.newPage();
    watch(page, env.errors);
    let exported;
    try {
      await importArchive(page, url, archive);
      await page.goto(url + '#1');
      await page.waitForFunction(() => window.PulseHub && id === 0);
      assert.equal(await page.locator('#notes').inputValue(), '合成旧档：第 1 课分压记录');
      const state = await page.evaluate(() => {
        const g = PulseHub.growth();
        const shelf = LabMentor.shelf(g);
        return {goal: g.goal, hints: LabPath.summary(g, 1).hints, attempts: shelf.attempts, correct: shelf.correct, saved: shelf.saved, wrong: document.getElementById('wrong').textContent};
      });
      assert.equal(state.goal, 35);
      assert.equal(state.hints, 2);
      assert.equal(state.attempts, 4);
      assert.equal(state.correct, 3);
      assert.deepEqual(state.saved, archive.book.growth.path.partCoach.saved);
      assert.match(state.wrong, /2/);

      // 第 40 课原课笔记与独立专项入口并存，专项记录独立保存。
      await page.goto(url + '#40');
      await page.waitForFunction(() => id === 39);
      assert.equal(await page.locator('#notes').inputValue(), '合成旧档：第 40 课原课笔记');
      assert.ok(await page.locator('#pair40Start').isVisible(), '第 40 课独立专项入口丢失');

      // 在实搭模式打开一次元件助手应计入提示，且重复打开不重复计数。
      await page.goto(url + '#1');
      await page.waitForFunction(() => id === 0);
      await page.locator('#openBuild').click();
      await page.waitForFunction(() => !!document.querySelector('iframe')?.contentWindow?.PulseWorkbench);
      await page.locator('#loadingBoard').waitFor({state: 'hidden'});
      const frame = page.frames().find(item => item.url() === 'about:srcdoc');
      await selectPart(frame, 'R1');
      await ensureDockOpen(frame);
      await page.waitForTimeout(150);
      const afterHint = await page.evaluate(() => LabPath.summary(PulseHub.growth(), 1).hints);
      assert.equal(afterHint, 3);

      await page.locator('#backHome').click();
      await page.locator('#backupBtn').click();
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#writePack').click()]);
      exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8').replace(/^\uFEFF/, ''));
      assert.equal(exported.version, 6);
      assert.equal(exported.lessons[0].note, '合成旧档：第 1 课分压记录');
      assert.deepEqual(exported.book.growth.path.partCoach.saved, archive.book.growth.path.partCoach.saved);
      assert.equal(exported.book.growth.path.course['1'].hints, 3);
      await page.locator('[data-close="restoreDialog"]').click();
      checkClean(env);
    } finally {
      await env.context.close();
    }

    // 新隔离档案导入刚导出的 v6 备份，核对收藏、提示与原课/盲测边界。
    await scenario('导出 v6 备份在全新档案恢复并保持 59/60 盲测', async () => {
      const env = await openEnv({width: 1440, height: 960});
      const page = await env.context.newPage();
      watch(page, env.errors);
      try {
        await importArchive(page, url, exported);
        await page.goto(url + '#1');
        await page.waitForFunction(() => id === 0);
        const restored = await page.evaluate(() => {
          const g = PulseHub.growth();
          return {goal: g.goal, hints: LabPath.summary(g, 1).hints, saved: LabMentor.shelf(g).saved};
        });
        assert.equal(restored.goal, 35);
        assert.equal(restored.hints, 3);
        assert.deepEqual(restored.saved, archive.book.growth.path.partCoach.saved);
        for (const n of [59, 60]) {
          await page.goto(url + '#' + n);
          await page.waitForFunction(num => id === num - 1, n);
          assert.equal(await page.locator('#solution').evaluate(el => el.hidden), true, '第 ' + n + ' 课交卷前展示了参考解');
          assert.equal((await page.locator('#solutionText').innerText()).trim(), '', '第 ' + n + ' 课交卷前有答案文本');
          assert.equal((await page.locator('#response').innerText()).trim(), '');
          const open = await page.evaluate(() => getComputedStyle(document.getElementById('solution')).display !== 'none' && !document.getElementById('solution').hidden);
          assert.equal(open, false);
        }
        checkClean(env);
      } finally {
        await env.context.close();
      }
    });
  });
}

async function standaloneQa(url, label) {
  await scenario('独立仿真器离线问答 · ' + label, async () => {
    const env = await openEnv({width: 1440, height: 960});
    const page = await env.context.newPage();
    watch(page, env.errors);
    try {
      await page.goto(url);
      await page.waitForFunction(() => !!document.getElementById('project') && document.querySelectorAll('[data-part]').length > 0);
      await page.waitForTimeout(250);
      if (!(await page.locator('#askSelected').count())) {
        if (!BASELINE) throw new Error(label + ' 缺少独立仿真器问答入口 #askSelected（需合入 P-ASK-01 候选）');
        skipCandidate('独立仿真器问答入口 · ' + label);
        checkClean(env);
        return;
      }
      const hit = page.locator('[data-part="R1"] > g > rect').first();
      if (await hit.count()) await hit.click({force: true});
      else await page.locator('[data-part="R1"]').first().click({force: true});
      if (!(await page.locator('#askSelected').first().isVisible().catch(() => false))) {
        if (await page.locator('#openInfo').isVisible().catch(() => false)) await page.locator('#openInfo').click();
        await page.waitForTimeout(100);
      }
      assert.equal(await page.locator('#askSelected').count(), 1, label + ' 应只有一个助手入口');
      await page.locator('#askSelected').first().click();
      await page.locator('.qaDock').first().waitFor({state: 'visible'});
      const before = await page.evaluate(() => localStorage.getItem('pulselab:workspace:1'));
      assert.match(await answerIn(page, 'R1 起什么作用'), /RC 低通|充放电|电阻/);
      assert.match(await answerIn(page, '电容有什么用'), /储能|电容/);
      assert.match(await answerIn(page, 'R99 怎么测'), /没有 R99/);
      const after = await page.evaluate(() => localStorage.getItem('pulselab:workspace:1'));
      assert.equal(after, before, label + ' 提问改动了工程存档');
      await shot(page, label);
      checkClean(env);
    } finally {
      await env.context.close();
    }
  });
}

async function directoryScenario(url) {
  const hasStepsFile = fs.existsSync(STEPS_FILE);
  if (!hasStepsFile && !BASELINE) throw new Error('未找到 sirius/content/learning-steps.json，需与 S-LEARN-01 组合验证');
  const unitGoal = hasStepsFile
    ? new Map(JSON.parse(fs.readFileSync(STEPS_FILE, 'utf8')).units.map(item => [item.start, item.goal]))
    : new Map();

  const seed = page => page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('pulselab:lessons:v2'));
    const base = JSON.parse(JSON.stringify(st[0]));
    st[0] = {...st[0], done: true, note: '合成进度笔记', exercises: base.exercises.map((e, i) => ({...e, ok: true, checked: true, value: String(i + 1), wrong: false}))};
    st[1] = {...base, done: false, note: '合成错题笔记', exercises: base.exercises.map((e, i) => i === 0 ? {...e, ok: false, checked: true, value: '0', wrong: true} : {...e})};
    localStorage.setItem('pulselab:lessons:v2', JSON.stringify(st));
  });

  await scenario('学习目录与进度 · 桌面 1440px', async () => {
    const env = await openEnv({width: 1440, height: 960});
    const page = await env.context.newPage();
    watch(page, env.errors);
    try {
      await page.goto(url);
      await page.waitForFunction(() => window.PulseHub);
      await seed(page);
      await page.goto(url + '#1');
      await page.reload();
      await page.waitForFunction(() => window.PulseHub && id === 0);
      const candidate = await page.evaluate(() => !!document.querySelector('#menu details.navUnit[data-unit]')
        && !!window.LabLearningSteps && Array.isArray(window.LabLearningSteps.units));
      if (!candidate) {
        if (!BASELINE) throw new Error('学习目录候选未生效：缺少 #menu details.navUnit 或 window.LabLearningSteps（需合入 A-NAV-01/P-ASK-01）');
        const legacy = await page.evaluate(() => ({
          ids: [...document.querySelectorAll('#menu [data-id]')].map(el => Number(el.dataset.id)),
          current: document.querySelector('#menu [aria-current="step"]')?.dataset.id,
          jump: [...document.getElementById('jump').options].map(o => Number(o.value)),
          done: document.querySelector('#menu [data-id="0"]')?.classList.contains('done'),
          doneText: document.querySelector('#menu [data-id="0"]')?.textContent || '',
          qflag: document.querySelector('#menu [data-id="1"] .qflag')?.getAttribute('aria-label') || '',
          groups: document.querySelectorAll('#jump optgroup').length,
        }));
        assert.deepEqual(legacy.ids, Array.from({length: 120}, (_, i) => i), '基线目录应有 120 个课号');
        assert.equal(legacy.current, '0');
        assert.deepEqual(legacy.jump, Array.from({length: 120}, (_, i) => i));
        assert.equal(legacy.done, true, '基线已完成状态丢失');
        assert.match(legacy.doneText, /✓/);
        assert.match(legacy.qflag, /错题/);
        assert.equal(legacy.groups, 0, '基线 #jump 不应已有 optgroup');
        // 桌面宽度下 #jump 隐藏，直接点目录里的课号按钮。
        await page.locator('#menu [data-id="59"]').click();
        await page.waitForFunction(() => id === 59 && location.hash === '#60');
        assert.equal(await page.locator('#menu [aria-current="step"]').getAttribute('data-id'), '59');
        await shot(page, 'directory-baseline');
        checkClean(env);
        skipCandidate('桌面十单元折叠目录、先修链接与单元目标');
        return;
      }
      if (unitGoal.size !== 10) throw new Error('候选目录已生效但 learning-steps.json 缺失或不是 10 个单元');
      const data = await page.evaluate(() => {
        const menu = document.getElementById('menu');
        const details = [...menu.querySelectorAll('details.navUnit')];
        const links = [...menu.querySelectorAll('[data-id]')];
        return {
          details: details.map(d => ({unit: d.dataset.unit, open: d.open, count: d.querySelectorAll('[data-id]').length, text: d.textContent.replace(/\s+/g, ' ')})),
          ids: links.map(el => Number(el.dataset.id)),
          buttons: menu.querySelectorAll('button').length,
          current: menu.querySelector('[aria-current="step"]')?.dataset.id,
          done: {id: menu.querySelector('[data-id="0"]')?.classList.contains('done'), text: menu.querySelector('[data-id="0"]')?.textContent || '', qflag: menu.querySelector('[data-id="1"] .qflag')?.getAttribute('aria-label') || ''},
          jumpGroups: [...document.getElementById('jump').querySelectorAll('optgroup')].map(g => ({label: g.label, count: g.children.length})),
          jumpValues: [...document.getElementById('jump').options].map(o => Number(o.value)),
          pre: !!document.querySelector('#menu [data-nav-pre="1"]'),
        };
      });
      assert.equal(data.details.length, 10, '#menu 应按十单元渲染 10 个 details.navUnit');
      assert.deepEqual(data.details.map(d => d.unit), Array.from({length: 10}, (_, i) => String(i)));
      for (const [i, d] of data.details.entries()) {
        assert.equal(d.count, 12, '第 ' + (i + 1) + ' 单元应有 12 课');
        assert.ok(d.text.includes(unitGoal.get(i * 12 + 1)), '第 ' + (i + 1) + ' 单元缺少目标：' + unitGoal.get(i * 12 + 1));
      }
      assert.deepEqual(data.ids, Array.from({length: 120}, (_, i) => i), '120 个课号应不重不漏按序排列');
      assert.equal(data.buttons, 0, '目录内不应新增 button');
      assert.deepEqual(data.details.filter(d => d.open).map(d => d.unit), ['0'], '默认只展开当前课所在单元');
      assert.equal(data.current, '0');
      assert.equal(data.done.id, true, '已完成课程缺少 done 状态');
      assert.match(data.done.text, /0?1/, '已完成课程仍应显示可见课号');
      assert.match(data.done.qflag, /错题/);
      assert.equal(data.jumpGroups.length, 10, '#jump 应同步 10 个 optgroup');
      assert.ok(data.jumpGroups.every((g, i) => g.count === 12 && /第\s*\d+\s*单元/.test(g.label)), JSON.stringify(data.jumpGroups));
      assert.deepEqual(data.jumpValues, Array.from({length: 120}, (_, i) => i));

      // 键盘：summary 用 Enter 展开，课号链接用 Enter 跳转。
      const unit2 = page.locator('#menu details.navUnit[data-unit="1"]');
      await unit2.locator('summary').focus();
      await page.keyboard.press('Enter');
      assert.equal(await unit2.evaluate(el => el.open), true, 'summary 键盘 Enter 未展开单元');
      await page.locator('#menu [data-id="12"]').focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => id === 12 && location.hash === '#13');
      assert.equal(await page.locator('#menu [aria-current="step"]').getAttribute('data-id'), '12');
      assert.equal(await page.locator('#menu details.navUnit[data-unit="1"]').evaluate(el => el.open), true);

      // 12→13 与先修回看。
      await page.goto(url + '#4');
      await page.waitForFunction(() => id === 3);
      const pre = await page.evaluate(() => LabConcepts.info(4).pre);
      assert.ok(pre.length > 0);
      const preLink = page.locator('#menu [data-nav-pre="' + pre[0] + '"]');
      assert.equal(await preLink.count(), 1, '当前课缺少先修课链接');
      assert.equal(await preLink.getAttribute('href'), '#' + pre[0]);
      await preLink.click();
      await page.waitForFunction(n => id === n - 1 && location.hash === '#' + n, pre[0]);

      // 手动展开的单元在重绘与切课后保持，不被意外收起。
      await page.goto(url + '#1');
      await page.waitForFunction(() => id === 0);
      const unit3 = page.locator('#menu details.navUnit[data-unit="3"]');
      await unit3.locator('summary').click();
      assert.equal(await unit3.evaluate(el => el.open), true);
      await page.evaluate(() => {
        states[0].note = '进度重绘保留展开单元';
        save();
        showProgress();
      });
      assert.equal(await unit3.evaluate(el => el.open), true, 'showProgress 重绘意外收起了手动展开的单元');
      if (!(await unit2.evaluate(el => el.open))) await unit2.locator('summary').click();
      await page.locator('#menu [data-id="12"]').click();
      await page.waitForFunction(() => id === 12 && location.hash === '#13');
      assert.equal(await unit3.evaluate(el => el.open), true, '切课后意外收起了学员正在浏览的单元');

      // 40、59、60、61、120 与刷新定位。
      for (const lesson of [40, 59, 60, 61, 120]) {
        await page.goto(url + '#' + lesson);
        await page.waitForFunction(n => id === n - 1, lesson);
        const current = await page.locator('#menu [aria-current="step"]').getAttribute('data-id');
        assert.equal(current, String(lesson - 1), '第 ' + lesson + ' 课目录定位错误');
        const openUnits = await page.locator('#menu details.navUnit').evaluateAll(list => list.filter(el => el.open).map(el => el.dataset.unit));
        assert.deepEqual(openUnits, [String(Math.floor((lesson - 1) / 12))], '第 ' + lesson + ' 课默认展开单元不对');
        if (lesson === 59 || lesson === 60) {
          const text = await page.locator('#menu').innerText();
          assert.match(text, /盲测/, '第 ' + lesson + ' 课目录应标明独立盲测');
          assert.equal(await page.locator('#menu [data-nav-pre]').count(), 0, '第 ' + lesson + ' 课不应输出先修线索');
        }
      }
      await page.reload();
      await page.waitForFunction(() => id === 119);
      assert.deepEqual(await page.locator('#menu details.navUnit').evaluateAll(list => list.filter(el => el.open).map(el => el.dataset.unit)), ['9']);
      assert.equal(await page.locator('#menu [aria-current="step"]').getAttribute('data-id'), '119');
      await shot(page, 'directory-desktop');
      checkClean(env);
    } finally {
      await env.context.close();
    }
  });

  await scenario('学习目录与进度 · 窄屏 390px', async () => {
    const env = await openEnv({width: 390, height: 844});
    const page = await env.context.newPage();
    watch(page, env.errors);
    try {
      await page.goto(url);
      await page.waitForFunction(() => window.PulseHub);
      await seed(page);
      await page.goto(url + '#1');
      await page.reload();
      await page.waitForFunction(() => window.PulseHub && id === 0);
      const candidate = await page.evaluate(() => !!document.querySelector('#mobileNavLinks')
        || !!document.querySelector('#menu details.navUnit[data-unit]'));
      if (!candidate) {
        if (!BASELINE) throw new Error('窄屏目录候选未生效：缺少 #mobileNavLinks 与十单元分组（需合入 A-NAV-01）');
        const legacy = await page.evaluate(() => {
          const sel = document.getElementById('jump');
          return {
            visible: !!(sel.offsetWidth || sel.offsetHeight || sel.getClientRects().length),
            values: [...sel.options].map(o => Number(o.value)),
            groups: sel.querySelectorAll('optgroup').length,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
          };
        });
        assert.equal(legacy.visible, true, '基线窄屏 #jump 不可见');
        assert.deepEqual(legacy.values, Array.from({length: 120}, (_, i) => i));
        assert.equal(legacy.groups, 0, '基线 #jump 不应已有 optgroup');
        assert.ok(legacy.overflow <= 1, '基线窄屏横向溢出 ' + legacy.overflow);
        await page.locator('#jump').selectOption('12');
        await page.waitForFunction(() => id === 12 && location.hash === '#13');
        await shot(page, 'directory-baseline-narrow');
        checkClean(env);
        skipCandidate('窄屏十单元分组、先修/下一步链接');
        return;
      }
      const jump = await page.evaluate(() => {
        const sel = document.getElementById('jump');
        return {
          visible: !!(sel.offsetWidth || sel.offsetHeight || sel.getClientRects().length),
          groups: [...sel.querySelectorAll('optgroup')].map(g => ({label: g.label, count: g.children.length})),
          values: [...sel.options].map(o => Number(o.value)),
          nav: !!document.getElementById('mobileNavLinks'),
          buttons: document.getElementById('mobileNavLinks')?.querySelectorAll('button').length || 0,
        };
      });
      assert.equal(jump.visible, true, '窄屏 #jump 不可见');
      assert.equal(jump.groups.length, 10, '窄屏 #jump 应分组 10 个单元');
      assert.ok(jump.groups.every((g, i) => g.count === 12 && /第\s*\d+\s*单元/.test(g.label)), JSON.stringify(jump.groups));
      assert.deepEqual(jump.values, Array.from({length: 120}, (_, i) => i));
      assert.equal(jump.nav, true, '窄屏缺少 #mobileNavLinks 先修与下一步');
      assert.equal(jump.buttons, 0, '窄屏目录导航不应新增 button');

      await page.locator('#jump').selectOption('12');
      await page.waitForFunction(() => id === 12 && location.hash === '#13');
      const narrowInfo = await page.evaluate(() => {
        const pre = LabConcepts.info(13).pre;
        const nav = document.getElementById('mobileNavLinks');
        const links = [...nav.querySelectorAll('a')].map(a => ({href: a.getAttribute('href'), pre: a.dataset.navPre || ''}));
        return {pre, links, text: nav.innerText};
      });
      assert.ok(narrowInfo.pre.length > 0);
      assert.ok(narrowInfo.links.some(link => link.href === '#' + narrowInfo.pre[0]), '窄屏缺少先修课链接：' + JSON.stringify(narrowInfo.links));
      for (const lesson of [59, 60]) {
        await page.locator('#jump').selectOption(String(lesson - 1));
        await page.waitForFunction(n => id === n - 1, lesson);
        const nav = await page.evaluate(() => ({text: document.getElementById('mobileNavLinks').innerText, pre: document.querySelectorAll('#mobileNavLinks [data-nav-pre]').length}));
        assert.match(nav.text, /盲测/, '窄屏第 ' + lesson + ' 课应提示独立盲测');
        assert.equal(nav.pre, 0, '窄屏第 ' + lesson + ' 课不应展示先修线索');
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 1, '窄屏横向溢出 ' + overflow);
      await shot(page, 'directory-narrow');
      checkClean(env);
    } finally {
      await env.context.close();
    }
  });
}

(async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-bqa-'));
  try {
    const classroomHtml = require('../build.cjs')();
    const classroomFile = path.join(temp, 'cloud-classroom.html');
    fs.writeFileSync(classroomFile, classroomHtml);
    const classroomUrl = pathToFileURL(classroomFile).href;
    const simSourceUrl = pathToFileURL(path.join(ROOT, 'sim', 'index.html')).href;
    const simRelease = path.join(temp, 'sim-release.html');
    execFileSync(process.execPath, [path.join(ROOT, 'sim', 'build.cjs'), simRelease], {cwd: ROOT, stdio: 'pipe'});
    const simReleaseUrl = pathToFileURL(simRelease).href;
    browser = await chromium.launch({channel: 'msedge', headless: true});
    try {
      await classroomOfflineQa(classroomUrl);
      await embeddedOfflineQa(classroomUrl);
      await standaloneQa(simSourceUrl, 'sim-source-desktop');
      await standaloneQa(simReleaseUrl, 'sim-release-desktop');
      await directoryScenario(classroomUrl);
      await archiveRoundTrip(classroomUrl);
    } finally {
      await browser.close();
    }
  } finally {
    fs.rmSync(temp, {recursive: true, force: true});
  }
  if (failures.length) {
    console.error('\n' + failures.length + ' 个回归场景失败');
    process.exitCode = 1;
  } else {
    console.log('\nB-QA-01 browser regression PASS');
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
