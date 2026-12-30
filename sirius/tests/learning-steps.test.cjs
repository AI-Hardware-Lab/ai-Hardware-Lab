'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { units, examples } = require('../content/learning-steps.json');
require('../../tests/load-track.cjs');

function checkText(text, label) {
  assert.equal(typeof text, 'string', label);
  assert.ok(text.trim().length > 0 && text === text.trim(), label);
  assert.doesNotMatch(text, /<[^>]+>|https?:\/\/|undefined|NaN|Infinity/, label);
}

function example(lesson) {
  const row = examples.find(item => item.lesson === lesson);
  assert.ok(row, '缺少第 ' + lesson + ' 课的引导');
  return row;
}

test('十个单元的起点与原课表逐一对应，每个单元都有可练习的起步课', () => {
  const starts = LabConcepts.list.filter((info, i, list) => info.unit !== list[i - 1]?.unit);
  assert.equal(starts.length, 10);
  assert.deepEqual(units.map(item => item.start), starts.map(info => info.n));
  assert.equal(new Set(units.map(item => item.goal)).size, units.length);
  for (const {start, goal} of units) {
    checkText(goal, '单元目标 ' + start);
    example(start);
  }
});

test('分步讲解匹配参考电路与当前位号，盲测不提供案例', () => {
  let previous = 0;
  for (const row of examples) {
    const {lesson, part} = row;
    const label = '第 ' + lesson + ' 课 ' + part;
    assert.ok(Number.isInteger(lesson) && lesson > previous && lesson <= 120, label);
    assert.ok(lesson !== 59 && lesson !== 60, label);
    previous = lesson;
    assert.equal(part, LabRoles[lesson - 1].id, label);
    const doc = LabKits.get(lesson).doc;
    const component = LabEngineering.at(doc, part);
    assert.ok(component, label);
    const answer = LabMentor.answer({doc, lesson, question: part + ' 起什么作用？'});
    assert.equal(answer.id, part, label);
    assert.equal(answer.type, component.type, label);
    checkText(answer.line, label + ' 作用');
    for (const key of ['predict', 'measure', 'review']) checkText(row[key], label + key);
    assert.match(row.predict, /？$/, label);
    assert.equal(new Set([row.predict, row.measure, row.review]).size, 3, label);
  }
});

test('首课在副本把 R1 从 10 kΩ 调到 20 kΩ，按独立分压公式核对中点读数和显示值', () => {
  const row = example(1);
  const doc = LabKits.get(1).doc;
  const original = structuredClone(doc);
  assert.equal(row.part, 'R1');
  assert.match(row.predict, /10 kΩ.*20 kΩ/);
  assert.equal(LabEngineering.at(doc, 'V1').value, 5);
  for (const id of ['R1', 'R2', 'R3']) assert.equal(LabEngineering.at(doc, id).value, 10000);
  const lower = 1 / (1 / 10000 + 1 / 10000);
  const midpoint = upper => 5 * lower / (upper + lower);
  const result = LabMentor.compare(doc, row.part, 'edit', 'value', 20000);
  const measured = result.rows.find(item => item.key === 'R2' && item.u === 'V');
  assert.ok(measured);
  assert.ok(Math.abs(measured.before - midpoint(10000)) < 1e-9);
  assert.ok(Math.abs(measured.next - midpoint(20000)) < 1e-9);
  assert.ok(row.review.includes(midpoint(10000).toFixed(2) + ' V'));
  assert.ok(row.review.includes(midpoint(20000).toFixed(2) + ' V'));
  assert.deepEqual(doc, original);
});

test('第 37 课没有外接负载的 Y 可由示波器直接观察，短脉冲不会触发翻转', () => {
  const row = example(37);
  const doc = structuredClone(LabKits.get(37).doc);
  assert.ok(doc.channels.some(channel => channel.id === row.part && channel.mode === 'v'));
  const source = LabEngineering.at(doc, 'V2');
  assert.equal(source.freq, 100);
  const upper = 3.3 * 0.70;
  assert.ok(row.review.includes(upper.toFixed(2) + ' V'));
  for (const duty of [5, 50]) {
    source.duty = duty;
    const peak = LabMeter.read(doc, 'C1.v.max').value;
    const firstPulse = 3.3 * (1 - Math.exp(-(duty / 100 / source.freq) / 0.001));
    assert.ok(Math.abs(peak - firstPulse) < 0.01);
    const output = LabMeter.read(doc, 'U1.v.max').value;
    assert.equal(output > 3, firstPulse > upper);
  }
});

test('第 40 课用同沿交点判断上升时间，另核对灌电流', () => {
  const row = example(40);
  assert.equal(row.part, 'R2');
  assert.match(row.measure, /同一次释放.*70%.*减去.*30%/);
  assert.match(row.review, /上升时间减半.*灌电流加倍/);
  const doc = LabKits.get(40).doc;
  const r1 = LabEngineering.at(doc, 'R1').value;
  const r2 = LabEngineering.at(doc, 'R2').value;
  const c = LabEngineering.at(doc, 'C1').value;
  const parallel = 1 / (1 / r1 + 1 / r2);
  assert.equal((Math.log(7 / 3) * parallel * c * 1e9).toFixed(2), '298.67');
  assert.equal(((3.3 - 0.4) / parallel * 1000).toFixed(3), '1.234');
  assert.equal(r1, r2);
});

test('第 120 课区分单门限参考图与带迟滞的整机项目，复算冷、热两次启动', () => {
  const row = example(120);
  assert.match(row.measure, /5 V.*25 ℃.*45 ℃/);
  assert.match(row.review, /从零设计.*12 V.*迟滞/);
  const doc = structuredClone(LabKits.get(120).doc);
  assert.equal(LabEngineering.at(doc, 'M1').rpm, 0);
  for (const temp of [25, 45]) {
    LabEngineering.at(doc, 'RT1').temp = temp;
    const enabled = temp === 45;
    assert.equal(LabMeter.read(doc, 'U1.v').value > 1.2, enabled);
    const current = LabMeter.read(doc, 'M1.i').value;
    assert.ok(Math.abs(current - (enabled ? 5 / (16 + 0.15) : 0)) < 1e-6);
  }
});
