'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = pathToFileURL(path.resolve(process.argv[2] || path.join(__dirname,'index.html'))).href;

async function exercise(browser,width,height) {
  const touch = width < 700;
  const context = await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:true});
  try {
    const errors = [];
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on('request',req=>{ if (req.url()!==url) errors.push(req.url()) });
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{ if (msg.type()==='error') errors.push(msg.text()) });
    await page.goto(url);
    const el = q=>page.locator(q);
    const hit = q=>touch ? el(q).tap() : el(q).press('Enter');
    const pick = (name,i)=>hit('[data-action="'+name+'"][data-i="'+i+'"]');
    const note = async pattern=>assert.match(await el('#note').innerText(),pattern);
    const fit = async ()=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.offsetWidth)
        .every(b=>b.offsetHeight>=44 && b.scrollWidth<=b.clientWidth+1)));
      assert.ok(await el('#drawing').evaluate(svg=>[...svg.querySelectorAll('text')].every(t=>{
        const b = t.getBoundingClientRect(), area = svg.getBoundingClientRect();
        return b.left>=area.left && b.top>=area.top && b.right<=area.right && b.bottom<=area.bottom;
      })));
    };
    const both = async (expected,first='#supply')=>{
      for(const q of [first,first==='#supply' ? '#point' : '#supply']) {
        await hit(q);
        assert.equal(await el('#volts').innerText(),q==='#supply' ? '3.300 V' : expected);
      }
      assert.ok(await el('#note').evaluate(n=>{
        const r = n.getBoundingClientRect();
        return r.top>=-1 && r.bottom<=innerHeight+1;
      }));
      await fit();
    };
    await fit();
    if (!touch) {
      for (const id of ['reset','0','1','2']) {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(()=>document.activeElement.id || document.activeElement.dataset.step),id);
      }
    }
    assert.ok(await el('#supply').isDisabled());
    await pick('predict',0);
    await note(/1000/);
    assert.ok(await el('#point').isDisabled());
    await pick('predict',1);
    assert.ok(await el('#supply').evaluate(b=>document.activeElement===b));
    await hit('#supply');
    await hit('#supply');
    assert.match(await el('#count').innerText(),/^0 /);
    await pick('resistance',0);
    assert.equal(await el('#volts').innerText(),'— V');
    assert.ok(await el('#point').isDisabled());
    for (const [idx,guess,expected,current] of [
      [0,2,'1.820 V','6.73 mA'],[2,0,'1.804 V','1.50 mA'],[1,1,'1.814 V','4.50 mA']
    ]) {
      await pick('resistance',idx);
      await pick('predict',guess);
      await both(expected,'#point');
      assert.equal(await el('#readings tr').nth(idx).locator('td').last().innerText(),current);
      assert.equal(await el('#next').isVisible(),idx===1);
    }
    await note(/3\.94 mA/);
    await hit('#next');
    for (const [i,reason] of [[0,/3\.30 V/],[2,/0 V/]]) {
      await pick('wire',i);
      await note(reason);
      assert.ok(await el('#supply').isDisabled());
    }
    await pick('wire',1);
    for(const [i,out,load] of [[0,'1.650 V','0 µA'],[1,'1.100 V','110 µA'],[2,'0.275 V','275 µA']]) {
      await pick('load',i);
      await pick('predict',(i+1)%3);
      assert.ok(await el('#supply').isDisabled());
      await pick('predict',i);
      await both(out);
      assert.equal(await el('#readings tr').nth(i).locator('td').last().innerText(),load);
      assert.equal(await el('#next').isVisible(),i===2);
    }
    await hit('#next');
    await hit('#point');
    assert.equal(await el('[data-action="fault"]').count(),0);
    await both('0.275 V');
    await pick('fault',0);
    await note(/排除/);
    await pick('fault',2);
    await note(/空载/);
    await pick('fault',1);
    assert.equal(await el('#volts').innerText(),'— V');
    assert.equal(await el('[data-action="why"]').count(),0);
    await both('1.100 V');
    await pick('why',0);
    await note(/取电/);
    await pick('why',1);
    await note(/复测通过.*稳压/);
    assert.deepEqual(await el('nav span').allTextContents(),['✓','✓','✓']);
    await hit('[data-step="1"]');
    assert.match(await el('#count').innerText(),/^3 /);
    await hit('[data-step="2"]');
    await note(/复测通过/);
    await hit('#reset');
    assert.equal(await el('#volts').innerText(),'— V');
    await hit('[data-step="2"]');
    assert.match(await el('#count').innerText(),/^0 /);
    await both('0.275 V');
    await pick('fault',1);
    await both('1.100 V');
    await pick('why',1);
    await hit('#next');
    assert.equal(await el('[aria-current="step"]').getAttribute('data-step'),'0');
    assert.deepEqual(errors,[]);
    console.log('PASS', width, touch ? 'touch' : 'keyboard', 'offline, probes, all settings, faults, retest, records, reset');
  } finally {
    await context.close();
  }
}
(async()=>{
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for(const [w,h] of [[1366,768],[390,844],[320,740]]) await exercise(browser,w,h);
  } finally { await browser.close() }
})().catch(err=>{console.error(err);process.exitCode=1});
