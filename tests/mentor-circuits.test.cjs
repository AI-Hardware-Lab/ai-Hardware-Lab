'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
require('./load-track.cjs');

const ask = (doc, id, lesson = 0) =>
  LabMentor.answer({doc, question: id + ' 起什么作用？', lesson});

test('第 26 课的电阻提供直流通路，补偿取决于两臂的实际参数', () => {
  const doc = structuredClone(LabKits.get(26).doc);
  const before = structuredClone(doc);
  for (const lesson of [26, 0]) {
    const m = ask(doc, 'CP', lesson);
    assert.match(m.line, /并联.*直流.*分压/);
    assert.match(m.line, /R1 × CP = 90 μs.*R2 × CI = 90 μs.*匹配/);
    assert.doesNotMatch(m.line, /隔开|10 μs/);
  }
  assert.deepEqual(doc, before);
  const cp = LabEngineering.at(doc, 'CP');
  cp.value = 5e-12;
  assert.match(ask(doc, 'CP').line, /45 μs.*补偿不足/);
  cp.value = 20e-12;
  assert.match(ask(doc, 'CP').line, /180 μs.*补偿过度/);
  doc.wires = doc.wires.filter(w => ![w.from, w.to].includes('CP:0'));
  assert.match(ask(doc, 'CP', 26).note, /未接/);
  assert.doesNotMatch(ask(doc, 'CP', 26).line, /补偿匹配/);
});

test('同为栅极电阻，按接线区分上拉、下拉偏置和串联驱动', () => {
  const bias = LabKits.get(44).doc;
  for (const lesson of [44, 0]) {
    const m = ask(bias, 'RG', lesson);
    assert.match(m.role, /栅极下拉/);
    assert.match(m.line, /栅极拉向地.*源极.*VGS.*负/);
    assert.doesNotMatch(m.line, /峰值电流|串联驱动/);
  }
  assert.match(ask(LabKits.get(13).doc, 'R1').role, /栅极上拉/);
  assert.match(ask(LabKits.get(46).doc, 'RG').role, /栅极串联驱动/);
});

test('串扰恢复计入两只电容，带负载低通计入并联电阻', () => {
  for (const [lesson, id, tau] of [[50, 'CM', '110 ns'], [114, 'R1', '479.4 ns']]) {
    const doc = LabKits.get(lesson).doc;
    assert.ok(ask(doc, id, lesson).line.includes('R1 × (CM + C1) ≈ ' + tau));
    assert.doesNotMatch(ask(doc, id).role, /RC 高通/);
  }
  const filter = CircuitDoc.example(0);
  for (const id of ['R1', 'C1']) {
    const m = ask(filter, id);
    assert.match(m.role, /RC 低通/);
    assert.match(m.line, /R1 ∥ R2.*136\.4 μs/);
  }
  assert.match(ask(LabKits.get(4).doc, 'C1').line, /1 ms/);
});

test('元件名称与不存在的位号分开处理，选中同类元件仍提示其他位号', () => {
  const doc = LabKits.get(1).doc;
  assert.match(ask(doc, 'X999').error, /没有 X999/);
  assert.equal(ask(doc, 'LM393').type, 'comparator');
  const m = LabMentor.answer({doc, selected: 'R2', question: '电阻有什么用'});
  assert.equal(m.id, 'R2');
  assert.match(m.note, /多个同类元件.*R1、R2、R3/);
});
