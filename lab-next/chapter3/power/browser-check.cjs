'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href;

async function exercise(browser,width,height,touch){
  const ctx=await browser.newContext({viewport:{width,height},offline:true,isMobile:touch,hasTouch:touch});
  const errors=[];
  try{
    const page=await ctx.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(req.url()!==url)errors.push(req.url())});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto(url);
    const el=q=>page.locator(q);
    const text=q=>el(q).innerText();
    const hit=async (q,key='Enter',direction='Tab')=>{
      if(touch)return el(q).tap();
      // 用真实 Tab 顺序找到按钮，避免强行 focus 掩盖键盘不可达。
      for(let i=0;i<40;i++){
        if(await el(q).evaluate(b=>document.activeElement===b)){
          await page.keyboard.press(key);return;
        }
        await page.keyboard.press(direction);
      }
      assert.fail('键盘不可达 '+q);
    };
    const choice=(key,v)=>'[data-'+key+'="'+v+'"]';
    const pick=(key,v,activation,direction)=>hit(choice(key,v),activation,direction);
    const note=async re=>assert.match(await text('#note'),re);
    const inView=async q=>{
      const {top,bottom,min,max}=await el(q).evaluate(e=>{
        const {top,bottom}=e.getBoundingClientRect();
        const min=visualViewport.offsetTop;
        return {top,bottom,min,max:min+visualViewport.height};
      });
      assert.ok(top>=min-1&&bottom<=max+1,`${q}: ${top}–${bottom} outside ${min}–${max}`);
    };
    const focusOn=async q=>assert.ok(await el(q).evaluate(e=>document.activeElement===e),'焦点未留在 '+q);
    const feedback=async (key,v,ready=false)=>{
      const q=choice(key,v);
      if(!touch)await focusOn(q);
      await inView(q);
      await inView('#note');
      if(ready)await inView('#next');
    };
    const progress=async n=>{
      assert.equal(await text('#progress'),'已完成 '+n+' / 4');
      assert.equal(await el('html').getAttribute('data-complete'),n===4?'true':null);
    };
    async function layout(){
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>
        b.getClientRects().length&&(b.getBoundingClientRect().height<43||b.scrollWidth>b.clientWidth+1)
      ).map(b=>b.textContent)),[]);
      assert.equal(await el('#circuit .pin').count(),3);
      assert.equal(await el('#circuit svg').evaluate(svg=>{
        const b=svg.getBBox(),v=svg.viewBox.baseVal;
        return b.x>=0&&b.y>=0&&b.x+b.width<=v.width&&b.y+b.height<=v.height;
      }),true);
    }
    const next=()=>hit('#next');
    const blocked=async()=>assert.ok(await el('#next').isHidden());
    await layout();await progress(0);
    assert.equal(await el('#steps button:disabled').count(),3);
    await pick('out',21,'Space');await note(/自耗/);await blocked();await feedback('out',21);
    await pick('out',20);await pick('pair','omit');await note(/少了/);await feedback('pair','omit');
    await pick('pair','both');await pick('supply',100);await blocked();
    await pick('supply',150);await note(/101 mA，平均 61 mA.*121.2 mA/);await progress(1);await feedback('supply',150,true);
    await next();await focusOn('#heading');await inView('#heading');await layout();
    assert.match(await text('table'),/39 mW\s+9 mW/);
    assert.match(await text('table'),/101 mA\s+95 mA/);
    await pick('quiet','Buck');await note(/26 mV/);await feedback('quiet','Buck');
    await pick('quiet','LDO','Space','Shift+Tab');await pick('efficient','LDO');await note(/效率/);await blocked();
    await feedback('efficient','LDO');
    await pick('efficient','Buck');await progress(2);await feedback('efficient','Buck',true);await next();await layout();
    await pick('cap0','bank');await note(/预算/);
    await pick('cap0','small');await note(/上限/);
    await pick('cap0','bulk');await note(/0.116 V/);
    await pick('cap1','loss');await note(/ESR/);
    await pick('cap1','bias');await note(/3 μF/);
    await pick('cap1','stable');await pick('cap2','far');await note(/回路电感/);
    await pick('cap2','large');await blocked();
    await pick('cap2','near');await progress(3);await next();await layout();
    const read=async (k,value)=>{
      await pick('probe',k);
      assert.equal(await text('#reading'),value.toFixed(2)+' V');
    };
    const measureGood=async()=>{
      await read('IN',5);await read('EN',5);await blocked();await read('OUT',3.3);
    };
    await measureGood();await next();
    await read('OUT',0);await read('IN',5);
    assert.ok(await el('#repair').isHidden());
    await read('EN',0);await layout();
    await pick('repair','fuse');await note(/TP_IN/);
    await pick('repair','led');await note(/开路/);await progress(3);
    await pick('repair','bridge');await progress(3);
    assert.match(await text('#reading'),/— V/);
    await measureGood();await note(/3.2 已完成/);await progress(4);
    assert.deepEqual(await el('#book tbody tr').allTextContents(),
      ['正常板5.005.003.30','故障板5.000.000.00','修复后5.005.003.30']);
    await hit('#steps button:nth-child(3)');await pick('cap1','loss');await progress(2);
    await pick('cap1','stable');await next();await progress(3);
    assert.doesNotMatch(await text('#book'),/5\.00/);
    await hit('#steps button:nth-child(2)');await pick('quiet','Buck');await progress(1);
    await pick('quiet','LDO');await next();await progress(2);
    assert.equal(await el('#controls [aria-pressed="true"]').count(),0);
    await hit('#steps button:first-child');await pick('pair','lamp');await progress(0);
    await pick('pair','both');await progress(1);
    await pick('lamp',120);await progress(0);await feedback('lamp',120);
    await pick('duty',100);await feedback('duty',100);await layout();
    await pick('out',20);await pick('pair','both');await pick('supply',150);await blocked();
    await pick('supply',200);await note(/141 mA，平均 141 mA.*169.2 mA/);
    await next();await pick('quiet','LDO');await pick('efficient','Buck');await next();
    await pick('cap0','bulk');await note(/0.174 V/);
    await hit('#steps button:first-child');
    await pick('duty',25);await progress(0);await blocked();
    await hit('#reset');await progress(0);
    assert.equal(await el('[data-lamp="80"]').getAttribute('aria-pressed'),'true');
    assert.equal(await el('[data-duty="50"]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,touch?'touch':'keyboard','offline, layout, budget, regulator, capacitors, fault, retest, invalidation, reset');
  }finally{await ctx.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    for(const [width,height] of [[1366,768],[390,844],[320,740]]){
      await exercise(browser,width,height,false);
      if(width<760)await exercise(browser,width,height,true);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
