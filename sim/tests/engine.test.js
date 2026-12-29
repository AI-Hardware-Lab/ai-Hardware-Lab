'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../engine.js');
const {create} = globalThis.CircuitEngine;

// 每个字符串是一组等电位的引脚。刻意使用链式连线以覆盖传递合并。
const part = (id, type, value, props) => ({id, type, value, ...props});
const ground = part('G', 'ground');
function build(parts, ...nets) {
  const wires = [];
  for (const net of nets) {
    const pins = net.split(' ');
    for (let i = 1; i < pins.length; i++) wires.push({from: pins[i - 1], to: pins[i]});
  }
  return create({parts, wires});
}
function series(source, r, load) {
  return build([source, part('R', 'resistor', r), load, ground],
    'V:0 R:0', 'R:1 X:0', 'X:1 G:0 V:1');
}
function near(value, wanted, epsilon = 1e-10) {
  assert.ok(Math.abs(value - wanted) <= epsilon, value + ' ≠ ' + wanted + ' ± ' + epsilon);
}

test('分压、多个共地符号、连接点电位及被动符号约定', () => {
  const sim = build([
    part('V', 'dc', 12), part('A', 'resistor', 1000), part('B', 'resistor', 2000),
    part('J', 'junction'), part('G2', 'ground'), ground
  ], 'V:0 A:0', 'A:1 J:0 B:0', 'B:1 G2:0', 'G:0 V:1');
  const {time, readings: s} = sim.step(1e-3);
  near(time, 1e-3);
  near(s.J.v, 8);
  near(s.G2.v, 0);
  near(s.A.a, 12);
  near(s.A.b, 8);
  near(s.A.v, 4);
  near(s.V.i, -0.004);
  near(s.B.i, 0.004);
  near(s.A.i * s.A.v + s.B.i * s.B.v + s.V.i * s.V.v, 0);
});

test('理想电流源正向从引脚 0 到引脚 1', () => {
  const s = build([ground, part('I', 'current', 0.02), part('R', 'lamp', 50)],
    'I:0 R:1 G:0', 'R:0 I:1').step(1e-5).readings;
  near(s.R.v, 1);
  near(s.I.i, 0.02);
  near(s.I.v, -1);
});

test('开关断开及闭合时电流与端电压', () => {
  for (const closed of [false, true]) {
    const s = series(part('V', 'dc', 5), 1000, part('X', 'switch', 0, {closed})).step(1e-5).readings;
    near(s.X.v, closed ? 0 : 5);
    near(s.X.i, closed ? 0.005 : 0);
    near(s.V.i, -s.X.i);
  }
});

test('悬空放置的元件和孤立子电路不扰动已接地电路', () => {
  const sim = build([
    part('V', 'dc', 3), part('A', 'resistor', 1000), ground, part('D', 'led'),
    part('B', 'dc', 9), part('I', 'current', 10), part('C', 'capacitor', 1e-5)
  ], 'V:1 G:0 A:1', 'V:0 A:0', 'B:0 C:0', 'B:1 C:1');
  const s = sim.step(1e-5).readings;
  near(s.A.i, 0.003);
  for (const id of ['D', 'B', 'I', 'C']) assert.deepEqual(s[id], {v: 0, i: 0, a: 0, b: 0});
  assert.deepEqual(Object.keys(build([]).step(1e-6).readings), []);
});

test('RC 阶跃响应符合指数充电规律，运行间可改变时间步长', () => {
  const sim = series(part('V', 'dc', 5), 1000, part('X', 'capacitor', 1e-6));
  const first = sim.step(1e-5);
  const saved = first.readings.X.v;
  let state = first;
  while (state.time < 5e-3) {
    state = sim.step(state.time < 0.001 ? 1e-5 : 5e-6);
    const {X, R} = state.readings;
    near(X.v, 5 * (1 - Math.exp(-state.time / 1e-3)), 0.00025);
    near(X.i, R.i);
  }
  assert.equal(first.readings.X.v, saved);
});

test('正弦经过 RC 低通后的幅值、相位和偏置与解析解一致', () => {
  const f = 1000, amp = 3, dc = 0.5, omega = 2 * Math.PI * f, tau = 1e-4;
  const sim = series(part('V', 'sine', amp, {freq: f, offset: dc}), 1000, part('X', 'capacitor', 1e-7));
  const gain = 1 / Math.hypot(1, omega * tau);
  const lag = Math.atan(omega * tau);
  for (let n = 1; n <= 4000; n++) {
    const {time, readings} = sim.step(1e-6);
    near(time, n * 1e-6, 1e-17);
    near(readings.V.v, dc + amp * Math.sin(omega * time));
    if (n >= 3000) near(readings.X.v, dc + amp * gain * Math.sin(omega * time - lag), 1e-5);
  }
});

test('RL 电感电流满足阶跃响应，方向与负载一致', () => {
  const sim = series(part('V', 'dc', 10), 100, part('X', 'inductor', 0.1));
  for (let n = 0; n < 400; n++) {
    const {time, readings: s} = sim.step(1e-5);
    near(s.X.i, 0.1 * (1 - Math.exp(-time / 1e-3)), 5e-6);
    near(s.R.i, s.X.i);
    near(s.X.v + s.R.v, 10);
  }
});

test('串联 RLC 谐振附近的电阻电压与复阻抗计算一致', () => {
  const freq = 1600, omega = 2 * Math.PI * freq;
  const L = 0.01, R = 100, C = 1e-6, reactance = omega * L - 1 / (omega * C);
  const amp = 5 * R / Math.hypot(R, reactance), phase = Math.atan2(reactance, R);
  const sim = build([ground, part('V', 'sine', 5, {freq}), part('L', 'inductor', L),
    part('C', 'capacitor', C), part('R', 'resistor', R)],
    'V:0 L:0', 'L:1 C:0', 'C:1 R:0', 'R:1 G:0 V:1');
  for (let n = 1; n <= 5000; n++) {
    const {time, readings: s} = sim.step(1e-6);
    near(s.R.i, s.L.i);
    near(s.C.i, s.L.i);
    if (n >= 4000) near(s.R.v, amp * Math.sin(omega * time - phase), 0.0001);
  }
});

test('方波在半周期和整周期准确翻转，直连电容无持续数值振铃', () => {
  const sim = build([ground, part('V', 'square', 2, {freq: 1000, offset: 2}),
    part('C', 'capacitor', 1e-6)], 'V:0 C:0', 'V:1 C:1 G:0');
  for (let n = 1; n <= 1000; n++) {
    const {readings} = sim.step(1e-5);
    near(readings.C.v, Math.floor(n / 50) % 2 ? 0 : 4);
    if (n > 1 && n % 50) near(readings.C.i, 0);
  }
});

test('二极管和 LED 等效压降，反向截止', () => {
  for (const [type, knee, rd] of [['diode', 0.7, 1], ['led', 1.8, 3]]) {
    for (const v of [-5, 0, 0.6, 5]) {
      const sim = series(part('V', 'dc', v), 330, part('X', type));
      const {X, R} = sim.step(0.001).readings;
      near(X.i, Math.max(0, (v - knee) / (330 + rd)));
      near(X.v, v - R.v);
      near(R.i, X.i);
    }
  }
});

test('桥式整流在正负半周切换时均向负载正向供电', () => {
  const sim = build([ground, part('V', 'sine', 5, {freq: 50}), part('R', 'resistor', 1000),
    ...['A', 'B', 'C', 'D'].map(id => part(id, 'diode'))],
    'V:0 A:0 C:1', 'V:1 B:0 D:1', 'G:0 C:0 D:0 R:1', 'A:1 B:1 R:0');
  for (let n = 0; n < 400; n++) {
    const {V, R} = sim.step(1e-4).readings;
    near(R.i, Math.max(0, (Math.abs(V.v) - 1.4) / 1002), 2e-10);
  }
});

test('提示无参考点、回路冲突和断路电流源', () => {
  const v = part('V', 'dc', 5), r = part('R', 'resistor', 100);
  assert.throws(() => build([v, r], 'V:0 R:0', 'V:1 R:1'), /接地/);
  assert.throws(() => build([v, r, ground], 'V:0 R:0', 'V:1 R:1'), /接地/);
  assert.throws(() => build([v, ground], 'V:0 V:1 G:0'), /短路/);
  assert.throws(() => build([v, ground, part('E', 'dc', 8)], 'V:0 E:0', 'V:1 E:1 G:0'), /回路/);
  assert.throws(() => build([ground, part('I', 'current', 1)], 'G:0 I:0'), /闭合回路/);
});

test('拒绝无效参数、无效接线、重复编号和未知型号', () => {
  assert.throws(() => build([part('C', 'capacitor', 0)]), /大于零/);
  assert.throws(() => build([part('V', 'sine', 1, {freq: -1})]), /频率/);
  assert.throws(() => build([ground], 'G:0 G:1'), /端点/);
  assert.throws(() => build([ground, ground]), /重复/);
  assert.throws(() => build([part('X', 'unknown')]), /不支持/);
  const sim = build([]);
  for (const dt of [0, -1, NaN, Infinity]) assert.throws(() => sim.step(dt), /时间步长/);
});
