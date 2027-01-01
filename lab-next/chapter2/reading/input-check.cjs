'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, 'index.html')).href;
const pin = n => `#pins button:nth-child(${n + 1})`;
const mode = n => `[data-mode="${n}"]`;
const stage = n => `[data-step="${n}"]`;
const pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];

async function focusedInView(page, selector) {
  const target = await page.evaluate(s => {
    const a = document.activeElement;
    const r = a.getBoundingClientRect();
    return {
      expected: a.matches(s), actual: a.id ? '#' + a.id : a.tagName + ' ' + a.textContent.trim().slice(0, 38),
      top: Math.round(r.top), bottom: Math.round(r.bottom), height: innerHeight,
      visible: r.width > 0 && r.height > 0 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5,
    };
  }, selector);
  assert.ok(target.expected && target.visible,
    `Expected visible focus on ${selector}; got ${target.actual} at ${target.top}–${target.bottom}/${target.height}`);
}

async function tabTo(page, selector, key = 'Tab', limit = 24) {
  for (let n = 0; n < limit && !(await page.locator(selector).evaluate(el => el === document.activeElement)); n++) {
    await page.keyboard.press(key);
  }
  await focusedInView(page, selector);
}

async function expectText(page, selector, pattern) {
  assert.match(await page.locator(selector).textContent(), pattern);
}

async function keyboard(page) {
  for (const n of [0, 1, 2]) {
    await page.keyboard.press('Tab');
    await focusedInView(page, stage(n));
  }
  await page.keyboard.press('Enter');
  await expectText(page, '#status', /检查接线/);
  await focusedInView(page, stage(2));
  await page.keyboard.press('Tab');
  await focusedInView(page, mode(0));
  await page.keyboard.press('Tab');
  await focusedInView(page, mode(1));
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await focusedInView(page, mode(2));
  await page.keyboard.press('Enter');
  for (let n = 0; n < 6; n++) {
    await page.keyboard.press('Tab');
    await focusedInView(page, pin(n));
  }
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#pins button.chosen').count(), 2);
  await expectText(page, '#board', /R1\.2 ↔ LED1\.A/);
  await tabTo(page, '[data-q="0"]');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await focusedInView(page, '[data-q="1"]');
  await page.keyboard.press('Tab');
  await focusedInView(page, '#next');
  await page.keyboard.press('Enter');
  await expectText(page, '#status', /再动手接线/);
  await focusedInView(page, '#next');
  await page.keyboard.press('Shift+Tab');
  await focusedInView(page, '[data-q="1"]');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await focusedInView(page, pin(0));

  for (const [a, b] of pairs) {
    await tabTo(page, pin(a));
    await page.keyboard.press('Space');
    assert.match(await page.locator(pin(a)).getAttribute('aria-label'), /已选$/);
    await page.keyboard.press('Tab');
    await focusedInView(page, pin(b));
    await page.keyboard.press('Enter');
    assert.match(await page.locator(pin(b)).getAttribute('aria-label'), /已接线$/);
  }
  await tabTo(page, '#next');
  await page.keyboard.press('Enter');
  await expectText(page, '#status', /四个网络全部符合原图/);
  await focusedInView(page, '#next');
  await page.keyboard.press('Enter');
  await focusedInView(page, '#res');
  await page.keyboard.press('Tab');
  await focusedInView(page, '[data-i="0"]');
  await page.keyboard.press('Tab');
  await focusedInView(page, '[data-i="1"]');
  await page.keyboard.press('Enter');
  await focusedInView(page, '#red');
  await expectText(page, '#reading', /^1\.30 V$/);

  await tabTo(page, '#take');
  await page.keyboard.press('Space');
  await tabTo(page, '#red', 'Shift+Tab');
  await page.keyboard.press('Enter');
  await focusedInView(page, pin(3));
  await tabTo(page, pin(5));
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await focusedInView(page, pin(6));
  await page.keyboard.press('Enter');
  await expectText(page, '#reading', /^2\.00 V$/);
  assert.match(await page.locator(pin(5)).getAttribute('aria-label'), /红表笔$/);
  assert.match(await page.locator(pin(6)).getAttribute('aria-label'), /黑表笔$/);
  await tabTo(page, '#take');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+Tab');
  await focusedInView(page, '#swap');
  await page.keyboard.press('Space');
  await expectText(page, '#reading', /^-2\.00 V$/);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expectText(page, '#status', /测量完成/);

  await tabTo(page, '#black', 'Shift+Tab');
  await page.keyboard.press('Space');
  await focusedInView(page, pin(5));
  await tabTo(page, '#res');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#res').inputValue(), '220');
  assert.equal(await page.locator('#instrument').isVisible(), false);
  await focusedInView(page, '#res');
  await tabTo(page, '[data-i="2"]');
  await page.keyboard.press('Enter');
  await focusedInView(page, '#red');
  await expectText(page, '#current', /5\.91 mA/);
  assert.equal(await page.locator('#obs p').count(), 0);

  await tabTo(page, '#next');
  await page.keyboard.press('Enter');
  await focusedInView(page, mode(0));
  await page.keyboard.press('Shift+Tab');
  await focusedInView(page, stage(2));
  await page.keyboard.press('Enter');
  await focusedInView(page, '#res');
  await expectText(page, '#current', /5\.91 mA/);
  await page.keyboard.press('Shift+Tab');
  await focusedInView(page, pin(7));
  await tabTo(page, stage(1), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await focusedInView(page, pin(0));
  await tabTo(page, '#undo');
  await page.keyboard.press('Space');
  await tabTo(page, '#next');
  await page.keyboard.press('Enter');
  await expectText(page, '#status', /3 根线/);
  await focusedInView(page, '#next');
  await tabTo(page, '#clear', 'Shift+Tab');
  await page.keyboard.press('Space');
  await focusedInView(page, pin(0));
  assert.equal(await page.locator('#pins button.connected').count(), 0);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await focusedInView(page, pin(1));
  await page.keyboard.press('Enter');
  await tabTo(page, '#undo');
  await page.keyboard.press('Enter');
  await focusedInView(page, pin(0));
  assert.equal(await page.locator('#pins button.connected').count(), 0);
}

async function touch(page) {
  const tap = s => page.locator(s).tap();
  const hit = async (n, offsets) => {
    const point = await page.locator(pin(n)).evaluate((button, offsets) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return { x: x + width / 2 + offsets[0], y: y + height / 2 + offsets[1] };
    }, offsets);
    const target = await page.evaluate(({ x, y, selector }) => document.elementFromPoint(x, y)?.closest('#pins button') === document.querySelector(selector), { ...point, selector: pin(n) });
    assert.equal(target, true, `Pin ${n + 1}: missed at ${offsets.join(', ')} CSS px from center`);
    await page.touchscreen.tap(point.x, point.y);
  };
  // Test the effective hit area, not only the drawn circle or a forced DOM click.
  await page.locator('#canvas').scrollIntoViewIfNeeded();
  const offsets = [[-21, 0], [21, 0], [0, -21], [0, 21], [-21, -21], [-21, 21], [21, -21], [21, 21]];
  for (let n = 0; n < 8; n++) {
    for (const at of offsets) {
      await hit(n, at);
      assert.equal(await page.locator(pin(n)).evaluate(el => el.classList.contains('chosen')), true);
    }
  }
  await tap('[data-q="1"]');
  await tap('#next');
  await expectText(page, '#wires', /等待连线/);
  await page.locator('#canvas').scrollIntoViewIfNeeded();
  await hit(0, offsets[0]);
  await hit(7, offsets[1]);
  await tap('#next');
  await expectText(page, '#status', /正负端/);
  await tap('#undo');
  await page.locator('#canvas').scrollIntoViewIfNeeded();
  for (const [a, b] of pairs) {
    await hit(a, offsets[2]);
    await hit(b, offsets[3]);
  }
  await tap('#next');
  await expectText(page, '#status', /四个网络全部符合原图/);
  await tap('#next');
  await focusedInView(page, '#res');
  await tap('[data-i="1"]');
  await tap('#take');
  await tap('#red');
  await focusedInView(page, pin(3));
  await page.locator('#canvas').scrollIntoViewIfNeeded();
  await hit(5, offsets[1]);
  await hit(6, offsets[0]);
  await expectText(page, '#reading', /^2\.00 V$/);
  await tap('#take');
  await tap('#swap');
  await expectText(page, '#reading', /^-2\.00 V$/);
  await tap('#take');
  await expectText(page, '#status', /测量完成/);
  assert.equal(await page.locator('#obs p').count(), 3);
}

async function run(browser, name, width, height, input) {
  const context = await browser.newContext({
    viewport: { width, height }, offline: true, reducedMotion: 'reduce', hasTouch: name === 'touch', isMobile: name === 'touch',
  });
  try {
    const attempts = [], errors = [];
    context.on('request', req => { if (/^https?:/.test(req.url())) attempts.push(req.url()); });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.goto(url);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await input(page);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(attempts, []);
    assert.deepEqual(errors, []);
    console.log(`PASS ${name} ${width}x${height} offline`);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.PULSE_CHANNEL || 'msedge' });
  try {
    for (const [name, widths, input] of [
      ['keyboard', [[1366, 768], [390, 844], [320, 740]], keyboard],
      ['touch', [[390, 844], [320, 740]], touch],
    ]) for (const [w, h] of widths) {
      try { await run(browser, name, w, h, input); }
      catch (e) { console.error(`FAIL ${name} ${w}x${h}:`, e); process.exitCode = 1; }
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
