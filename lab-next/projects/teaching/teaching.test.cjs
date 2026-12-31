'use strict';
// Directly check the learner-facing tables. No dependency on a separate simulator branch.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const v1 = read('README.md');
const v2 = read('change.md');

// mV input, nearest endpoint code with exact half steps rounded up.
function adc(mv) {
  return Math.floor((Math.min(3300, mv) * 4095 + 1650) / 3300);
}

test('V1 同一输入的端电压、采样帧和回算值一致', () => {
  for (const r of [90, 40]) assert.ok(v1.includes((3 * r / (10 + r)).toFixed(2) + ' V'));
  for (const input of [1650, 2370]) {
    const code = adc(input);
    assert.ok(v1.includes(code + ' 码'));
    assert.ok(v1.includes((code * 3300 / 4095).toFixed(2) + ' mV'));
  }
});

test('V2 按输入重新计算讲义表格，验证点不参与标定', () => {
  const rows = v2.split(/\r?\n/).filter(line => /^\| \d+ \|/.test(line))
    .map(line => line.split('|').slice(1, -1).map(s => s.trim()));
  assert.deepEqual(rows.map(row => Number(row[0])), [4, 12, 16, 20]);
  const lo = adc(4 * 150), hi = adc(20 * 150);
  for (const row of rows) {
    const ma = Number(row[0]);
    const measured = adc(ma * 150);
    const estimate = 4 + (measured - lo) * 16 / (hi - lo);
    assert.deepEqual(row, [
      String(ma), ma === 4 || ma === 20 ? '校准' : '验证',
      (ma * 0.25).toFixed(2), String(adc(ma * 250)),
      (ma * 0.15).toFixed(2), String(measured), estimate.toFixed(5)
    ]);
    assert.ok(Math.abs(estimate - ma) <= 0.05);
  }
});

test('V2 量程、错误系数与负载回流给出可区分的证据', () => {
  const input = 12 * 150;
  const shift = 100 * 0.20; // mA × Ω = mV
  const display = (mv, r) => adc(mv) * 3300 / 4095 / r;
  assert.ok(v2.includes(display(input, 250).toFixed(2) + ' mA'));
  assert.ok(v2.includes(display(input + shift, 150).toFixed(3) + ' mA'));
  assert.ok(Math.abs(display(input + shift, 150) - 12) > 0.05);
  assert.ok(Math.abs(display(input, 150) - 12) <= 0.05);
  assert.equal(adc(22 * 150), 4095);
  assert.equal(adc(22.1 * 150), 4095);
  assert.ok(v2.includes('#1 / ' + adc(4 * 150)));
  assert.ok(v2.includes('#3 / ' + adc(12 * 150)));
});
