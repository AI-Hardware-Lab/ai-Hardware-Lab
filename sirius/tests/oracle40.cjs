'use strict';
// 题面验收用的独立数据。按语义选择，不依赖示例答案位置，也不调用平台求解器。
const assert = require('node:assert/strict');
const expected = {
  // 每只 kΩ、数量、总 pF、公差 %、上限 ns、上升 ns、低态 mA
  A:    [4.7, 1, 150, 0,  300, '597.34', '0.617'],
  B:    [4.7, 2, 150, 0,  300, '298.67', '1.234'],
  C:    [4.7, 2, 150, 5,  300, '313.61', '1.299'],
  D:    [3.3, 2, 150, 5,  300, '220.19', '1.850'],
  E:    [1.5, 2, 150, 0,  300,  '95.32', '3.867'],
  B10:  [4.7, 2, 160, 0,  300, '318.58', '1.234'],
  A100: [4.7, 1, 150, 0, 1000, '597.34', '0.617'],
  F:    [3.3, 2, 220, 5,  300, '322.95', '1.850'],
  G:    [3.3, 2, 180, 5,  300, '264.23', '1.850'],
  G2:   [3.3, 3, 180, 5,  300, '176.15', '2.775'],
  G3:   [2.2, 3, 180, 5,  300, '117.44', '4.163'],
  G4:   [2.2, 2, 180, 5,  300, '176.15', '2.775'],
  G5:   [2.2, 2, 150, 5,  300, '146.79', '2.775'],
  H:    [1.8, 2, 150, 5,  300, '120.10', '3.392']
};
const correctText = {
  prediction: '用时缩短，电流增大',
  probe: 'U2 的 SDA 对 U2 旁的 GND',
  definition: '同一释放沿，2.31 V 时刻减 0.99 V 时刻',
  evidence: '同步抓失败帧的 SCL 和 SDA，核对地址、读写位与 ACK，再对照成功帧'
};
function answers(pack, id) {
  const [r,n,c,tol,limit,rise,current] = expected[id];
  // 电导相加。分别按每只电阻的两个极限值求和，时间计算用 Ω、F、s。
  const g = sign => Array(n).fill(1 / (r * 1000 * (1 + sign * tol / 100))).reduce((a,b) => a+b);
  const t = v => -Math.log1p(-v / 3.3) * c * 1e-12 / g(1) * 1e9;
  const ns = t(2.31)-t(0.99), ma = (3.3-0.4)*g(-1)*1000;
  assert.equal(ns.toFixed(2),rise,id);
  assert.equal(ma.toFixed(3),current,id);
  const choices = {};
  for (const [k,v] of Object.entries(correctText)) {
    const index = pack[k].choices.indexOf(v);
    assert.notEqual(index,-1,'找不到 '+k+' 正确选项');
    choices[k] = String(index);
  }
  return {ns,ma,low:t(.99),high:t(2.31),a:{...choices,t30:t(.99).toFixed(2),t70:t(2.31).toFixed(2),
    timeUnit:'ns',currentUnit:'mA',rise,current,timeOK:String(ns<=limit),currentOK:String(ma<=3)}};
}
module.exports={expected,correctText,answers};
