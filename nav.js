/* A-NAV-01 (VEGA) 十单元学习目录渲染与先修回看/下一步模块。
   - 打包：build.cjs 在 LabConcepts、LabLearningSteps 之后、课堂主脚本之前内联本文件与 nav.css，挂载 window.LabNav。
   - 独立打开 course.html：主脚本通过内嵌的 createCourseNav() 回退实例驱动同一份逻辑，无需额外请求。
   - 本文件加载时只挂载 globalThis.LabNav，不读取课堂局部变量、不修改 DOM。 */
(() => {
  'use strict';
// [A-NAV-01:FACTORY:START]
function createCourseNav() {
  'use strict';
  // 兜底数据只用于 concepts.js / learning-steps.json 尚未加载（如单独打开 course.html）时。
  // 正常运行时单元名称优先取 globalThis.LabConcepts.units，目标优先取 globalThis.LabLearningSteps.units。
  const FALLBACK_UNITS = ["直流与驱动","开关和电源","测量与单片机","通信与保护","布线与调试","模拟信号链","电源管理","数字时序","传感与执行","板级验证"];
  const FALLBACK_GOALS = {"1":"先认地和测点，再用分压、充放电和限流解释读数。","13":"跟着电流走一圈，分别画出开通和关断时的路径。","25":"先检查仪表和参考点，再判断采样值能否代表原信号。","37":"从一个边沿读到一次通信，同时检查时间和电流余量。","49":"从走线、回流和容差提出假设，最后独立完成两次盲测。","61":"沿信号链逐级测量，区分偏置、增益和限幅造成的误差。","73":"比较空载和带载，用压降、功耗和时序判断电源余量。","85":"把逻辑状态标在时间轴上，找出驱动、释放和采样时刻。","97":"把温度、力或光换算成电信号，再追踪到执行器的响应。","109":"从局部压降查到整机启动，用不同工况复验设计。"};
  const FALLBACK_PRE = [[],[1],[1,2],[1],[4],[2,4],[1],[1,3],[3,4],[6,8],[4,8],[2,8],[4,12],[3,13],[12,14],[11,14],[9,11],[14,16],[16,18],[6,10],[1,5],[6,20],[2,3],[1,10],[1,3],[4,25],[2,23],[1,7],[5,7],[4,21],[9,18],[4,9],[17,3],[9,16],[4,10],[4,5],[6,10],[5,14],[8,12],[6,22],[6,13],[2,22],[1,6],[13,14],[11,16],[13,14],[5,16],[14,46],[1,42],[4,34],[23,27],[1,3],[31,47],[14,32],[4,10],[22,35],[22,48],[6,35],[23,27],[24,59],[7,28],[28,61],[7,61],[11,63],[10,20],[7,65],[4,30],[4,67],[14,64],[29,66],[3,14],[27,62],[3,51],[44,73],[14,71],[17,75],[10,35],[2,17],[8,76],[1,73],[18,19],[9,31],[10,38],[16,53],[6,41],[22,30],[20,57],[22,87],[87,88],[88,89],[55,90],[37,87],[6,40],[42,71],[42,61],[22,56],[25,27],[28,62],[62,97],[8,72],[61,72],[27,76],[12,76],[12,16],[64,104],[16,84],[8,39],[23,41],[2,51],[27,109],[34,82],[23,51],[45,51],[4,50],[25,27],[4,35],[52,78],[54,73],[35,77],[60,106,119]];
  const UNITS_COUNT = 10;

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function unitStart(u) { return u * 12 + 1; }
  function unitIndex(n) { return Math.max(0, Math.min(UNITS_COUNT - 1, Math.floor((n - 1) / 12))); }
  function isBlind(n) { return n === 59 || n === 60; }

  function unitName(u) {
    const live = globalThis.LabConcepts && Array.isArray(globalThis.LabConcepts.units) ? globalThis.LabConcepts.units[u] : '';
    return typeof live === 'string' && live.trim() ? live.trim() : FALLBACK_UNITS[u];
  }
  function unitGoal(start) {
    const liveList = globalThis.LabLearningSteps && Array.isArray(globalThis.LabLearningSteps.units) ? globalThis.LabLearningSteps.units : null;
    const hit = liveList ? liveList.find(item => item && Number(item.start) === start && typeof item.goal === 'string' && item.goal.trim()) : null;
    return hit ? hit.goal : (FALLBACK_GOALS[String(start)] || '');
  }
  function prereqs(n, lessonCount) {
    if (isBlind(n) || !Number.isInteger(n) || n < 1) return [];
    const cap = Number.isInteger(lessonCount) && lessonCount > 0 ? Math.min(lessonCount, 120) : 120;
    if (n > cap + 1) return [];
    const limit = Math.min(n, cap + 1);
    let list = [];
    const infoFn = globalThis.LabConcepts && typeof globalThis.LabConcepts.info === 'function' ? globalThis.LabConcepts.info : null;
    if (infoFn && n <= 120) {
      try {
        const got = infoFn(n);
        if (got && Array.isArray(got.pre)) list = got.pre;
      } catch (_) { list = []; }
    }
    if (!list.length && n >= 1 && n <= FALLBACK_PRE.length) list = FALLBACK_PRE[n - 1];
    const out = [];
    for (const raw of list) {
      const p = Number(raw);
      if (Number.isInteger(p) && p >= 1 && p < limit && p <= cap && !out.includes(p)) out.push(p);
    }
    return out;
  }

  function lessonNameOf(lessons, n) {
    const lab = lessons && lessons[n - 1];
    return lab && lab.name != null ? String(lab.name) : '第 ' + n + ' 课';
  }

  // 纯数据模型：十单元固定 12 课；lessonCount 为真实课表长度（裁剪末尾超出课表的空位）。
  function model(opts) {
    const o = opts || {};
    const lessons = Array.isArray(o.lessons) ? o.lessons : [];
    const total = Number.isInteger(o.lessonCount) && o.lessonCount >= 0 ? o.lessonCount : lessons.length;
    const rawCurrent = Number(o.current);
    const current = Number.isInteger(rawCurrent) && rawCurrent >= 0 && rawCurrent < Math.max(total, 1) ? rawCurrent : 0;
    const currentLesson = current + 1;
    const isComplete = typeof o.complete === 'function' ? !!o.complete(current) : !!(Array.isArray(o.complete) && o.complete[current]);
    const currentBlind = isBlind(currentLesson);
    const pre = currentBlind ? [] : prereqs(currentLesson, total);
    const units = [];
    for (let u = 0; u < UNITS_COUNT; u++) {
      const start = unitStart(u);
      if (start > total) break;
      const end = Math.min(start + 11, total);
      const items = [];
      for (let n = start; n <= end; n++) {
        const i = n - 1;
        items.push({
          index: i, n,
          name: lessonNameOf(lessons, n),
          done: typeof o.complete === 'function' ? !!o.complete(i) : !!(Array.isArray(o.complete) && o.complete[i]),
          wrong: typeof o.wrong === 'function' ? !!o.wrong(i) : !!(Array.isArray(o.wrong) && o.wrong[i]),
          blind: isBlind(n),
          current: i === current
        });
      }
      units.push({ unit: u, start, end, label: '第 ' + (u + 1) + ' 单元', title: unitName(u), goal: unitGoal(start), items });
    }
    return { total, current, currentLesson, currentUnit: unitIndex(currentLesson), currentDone: isComplete, blind: currentBlind, pre, units };
  }

  function menuHtml(m) {
    let html = '';
    for (const u of m.units) {
      const doneCount = u.items.filter(item => item.done).length;
      html += '<details class="navUnit" data-unit="' + u.unit + '">'
        + '<summary><span class="unitTitle">' + esc(u.label + ' · ' + u.title) + '</span><span class="unitRange">' + u.start + '–' + u.end + ' · 完成 ' + doneCount + '/' + u.items.length + '</span></summary>'
        + '<div class="navUnitBody">'
        + '<p class="unitGoal">' + esc(u.goal) + '</p>';
      for (const item of u.items) {
        html += '<a class="navLesson' + (item.done ? ' done' : '') + '" data-id="' + item.index + '" href="#' + item.n + '"'
          + (item.current ? ' aria-current="step"' : '') + '>'
          + '<span class="num">' + String(item.n).padStart(2, '0') + '</span>'
          + '<span class="lessonName">' + esc(item.name) + '</span>'
          + (item.done ? '<span class="passFlag" aria-label="已通过">✓</span>' : '')
          + (item.blind ? '<span class="blindTag">盲测</span>' : '')
          + (item.wrong ? '<span class="qflag" role="img" aria-label="有错题" title="有错题">↻</span>' : '')
          + '</a>';
      }
      html += '</div></details>';
    }
    // 课表下方的当前课定位上下文（放在最后一个 details 之后，避免干扰 details 计数与兄弟顺序；不设 data-id）。
    const preLinks = m.pre.map(p => '<a href="#' + p + '" data-nav-pre="' + p + '">第 ' + p + ' 课 · ' + esc(lessonNameFromModel(m, p)) + '</a>').join('，');
    html += '<section class="menuContext" aria-label="当前课导航与提示">';
    html += '<p class="ctxTitle">当前：第 ' + m.currentLesson + ' 课 · ' + esc(m.currentLesson <= m.total ? lessonNameFromModel(m, m.currentLesson) : '') + '</p>';
    if (m.blind) {
      html += '<p class="ctxRow"><span class="ctxLabel">独立盲测</span><span>第 ' + m.currentLesson + ' 课为独立故障盲测，不展示先修线索，请凭测量与证据独立完成。</span></p>';
    } else if (preLinks) {
      html += '<div class="ctxRow"><span class="ctxLabel">先修回看</span><span>' + preLinks + '</span></div>';
    } else {
      html += '<p class="ctxRow"><span class="ctxLabel">起步学习</span><span>从这里开始第 1 课，先读电路图再动手验证。</span></p>';
    }
    const next = nextHint(m);
    html += '<p class="ctxRow"><span class="ctxLabel">下一步</span><span>' + next + '</span></p>';
    html += '</section>';
    return html;
  }

  function lessonNameFromModel(m, n) {
    for (const u of m.units) for (const it of u.items) if (it.n === n) return it.name;
    return '';
  }

  function nextHint(m) {
    const cur = m.currentLesson;
    if (cur === 120) {
      if (!m.units.every(unit => unit.items.every(item => item.done))) {
        return '已到最后一课，请去「学习路线」查看未完成的练习，或 <a href="#1" data-nav-first="1">回到第 1 课</a>。';
      }
      return '已完成全部 120 课，可在页面顶部「学习路线」复盘，或 <a href="#1" data-nav-first="1">回到第 1 课</a> 巩固基础。';
    }
    if (m.current >= m.total - 1 || m.total === 0) {
      return '<a href="#1" data-nav-first="1">回到第 1 课</a>';
    }
    const nxt = cur + 1;
    const nm = lessonNameFromModel(m, nxt);
    const prefix = m.blind ? '完成独立盲测后' : m.currentDone ? '本课已达标，' : '完成本课后';
    return prefix + '继续 <a href="#' + nxt + '" data-nav-next="' + nxt + '">第 ' + nxt + ' 课' + (nm ? ' · ' + esc(nm) : '') + '</a>';
  }

  function jumpHtml(m) {
    let html = '';
    for (const u of m.units) {
      html += '<optgroup label="' + esc(u.label + ' · ' + u.title) + '">';
      for (const item of u.items) {
        html += '<option value="' + item.index + '">' + item.n + '. ' + esc(item.name) + (item.done ? ' ✓' : '') + '</option>';
      }
      html += '</optgroup>';
    }
    return html;
  }

  function navHtml(m) {
    if (m.blind) {
      return '<span class="mobNavRow"><strong>第 ' + m.currentLesson + ' 课 · 独立盲测</strong><span class="blindTag">盲测</span><span>不展示先修线索，独立完成测量与验证。</span></span>';
    }
    let out = '';
    if (m.pre.length) {
      out += '<span class="mobNavRow"><span>先修：</span>' + m.pre.map(p => '<a href="#' + p + '" data-nav-pre="' + p + '">第 ' + p + ' 课</a>').join('') + '</span>';
    } else {
      out += '<span class="mobNavRow"><span>第 1 课起步</span></span>';
    }
    const next = nextHint(m);
    out += '<span class="mobNavRow"><span>下一步：' + next + '</span></span>';
    return out;
  }

  // R3 展开状态机（纯函数，与 DOM 无关）：
  //  - 首次渲染：仅当前课所在单元展开（或 open 中显式给出的）。
  //  - 同课进度重绘（切课号未变）：完全沿用 prevOpen（学员正在浏览的展开状态不被意外收起）。
  //  - 切课（prevUnit -> currUnit 变化）：当前单元必展开；上一当前单元若与当前不同则收起；
  //    其余非 prev/curr 单元保留 prevOpen（学员手动浏览的单元保持展开）。
  function nextOpenSet(input) {
    const o = input || {};
    const prevOpen = o.prevOpen ? Array.from(o.prevOpen, Number) : null;
    const prevUnit = o.prevUnit == null ? null : Number(o.prevUnit);
    const currUnit = Number(o.currUnit);
    const open = new Set();
    for (let u = 0; u < UNITS_COUNT; u++) {
      let isOpen;
      if (!prevOpen) isOpen = u === currUnit;
      else if (prevUnit === currUnit) isOpen = prevOpen.includes(u);
      else if (u === currUnit) isOpen = true;
      else if (u === prevUnit) isOpen = false;
      else isOpen = prevOpen.includes(u);
      if (isOpen) open.add(u);
    }
    return open;
  }

  let lastRenderedLesson = null;
  let lastRenderedUnit = null;

  function render(opts) {
    const doc = globalThis.document;
    if (!doc) return null;
    const menu = doc.getElementById('menu');
    const jump = doc.getElementById('jump');
    const mobileNav = doc.getElementById('mobileNavLinks');
    const lessons = Array.isArray(opts && opts.lessons) ? opts.lessons : [];
    const m = model(opts);

    // 实时从 DOM 读取 open：原生 <details> 的 toggle 事件异步派发，重绘时 DOM 属性才是最新事实。
    const prevOpen = [];
    if (menu && lastRenderedLesson !== null && typeof menu.querySelectorAll === 'function') {
      for (const d of menu.querySelectorAll('details.navUnit[data-unit]')) {
        if (d.open) prevOpen.push(Number(d.dataset.unit));
      }
    }

    const openSet = nextOpenSet({
      prevOpen: lastRenderedLesson === null ? null : prevOpen,
      prevUnit: lastRenderedUnit,
      currUnit: m.currentUnit
    });

    if (menu) {
      menu.classList.add('navDir');
      menu.innerHTML = menuHtml(m);
      for (const d of menu.querySelectorAll('details.navUnit[data-unit]')) {
        const u = Number(d.dataset.unit);
        d.open = openSet.has(u);
      }
    }
    if (jump) {
      jump.innerHTML = jumpHtml(m);
      jump.value = String(m.current);
    }
    if (mobileNav) mobileNav.innerHTML = navHtml(m);

    lastRenderedLesson = m.current;
    lastRenderedUnit = m.currentUnit;
    return m;
  }

  function revealCurrent() {
    const doc = globalThis.document;
    if (!doc || typeof doc.getElementById !== 'function') return;
    const menu = doc.getElementById('menu');
    if (!menu || typeof menu.querySelector !== 'function') return;
    const currentEl = menu.querySelector('[aria-current="step"]');
    if (!currentEl) return;
    const owner = currentEl.closest ? currentEl.closest('details') : null;
    if (owner && owner.tagName === 'DETAILS' && !owner.open) owner.open = true;
    const summary = owner && owner.tagName === 'DETAILS' && typeof owner.querySelector === 'function'
      ? owner.querySelector('summary') : null;
    const containers = [];
    if (menu) containers.push(menu);
    const aside = menu.closest ? menu.closest('aside') : null;
    if (aside) containers.push(aside);
    for (const box of containers) {
      if (!box || typeof box.getBoundingClientRect !== 'function' || typeof currentEl.getBoundingClientRect !== 'function') continue;
      if (!(box.scrollHeight > box.clientHeight)) continue;
      const b = box.getBoundingClientRect(), r = currentEl.getBoundingClientRect();
      if (r.bottom > b.bottom - 4) box.scrollTop += (r.bottom - b.bottom) + 8;
      else if (r.top < b.top + 4) box.scrollTop -= (b.top + 4 - r.top);
      // 标题和当前课放不下时，优先保留当前课。
      if (summary && typeof summary.getBoundingClientRect === 'function') {
        const s = summary.getBoundingClientRect();
        if (s.top < b.top && currentEl.getBoundingClientRect().bottom - s.top <= box.clientHeight) {
          box.scrollTop -= b.top - s.top;
        }
      }
    }
  }

  return {
    unitStart, unitIndex, unitName, unitGoal, isBlind, prereqs,
    model, menuHtml, jumpHtml, navHtml, nextOpenSet,
    render, revealCurrent,
    // 仅供测试观测当前记忆状态，不修改内部状态。
    state: () => ({ lastRenderedLesson, lastRenderedUnit })
  };
}
// [A-NAV-01:FACTORY:END]
  const api = Object.freeze(createCourseNav());
  globalThis.LabNav = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
