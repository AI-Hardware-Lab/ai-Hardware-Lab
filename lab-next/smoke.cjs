'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'), {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 for(const width of [1440,1366,390,320]){
  const context=await browser.newContext({viewport:{width,height:width>900?850:844},offline:true});
  const p=await context.newPage(),errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url())});
  const q=id=>p.locator('#'+id), click=id=>q(id).click({timeout:3000}),txt=id=>q(id).textContent(),match=async(id,r)=>assert.match(await txt(id),r);
  const fit=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const photo=async label=>{if(process.env.PULSE_SCREEN_DIR&&width>320)await p.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,label+width+'.png'),fullPage:true})};
  await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href+'#loop');
  await fit();await photo('resistor');await match('title',/电阻/);await match('lead',/限制电流/);
  assert.equal(await q('circuit').isVisible(),false);
  assert.equal(await q('practice').isVisible(),false);
  for(const [ohms,result] of [[330,'3.94'],[220,'5.91'],[1000,'1.30']]){
   await p.locator('[data-ohms="'+ohms+'"]').press('Enter');
   assert.equal(await txt('current'),result+' mA');
   assert.equal(await txt('resistance'),ohms+' Ω');
   await fit();
  }
  await q('beginLoop').press('Enter');await fit();await photo('loop');await match('meter',/3.94/);
  await click('cut');await click('wrong');await match('lamp',/灯灭/);await match('meter',/0.00 mA/);
  await click('rotate');await click('correct');await match('lamp',/灯亮/);await match('meter',/0.00 V/);
  await click('swap');await match('meter',/0.00 V/);await click('drop');await match('meter',/−1.30 V/);await click('swap');await match('meter',/1.30 V/);
  assert.equal(await q('next').isVisible(),true);await fit();await photo('probes');
  await click('next');await p.locator('.intro').waitFor({timeout:3000});
  assert.match(await p.innerText('.intro'),/储存电能/);
  await p.locator('footer a[href$="#night"]').click();await q('scope').waitFor({state:'visible',timeout:3000});
  await match('meter',/OFF/);await match('ldr',/10[.]625/);await click('onBoot');await match('meter',/ON/);await click('offBoot');await match('meter',/OFF/);
  for(const [n,result] of [[1404,'OFF'],[1396,'ON'],[1404,'ON'],[1799,'ON'],[1800,'OFF']]){
   await q('light').evaluate((s,n)=>{s.value=n;s.dispatchEvent(new Event('input'))},n);await match('meter',new RegExp(result))
  }
  await click('bright');await match('ldr',/5.00/);await click('middle');await match('lamp',/灯灭/);await click('dark');await match('ldr',/20.00/);await click('middle');await match('lamp',/灯亮/);
  await match('tracks',/仍灭/);await match('tracks',/仍亮/);await fit();await p.evaluate(()=>window.scrollTo(0,0));await photo('night');
  const value=async n=>q('light').evaluate((s,n)=>{s.value=n;s.dispatchEvent(new Event('input'))},n);
  for(const [n,result] of [[179,'ON'],[180,'OFF'],[141,'OFF'],[140,'ON'],[160,'ON'],[220,'OFF']]){await value(n*10);await match('meter',new RegExp(result))}
  await click('reset');await match('tracks',/待记录/);await match('meter',/OFF/);
  await q('light').press('Home');await match('meter',/ON/);await q('light').press('End');await match('meter',/OFF/);
  await click('other');await click('beginLoop');
  await click('cut');await click('reset');await match('current',/3.94/);await click('beginLoop');await match('lamp',/灯亮/);
  // 从任一小节回目录，再用键盘进入另一节。验证本地文件路径和可见的实验台。
  const catalog=pathToFileURL(path.join(__dirname,'directory','index.html')).href;
  for(const id of ['night','loop']){
   await fit();
   await q('catalogLink').press('Enter');
   await p.waitForURL(catalog,{timeout:3000});
   await fit();
   await p.locator('a[href="../index.html#'+id+'"]').first().press('Enter');
   await q(id==='loop'?'intro':'nightTools').waitFor({state:'visible',timeout:3000});
   assert.equal(new URL(p.url()).hash,'#'+id);
   assert.match(await p.title(),id==='loop'?/1\.1 认识电阻/:/2\.6 自动夜灯/);
   await fit();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.equal(await p.evaluate(()=>localStorage.length),0);
  console.log('PASS',width,'offline, current, wire, probes, memory, edges, keyboard, reset, viewport');await context.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
