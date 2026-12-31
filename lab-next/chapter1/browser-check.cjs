'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');
const lessons=require('./lessons.js');
const modes=require('./models.js').modes;
const file=process.argv[2]||path.join(__dirname,'index.html');
const full=process.argv.includes('--full');
const here=pathToFileURL(path.resolve(file)).href;
async function check(browser,width,height){
  const ctx=await browser.newContext({viewport:{width,height},offline:true,acceptDownloads:true,
    reducedMotion:width===320?'reduce':'no-preference'});
  try{
    const p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    p.setDefaultTimeout(5500);
    const btn=sel=>p.locator(sel);
    const click=async sel=>btn(sel).click();
    const text=sel=>btn(sel).textContent();
    const fit=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    const go=async i=>{
      await click('#link'+i);
      await p.waitForSelector('#link'+i+'[aria-current=page]');
      await fit();
    };
    await p.goto(here);
    await p.waitForSelector('#bench');
    assert.equal(await text('#count'),'0 / 7 节');
    await click('summary');
    assert.equal(await btn('.guide p').first().isVisible(),true);
    await click('summary');
    await click('#record');
    assert.equal(await btn('#compare').isVisible(),false);
    await click('#run');
    await p.waitForFunction(()=>Number(document.getElementById('x').value)>100);
    await click('#run');
    await click('#motion');
    assert.equal(await btn('#scene').evaluate(el=>el.classList.contains('still')),width!==320);
    await click('#reset');
    await btn('#x').press('ArrowRight');
    assert.equal(await btn('#x').inputValue(),'110');
    for(let i=0;i<7;i++){
      const l=lessons[i];
      await go(i);
      if(full&&i<3){
        await click('#enter');
        const frame=p.frameLocator('#extra'+i);
        if(i===0){
          await frame.locator('#rotate').click();
          await frame.locator('#aNight').click();
          await frame.locator('#scope').waitFor({state:'visible'});
          await frame.locator('#aLoop').click();
        }else if(i===1){
          await frame.locator('[data-guess="low"]').click();
          await frame.locator('[data-cap="220"]').click();
          await frame.locator('[data-time="100"]').click();
          assert.equal(await frame.locator('[data-cap="220"]').getAttribute('aria-pressed'),'true');
        }else{
          const modes=frame.locator('#modes button');
          await modes.nth(3).click();
          assert.equal(await modes.count(),4);
          await modes.nth(0).click();
          await frame.locator('#record').click();
          await frame.locator('#jump').click();
          await frame.locator('#csv').waitFor();
          const [csv]=await Promise.all([p.waitForEvent('download'),frame.locator('#csv').click()]);
          assert.equal(await csv.failure(),null);
        }
        await p.keyboard.press('Escape');
        await p.waitForSelector('dialog',{state:'hidden'});
      }
      for(const [j,v] of modes[i].entries()){
        if(modes[i].length>1)await btn('#modes button').nth(j).click();
        for(const dir of ['Home','End']){
          await btn('#x').press(dir);
          if(v.y)await btn('#y').press(dir);
          await click('#view');
          const s=await text('#metrics')+await btn('#scene').innerHTML();
          assert.ok(!/NaN|Infinity|undefined/.test(s),s);
          await fit();
        }
      }
      await btn('#guess button').nth(1-l.task[3]).click();
      if(!i){
        await click('#record'); // arbitrary slider setting must not count
        assert.equal(await btn('#steps .done').count(),0);
      }
      for(const j of [0,1]){
        await click('#set'+j);
        const [m,x,y]=l.task[4+j];
        const expected=modes[i][m].calc(x,y).traces.map(([,, ,n])=>Number(n.toFixed(2)));
        const actual=await btn('.meter b').evaluateAll(bs=>bs.map(b=>parseFloat(b.textContent)));
        assert.deepEqual(actual,expected);
        await btn('#record').press('Enter');
        assert.equal(await btn('#steps .done').count(),j+1);
      }
      assert.match(await text('#conclusion'),/不同/);
      await btn('#pick button').nth((l.pick[2]+1)%3).click();
      assert.equal(await text('#count'),i+' / 7 节');
      await btn('#pick button').nth(l.pick[2]).click();
      assert.equal(await text('#count'),(i+1)+' / 7 节');
      await fit();
    }
    await go(7);
    for(let i=0;i<7;i++)await btn('#test'+i+' button').nth(lessons[i].test[2]).click();
    assert.match(await text('#result'),/第一章通过/);
    await p.reload();
    await btn('#result').waitFor();
    assert.match(await text('#result'),/第一章通过/);
    const [download]=await Promise.all([p.waitForEvent('download'),click('#download')]);
    const csv=fs.readFileSync(await download.path(),'utf8');
    assert.equal(csv.split('\r\n').length,8);
    assert.ok(csv.includes('10.21 mA')&&csv.includes('4.80 mA')&&!csv.includes('未记录'));
    await go(3);await click('#redo');await go(7);
    assert.doesNotMatch(await text('#result'),/第一章通过/);
    assert.equal(await text('#count'),'6 / 7 节');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'offline · 7 lessons · 16 modes · 14 records · quiz · reload · CSV · redo',full?'· 3 extra labs':'');
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{await Promise.all([[1366,768],[390,844],[320,740]].map(([w,h])=>check(browser,w,h)))}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
