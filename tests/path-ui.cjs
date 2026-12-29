'use strict';
const path=require('node:path');
module.exports=async({c,url,assert,errors,fs})=>{
 const ctx=await c.browser().newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 try{
 const page=await ctx.newPage();page.setDefaultTimeout(7200);page.on('pageerror',e=>{errors.push('path '+e.message);console.error(e.stack?.slice(0,310))});await page.route(/^https?:/,r=>r.abort());await page.goto(url);
 page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,900))});
 const pic=async name=>page.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'pl-'+name+'.png')});
 const q=s=>page.locator(s),act=key=>q('#plus [data-pp="'+key+'"]').first().click(),fld=k=>q('#plus [data-field="'+k+'"]').first();
 const open=(n,tab='path',params)=>page.evaluate(([n,tab,params])=>PulsePlus.open(tab,n,params),[n,tab,params]);
 const state=()=>page.evaluate(()=>PulseHub.growth().path);
 const validate=async label=>{
   const info=await q('#plusBody').evaluate(x=>[x.scrollWidth-x.clientWidth,x.innerText.match(/.{0,20}(undefined|NaN|Infinity).{0,20}/)?.[0]||'']);
   assert.ok(info[0]<=1,'overflow '+label+' '+info[0]);assert.equal(info[1],'');assert.deepEqual(errors,[]);
 };
 await q('#plusAccess [data-lab=path]').click();await validate('first');await pic('path');
 await fld('prGoal').selectOption('15');await act('pathStart:1');await validate('mini');await pic('miniStart');assert.equal(await q('#plus [data-pp="prChoose:1"]').count(),1,(await q('#plus').innerText()).slice(-520));
 for(const [i,v] of ['1','2','0','1','1.67','0.167'].entries()){
   if(i===3){
      await act('prChoose:0');await act('prAnswer');await pic('miniWrong');
      assert.match(await q('#plusBody').innerText(),/这两步都对/);await act('exit');await page.reload();
      await q('#plusFirst').click();await act('prAgain');
   }
   if(i<4)await act('prChoose:'+v);else await fld('prValue').fill(v);
   await act('prAnswer');assert.ok((await state()).intro[i].ok);
   if(i<5)await act('prStep:'+(i+1));
 }
 await act('prLoad:0');await act('prLoad:1');await pic('miniOk');
 await act('pathTest:1:1');await fld('prNum').fill('9876');await act('prCheck');await act('prPage:weak');await validate('weak');await pic('weak');
 await act('prPair:1:1');assert.equal(await q('#plus .pairExample').count(),2);await act('prPage:weak');
 await act('pathTest:1:1');await act('prRetry');await act('prTip');await act('prTip');
 const answer=async()=>String(await page.evaluate(()=>{const r=PulseHub.growth().path.recaps[1];return LabDrills.make(1,r.seed).items[r.j].answer}));
 await fld('prNum').fill(await answer());await act('exit');await page.reload();await open(1,'path',['test']);
 assert.equal(await fld('prNum').inputValue(),await answer());await act('prRig');
 await page.waitForFunction(()=>!!PulseHub.editor()&&document.getElementById('loadingBoard').hidden);
 await q('#backHome').click();await act('prCheck');await validate('test');await pic('recap');
 const z=await state();assert.ok(z.recaps[1].pass);assert.ok(z.recaps[1].due);assert.equal(z.course[1].first,7);assert.equal(z.course[1].correct,5);
 await act('prPage:day');await act('prPage:map');await pic('map');await validate('map');
 await fld('prStage').selectOption('9');assert.match(await q('#plusBody').innerText(),/120/);
 const [file]=await Promise.all([page.waitForEvent('download'),act('prReport')]);assert.match(fs.readFileSync(await file.path(),'utf8'),/整板验收/);
 await act('to:path:120:day');await validate('last lesson');await q('#plus [data-lab-mode]').selectOption('1');await act('exit');
 await page.reload();assert.equal((await state()).mode,1);assert.equal(await q('#plusOpen').getAttribute('data-lab'),'exam');
 await q('#plusAccess [data-lab-mode]').selectOption('2');await q('#plusOpen').click();assert.equal(await page.evaluate(()=>PulsePlus.active()),'read');
 assert.equal(await q('#plus [data-pp="hint:read:1"]').count(),0);
 await act('path');await q('#plus [data-lab-mode]').selectOption('0');await act('prPage:map');await act('prStage:-1');await act('prStage:1');
 await page.setViewportSize({width:360,height:780});await validate('map small');await pic('mapMobile');
 await act('prPage:day');await validate('day small');await pic('pathMobile');
 await page.setViewportSize({width:320,height:690});
 const mobile=await page.evaluate(()=>{
    const bad=[],b=document.getElementById('plusBody');
    for(const [n,tab] of [[1,'day'],[1,'start'],[1,'test'],[1,'pair'],[1,'weak'],[2,'day'],[120,'day'],[120,'map']]){
       PulsePlus.open('path',n,[tab]);
       if(b.scrollWidth>b.clientWidth+1||/undefined|NaN|Infinity/.test(b.innerText))bad.push([n,tab,b.scrollWidth-b.clientWidth]);
    }
    return bad;
 });
 assert.deepEqual(mobile,[]);await page.setViewportSize({width:1240,height:850});await act('exit');
 await q('#studyLog').click();await q('#learnBody [data-lab=path]').click();await validate('from log');
 await act('exit');await open(1,'read');const count=(await state()).course[1].hints;
 await act('hint:read:1');assert.equal((await state()).course[1].hints,count+1);await act('exit');
 await open(13,'exam');await act('examHint');assert.equal((await state()).course[13].hints,1);
 await act('exit');await page.reload();const stored=await state();
 assert.equal(stored.course[13].hints,1);assert.equal(stored.course[1].hints,count+1);
 assert.deepEqual(errors,[]);console.log('PASS learning path, 6-step tutor, assisted, two variants, modes, recap rig, report & mobile');
 }finally{await ctx.close()}
};
