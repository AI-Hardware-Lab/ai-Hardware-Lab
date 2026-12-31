'use strict';
// 复核讲义本身，不依赖实验页是否已经合入。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const doc = readFileSync(join(__dirname, '03-diode.md'), 'utf8');
const sections = doc.split(/^## /m).slice(1);

function rows(i) {
  return sections[i].split(/\r?\n/).filter(line => line.startsWith('|')).slice(2)
    .map(line => line.split('|').slice(1, -1).map(s => s.trim()));
}
const show = (v, unit) => v.toFixed(2).replace('-', '−') + ' ' + unit;
const volts = v => show(v, 'V');
const mA = i => show(i * 1000, 'mA');

test('四个情景先测再选，各有折叠复核和厂商依据', () => {
  assert.equal(sections.length, 4);
  for (const part of sections) {
    assert.match(part, /先猜[^]*动手测[^]*换条件[^]*选器件[^]*<details>\s*<summary>[^]*<\/details>/);
    assert.match(part, /\]\(https:\/\/(?:www\.kingbrightusa\.com|toshiba\.semicon-storage\.com|www\.ti\.com|www\.st\.com)\//);
  }
  assert.match(doc, /实物未实测/);
});

test('LED 反接保留电压符号，固定压降和分段模型分别计算', () => {
  const forward = r => {
    const i = (3.3 - 1.8) / (r + 3);
    return [mA(i), volts(3.3 - i * r), volts(i * r)];
  };
  assert.deepEqual(rows(0), [
    ['正接 330 Ω', ...forward(330)], ['反接 330 Ω', mA(0), volts(-3.3), volts(0)],
    ['正接 1 kΩ', ...forward(1000)]
  ]);
  assert.ok(sections[0].includes(mA((3.3 - 2) / 330)));
});

test('半波负峰翻转后负载极性改变', () => {
  const si = (3.3 - 0.7) / 1.001;
  const sch = (3.3 - 0.35) / 1.0002;
  assert.deepEqual(rows(1), [
    ['5 ms，硅管正接', volts(3.3), volts(si)],
    ['5 ms，肖特基正接', volts(3.3), volts(sch)],
    ['15 ms，肖特基正接', volts(-3.3), volts(0)],
    ['15 ms，肖特基反接', volts(-3.3), volts(-sch)]
  ]);
  assert.ok(si < 2.80 && sch > 2.80);
});

test('续流按 0.1 µs 步长数值积分，核对 1 ms 电流及两种选型要求', () => {
  const result = [['普通硅管', 0.7, 1], ['肖特基', 0.35, 0.2]].map(([name, knee, r]) => {
    const initial = 5 / 100;
    const peak = 5 + knee + r * initial;
    // 归零时间靠近 2.085 ms 舍入界线。用中点法积分并在过零的一步内插值。
    const decay = current => ((100 + r) * current + knee) / 0.1;
    const dt = 1e-7;
    let i = initial, at1ms, steps = 0, endMs;
    while (i > 0 && steps < 40000) {
      const next = i - dt * decay(i - dt * decay(i) / 2);
      if (next <= 0) endMs = (steps + i / (i - next)) * dt * 1000;
      i = next;
      if (++steps === 10000) at1ms = i;
    }
    assert.ok(i <= 0);
    assert.ok(sections[2].includes(endMs.toFixed(3) + ' ms'));
    assert.equal(peak <= 5.50, name === '肖特基');
    assert.equal(peak <= 6 && endMs <= 2.40, name === '普通硅管');
    return [name, mA(initial), volts(peak), mA(at1ms), show(endMs, 'ms')];
  });
  assert.deepEqual(rows(2), result);
});

test('TVS 以节点电流平衡复算，已有分流仍可超限', () => {
  const cases = [['不安装', 5, null], ['B，9 V 拐点', 5, 9], ['A，6 V 拐点', 5, 6], ['A，6 V 拐点', 2, 6]];
  assert.deepEqual(rows(3), cases.map(([name, r, knee]) => {
    const node = knee === null ? 12 : (12 / r + knee / 0.4) / (1 / r + 1 / 0.4);
    const current = (12 - node) / r;
    assert.equal(node <= 7.5, knee === 6);
    if (knee === 9) assert.ok(current > 0);
    return [name, r + ' Ω', volts(node), show(current, 'A')];
  }));
  assert.match(sections[3], /VRWM[^]*VBR[^]*VC/);
});
