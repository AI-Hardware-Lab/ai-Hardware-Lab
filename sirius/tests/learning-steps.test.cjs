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

test('118 节非盲测课各有一组独立的预测、测量和复盘，按原课号排列', () => {
  const lessons = LabConcepts.list.map(info => info.n).filter(n => n !== 59 && n !== 60);
  assert.equal(lessons.length, 118);
  assert.deepEqual(examples.map(row => row.lesson), lessons);
  for (const step of ['predict', 'measure', 'review']) {
    assert.equal(new Set(examples.map(row => row[step])).size, lessons.length, step);
  }
});

test('分步讲解中的器件和测点都能在本课参考图上找到，助手能解释主元件', () => {
  for (const row of examples) {
    const {lesson, part} = row;
    const label = '第 ' + lesson + ' 课 ' + part;
    assert.equal(part, LabRoles[lesson - 1].id, label);
    const doc = LabKits.get(lesson).doc;
    const component = LabEngineering.at(doc, part);
    assert.ok(component, label);
    const answer = LabMentor.answer({doc, lesson, question: part + ' 起什么作用？'});
    assert.equal(answer.id, part, label);
    assert.equal(answer.type, component.type, label);
    checkText(answer.line, label + ' 作用');
    for (const key of ['predict', 'measure', 'review']) {
      checkText(row[key], label + key);
      // 只检查带数字的位号，避免把器件通名（如 LED）当成特定位号。
      for (const id of row[key].match(/\b[A-Z]+\d+\b/g) || []) {
        assert.ok(LabEngineering.at(doc, id), label + ' ' + key + ' 中找不到 ' + id);
      }
    }
    assert.match(row.predict, /？$/, label);
    assert.equal(new Set([row.predict, row.measure, row.review]).size, 3, label);
  }
});

function near(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' 与 ' + expected + ' 相差超过 ' + tolerance);
}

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

test('第 14 课电阻负载的占空比减半，平均电流减半而峰值不变', () => {
  const doc = structuredClone(LabKits.get(14).doc);
  const drive = LabEngineering.at(doc, 'V2');
  assert.match(example(14).measure, /50%.*25%/);
  assert.equal(drive.duty, 50);
  const peak = LabMeter.read(doc, 'RL.i.max').value;
  near(peak, 5 / (10 + 0.1), 0.0001);
  near(LabMeter.read(doc, 'RL.i.mean').value, peak / 2, 0.001);
  drive.duty = 25;
  near(LabMeter.read(doc, 'RL.i.max').value, peak, 0.0001);
  near(LabMeter.read(doc, 'RL.i.mean').value, peak / 4, 0.001);
});

test('第 27 课分别按四线和两线取样换算电流', () => {
  const doc = LabKits.get(27).doc;
  const sample = LabMeter.read(doc, 'VM1.v').value;
  const leads = LabMeter.read(doc, 'R1.v').value + LabMeter.read(doc, 'R2.v').value;
  assert.match(example(27).review, /100 mV.*2\.4 A/);
  near(sample, 0.1, 1e-6);
  near((sample + leads) / 0.05, 2.4, 1e-5);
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

test('第 51 课去程和回程的压降都要从电源电压扣除', () => {
  const doc = LabKits.get(51).doc;
  assert.match(example(51).review, /4\.95 V.*4\.90 V/);
  const positive = 5 - LabMeter.read(doc, 'R1.v').value;
  const localGround = LabMeter.read(doc, 'R2.v').value;
  near(positive, 4.95, 1e-6);
  near(localGround, 0.05, 1e-6);
  near(LabMeter.read(doc, 'EL1.v').value, positive - localGround, 1e-6);
});

test('第 62 课改变参考电压，差分增益不乘到参考端', () => {
  const doc = structuredClone(LabKits.get(62).doc);
  assert.match(example(62).measure, /1\.65 V.*1\.75 V/);
  const before = LabMeter.read(doc, 'U1.v').value;
  LabEngineering.at(doc, 'V4').value = 1.75;
  near(before, 1.65 + 0.01 * 80, 0.003);
  near(LabMeter.read(doc, 'U1.v').value - before, 0.1, 0.001);
});

test('第 76 课更换负载后从限流区回到低压降导通区', () => {
  const doc = structuredClone(LabKits.get(76).doc);
  assert.match(example(76).review, /5 Ω.*2\.5 V.*20 Ω/);
  near(LabMeter.read(doc, 'R1.v').value, 5 * 0.5, 1e-5);
  LabEngineering.at(doc, 'R1').value = 20;
  near(LabMeter.read(doc, 'R1.v').value, 5 * 20 / (20 + 0.08), 1e-5);
});

test('第 90 课每半周计数四次，整周期需要八个时钟周期', () => {
  const doc = LabKits.get(90).doc;
  assert.match(example(90).review, /4 kHz.*500 Hz/);
  near(LabMeter.read(doc, 'U1.v.freq').value, 4000 / 8, 1);
});

test('第 104 课在门极脉冲内和撤去后取样，只有原负载能维持导通', () => {
  const doc = structuredClone(LabKits.get(104).doc);
  assert.match(example(104).measure, /0\.1 ms.*1 ms/);
  assert.ok(LabMeter.read(doc, 'V2.v.at0.1m').value > 1);
  near(LabMeter.read(doc, 'V2.v.at1m').value, 0, 1e-6);
  for (const load of [100, 1000]) {
    LabEngineering.at(doc, 'RL').value = load;
    const on = (5 - 1) / (load + 0.08);
    near(LabMeter.read(doc, 'U1.i.at0.1m').value, on, 1e-6);
    near(LabMeter.read(doc, 'U1.i.at1m').value, on > 0.01 ? on : 0, 1e-6);
  }
});

test('第 119 课释放时刻由 RC 充电和监控器确认延时相加得到', () => {
  const doc = LabKits.get(119).doc;
  const thresholdTime = -100 * 10e-6 * Math.log(1 - 2.9 / 3.3);
  const release = thresholdTime + 0.001;
  assert.ok(example(119).review.includes((release * 1000).toFixed(1) + ' ms'));
  near(LabMeter.read(doc, 'U1.v.t70').value, release, 2 * doc.base / 120);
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
