'use strict';
const path=require('node:path');
module.exports=async({c,assert,errors,fs,url})=>{
 const ctx=await c.browser().newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);page.on('pageerror',e=>{errors.push('assess '+e.message);console.error(e.stack?.slice(0,310))});await page.route(/^https?:/,r=>r.abort());
 const pic=async name=>page.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'pl-'+name+'.png')});
 const q=s=>page.locator(s),act=key=>q('#plus [data-pp="'+key+'"]').first().click(),fld=k=>q('#plus [data-field="'+k+'"]');
 const open=(n,tab,params)=>page.evaluate(([n,tab,params])=>PulsePlus.open(tab,n,params),[n,tab,params]);
 const state=()=>page.evaluate(()=>PulseHub.growth().path.assessment);
 const small=async(n,t)=>{await open(n,t);assert.ok(await q('#plusBody').evaluate(x=>x.scrollWidth<=x.clientWidth+1),'overflow '+n+' '+t);assert.deepEqual(errors,[]);await pic(t+'Small')};
 try{
   await page.goto(url);await open(13,'read',{renew:true,blind:true});
   assert.ok(!await q('#plusLesson').isVisible());await pic('read');
   const answer=await page.evaluate(()=>LabAssess.assemble(LabKits.get(13),PulseHub.growth().path.assessment.read[13].seed).qs.map(x=>x.solution));
   for(const [j,k] of answer.entries())await q('input[name=rr'+j+'][value="'+k+'"]').check();
   await act('rGrade');assert.equal((await state()).read[13].passed,true);await pic('readOK');
   await page.reload();await open(13,'read');assert.equal((await state()).read[13].passed,true);
   await open(1,'fault');
   const t=await page.evaluate(()=>{
     const s=PulseHub.growth().path.assessment.faults[1];s.key=3;PulsePlus.open('fault',1);
     return LabAssess.entryFault(1,s).t;
   });
   await act('current');await act('hint:random:2');await act('witness');
   await fld('suspect').selectOption(t[0]);await act('inspect');await fld('kind').selectOption(t[1]);await fld('why').fill('核实装配与两端压降。');await pic('faultLog');
   await act('diagnose');assert.ok((await state()).faults[1].diagnosed);
   await fld('repair').selectOption(t[1]);await act('repair');await act('retest');await pic('faultDone');
   assert.ok((await state()).faults[1].passed);
   await act('to:exam');await pic('exam');await fld('examMemo').fill('电阻分压验收记录');
   const desk=async()=>{await act('buildExam');await page.waitForFunction(()=>PulseHub.editor()&&document.getElementById('loadingBoard').hidden)};
   await desk();assert.equal(await page.evaluate(()=>PulseHub.editor().current().wires.length),0);
   await page.evaluate(()=>PulseHub.editor().replace(LabDesign.starter(LabKits.get(1))));
   await q('#benchGrade').click();await q('#plus[open]').waitFor();assert.equal((await state()).exams[1].pass,false);
   await desk();assert.ok(await page.evaluate(()=>PulseHub.editor().current().wires.length));
   await page.evaluate(()=>PulseHub.editor().replace(LabKits.get(1).doc));await q('#benchGrade').click();await q('#plus[open]').waitFor();await pic('examPass');
   let st=await state();assert.equal(st.exams[1].attempts,2);assert.ok(st.exams[1].pass);
   await act('exit');await page.reload();assert.deepEqual(await state(),st);
   await q('#backupBtn').click();const [file]=await Promise.all([page.waitForEvent('download'),q('#writePack').click()]);
   const pack=JSON.parse(fs.readFileSync(await file.path(),'utf8').replace(/^\uFEFF/,''));
   assert.equal(pack.version,6);assert.ok(!pack.book.slots['1.build']);assert.ok(!pack.book.slots['1.design']);
   await q('#packFile').setInputFiles({name:'progress.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});await q('#applyPack').click();
   await q('[data-close=restoreDialog]').click();assert.deepEqual(await state(),st);
   await page.setViewportSize({width:375,height:800});
   await small(120,'exam');await small(85,'fault');await small(61,'read');
   await page.setViewportSize({width:1366,height:900});
   const bad=await page.evaluate(()=>{
     const out=[];
     for(const key of ['read','fault','exam']){
       for(let n=1;n<=120;n++){
         PulsePlus.open(key,n);
         const dom=document.getElementById('plusBody');
         if(/undefined|NaN|Infinity/.test(dom.innerText)||!dom.querySelector('svg')||dom.scrollWidth>dom.clientWidth+1)out.push([key,n,dom.innerText.match(/.{0,22}(?:undefined|NaN|Infinity).{0,25}/)?.[0]]);
       }
     }
     return out;
   });
   assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);console.log('PASS assess · 360 panels · identification + diagnosis + independent workshop, draft, backup and re-import');
 }finally{await ctx.close()}
};
