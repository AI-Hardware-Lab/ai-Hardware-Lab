'use strict';
const path=require('node:path');
module.exports=async({c,url,assert,errors,fs})=>{
 const ctx=await c.browser().newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 try{
 const page=await ctx.newPage();page.setDefaultTimeout(6000);page.on('pageerror',e=>{errors.push('extended '+e.message);console.error(e.stack?.slice(0,310))});await page.route(/^https?:/,r=>r.abort());await page.goto(url);
 const pic=async name=>page.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'pl-'+name+'.png')});
 const q=s=>page.locator(s),act=key=>q('#plus [data-pp="'+key+'"]').first().click(),fld=k=>q('#plus [data-field="'+k+'"]').first();
 const open=(n,tab,params)=>page.evaluate(([n,tab,params])=>PulsePlus.open(tab,n,params),[n,tab,params]);
 const state=()=>page.evaluate(()=>PulseHub.growth().path);
 const validate=async label=>{
   const info=await q('#plusBody').evaluate(x=>[x.scrollWidth-x.clientWidth,x.innerText.match(/.{0,20}(undefined|NaN|Infinity).{0,20}/)?.[0]||'']);
   assert.ok(info[0]<=1,'overflow '+label+' '+info[0]);assert.equal(info[1],'');assert.deepEqual(errors,[]);
 };
 await open(1,'bench');await pic('field');await act('case:1');await act('runBench');
 await fld('actual0').fill('1.67');await fld('actual1').fill('3.33');await fld('fieldLog').fill('<b>模拟测试</b>');await act('logReal');
 assert.ok((await state()).benches[1][1].done);await validate('field');await pic('fieldData');
 await q('#fieldMap').scrollIntoViewIfNeeded();await act('mark:R3');await pic('wires');
 const [file]=await Promise.all([page.waitForEvent('download'),act('fieldExport')]);
 assert.match(fs.readFileSync(await file.path(),'utf8'),/模拟测试/);
 await act('exit');await page.reload();assert.equal((await state()).benches[1][1].data[0],'1.67');
 await open(12,'bench',[12]);await fld('temp').fill('28.5');await act('setTemp');
 assert.match(await q('#plusBody').innerText(),/28.5 ℃/);
 await open(120,'bench');await page.setViewportSize({width:375,height:812});await validate('bench');await pic('fieldPhone');
 const records=await page.evaluate(()=>{
    const bad=[];let total=0;
    for(const item of LabField.list)for(let j=0;j<item.tests.length;j++){
       PulsePlus.open('bench',item.lessons[0],[item.id,j]);
       const b=document.getElementById('plusBody');b.querySelector('[data-pp=runBench]')?.click();
       if(!b.querySelector('.fieldWiring')||b.scrollWidth>b.clientWidth+1||/undefined|NaN|Infinity/.test(b.innerText))bad.push([item.id,j]);
       total++;
    }
    return {bad,total};
 });
 assert.deepEqual(records.bad,[]);assert.deepEqual(errors,[]);
 console.log('PASS benches 35 scenarios, physical records, download, pin map, phone');await page.setViewportSize({width:1440,height:960});
 await open(1,'audit');
 const ready=await page.evaluate(()=>{
   const a=LabReview.setup(1,PulseHub.growth().path.reviews.schematic[1].seed);
   return [a.goal,a.part];
 });
 await q('[name=rev0][value="'+ready[0]+'"]').check();await fld('rev1').selectOption(ready[1]);await act('approve');await validate('scheme');await pic('reviewed');
 assert.ok((await state()).reviews.schematic[1].pass);
 await act('revPage:pcb');await pic('layout');
 const audits=await page.evaluate(()=>{
   const b=document.getElementById('plusBody'),bad=[];
   for(let n=1;n<=120;n++){
       PulsePlus.open('audit',n,['schematic']);
       const s=PulseHub.growth().path.reviews.schematic[n];
       const m=LabReview.setup(n,s.seed);
       if(!s.pass){s.selected[0]=m.goal;s.selected[1]=m.part;b.querySelector('[data-pp=approve]').click()}
       if(!s.pass||b.scrollWidth>b.clientWidth+1||/undefined|NaN|Infinity/.test(b.innerText))bad.push('schematic '+n);
       PulsePlus.open('audit',n,['pcb']);
       const p=PulseHub.growth().path.reviews.pcb[n],t=LabPCB.items[p.variant-1],right=LabAssess.rng(p.seed).mix([t.good,...t.alts]).indexOf(t.good);
       b.querySelector('[data-region="'+((t.id-1)%3)+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
       b.querySelector('input[name=rev1][value="'+right+'"]').click();b.querySelector('[data-pp=approve]').click();
       if(!p.pass||!b.querySelector('.pcbArtwork')||b.scrollWidth>b.clientWidth+1)bad.push('pcb '+n);
   }
   return bad;
 });
 assert.deepEqual(audits,[]);assert.deepEqual(errors,[]);
 await page.setViewportSize({width:375,height:800});await validate('audit');await pic('layoutSmall');await act('revPage:schematic');await validate('audit2');
 await page.setViewportSize({width:1440,height:960});console.log('PASS schematic + PCB reviews, 120 each');
 await open(1,'audit',['pcb']);await fld('revMemo').fill('回流复查');
 const oldBoard=await fld('revBoard').inputValue();await act('revNext');
 await fld('revMemo').fill('第二张复核');await fld('revBoard').selectOption(oldBoard);
 assert.equal(await fld('revMemo').inputValue(),'回流复查');
 assert.equal((await state()).reviews.pcb[1].pass,true);
 await act('to:bom');await validate('BOM initial');await pic('bom');
 await act('stSubmit');assert.equal((await state()).stock[1].items[1].ever,false);
 await fld('stSlot0').selectOption('2');await fld('stSlot1').selectOption('1');
 await fld('stMemo').fill('压降要分上下臂');await act('stSubmit');
 assert.ok((await state()).stock[1].items[1].ever);
 await fld('stPolicy').selectOption('1');await fld('stLot').selectOption('100');await fld('stFee').selectOption('5');
 await act('stHint');await act('stApply');await act('stSubmit');await validate('BOM verified');await pic('bomOk');
 assert.ok((await state()).stock[1].items[1].best);
 const [bill]=await Promise.all([page.waitForEvent('download'),act('stExport')]);
 assert.match(fs.readFileSync(await bill.path(),'utf8'),/压降要分上下臂/);
 await fld('stPlan').selectOption('6');await act('stSubmit');await act('stHint');await validate('BOM buck');
 await act('exit');await page.reload();await open(1,'bom');
 assert.equal(await fld('stPlan').inputValue(),'6');await fld('stPlan').selectOption('1');
 assert.equal(await fld('stMemo').inputValue(),'压降要分上下臂');assert.equal(await fld('stFee').inputValue(),'5');
 await open(1,'audit',['pcb']);assert.equal(await fld('revMemo').inputValue(),'回流复查');
 await act('revNext');assert.equal(await fld('revMemo').inputValue(),'第二张复核');
 await page.setViewportSize({width:360,height:785});await open(18,'bom');await act('stHint');await validate('bom mobile');await pic('bomSmall');
 const st=await page.evaluate(()=>{
   const bad=[],box=document.getElementById('plusBody');
   for(const p of LabStock.list){
      PulsePlus.open('bom',p.lesson,[p.id]);
      for(let i=0;i<3;i++){
         const clk=k=>box.querySelector('[data-pp="'+k+'"]')?.click();
         clk('stHint');clk('stApply');clk('stSubmit');
         const item=PulseHub.growth().path.stock[p.lesson].items[p.id];
         if(!item.best||!item.checked||box.scrollWidth>box.clientWidth+1||/undefined|NaN|Infinity/.test(box.innerText))bad.push([p.id,i,box.scrollWidth-box.clientWidth]);
         clk('stNext');
      }
   }
   return bad;
 });
 assert.deepEqual(st,[]);assert.deepEqual(errors,[]);
 await page.setViewportSize({width:1440,height:960});console.log('PASS BOM 45 scenarios, export, phone and changing PCB editions');
 const plans=[[2,2],[1,1,1],[2,1,1],[2,1,1],[1,1,1]],homes=[1,13,24,18,120];
 const force=async i=>{
   for(let j=0;j<plans[i].length;j++)await fld('sysPart'+j).selectOption(String(plans[i][j]));
   await act('sysRun');await validate('system #'+i);
   assert.ok((await state()).systems[i+1].ever);
 };
 await open(1,'project');await pic('system');await act('sysRun');assert.equal((await state()).systems[1].ever,false);
 await force(0);await act('sysPage:1');
 const defect=async(i,wrong=false)=>{
   const f=await page.evaluate(id=>{const {p,s}=LabSystem.get(PulseHub.growth(),id);return LabSystem.defect(p,s)},i+1);
   await q('[name=sysFix][value="'+(wrong?((f+1)%3)+1:f+1)+'"]').check();await act('sysFixNow');
   assert.equal((await state()).systems[i+1].repair,!wrong);
 };
 await defect(0,true);await defect(0);await act('sysPage:2');await act('sysSign');
 assert.ok(!(await state()).systems[1].day);
 await fld('sysMemo').fill('上段压降增加而 A 点对地电压下降，供电电流增加。');await act('sysSign');
 assert.ok((await state()).systems[1].day);
 const [boardFile]=await Promise.all([page.waitForEvent('download'),act('sysReport')]);
 assert.match(fs.readFileSync(await boardFile.path(),'utf8'),/上段压降增加/);
 await act('sysPage:0');await fld('sysPart0').selectOption('0');
 await act('exit');await page.reload();await open(1,'project');
 assert.equal(await fld('sysPart0').inputValue(),'0');await act('sysRestore');
 assert.ok((await fld('sysMemo').inputValue()).includes('供电电流增加'));
 for(let i=1;i<5;i++){
   await fld('sysPick').selectOption(String(i+1));await force(i);
   await act('sysPage:1');await defect(i);await validate('diagnose');
   if(i===3)await pic('systemFix');
   await act('sysNew');await defect(i);await act('sysPage:2');
   await fld('sysMemo').fill('复测通过，控制端和输出端读数正常。');await act('sysSign');
   assert.ok((await state()).systems[i+1].signed);
 }
 await page.setViewportSize({width:360,height:720});await validate('sysMobile');await pic('sysPhone');await act('sysPage:0');await validate('sys parameters');
 await act('to:audit:120:pcb:3');assert.equal(await fld('revBoard').inputValue(),'3');
 await open(120,'project');await act('to:bom:120:12');assert.equal(await fld('stPlan').inputValue(),'12');
 await page.setViewportSize({width:1440,height:960});console.log('PASS five board exercise sign-offs, restoration, review and BOM links, mobile');
 await act('exit');
 const before=await page.evaluate(()=>{
    const g=PulseHub.growth();
    const s=LabRoute.open(g,2,1);s.a='0.123';
    const a=LabRoute.start(g);a[0].a='1';LabRoute.evaluateStart(g,0);
    PulseHub.persist();
    return LabPath.clean(g.path);
 });
 await q('#backupBtn').click();
 const [allPack]=await Promise.all([page.waitForEvent('download'),q('#writePack').click()]);
 const body=fs.readFileSync(await allPack.path());
 const bundle=JSON.parse(body.toString().replace(/^\uFEFF/,''));
 assert.equal(bundle.version,6);assert.equal(bundle.book.growth.path.recaps[2].a,'0.123');
 await q('[data-close="restoreDialog"]').click();
 const empty=await c.browser().newContext({viewport:{width:1260,height:880}});
 try{
   const second=await empty.newPage();second.setDefaultTimeout(6500);
   await second.route(/^https?:/,k=>k.abort());await second.goto(url);
   assert.ok(await second.evaluate(()=>!PulseHub.growth().path?.systems));
   await second.click('#backupBtn');
   await second.locator('#packFile').setInputFiles({name:'all.json',mimeType:'application/json',buffer:body});
   await second.click('#applyPack');assert.match(await second.locator('#importState').innerText(),/已恢复/);
   await second.reload();const after=await second.evaluate(()=>LabPath.clean(PulseHub.growth().path));
   const mismatch=Object.keys(before).filter(k=>!require('node:util').isDeepStrictEqual(before[k],after[k]));
   assert.deepEqual(mismatch,[]);
   assert.equal(after.systems[5].signed.memo,'复测通过，控制端和输出端读数正常。');
   assert.equal(after.benches[1][1].data[0],'1.67');
   assert.equal(after.reviews.pcb[1].memo,after.reviews.pcb[1].variant===LabPCBDefault(before)?'回流复查':'第二张复核');
   function LabPCBDefault(z){return Object.values({...z.reviews.pcb[1].other,self:z.reviews.pcb[1]}).find(r=>r.memo==='回流复查').variant}
 }finally{await empty.close()}
 console.log('PASS v4 complete course path backup in fresh browser',body.length,'bytes');
 // MORE TESTS
 }finally{await ctx.close()}
};
