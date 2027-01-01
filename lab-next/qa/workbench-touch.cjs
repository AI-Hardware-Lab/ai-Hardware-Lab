'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(process.env.PULSE_LESSON_DIR || path.join(__dirname, '..'));

// By default cover both source entry points. An HTML argument tests the packed chapter.
const chapter = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'chapter2', 'index.html');
const entries = [[chapter, '#light', '#bench']];
if (!process.argv[2]) entries.unshift([path.join(root, 'index.html'), '#night', '#practice']);

async function check(browser, width, height, [file, hash, launch]) {
  const context = await browser.newContext({viewport:{width,height}, hasTouch:true, isMobile:true, offline:true});
  try {
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    const frame = page.frameLocator('.lab-work iframe:visible');
    const sim = q => frame.locator(q);
    const action = name => page.locator('.lab-work [data-action="' + name + '"]').tap();
    const chip = sim('#symbols [data-part="U1"] > g > rect');
    const canvas = sim('#circuit');
    const mode = sim('#devMode');
    const wireCount = () => sim('#lines [data-wire]').count();
    const previewCount = () => sim('#preview > *').count();
    const expectTool = async tool => assert.equal(await canvas.getAttribute('data-tool'), tool);
    const centerOf = async locator => {
      const box = await locator.boundingBox();
      assert.ok(box);
      return {x:box.x + box.width / 2, y:box.y + box.height / 2};
    };
    const tap = ({x,y}) => page.touchscreen.tap(x,y);
    const tapCenter = async locator => tap(await centerOf(locator));
    const loadFault = async () => {
      await action('fault');
      await sim('#projectTitle').filter({hasText:'排错'}).waitFor();
      await mode.waitFor({state:'hidden'});
      await expectTool('cursor');
    };

    await page.goto(pathToFileURL(file).href + hash);
    await page.locator(launch).tap();
    await action('tips');
    await loadFault();
    await action('verify');
    const result = page.locator('#work-result');
    await result.filter({hasText:'未达目标'}).waitFor();
    assert.equal(await sim('#zoom').innerText(), '100%');
    const before = await wireCount();

    const hit = await chip.evaluate(rect => {
      const center = el => {
        const b = el.getBoundingClientRect();
        return {x:b.x + b.width / 2, y:b.y + b.height / 2};
      };
      const {x,y} = center(rect);
      const target = document.elementFromPoint(x,y);
      const pins = Array.from(rect.ownerSVGElement.querySelectorAll('#pins [data-pin] .hit'), el => {
        const pt = center(el);
        return {pin:el.parentElement.dataset.pin, distance:Math.hypot(x - pt.x, y - pt.y)};
      });
      return {part:target?.closest('[data-part]')?.dataset.part,
        direct:target?.closest('[data-pin]')?.dataset.pin,
        nearest:pins.sort((a,b) => a.distance - b.distance)[0]};
    });
    assert.equal(hit.part, 'U1');
    assert.equal(hit.direct, undefined);
    if (width === 320) assert.ok(hit.nearest.distance <= 21, 'fixture must overlap the original touch snap radius');

    await tapCenter(chip);
    await expectTool('cursor');
    assert.equal(await previewCount(), 0, 'touching the body must not start a wire');
    assert.equal(await wireCount(), before);
    assert.equal(await sim('#symbols .device.chosen').getAttribute('data-part'), 'U1');
    assert.ok(await mode.isVisible(), 'U1 properties must open');
    await mode.selectOption('1');
    await action('verify');
    await result.filter({hasText:'复测通过'}).waitFor();
    assert.match(await result.innerText(), /松开 S1 后 1\.60 V，灯灭。松开 S2 后 1\.60 V，灯亮/);

    await loadFault();
    const terminal = sim('#pins [data-pin="' + hit.nearest.pin + '"] .hit');
    const tapBodyNearTerminal = async () => {
      // Bias towards this pin: the centered chip tap can be equidistant to two pins.
      const a = await centerOf(chip), b = await centerOf(terminal);
      await tap({x:a.x + (b.x - a.x) / 4, y:a.y + (b.y - a.y) / 4});
    };
    await tapCenter(terminal);
    await expectTool('wire');
    assert.ok(await previewCount() > 0, 'touching the terminal directly must start drawing');
    if (width === 320) await tapBodyNearTerminal();
    else await tapCenter(terminal);
    await expectTool('cursor');
    assert.equal(await previewCount(), 0, 'an active wire must still snap to the existing terminal');
    assert.equal(await wireCount(), before, 'reconnecting the same node must not add a wire');

    if (width === 320) {
      await sim('#tools [data-act="wire"]').tap();
      await tapBodyNearTerminal();
      assert.ok(await previewCount() > 0, 'the explicit wire tool must keep touch snapping on the body');
      await page.keyboard.press('Escape');
      await expectTool('cursor');
      assert.equal(await previewCount(), 0);
      assert.equal(await wireCount(), before);
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.PULSE_CHANNEL || 'msedge'});
  try {
    for (const entry of entries) for (const [width,height] of [[320,740],[390,844]]) {
      await check(browser, width, height, entry);
      console.log('PASS', entry[1], `${width}×${height}`, 'U1 touch selection, fault retest and wire snapping');
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
