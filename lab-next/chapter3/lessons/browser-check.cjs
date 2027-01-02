'use strict';
// 在临时目录模拟 studio 相对路径。这里只核对浏览器接口，不替代正式页面的交互验收。
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const course = require('./course.js');

async function check() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pulse-ch3-api-'));
  const studio = path.join(root, 'studio');
  const lessons = path.join(root, 'lessons');
  const entry = path.join(studio, 'index.html');
  const script = path.join(lessons, 'course.js');
  let browser;
  try {
    fs.mkdirSync(studio);
    fs.mkdirSync(lessons);
    fs.copyFileSync(path.join(__dirname,'course.js'),script);
    fs.writeFileSync(entry,'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>课程接口复核</title>' +
      '<script src="../lessons/course.js"></script><body><output></output></body></html>');
    browser = await chromium.launch({channel:'msedge',headless:true});
    const context = await browser.newContext({offline:true});
    const page = await context.newPage();
    const errors = [], expected = new Set([entry,script].map(file=>pathToFileURL(file).href));
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
    page.on('request',req=>{if(!expected.delete(req.url()))errors.push(req.url())});
    await page.goto(pathToFileURL(entry).href);
    const result = await page.evaluate(() => {
      const lab = window.PulseLabCh3;
      const stats = {activities:0,configs:0,rows:0};
      const states = new Map();
      for (const group of lab.catalog) for (const item of group.activities) {
        const seed = lab.create(item.id);
        const {controls} = lab.view(seed);
        const variants = controls.reduce((rows,c) => rows.flatMap(s =>
          c.options.map(o => lab.step(s,{type:'set',id:c.id,value:o.value}))),[seed]);
        stats.activities++;
        for (let state of variants) {
          stats.configs++;
          // 穷举公开动作，验证失败分支不会进入下一步。数值预期在 models.test.cjs 独立验证。
          for (let i=0; !lab.view(state).done; i++) {
            const v = lab.view(state);
            if (i > 4*v.points.length+8 || !v.actions.length) throw Error('无法完成 '+item.id);
            const next = v.actions.map(a=>lab.step(state,a.event)).find(s => {
              const after = lab.view(s);
              return after.phase!==v.phase || after.records.length>v.records.length;
            });
            if (!next) throw Error('无可推进操作 '+v.phase);
            state = next;
          }
          const done = lab.view(state);
          if (done.records.length!==3*done.points.length) throw Error('证据不足 '+item.id);
          stats.rows += done.records.length;
          states.set(item.id,state);
        }
      }
      for(const [id,s] of states) {
        const v = lab.view(s);
        if (!v.done || v.id!==id) throw Error('切换后状态丢失');
        if (lab.view(lab.step(s,{type:'reset'})).done) throw Error('重做无效');
      }
      if (localStorage.length || sessionStorage.length) throw Error('不得写入存档');
      return {stats,catalog:lab.catalog};
    });
    assert.equal(expected.size,0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(result.catalog,course.catalog);
    assert.deepEqual(result.stats,{activities:35,configs:134,rows:1824});
    console.log('PASS Edge offline file:// browser API',result.stats);
    await context.close();
  } finally {
    if(browser) await browser.close();
    for(const file of [entry,script]) if(fs.existsSync(file)) fs.unlinkSync(file);
    for(const dir of [studio,lessons,root]) if(fs.existsSync(dir)) fs.rmdirSync(dir);
  }
}
check().catch(error=>{console.error(error);process.exitCode=1});
