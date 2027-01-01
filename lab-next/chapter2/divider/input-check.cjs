'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const url = pathToFileURL(path.resolve(process.argv[2] || path.join(__dirname, 'index.html'))).href;
const option = (name, i) => `[data-action="${name}"][data-i="${i}"]`;

async function exercise(browser, width, height, touch) {
  const context = await browser.newContext({
    viewport:{width,height}, offline:true, hasTouch:touch, isMobile:touch, reducedMotion:'reduce',
  });
  try {
    const page = await context.newPage();
    const pageErrors = [], violations = [];
    page.on('pageerror', e => pageErrors.push(e.message));
    page.on('request', r => { if (r.url() !== url) pageErrors.push(r.url()); });
    await page.goto(url);
    const el = selector => page.locator(selector);
    const key = value => page.keyboard.press(value);
    const active = selector => page.evaluate(s => document.activeElement.matches(s), selector);
    const bounds = selector => el(selector).evaluate(node => {
      const {x,y,width,height} = node.getBoundingClientRect();
      return {x,y,width,height,w:innerWidth,h:innerHeight};
    });
    const inView = ({x,y,width,height,w,h}) => width > 0 && height > 0 &&
      x >= -1 && x + width <= w + 1 && y >= -1 && y + height <= h + 1;
    const mark = async (label, selector) => {
      if (touch) return;
      const rect = await bounds(selector);
      if (!await active(selector) || !inView(rect)) {
        const current = await page.evaluate(() => {
          const a = document.activeElement, r = a.getBoundingClientRect();
          return `${a.id || a.dataset.action || a.tagName} ${Math.round(r.top)}–${Math.round(r.bottom)}/${innerHeight}`;
        });
        violations.push(`${label}: expected visible focus on ${selector}; got ${current}`);
      }
    };
    const tabTo = async (selector, direction = 'Tab') => {
      for (let n = 0; n < 28 && !(await active(selector)); n++) await key(direction);
      assert.ok(await active(selector), `${direction} did not reach ${selector}`);
      assert.ok(inView(await bounds(selector)), `${selector} is clipped after ${direction}`);
    };
    const hit = async (selector, press = 'Enter', direction = 'Tab') => {
      if (!touch) {
        await tabTo(selector, direction);
        await key(press);
      } else if (selector === '#supply' || selector === '#point') {
        await el(selector).scrollIntoViewIfNeeded();
        const r = await bounds(selector);
        assert.ok(r.width >= 44 && r.height >= 44, `${selector} < 44×44 CSS px`);
        const x = selector === '#supply' ? r.x + 4 : r.x + r.width - 4, y = r.y + r.height / 2;
        assert.ok(await page.evaluate(({x,y,selector}) => document.elementFromPoint(x,y)?.closest('button')?.matches(selector), {x,y,selector}));
        await page.touchscreen.tap(x,y);
      } else await el(selector).tap();
    };
    const pick = (name, i, press, direction) => hit(option(name, i), press, direction);
    const text = async (selector, expected) => assert.match(await el(selector).innerText(), expected);
    const note = async expected => {
      await text('#note', expected);
      const r = await bounds('#note');
      if (!inView(r)) violations.push(`feedback ${expected} is clipped at ${Math.round(r.y)}–${Math.round(r.y+r.height)}/${r.h}`);
    };
    const meter = expected => text('#volts', expected);
    const both = async (expected, first = '#supply') => {
      const second = first === '#supply' ? '#point' : '#supply';
      await hit(first, 'Space');
      await meter(first === '#supply' ? /^3\.300 V$/ : expected);
      await hit(second, 'Enter', second === '#supply' ? 'Shift+Tab' : 'Tab');
      await meter(second === '#supply' ? /^3\.300 V$/ : expected);
    };

    if (!touch) {
      for (const selector of ['#reset','[data-step="0"]','[data-step="1"]','[data-step="2"]',option('resistance',0)]) {
        await key('Tab');
        assert.ok(await active(selector), `Unexpected natural tab order before ${selector}`);
      }
    }
    await pick('predict',0,'Space');
    await note(/再算一次/);
    await mark('wrong current estimate', option('predict',0));
    assert.ok(await el('#supply').isDisabled());
    await pick('predict',1);
    await mark('correct current estimate', '#supply');
    await hit('#supply');
    await hit('#supply');
    await text('#count', /^0 /);
    await pick('resistance',0);
    await meter(/^— V$/);
    assert.ok(await el('#point').isDisabled());
    await pick('predict',2);
    await both(/^1\.820 V$/);
    await note(/偏大/);
    await mark('resistance retry after both readings', option('resistance',0));
    await pick('resistance',1);
    await pick('predict',1);
    await both(/^1\.814 V$/);
    await note(/4\.50 mA.*3\.94 mA/);
    await mark('LED readings complete', '#next');
    await hit('#next');
    await mark('continue to loading', '#task');
    await pick('wire',0);
    await note(/绕过了上臂/);
    await mark('wrong wire to supply', option('wire',0));
    await pick('wire',2);
    await note(/读到 0 V/);
    await mark('wrong wire to ground', option('wire',2));
    await pick('wire',1,'Space','Shift+Tab');
    await mark('correct wire', option('load',0));
    for (const [i,value] of [[0,'1.650'],[1,'1.100'],[2,'0.275']]) {
      await pick('load',i);
      if (i === 0) {
        await pick('predict',1);
        await note(/先求下臂/);
        await mark('wrong divider estimate', option('predict',1));
      }
      await pick('predict',i,'Enter',i === 0 ? 'Shift+Tab' : 'Tab');
      await both(new RegExp(`^${value.replace('.', '\\.')} V$`), i === 1 && touch ? '#point' : '#supply');
      await note(/电源仍为 3\.30 V/);
      await mark('load measurements', i === 2 ? '#next' : option('load',i));
      await text('#count', new RegExp(`^${i+1} /`));
    }
    await hit('#next','Space');
    await mark('continue to diagnosis', '#supply');
    await both(/^0\.275 V$/);
    await mark('after pre-repair readings', option('fault',0));
    await note(/供电正常/);
    for (const [i,why] of [[0,/排除电源偏低/],[2,/空载的 1\.650 V/]]) {
      await pick('fault',i);
      await note(why);
      await mark('wrong diagnosis', option('fault',i));
    }
    await pick('fault',1,'Space','Shift+Tab');
    await mark('load replaced', '#supply');
    await meter(/^— V$/);
    await both(/^1\.100 V$/);
    await note(/从 0\.275 V 回到 1\.100 V/);
    await mark('after repair readings', option('why',0));
    await pick('why',0);
    await note(/取电增加/);
    await mark('wrong load conclusion', option('why',0));
    await pick('why',1,'Space');
    await note(/复测通过.*稳压电源/);
    await mark('final conclusion', '#note');
    assert.deepEqual(await el('nav span').allTextContents(), ['✓','✓','✓']);
    await hit('[data-step="1"]','Enter','Shift+Tab');
    await text('#count', /^3 /);
    await hit('#reset','Space','Shift+Tab');
    await mark('reset', '#task');
    await text('#count', /^0 /);
    assert.ok(await el('#supply').isDisabled());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(violations, []);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.PULSE_CHANNEL || 'msedge'});
  try {
    for (const [width,height,touch] of [[1366,768,false],[390,844,false],[320,740,false],[390,844,true],[320,740,true]]) {
      const label = `${width}×${height} ${touch ? 'touch' : 'keyboard'}`;
      try { await exercise(browser,width,height,touch); console.log(`PASS ${label}: offline, feedback, retry, probes and retest`); }
      catch (error) { console.error(`FAIL ${label}: ${error.message}`); process.exitCode = 1; }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
