'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href;
async function exercise(browser,width,height,mobile=false){
 const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,offline:true});
 try{
   const page=await context.newPage(),errors=[];
   page.setDefaultTimeout(3000);
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   page.on('request',r=>{if(r.url()!==url)errors.push(r.url())});
   await page.goto(url);
   const el=q=>page.locator(q);
   const hit=q=>mobile?el(q).tap():el(q).press('Enter');
   const pick=(k,v)=>hit('[data-'+k+'="'+v+'"]');
   const contents=q=>el(q).innerText();
   const result=async re=>assert.match(await contents('#note'),re);
   const fit=async()=>{
     const broken=await page.evaluate(()=>{
       const errors=[];
       if(document.documentElement.scrollWidth>innerWidth)errors.push('viewport');
       for(const e of document.querySelectorAll('button,select'))if(e.offsetWidth&&(e.offsetHeight<44||e.clientWidth+1<e.scrollWidth))errors.push(e.id||e.textContent);
       for(const e of document.querySelectorAll('svg text')){
         const r=e.getBoundingClientRect(),area=e.closest('svg').getBoundingClientRect();
         if(r.left<area.left-1||r.right>area.right+1||r.top<area.top-1||r.bottom>area.bottom+1)errors.push(e.textContent);
       }
       return errors;
     });
     assert.deepEqual(broken,[],'overflow at '+width+' '+broken);
   };
   const inView=async selector=>{
     const box=await el(selector).boundingBox();
     assert.ok(box && box.y>=-1 && box.y+box.height<=height+1,
       width+' '+selector+' outside viewport '+JSON.stringify(box));
   };
   const keyboardPair=async()=>{
     assert.ok(await el('#probeA:focus').count());
     await page.keyboard.press('Enter');
     await page.keyboard.press('Tab');
     assert.ok(await el('#probeB:focus').count());
     await page.keyboard.press('Space');
     assert.ok(await el('#probeB:focus').count());
     await inView('#probeB');
   };
   const pair=async(guess,b,a='3.300')=>{
     assert.ok(await el('#probeA').isDisabled());
     await pick('guess',guess);
     if(!mobile&&width<=500){
       await keyboardPair();
     }else{
       await hit('#probeB');await hit('#probeB');
       assert.ok(await el('#cursor').isDisabled());
       await hit('#probeA');
       if(mobile)await inView('#note');
       else await inView('#probeA');
     }
     assert.equal(await contents('#va'),a+' V');
     assert.equal(await contents('#vb'),b+' V');
     await fit();
   };
   await fit();
   if(!mobile&&width<=500){
     await pick('guess','high');await keyboardPair();
     assert.equal(await contents('#vb'),'0.314 V');
     await result(/和预测不同/);
     await hit('#reset');
   }
   await hit('#toggle');
   await el('#c').selectOption('10');
   await pair('low','2.086');await result(/增大/);
   await el('#c').selectOption('1000');
   await pick('source','held');await pair('low','0.598');await result(/减小/);
   await el('#r').selectOption('47');
   await pick('stage','1');await pair('high','2.086');
   await hit('#reset');
   assert.equal(await el('#c').inputValue(),'100');
   assert.equal(await el('#r').inputValue(),'10');
   await pair('low','0.314');
   await hit('#play');
   await page.waitForFunction(()=>document.querySelector('#moment').innerText!=='0.1 ms');
   await hit('#play');
   await el('#cursor').press('End');
   assert.equal(await contents('#va'),'0.000 V');
   assert.equal(await contents('#vb'),'0.211 V');
   await hit('#snap');assert.equal(await contents('#vb'),'0.314 V');
   await hit('#next');await pair('high','2.853');await result(/两项都通过/);
   await hit('#next');await pair('high','2.086');
   await pick('source','fall');await pair('low','1.214','0.000');
   await pick('mode','high');await pair('neg','-1.214','0.000');
   await el('#cursor').press('Home');
   assert.equal(await contents('#vb'),'-3.300 V');
   await hit('#snap');
   await pick('source','rise');await pair('low','1.214');
   await result(/四组测量完成/);
   await hit('#next');
   assert.ok(await el('#fault').isHidden());
   await pair('high','1.214');
   await pick('cause','off');await result(/已升高/);
   await pick('cause','short');await result(/不符/);
   await pick('cause','swap');
   await hit('#repair');await result(/各放/);
   await el('#first').selectOption('C');await el('#second').selectOption('R');await hit('#repair');
   await result(/仍然是高通/);await fit();
   await el('#first').selectOption('R');await el('#second').selectOption('C');await hit('#repair');
   assert.equal(await el('html').getAttribute('data-complete'),null);
   await pair('high','2.086');await result(/复测通过/);
   assert.equal(await el('html').getAttribute('data-complete'),'true');
   await pick('stage','0');await el('#c').selectOption('10');
   assert.equal(await el('html').getAttribute('data-complete'),null);
   assert.doesNotMatch(await contents('[data-stage="0"]'),/✓/);
   assert.doesNotMatch(await contents('[data-stage="1"]'),/✓/);
   assert.match(await contents('[data-stage="2"]'),/✓/);
   await pair('high','2.086');await result(/增大/);
   assert.equal(await contents('#next'),'测另一种输入');
   await hit('#next');await pair('high','3.300');
   assert.ok(await el('#next').isHidden());
   await el('#c').selectOption('100');
   await pick('source','pulse');await pair('low','0.314');
   await hit('#next');await pair('high','2.853');
   await hit('#next');await pair('high','2.086');
   await hit('#next');await pair('low','1.214','0.000');
   await hit('#next');await pair('low','1.214');
   await hit('#next');await pair('neg','-1.214','0.000');
   assert.equal(await el('html').getAttribute('data-complete'),'true');
   await el('#r').selectOption('47');
   assert.equal(await el('html').getAttribute('data-complete'),null);
   await hit('#reset');
   assert.equal(await el('html').getAttribute('data-complete'),null);
   assert.ok(await el('#probeB').isDisabled());
   assert.deepEqual(errors,[]);
   console.log('PASS',width,mobile?'touch':'keyboard','offline, no overflows, RC readings, rewire, retest, completion, reset');
 }finally{await context.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const size of [[390,844],[320,740],[1366,768],[390,844,true],[320,740,true]])await exercise(browser,...size)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
