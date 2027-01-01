'use strict';
// Node 24 + Playwright. Pass the local combined HTML as argv[2] to repeat the same checks in the offline edition.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const combined = process.argv[2];
const entry = pathToFileURL(path.resolve(combined || path.join(__dirname,'../directory/index.html'))).href;

async function test(browser,width,height) {
  const mobile = width < 700;
  const ctx = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,offline:true});
  try {
    const page = await ctx.newPage(), errors = [];
    ctx.on('request',r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    page.on('pageerror',e => errors.push(e.message));
    page.setDefaultTimeout(6500);
    const directory = combined ? page.frameLocator('#courses') : page;
    const host = combined ? page.frameLocator('#second') : page;
    const hit = (scope,selector) => {
      const control = scope.locator(selector);
      return mobile ? control.tap() : control.press('Enter');
    };
    const shot = async name => {
      if (process.env.PULSE_SCREEN_DIR) await page.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,'ch2-'+name+'-'+width+'.png')});
    };
    const fit = async scope => assert.ok(await scope.locator('body').evaluate(el => {
      const doc=el.ownerDocument;
      return doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1;
    }), 'horizontal overflow at '+width);
    const select = async name => {
      await hit(host,'.rail [href="#'+name+'"]');
      await host.locator('#'+name).waitFor();
      assert.equal(await host.locator('.rail [aria-current]').getAttribute('href'),'#'+name);
    };
    await page.goto(entry);
    await hit(directory,'[data-lesson="2.1"] a');
    const read = host.frameLocator('#reading');
    await read.locator('#pins button').first().waitFor();
    await fit(page);await fit(host);await fit(read);
    await shot('read');
    await hit(read,'[data-q="1"]');
    await hit(read,'#next');
    const pin = n => '#pins button:nth-child('+n+')';
    await hit(read,pin(1));await hit(read,pin(2));
    assert.equal(await read.locator('#pins .connected').count(),2);
    await select('divider');
    const divide = host.frameLocator('#divider');
    await hit(divide,'[data-action="resistance"][data-i="1"]');
    await hit(divide,'[data-action="predict"][data-i="1"]');
    await hit(divide,'#supply');await hit(divide,'#point');
    assert.equal(await divide.locator('#volts').innerText(),'1.814 V');
    assert.match(await divide.locator('#readings').innerText(),/4\.50 mA/);
    await fit(divide);
    await select('reading');
    assert.equal(await read.locator('#pins .connected').count(),2);
    await select('check');
    await fit(host);
    await shot('check');
    const fill = (id,v) => host.locator('#'+id).fill(v);
    const submit = () => hit(host,'#quiz [type=submit]');
    const result = host.locator('#feedback');
    for (const [field,v] of [['estimate','3.94'],['actual','4.50'],['load','1'],['voltage','1.100']]) {
      await fill(field,'0');await submit();
      assert.equal(await host.locator('[aria-invalid=true]').getAttribute('id'),field);
      assert.equal(await host.locator('#'+field).evaluate(el=>el.ownerDocument.activeElement===el),true);
      await fill(field,v);
      assert.equal(await result.textContent(),'');
    }
    await hit(host,'#bench');
    const sim = host.frameLocator('.lab-work iframe:visible');
    await sim.locator('#projectTitle').waitFor();
    assert.match(await sim.locator('#projectTitle').innerText(),/认识电阻/);
    const tips = host.locator('[data-action=tips]');
    if (await tips.getAttribute('aria-expanded')==='false') await hit(host,'[data-action=tips]');
    await hit(host,'[data-action=verify]');
    await host.locator('#work-result').filter({hasText:/复测通过.*4\.50 mA.*1\.49 V/}).waitFor();
    await hit(host,'[data-action=back]');
    await select('divider');
    assert.equal(await divide.locator('#volts').innerText(),'1.814 V');
    await select('check');
    await submit();
    assert.match(await result.textContent(),/四项核对通过/);
    await fill('load','1e0');await submit();
    assert.equal(await host.locator('[aria-invalid=true]').getAttribute('id'),'load');
    await hit(host,'#quiz [type=reset]');
    assert.equal(await host.locator('#actual').inputValue(),'');
    assert.equal(await result.textContent(),'');
    await hit(host,'#back');
    await directory.locator('#ch2-title').waitFor();
    await hit(directory,'[data-lesson="2.2"] a');
    await divide.locator('#supply').waitFor();
    await hit(host,'#back');
    await hit(directory,'#ch2 .chapter-actions a[href$="#check"]');
    await host.locator('#quiz').waitFor();
    await fit(host);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,combined?'combined':'source','offline, links, state, measurements, bench, input and reset');
  } finally { await ctx.close(); }
}
(async()=>{
  const browser = await chromium.launch({channel:process.env.PULSE_CHANNEL||'msedge'});
  try {
    for(const [width,height] of [[1366,768],[390,844],[320,740]]) await test(browser,width,height);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
