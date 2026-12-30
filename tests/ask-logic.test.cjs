'use strict';
// B-QA-01 纯逻辑离线回归：元件问答、同类/悬空边界与旧版档案读取。浏览器界面回归见 tests/ask-nav-ui.cjs。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('./load-track.cjs');
require('../polaris/edge.js');
require('../concepts');
require('../mentor');

const A = LabMentor;
const kit = n => LabKits.get(n).doc;
const ask = (doc, selected, question, lesson) => A.answer({doc, selected, question, lesson});

test('离线问答覆盖 R1 分压/限流、C1、MOS、未知位号、同类多器件与悬空端子', () => {
  const d1 = kit(1);

  // R1 作为分压上臂：作用、改值预测、测量位置与引脚。
  const r1 = ask(d1, 'R1', 'R1 起什么作用', 1);
  assert.match(r1.role, /分压上臂/);
  assert.match(r1.line, /中点 1\.667 V/);
  assert.match(ask(d1, 'R1', '单独把 R1 从 10 kΩ 调到 20 kΩ，中点电压怎么变', 1).line, /电压降低/);
  assert.match(ask(d1, 'R1', 'R1 怎么测', 1).line, /地|中点/);
  const pin = ask(d1, 'R1', 'R1 的引脚接到哪里', 1);
  assert.equal(pin.pins.length, 2);
  assert.ok(pin.pins.some(row => /V1/.test(row.to)), JSON.stringify(pin.pins));

  // R1 作为 LED 串联限流电阻：换一张图后回答必须跟着接法变化。
  const led = kit(8);
  const limit = ask(led, 'R1', 'R1 起什么作用', 8);
  assert.match(limit.role, /LED 限流/);
  assert.match(limit.line, /限制正向电流/);
  assert.notEqual(limit.role, r1.role);

  // C1：按选中位号与直接问名称都要回答，且不自称已定位到不存在的位号。
  const rc = kit(4);
  assert.match(ask(rc, 'C1', 'C1 起什么作用', 4).role, /RC 低通|充放电/);
  const cap = A.answer({question: '电容有什么用'});
  assert.equal(cap.type, 'capacitor');
  assert.match(cap.line, /储能|电容/);
  assert.equal(cap.id || '', '');
  assert.equal(A.answer({doc:rc, question: 'C1 有什么用', lesson: 4}).id, 'C1');

  // MOS：按位号和按名称询问；所选 PMOS 的三个端子与当前连接可查。
  const pmos = kit(13);
  const m1 = ask(pmos, 'M1', 'M1 起什么作用', 13);
  assert.match(m1.title, /PMOS/);
  assert.equal(m1.pins.length, 3);
  assert.match(m1.line, /栅极|源极|沟道/);
  assert.match(A.answer({question: 'MOS 管工作原理'}).line, /栅极|源极/);

  // 未知位号：明确提示不存在，不返回其他元件的答案。
  const unknown = A.answer({doc: d1, question: 'R99 怎么测', lesson: 1});
  assert.match(unknown.error, /没有 R99/);
  assert.equal(unknown.id, undefined);

  // 同类多器件：按位号回答到具体器件；泛问名称时提示图中有多个同类元件。
  const generic = A.answer({doc: d1, question: '电阻起什么作用', lesson: 1});
  assert.match(generic.note, /多个同类元件/);
  assert.ok(!generic.pins?.length);
  const many = kit(28);
  const r3 = ask(many, 'R3', 'R3 起什么作用', 28);
  assert.equal(r3.id, 'R3');
  assert.match(r3.line, /^R3 在分压器的上臂/);
  assert.equal(r3.pins.length, 2);

  // 悬空端子：拆掉 R1 的全部连线后，回答应标出接法尚未确认。
  const cut = structuredClone(d1);
  cut.wires = cut.wires.filter(wire => !wire.from.startsWith('R1:') && !wire.to.startsWith('R1:'));
  const loose = ask(cut, 'R1', 'R1 起什么作用', 1);
  assert.equal(loose.incomplete, true);
  assert.match(loose.role + ' ' + loose.line, /接法尚未确认|核对连接/);
});

test('提问、自测与对照不改写当前电路快照', () => {
  const d1 = kit(1);
  const before = JSON.stringify(d1);
  const m = ask(d1, 'R1', 'R1 起什么作用', 1);
  ask(d1, 'R2', '拆掉 R2 会怎样', 1);
  A.compare(d1, 'R1');
  A.quiz(m, d1, 1);
  assert.equal(JSON.stringify(d1), before);

  // 同一句换到另一张图，答案由当前接法决定而不是固定文案。
  assert.match(ask(d1, 'R1', 'R1 有什么作用', 1).role, /分压上臂/);
  assert.match(ask(kit(8), 'R1', 'R1 有什么作用', 8).role, /LED 限流/);
});

test('问答收藏、自测计数与提示计数经过日常清理仍保留', () => {
  const shelf = A.shelf(LabGrowth.blank());
  assert.equal(shelf.attempts, 0);
  assert.equal(shelf.correct, 0);
  assert.deepEqual(shelf.saved, []);

  const raw = {
    attempts: 9,
    correct: 6,
    saved: Array.from({length: 32}, (_, i) => ({
      date: '2026-12-30',
      title: 'R1 · 电阻',
      q: '第 ' + i + ' 次提问',
      answer: '副本对照回答 ' + i,
    })),
  };
  const clean = A.tidy(raw);
  assert.equal(clean.attempts, 9);
  assert.equal(clean.correct, 6);
  assert.equal(clean.saved.length, 30);
  assert.equal(clean.saved[0].q, '第 2 次提问');
  assert.equal(clean.saved.at(-1).q, '第 31 次提问');
  assert.equal(A.tidy({attempts: 2, correct: 8}).correct, 2);
});

test('旧版 v2 至 v6 合成档案可离线读取并保留笔记、进度与问答记录', () => {
  const labs = Array.from({length: 120}, (_, i) => ({name: '测试课 ' + (i + 1), fields: []}));
  const saved = [{date: '2026-12-29', title: 'R1 · 电阻', q: 'R1 起什么作用', answer: '分压上臂'}];
  for (const version of [2, 3, 4, 5, 6]) {
    const raw = JSON.stringify({
      format: 'PulseLab.study',
      version,
      date: '2026-12-30T00:00:00.000Z',
      lessons: {
        lastLesson: 39,
        0: {note: '旧版第 1 课笔记', done: true, current: 2},
        39: {note: '第 40 课笔记', done: true, current: 1},
      },
      book: {
        slots: {},
        progress: {'1': {build: true, guess: 1}},
        growth: {
          goal: 45,
          lessons: {'1': {done: 1, miss: 2}},
          path: {partCoach: {attempts: 7, correct: 5, saved}},
        },
      },
    });
    const parsed = LabPack.parse(raw, labs);
    assert.equal(parsed.lessons.lastLesson, 39, 'v' + version);
    assert.equal(parsed.lessons[0].note, '旧版第 1 课笔记');
    assert.equal(parsed.lessons[39].note, '第 40 课笔记');
    assert.equal(parsed.book.progress['1'].guess, 1);
    assert.equal(parsed.book.growth.goal, 45);
    assert.equal(parsed.book.growth.lessons['1'].miss, 2);
    assert.equal(parsed.book.growth.path.partCoach.attempts, 7);
    assert.equal(parsed.book.growth.path.partCoach.correct, 5);
    assert.deepEqual(parsed.book.growth.path.partCoach.saved, saved);

    // 再导出为当前 v6 并读回，内容不丢失。
    const round = LabPack.parse(LabPack.stringify(parsed.lessons, parsed.book), labs);
    assert.equal(round.book.growth.goal, 45);
    assert.deepEqual(round.book.growth.path.partCoach.saved, saved);
    assert.equal(round.lessons[39].note, '第 40 课笔记');
  }
  assert.throws(() => LabPack.parse(JSON.stringify({parts: []}), labs), /单个电路/);
  assert.throws(() => LabPack.parse(JSON.stringify({format: 'PulseLab.study', version: 99}), labs), /完整备份|旧版/);
});

const STEPS_FILE = path.join(__dirname, '..', 'sirius', 'content', 'learning-steps.json');

test('S-LEARN-01 学习目标与分步例子和题包对应，盲测课无示例', {
  skip: !fs.existsSync(STEPS_FILE) && '尚未合入 sirius/content/learning-steps.json',
}, () => {
  const steps = JSON.parse(fs.readFileSync(STEPS_FILE, 'utf8'));
  assert.deepEqual(steps.units.map(unit => unit.start), [1, 13, 25, 37, 49, 61, 73, 85, 97, 109]);
  assert.ok(steps.units.every(unit => typeof unit.goal === 'string' && unit.goal.trim()), '单元目标不能为空');

  const seen = new Set();
  for (const example of steps.examples) {
    const key = example.lesson + '/' + example.part;
    assert.ok(!seen.has(key), '重复的课号/位号例子：' + key);
    seen.add(key);
    assert.ok(example.lesson >= 1 && example.lesson <= 120, '课号越界：' + example.lesson);
    assert.ok(example.lesson !== 59 && example.lesson !== 60, '盲测课不应包含分步例子：' + example.lesson);
    for (const field of ['predict', 'measure', 'review']) {
      assert.ok(typeof example[field] === 'string' && example[field].trim(), key + ' 缺少 ' + field);
    }
    const doc = LabKits.get(example.lesson).doc;
    assert.ok(doc.parts.some(part => part.id === example.part), key + ' 在题包中不存在该位号');
  }
  for (let lesson = 1; lesson <= 120; lesson++) {
    if (lesson === 59 || lesson === 60) continue;
    assert.ok(steps.examples.some(item => item.lesson === lesson), '非盲测课缺少分步例子：' + lesson);
  }
});
