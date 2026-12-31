'use strict';
// B-START-01 独立复算与验收向量（不依赖样章实现）。
// 运行：node --test lab-next/qa/start-logic.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('./reference-model.cjs');

const closeTo = (actual, expected, digits = 6) => {
  assert.ok(Math.abs(actual - expected) < 0.5 * 10 ** -digits,
    '期望 ' + expected + '，实际 ' + actual);
};

test('2.6 光敏分压标定点：亮 2.20 V、暗 1.10 V、中点 1.60 V 与 10.625 kΩ 上臂', () => {
  // 手算：亮 3.3 × 10 / (5 + 10) = 2.20 V；暗 3.3 × 10 / (20 + 10) = 1.10 V。
  closeTo(M.dividerVoltage({rUp: 5000}), 2.20);
  closeTo(M.dividerVoltage({rUp: 20000}), 1.10);
  // 1.60 V 时上臂 = 10 kΩ × (3.3 − 1.6) / 1.6 = 10.625 kΩ。
  closeTo(M.rUpForVoltage(1.60), 10625, 6);
  closeTo(M.dividerVoltage({rUp: M.rUpForVoltage(1.60)}), 1.60);
  // 两端都在门限外侧：亮 2.20 V 应关灯，暗 1.10 V 应开灯。
  assert.equal(M.nextLampState('off', 2.20), 'off');
  assert.equal(M.nextLampState('off', 1.10), 'on');
});

test('2.6 门限等号与未舍入判定：1.40 V 开、1.80 V 关，1.396/1.404 不同判', () => {
  // 精确门限对应的上臂：1.40 V → 13.5714286 kΩ；1.80 V → 8.3333333 kΩ。
  closeTo(M.rUpForVoltage(1.40), 13571.428571, 5);
  closeTo(M.rUpForVoltage(1.80), 8333.333333, 5);

  // 等号归“开/关”：不因前一状态而保持。
  assert.equal(M.nextLampState('off', 1.40), 'on');
  assert.equal(M.nextLampState('on', 1.40), 'on');
  assert.equal(M.nextLampState('on', 1.80), 'off');
  assert.equal(M.nextLampState('off', 1.80), 'off');
  assert.equal(M.nextLampState('off', M.dividerVoltage({rUp: M.rUpForVoltage(1.40)})), 'on');
  assert.equal(M.nextLampState('on', M.dividerVoltage({rUp: M.rUpForVoltage(1.80)})), 'off');

  // 1.404 V 与 1.396 V 显示到两位小数都会四舍五入成 1.40 V，但输入侧未舍入值不同：
  // 1.404 落在回差带内（保持关），1.396 已越过下降门限（开）。
  assert.equal(M.nextLampState('off', 1.404), 'off');
  assert.equal(M.nextLampState('off', 1.396), 'on');
  assert.equal(M.nextLampState('on', 1.796), 'on');
  assert.equal(M.nextLampState('on', 1.804), 'off');
});

test('2.6 毫伏整数判定（北辰 #35 确认）：1400 开、1800 关、1600 保持', () => {
  // 从默认灭出发的判别序列：1404 仍灭 → 1396 点亮 → 返回 1404 保持亮。
  assert.equal(M.nextLampStateMv('off', 1404), 'off');
  assert.equal(M.nextLampStateMv('off', 1396), 'on');
  assert.equal(M.nextLampStateMv('on', 1404), 'on');
  // 等号：1400 归开、1800 归关，与初态无关。
  assert.equal(M.nextLampStateMv('off', 1400), 'on');
  assert.equal(M.nextLampStateMv('on', 1400), 'on');
  assert.equal(M.nextLampStateMv('on', 1800), 'off');
  assert.equal(M.nextLampStateMv('off', 1800), 'off');
  // 重做回到 1600 mV：默认灭；相同电压初始亮对照保持亮；“调到 1600 mV 并记录”不重置。
  assert.equal(M.nextLampStateMv('off', 1600), 'off');
  assert.equal(M.nextLampStateMv('on', 1600), 'on');
  assert.equal(M.nextLampStateMv('on', 2200), 'off');
  assert.equal(M.nextLampStateMv('off', 1100), 'on');
  // 判定必须使用整数 mV 输入，不接受已舍入的浮点近似。
  assert.throws(() => M.nextLampStateMv('off', 1400.4), /integer mV/);
});

test('2.6 两种初态与两条回到 1.60 V 的路径终值相同、灯态不同', () => {
  // 上电直接位于 1.60 V：默认灭；若提供“初始亮”对照，则保持亮。
  assert.equal(M.nextLampState('off', 1.60), 'off');
  assert.equal(M.nextLampState('on', 1.60), 'on');
  // 亮侧 2.20 V（已关）向下回到 1.60 V：未越过 1.40 V，保持关。
  let off = M.nextLampState('off', M.REFERENCE.bright.vout);
  off = M.nextLampState(off, M.REFERENCE.mid.vout);
  assert.equal(off, 'off');
  // 暗侧 1.10 V（已开）向上回到 1.60 V：未越过 1.80 V，保持开。
  let on = M.nextLampState('off', M.REFERENCE.dark.vout);
  on = M.nextLampState(on, M.REFERENCE.mid.vout);
  assert.equal(on, 'on');
  // 最终采样都是 1.60 V，不应因“回到同一电压”被重置。
  closeTo(M.dividerVoltage({rUp: M.REFERENCE.mid.rUp}), 1.60);
});

test('2.6 反复移动、边界往返与重置的期望序列', () => {
  const steps = [
    [1.60, 'off', 'off'], // 默认初态
    [1.10, 'off', 'on'],
    [1.60, 'on', 'on'],
    [1.80, 'on', 'off'],
    [1.60, 'off', 'off'],
    [1.396, 'off', 'on'],
    [1.404, 'on', 'on'],
    [1.796, 'on', 'on'],
    [1.804, 'on', 'off'],
    [1.40, 'off', 'on'],
    [1.60, 'on', 'on'],
    [2.20, 'on', 'off'],
    [1.60, 'off', 'off'],
  ];
  for (const [vout, prev, expected] of steps) {
    assert.equal(M.nextLampState(prev, vout), expected, vout + ' V / prev=' + prev);
  }
  // 重置：回到初始默认灭；若带初始亮对照则回到亮。
  assert.equal(M.nextLampState('off', 1.60), 'off');
  assert.equal(M.nextLampState('on', 1.60), 'on');
});

test('1.1 认识电阻 · 接回回线题设复算（北辰 #35 确认）：3.94 mA、R1 压降 1.30 V、导线 0 V', () => {
  // 3.30 V = I × 330 Ω + 2.00 V → I = 1.30 / 330 ≈ 3.939 mA（界面显示约 3.94 mA），R1 压降 1.30 V。
  assert.ok(Math.abs(M.REFERENCE.loop.current - 0.003939393939) < 1e-9);
  assert.ok(Math.abs(M.REFERENCE.loop.current * 1000 - 3.94) < 0.005);
  assert.ok(Math.abs(M.REFERENCE.loop.resistorDrop - 1.30) < 1e-9);
  assert.equal(M.LOOP_VCC, 3.30);
  assert.equal(M.LOOP_R, 330);
  assert.equal(M.LOOP_LED_DROP, 2.00);

  // 表笔“红减黑”：量理想导线为 0 V；量 R1 为 +1.30 V 或（对调后）−1.30 V；对调只变号。
  assert.equal(M.swapMeterLeads(0), 0);
  assert.ok(Math.abs(M.swapMeterLeads(1.30) + 1.30) < 1e-9);
  assert.ok(Math.abs(M.swapMeterLeads(-1.30) - 1.30) < 1e-9);
  assert.ok(Math.abs(M.swapMeterLeads(1.30) - (-M.REFERENCE.loop.resistorDrop)) < 1e-9);

  // 候选 A 接回正端：回路两端同为 3.30 V，等势 → 无电流、灯灭；候选 B 接回负端 → 正常电流。
  assert.equal(M.loopCurrent({vcc: 0}), 0, '两端等势时电流应为 0');
  assert.ok(M.loopCurrent({vcc: 3.30}) > 0.0039);
});

test('1.1 表笔对调：理想导线仍 0，限流电阻只变号且幅值不变', () => {
  // 同一理想导线两端压降为 0，表笔方向不影响结果。
  assert.equal(M.swapMeterLeads(0), 0);
  assert.equal(Object.is(M.swapMeterLeads(0), -0), false, '不应把 -0 当成有效读数展示');
  // 题设预置探头电流下，电阻压降遵循欧姆定律；对调表笔只变号，再对调复原。
  for (const [current, resistance] of [[0.008, 220], [0.005, 330], [0.012, 100]]) {
    const drop = M.resistorDrop(current, resistance);
    assert.ok(drop > 0);
    assert.equal(M.swapMeterLeads(drop), -drop);
    closeTo(M.swapMeterLeads(M.swapMeterLeads(drop)), drop);
    assert.equal(Math.abs(M.swapMeterLeads(drop)), Math.abs(drop));
  }
  assert.equal(M.swapMeterLeads(0.220), -0.220);
  assert.equal(M.swapMeterLeads(-0.220), 0.220);
});

const CURRICULUM = path.join(__dirname, '..', 'curriculum.md');

test('目录规划（curriculum.md）包含 RS-485、CAN 的原理图/操作、4.5 布线与 5.5 故障任务', {
  skip: !fs.existsSync(CURRICULUM) && '尚未合入 lab-next/curriculum.md（P-START-01 样章）',
}, () => {
  const md = fs.readFileSync(CURRICULUM, 'utf8');
  assert.match(md, /\|\s*小节\s*\|\s*原理图和操作\s*\|\s*在 4\.5 看布局布线\s*\|\s*在 5\.5 排故\s*\|/,
    '通信专题表头应同时覆盖原理图和操作、4.5 布局布线、5.5 排故');
  const rs485 = md.split(/\r?\n/).find(line => /^\|\s*3\.5 B\b/.test(line));
  const can = md.split(/\r?\n/).find(line => /^\|\s*3\.5 C\b/.test(line));
  assert.ok(rs485 && /RS-485/.test(rs485), '缺少 3.5 B · RS-485 行');
  assert.ok(can && /\bCAN\b/.test(can), '缺少 3.5 C · CAN 行');
  // 每行应有 4 列非空内容（小节、原理图/操作、4.5 布线、5.5 排故）。
  for (const [name, row] of [['RS-485', rs485], ['CAN', can]]) {
    const cells = row.split('|').slice(1, -1).map(cell => cell.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim());
    assert.equal(cells.length, 4, name + ' 行应有 4 列：' + row);
    assert.ok(cells.every(Boolean), name + ' 行存在空列：' + row);
  }
  // 4.5 布线与 5.5 排故段落也要落到这两个主题上。
  assert.match(md, /4\.5[\s\S]{0,600}RS-485[\s\S]{0,80}CAN/, '4.5 布线段落应包含 RS-485 与 CAN');
  assert.match(md, /5\.5[\s\S]{0,260}RS-485[\s\S]{0,80}CAN/, '5.5 排故应包含 RS-485 方向控制与 CAN 应答');
});
