'use strict';
// Run the same offline directory and circuit tests in GitHub Actions and locally.
require('../lab-next/qa/directory.test.cjs');
require('../lab-next/chapter2/divider/divider.test.cjs');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname,'../lab-next/chapter2/index.html');
const html = fs.readFileSync(file,'utf8');

test('第二章联练 · 固定压降、工作台分段模型、错装负载与复测值独立复算', () => {
  const voltage = 3.3;
  const midpoint = 0.275;
  const faultCurrent = (voltage-midpoint)/10000 - midpoint/10000;
  const expected = [
    ['estimate', +(1000*(voltage-2)/330).toFixed(2)],
    ['actual', +(1000*(voltage-1.8)/(330+3)).toFixed(2)],
    ['load', +(midpoint/faultCurrent/1000).toFixed(3)],
    ['voltage', +(voltage/(1 + 10000*(1/10000+1/10000))).toFixed(3)]
  ];
  const answers = [...html.matchAll(/^\s*\['(\w+)',([\d.]+),'/gm)].map(m => [m[1],Number(m[2])]);
  assert.deepEqual(answers,expected);
  for (const [id] of expected) assert.ok(html.includes('<input id="'+id+'"'));
  assert.match(html,/openLessonBench\('loop',\{closed:1\}\)/);
});
test('第二章入口 · 三个站内步骤、目录回链与本地工作台资源', () => {
  for (const id of ['reading','divider','check']) {
    assert.ok(html.includes('href="#'+id+'"'));
    assert.ok(html.includes('id="'+id+'"'));
  }
  assert.doesNotMatch(html,/https?:|localStorage|sessionStorage|indexedDB|fetch\s*\(/i);
  const paths = [...html.matchAll(/(?:src|data-page|href)="([^"#]+)(?:#[^"]*)?"/g)].map(m=>m[1]);
  assert.deepEqual(paths.sort(),['../directory/index.html','../workbench.css','../workbench.js','divider/index.html','reading/index.html']);
  for (const p of paths) assert.ok(fs.existsSync(path.resolve(path.dirname(file),p)),p);
});
