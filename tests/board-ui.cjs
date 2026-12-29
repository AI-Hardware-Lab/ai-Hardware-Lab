'use strict';
const path=require('node:path');
module.exports=async({c,url,assert,errors,fs})=>{
 const ctx=await c.browser().newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 const dir=process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir();
 try{
 const page=await ctx.newPage();page.setDefaultTimeout(6300);
 page.on('pageerror',e=>{errors.push('board '+e.message);console.error(e.stack?.slice(0,410))});
 page.on('console',m=>{if(m.type()==='error')errors.push('board '+m.text().slice(0,185))});
 await page.route(/^https?:/,r=>r.abort());
 const pic=async name=>page.screenshot({path:path.join(dir,'pl-bt'+name+'.png')});
 const q=s=>page.locator(s),act=key=>q('#plus [data-pp="bt'+key+'"]:visible').first().click(),fld=k=>q('#plus [data-field="bt'+k+'"]').first();
 const open=(i,n=1)=>page.evaluate(([i,n])=>PulsePlus.open('board',n,i?[i]:[]),[i,n]);
 const state=()=>page.evaluate(()=>LabPath.clean(PulseHub.growth().path).boardwork);
 const validate=async label=>{
   const info=await q('#plusBody').evaluate(x=>[x.scrollWidth-x.clientWidth,x.innerText.match(/.{0,20}(undefined|NaN|Infinity).{0,20}/)?.[0]||'',x.closest('dialog').scrollWidth-x.closest('dialog').clientWidth,x.querySelector('#btSvg')?.viewBox.baseVal.width]);
   assert.ok(info[0]<=1&&info[2]<=1&&info[3],'overflow or no board '+label+' '+info);assert.equal(info[1],'');assert.deepEqual(errors,[]);
 };
 const pos=p=>page.evaluate(([x,y])=>{const t=new DOMPoint(x,y).matrixTransform(document.getElementById('btSvg').getScreenCTM());return [t.x,t.y]},p);
 const clickPoint=async p=>page.mouse.click(...await pos(p));
 const preset=async s=>{await act('Pane:3');await act('Preset:'+s);await act('Yes')};
 const close=()=>q('#plusExit').click();
 await page.goto(url);await open(1);await validate('first');await pic('Start');
 await clickPoint([20,20.5]);await page.mouse.move(...await pos([21,15]));await pic('Preview');
 await clickPoint([22,10]);await clickPoint([26,20.5]);await clickPoint([28,10]);await act('Check');await pic('Done');
 assert.equal((await state())[1].s.lines.length,5);
 assert.ok((await state())[1].last);
 await open(2);await preset('good');await act('Look:t:0');await pic('Buck');
 await open(7,120);await preset('good');await pic('Fan');
 await page.setViewportSize({width:390,height:851});await open(3);await act('Layer:1');await validate('390');await pic('Mobile');
 await page.setViewportSize({width:320,height:794});await open(6);await validate('320');await pic('Narrow');
 await page.setViewportSize({width:1366,height:820});await open(4);await preset('bad');await pic('Bus');

 // Exercise the actual mouse and the toolbar. A Kelvin trace made above
 // stays intact when the class is reopened via a different lesson.
 await open(1,72);assert.ok((await state())[1].last);
 await act('Pane:1');await act('Base');assert.ok((await state())[1].base);
 await act('Tool:pick');await clickPoint([12,10]);await fld('Resize').selectOption('0.4');
 assert.equal((await state())[1].s.lines[0].width,.4);await act('Check');
 assert.match(await q('#btPanel').innerText(),/还需调整/);
 await act('Look:t:0');await validate('trace inspection');await pic('Gauge');
 await act('Undo');assert.equal((await state())[1].s.lines[0].width,1.2);
 await act('Redo');assert.equal((await state())[1].s.lines[0].width,.4);await act('Undo');
 await act('Pane:3');await act('Preset:bad');await act('No');assert.equal((await state())[1].s.lines.length,5);
 await act('Preset:bad');await act('Yes');assert.match(await q('#btPanel').innerText(),/7.833 A/);
 await act('Look:t:1');await pic('KelvinFault');
 await preset('base');await act('Check');
 await act('Pane:3');await fld('Memo').fill('取样 <40 mV> & 线宽');
 const download=page.waitForEvent('download');await act('Report');
 const txt=fs.readFileSync(await (await download).path(),'utf8');
 assert.match(txt,/40 mV/);assert.match(txt,/取样 <40 mV> & 线宽/);
 await open(3);
 await act('Tool:move');await act('Fit');
 const drag=async(a,b)=>{
    await q('#btStage').scrollIntoViewIfNeeded();
    await page.mouse.move(...await pos(a));await page.mouse.down();
    await page.mouse.move(...await pos(b),{steps:10});await page.mouse.up();
 };
 await drag([9,13],[15.5,13]);
 assert.deepEqual((await state())[3].s.parts.C1,{x:15.5,y:13,r:1});
 await act('Rotate');assert.equal((await state())[3].s.parts.C1.r,2);
 await page.keyboard.press('Control+z');assert.equal((await state())[3].s.parts.C1.r,1);
 await act('Tool:wire');
 for(const p of [[4,11],[15.5,11],[15.5,11],[20,11],[4,15],[15.5,15],[15.5,15],[20,15],[20,15]])await clickPoint(p);
 await act('Via');await clickPoint([20,18]);await act('Check');
 await validate('via to ground');await pic('ReturnFail');
 assert.match(await q('#btPanel').innerText(),/69.2 %/);assert.equal((await state())[3].last,'');
 await act('Pane:0');await act('Copper:slot');await act('Check');
 assert.ok((await state())[3].last);await act('Layer:1');await pic('ReturnPass');
 await act('Layer:0');await act('Tool:meter');await clickPoint([28,14]);await clickPoint([41,14]);
 assert.match(await q('#btContext').innerText(),/13 mm/);await act('Cancel');
 await act('Zoom:1');assert.match(await q('#btStrip').innerText(),/150%/);await act('Fit');
 await act('Tool:wire');await clickPoint([28,14]);await act('Layer:1');await clickPoint([28,10]);
 assert.equal((await state())[3].s.vias.length,3);
 await clickPoint([41,14]);assert.match(await q('#btContext').innerText(),/顶层/);
 await act('Via');await clickPoint([41,10]);await clickPoint([41,14]);
 const routed=(await state())[3].s;
 assert.equal(routed.vias.length,4);assert.ok(routed.lines.some(l=>l.layer===1&&l.net==='CLK'));
 await act('Layer:1');await act('Pane:2');await act('Net:CLK');await pic('Bottom');
 await act('Clear');await act('Yes');assert.equal((await state())[3].s.vias.length,2);
 await act('Undo');assert.deepEqual((await state())[3].s,routed);
 await open(4);await preset('start');await act('Tool:move');
 await clickPoint([30,16]);await clickPoint([43,16]);
 await act('Pane:2');
 for(const net of ['A','B']){
   await act('Net:'+net);await act('Pin:U1.'+net);await act('Pin:J1.'+(net==='A'?1:2));
 }
 await act('Check');assert.ok((await state())[4].last);await pic('BusOK');
 await open(6);await act('Tool:move');await drag([24,17],[10,12]);await act('Tool:wire');
 for(const p of [[5,10],[35,10],[10,14]])await clickPoint(p);
 await act('Via');await clickPoint([10,16]);await act('Check');assert.ok((await state())[6].last);
 await act('Pane:0');await act('Copper:plane');await act('Check');assert.match(await q('#btPanel').innerText(),/先修铜层/);
 await act('Undo');await act('Check');assert.match(await q('#btPanel').innerText(),/已通过/);
 await close();
 const before=await state();await page.reload();assert.deepEqual(await state(),before);
 await q('#backupBtn').click();const got=page.waitForEvent('download');await q('#writePack').click();
 const data=fs.readFileSync(await (await got).path());await q('[data-close="restoreDialog"]').click();
 await open(1);await preset('blank');await close();assert.equal((await state())[1].s.lines.length,0);
 await q('#backupBtn').click();await q('#packFile').setInputFiles({name:'restore.json',mimeType:'application/json',buffer:data});

 await q('#applyPack').click();assert.match(await q('#importState').innerText(),/已恢复/);
 await q('[data-close="restoreDialog"]').click();
 assert.deepEqual(await state(),before);
 await open(1);await act('Pane:3');assert.equal(await fld('Memo').inputValue(),'取样 <40 mV> & 线宽');
 // Transfer two distinct approved schematics and change a netlist after routing.
 await page.evaluate(()=>{
    const g=PulseHub.growth();
    for(const side of [0,1]){
       LabFan.state(g).side=side;
       LabFan.put(g,LabFan.example(!!side,side?'ldo':'buck'));LabFan.submit(g);
    }
    PulsePlus.open('open',120);
 });
 await q('[data-pp="fanView:2"]').click();
 await q('[data-pp="to:board:120:7"]').click();
 assert.equal(await fld('Side').inputValue(),'1');
 await preset('good');await act('Check');assert.ok((await state()).f1.last);
 await fld('Side').selectOption('0');assert.equal((await state()).f0.s.lines.length,2);
 await preset('good');await act('Check');assert.ok((await state()).f0.last);
 await page.evaluate(()=>{
    const g=PulseHub.growth();LabFan.state(g).side=0;
    LabFan.put(g,LabFan.example(true));LabFan.submit(g);
 });
 await open(7,120);assert.ok(await q('[data-pp=btCheck]').isDisabled());
 await act('Sync');await act('Yes');assert.ok((await state()).f0.prior.last);
 await act('Pane:3');await act('Prev');await act('Yes');assert.ok((await state()).f0.last);
 await act('Sync');await act('Yes');assert.ok((await state()).f0.prior.last);
 await close();const fan=await state();await page.reload();assert.deepEqual(await state(),fan);
 await open(2);await act('Help');await pic('Help');await act('Help');
 for(const width of [1366,1024,915,720,390,320]){
    await page.setViewportSize({width,height:width>1024?800:833});
    const failures=await page.evaluate(()=>{
       const bad=[],root=document.getElementById('plusBody');
       const check=(mode,n)=>{
          const s=root.querySelector('#btSvg');
          const panel=root.querySelector('#btPanel');
          const issues=[!s?10000:0,root.scrollWidth-root.clientWidth,panel.scrollWidth-panel.clientWidth,document.getElementById('plus').scrollWidth-document.getElementById('plus').clientWidth,root.innerText.match(/NaN|Infinity|undefined/)?10000:0];
          if(issues.some(x=>x>1))bad.push([mode,n,issues]);
       };
       for(let i=1;i<=7;i++){
          PulsePlus.open('board',1,[i]);
          for(let tab=0;tab<4;tab++){
             root.querySelector('[data-pp="btPane:'+tab+'"]').click();check('board'+i,tab);
          }
          root.querySelector('[data-pp="btHelp"]').click();check('guide',i);
       }
       return bad;
    });
    assert.deepEqual(failures,[],'screen '+width+' '+JSON.stringify(failures));
    await open(width>1024?1:7,120);await pic('View'+width);
 }
 await page.setViewportSize({width:1440,height:960});await open(1);
 const chain=await page.evaluate(()=>{
    const bad=[];
    for(let n=1;n<=120;n++){
       PulsePlus.open('board',n);const root=document.getElementById('plusBody');
       if(+root.querySelector('[data-field=btCase]')?.value!==LabDepth.lesson(n).board||!root.querySelector('#btSvg'))bad.push(n);
    }
    return bad;
 });
 assert.deepEqual(chain,[]);
 // More PCB tests
 await close();assert.deepEqual(errors,[]);
 console.log('PASS two-layer board editor, mobile, topology mapping');
 }finally{await ctx.close()}
};
