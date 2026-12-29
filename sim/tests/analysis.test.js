'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../model.js');require('../engine.js');
const {create,ac,sweep}=CircuitEngine;
const {example,validate,examples,make,parseValue,port,fmt}=CircuitDoc;
function near(v,t,eps=1e-9){assert.ok(Math.abs(v-t)<eps,'actual='+v+' expected='+t)}
test('低通带负载，阻抗公式与时域正弦拟合、扫频结果一致',()=>{
  const d=example(0),f=1000,r=1e3,rl=10e3,c=150e-9;
  const result=sweep(d,'V1','C1');
  const tau=c/(1/r+1/rl),idealFc=1/(2*Math.PI*tau);
  const idealA=(rl/(r+rl))/Math.sqrt(1+(f/idealFc)**2);
  const idealP=-Math.atan(f/idealFc)*180/Math.PI;
  assert.equal(result.cutoffs.length,1);
  near(result.cutoffs[0].frequency,idealFc,.002);
  const p=result.at(f);
  near(p.gain,idealA);near(p.phase,idealP);
  near(p.db,20*Math.log10(idealA));
  const sim=create(d);
  let x=0,y=0;
  for(let i=0;i<2400;i++){
    const {time,readings}=sim.step(.0005/120);
    if(i>=2160){
      x+=readings.C1.v*Math.sin(2*Math.PI*time*f)/600;
      y+=readings.C1.v*Math.cos(2*Math.PI*time*f)/600;
    }
  }
  near(Math.hypot(x,y),p.gain,2e-5);
  near(Math.atan2(y,x)*180/Math.PI,p.phase,.002);
});
test('高通截止、分压平坦响应、输入电源自身增益',()=>{
  const high=sweep(example(1),'V1','R1');
  const fc=1/(2*Math.PI*1e3*1e-7);
  near(high.cutoffs[0].frequency,fc,.005);
  near(high.at(fc).gain,Math.SQRT1_2);near(high.at(fc).phase,45);
  const flat=sweep(example(2),'V1','R2');
  near(flat.at(5000).gain,2/3);assert.equal(flat.cutoffs.length,0);
  near(ac(example(6),'V1','V1')(2500).gain,1);
});
test('理想电压表不加载，电流表无压降，方向及回路约束正确',()=>{
  const doc=example(8);
  const initial=create(doc).step(.0001).readings;
  near(initial.AM1.i,.006);near(initial.AM1.v,0);
  near(initial.VM1.i,0);near(initial.VM1.v,6);
  near(initial.R1.i,.006);near(initial.V1.i,-.006);
  near(ac(doc,'V1','VM1')(1000).gain,1);
  const a=doc.wires.find(w=>w.to==='AM1:0'),b=doc.wires.find(w=>w.from==='AM1:1');
  [a.to,b.from]=[b.from,a.to];
  near(create(doc).step(.0001).readings.AM1.i,-.006);
  doc.wires.push({from:'AM1:0',to:'AM1:1',via:[]});
  assert.throws(()=>create(doc),/串入/);
});
test('电压表未接完时不建立虚假参考地',()=>{
  const d=example(8);
  d.wires=d.wires.filter(w=>w.from!=='VM1:1');
  const sim=create(d);
  assert.ok(!sim.activeIds.has('VM1'));near(sim.step(1e-5).readings.R1.i,.006);
});
test('串联 RLC 双半功率点及高 Q 窄带峰值',()=>{
  const d=example(6);
  const center=1/(2*Math.PI*Math.sqrt(.01*1e-6));
  const r=d.parts.find(p=>p.id==='R1');
  for(const value of [100,10,.2]){
    r.value=value;
    const data=sweep(d,'V1','R1');
    near(data.peak.frequency,center,.001);near(data.peak.gain,1,1e-7);
    assert.equal(data.cutoffs.length,2);
    const [a,b]=data.cutoffs;
    near(b.frequency-a.frequency,value/(2*Math.PI*.01),.0001);
    near(Math.sqrt(a.frequency*b.frequency),center,.0001);
    near(a.gain,Math.SQRT1_2,1e-7);near(b.gain,Math.SQRT1_2,1e-7);
  }
});
test('交流分析拒绝非线性、无效端点及反向区间',()=>{
  assert.throws(()=>sweep(example(4),'V1','R1'),/线性/);
  assert.throws(()=>sweep(example(0),'V9','C1'),/电压源/);
  assert.throws(()=>sweep(example(0),'V1','C2'),/输出元件/);
  assert.throws(()=>sweep(example(0),'V1','C1',1e4,100),/频率/);
  assert.throws(()=>ac(example(0),'V1','C1')(0),/频率/);
});
test('开关事件保留储能与时间，电容通过负载自然放电',()=>{
  const doc=example(7),s=doc.parts.find(p=>p.type==='switch'),dt=1e-6;
  let sim=create(doc),row=sim.step(dt);
  near(row.readings.C1.v,0);
  s.closed=true;
  sim=create(doc,row);
  for(let j=0;j<9000;j++)row=sim.step(dt);
  const before=row.readings.C1.v;
  near(before,5*3300/4300,.0001);
  s.closed=false;sim=create(doc,row);
  for(let j=0;j<3300;j++)row=sim.step(dt);
  near(row.time,.012301);near(row.readings.C1.v,before/Math.E,.00001);
  near(row.readings.R1.i,0);
});
test('电感切换至续流支路后电流连续',()=>{
  const d=example(7);
  const c=d.parts.find(p=>p.id==='C1');
  c.type='inductor';c.value=1;
  const sw=d.parts.find(p=>p.type==='switch');sw.closed=true;
  const dt=1e-6;let sim=create(d),row;
  for(let i=0;i<20000;i++)row=sim.step(dt);
  near(row.readings.C1.i,.005,2e-9);
  sw.closed=false;sim=create(d,row);
  for(let i=0;i<300;i++)row=sim.step(dt);
  near(row.readings.C1.i,.005*Math.exp(-.99),1e-7);
});
test('工程往返，所有示例可运行且数值有限',()=>{
  for(let i=-1;i<examples.length;i++){
    const d=example(i);
    assert.deepEqual(validate(JSON.parse(JSON.stringify(d))),d);
    const sim=create(d);
    for(let j=0;j<1600;j++){
      const step=sim.step(d.base/120);
      for(const p of d.parts){
        const {i,v}=step.readings[p.id];
        assert.ok(Number.isFinite(i)&&Number.isFinite(v),p.id);
      }
    }
  }
});
test('工程验证拒绝损坏内容',()=>{
  for(const alter of [
    d=>d.parts.push(d.parts[0]),
    d=>d.parts[0].freq=-1,
    d=>d.parts[1].value='100k',
    d=>d.parts[0].id='<b>',
    d=>d.parts[2].type='toString',
    d=>d.wires[0].to='NO:1',
    d=>d.wires[0].via=[{x:NaN,y:20}],
    d=>d.channels=[],
    d=>d.base=0,
    d=>d.parts[0].rot=315
  ]){
    const d=example(0);alter(d);assert.throws(()=>validate(d));
  }
});
test('朝向与端点的正负参考',()=>{
  const d=make('resistor','R1',40,20,90);
  assert.deepEqual(port(d),{x:40,y:-40,axis:'v'});
  assert.deepEqual(port(d,1),{x:40,y:80,axis:'v'});
  d.rot=180;
  assert.deepEqual(port(d),{x:100,y:20,axis:'h'});
});
test('工程单位与量纲校验，支持前缀和科学计数法',()=>{
  for(const [s,u,want,factor] of [
    ['1 kΩ','Ω',1000],['4.7k','Ω',4700],['3M','Ω',3000000],['22欧姆','Ω',22],['３３０Ω','Ω',330],
    ['.1uF','F',1e-7],['100 nF','F',1e-7],['12µF','F',12e-6],['2e-3','F',.002],
    ['250mV','V',.25],['-3.3V','V',-3.3],['2.2','Ω',2200,1e3],['3kHz','Hz',3000]]) {
    near(parseValue(s,u,factor).value,want,1e-12);
  }
  for(const wrong of ['220 V','1MHz','<i>', 'NaN','1.2.3','Infinity','1e400','1+2'])assert.equal(parseValue(wrong,'Ω'),null);
  assert.equal(fmt(1e-6,'F'),'1 μF');
});
