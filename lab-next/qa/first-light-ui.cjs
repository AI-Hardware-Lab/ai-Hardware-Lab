'use strict';
// Node 24 + Playwright. 默认从目录进入，传入联调单页路径时也验证页内跳转。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const bundle=process.argv[2];
const url=pathToFileURL(bundle?path.resolve(bundle):path.join(__dirname,'../directory/index.html')).href;

async function check(browser,width,height){
  const touch=width<700;
  const context=await browser.newContext({viewport:{width,height},offline:true,hasTouch:touch});
  const errors=[];
  context.setDefaultTimeout(9500);
  context.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  const page=await context.newPage();
  const panel=id=>bundle?page.frameLocator('#'+id):page;
  const hit=b=>touch?b.tap():b.press('Enter');
  const dir=panel('courses'),intro=panel('intro');
  const el=q=>intro.locator(q),click=q=>hit(el(q));
  const text=q=>el(q).innerText();
  const lesson=async n=>{
    if(touch)await el('#picker').selectOption({index:n-1});
    else await hit(el('#lessons button').nth(n-1));
    assert.match(await text('#where'),new RegExp('0\\.'+n+'　'));
  };
  async function fit(){
    assert.ok(await el('#lightLab').evaluate(d=>d.open&&d.scrollWidth<=d.clientWidth+1&&
      d.ownerDocument.documentElement.scrollWidth<=d.ownerDocument.defaultView.innerWidth));
  }
  // 目录版通过新标签页并排对照，联调版只切换本地面板。
  async function follow(from,id,selector,verify){
    const popup=bundle?null:context.waitForEvent('page');
    await hit(from);
    const target=bundle?panel(id):await popup;
    await target.locator(selector).waitFor();
    if(verify)await verify(target);
    if(bundle)await hit(page.locator('[data-tab="intro"]'));
    else await target.close();
    await el('#title').waitFor();
  }
  try{
    await page.goto(url);
    await hit(dir.locator('#start-light'));
    await el('#title').waitFor();
    assert.ok(await el('#freeLab').isHidden());
    await lesson(2);
    await hit(el('#cases button').nth(1));
    await click('#freeLab');await fit();
    assert.equal(await text('#display'),'3.30 V');
    assert.match(await text('#liveState'),/灯灭.*0.00 mA/);
    assert.ok(await el('#meterForm').isHidden());
    await click('#wire');
    assert.match(await text('#liveState'),/灯亮.*3.94 mA/);
    await click('#contact');
    assert.match(await text('#liveState'),/灯灭.*0.00 mA/);
    await click('#closeLab');
    assert.equal(await el('#cases button').nth(1).getAttribute('aria-pressed'),'true');
    assert.equal(await text('#tally'),'0 / 10');

    await lesson(9);
    await click('#freeLab');await fit();
    assert.equal(await text('#display'),'+1.30 V');
    await click('#swap');
    assert.equal(await text('#display'),'-1.30 V');
    assert.ok(await el('#jack').isDisabled());
    await click('#supply');
    await el('#point').selectOption('source');
    await el('#jack').selectOption('mA');
    assert.match(await text('#reason'),/禁止.*跨接/);
    assert.ok(await el('#supply').isDisabled());
    await el('#point').selectOption('line');
    assert.ok(await el('#supply').isDisabled());
    await el('#mode').selectOption('I');
    await click('#supply');assert.equal(await text('#display'),'3.94 mA');
    await click('#supply');await click('#wire');await click('#supply');
    assert.equal(await text('#display'),'0.00 mA');
    await click('#supply');await el('#jack').selectOption('VΩ');
    await el('#mode').selectOption('R');
    assert.equal(await text('#display'),'—');
    await el('#point').selectOption('isolated');
    assert.equal(await text('#display'),'330 Ω');
    assert.ok(await el('#supply').isDisabled());
    await click('#restartLab');assert.equal(await text('#display'),'+1.30 V');
    await click('#closeLab');

    await lesson(10);
    assert.ok(await el('#freeLab').isHidden());
    for(const pin of [0,2,3,4,5,6,7,1])await hit(el('#terminals button').nth(pin));
    await click('#verify');
    for(const n of [1,0]){
      await hit(el('#answers button').nth(n));
      await click('#continue');
    }
    for(const [step,choice] of [0,1,0,0,null].entries()){
      const record=await text('#repairRecord');
      await click('#freeLab');await fit();
      assert.equal(await text('#display'),[1,2].includes(step)?'—':'+3.30 V');
      assert.match(await text('#liveState'),step===3?/灯亮.*3.94 mA/:/灯灭.*0.00 mA/);
      if(step===0||step===3){
        const closed=step===3;
        await follow(el('#benchLink'),'samples',closed?'#cut':'#correct',async host=>{
          assert.match(await host.locator('#lamp').innerText(),closed?/灯亮/:/灯灭/);
          await hit(host.locator('#practice'));
          await host.locator('.lab-work [data-action=restore]:enabled').waitFor();
          const frame=host.locator('.lab-work iframe:not([hidden])');
          if(bundle&&closed)await hit(host.locator('.lab-work [data-action=restore]'));
          const state=frame.contentFrame().locator('body');
          await state.evaluate(async (body,expected)=>{
            const win=body.ownerDocument.defaultView;
            for(let i=0;i<50;i++){
              if(win.LabPractice.circuit.parts.find(p=>p.id==='S1').closed===expected)return;
              await new Promise(resolve=>win.setTimeout(resolve,40));
            }
            throw Error('仿真 S1 与题设不符');
          },closed);
          await hit(host.locator('.lab-work [data-action=back]'));
        });
      }
      await click('#closeLab');
      assert.equal(await text('#repairRecord'),record);
      if(choice!==null)await hit(el('#repairActions button').nth(choice));
    }
    await hit(el('#answers button').nth(2));
    assert.equal(await text('#tally'),'1 / 10');
    await click('#undo');
    assert.ok(await el('#freeLab').isHidden());
    assert.equal(await text('#tally'),'0 / 10');
    await click('#route');
    const names=['reading','divider','pulls','filter','drive','light'];
    for(let n=0;n<13;n++){
      await el('#levels').selectOption({index:n});
      const ref=n<7?'chapter1/index.html#'+(n+1):'chapter2/index.html#'+names[n-7];
      assert.equal(await el('#study').getAttribute('href'),'../../'+ref);
      if(n===0||n===12)await follow(el('#study'),n?'second':'chapter',n?'#light':'#link0[aria-current]');
    }
    await click('#reset');assert.ok(await el('#freeLab').isHidden());
    await click('a[href="../../directory/index.html"]');
    await hit(dir.locator('[data-lesson="3.1"] a'));
    await hit(panel('third').locator('a[href="../power/index.html"]'));
    const power=panel('power');
    await hit(power.locator('[data-out="21"]'));
    assert.match(await power.locator('#note').innerText(),/自耗/);
    for(const selector of ['[data-out="21"]','#note']){
      assert.ok(await power.locator(selector).evaluate(e=>{
        const r=e.getBoundingClientRect();
        return r.top>=-1&&r.bottom<=e.ownerDocument.defaultView.innerHeight+1;
      }),selector+' 应在当前视口内');
    }
    await hit(power.locator('a[href="../../directory/index.html#ch3"]'));
    await hit(dir.locator('[data-lesson="3.2"] a'));
    await power.locator('#progress').waitFor();
    if(bundle)assert.match(await power.locator('#note').innerText(),/自耗/);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,bundle?'packed':'folder','offline, 0.2 / 0.9 / 0.10, meter, S1, repair, 13 routes, 3.1 → 3.2');
  }finally{await context.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{for(const viewport of [[1366,768],[390,844],[320,740]])await check(browser,...viewport)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
