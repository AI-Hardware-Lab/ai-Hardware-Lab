'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const lab = require('./course.js');

test('直接加载离线脚本，与 Node 使用同一份目录', () => {
  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'course.js'), 'utf8'), sandbox);
  const page = sandbox.PulseLabCh3;
  assert.equal(page.version, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(page.catalog)), lab.catalog);
  assert.deepEqual(lab.catalog.map(g => g.route), ['mcu','adc','serial','rs485','can','drive','review']);
  assert.equal(page.view(page.create('mcu-power')).actions.length, 3);
  assert.throws(() => lab.create('unknown'), RangeError);
  assert.throws(() => lab.view({}), TypeError);
});

test('3.3 逐脚测阻、错因、恢复和复测，核对三个不同断点', () => {
  for (const [pin, name, ref] of [['vdd','VDD','TP2'], ['vref','VREF','TP2'], ['vss','VSS','TP0']]) {
    let s = lab.create('mcu-power');
    const v = () => lab.view(s);
    function pick(label) {
      const selected = v().actions.find(a => a.label === label);
      assert.ok(selected, label);
      s = lab.step(s, selected.event);
    }
    function probeAll() {
      for (const id of ['vss','vref','vdd']) {
        const {event} = v().actions.find(a => a.event.id === id);
        s = lab.step(s, event);
        assert.equal(lab.step(s, event), s, '重复点击不能推进');
      }
    }
    s = lab.step(s, {type:'set', id:'pin', value:pin});
    pick('TP5');
    assert.equal(v().phase, 'predict');
    assert.match(v().feedback, /调光/);
    pick(ref);
    assert.equal(v().phase, 'baseline');
    probeAll();
    assert.equal(v().phase, 'inject');
    s = lab.step(s, v().actions[0].event);
    probeAll();
    assert.equal(v().phase, 'diagnose');
    pick('U2.' + name + ' 到 ' + ref);
    pick('把三个脚接在一起');
    assert.equal(v().phase, 'repair');
    pick('重新接通 ' + name + ' 与 ' + ref);
    assert.equal(v().done, false);
    probeAll();
    assert.equal(v().done, true);
    assert.equal(v().records.length, 9);
    for (const r of v().records) {
      assert.equal(r.reference, r.pointId === 'vss' ? 'TP0' : 'TP2');
      assert.equal(r.reading, r.stage === 'fault' && r.pointId === pin ? 'OL（不通）' : '0.10 Ω');
    }
    const changed = lab.step(s, {type:'set', id:'pin', value:pin === 'vdd' ? 'vss' : 'vdd'});
    assert.deepEqual(lab.view(changed).records, []);
    assert.equal(lab.view(changed).phase, 'predict');
    assert.equal(v().done, true, '旧状态不可变');
  }
});

test('动作只对当前练习的当前步骤有效，视图和参数均不共享可变数据', () => {
  const s = lab.create('mcu-power');
  const other = lab.create('mcu-power');
  const original = lab.view(s);
  const snapshot = lab.view(s);
  const ev = snapshot.actions.find(a => a.label === 'TP2').event;
  assert.equal(lab.step(other, ev), other);
  snapshot.controls[0].options[0].value = 'fake';
  snapshot.points[0].reference = 'wrong';
  snapshot.guide.pop();
  assert.deepEqual(lab.view(s), original);
  assert.equal(lab.view(s).points[0].reference, 'TP2');
  assert.equal(lab.view(s).controls[0].options[0].value, 'vdd');
  const s2 = lab.step(s, {type:'set',id:'pin',value:'vref'});
  assert.equal(lab.step(s2, ev), s2);
  assert.equal(lab.step(s2, {type:'set',id:'pin',value:'other'}), s2);
  assert.equal(lab.step(s2, {type:'set',id:'pin',value:'vref'}), s2);
  assert.equal(lab.view(lab.step(s2, {type:'reset'})).controls[0].value, 'vdd');
});

test('章末图沿用设计台标号，入口瞬态与静态电压分开、通信未并入基础板', () => {
  const board = lab.create('review-board');
  for(const [lamp,dip] of [['80','0.116 V'],['120','0.174 V']]) {
    const state = lab.step(board,{type:'set',id:'lamp',value:lamp});
    const v = lab.view(state);
    const diagram = v.circuit.join(' ');
    for (const node of ['J1.1','F1','Q1','U1','U2.VDD','VREF','U2.ADC','J2.SWDIO','SWCLK','L1','Q2','R1','R2','R3','R4','C1','C2','C3']) {
      assert.ok(diagram.includes(node),node);
    }
    for(let i=0;i<=6;i++)assert.ok(diagram.includes('TP'+i));
    assert.doesNotMatch(diagram,/CANH|RS-485|电机|继电器/);
    assert.ok(v.guide.join(' ').includes(dip));
    assert.equal(v.points.find(p=>p.id==='tp1').range,'5.00 V');
    assert.deepEqual(v.records,[]);
    assert.doesNotMatch(JSON.stringify(v),/原脚位连接|L1 连接器脱落|R3 开路|NRST 到地的短接/);
  }
});
