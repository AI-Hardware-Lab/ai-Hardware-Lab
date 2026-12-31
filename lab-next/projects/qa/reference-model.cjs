'use strict';

// B-LIB-01 工程项目库独立 QA 参照模型（玉衡 ALIOTH）
// 依据 #40 中北辰与天狼确认的 D1 4～20 mA 改版口径独立复算：
//   - 教学仿真：理想电流源、零负载效应、0～3.30 V 理想 ADC、12 位端点码 0～4095 四舍五入
//   - 不引用候选实现；所有预期来自欧姆定律、端点量化与两条标定点的线性换算
//   - 仅用于本题验收，不代表实板或工业认证

const VREF = 3.30;
const ADC_MIN = 0;
const ADC_MAX = 4095;
const R_150 = 150;
const R_250 = 250;
const NOMINAL_MIN_MA = 4;
const NOMINAL_MAX_MA = 20;
const ERROR_LIMIT_MA = 0.05;
const EPS = 1e-9;

// 4～20 mA 流过采样电阻产生的电压（mA × Ω / 1000 = V）
function loopVoltage(currentMa, resistorOhm) {
  return (currentMa * resistorOhm) / 1000;
}

// 0～VREF 理想 ADC：端点码 0～4095，四舍五入（半码向上）；超过 VREF 的输入钳在满码，是否超量程由 sample() 标记
// 以毫伏为单位做乘法再除，避免先算 V/VREF 再乘 4095 时半码被二进制浮点压到 .4999…（如 10.12 mA × 250 Ω = 2.53 V，
// 2.53 / 3.30 × 4095 精确值 3139.5，旧写法得 3139.4999999999995 而误舍为 3139；毫伏式 2530 × 4095 / 3300 = 3139.5 → 3140）
function quantize(voltageV) {
  if (voltageV <= 0) return ADC_MIN;
  if (voltageV > VREF + EPS) return ADC_MAX;
  const millivolts = voltageV * 1000;
  const scaled = (millivolts * ADC_MAX) / (VREF * 1000);
  return Math.max(ADC_MIN, Math.min(ADC_MAX, Math.floor(scaled + 0.5)));
}

// 单个采样点：保留电压、原始码与显式状态
// status:
//   over-range         电压超过 3.30 V，ADC 饱和，原始码钳在 4095，必须按饱和/超量程标记
//   open-circuit        回路电流为 0 mA（断线/开路），原始码 0；不得与 4 mA 有效下限混同
//   below-lower-limit   0 mA < I < 4 mA，低于 4～20 mA 有效下限，不当作有效读数
//   valid               4 mA ≤ I ≤ 20 mA 且未超量程
//   above-nominal       I > 20 mA 但采样电阻压降仍未超过 3.30 V（ADC 未饱和，超出标称上限）
function sample(currentMa, resistorOhm = R_150) {
  const voltageV = loopVoltage(currentMa, resistorOhm);
  const overRange = voltageV > VREF + EPS;
  const code = overRange ? ADC_MAX : quantize(voltageV);

  let status;
  if (overRange) status = 'over-range';
  else if (currentMa <= 0) status = 'open-circuit';
  else if (currentMa < NOMINAL_MIN_MA - EPS) status = 'below-lower-limit';
  else if (currentMa <= NOMINAL_MAX_MA + EPS) status = 'valid';
  else status = 'above-nominal';

  return {
    currentMa,
    resistorOhm,
    voltageV,
    code,
    saturated: overRange,
    overRange,
    status,
  };
}

// 原始码按标称 150 Ω 与 3.30 V 满量程回算电流（mA）
function codeToVoltage(code) {
  return (code / ADC_MAX) * VREF;
}

function codeToCurrentMa(code, resistorOhm = R_150) {
  return (codeToVoltage(code) / resistorOhm) * 1000;
}

// 两点标定：只用低点（4 mA）与高点（20 mA）的电流和收到的原始码求线性换算
function twoPointCalibrate(low, high) {
  const spanCode = high.code - low.code;
  if (spanCode === 0) throw new Error('标定两点原始码相同，无法换算');
  const gain = (high.currentMa - low.currentMa) / spanCode;
  const offset = low.currentMa - gain * low.code;
  return {
    gain,
    offset,
    apply(code) {
      return offset + gain * code;
    },
  };
}

// 发送端一帧：序号、原始码、采样状态与饱和标记（远端只凭帧内字段判断，不读取本地电流）
function createFrame(seq, currentMa, resistorOhm = R_150) {
  const point = sample(currentMa, resistorOhm);
  return {
    seq,
    code: point.code,
    status: point.status,
    saturated: point.saturated,
  };
}

// 远端接收状态机（独立验收约定，供浏览器联验对照）：
//   - 序号从 firstSeq（默认 1）起逐一到达才算正常；
//   - timeout() 表示等待下一帧超时：保留 lastGood 但标为 stale，current 置空，旧值不得冒充新样本；
//   - 收到跳号帧时记录缺口 missing，缺失序号留空，不用旧值补齐；新帧按自身序号接收；
//   - 重复帧不刷新状态（即使处于 stale，重复旧帧也不能把旧值复活为新样本）；
//   - 更旧序号的迟到帧直接拒绝，不覆盖当前值。
function createReceiver({ firstSeq = 1 } = {}) {
  let expectedSeq = firstSeq;
  let lastGood = null;
  let state = 'empty'; // empty | fresh | stale
  let missing = [];
  let gaps = [];
  let lostCount = 0;
  let duplicates = 0;
  let rejectedOld = 0;
  let acceptedSeqs = [];
  let transition = null;

  function snapshot() {
    return {
      state,
      stale: state === 'stale',
      expectedSeq,
      current: state === 'fresh' ? { ...lastGood } : null,
      lastGood: lastGood ? { ...lastGood } : null,
      missing: missing.slice(),
      gaps: gaps.map((gap) => ({ ...gap, missing: gap.missing.slice() })),
      lostCount,
      duplicates,
      rejectedOld,
      acceptedSeqs: acceptedSeqs.slice(),
      transition: transition ? { ...transition } : null,
    };
  }

  function deliver(input) {
    const frame = {
      seq: input.seq,
      code: input.code,
      status: input.status,
      saturated: Boolean(input.saturated),
    };

    if (lastGood && frame.seq === lastGood.seq) {
      duplicates += 1;
      transition = { type: 'duplicate', seq: frame.seq };
      return { accepted: false, reason: 'duplicate', gap: false, snapshot: snapshot() };
    }

    if (frame.seq < expectedSeq) {
      rejectedOld += 1;
      transition = { type: 'old', seq: frame.seq };
      return { accepted: false, reason: 'old', gap: false, snapshot: snapshot() };
    }

    if (frame.seq > expectedSeq) {
      const lost = [];
      for (let seq = expectedSeq; seq < frame.seq; seq += 1) lost.push(seq);
      const previous = lastGood ? { ...lastGood } : null;
      gaps.push({
        afterSeq: previous ? previous.seq : null,
        beforeSeq: frame.seq,
        missing: lost,
        heldStaleSeq: previous ? previous.seq : null,
      });
      missing = lost;
      lostCount += lost.length;
      lastGood = frame;
      expectedSeq = frame.seq + 1;
      state = 'fresh';
      acceptedSeqs.push(frame.seq);
      transition = { type: 'gap', missing: lost.slice(), previousMarkedStale: Boolean(previous) };
      return {
        accepted: true,
        gap: true,
        missing: lost.slice(),
        previousMarkedStale: Boolean(previous),
        frame: { ...frame },
        snapshot: snapshot(),
      };
    }

    lastGood = frame;
    expectedSeq = frame.seq + 1;
    state = 'fresh';
    missing = [];
    acceptedSeqs.push(frame.seq);
    transition = { type: 'fresh', seq: frame.seq };
    return { accepted: true, gap: false, frame: { ...frame }, snapshot: snapshot() };
  }

  function timeout() {
    if (state === 'fresh' && lastGood) {
      state = 'stale';
      transition = { type: 'timeout', awaitingSeq: expectedSeq, heldSeq: lastGood.seq };
    }
    return snapshot();
  }

  return { deliver, timeout, snapshot };
}

// 把接收状态归并为可展示类别，保证旧数据、断线、超量程三类互不混淆
// 返回：no-data | old-data | open-circuit | over-range | below-lower-limit | above-nominal | valid
function observe(snapshot) {
  if (!snapshot || snapshot.state === 'empty' || !snapshot.lastGood) return 'no-data';
  if (snapshot.state === 'stale') return 'old-data';
  if (!snapshot.current) return 'no-data';
  return snapshot.current.status;
}

module.exports = {
  VREF,
  ADC_MIN,
  ADC_MAX,
  R_150,
  R_250,
  NOMINAL_MIN_MA,
  NOMINAL_MAX_MA,
  ERROR_LIMIT_MA,
  loopVoltage,
  quantize,
  sample,
  codeToVoltage,
  codeToCurrentMa,
  twoPointCalibrate,
  createFrame,
  createReceiver,
  observe,
};
