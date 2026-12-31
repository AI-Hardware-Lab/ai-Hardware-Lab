'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const directory = pathToFileURL(path.resolve(__dirname, '../directory/index.html')).href;
const chapter = pathToFileURL(path.join(__dirname,'index.html')).href;
const routes = {
  1: ['index.html#loop','R1'],
  2: ['teaching/capacitor.html','C1'],
  3: ['diode/index.html',null],
  7: ['index.html#night','RL1']
};

async function exercise(browser, width, height) {
  const ctx = await browser.newContext({offline:true,viewport:{width,height}});
  const errors = [];
  ctx.setDefaultTimeout(8000);
  ctx.on('request', r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  ctx.on('page', tab=>tab.on('pageerror',e=>errors.push(e.message)));
  const fit = tab=>tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  try {
    const p = await ctx.newPage();
    await p.goto(directory+'#ch1');
    for(let n=1;n<=8;n++){
      const row = p.locator(n===8?'#ch1':'li[data-lesson="1.'+n+'"]');
      const link = row.locator('a[href="../chapter1/index.html#'+n+'"]');
      await link.press('Enter');
      await p.waitForURL(chapter+'#'+n);
      await p.locator('#link'+(n-1)+'[aria-current="page"]').waitFor();
      assert.ok(await fit(p));
      if(n===8) await p.locator('#result').waitFor();
      if(routes[n]){
        const [file,part] = routes[n];
        await p.locator('#guess button').first().click();
        await p.locator('#set0').click();
        await p.locator('#record').press('Enter');
        const before = await p.locator('#steps').innerText();
        assert.match(before,/已记录/);
        const [child] = await Promise.all([
          ctx.waitForEvent('page'),p.locator('#practiceLink').press('Enter')
        ]);
        await child.waitForURL(new URL('../'+file,chapter).href);
        assert.equal(await child.evaluate(()=>window.opener===null),true);
        if(part){
          if(n===1)await child.locator('#beginLoop').press('Enter');
          await child.locator('#practice').press('Enter');
          const frame = child.frameLocator('.lab-work iframe:visible');
          await frame.locator('#projectTitle').waitFor();
          await child.locator('.work-load').waitFor({state:'hidden'});
          await frame.locator('#symbols .device[data-part="'+part+'"]').first().waitFor();
          assert.ok(await frame.locator('body').evaluate(el=>el.scrollWidth<=innerWidth));
        }else{
          await child.locator('#modes button').nth(2).press('Enter');
          await child.getByText('断开后归零用时',{exact:true}).waitFor();
        }
        assert.ok(await fit(child));
        await child.close();
        await p.bringToFront();
        assert.equal(await p.locator('#steps').innerText(),before);
      }else assert.equal(await p.locator('#practiceLink').count(),0);
      await p.locator('#catalog').press('Enter');
      await p.waitForURL(directory+'#ch1');
      assert.ok(await fit(p));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'7 lessons + exam, 3 workbenches, diode, record kept, keyboard, offline');
  } finally {await ctx.close()}
}
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  try{
    for(const [w,h] of [[1366,768],[390,844],[320,740]])await exercise(b,w,h);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
