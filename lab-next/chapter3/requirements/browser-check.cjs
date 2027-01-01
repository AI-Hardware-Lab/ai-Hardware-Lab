'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const standalone=process.argv[2];
const file=standalone?path.resolve(standalone):path.resolve(__dirname,'../../directory/index.html');
async function run(browser,width,height,touch){
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true,acceptDownloads:true});
 const p=await context.newPage(),errors=[];
 p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 const get=s=>p.locator(s),hit=s=>touch?get(s).tap():get(s).press('Enter');
 const pick=(k,v)=>hit('[data-'+k+'="'+v+'"]');
 const choose=(id,v)=>get('#'+id).selectOption(v);
 const type=(id,v)=>get('#'+id).fill(v);
 const note=async re=>assert.match(await get('#message').innerText(),re);
 const complete=async expected=>assert.equal(await get('html').getAttribute('data-complete'),expected?'true':null);
 const fit=async stage=>{
   const issues=await p.evaluate(()=>{
     const list=[];
     if(document.documentElement.scrollWidth>innerWidth+1)list.push('body');
     for(const e of document.querySelectorAll('button,select,input')){
       if(!e.offsetWidth)continue;
       if(e.offsetHeight<44||e.scrollWidth>e.clientWidth+1)list.push(e.id||e.textContent);
     }
     for(const e of document.querySelectorAll('#drawing text')){
       const b=e.getBoundingClientRect(),r=document.querySelector('#drawing').getBoundingClientRect();
       if(b.left<r.left-1||b.right>r.right+1||b.top<r.top-1||b.bottom>r.bottom+1)list.push(e.textContent);
     }
     return list;
   });
   assert.deepEqual(issues,[],width+' '+stage+' bounds '+issues);
   if(process.env.PULSE_SCREEN_DIR)await p.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,stage+'-'+width+'.png'),fullPage:true});
 };
 try{
  await p.goto(pathToFileURL(file).href);
  if(!standalone)await hit('[data-lesson="3.1"] a');
  await get('#work').waitFor();
  assert.ok(await get('[data-step="2"]').isDisabled());await complete(false);
  await fit('intro');
  for(const [t,expected] of [[-1,'天暗'],[0,'5 s'],[4,'1 s'],[5,'熄灯']]){
    await pick('time',t);assert.ok((await get('#state').innerText()).includes(expected));
  }
  assert.equal(await get('#trace').getAttribute('d'),'M0 35H120');
  await pick('time',-1);await pick('duty',100);assert.equal(await get('#trace').getAttribute('d'),'M0 7H120');
  await pick('duty',50);await hit('#submit');await note(/固件/);
  await pick('plan','mcu');await choose('position','near');await hit('#submit');await note(/直射/);
  await choose('position','room');await hit('#submit');await fit('wiring');
  if(width<=900){await hit('#toBoard');await hit('#toTask')}
  for(const k of ['power','signal','all']){
    await hit('button[data-layer="'+k+'"]');
    assert.equal(await get('#drawing').getAttribute('data-layer'),k);
  }
  for(const [k,wrong,correct] of [['a','io','j1'],['b','sensor','both'],['c','back','adc'],['d','read','pwm']]){
    await choose(k,wrong);await hit('#submit');
    assert.equal(await get('#'+k).getAttribute('aria-invalid'),'true');
    assert.ok(await get('[data-step="2"]').isDisabled());
    await choose(k,correct);
  }
  await hit('#submit');await fit('current');
  assert.equal(await get('.unknown').count(),0);
  await type('peak','61');await hit('#submit');await note(/瞬间/);
  await type('peak','101');await type('avg','101');await hit('#submit');await note(/占空比/);
  await type('avg','61');await choose('rating','120 mA');await hit('#submit');await note(/向上/);
  await choose('rating','150 mA');await hit('#submit');await complete(true);await fit('passed');
  const pending=p.waitForEvent('download');await hit('#save');const download=await pending;
  const text=fs.readFileSync(await download.path(),'utf8');
  assert.match(text,/101 mA.*61 mA.*121\.2 mA.*150 mA/);
  await type('avg','60');await complete(false);assert.ok(await get('#report').isHidden());
  await choose('load','120');assert.equal(await get('#avg').inputValue(),'');
  await type('peak','141');await type('avg','81');await choose('rating','200 mA');await hit('#submit');await complete(true);
  await pick('step',0);await pick('duty',25);await complete(false);await pick('step',2);
  assert.equal(await get('#peak').inputValue(),'');
  await type('peak','141');await type('avg','51');await choose('rating','200 mA');await hit('#submit');await complete(true);
  await pick('step',1);await choose('a','io');await complete(false);
  assert.ok(await get('[data-step="2"]').isDisabled());
  await hit('#restart');await complete(false);
  assert.ok(await get('[data-step="1"]').isDisabled());
  assert.equal(await get('.unknown').count(),4);
  if(!standalone){await hit('#back');await p.waitForURL('**/directory/index.html#ch3')}
  assert.deepEqual(errors,[]);
  console.log('PASS',width,touch?'touch':'keyboard','offline, timing, paths, PWM, peak/average, reset, export');
 }finally{await context.close()}
}
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{for(const v of [[1366,768,false],[390,844,true],[320,740,true],[320,740,false]])await run(b,...v)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
