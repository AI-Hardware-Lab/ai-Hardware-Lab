'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function completeLight(frame,touch=false) {
  const loc=q=>frame.locator(q);
  const text=q=>loc(q).innerText();
  const hit=q=>touch?loc(q).tap():loc(q).press('Enter');
  const pick=(key,value)=>hit('[data-'+key+'="'+value+'"]');
  const note=async re=>assert.match(await text('#note'),re);
  const fit=async()=>{
    const issues=await frame.evaluate(()=>{
      const out=[];
      if(document.documentElement.scrollWidth>innerWidth) out.push('horizontal overflow');
      for(const b of document.querySelectorAll('button')){
        if(b.offsetWidth&&(b.offsetHeight<44||b.clientWidth+1<b.scrollWidth)) out.push(b.textContent);
      }
      for(const svg of document.querySelectorAll('svg')){
        const a=svg.getBoundingClientRect();
        if(!a.width) continue;
        const labels=[];
        for(const t of svg.querySelectorAll('text')){
          const b=t.getBoundingClientRect();
          if(b.left<a.left-.5||b.right>a.right+.5||b.top<a.top-.5||b.bottom>a.bottom+.5) out.push('bounds '+t.textContent);
          for(const [s,c] of labels) {
            if(Math.min(c.right,b.right)-Math.max(c.left,b.left)>1&&Math.min(c.bottom,b.bottom)-Math.max(c.top,b.top)>3)
              out.push('overlap '+s+' and '+t.textContent);
          }
          labels.push([t.textContent,b]);
        }
      }
      return out;
    });
    assert.deepEqual(issues,[]);
  };
  const both=async(s,g)=>{
    await hit('#probeS');
    assert.equal(await text('#volts'),s+' V');
    await hit('#probeG');
    assert.equal(await text('#volts'),g+' V');
    await fit();
  };
  await fit();
  assert.ok(await loc('#probeS').isDisabled());
  await hit('#verify');await note(/四处/);
  for(const val of ['fixed','plus','ground']) {
    if(val==='ground') await hit('[data-wire="gate"][data-v="ground"]');
    else await pick('v',val);
  }
  await hit('[data-wire="return"][data-v="ground"]');
  for(const [match,fix] of [[/下臂/,'ldr'],[/正输入/,'minus'],[/低电平/,'out'],[/绕过/,'drain']]){
    await hit('#verify');await note(match);await pick('v',fix);
  }
  await hit('#verify');await note(/通过/);await hit('#next');
  await hit('#probeS');await hit('#probeS');assert.match(await text('#count'),/^0 /);
  for(const [k,s,g] of [[0,'2.20','0.00'],[1,'1.65','3.30'],[2,'2.20','0.00']]){
    await pick('load',k); assert.equal(await text('#volts'),'— V');await both(s,g);
  }
  await pick('answer','direct');await note(/减半/);
  await pick('answer','buffer');await hit('#next');
  assert.ok(await loc('#probeS').isDisabled());
  for(const [k,x] of [[1,'亮'],[0,'灭']]){
    await pick('start',k);assert.equal(await text('#lamp'),'灯'+x);
  }
  for(const [initial,edge,state,arrow] of [[0,1400,'亮','ArrowRight'],[1,1800,'灭','ArrowLeft']]){
    await pick('start',initial);assert.match(await text('#history'),/沿用上电约定/);
    await pick('mv',edge);
    await loc('#mv').press(arrow);
    assert.ok((await text('#history')).includes('回差区，保持灯'+state));
    await pick('mv',1600);
    assert.equal(await text('#lamp'),'灯'+state);
    assert.ok((await text('#history')).includes('回差区，保持灯'+state));
  }
  for(const [v,x] of [[1400,'亮'],[1800,'灭'],[2200,'灭'],[1600,'灭'],[1100,'亮'],[1600,'亮']]){
    await pick('mv',v);
    assert.equal(await text('#lamp'),'灯'+x);
    await fit();
  }
  await loc('#mv').press('ArrowRight');assert.equal(await text('#sample'),'1.601 V');
  await hit('#jitter');await fit();
  assert.match(await text('#chart'),/8 次.*0 次/);
  await pick('why','equal');await note(/当前值/);
  await pick('why','past');await hit('#next');
  for(const k of [0,1]){
    await pick('scene',k);await both(k?'1.10':'2.20',k?'0.00':'3.30');
  }
  await pick('fault','arm');await note(/更高/);
  await pick('fault','gate');await note(/0 V/);
  await pick('fault','input');await hit('#repair');
  assert.equal(await text('#volts'),'— V');
  assert.equal(await loc('html').getAttribute('data-complete'),null);
  for(const k of [0,1]){
    await pick('scene',k);await both(k?'1.10':'2.20',k?'3.30':'0.00');
  }
  assert.equal(await loc('html').getAttribute('data-complete'),'true');
  assert.match(await text('#report'),/作品已完成/);
  assert.deepEqual(await loc('nav span').allTextContents(),['✓','✓','✓','✓']);
}
async function run(){
  const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href;
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    for(const [width,height] of [[1366,768],[390,844],[320,740]]){
      const touch=width<700;
      const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true});
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',req=>{if(req.url()!==url)errors.push(req.url())});
      page.setDefaultTimeout(3500);
      await page.goto(url);
      if(!touch) {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(()=>document.activeElement.id),'reset');
      }
      await completeLight(page,touch);
      await page.locator('#reset').click();
      assert.equal(await page.locator('html').getAttribute('data-complete'),null);
      assert.ok(await page.locator('#next').isHidden());
      assert.ok(await page.locator('[data-stage="3"]').isDisabled());
      assert.deepEqual(errors,[]);
      console.log('PASS',width,touch?'touch':'keyboard','wiring, load, memory, jitter, fault, retest, reset');
      await context.close();
    }
  } finally {await browser.close()}
}
module.exports={completeLight};
if(require.main===module) run().catch(e=>{console.error(e);process.exitCode=1});
