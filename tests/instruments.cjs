'use strict';
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
let chromium;
try{chromium=require('playwright').chromium}catch{chromium=require(path.resolve(process.execPath,'../../node_modules/playwright')).chromium}
const file=require('./target.cjs');
const url=pathToFileURL(file).href;
const shotDir=process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir();
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
   const c=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true});
   const page=await c.newPage(),errors=[];
   page.on("pageerror",err=>{errors.push('Page '+err.message);console.error(err.stack?.slice(0,420))});
   page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,200))});
   await page.route(/^https?:/,r=>r.abort());
   page.setDefaultTimeout(6000);
   const q=s=>page.locator(s),click=s=>q(s).click(),child=()=>page.frames().find(f=>f.url()==='about:srcdoc');
   const api=()=>child().evaluate(()=>PulseWorkbench.inspect());
   const image=async n=>{await page.waitForTimeout(130);await page.screenshot({path:path.join(shotDir,'pl-'+n+'.png')})};
   const launch=async mode=>{await click('[data-enter="'+mode+'"]');await page.waitForFunction(()=>!!document.querySelector('iframe')?.contentWindow?.PulseWorkbench);await q('#loadingBoard').waitFor({state:'hidden'})};
   const go=async n=>{await page.evaluate(num=>go(num-1),n);await page.waitForFunction(num=>id===num-1&&active===course[id],n)};
   const switchLab=async n=>{await q('#deskJump').selectOption(String(n));await page.waitForFunction(n=>Number(document.getElementById('deskJump').value)===n&&document.querySelector('iframe')?.contentWindow?.PulseWorkbench&&document.getElementById('loadingBoard').hidden,n)};
   const finish=()=>{assert.deepEqual(errors,[]);console.log('All checks OK')};
   await page.goto(url);
   await page.waitForFunction(()=>!!window.PulseHub);
   const tab=n=>click('[data-tooltab="'+n+'"]');
   const tool=async num=>{await click('#toolsBtn');if(num)await tab(num)};
   const closeTool=()=>click('#instClose');
   const orig=()=>child().evaluate(()=>PulseWorkbench.current());
   const pin=k=>child().locator('[data-pin="'+k+'"]').click();
   const alert=()=>q('#instAlert').innerText();
   const verify=async()=>{if(await q('#instAlert.issue').isVisible())throw Error(await alert())};
   await launch('reference');const base=await orig();await tool();
   await image('meterPlus');await verify();
   await q('#iRed').selectOption('R2:0');await q('#iBlack').selectOption('GND');assert.match(await q('#iReading').innerText(),/1\.666?7/);
   await click('#iSwap');assert.match(await q('#iReading').innerText(),/-1\.666?7/);
   await click('#iLive');await pin('R2:0');await pin('R2:1');
   assert.match(await q('#tipReading').innerText(),/1\.666?7/);
   await click('#swapPins');await click('#freezeMeter');await click('#toggleNets');
   await image('livePins');assert.match(await q('#tipReading').innerText(),/-1\.666?7/);
   await click('#tipNote');assert.deepEqual(await orig(),base);await click('#exitMeter');
   await tool('scope');await verify();await image('trace4');
   assert.equal(await q('#scopeValues tbody tr').count(),4);
   await q('#cursorA').fill('27');await click('#noteTraces');
   const downloaded=page.waitForEvent('download');await click('#csvTraces');const csvFile=await downloaded;assert.ok(fs.readFileSync(await csvFile.path(),'utf8').split('\n').length>1900);
   await tab('scan');await q('#scanParam').selectOption('R1.value');await q('#scanRead').selectOption('R2.v');await click('#goSweep');await q('[data-evalrow="0"]').waitFor();await verify();await image('scan');
   assert.match(await q('#scanResults').innerText(),/2\.5 V/);await click('[data-evalrow="0"]');
   assert.equal((await orig()).parts.find(x=>x.id==='R1').value,5000);
   await click('#cancelFault');assert.deepEqual(await orig(),base);
   await tool('spread');await q('#scanParam').selectOption('R1.value');await q('[data-plus="R3.value"]').check();await q('[data-plus="R2.value"]').check();await click('#goSweep');await q('[data-evalrow="7"]').waitFor();await image('spread');
   await tab('fault');await q('#faultPart').selectOption('R3');await q('#faultKind').selectOption('joint');await q('#faultRead').selectOption('R2.v');await click('#faultCompare');await verify();await image('inject');await click('#boardFault');
   assert.ok((await orig()).parts.some(p=>p.id==='RF1'));await click('#cancelFault');assert.deepEqual(await orig(),base);
   await tool('limits');await q('#ratingPart').selectOption('R1');await q('#rating2').fill('0.001');await click('#checkLimits');await verify();await image('stress');assert.match(await q('#ratingList').innerText(),/损坏风险/);
   await closeTool();await switchLab(55);await tool('package');await q('#packPart').selectOption('U1');await verify();await image('pinmap');
   assert.match(await q('#leadTable').innerText(),/GND/);await click('#pinCheck');
   const needle=(await q('#pinPrompt').innerText()).split('点出 ')[1].replace('。','');
   const answer=['OUT','GND','VCC','TRIG','THR','DIS','RST','CV'].indexOf(needle);
   await q('figure:last-child [data-pad="'+answer+'"]').first().click();assert.match(await q('#pinPrompt').innerText(),/正确/);
   await tab('scope');await verify();await image('timerscope');
   await closeTool();await click('[data-work="free"]');
   for(let i=47;i<50;i++){
     if(i>47)await click('#benchGrade');await click('[data-sample="'+i+'"]');
     await tool('logic');await verify();assert.match(await q('#decoder').innerText(),/0xA5/);
     if(i===48)await image('logic2');await closeTool();
   }
   await click('#backHome');await go(1);await page.setViewportSize({width:360,height:780});await launch('reference');
   await tool('scope');await image('narrowtools');
   for(const k of ['logic','meter','spread','scan','package','limits','fault']){
     await tab(k);const r=await q('#instPanel').evaluate(el=>el.scrollWidth-el.clientWidth);assert.ok(r<3,k+' spill '+r);
   }
   await closeTool();await click('#backHome');assert.match(await q('#notes').inputValue(),/表笔/);
   console.log('表笔、节点、4 路示波器、三种逻辑解码、参数与容差、注入还原、过载与封装、笔记和移动端均通过');
   finish();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
