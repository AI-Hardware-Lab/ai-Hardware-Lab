'use strict';
module.exports=async({c,url,assert,errors})=>{
 const ctx=await c.browser().newContext({viewport:{width:1100,height:840}});
 try{
 const page=await ctx.newPage();page.setDefaultTimeout(5200);page.on('pageerror',e=>errors.push('coach '+e.message));await page.route(/^https?:/,r=>r.abort());await page.goto(url);
 const q=s=>page.locator(s),click=s=>q(s).click();
 await click('#openPractice');await click('#tip summary');await page.waitForFunction(()=>PulseHub.growth().path?.course?.[1]?.hints===1);
 await q('#ansFields input').nth(0).check();await click('#submitStep');
 assert.match(await q('#coachClassic .coachWhy').innerText(),/表笔跨在上段/);
 assert.ok(await q('#solutionText').isHidden());await click('#coachClassic .coachHint summary');await click('.coachPair summary');
 const pair=q('.coachPair .pairExample');assert.equal(await pair.count(),2);
 const values=await page.evaluate(()=>LabCoach.twins(1,1,1).map(t=>t.set.items[1].answer));
 for(let i=0;i<2;i++){await pair.nth(i).locator('input').fill(String(values[i]));await pair.nth(i).locator('button').click();assert.match(await pair.nth(i).innerText(),/正确/)}
 await click('#retryStep');await q('#ansFields input').nth(1).check();await click('#submitStep');assert.ok(await q('#solutionText').isVisible());
 const slots=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pulselab:workbook:v2')).slots);
 const before=await slots();
 await page.evaluate(()=>{const g=PulseHub.growth();LabGrowth.newSet(LabGrowth.lesson(g,1),12345,1);PulseHub.persist()});await click('#variantHere');
 const submit=async v=>{await q('input[name=lcAnswer]').fill(v);await click('#lcDrill [type=submit]')};
 await submit('0.9879');assert.match(await q('#lcDrill .coachWhy').innerText(),/上段压降/);
 await click('[data-lc="retry"]');await click('[data-coach="curve:1"]');
 await q('[data-curve=output]').selectOption('2');await click('[data-coach=apply]');
 await page.waitForFunction(()=>!!PulseHub.editor()&&document.getElementById('loadingBoard').hidden);
 const results=await page.evaluate(()=>{const doc=PulseHub.editor().current();return ['VM1.v','R2.v'].map(k=>LabMeter.read(doc,k).value)});
 assert.ok(Math.abs(results[0]+.9878981)<1e-5&&Math.abs(results[1]-2.3121019)<1e-5);await click('#backHome');assert.ok(await q('#lcDrill').isVisible());await submit('2.312');
 assert.ok(await q('#lcDrill .lcFeedback.ok').isVisible());assert.deepEqual(await slots(),before);
 await page.reload();const meta=await page.evaluate(()=>LabPath.summary(PulseHub.growth(),1));
 assert.equal(meta.failed,2);assert.equal(meta.solved,4);assert.equal(meta.correct,2);assert.equal(meta.first,4);
 const all=await page.evaluate(()=>{
  for(let n=1;n<=course.length;n++){
   const r=LabGrowth.lesson(PulseHub.growth(),n);LabGrowth.newSet(r,12345);Learning.open('drill',n);
   document.querySelector('[data-coach="curve:'+n+'"]').click();const el=document.getElementById('coachSim');
   if(!el||el.hidden||!el.querySelector('svg')||/NaN|undefined|Infinity/.test(el.innerHTML))return n;
   document.getElementById('learnCenter').close();
  }
  return course.length+1;
 });
 assert.equal(all,121);assert.deepEqual(errors,[]);console.log('PASS coach · wrong reference → twins → sweep → editor → variant, 120 curves, counters');
 }finally{await ctx.close()}
};
