'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href;

async function exercise(browser,width,height){
 const touch=width<600;
 const c=await browser.newContext({viewport:{width,height},offline:true,isMobile:touch,hasTouch:touch});
 try{
  const page=await c.newPage(),errors=[];
  page.on('request',req=>{if(req.url()!==url)errors.push(req.url())});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
  page.setDefaultTimeout(3500);
  await page.goto(url);
  const el=q=>page.locator(q);
  const click=q=>touch?el(q).tap():el(q).press('Enter');
  const guess=i=>click('[data-guess="'+i+'"]');
  const pin=i=>click('[data-pin="'+i+'"]');
  const testNote=async re=>assert.match(await el('#notice').innerText(),re);
  const complete=()=>el('html').getAttribute('data-complete');
  async function fit(){
   const faults=await page.evaluate(()=>{
    const doc=document.documentElement;
    const issues=doc.scrollWidth>innerWidth?['width '+doc.scrollWidth]:[];
    for(const b of document.querySelectorAll('button')){
     if(!b.offsetWidth)continue;
     if(b.offsetWidth<44||b.offsetHeight<44||b.scrollWidth>b.clientWidth+1)issues.push(b.outerHTML);
    }
    const svg=document.querySelector('svg'),bounds=svg.getBoundingClientRect(),labels=[];
    for(const t of svg.querySelectorAll('text')){
     const b=t.getBoundingClientRect();
     if(b.left<bounds.left||b.top<bounds.top||b.right>bounds.right||b.bottom>bounds.bottom)issues.push('edge '+t.textContent);
     for(const [other,d] of labels){
      if(Math.min(d.right,b.right)-Math.max(d.left,b.left)>1&&Math.min(d.bottom,b.bottom)-Math.max(d.top,b.top)>1)issues.push('overlap '+other+' '+t.textContent);
     }
     labels.push([t.textContent,b]);
    }
    return issues;
   });
   assert.deepEqual(faults,[]);
  }
  async function read(red,black,expected){
   await pin(red);await pin(black);
   assert.equal(await el('#volts').innerText(),expected+' mV');
  }
  await fit();
  assert.equal(await complete(),null);
  await guess(2);await testNote(/扣掉/);
  await guess(1);await fit();
  if(!touch){
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.pin),'p');
   await page.keyboard.press('Tab');await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.pin),'c');
   await page.keyboard.press('Space');await page.keyboard.press('Tab');await page.keyboard.press('Enter');
   assert.equal(await el('#volts').innerText(),'800.00 mV');
  }else await read('c','z','800.00');
  await read('z','x','-200.00');await testNote(/反了/);
  await read('p','p','0.00');await testNote(/同点/);
  await click('#off');assert.equal(await el('[data-pin="x"]').isDisabled(),true);
  await click('#on');await read('x','z','200.00');
  assert.match(await el('#records').innerText(),/3.33 mA/);
  await click('#next');await guess(0);await testNote(/栅极电流/);
  await guess(2);await fit();
  await read('c','z','3300.00');await read('x','z','1.97');
  assert.match(await el('#records').innerText(),/3.93 mA/);
  await click('#next');await fit();await guess(2);await testNote(/电压会反向/);
  await guess(0);await fit();
  for(const [a,k,reason] of [['p','x',/极性接反/],['x','x',/同一点/],['x','z',/线圈两端/]]){
   await pin(a);await pin(k);await testNote(reason);assert.equal(await el('#on').isVisible(),false);
  }
  await pin('x');await pin('p');await fit();
  await click('#off');await click('#end');await testNote(/缺读数/);
  assert.equal(await complete(),null);
  await click('#on');await read('x','z','49.25');
  await click('#off');await fit();await read('x','p','700.00');
  await read('x','z','4000.00');await testNote(/4.00 V/);
  assert.equal(await complete(),null);
  await click('#end');await fit();assert.equal(await complete(),'true');
  await read('x','z','3300.00');
  await click('#unwire');assert.equal(await complete(),null);
  await pin('x');await pin('p');await read('x','z','49.25');
  await click('#off');await read('x','z','4000.00');await click('#end');
  assert.equal(await complete(),'true');
  await click('#reset');assert.equal(await complete(),null);await fit();
  assert.equal(await el('#count').innerText(),'已完成 0 / 3 组实验');
  assert.deepEqual(errors,[]);
  console.log('PASS 2.5',width,height,touch?'touch':'keyboard');
 }finally{await c.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const [w,h] of [[1366,820],[390,844],[320,650]])await exercise(browser,w,h)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
