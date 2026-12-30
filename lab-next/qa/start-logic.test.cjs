'use strict';
// B-START-01 独立复算与验收向量（不依赖样章实现）。
// 运行：node --test lab-next/qa/start-logic.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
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
