'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=pathToFileURL(process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,'index.html')).href;
async function exercise(browser,width){
  const c=await browser.newContext({offline:true,viewport:{width,height:width===1366?820:844},reducedMotion:'reduce'});
  try{
    const p=await c.newPage(),errors=[];
    p.setDefaultTimeout(5000);
    c.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);
    const hit=async s=>{
      const el=p.locator(s);
      if(width===1366)await el.press('Enter');else await el.click();
    };
    const pins=async(...ns)=>{for(const n of ns)await hit('#pins button:nth-child('+(n+1)+')')};
    const text=s=>p.locator(s).textContent();
    const fit=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    const shot=async key=>{
      if(!process.env.PULSE_SCREEN_DIR)return;
      await p.evaluate(()=>window.scrollTo(0,0));
      await p.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,'reading-'+key+'-'+width+'.png')});
    };
    await hit('[data-step="2"]');
    assert.match(await text('#status'),/检查接线/);
    for(let m=0;m<3;m++){
      await hit('[data-mode="'+m+'"]');
      await pins(5);
      assert.match(await text('#board'),/LED_A/);
      assert.equal(await p.locator('#pins button.chosen').count(),2);
      await fit();
    }
    await shot('nets');
    await hit('[data-q="0"]');await hit('#next');
    assert.match(await text('#status'),/交叉/);
    await hit('[data-q="1"]');await hit('#next');
    await pins(0,7);await hit('#next');
    assert.match(await text('#status'),/正负端/);
    await hit('#undo');await pins(0,1,2,3,4,6,5,7);await hit('#next');
    assert.match(await text('#status'),/接反/);
    await hit('#clear');
    await pins(5,4,7,6,1,0,3,2);
    await hit('#next');assert.match(await text('#status'),/四个网络全部符合原图/);assert.equal(await text('#live'),'已接通');await fit();
    await hit('#next');await hit('[data-i="1"]');
    assert.equal(await text('#reading'),'1.30 V');
    await hit('#take');await hit('#take');assert.equal(await p.locator('#obs p').count(),1);
    await pins(5,6);assert.equal(await text('#reading'),'2.00 V');
    await hit('#take');await hit('#swap');assert.equal(await text('#reading'),'-2.00 V');
    await hit('#take');assert.match(await text('#status'),/测量完成/);
    await fit();await shot('measure');
    await pins(1,2);assert.equal(await text('#reading'),'0.00 V');
    for(const [ohms,current] of [['220','5.91 mA'],['1000','1.30 mA']]){
      await p.selectOption('#res',ohms);
      assert.equal(await p.locator('#instrument').isVisible(),false);
      await hit('[data-i="1"]');assert.ok((await text('#current')).includes(current));
      assert.equal(await p.locator('#obs p').count(),0);
    }
    await hit('[data-step="1"]');await hit('#undo');await hit('[data-step="2"]');
    assert.equal(await p.locator('#measure').isVisible(),false);
    assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
    assert.deepEqual(errors,[]);console.log('PASS',width,'nodes, polarity, shorts, wiring, probes, 3 resistances, undo, offline');
  }finally{await c.close()}
}
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{for(const w of [1366,390,320])await exercise(b,w)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
