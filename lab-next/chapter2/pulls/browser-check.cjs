'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {chromium} = require('playwright');
const url = pathToFileURL(path.resolve(process.argv[2] || path.join(__dirname,'index.html'))).href;

async function exercise(browser,width,height,touch) {
  const context = await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,offline:true});
  const errors = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{ if (req.url()!==url) errors.push(req.url()) });
    page.on('console',msg=>{ if (msg.type()==='error') errors.push(msg.text()) });
    await page.goto(url);
    const el = q=>page.locator(q);
    const text = q=>el(q).innerText();
    const hit = q=>touch ? el(q).tap() : el(q).press('Enter');
    const choose = (key,value)=>hit('[data-'+key+'="'+value+'"]');
    const note = async pattern=>assert.match(await text('#note'),pattern);
    const fit = async ()=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>
        b.offsetWidth && (b.offsetHeight<44 || b.scrollWidth>b.clientWidth+1)).map(b=>b.textContent)),[]);
      assert.deepEqual(await el('#drawing').evaluate(svg=>{
        const area = svg.getBoundingClientRect();
        return [...svg.querySelectorAll('text')].filter(t=>{
          const b = t.getBoundingClientRect();
          return b.left<area.left || b.top<area.top || b.right>area.right || b.bottom>area.bottom;
        }).map(t=>t.textContent);
      }),[]);
    };
    const visible = async q=>assert.ok(await el(q).evaluate(element=>{
      const rect = element.getBoundingClientRect();
      return rect.height && rect.top>=-1 && rect.bottom<=innerHeight+1;
    }),width+'px '+q+' 不可见');
    const voltage = async (probe,expected)=>{
      await hit('#'+probe);
      assert.equal(await text('#volts'),expected);
    };
    const supply = ()=>voltage('supply','3.300 V');
    const input = expected=>voltage('input',expected);
    const changeView = async ()=>{
      const before = await text('#readings'), meter = await text('#volts'), title = await text('#caption');
      const nets = await el('#drawing').getAttribute('aria-label');
      await hit('#view');
      assert.notEqual(await text('#caption'),title);
      assert.equal(await text('#volts'),meter);
      assert.equal(await text('#readings'),before);
      assert.equal(await el('#drawing').getAttribute('aria-label'),nets);
      await fit();
    };
    const both = async (free,pressed)=>{
      await input(free);
      await input(free);
      assert.match(await text('#count'),/0 \/ 2/);
      await supply();
      assert.match(await text('#meterHint'),/按下/);
      assert.ok(await el('#next').isHidden());
      await hit('#press');
      assert.equal(await text('#volts'),'— V');
      await supply();
      assert.match(await text('#count'),/1 \/ 2/);
      await input(pressed);
      assert.match(await text('#count'),/2 \/ 2/);
      await fit();
    };
    await fit();
    if (!touch) {
      for (const id of ['reset','0','1','2','view','rewire']) {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(()=>document.activeElement.id || document.activeElement.dataset.step),id);
      }
    }
    // 从页首开始纯键盘操作，不用定位器代替 Tab 移动焦点。
    if (!touch) {
      const key = k=>page.keyboard.press(k);
      const focus = async q=>{
        assert.ok(await el(q).evaluate(b=>document.activeElement===b),width+'px 键盘焦点应在 '+q);
        await visible(q);
      };
      const tabTo = async q=>{
        for (let i=0; i<20; i++) {
          if (await el(q).evaluate(b=>document.activeElement===b)) return focus(q);
          await key('Tab');
        }
        assert.fail('Tab 无法到达 '+q);
      };
      const select = async q=>{
        await tabTo(q);
        await key('Enter');
      };
      const measureState = async ()=>{
        await focus('#supply');
        await key('Enter');
        await key('Tab');
        await focus('#input');
        await key('Space');
      };
      const measureBoth = async ()=>{
        await measureState();
        await focus('#press');
        await key('Space');
        await key('Tab');
        await measureState();
      };
      await select('[data-r="1"]');
      await select('[data-key="0"]');
      await select('[data-pair="0"]');
      await measureBoth();
      await focus('#next');
      await key('Enter');
      await focus('[data-step="1"]');
      await select('[data-r="0"]');
      await select('[data-key="1"]');
      await select('[data-pair="1"]');
      await measureBoth();
      await focus('#next');
      await key('Enter');
      await focus('[data-step="2"]');
      await select('[data-pair="2"]');
      await measureBoth();
      await focus('[data-repair="0"]');
      await key('Enter');
      await focus('[data-repair="0"]');
      await key('Tab');
      await focus('[data-repair="1"]');
      await key('Enter');
      await measureBoth();
      await focus('#note');
      await note(/复测通过/);
      await key('Tab');
      await focus('[data-weak="0"]');
      await key('Tab');
      await focus('[data-weak="1"]');
      await key('Shift+Tab');
      await focus('[data-weak="0"]');
      await page.reload();
    }
    for (const step of [0,1]) {
      assert.equal(await el('[aria-current="step"]').getAttribute('data-step'),String(step));
      assert.ok(await el('#supply').isDisabled());
      for (const [r,key,reason] of [[0,0,/无法分辨/],[1,1,/无法分辨/],[step,1-step,/相反/]]) {
        await choose('r',r);
        await choose('key',key);
        await note(reason);
        assert.ok(await el('#prediction').isHidden());
        assert.ok(await el('#press').isDisabled());
        await fit();
      }
      await choose('key',step);
      await choose('r',1-step);
      await choose('pair',1-step);
      await note(/再选/);
      assert.ok(await el('#input').isDisabled());
      await choose('pair',step);
      assert.ok(await el('#supply').evaluate(n=>n===document.activeElement));
      await visible('#meterHint');
      const free = step ? '0.000 V' : '3.300 V';
      const held = step ? '3.300 V' : '0.000 V';
      await input(free);
      await changeView();
      await both(free,held);
      await note(/0\.330 mA/);
      await visible('#next');
      await changeView();
      await choose('ohms',4700);
      assert.equal(await text('#volts'),'— V');
      assert.match(await text('#count'),/^0/);
      assert.ok(await el('#input').isDisabled());
      assert.ok(await el('#next').isHidden());
      await choose('pair',step);
      await both(free,held);
      await note(/0\.702 mA/);
      await hit('#next');
    }
    await choose('pair',0);
    await note(/不能保证/);
    await choose('pair',2);
    await input('不确定');
    assert.ok(await el('#fix').isHidden());
    await changeView();
    await both('不确定','0.000 V');
    await visible('#fix');
    await choose('weak',1);
    assert.match(await text('#comparison'),/3\.300 V.*3\.300 V/);
    await choose('weak',0);
    assert.match(await text('#comparison'),/0\.000 V.*3\.267 V/);
    assert.equal(await text('#volts'),'0.000 V');
    await choose('repair',0);
    await note(/都会是低/);
    await choose('repair',2);
    await note(/仍然悬空/);
    await choose('repair',1);
    assert.ok(await el('#compare').isHidden());
    assert.equal(await text('#volts'),'— V');
    assert.equal(await el('#readings tr').count(),4);
    await both('3.300 V','0.000 V');
    await note(/复测通过/);
    await visible('#note');
    assert.deepEqual(await el('#readings td:nth-child(3)').allTextContents(),
      ['不确定','0.000 V','3.300 V','0.000 V']);
    assert.deepEqual(await el('nav span').allTextContents(),['✓','✓','✓']);
    await choose('step',0);
    await note(/0\.702 mA/);
    await hit('#rewire');
    assert.ok(await el('#prediction').isHidden());
    assert.deepEqual(await el('nav span').allTextContents(),['01','✓','✓']);
    await choose('step',2);
    await hit('#next');
    assert.equal(await el('[aria-current="step"]').getAttribute('data-step'),'0');
    await hit('#reset');
    assert.deepEqual(await el('nav span').allTextContents(),['01','02','03']);
    await choose('step',2);
    assert.ok(await el('#input').isDisabled());
    assert.equal(await el('#readings tr').count(),2);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,touch?'touch':'keyboard','offline, wiring, both views, pull values, floating, repair, weak bias, reset');
  } finally { await context.close() }
}

(async()=>{
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const [w,h] of [[1366,768],[390,844],[320,740]]) {
      await exercise(browser,w,h,false);
      if (w<760) await exercise(browser,w,h,true);
    }
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1});
