'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
async function completeBias(scope,touch=false){
 const el=s=>scope.locator(s);
 const hit=s=>touch?el(s).tap():el(s).press('Enter');
 const stage=async(pull,guess,off,on)=>{
  if(pull)await hit('[data-r="'+pull+'"]');
  await hit('[data-g="'+guess+'"]');
  for(const [i,v] of [off,on].entries()){
   await hit('#vcc');await hit('#vcc');
   assert.equal(await el('#p'+(2*i)).textContent(),'3.30 V');
   assert.equal(await el('#p'+(2*i+1)).textContent(),'—');
   assert.ok(await el('#next').isHidden());
   await hit('#input');
   assert.equal(await el('#p'+(2*i+1)).textContent(),v);
   if(!i)await hit('#key');
   assert.ok(await el('body').evaluate(b=>b.ownerDocument.documentElement.scrollWidth<=b.ownerDocument.defaultView.innerWidth));
  }
 };
 const hi='3.30 V',lo='0.00 V';
 await hit('[data-r="down"]');await hit('[data-g="HL"]');
 assert.match(await el('#note').innerText(),/同一侧/);
 await hit('[data-r="up"]');await hit('[data-g="LH"]');
 assert.ok(await el('#vcc').isDisabled());
 await stage('up','HL',hi,lo);await hit('#next');
 await stage('down','LH',lo,hi);await hit('#next');
 assert.ok(await el('[data-r="up"]').isDisabled());
 await hit('[data-g="LH"]');assert.match(await el('#note').innerText(),/悬空/);
 await stage(null,'ZL','悬空',lo);
 assert.equal(await el('html').getAttribute('data-complete'),null);
 await hit('#next');assert.equal(await el('#p3').textContent(),'—');
 await stage('up','HL',hi,lo);
 assert.equal(await el('html').getAttribute('data-complete'),'true');
}
module.exports=completeBias;
if(require.main===module)(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{
  for(const [width,height] of [[1366,768],[390,844],[320,740]]){
   const touch=width<700;
   const ctx=await b.newContext({viewport:{width,height},offline:true,isMobile:touch,hasTouch:touch});
   const p=await ctx.newPage(), errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   ctx.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
   p.setDefaultTimeout(4500);
   await p.goto(pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href);
   if(process.env.PULSE_SCREEN_DIR)await p.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,'bias-'+width+'.png')});
   await completeBias(p,touch);await p.locator('#reset').press('Enter');
   assert.equal(await p.locator('html').getAttribute('data-complete'),null);
   assert.deepEqual(errors,[]);await ctx.close();
   console.log('PASS',width,'pull-up, pull-down, floating, fault and retest');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
