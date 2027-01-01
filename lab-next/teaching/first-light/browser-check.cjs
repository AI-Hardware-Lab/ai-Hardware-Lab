'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href;

async function check(browser,width,height,touch){
  const ctx=await browser.newContext({offline:true,viewport:{width,height},hasTouch:touch,isMobile:touch});
  const errors=[];
  try{
    const page=await ctx.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url()!==url)errors.push(r.url())});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.setDefaultTimeout(6000);
    const el=q=>page.locator(q);
    const content=q=>el(q).innerText();
    async function hit(q,item=0){
      const b=el(q).nth(item);
      assert.ok(await b.isEnabled()&&await b.isVisible(),q+' '+item);
      if(touch)return b.tap();
      for(let k=0;k<50;k++){
        if(await b.evaluate(n=>document.activeElement===n)){
          await page.keyboard.press('Enter');return;
        }
        await page.keyboard.press('Tab');
      }
      assert.fail('Tab 找不到 '+q+' '+item);
    }
    async function layout(){
      const issues=await page.evaluate(()=>{
        const bad=[];
        if(document.documentElement.scrollWidth>innerWidth)bad.push('horizontal');
        for(const b of document.querySelectorAll('button,select')){
          if(b.getClientRects().length&&(b.getBoundingClientRect().height<43||b.scrollWidth>b.clientWidth+2))bad.push(b.innerText);
        }
        const svg=document.querySelector('figure:not([hidden]) svg');
        if(svg){
          const v=svg.viewBox.baseVal,b=svg.getBBox();
          if(b.x<0||b.y<0||b.x+b.width>v.width||b.y+b.height>v.height)bad.push('figure');
        }
        return bad;
      });
      assert.deepEqual(issues,[]);
    }
    const count=async n=>assert.equal(await content('#tally'),n+' / 10');
    const scene=i=>hit('#cases button',i);
    const answer=i=>hit('#answers button',i);
    const next=()=>hit('#continue');
    async function connect(list){
      for(const pin of list)await hit('#terminals button',pin);
      await hit('#verify');
    }
    async function fixAndCheck(mistakes){
      const act=i=>hit('#repairActions button',i);
      assert.ok(await el('#repair').isVisible());
      assert.match(await content('#repairRecord'),/3.30 V.*0.00 mA/);
      for(const [step,a] of [0,1,0,0].entries()){
        await layout();
        await count(9);
        assert.equal(await el('#answers button').count(),0);
        assert.equal(await el('#continue').isHidden(),true);
        if(mistakes&&step!==2){
          const before=await content('#repairRecord');
          await act(1-a);
          assert.ok((await content('#repairError')).length>4);
          assert.equal(await content('#repairRecord'),before);
        }
        if(mistakes&&step===2){
          if(width>940){await hit('#lessons button',0);await hit('#lessons button',9)}
          else{await el('#picker').selectOption({index:0});await el('#picker').selectOption({index:9})}
          assert.match(await content('#repairRecord'),/回线已修复.*电源仍断开/);
        }
        await act(a);
        assert.equal(await content('#repairError'),'');
      }
      assert.match(await content('#repairRecord'),/合上.*3.94 mA.*断开.*0.00 mA/);
      assert.equal(await el('#answers button').count(),3);
    }
    await page.goto(url);
    await layout();await count(0);
    assert.equal(await el('#meters').isHidden(),true);
    await answer(1);await count(0);
    assert.equal(await el('#continue').isHidden(),true);
    assert.match(await content('#response'),/合上开关/);
    await hit('#help summary');
    assert.ok(await el('#hint').isVisible());
    await hit('#help summary');
    const key=[1,1,2,0,1,2,0,1,2];
    for(let i=0;i<9;i++){
      assert.ok((await content('#where')).includes('0.'+(i+1)+'　'));
      await layout();
      const views=await el('#cases button').count();
      if(i===1){
        await scene(2);await answer(1);await count(1);
        assert.match(await content('#response'),/抽掉回线/);
      }
      for(let j=1;j<views;j++){
        await scene(j);await layout();
        if(i===1&&j===1)assert.match(await content('#meters'),/3.30 V[\s\S]*0.00 mA/);
        if(i===1&&j===2)assert.match(await content('#meters'),/3.30 V[\s\S]*3.94 mA/);
        if(i===2&&j===1)assert.match(await content('#meters'),/−1.30 V/);
        if(i===7&&j===1)assert.match(await content('#state'),/禁止上电/);
      }
      await answer(key[i]===0?1:0);
      await count(i);
      assert.equal(await el('#continue').isHidden(),true);
      assert.ok(await el('#response.retry').isVisible());
      await answer(key[i]);await count(i+1);
      await hit('#solution summary');
      assert.ok((await content('#why')).length>4);
      await layout();
      await next();
    }
    await layout();assert.equal(await el('#verify').isEnabled(),false);
    await hit('#terminals button',0);await hit('#terminals button',0);
    assert.equal(await el('#undo').isEnabled(),false);
    for(const [list,expected] of [
      [[0,1,2,4,3,6,5,7],/禁止上电/],
      [[0,2,3,1,4,6,5,7],/开关一合上.*禁止上电/],
      [[0,2,3,6,7,1,4,5],/缺少限流电阻.*禁止上电/],
      [[0,4,5,6,7,1,2,3],/绕过了开关/],
      [[0,2,3,4,5,1,6,7],/没有经过 LED/],
      [[0,2,3,4,5,7,6,1],/方向反了/]
    ]){
      await connect(list);assert.match(await content('#wiring'),expected);
      await count(9);assert.equal(await el('#answers button').count(),0);
      await hit('#clearPlan');
    }
    await connect([0,5,4,6,7,3,2,1]);
    assert.match(await content('#wiring'),/接线成立/);
    for(const a of [1,0,2]){
      if(a===2)await fixAndCheck(true);
      await answer(a===0?1:0);await count(9);
      await answer(a);await layout();
      if(a!==2)await next();
    }
    await count(10);
    await hit('#undo');await count(9);
    assert.equal(await el('#answers button').count(),0);
    await hit('#clearPlan');
    await connect([0,2,3,4,5,6,7,1]);
    await answer(1);await next();await answer(0);await next();await fixAndCheck(false);await answer(2);
    await count(10);await next();
    assert.equal(await el('#levels option').count(),13);
    for(let k=0;k<13;k++){
      await el('#levels').selectOption({index:k});
      assert.equal(await el('.level').count(),3);
      assert.match(await content('#levelsText'),/基础必学[\s\S]*原理理解[\s\S]*工程进阶/);
      await layout();
    }
    if(width>940)await hit('#lessons button',1);
    else await el('#picker').selectOption({index:1});
    await count(10);await answer(0);await count(9);
    await hit('#reset');await count(0);
    assert.equal(await el('#beyond').getAttribute('open'),null);
    await hit('#route');assert.equal(await el('#levels').isVisible(),true);
    await page.reload();await count(0);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,touch?'touch':'keyboard','offline, 10 lessons, fault paths, repair and retest, retrial, 13 layered prompts, reset');
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    for(const [w,h] of [[1366,768],[390,844],[320,740]]){
      await check(browser,w,h,false);
      if(w<720)await check(browser,w,h,true);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
