'use strict';

// B-LIB-01 工程项目库独立离线验收（玉衡 ALIOTH）
// 运行：node --test lab-next/projects/qa/projects-logic.test.cjs
// 依据 #40 中北辰与天狼确认的 D1 改版口径，不引用候选实现；
// 仿真口径为理想电流源、零负载效应、0～3.30 V 理想 ADC、12 位端点码四舍五入。

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  VREF,
  ADC_MAX,
  R_150,
  R_250,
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
} = require('./reference-model.cjs');

function assertClose(actual, expected, tolerance, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message || '数值'} 期望 ${expected} ± ${tolerance}，实际 ${actual}`,
  );
}

test('四点电压：150 Ω 下 4/12/16/20 mA 对应 0.60/1.80/2.40/3.00 V', () => {
  const points = [
    [4, 0.6],
    [12, 1.8],
    [16, 2.4],
    [20, 3.0],
  ];
  for (const [currentMa, expectedV] of points) {
    assertClose(loopVoltage(currentMa, R_150), expectedV, 1e-12, `${currentMa} mA 电压`);
    const point = sample(currentMa, R_150);
    assertClose(point.voltageV, expectedV, 1e-12, `${currentMa} mA 采样电压`);
    assert.equal(point.status, 'valid');
    assert.equal(point.saturated, false);
    assert.equal(point.overRange, false);
    assert.ok(point.voltageV < VREF, '四点都应低于 3.30 V 满量程');
  }
});

test('四点原始码：12 位端点 0～4095 四舍五入为 745、2234、2978、3723', () => {
  const expected = [
    [4, 745, 744.5454545454545],
    [12, 2234, 2233.6363636363635],
    [16, 2978, 2978.181818181818],
    [20, 3723, 3722.7272727272725],
  ];
  for (const [currentMa, expectedCode, expectedScaled] of expected) {
    const voltageV = loopVoltage(currentMa, R_150);
    const scaled = (voltageV / VREF) * ADC_MAX;
    assertClose(scaled, expectedScaled, 1e-9, `${currentMa} mA 未舍入码`);
    assert.equal(sample(currentMa, R_150).code, expectedCode, `${currentMa} mA 原始码`);
    assert.equal(quantize(voltageV), expectedCode);
  }
  assert.deepEqual(
    [4, 12, 16, 20].map((currentMa) => sample(currentMa, R_150).code),
    [745, 2234, 2978, 3723],
  );
});

test('回算误差：四点原始码换算回电流，各点误差 ≤0.05 mA 且远小于限值', () => {
  const points = [
    [4, 745],
    [12, 2234],
    [16, 2978],
    [20, 3723],
  ];
  const errors = [];
  for (const [currentMa, code] of points) {
    const back = codeToCurrentMa(code, R_150);
    const error = back - currentMa;
    errors.push(error);
    assert.ok(
      Math.abs(error) <= ERROR_LIMIT_MA,
      `${currentMa} mA 回算 ${back} mA 超出 ±${ERROR_LIMIT_MA} mA`,
    );
    assert.ok(Math.abs(error) < 0.005, `${currentMa} mA 理想量化误差应远小于限值`);
  }
  assert.deepEqual(errors.map((value) => Math.round(value * 1e6) / 1e6), [0.002442, 0.001954, -0.000977, 0.001465]);
  assertClose(codeToVoltage(745), 0.6003663003663004, 1e-12);
});

test('标定与盲验：仅用 4/20 mA 标定，12/16 mA 盲验误差均 ≤0.05 mA', () => {
  const low = sample(4, R_150);
  const high = sample(20, R_150);
  const calibration = twoPointCalibrate(
    { currentMa: 4, code: low.code },
    { currentMa: 20, code: high.code },
  );

  assertClose(calibration.apply(low.code), 4, 1e-9, '标定点 4 mA');
  assertClose(calibration.apply(high.code), 20, 1e-9, '标定点 20 mA');

  const blind = [
    [12, 2234],
    [16, 2978],
  ];
  for (const [currentMa, expectedCode] of blind) {
    const point = sample(currentMa, R_150);
    assert.equal(point.code, expectedCode, `${currentMa} mA 盲验原始码`);
    const predicted = calibration.apply(point.code);
    assert.ok(
      Math.abs(predicted - currentMa) <= ERROR_LIMIT_MA,
      `${currentMa} mA 两点标定预测 ${predicted} mA 超出 ±${ERROR_LIMIT_MA} mA`,
    );
    const nominal = codeToCurrentMa(point.code, R_150);
    assert.ok(Math.abs(nominal - currentMa) <= ERROR_LIMIT_MA);
  }

  assertClose(calibration.apply(2978), 15.997314, 1e-5, '16 mA 两点标定预测值');
  assert.throws(
    () => twoPointCalibrate({ currentMa: 4, code: 745 }, { currentMa: 20, code: 745 }),
    /原始码相同/,
  );
});

test('超量程旧图：250 Ω 下 4/12 mA 貌似正常，16/20 mA 超 3.30 V 按饱和标记', () => {
  const at4 = sample(4, R_250);
  assertClose(at4.voltageV, 1.0, 1e-12);
  assert.equal(at4.code, 1241);
  assert.equal(at4.status, 'valid');
  assert.equal(at4.saturated, false);

  const at12 = sample(12, R_250);
  assertClose(at12.voltageV, 3.0, 1e-12);
  assert.equal(at12.code, 3723);
  assert.equal(at12.status, 'valid');
  assert.equal(at12.saturated, false);

  const at16 = sample(16, R_250);
  assertClose(at16.voltageV, 4.0, 1e-12);
  assert.equal(at16.code, ADC_MAX);
  assert.equal(at16.overRange, true);
  assert.equal(at16.saturated, true);
  assert.equal(at16.status, 'over-range');

  const at20 = sample(20, R_250);
  assertClose(at20.voltageV, 5.0, 1e-12);
  assert.equal(at20.code, ADC_MAX);
  assert.equal(at20.overRange, true);
  assert.equal(at20.saturated, true);
  assert.equal(at20.status, 'over-range');

  // 旧图 12 mA 的原始码 3723 与新图 20 mA 相同：只看原始码无法区分配置，必须结合采样电阻与系数
  assert.equal(at12.code, sample(20, R_150).code);
  assert.notEqual(at12.status, 'over-range');
  assert.equal(sample(20, R_150).status, 'valid');
  assert.equal(at16.status, sample(20, R_250).status);
  assert.notEqual(at4.status, at16.status);
});

test('超量程边界：150 Ω 下 22 mA 恰为 3.30 V 未饱和，22.1 mA 才超量程并按饱和标记', () => {
  const fullScale = sample(22, R_150);
  assertClose(fullScale.voltageV, 3.3, 1e-12);
  assert.equal(fullScale.code, ADC_MAX);
  assert.equal(fullScale.overRange, false);
  assert.equal(fullScale.saturated, false);
  assert.equal(fullScale.status, 'above-nominal');

  const over = sample(22.1, R_150);
  assertClose(over.voltageV, 3.315, 1e-12);
  assert.equal(over.code, ADC_MAX);
  assert.equal(over.overRange, true);
  assert.equal(over.saturated, true);
  assert.equal(over.status, 'over-range');

  // 20/21 mA 在 150 Ω 下仍在 ADC 量程内，但 21 mA 已超出 4～20 mA 标称上限
  assert.equal(sample(20, R_150).status, 'valid');
  const at21 = sample(21, R_150);
  assertClose(at21.voltageV, 3.15, 1e-12);
  assert.equal(at21.code, 3909);
  assert.equal(at21.overRange, false);
  assert.equal(at21.status, 'above-nominal');

  // 满量程码 4095 可能是 22 mA 的边界，也可能是超量程饱和；两者靠饱和标记区分
  assert.equal(fullScale.code, over.code);
  assert.notEqual(fullScale.saturated, over.saturated);
  assert.notEqual(fullScale.status, over.status);

  const oldFullScale = sample(13.2, R_250);
  assertClose(oldFullScale.voltageV, 3.3, 1e-12);
  assert.equal(oldFullScale.code, ADC_MAX);
  assert.equal(oldFullScale.saturated, false);
  assert.equal(oldFullScale.status, 'valid');
});

test('断线与有效下限：4 mA 有效读数与开路 0 mA 分开判断，0～4 mA 不冒充有效', () => {
  const at4 = sample(4, R_150);
  assert.equal(at4.code, 745);
  assertClose(at4.voltageV, 0.6, 1e-12);
  assert.equal(at4.status, 'valid');

  const open = sample(0, R_150);
  assert.equal(open.code, 0);
  assertClose(open.voltageV, 0, 1e-12);
  assert.equal(open.status, 'open-circuit');
  assert.equal(open.saturated, false);
  assert.notEqual(open.status, at4.status);
  assert.notEqual(open.code, at4.code);

  const openOld = sample(0, R_250);
  assert.equal(openOld.code, 0);
  assert.equal(openOld.status, 'open-circuit');

  for (const currentMa of [0.5, 3.5, 3.9]) {
    const low = sample(currentMa, R_150);
    assert.equal(low.status, 'below-lower-limit', `${currentMa} mA 应低于有效下限`);
    assert.notEqual(low.status, 'valid');
    assert.notEqual(low.status, 'open-circuit');
  }

  // 4 mA 下限在旧图 250 Ω 下同样得到有效读数，但开路仍是 0 V/0 码
  assert.equal(sample(4, R_250).status, 'valid');
  assert.equal(sample(3.99, R_150).status, 'below-lower-limit');
  assert.equal(sample(4, R_150).status, 'valid');
});

test('量化器边界：半 LSB 四舍五入、3.30 V 满码、超量程与负值钳位', () => {
  assert.equal(quantize(0), 0);
  assert.equal(quantize(-0.2), 0);
  assert.equal(quantize(0.0004), 0);
  assert.equal(quantize(0.00041), 1);
  assert.equal(quantize(0.6), 745);
  assert.equal(quantize(1.8), 2234);
  assert.equal(quantize(2.4), 2978);
  assert.equal(quantize(3.0), 3723);
  assert.equal(quantize(VREF), 4095);
  assert.equal(quantize(3.31), 4095);
  assert.equal(quantize(5.0), 4095);
});

test('半码向上：10.12 mA × 250 Ω = 2.53 V 得 3140，邻近点与 0～23 mA 全网格整数交叉核对一致', () => {
  // 北辰在 PR #43 comment 8229015130 复现：2.53 / 3.30 × 4095 精确为 3139.5，二进制浮点旧式误舍为 3139
  const half = sample(10.12, R_250);
  assertClose(half.voltageV, 2.53, 1e-12, '10.12 mA × 250 Ω 电压');
  assert.equal(half.code, 3140, '半码应向上取整到 3140');
  assert.equal(half.status, 'valid');
  assert.equal(quantize(2.53), 3140);
  // 邻近点：10.11 mA → 2.5275 V → 3136.26 → 3136；10.13 mA → 2.5325 V → 3142.60 → 3143
  assert.equal(sample(10.11, R_250).code, 3136);
  assert.equal(sample(10.13, R_250).code, 3143);
  assert.equal(sample(10.11, R_150).code, 1882);
  assert.equal(sample(10.12, R_150).code, 1884);
  assert.equal(sample(10.13, R_150).code, 1886);

  // 以 0.01 mA 为步长、两种电阻共 4602 组输入，对照整数式 U = round(I×100)×R、
  // code = min(4095, floor((2×U×4095 + 330000) / 660000))；该整数式只作本网格交叉核对，不用于任意输入
  let halfPoints = 0;
  for (const resistorOhm of [R_150, R_250]) {
    for (let step = 0; step <= 2300; step += 1) {
      const currentMa = step / 100;
      const u = Math.round(currentMa * 100) * resistorOhm;
      const numerator = 2 * u * ADC_MAX + 330000;
      const expectedCode = Math.min(ADC_MAX, Math.floor(numerator / 660000));
      const point = sample(currentMa, resistorOhm);
      assert.equal(point.code, expectedCode, `${currentMa} mA / ${resistorOhm} Ω 原始码`);
      if (numerator % 660000 === 330000) halfPoints += 1;
    }
  }
  assert.equal(halfPoints, 33, '网格内应覆盖 33 个恰为半码的输入，含 10.12 mA / 250 Ω');
});

test('丢帧：漏掉 seq 2 时识别序号缺口，旧值不填充缺失样本，本地与远端序号/原始码对齐', () => {
  const local = [
    createFrame(1, 4, R_150),
    createFrame(2, 12, R_150),
    createFrame(3, 16, R_150),
    createFrame(4, 20, R_150),
  ];
  assert.deepEqual(local.map((frame) => frame.code), [745, 2234, 2978, 3723]);
  assert.deepEqual(local.map((frame) => frame.status), ['valid', 'valid', 'valid', 'valid']);

  const receiver = createReceiver();
  const first = receiver.deliver(local[0]);
  assert.equal(first.accepted, true);
  assert.equal(first.gap, false);

  // 故意漏掉 seq 2，直接送到 seq 3
  const skipped = receiver.deliver(local[2]);
  assert.equal(skipped.accepted, true);
  assert.equal(skipped.gap, true);
  assert.deepEqual(skipped.missing, [2]);
  assert.equal(skipped.previousMarkedStale, true);

  const afterGap = skipped.snapshot;
  assert.equal(afterGap.lostCount, 1);
  assert.deepEqual(afterGap.missing, [2]);
  assert.deepEqual(afterGap.acceptedSeqs, [1, 3]);
  assert.equal(afterGap.gaps.length, 1);
  assert.deepEqual(afterGap.gaps[0].missing, [2]);
  assert.equal(afterGap.gaps[0].afterSeq, 1);
  assert.equal(afterGap.gaps[0].beforeSeq, 3);
  assert.equal(afterGap.gaps[0].heldStaleSeq, 1);
  assert.equal(afterGap.current.seq, 3);
  assert.equal(afterGap.current.code, 2978);
  assert.equal(afterGap.current.seq, local[2].seq);
  assert.equal(afterGap.current.code, local[2].code);
  assert.equal(afterGap.acceptedSeqs.includes(2), false, '缺失的 seq 2 不得生成记录');
  assert.equal(afterGap.current.code === local[0].code, false, '旧值 745 不得冒充 seq 2 的新样本');

  const fourth = receiver.deliver(local[3]);
  assert.equal(fourth.accepted, true);
  assert.equal(fourth.gap, false);
  assert.equal(fourth.snapshot.current.seq, 4);
  assert.equal(fourth.snapshot.current.code, 3723);
  assert.equal(fourth.snapshot.current.code, local[3].code);
  assert.deepEqual(fourth.snapshot.acceptedSeqs, [1, 3, 4]);
  assert.equal(fourth.snapshot.lostCount, 1);
  assert.equal(fourth.snapshot.expectedSeq, 5);
  assert.deepEqual(fourth.snapshot.missing, []);
});

test('丢帧超时：等待缺失帧期间旧值被标为旧数据，不冒充新样本', () => {
  const receiver = createReceiver();
  assert.equal(observe(receiver.snapshot()), 'no-data');

  const frame1 = createFrame(1, 4, R_150);
  const frame3 = createFrame(3, 20, R_150);
  receiver.deliver(frame1);

  const waiting = receiver.timeout();
  assert.equal(waiting.state, 'stale');
  assert.equal(waiting.stale, true);
  assert.equal(waiting.current, null, '等待缺失帧时不得把旧值当新样本展示');
  assert.equal(waiting.lastGood.seq, 1);
  assert.equal(waiting.lastGood.code, 745);
  assert.equal(waiting.expectedSeq, 2);
  assert.equal(observe(waiting), 'old-data');
  assert.notEqual(observe(waiting), 'open-circuit');
  assert.notEqual(observe(waiting), 'over-range');

  const late = receiver.deliver(frame3);
  assert.equal(late.accepted, true);
  assert.equal(late.gap, true);
  assert.deepEqual(late.missing, [2]);
  assert.equal(late.previousMarkedStale, true);
  assert.equal(late.snapshot.state, 'fresh');
  assert.equal(late.snapshot.stale, false);
  assert.equal(late.snapshot.current.seq, 3);
  assert.equal(late.snapshot.current.code, 3723);
  assert.equal(late.snapshot.lostCount, 1);
  assert.deepEqual(late.snapshot.gaps[0].missing, [2]);
  assert.equal(late.snapshot.acceptedSeqs.includes(2), false);
  assert.equal(observe(late.snapshot), 'valid');
});

test('重复与乱序帧：重复帧不刷新为新样本，旧序号帧不覆盖当前值', () => {
  const receiver = createReceiver();
  const frame1 = createFrame(1, 4, R_150);
  const frame2 = createFrame(2, 12, R_150);
  const frame3 = createFrame(3, 16, R_150);

  receiver.deliver(frame1);
  receiver.deliver(frame2);

  const duplicate = receiver.deliver(frame2);
  assert.equal(duplicate.accepted, false);
  assert.equal(duplicate.reason, 'duplicate');
  assert.equal(duplicate.snapshot.duplicates, 1);
  assert.equal(duplicate.snapshot.current.seq, 2);
  assert.deepEqual(duplicate.snapshot.acceptedSeqs, [1, 2]);

  const oldFrame = receiver.deliver(frame1);
  assert.equal(oldFrame.accepted, false);
  assert.equal(oldFrame.reason, 'old');
  assert.equal(oldFrame.snapshot.rejectedOld, 1);
  assert.equal(oldFrame.snapshot.current.seq, 2);
  assert.equal(oldFrame.snapshot.current.code, 2234);
  assert.equal(oldFrame.snapshot.lostCount, 0);

  // 超时进入旧数据后，重复的 seq 2 不能让旧值重新冒充新样本
  const waiting = receiver.timeout();
  assert.equal(waiting.state, 'stale');
  const duplicateWhileStale = receiver.deliver(frame2);
  assert.equal(duplicateWhileStale.accepted, false);
  assert.equal(duplicateWhileStale.reason, 'duplicate');
  assert.equal(duplicateWhileStale.snapshot.state, 'stale');
  assert.equal(duplicateWhileStale.snapshot.current, null);
  assert.equal(observe(duplicateWhileStale.snapshot), 'old-data');

  // 缺失 seq 3 的情况不会发生：seq 3 正常到达后恢复新鲜
  const fresh = receiver.deliver(frame3);
  assert.equal(fresh.accepted, true);
  assert.equal(fresh.gap, false);
  assert.deepEqual(fresh.missing, undefined);
  assert.equal(fresh.snapshot.state, 'fresh');
  assert.equal(fresh.snapshot.current.seq, 3);
  assert.equal(observe(fresh.snapshot), 'valid');
});

test('三类状态分离：旧数据、断线、超量程互不混淆', () => {
  const receiver = createReceiver();
  assert.equal(observe(receiver.snapshot()), 'no-data');

  receiver.deliver(createFrame(1, 4, R_150));
  assert.equal(observe(receiver.snapshot()), 'valid');

  const waiting = receiver.timeout();
  assert.equal(observe(waiting), 'old-data');
  assert.equal(waiting.lastGood.status, 'valid', '旧数据的成因是链路等待，不是传感器断线或超量程');

  const wireBreak = receiver.deliver(createFrame(2, 0, R_150));
  assert.equal(wireBreak.accepted, true);
  assert.equal(wireBreak.snapshot.current.status, 'open-circuit');
  assert.equal(wireBreak.snapshot.current.code, 0);
  assert.equal(observe(wireBreak.snapshot), 'open-circuit');

  const overRange = receiver.deliver(createFrame(3, 16, R_250));
  assert.equal(overRange.accepted, true);
  assert.equal(overRange.snapshot.current.status, 'over-range');
  assert.equal(overRange.snapshot.current.saturated, true);
  assert.equal(overRange.snapshot.current.code, 4095);
  assert.equal(observe(overRange.snapshot), 'over-range');

  const valid = receiver.deliver(createFrame(4, 20, R_150));
  assert.equal(valid.accepted, true);
  assert.equal(valid.snapshot.current.status, 'valid');
  assert.equal(valid.snapshot.current.code, 3723);
  assert.equal(observe(valid.snapshot), 'valid');

  const categories = ['old-data', 'open-circuit', 'over-range'];
  assert.equal(new Set(categories).size, 3);
  assert.equal(categories.includes('valid'), false);
});
