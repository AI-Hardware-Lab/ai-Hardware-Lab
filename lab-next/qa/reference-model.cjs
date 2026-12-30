'use strict';
// B-START-01 独立参照模型（玉衡 ALIOTH）。
// 只用于验收预期与独立复算，不引用 lab-next 实现里的任何公式或函数。
// 题设来自 #33 / #35 / #37：
//   3.3 V -> 光敏电阻（上臂） -> 采样点 -> 10 kΩ（下臂） -> 地；
//   亮：上臂 5 kΩ；暗：上臂 20 kΩ；教学约定：采样 <= 1.40 V 开灯，>= 1.80 V 关灯，中间保持上一状态。
// 如 #35/#37 最终确认的口径与此不同，只改这份参照模型和对应向量。

const VCC = 3.3;
const R_DOWN = 10000;
const R_BRIGHT = 5000;
const R_DARK = 20000;
const ON_AT = 1.40;
const OFF_AT = 1.80;
const MID_SAMPLE = 1.60;

// 串联分压：I = Vcc / (Rup + Rdown)，采样点对地电压 Vout = I * Rdown。
function dividerVoltage({vcc = VCC, rUp, rDown = R_DOWN} = {}) {
  if (![vcc, rUp, rDown].every(Number.isFinite) || rUp < 0 || rDown <= 0 || vcc <= 0) {
    throw new RangeError('invalid divider parameters');
  }
  return vcc * rDown / (rUp + rDown);
}

// 给定目标采样电压，反求上臂阻值：Rup = Rdown * (Vcc - Vout) / Vout。
function rUpForVoltage(vout, {vcc = VCC, rDown = R_DOWN} = {}) {
  if (!Number.isFinite(vout) || vout <= 0 || vout >= vcc) throw new RangeError('vout out of range');
  return rDown * (vcc - vout) / vout;
}

// 回差状态机：先判门限，再保持。等号归入“开/关”一侧，不依赖显示舍入值。
function nextLampState(prev, vout, {onAt = ON_AT, offAt = OFF_AT} = {}) {
  if (prev !== 'on' && prev !== 'off') throw new RangeError('prev must be on/off');
  if (!Number.isFinite(vout)) throw new RangeError('vout must be finite');
  if (vout <= onAt) return 'on';
  if (vout >= offAt) return 'off';
  return prev;
}

function lampAfterResistor(prev, rUp, options = {}) {
  return nextLampState(prev, dividerVoltage({...options, rUp}), options);
}

// 表笔对调：同一电阻的读数变号；理想导线两端在两种接法下都为 0。
function swapMeterLeads(reading) {
  if (!Number.isFinite(reading)) throw new RangeError('reading must be finite');
  return reading === 0 ? 0 : -reading;
}

// 1.1 预置探头电流下，限流电阻两端压降的大小（只用于核对对调表笔只变号、理想导线仍为 0）。
function resistorDrop(current, resistance) {
  if (![current, resistance].every(Number.isFinite) || resistance < 0) throw new RangeError('invalid current/resistance');
  return current * resistance;
}

// 关键标定量（供测试与 UI 验收引用）。
const REFERENCE = Object.freeze({
  VCC,
  R_DOWN,
  R_BRIGHT,
  R_DARK,
  ON_AT,
  OFF_AT,
  MID_SAMPLE,
  bright: Object.freeze({rUp: R_BRIGHT, vout: dividerVoltage({rUp: R_BRIGHT})}),
  dark: Object.freeze({rUp: R_DARK, vout: dividerVoltage({rUp: R_DARK})}),
  mid: Object.freeze({rUp: rUpForVoltage(MID_SAMPLE), vout: MID_SAMPLE}),
  onThreshold: Object.freeze({rUp: rUpForVoltage(ON_AT), vout: ON_AT}),
  offThreshold: Object.freeze({rUp: rUpForVoltage(OFF_AT), vout: OFF_AT}),
});

module.exports = {
  VCC, R_DOWN, R_BRIGHT, R_DARK, ON_AT, OFF_AT, MID_SAMPLE,
  dividerVoltage, rUpForVoltage, nextLampState, lampAfterResistor,
  swapMeterLeads, resistorDrop, REFERENCE,
};
