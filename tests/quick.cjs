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
   await image('home');
   for(const suite of ['mentor-ui','archive-ui','board-ui','v5-ui','path-ui','extended-ui','assess-ui','motion-ui','coach-ui','storage-ui','progress-ui','learning-ui','clinic-ui','track-ui'])await require('./'+suite+'.cjs')({c,page,q,click,go,launch,child,switchLab,assert,image,fs,errors,url});
   finish();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
