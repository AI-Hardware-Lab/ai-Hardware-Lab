'use strict';
// #20 联验用。传入 #21、#22 和本分支组合生成的课堂单文件，缺少接入时明确失败。
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {chromium} = require('playwright');
const steps = require('../content/learning-steps.json');
const file = path.resolve(process.argv[2] || path.join(__dirname, '../../preview.html'));

async function checkLessons(page, width) {
  await page.setViewportSize({width, height: width === 390 ? 844 : 768});
  await page.goto(pathToFileURL(file).href + '#1');
  const data = await page.evaluate(() => window.LabLearningSteps);
  assert.ok(data, '缺少 LabLearningSteps，请用接入 #21、#22 的组合预览复验');
  assert.deepEqual(data.units, steps.units);
  assert.deepEqual(data.examples, steps.examples);
  const count = await page.evaluate(async examples => {
    const one = selector => document.querySelector(selector);
    const many = selector => [...document.querySelectorAll(selector)];
    const clean = text => text.replace(/\s/g, '');
    let actions = 0;
    for (let n = 1; n <= 120; n++) {
      const check = (ok, why) => {
        if (!ok) throw Error('第 ' + n + ' 课 · ' + why);
      };
      if (location.hash !== '#' + n) {
        await new Promise(resolve => {
          window.addEventListener('hashchange', resolve, {once:true});
          location.hash = String(n);
        });
      }
      const blind = n === 59 || n === 60;
      const current = one('#menu [aria-current="step"]');
      check(current?.dataset.id === String(n - 1) && current.closest('details')?.open, '当前课未展开');
      check(one('#jump').value === String(n - 1), '窄屏选项和课号不一致');
      if (innerWidth > 1000) {
        const box = one('#menu').getBoundingClientRect();
        const item = current.getBoundingClientRect();
        check(item.top >= box.top - 1 && item.bottom <= box.bottom + 1, '当前课在目录可视区外');
      }
      const expected = blind ? [] : LabConcepts.info(n).pre;
      for (const root of ['#menu', '#mobileNavLinks']) {
        const pre = many(root + ' [data-nav-pre]').map(a => +a.dataset.navPre);
        check(pre.join(',') === expected.join(','), root + ' 先修课与课表不一致');
        check(!one(root).innerText.includes('已完成全部 120 课'), '空白档案误报全部完成');
      }
      const before = JSON.stringify(LabKits.get(n).doc);
      const launcher = one('#openGuide');
      if (blind && (launcher.disabled || !launcher.getClientRects().length)) continue;
      launcher.click();
      const dialog = one('#partHelp');
      if (blind) {
        if (dialog?.open) {
          check(!dialog.querySelector('[data-qa-step]'), '盲测出现分步提示');
          check(!dialog.innerText.includes(LabRoles[n - 1].role), '盲测出现参考讲解');
          dialog.close();
        }
        continue;
      }
      const row = examples.find(e => e.lesson === n);
      const answer = () => clean(dialog.querySelector('.qaAnswer').innerText);
      check(dialog?.open && row && answer().includes(row.part), '未打开对应参考元件');
      check(!answer().includes(clean(row.review)), '复盘提前展示');
      for (const key of ['predict', 'measure', 'review', 'role']) {
        const button = dialog.querySelector('[data-qa-step="' + key + '"]');
        check(button && !button.disabled && button.getClientRects().length, '找不到步骤 ' + key);
        button.click();
        check(key === 'role' ? !answer().includes(clean(row.review)) && answer().includes(row.part)
          : answer().includes(clean(row[key])), '步骤内容不匹配 ' + key);
        check(dialog.scrollWidth <= dialog.clientWidth + 1, '讲解横向溢出 ' + key);
        actions++;
      }
      dialog.close();
      check(before === JSON.stringify(LabKits.get(n).doc), '讲解改写了原参考电路');
    }
    return actions;
  }, steps.examples);
  assert.equal(count, 118 * 4);
  console.log('PASS', width + 'px，120 课，' + count + ' 次步骤切换，盲测和先修边界');
}

(async () => {
  const browser = await chromium.launch({channel:'msedge', headless:true});
  try {
    for (const width of [1366, 390]) {
      const ctx = await browser.newContext({offline:true});
      const errors = [];
      try {
        await ctx.route(/^(?:https?|wss?):/i, route => {
          errors.push(route.request().url());
          return route.abort();
        });
        const page = await ctx.newPage();
        page.on('pageerror', err => errors.push(err.message));
        await checkLessons(page, width);
        assert.deepEqual(errors, []);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
