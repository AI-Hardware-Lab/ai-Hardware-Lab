'use strict';
// [A-NAV-01][VEGA] 十单元学习目录与先修导航离线契约测试。
// 只使用 Node.js 内置模块（node:test / node:assert/strict / node:fs / node:path / node:vm），不发起任何网络请求。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

// 打包后的 120 课 = 主脚本前 60 课（const saveKey 切片内 teach 注册）+ LabTrack.install 扩展的第 61..120 课。
// 与 upgrade.cjs 执行顺序一致：LabTrack.install 在 const saveKey 之前完成，故 saveKey 之后 course.length === 120。
require(path.join(ROOT, 'tests', 'load-track.cjs'));
const courseSlice = read('course.html').split('<script>')[1].split('const saveKey')[0];
const baseLessons = new Function(
  'const ResizeObserver=class {observe(){}};const document={getElementById(){}};' + courseSlice + 'return course;'
)();
assert.equal(baseLessons.length, 60, '主脚本内置前 60 课');
assert.equal(LabTrack.list.length, 60, 'LabTrack 提供第 61..120 课');
const lessons = baseLessons.concat(LabTrack.list.map(a => ({ name: a.name, group: '工程应用' })));
assert.equal(lessons.length, 120, '合并后课表应包含 120 课');

require(path.join(ROOT, 'concepts.js'));
const LabConcepts = globalThis.LabConcepts;
const LabNav = require(path.join(ROOT, 'nav.js'));

const BETWEEN = (text, start, end) => {
  const a = text.indexOf(start), b = text.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, '缺少标记段：' + start);
  return text.slice(a, b + end.length);
};
const countMatches = (text, re) => (text.match(re) || []).length;

function loadInSandbox(sandboxExtra) {
  const sandbox = Object.assign({ console }, sandboxExtra || {});
  vm.createContext(sandbox);
  vm.runInContext(read('nav.js'), sandbox, { filename: 'nav.js' });
  return { api: sandbox.LabNav, sandbox };
}

// 轻量 DOM mock：只实现 render / revealCurrent 使用到的接口。
// innerHTML 写入时解析 <details ... data-unit="N"> 为可独立控制 .open 的桩节点，
// 模拟「学员手动点开/收起某单元」与「原生异步 toggle 未派发」两种真实情形。
function makeMockEnv() {
  const makeDetails = u => ({
    tagName: 'DETAILS',
    dataset: { unit: String(u) },
    open: false,
    querySelector: sel => (sel === 'summary' ? {
      getBoundingClientRect: () => ({ top: 20, bottom: 50, height: 30, left: 0, right: 180, width: 180 })
    } : null)
  });
  const makeCurrent = (index, owner) => ({
    dataset: { id: String(index) },
    closest: sel => (sel === 'details' ? owner : null),
    getBoundingClientRect: () => ({ top: 1500, bottom: 1532, height: 32, left: 0, right: 100, width: 100 })
  });
  const create = (id, opts = {}) => {
    let html = '';
    const el = {
      id,
      dataset: {},
      value: '',
      scrollTop: 0,
      clientHeight: opts.clientHeight || 300,
      scrollHeight: opts.scrollHeight || 1200,
      classList: {
        names: new Set(opts.classes || []),
        add(...cs) { cs.forEach(c => this.names.add(c)); },
        contains(c) { return this.names.has(c); }
      },
      get innerHTML() { return html; },
      set innerHTML(next) {
        html = String(next);
        el._details = [];
        const re = /<details\b[^>]*\bdata-unit="(\d+)"[^>]*>/g;
        let m;
        while ((m = re.exec(html))) el._details.push(makeDetails(m[1]));
        el._hasCurrent = html.includes('aria-current="step"');
      },
      querySelectorAll(sel) {
        if (sel === 'details.navUnit[data-unit]') return el._details || [];
        return [];
      },
      querySelector(sel) {
        if (sel === '[aria-current="step"]' && el._hasCurrent) {
          const m = /data-id="(\d+)"[^>]*aria-current="step"/.exec(html);
          const idx = m ? Number(m[1]) : 0;
          const u = Math.floor(idx / 12);
          const owner = (el._details || [])[u] || null;
          return makeCurrent(idx, owner);
        }
        return null;
      },
      closest(sel) { return sel === 'aside' && opts.aside ? opts.aside : null; },
      getBoundingClientRect: () => ({ top: 0, bottom: 300, height: 300, left: 0, right: 200, width: 200 })
    };
    return el;
  };
  const aside = create('aside', { clientHeight: 600, scrollHeight: 1500 });
  const nodes = {
    menu: create('menu', { aside, clientHeight: 240, scrollHeight: 1600 }),
    jump: create('jump'),
    mobileNavLinks: create('mobileNavLinks')
  };
  return {
    nodes,
    document: {
      getElementById(id) {
        if (id === 'menu') return nodes.menu;
        if (id === 'jump') return nodes.jump;
        if (id === 'mobileNavLinks') return nodes.mobileNavLinks;
        return null;
      }
    }
  };
}

test('nav.js 单独加载不触碰 DOM，仅挂载 LabNav 并导出约定接口', () => {
  const { api, sandbox } = loadInSandbox({});
  assert.ok(api && typeof api === 'object');
  for (const key of ['unitStart', 'unitIndex', 'unitName', 'unitGoal', 'isBlind', 'prereqs', 'model', 'menuHtml', 'jumpHtml', 'navHtml', 'nextOpenSet', 'render', 'revealCurrent']) {
    assert.equal(typeof api[key], 'function', '缺少接口 ' + key);
  }
  // 沙箱内除宿主注入的 console 与浏览器/Node 双环境常见的 module/exports 外只新增 LabNav。
  const added = Object.keys(sandbox).filter(k => !['console', 'module', 'exports'].includes(k));
  assert.deepEqual(added, ['LabNav']);
});

test('十单元固定每单元 12 课，120 个课号 0..119 不重不漏，课号链接与 #jump 分组一致', () => {
  const m = LabNav.model({
    lessons, current: 12,
    complete: i => i < 15,
    wrong: i => i === 1
  });
  assert.equal(m.units.length, 10);
  assert.deepEqual(m.units.map(u => u.unit), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(m.units.map(u => u.start), [1, 13, 25, 37, 49, 61, 73, 85, 97, 109]);
  for (const u of m.units) assert.equal(u.items.length, 12);
  assert.equal(LabNav.unitIndex(1), 0);
  assert.equal(LabNav.unitIndex(12), 0);
  assert.equal(LabNav.unitIndex(13), 1);
  assert.equal(LabNav.unitIndex(120), 9);
  assert.equal(LabNav.unitStart(9), 109);

  const menu = LabNav.menuHtml(m);
  assert.equal(countMatches(menu, /<details\b/g), 10);
  assert.equal(countMatches(menu, /class="navUnit"/g), 10);
  assert.equal(countMatches(menu, /<button\b/gi), 0, '目录内不得出现 button');
  const ids = [...menu.matchAll(/\bdata-id="(\d+)"/g)].map(x => Number(x[1]));
  assert.deepEqual(ids, Array.from({ length: 120 }, (_, i) => i));
  const hrefs = [...menu.matchAll(/<a class="navLesson[^"]*" data-id="\d+" href="#(\d+)"/g)].map(x => Number(x[1]));
  assert.deepEqual(hrefs, Array.from({ length: 120 }, (_, i) => i + 1));
  assert.equal(countMatches(menu, /aria-current="step"/g), 1);
  assert.ok(menu.includes('data-id="12" href="#13" aria-current="step"'));
  assert.ok(menu.includes('完成 12/12') && menu.includes('完成 3/12'), 'summary 应显示各单元完成数');

  const jump = LabNav.jumpHtml(m);
  const groups = [...jump.matchAll(/<optgroup label="([^"]+)">/g)].map(x => x[1]);
  assert.equal(groups.length, 10);
  groups.forEach((label, i) => assert.match(label, new RegExp('第\\s*' + (i + 1) + '\\s*单元')));
  const values = [...jump.matchAll(/<option value="(\d+)">/g)].map(x => Number(x[1]));
  assert.deepEqual(values, Array.from({ length: 120 }, (_, i) => i));
});

test('完成状态仍显示课号，错题标志含可访问标签，实搭/排错选择器兼容 [data-id]', () => {
  const m = LabNav.model({ lessons, current: 0, complete: i => i === 0, wrong: i => i === 1 });
  const menu = LabNav.menuHtml(m);
  const first = /<a class="navLesson[^"]*" data-id="0"[^>]*>[\s\S]*?<\/a>/.exec(menu)[0];
  assert.match(first, /class="navLesson done"/);
  assert.match(first, /<span class="num">01<\/span>/, '已完成课程仍显示可见课号 01');
  assert.match(first, /aria-current="step"/);
  const second = /<a class="navLesson[^"]*" data-id="1"[^>]*>[\s\S]*?<\/a>/.exec(menu)[0];
  assert.match(second, /<span class="num">02<\/span>/);
  assert.match(second, /class="qflag"[^>]*aria-label="有错题"/);

  const css = read('nav.css');
  assert.ok(css.includes('#menu a.navLesson[data-solder]'), '目录样式应兼容 hub.js 写入的 data-solder');
});

test('R3 展开状态机：首次仅当前单元；同课重绘全保留；切课收起上一单元、保留手动浏览单元', () => {
  const arr = set => Array.from(set).sort((a, b) => a - b);
  assert.deepEqual(arr(LabNav.nextOpenSet({ prevOpen: null, prevUnit: null, currUnit: 0 })), [0]);
  assert.deepEqual(arr(LabNav.nextOpenSet({ prevOpen: null, prevUnit: null, currUnit: 9 })), [9]);
  assert.deepEqual(arr(LabNav.nextOpenSet({ prevOpen: [0, 3], prevUnit: 0, currUnit: 0 })), [0, 3]);
  assert.deepEqual(arr(LabNav.nextOpenSet({ prevOpen: [4, 7], prevUnit: 4, currUnit: 4 })), [4, 7]);
  assert.deepEqual(arr(LabNav.nextOpenSet({ prevOpen: [0, 1, 3], prevUnit: 0, currUnit: 1 })), [1, 3]);
  assert.deepEqual(arr(LabNav.nextOpenSet({ prevOpen: [], prevUnit: 2, currUnit: 5 })), [5]);
});

test('DOM render 集成：模拟玉衡桌面验收的完整点击/键盘/进度重绘序列，展开集合与 aria-current 精确匹配', () => {
  const env = makeMockEnv();
  const { api } = loadInSandbox({ document: env.document });
  const openUnits = () => env.nodes.menu.querySelectorAll('details.navUnit[data-unit]').filter(d => d.open).map(d => Number(d.dataset.unit));
  const renderAt = current => api.render({ lessons, current, complete: i => i === 0, wrong: i => i === 1 });

  renderAt(0);
  assert.deepEqual(openUnits(), [0]);

  env.nodes.menu.querySelectorAll('details.navUnit[data-unit]')[1].open = true;
  renderAt(12);
  assert.deepEqual(openUnits(), [1], '切到第 13 课后当前单元展开');

  renderAt(3);
  assert.deepEqual(openUnits(), [0]);
  renderAt(0);
  assert.deepEqual(openUnits(), [0]);

  env.nodes.menu.querySelectorAll('details.navUnit[data-unit]')[3].open = true;
  renderAt(0);
  assert.deepEqual(openUnits(), [0, 3], '同课 showProgress 重绘不得收起手动展开的 unit 3');

  env.nodes.menu.querySelectorAll('details.navUnit[data-unit]')[1].open = true;
  assert.deepEqual(openUnits(), [0, 1, 3]);
  renderAt(12);
  assert.deepEqual(openUnits(), [1, 3], '切课后保留学员正在浏览的非上一当前单元 unit 3');

  const expectedByLesson = { 40: [3], 59: [4], 60: [4], 61: [5], 120: [9] };
  for (const n of [40, 59, 60, 61, 120]) {
    renderAt(n - 1);
    assert.deepEqual(openUnits(), expectedByLesson[n], '第 ' + n + ' 课默认展开单元不对');
    assert.ok(env.nodes.menu.innerHTML.includes('data-id="' + (n - 1) + '" href="#' + n + '" aria-current="step"'));
  }

  const env2 = makeMockEnv();
  const fresh = loadInSandbox({ document: env2.document }).api;
  fresh.render({ lessons, current: 119 });
  assert.deepEqual(env2.nodes.menu.querySelectorAll('details.navUnit[data-unit]').filter(d => d.open).map(d => Number(d.dataset.unit)), [9]);
});

test('第 59、60 课独立盲测：不暴露 LabConcepts.info 的先修与线索，标明盲测', () => {
  assert.ok(LabConcepts.info(59).pre.length > 0, '第 59 课在 LabConcepts 中本有先修');
  assert.ok(LabConcepts.info(60).pre.length > 0, '第 60 课在 LabConcepts 中本有先修');
  for (const n of [59, 60]) {
    assert.equal(LabNav.isBlind(n), true);
    assert.deepEqual(LabNav.prereqs(n), [], 'prereqs(' + n + ') 必须为空');
    const m = LabNav.model({ lessons, current: n - 1 });
    assert.equal(m.blind, true);
    assert.deepEqual(m.pre, []);
    const menu = LabNav.menuHtml(m);
    assert.ok(menu.includes('盲测'), '#menu 文本需标明盲测');
    assert.equal(countMatches(menu, /\bdata-nav-pre=/g), 0, '#menu 不得出现 data-nav-pre 先修链接');
    assert.equal(menu.includes('先修回看'), false);
    const mob = LabNav.navHtml(m);
    assert.ok(mob.includes('盲测'), '#mobileNavLinks 文本需标明盲测');
    assert.equal(countMatches(mob, /\bdata-nav-pre=/g), 0, '#mobileNavLinks 不得出现先修链接');
    assert.equal(mob.includes('data-id='), false);
    assert.equal(mob.includes('<button'), false);
  }
});

test('先修回看边界与下一步：第 1 课可起步、pre 全部满足 1<=p<n 且不越界、第 120 课自然收尾', () => {
  for (let n = 1; n <= 120; n++) {
    const pre = LabNav.prereqs(n);
    assert.equal(new Set(pre).size, pre.length, '第 ' + n + ' 课 pre 不应重复');
    for (const p of pre) {
      assert.ok(Number.isInteger(p) && p >= 1 && p < n, '先修 ' + p + ' 不满足 1<=p<' + n);
    }
    const expected = (n === 59 || n === 60) ? [] : LabConcepts.info(n).pre.filter(p => p >= 1 && p < n);
    assert.deepEqual(pre, expected, '第 ' + n + ' 课 pre 应与 LabConcepts.info(n).pre 一致（盲测除外）');
  }
  assert.deepEqual(LabNav.prereqs(0), []);
  assert.deepEqual(LabNav.prereqs(-3), []);
  assert.deepEqual(LabNav.prereqs(59.5), []);
  assert.deepEqual(LabNav.prereqs(121), []);

  const { api } = loadInSandbox({
    LabConcepts: { units: LabConcepts.units, info: n => ({ pre: [0, -1, n, n + 5, 121, 'x', 1, 1, 2] }) }
  });
  assert.deepEqual(Array.from(api.prereqs(5)), [1, 2]);
  assert.deepEqual(Array.from(api.prereqs(5, 4)), [1, 2], 'lessonCount 截断时不返回超出课表的先修课');
  assert.deepEqual(Array.from(api.prereqs(12, 8)), [], '当前课超出课表范围时不返回先修链接');

  const m1 = LabNav.model({ lessons, current: 0 });
  assert.equal(m1.pre.length, 0);
  assert.ok(LabNav.menuHtml(m1).includes('起步学习'));
  assert.ok(LabNav.navHtml(m1).includes('第 1 课起步'));
  assert.ok(LabNav.menuHtml(m1).includes('data-nav-next="2"'));

  const m12 = LabNav.model({ lessons, current: 11 });
  assert.ok(m12.pre.length > 0 && m12.pre.every(p => p < 12));
  assert.ok(LabNav.menuHtml(m12).includes('data-nav-next="13"'));
  assert.ok(LabNav.navHtml(m12).includes('href="#' + m12.pre[0] + '"'));

  const m120 = LabNav.model({ lessons, current: 119 });
  const menu120 = LabNav.menuHtml(m120), nav120 = LabNav.navHtml(m120);
  for (const html of [menu120, nav120]) {
    assert.match(html, /学习路线.*未完成的练习/);
    assert.doesNotMatch(html, /已完成全部/);
  }
  assert.ok(menu120.includes('href="#1"'));
  assert.equal(menu120.includes('#121'), false);
  assert.equal(nav120.includes('#121'), false);
  assert.ok(nav120.includes('href="#1"'));
});

test('数据入口优先级：优先实时读取 window.LabLearningSteps.units 与 LabConcepts.units，缺失时回退稳定目标', () => {
  const liveSteps = {
    units: [
      { start: 1, goal: '实时目标一' },
      ...Array.from({ length: 9 }, (_, i) => ({ start: (i + 1) * 12 + 1, goal: '实时目标' + (i + 2) }))
    ]
  };
  const { api } = loadInSandbox({ LabLearningSteps: liveSteps, LabConcepts });
  assert.equal(api.unitGoal(1), '实时目标一');
  assert.equal(api.unitGoal(13), '实时目标2');
  const menu = api.menuHtml(api.model({ lessons, current: 0 }));
  for (const u of liveSteps.units) assert.ok(menu.includes(u.goal));

  const empty = loadInSandbox({ LabLearningSteps: { units: [], examples: [] }, LabConcepts }).api;
  assert.equal(empty.unitGoal(1), '先认地和测点，再用分压、充放电和限流解释读数。');
  assert.equal(empty.unitGoal(109), '从局部压降查到整机启动，用不同工况复验设计。');
  const m = empty.model({ lessons, current: 0 });
  assert.ok(m.units.every(u => u.goal && u.goal.length > 0));

  const partial = loadInSandbox({ LabLearningSteps: { units: [{ start: 1, goal: '只覆盖第一单元' }, { start: 13 }, null] } }).api;
  assert.equal(partial.unitGoal(1), '只覆盖第一单元');
  assert.equal(partial.unitGoal(13), '跟着电流走一圈，分别画出开通和关断时的路径。');
});

test('HTML 转义：课名、单元名称与单元目标中的标签、引号与 & 全部转义', () => {
  const evil = '<img src=x onerror="alert(1)"> & \'quoted\'';
  const { api } = loadInSandbox({
    LabLearningSteps: { units: [{ start: 1, goal: '<script>alert(1)</script>' }] },
    LabConcepts: { units: ['<b>坏单元</b>'], info: () => ({ pre: [] }) }
  });
  const evilLessons = Array.from({ length: 120 }, (_, i) => ({ name: i === 0 ? evil : '课 ' + (i + 1) }));
  const m = api.model({ lessons: evilLessons, current: 0 });
  const menu = api.menuHtml(m), jump = api.jumpHtml(m);
  assert.equal(menu.includes('<img'), false);
  assert.equal(menu.includes('<script>'), false);
  assert.equal(menu.includes('<b>坏单元</b>'), false);
  assert.ok(menu.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;quoted&#39;'));
  assert.ok(menu.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.equal(jump.includes('<img'), false);
  assert.ok(jump.includes('&lt;img'));
});

test('末课完成但前面有遗漏时，桌面和窄屏均不宣告全部完成', () => {
  for (const missing of [0, 119, -1]) {
    const m = LabNav.model({ lessons, current: 119, complete: i => i !== missing });
    for (const html of [LabNav.menuHtml(m), LabNav.navHtml(m)]) {
      assert.equal(html.includes('已完成全部 120 课'), missing === -1);
      assert.equal(html.includes('未完成的练习'), missing !== -1);
    }
  }
});

test('目录仅在标题和当前课能同时完整显示时回滚到标题', () => {
  for (const span of [260, 300, 398]) {
    const env = makeMockEnv();
    const { api } = loadInSandbox({ document: env.document });
    const menu = env.nodes.menu;
    menu.clientHeight = menu.getBoundingClientRect().height;
    menu.scrollTop = 100;
    menu.closest = () => null;
    api.render({ lessons, current: 119 });
    const row = menu.querySelector('[aria-current="step"]');
    const heading = { getBoundingClientRect: () => ({ top: -50 - menu.scrollTop }) };
    row.closest('details').querySelector = () => heading;
    row.getBoundingClientRect = () => ({ top: span - 82 - menu.scrollTop, bottom: span - 50 - menu.scrollTop });
    menu.querySelector = () => row;
    api.revealCurrent();
    const rect = row.getBoundingClientRect();
    assert.ok(rect.top >= 0 && rect.bottom <= menu.clientHeight);
    assert.equal(heading.getBoundingClientRect().top >= 0, span <= menu.clientHeight);
  }
});

test('revealCurrent 展开所属 details，并在当前项超出可视区时滚动容器而不触发整页跳动', () => {
  const env = makeMockEnv();
  const { api } = loadInSandbox({ document: env.document });
  api.render({ lessons, current: 119 });
  const lastDetails = env.nodes.menu.querySelectorAll('details.navUnit[data-unit]')[9];
  lastDetails.open = false;
  const beforeMenu = env.nodes.menu.scrollTop;
  api.revealCurrent();
  assert.equal(lastDetails.open, true);
  assert.ok(env.nodes.menu.scrollTop > beforeMenu, '当前项在可视区下方时应滚动 #menu 使其可见');
});

test('course.html 与 nav.js / nav.css 同源同步，保留打包与课堂插入点并兼容 tests/course.cjs', () => {
  const html = read('course.html');
  const navJs = read('nav.js');
  const navCss = read('nav.css');

  const factoryInJs = BETWEEN(navJs, '// [A-NAV-01:FACTORY:START]', '// [A-NAV-01:FACTORY:END]');
  const factoryInHtml = BETWEEN(html, '// [A-NAV-01:FACTORY:START]', '// [A-NAV-01:FACTORY:END]');
  assert.equal(factoryInHtml, factoryInJs, 'course.html 内嵌工厂函数必须与 nav.js 完全一致');
  const cssInHtml = BETWEEN(html, '/* [A-NAV-01:CSS:START] */', '/* [A-NAV-01:CSS:END] */');
  assert.equal(cssInHtml, '/* [A-NAV-01:CSS:START] */\n' + navCss.trimEnd() + '\n/* [A-NAV-01:CSS:END] */');

  assert.ok(html.includes('<nav id="menu"'), '保留 build.cjs 所需的 <nav id="menu" 插入点');
  assert.ok(html.includes('<nav id="mobileNavLinks" aria-label="先修与下一步"></nav>'));
  assert.ok(html.includes("const saveKey='dsy-circuits-practice-v1';"));
  assert.ok(html.includes("document.title=(id+1)+' · '+active.name+' | 硬件仿真实验室';"));
  assert.ok(html.indexOf('const saveKey') < html.indexOf('// [A-NAV-01:FACTORY:START]'));

  assert.ok(html.includes('LabNavRender.render({lessons:course,current:id,complete:complete,wrong:i=>!!(states[i]?.exercises?.some(x=>x.wrong))});'));
  assert.ok(html.includes('LabNavRender.revealCurrent();'));
  assert.equal(html.includes("$('menu').onclick="), false, '目录改用原生 href="#N" 跳转，移除按钮 click 劫持');

  const courseTest = read('tests/course.cjs');
  assert.ok(courseTest.includes("page.locator('#menu [data-id]')"));
  assert.equal(courseTest.includes("page.locator('#menu button')"), false);
});
