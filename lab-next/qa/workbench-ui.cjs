'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(process.env.PULSE_LESSON_DIR || path.join(__dirname, '..'));
const lessons = [
  ['loop', 'index.html', '#loop', 'R1', '330 Ω', /4\.50 mA.*1\.49 V/],
  ['cap', 'teaching/capacitor.html', '', 'C1', '100 µF', /100 ms.*2\.09 V/],
  ['night', 'index.html', '#night', 'RL1', null, /1\.60 V，灯灭.*1\.60 V，灯亮/]
];

async function exercise(browser, width, height) {
  const mobile = width < 750;
  const context = await browser.newContext({
    viewport:{width, height}, offline:true, acceptDownloads:true, hasTouch:mobile, isMobile:mobile
  });
  const errors = [];
  try {
    await context.addInitScript(() => {
      const store = window.localStorage;
      store.setItem('pulselab:workspace:1', 'synthetic-workspace');
      store.setItem('pulselab:workspace:1:recent', 'synthetic-recent');
      window.storageReads = 0;
      Object.defineProperty(window, 'localStorage', {get() { window.storageReads++; return store }});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5500);
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) });
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) });
    const action = name => {
      const button = page.locator('[data-action="' + name + '"]');
      return mobile ? button.tap() : button.click();
    };
    const readResult = async text => {
      const output = page.locator('#work-result').filter({hasText:text});
      await output.waitFor();
      const visible = await output.evaluate(el => {
        const area = el.closest('#work-guide').getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        return rect.top >= area.top - 1 && rect.bottom <= area.bottom + 1;
      });
      assert.ok(visible, width + 'px 复测读数被说明区遮挡：' + text);
      return output.innerText();
    };
    const frame = page.frameLocator('.lab-work iframe:visible');
    const part = id => frame.locator('#symbols [data-part="' + id + '"].device');
    const fit = async () => {
      assert.ok(await page.locator('.work-tools').evaluate(el => el.scrollWidth <= el.clientWidth));
      assert.ok(await frame.locator('body').evaluate(el => el.scrollWidth <= innerWidth));
    };
    const enter = async () => {
      await page.locator('#practice').press('Enter');
      await frame.locator('#projectTitle').waitFor();
      await page.locator('.work-load').waitFor({state:'hidden'});
    };
    for (const [lesson, file, hash, focus, correction, expected] of lessons) {
      await page.goto(pathToFileURL(path.join(root, file)).href + hash);
      if (lesson === 'cap') await page.locator('[data-cap="220"]').click();
      if (lesson === 'loop') {
        await page.locator('#beginLoop').press('Enter');
        await page.locator('#cut').click();
      }
      if (lesson === 'night') await page.locator('#onBoot').click();
      await enter();
      await fit();
      const title = (await page.locator('#work-title').textContent()).replace(/\s+/g, ' ');
      assert.equal(await frame.locator('#projectTitle').textContent(), title);
      assert.ok(await frame.locator('#library [data-tile]').count() >= 105);
      assert.equal(await frame.locator('#legend').isVisible(), true);
      if (lesson === 'cap') assert.match(await part('C1').textContent(), /220/);
      if (lesson === 'loop') assert.match(await part('S1').textContent(), /断开/);
      if (lesson === 'night') await frame.locator('.device.hot[data-part="LED1"]').waitFor();
      await action('ask');
      const query = frame.locator('.qaDock .qaQuery');
      await query.fill(focus + ' 起什么作用？');
      await query.press('Enter');
      await frame.locator('.qaDock .qaAnswer').waitFor();
      assert.ok((await frame.locator('.qaDock .qaAnswer').innerText()).length > 12);
      await action('blank');
      await frame.locator('#symbols .device').first().waitFor({state:'detached'});
      if (width > 1000 && lesson === 'loop') {
        const board = frame.locator('#board');
        const bounds = await board.boundingBox();
        for (const [type, dx, dy] of [['dc',-160,0], ['resistor',160,0], ['ground',0,100]]) {
          await frame.locator('[data-tile="' + type + '"]').click();
          await board.click({position:{x: bounds.width / 2 + dx, y: bounds.height / 2 + dy}});
          if (type === 'resistor') await frame.locator('#tools [data-act="rotate"]').click();
        }
        for (const pin of ['V1:0','R1:0','V1:1','GND1:0','R1:1','GND1:0']) {
          await frame.locator('[data-pin="' + pin + '"]').click();
        }
        await part('R1').click();
        assert.equal(await frame.locator('#meter0').innerText(), '5 V');
        assert.equal(await frame.locator('#meter1').innerText(), '5 mA');
      }
      await action('restore');
      await part(focus).waitFor();
      if (await page.locator('#work-guide').isHidden()) await action('tips');
      await action('fault');
      await action('verify');
      await readResult('未达目标');
      if (lesson === 'night') {
        await part('U1').click();
        await frame.locator('#devMode').selectOption('1');
      } else {
        // 载入故障时已选中 R1 或 C1，窄屏需手动展开属性。
        if (await frame.locator('#inspector').isHidden()) await frame.locator('#openInfo').click();
        const input = frame.locator('#properties [data-key="value"] input');
        await input.fill(correction);
        await input.press('Enter');
      }
      await fit();
      await action('verify');
      assert.match(await readResult('复测通过'), expected);
      await frame.locator('#export').click();
      const downloading = page.waitForEvent('download');
      await frame.locator('#menu').getByText(/工程文件/).click();
      const download = await downloading;
      const project = JSON.parse(fs.readFileSync(await download.path(), 'utf8').replace(/^\uFEFF/, ''));
      assert.equal(project.name, title + ' · 排错');
      assert.equal(download.suggestedFilename(), project.name + '.json');
      assert.equal(project.channels.length, 2);
      const repaired = project.parts.find(p => p.id === (lesson === 'night' ? 'U1' : focus));
      if (lesson === 'night') assert.equal(repaired.invert, 1);
      else assert.ok(Math.abs(repaired.value - (lesson === 'loop' ? 330 : 100e-6)) < 1e-12);
      await action('back');
      await page.locator('.lab-work').waitFor({state:'hidden'});
      if (lesson === 'cap') await page.locator('[data-cap="100"]').click();
      await enter();
      assert.match(await frame.locator('#projectTitle').innerText(), /排错/);
      await action('restore');
      await frame.locator('#projectTitle').filter({hasNotText:'排错'}).waitFor();
      await part(focus).waitFor();
      if (lesson === 'cap') assert.match(await part('C1').textContent(), /100/);
      const storage = await frame.locator('body').evaluate(() => [
        window.storageReads, localStorage.getItem('pulselab:workspace:1'), localStorage.getItem('pulselab:workspace:1:recent')
      ]);
      assert.deepEqual(storage, [0, 'synthetic-workspace', 'synthetic-recent']);
      await action('back');
      assert.deepEqual(errors, []);
      console.log('PASS', width, lesson);
    }
  } finally { await context.close() }
}

(async () => {
  const browser = await chromium.launch({channel:'msedge', headless:true});
  try {
    for (const [width,height] of [[1440,900],[390,844],[320,740]]) await exercise(browser, width, height);
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 });
