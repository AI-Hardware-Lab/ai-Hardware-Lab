'use strict';
const path=require('node:path'),{fileURLToPath,pathToFileURL}=require('node:url');
module.exports=async({c,url,assert,errors,fs})=>{
 if(!fs.existsSync(path.join(__dirname,'..','archive-v4','PulseLab 硬件学习实验室.html'))){
   console.log('SKIP v5-ui: optional archive-v4 fixture unavailable');return;
 }
 const ctx=await c.browser().newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 const dir=process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir();
 const name='PulseLab 硬件学习实验室.html';
 const test=path.join(fs.mkdtempSync(path.join(dir,'migration-')),name);
 try{
 const page=await ctx.newPage();page.setDefaultTimeout(6800);
 page.on('pageerror',e=>{errors.push('v5 '+e.message);console.error(e.stack?.slice(0,310))});
 page.on('console',m=>{if(m.type()==='error')errors.push('v5 '+m.text().slice(0,185))});
 await page.route(/^https?:/,r=>r.abort());
 const pic=async name=>page.screenshot({path:path.join(dir,'pl-'+name+'.png')});
 const q=s=>page.locator(s),act=key=>q('#plus [data-pp="'+key+'"]').first().click(),fld=k=>q('#plus [data-field="'+k+'"]').first();
 const open=(n,tab,params)=>page.evaluate(([n,tab,params])=>PulsePlus.open(tab,n,params),[n,tab,params]);
 const state=()=>page.evaluate(()=>LabPath.clean(PulseHub.growth().path));
 const validate=async label=>{
   const info=await q('#plusBody').evaluate(x=>[x.scrollWidth-x.clientWidth,x.innerText.match(/.{0,20}(undefined|NaN|Infinity).{0,20}/)?.[0]||'',x.closest('dialog').scrollWidth-x.closest('dialog').clientWidth]);
   assert.ok(info[0]<=1&&info[2]<=1,'overflow '+label+' '+info);assert.equal(info[1],'');assert.deepEqual(errors,[]);
 };
 const backup=async()=>{
   await q('#backupBtn').click();
   const [file]=await Promise.all([page.waitForEvent('download'),page.click('#writePack')]);
   const data=fs.readFileSync(await file.path());await page.click('[data-close="restoreDialog"]');
   return data;
 };
 const restore=async buffer=>{
   await q('#backupBtn').click();
   await q('#packFile').setInputFiles({name:'restore.json',mimeType:'application/json',buffer});
   await page.click('#applyPack');assert.match(await q('#importState').innerText(),/已恢复/);
   await page.click('[data-close="restoreDialog"]');
 };
 fs.copyFileSync(path.join(__dirname,'..','archive-v4',name),test);
 await page.goto(pathToFileURL(test).href);await q('#notes').fill('v4 迁移测试 · 黑笔接地 <R2>');
 const before=await page.evaluate(()=>{
   const g=PulseHub.growth();
   LabGrowth.visit(g,120);LabGrowth.visit(g,1);
   const a=LabRoute.start(g);a[0].a='1';LabRoute.evaluateStart(g,0);
   LabPath.record(g,1,'var0',1973,true);
   LabPath.record(g,1,'var1',1973,false,{type:'reference',label:'A 对地'});
   const r=LabGrowth.lesson(g,1);r.done=1;r.miss=2;
   const d=LabGrowth.newSet(r,1973);d.a[1]='0.988';
   LabRoute.open(g,2,1).a='0.123';
   LabReview.record(g,'pcb',1,1).memo='检查回流';
   LabField.state(g,1,1).data[0]='1.67';
   LabStock.get(g,12).s.memo='限流电阻';
   LabSystem.get(g,5).s.memo='旧版整板草稿';
   PulseHub.persist();
   return LabPath.clean(g.path);
 });
 const previous=await backup();assert.equal(JSON.parse(previous.toString().replace(/^\uFEFF/,'')).version,4);
 await page.goto('about:blank');fs.copyFileSync(fileURLToPath(url),test);
 await page.goto(pathToFileURL(test).href);
 assert.equal(await page.evaluate(()=>typeof LabMastery),'object');
 const check4=async()=>{
   assert.equal(await q('#notes').inputValue(),'v4 迁移测试 · 黑笔接地 <R2>');
   const now=await state();assert.deepEqual(now,before);
   const ev=await page.evaluate(()=>{const g=PulseHub.growth();return [LabRoute.evidence(g,1).steps[2].independent,g.lessons[1].drill.a[1],LabRoute.evidence(g,1).all.includes('var1')]});
   assert.deepEqual(ev,[false,'0.988',true]);
 };
 await check4();
 await q('#notes').fill('after');await restore(previous);await page.reload();await check4();
 console.log('PASS unchanged file path + v4 JSON migration including six-step / old error / draft / PCB / bench / BOM / system');
 await page.goto(url);await open(1,'cert');await validate('cert');await pic('cert');
 await act('mdSubmit');assert.match(await q('#mdIssue').innerText(),/第 1 题/);
 const answers=()=>page.evaluate(()=>LabDrills.make(1,PulseHub.growth().path.proficiency[1].paper.seed).items.map(q=>String(q.answer)));
 const fill=async(a,bad=false)=>{
   for(const i of [0,1,2])await fld('md'+i).fill(i===1&&bad?'9999':a[i]);
   await q('#plus input[name="mdPick"][value="'+a[3]+'"]').check();
 };
 const a=await answers();await fill(a,true);await page.reload();await open(1,'cert');
 assert.equal(await fld('md1').inputValue(),'9999');await act('mdSubmit');await validate('bad');await pic('certWrong');
 assert.equal((await state()).proficiency[1].paper.result,13);await act('mdRetry');
 assert.equal(await fld('md0').isDisabled(),true);assert.equal(await fld('md1').inputValue(),'');
 await fld('md1').fill(a[1]);await act('mdSubmit');await act('mdNext');
 await act('mdHint:0');await fill(await answers());await act('mdSubmit');
 assert.equal((await state()).proficiency[1].wins.length,0);
 for(let j=1;j<=3;j++){
   await act('mdNext');await fill(await answers());await act('mdSubmit');await validate('new');
   assert.equal((await state()).proficiency[1].wins.length,j);
 }
 await pic('certDone');await act('exit');await page.reload();await open(1,'cert');
 assert.equal((await state()).proficiency[1].wins.length,3);
 await page.setViewportSize({width:320,height:735});await validate('small');await pic('certMobile');
 await page.setViewportSize({width:1366,height:900});await act('exit');
 console.log('PASS v5 mastery in browser including saved drafts / regrade / assisted / resets / narrow screen');
 await q('#deepStart').click();await validate('deep');await pic('deep');
 await act('dpPick:3');await act('dpCheck');await act('dpRetryCase');
 await act('dpPick:1');await act('dpCheck');
 await act('dpGo:dpLab');await act('dpTrend:1');await fld('dpNumber').fill('0.988');await act('dpSubmit');
 await pic('dpLab');assert.equal((await state()).depth[1].correct,false);
 await act('dpRetry');await act('dpHint');await act('dpTrend:2');
 await fld('dpNumber').fill(String(await page.evaluate(()=>LabDepth.sel(1,1973).q.answer)));
 await act('dpSubmit');assert.equal((await state()).depth[1].correct,true);
 await fld('dpNote').fill('红笔 A 点，黑笔接地。');await act('dpFresh');
 await act('exit');await page.reload();await open(1,'deep');
 assert.equal(await fld('dpNote').inputValue(),'红笔 A 点，黑笔接地。');
 await page.setViewportSize({width:320,height:725});await validate('deep narrow');await pic('dpMobile');
 const failures=await page.evaluate(()=>{
   const list=[],b=PulsePlus.body;
   for(const {n} of LabDepth.list){
     PulsePlus.open('deep',n);
     if(b.scrollWidth>b.clientWidth+1||/undefined|NaN|Infinity/.test(b.innerText)||!b.querySelector('#dpLab'))list.push([n,b.scrollWidth-b.clientWidth]);
   }
   return list;
 });
 assert.deepEqual(failures,[]);await act('exit');await page.setViewportSize({width:1366,height:900});
 console.log('PASS transfer cases, assisted correction, new conditions, retained draft, narrow pages');
 await open(13,'deep');await act('to:inside:13:6');await validate('PMOS');
 await act('inPhase:1');await act('inPin');await fld('inField1').selectOption('100');
 await validate('PMOS pin');await pic('pmos');
 assert.ok((await state()).internals[6].compared);
 const z=await q('#inClock').innerText();await act('inPlay');await page.waitForTimeout(255);await act('inPlay');assert.notEqual(await q('#inClock').innerText(),z);
 await fld('inChoice').selectOption('5');await act('inPhase:2');
 assert.match(await q('#inStoryTitle').innerText(),/米勒/);
 await q('#inArt .inMark').last().click();await validate('NMOS');await pic('nmos');
 const st=(await state()).internals[5];assert.equal(st.part,2);
 await act('inPoint:'+st.aim);await act('inSymbol');await act('inAgain');
 await fld('inValue').fill('9e7');await act('inAnswer');await act('inRetry');await act('inTip');
 const igate=await page.evaluate(()=>LabInside.paper(5,LabInside.state(PulseHub.growth(),5)));
 await fld('inValue').fill(String(igate.answer));await act('inAnswer');assert.equal((await state()).internals[5].ok,true);
 await act('inUse');await act('exit');await page.reload();
 await open(13,'inside');assert.equal(await fld('inField1').inputValue(),'100');
 assert.equal((await state()).internals[5].ok,true);
 await fld('inChoice').selectOption('7');await act('inPhase:3');await validate('IGBT tail');await pic('igbt');
 const ids=await page.evaluate(()=>LabInside.list.map(x=>LabDepth.list.find(r=>r.inside===x.id).n));
 for(const width of [1366,320]){
   await page.setViewportSize({width,height:width===320?740:880});
   const bad=await page.evaluate(ids=>{
     const errors=[],b=PulsePlus.body;
     for(const n of ids){
       PulsePlus.open('inside',n);
       if(b.scrollWidth>b.clientWidth+1||/undefined|NaN|Infinity/.test(b.innerText)||!b.querySelector('#inArt svg'))errors.push(n);
     }
     return errors;
   },ids);
   assert.deepEqual(bad,[]);
   if(width===320){await open(15,'inside');await act('inPhase:3');await pic('insideSmall');await act('inSpread');await validate('scope enlarged');await act('inSpread')}
 }
 await act('exit');await page.setViewportSize({width:1366,height:900});
 const sheet=await ctx.newPage();
 await sheet.goto(url);
 await sheet.evaluate(()=>{
   document.body.innerHTML='<div id="contact" style="display:grid;grid-template-columns:repeat(3,440px);width:1320px"></div>';
   for(const m of LabInside.list){
     const a=document.createElement('div'),s=LabInside.run(m.id);
     a.style='background:#113437;padding:4px;border:1px solid #b2d2ce';
     a.innerHTML=LabInside.art(m.id,s,s.read(s.end*.42),LabInside.defaults(m.id));
     document.getElementById('contact').appendChild(a);
   }
 });
 await sheet.locator('#contact').screenshot({path:path.join(dir,'pl-devices.png')});await sheet.close();
 console.log('PASS internals, 23 dynamic views, semiconductor waveforms and pinning, changed variables and grading');
 {
   const pdNum=24;
   await open(pdNum,'product');await validate('product');await pic('product');
   await act('pdPart:RTH');await act('pdSeen');await act('pdMode:1');
   assert.ok((await state()).reading[24].seen.includes('RTH'));
   const read=async()=>q('.pdDisplay strong').innerText();
   assert.ok(Math.abs(parseFloat(await read())-5/6)<.001);
   await act('pdFlip');assert.ok(parseFloat(await read())<0);
   await act('pdZoom');await fld('pdred').selectOption('MID');await fld('pdblack').selectOption('GND');
   assert.ok(await q('.pdWindow.large').isVisible());
   assert.ok(Math.abs(parseFloat(await read())-5/3)<.001);
   await act('pdWide');await act('pdWide');
   await fld('pdBoard').selectOption('8');await act('pdLead:1');await fld('pdblack').selectOption('GND1');
   assert.equal(await read(),'—');assert.match(await q('#pdMeter').innerText(),/共同参考/);
   await open(pdNum,'product');await act('pdView:1');
   const key=await page.evaluate(()=>LabProduct.question(LabProduct.item(24),LabProduct.current(PulseHub.growth(),24))[0]);
   await fld('pdPick').selectOption('U1');await act('pdCheck');await act('pdHint');await fld('pdPick').selectOption(key);await act('pdCheck');
   const lines=async()=>(await state()).reading[24];
   assert.equal((await lines()).found,true);assert.equal((await state()).course[24].tasks.schematic.alone,false);
   await act('pdAgain');await act('pdView:2');await validate('work order');
   const work=await page.evaluate(()=>LabProduct.defect(LabProduct.item(24),LabProduct.current(PulseHub.growth(),24)));
   const sample=async i=>{await act('pdSet:'+i);await act('pdRead')};
   await sample(0);await fld('pdText').fill('红表笔 AIN2 · <差分>');await page.reload();await open(pdNum,'product');
   assert.equal((await lines()).readings.length,1);assert.equal(await fld('pdText').inputValue(),'红表笔 AIN2 · <差分>');
   for(let i=1;i<work.marks.length;i++)await sample(i);
   await fld('pdVal').fill('9876');await act('pdPredict');assert.equal((await lines()).predicted,false);
   await fld('pdVal').fill(String(work.target));await fld('pdVal').press('Enter');
   await fld('pdPick').selectOption('U1');await act('pdFix');
   assert.equal((await lines()).fixed,false);
   await fld('pdPick').selectOption(work.part);await act('pdFix');await validate('fix');
   assert.equal((await lines()).fixed,true);await pic('productFix');
   for(let i=0;i<work.marks.length;i++)await sample(i);
   assert.ok((await lines()).signed);assert.equal((await state()).course[24].tasks.service.alone,false);
   await act('pdAdvance');assert.equal((await lines()).signed,'');
   await act('exit');const after=await backup();await restore(after);assert.equal((await lines()).job,1);
   for(const width of [320,552,1024,1440]){
     await page.setViewportSize({width,height:948});
     const bad=await page.evaluate(()=>{
       const errors=[],b=PulsePlus.body;
       for(const d of LabProduct.list){
         for(let view=0;view<=2;view++){
           PulsePlus.open('product',d.lesson);
           b.querySelector('[data-pp="pdView:'+view+'"]').click();
           if(b.scrollWidth>b.clientWidth+1||/undefined|NaN|Infinity/.test(b.innerText)||b.querySelectorAll('svg.pdMain .pdPart').length!==d.ids.length)errors.push([d.id,view,b.scrollWidth,b.clientWidth]);
         }
       }
       return errors;
     });
     assert.deepEqual(bad,[]);
     if(width===320){await open(108,'product');await pic('prodSmall')}
   }
   await act('exit');
   const z=await ctx.newPage();await z.goto(url);await z.setViewportSize({width:1520,height:960});
   await z.evaluate(()=>{
     document.body.innerHTML='<div id="sheets" style="background:white"></div>';
     document.querySelector('#sheets').innerHTML=LabProduct.list.map(d=>'<div id="sheet'+d.id+'" style="width:'+d.sheet.width+'px;background:white">'+LabSheet.paint(d.sheet)+'</div>').join('');
   });
   for(let j=1;j<=8;j++)await z.locator('#sheet'+j).screenshot({path:path.join(dir,'pl-pd'+j+'.png')});
   const collisions=await z.evaluate(()=>{
     const errors=[];
     for(const d of LabProduct.list){
       const svg=document.querySelector('#sheet'+d.id+' svg');
       const bounds=svg.getBoundingClientRect();
       const leaves=[...svg.querySelectorAll('text')].map(x=>{
         const r=x.getBoundingClientRect();
         return {id:x.textContent,l:r.left-bounds.left+1,r:r.right-bounds.left-1,t:r.top-bounds.top+2,b:r.bottom-bounds.top-2};
       });
       const overlap=(a,b)=>a.l<b.r&&b.l<a.r&&a.t<b.b&&b.t<a.b;
       for(const [j,a] of leaves.entries()){
         if(a.l<0||a.t<0||a.r>d.sheet.width||a.b>d.sheet.height)errors.push([d.id,a.id,'outside']);
         for(const b of leaves.slice(j+1))if(overlap(a,b))errors.push([d.id,a.id,b.id]);
         for(const {path,net} of d.sheet.strokes){
           for(let i=1;i<path.length;i++){
             const {x,y}=path[i-1],q=path[i],w={l:Math.min(x,q.x)-1,r:Math.max(x,q.x)+1,t:Math.min(y,q.y)-1,b:Math.max(y,q.y)+1};
             if(overlap(a,w))errors.push([d.id,a.id,net,'wire']);
           }
         }
       }
     }
     return errors;
   });
   await z.close();assert.deepEqual(collisions,[]);
   console.log('PASS 8 product sheets, separate references, real correction/re-probe, offline restart, 4 viewport widths');
 }
 {
   const draft=async n=>(await state()).openwork[n];
   await open(1,'open');await validate('op1');await pic('opStart');
   assert.equal((await draft(1)).work[0].doc,null);
   const toDesk=async()=>{
     await act('opBuild');
     await page.waitForFunction(()=>PulseHub.editor()&&document.getElementById('loadingBoard').hidden);
   };
   const submitDesk=async()=>{await q('#benchGrade').click();await q('#plus[open]').waitFor()};
   await toDesk();
   assert.deepEqual(await page.evaluate(()=>{const d=PulseHub.editor().current();return [d.parts.length,d.wires.length]}),[0,0]);
   assert.match(await q('#benchGrade').innerText(),/验收/);
   await page.evaluate(()=>PulseHub.editor().replace(LabOpen.example(LabOpen.spec(1,0)).doc));await submitDesk();
   await validate('accept1');assert.match(await q('#opResults h3').innerText(),/通过/);await pic('opGrade');
   assert.equal((await draft(1)).passed,1);
   await act('opCopy');assert.equal((await draft(1)).side,1);
   await toDesk();
   await page.evaluate(()=>{const api=PulseHub.editor(),d=api.current();d.parts.find(p=>p.id==='R2').value=15000;api.replace(d)});
   await submitDesk();await validate('opB');assert.match(await q('#opResults h3').innerText(),/调整/);
   await act('opCopy');await act('opCancel');
   const dirty=await draft(1);
   assert.equal(dirty.work[0].doc.parts.find(p=>p.id==='R2').value,4000);
   assert.equal(dirty.work[1].doc.parts.find(p=>p.id==='R2').value,15000);
   await fld('opText').fill('偏差比较 <B>');
   const file=page.waitForEvent('download');await act('opDump');
   const dump=fs.readFileSync(await (await file).path(),'utf8');assert.match(dump,/偏差比较 <B>/);
   await act('opSide:0');await page.reload();await open(1,'open');assert.equal((await draft(1)).work[0].results,true);
   await fld('op-out').selectOption({label:await fld('op-out').locator('option').nth(1).innerText()});
   await act('opGrade');assert.match(await q('#opResults').innerText(),/输出直接|需要调整|通过/);
   await act('opVariant:1');await act('opHint');await act('opExample');await act('opUse');await act('opReplace');
   await act('opGrade');assert.ok((await draft(1)).helped&2);assert.equal((await draft(1)).passed,3);
   await fld('opProject').selectOption('3');await act('opExample');await act('opUse');await act('opGrade');
   await validate('RC chart');await pic('opRC');
   assert.ok(await q('.opPlot svg').count());
   await act('exit');const pack=await backup();await restore(pack);assert.deepEqual((await draft(1)).work[1],dirty.work[1].results?{...dirty.work[1],results:false}:dirty.work[1]);
   for(const width of [1440,960,375,320]){
      await page.setViewportSize({width,height:900});
      const bad=await page.evaluate(()=>{
        const errors=[],root=PulsePlus.body;
        for(const d of LabOpen.list.filter(d=>d.id!==8)){
          const n=d.lesson,s=LabOpen.state(PulseHub.growth(),n),q=LabOpen.question(n,s);
          LabOpen.put(PulseHub.growth(),n,LabOpen.example(q).doc,0,true);s.side=0;
          PulsePlus.open('open',n,{grade:true});
          if(root.scrollWidth>root.clientWidth+1||/NaN|Infinity|undefined/.test(root.innerText)||!root.querySelector('#opResults h3')?.innerText.includes('通过'))errors.push([n,root.scrollWidth,root.clientWidth,root.innerText.slice(-100)]);
        }
        return errors;
      });
      assert.deepEqual(bad,[]);
      if(width===1440||width===320){
        await open(13,'open');await pic('opMOS'+width);
        for(const n of [17,18,19]){
          await open(n,'open');await validate('power '+n+' '+width);
          assert.equal(await q('#opResults .opPlot').count(),n===17?1:4);
          if(width===1440)await pic('opPower'+n);
          await act('opShow');await pic('opGrade'+n+'w'+width);
          if(n>=18){
             await fld('opIndex').fill('22');const from=await q('.opSample').innerText();
             await q('.opPlot svg').first().click({position:{x:75,y:48}});
             assert.notEqual(await q('.opSample').innerText(),from);
             const x=await q('.opFlag').evaluateAll(a=>a.map(t=>t.getAttribute('transform')));
             assert.equal(x.length,4);assert.equal(new Set(x).size,1);
             await validate('power plot '+n+' '+width);
          }
        }
      }
   }
   await act('exit');await page.setViewportSize({width:1440,height:960});
   console.log('PASS open canvas, A/B drafts, live editor, grading, 10 suites, compact displays, text backup');
 }
 {
    const fan=async()=>(await state()).fanlab;
    await open(120,'open');await validate('fan');await pic('fanStart');
    assert.equal((await fan()).work[0].doc,null);
    await act('fanBuild');await page.waitForFunction(()=>PulseHub.editor()&&document.getElementById('loadingBoard').hidden);
    assert.equal(await page.evaluate(()=>PulseHub.editor().current().parts.length),0);
    const chip=page.frames().find(f=>f.url()==='about:srcdoc');
    assert.equal(await chip.locator('[data-tile=fanctl]').count(),1);
    await page.evaluate(()=>{PulseHub.editor().replace(LabFan.example());PulseHub.editor().reveal('U2')});
    await pic('fanDesk');await q('#benchGrade').click();await q('#plus[open]').waitFor();
    await validate('fan acceptance');await pic('fanResult');
    assert.ok((await fan()).approved);assert.match(await q('#plusBody').innerText(),/整板电路通过/);
    await act('fanView:1');
    for(const t of [42,45,42,40,42]){await act('fanSet:'+t);await act('fanRead')}
    const entry=async()=>(await fan()).work[0];
    assert.deepEqual((await entry()).log.map(a=>a[1]),[0,1,1,0,0]);
    for(const i of [1,2,3]){await fld('fanFault').selectOption(String(i));await act('fanRead')}
    assert.equal((await entry()).log.length,8);await pic('fanMeter');
    await act('fanView:0');await fld('fanMemo').fill('温控风扇数据 <45>');await pic('fanWires');
    const download=page.waitForEvent('download');await act('fanFile');
    const doc=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
    assert.equal(doc.name,'温控风扇 · 参考方案');
    await act('fanCopy');assert.equal((await fan()).side,1);await act('fanDemo');await act('fanApply:1');await act('fanAccept');await act('fanGrade');
    const done=await fan();assert.ok(done.work[1].checked);assert.equal(done.work[1].doc.parts.find(p=>p.type==='fanctl').upper,1);
    assert.equal(done.work[1].log.length,0);assert.equal(done.work[0].log.length,8);
    await act('exit');const pack=await backup();await page.reload();await restore(pack);
    await open(24,'open');assert.deepEqual(await fan(),done);
    await page.setViewportSize({width:320,height:820});
    for(const i of [1,2,0]){await act('fanView:'+i);await validate('fan mobile '+i)}
    await act('exit');await page.setViewportSize({width:1440,height:960});
    console.log('PASS MCU tile and fan editor, dual projects, fault injection, hysteresis history, shared project restore, mobile');
 }
 // More v5 tests
 await page.reload();assert.deepEqual(errors,[]);
 }finally{
   await ctx.close();
   if(fs.existsSync(test))fs.unlinkSync(test);
   fs.rmdirSync(path.dirname(test));
 }
};
