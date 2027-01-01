'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
require('../../../sim/model.js');
require('../../../sim/engine.js');
const {makePractice} = require('../../../sim/practice.js');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const code = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const {lamp, divider} = vm.runInNewContext(code + '\n;({lamp, divider})');
function near(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' vs ' + expected);
}

test('固定压降估算与原工作台三档红灯电流分别复算', () => {
  for (const [r, estimate, model] of [[220,'5.91','6.73'],[330,'3.94','4.50'],[1000,'1.30','1.50']]) {
    const result = lamp(r);
    assert.equal((result.estimate*1000).toFixed(2), estimate);
    assert.equal((result.current*1000).toFixed(2), model);
    const {circuit} = makePractice(new URLSearchParams('practice=loop&closed=1'));
    circuit.parts.find(p => p.id === 'R1').value = r;
    const engine = CircuitEngine.create(circuit);
    engine.step(0.0001);
    const {LED1, R1} = engine.step(0.0001).readings;
    near(LED1.i, result.current, 1e-9);
    near(LED1.v, result.anode, 1e-7);
    near(R1.v, 3.3 - result.anode, 1e-7);
    assert.equal([result.estimate,result.current].every(i=>i>=0.003 && i<=0.005), r===330);
  }
});

test('分压器空载、10 kΩ、1 kΩ 的输出与三条支路电流', () => {
  for (const [rl, out, upper, lower, load] of [
    [Infinity,1.65,165,165,0], [10000,1.10,220,110,110], [1000,0.275,302.5,27.5,275]
  ]) {
    const d = divider(rl);
    near(d.out, out);
    near(d.upperCurrent * 1e6, upper);
    near(d.out / 10000 * 1e6, lower);
    near(d.loadCurrent * 1e6, load);
    near(d.out/d.upperCurrent, d.lower, 1e-8);
  }
});

test('用 1.65 V 串联 5 kΩ 独立校验不同负载与节点电流守恒', () => {
  let previous = 0;
  for (let i = 0; i <= 100; i++) {
    const rl = 10 ** (i / 10);
    const d = divider(rl);
    near(d.out, 1.65 * rl / (rl + 5000));
    near(d.upperCurrent, d.out / 10000 + d.loadCurrent);
    assert.ok(d.out > previous && d.out < 1.65);
    previous = d.out;
  }
});

test('用两点电压反推错装和换回的负载，空载无负载电流', () => {
  for (const rl of [1000,10000]) {
    const {out} = divider(rl);
    const loadCurrent = (3.30-out)/10000 - out/10000;
    near(out/loadCurrent, rl, 1e-8);
  }
  near(divider(Infinity).loadCurrent, 0);
});

test('单文件离线实验不加载外部资源，也不触碰已有学习进度', () => {
  assert.doesNotMatch(html, /<(link|iframe|img)\b|\bsrc\s*=|@import|https?:|localStorage|sessionStorage|indexedDB|fetch\s*\(/i);
});
