'use strict';
// 在新建离线浏览器上下文中使用真实表单。先从项目根目录执行 node build.cjs。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {answers,correctText}=require('./oracle40.cjs');
let chromium;
try {chromium=require('playwright').chromium}
catch {chromium=require(path.resolve(process.execPath,'../../node_modules/playwright')).chromium}
const file=path.resolve(__dirname,'../../preview.html');
const pack=require('../../polaris/content.cjs')();
const target=pathToFileURL(file).href;
assert.ok(fs.readFileSync(file,'utf8')===require('../../build.cjs')(),'请先重建 preview.html');

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    const ctx=await browser.newContext({offline:true,viewport:{width:1366,height:940}});
    const page=await ctx.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
    page.setDefaultTimeout(6500);
    const q=s=>page.locator(s),click=s=>q(s).click();
    const act=k=>q('[data-p40="'+k+'"]').first().click();
    const field=k=>q('[data-p40field="'+k+'"]');
    const state=()=>page.evaluate(()=>PulseHub.growth().pair40);
    const active=async()=>{const z=await state();return z.rows[z.active]};
    const lesson=()=>page.evaluate(()=>JSON.parse(JSON.stringify({p,s,answered:answeredCount(39),passed:!!complete(39)})));
    const shot=async name=>{
      if(process.env.PULSE_SCREEN_DIR)await page.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,'s1-'+name+'.png')});
    };
    const check=async label=>{
      const bad=await page.evaluate(()=>[...document.querySelectorAll('#pair40,#p40left,#p40right,.p40quiz,.p40main,.p40actions,.p40head,.p40bar,.p40calc')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.className));
      assert.deepEqual(bad,[],label+' 横向溢出 '+bad);
      assert.doesNotMatch(await q('#pair40').innerText(),/undefined|NaN|Infinity/);
    };
    for (const n of [39,41,59,60,40]){
      await page.goto(target+'#'+n);
      await page.waitForFunction(n=>window.PulseHub&&id===n-1,n);
      assert.equal(await q('#pair40Start').isVisible(),n===40);
    }
    assert.equal(await page.evaluate(()=>course.length),120);
    await click('#pair40Start');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(document.querySelector('#sirius40').textContent)),pack);
    if(!pack){
      assert.equal((await active()).source,'polaris');
      assert.match(await q('.p40head').innerText(),/平台试练/);
      await act('close');assert.deepEqual(errors,[]);
      console.log('PASS 未安装时使用平台试练，入口仅在原第 40 课');
      return;
    }
    assert.match(await q('.p40head').innerText(),/天狼专项.*未实测/);
    assert.equal(await q('#p40Title').innerText(),pack.title);
    await act('close');
    await page.fill('#notes','隔离档 · 先测 U2 的 SDA');
    await click('#fields [data-control="count"][data-option="1"]');
    await click('#check');
    await click('#openPractice');
    await q('#ansFields input').nth(1).check();await click('#submitStep');await click('#nextStep');
    await q('#ansFields input').fill('169.46');await click('#submitStep');await click('#nextStep');
    await q('#ansFields input').nth(0).check();await click('#submitStep');await click('#nextStep');
    await q('#ansFields textarea').fill('同一根线的并联电阻变小，总电容也可能变大。');
    await click('#submitStep');
    const before=await lesson();
    assert.ok(before.s.done && before.answered===3 && !before.passed);
    await click('#pair40Start');
    const select=id=>q('#p40Case').selectOption('case'+pack.cases.findIndex(c=>c.id===id));
    const choose=k=>q('[name="'+k+'"]').locator('..').filter({hasText:correctText[k]}).locator('input').check();
    const layout=async tag=>{
      for(const width of [320,390,768,1024,1440]){
        await page.setViewportSize({width,height:940});await check(tag+' '+width);
        if(width===390||width===1440)await shot(tag+width);
      }
    };
    const completeCase=async(id,credit)=>{
      const {a}=answers(pack,id), row=await active();
      assert.equal(row.caseId,id);assert.equal(row.source,'sirius');
      assert.equal(await q('.p40trace').count(),0);
      const assertHidden=async()=>{
        const visible=await q('#pair40').innerText();
        assert.ok(!visible.includes(pack.solution) && !visible.includes(a.rise+' ns') && !visible.includes(a.current+' mA'),id+' 交卷前泄题');
      };
      await assertHidden();
      if(id==='A'){await layout('predict');await act('hint');assert.equal(await q('.p40hints li').innerText(),pack.hints[0])}
      await choose('prediction');await act('next');
      if(id==='G2'){
        await q('[name="probe"]').locator('..').filter({hasText:'U2 的 SCL'}).locator('input').check();
        await act('next');assert.equal((await active()).probeMiss,true);
        assert.equal(await q('.p40trace').count(),0);
        assert.equal(await q('#p40Notice').innerText(),pack.probe.feedback);
      }
      await choose('probe');await act('next');
      await act('fine');
      const readings=await q('.p40readings b').allInnerTexts();
      for(const [i,k] of ['t30','t70'].entries()){
        const v=readings[i].split(' ')[0];
        assert.ok(Math.abs(+v-Number(a[k]))<=.010001);
        await field(k).fill(v);
      }
      if(id==='F')await shot('fine');
      await choose('definition');await act('next');
      if(id==='F')await layout('answer');
      await assertHidden();
      for(const k of ['rise','current'])await field(k).fill(a[k]);
      for(const k of ['timeUnit','currentUnit','timeOK','currentOK'])await field(k).selectOption(a[k]);
      await choose('evidence');await act('next');
      const result=await active();
      assert.equal(result.credit,credit,id);assert.equal(result.stage,'result');
      assert.equal(await q('.p40errors').count(),0);
      assert.ok((await q('.p40proof').innerText()).includes(pack.solution));
      if(id==='D')await layout('result');
      if(id==='G3')await shot('G3');
      await check(id);
    };
    for(const c of pack.cases){
      if(c.retest) await act('new');
      else await select(c.id);
      await completeCase(c.id,c.id==='A'?'assisted':c.id==='G2'?'retry':'independent');
    }
    const saved=await state(), rows=Object.values(saved.rows);
    assert.equal(rows.length,14);
    assert.equal(rows.filter(r=>r.credit==='independent').length,12);
    await act('new');
    const extra=await active();
    assert.equal(extra.caseId,'swap');
    assert.equal(extra.stage,'predict');
    assert.ok(!rows.some(r=>JSON.stringify(r.c)===JSON.stringify(extra.c)));
    await act('close');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'pair40Start');
    assert.deepEqual(await lesson(),before);
    await click('#gotIt');
    const passed=await lesson();
    assert.ok(passed.answered===4 && passed.passed);
    await page.reload();await click('#pair40Start');
    await select('H');assert.equal((await active()).credit,'independent');
    await act('close');
    // backup.js 恢复时将未重试过的答案补上 last = ''。只归一化这个缺省值。
    for(const a of passed.s.exercises) a.last??='';
    assert.deepEqual(await lesson(),passed);
    assert.deepEqual(errors,[]);
    console.log('PASS 14 个工况，12 次独立、1 次提示、1 次误选纠正，新参数未见题，五种视口，返回及刷新');
    console.log('PASS 原实验验证 + 三题仍未通过，第四题自评后通过，笔记与原答卷保留；零外部请求及脚本错误');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
