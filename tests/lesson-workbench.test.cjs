'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../sim/model.js');
require('../sim/engine.js');
const {makePractice, fault, verify} = require('../sim/practice.js');
const preset = query => makePractice(new URLSearchParams('practice=' + query));

function read(circuit, count, previous) {
  const engine = CircuitEngine.create(circuit, previous);
  let point;
  for (let step = 0; step < count; step++) point = engine.step(0.0001);
  return point;
}

test('1.1 参考工程与排错副本沿用课程名，电阻值互不影响', () => {
  const reference = preset('loop').circuit;
  const exercise = fault('loop');
  assert.equal(reference.name, '1.1 认识电阻 · 接回回线');
  assert.equal(exercise.name, reference.name + ' · 排错');
  assert.equal(reference.parts.find(p => p.id === 'R1').value, 330);
  assert.equal(exercise.parts.find(p => p.id === 'R1').value, 3300);
});

test('1.1 工作台沿用开关状态，LED 采用原求解器的分段线性模型', () => {
  const {circuit} = preset('loop&closed=0');
  const open = read(circuit, 2);
  assert.ok(Math.abs(open.readings.LED1.i) < 1e-9);
  circuit.parts.find(p => p.id === 'S1').closed = true;
  const {R1, LED1} = read(circuit, 2, open).readings;
  assert.ok(Math.abs(LED1.i - 1.5 / 333) < 1e-9);
  assert.ok(Math.abs(LED1.v + R1.v - 3.3) < 1e-8);
});

test('1.2 两个容量都能充电、保持、放电，同时闭合时仍有限流', () => {
  for (const uf of [100, 220]) {
    const {circuit} = preset('cap&uf=' + uf);
    const part = id => circuit.parts.find(p => p.id === id);
    const charge = read(circuit, 1000);
    const expected = 3.3 * (1 - Math.exp(-100 / uf));
    assert.ok(Math.abs(charge.readings.C1.v - expected) < 0.002);
    part('S1').closed = false;
    const hold = read(circuit, 2000, charge);
    assert.ok(Math.abs(hold.readings.C1.v - charge.readings.C1.v) < 1e-6);
    part('S2').closed = true;
    const discharge = read(circuit, 1000, hold);
    assert.ok(discharge.readings.C1.i < 0);
    assert.ok(Math.abs(discharge.readings.C1.v - expected * Math.exp(-100 / uf)) < 0.002);
    part('S1').closed = true;
    assert.ok(Math.abs(read(circuit, 10000).readings.C1.v - 1.65) < 0.001);
  }
});

test('2.6 以相同分压分别进入亮灭两态，明暗扰动后仍保留回差', () => {
  for (const mv of [1000, 1100, 1400, 1401, 1600, 1799, 1800, 2200]) {
    for (const lit of [0, 1]) {
      const {circuit, initial} = preset('night&mv=' + mv + '&lit=' + lit);
      const {R1, LED1} = read(circuit, 4, initial).readings;
      assert.ok(Math.abs(R1.v - mv / 1000) < 0.00001);
      assert.equal(LED1.i > 1e-5, mv <= 1400 || (mv < 1800 && Boolean(lit)), 'mV=' + mv + ', lit=' + lit);
    }
  }
});

test('1.2 排错需在约定的电源和充电条件下测量', () => {
  const {circuit} = preset('cap');
  const part = id => circuit.parts.find(p => p.id === id);
  part('R1').value = 500;
  part('C1').value = 200e-6;
  assert.equal(verify('cap', circuit).pass, false);
  part('V1').value = 5;
  assert.match(verify('cap', circuit).text, /3\.3 V/);
});

test('三节排错由求解器按读数复测，操作副本不改动学员工程', () => {
  for (const lesson of ['loop', 'cap', 'night']) {
    const draft = fault(lesson);
    const before = structuredClone(draft);
    assert.equal(verify(lesson, draft).pass, false);
    assert.deepEqual(draft, before);
    if (lesson === 'loop') draft.parts.find(p => p.id === 'R1').value = 330;
    if (lesson === 'cap') draft.parts.find(p => p.id === 'C1').value = 100e-6;
    if (lesson === 'night') draft.parts.find(p => p.id === 'U1').invert = 1;
    assert.equal(verify(lesson, draft).pass, true);
  }
});
