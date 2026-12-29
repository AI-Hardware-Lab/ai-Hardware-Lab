'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','measure','grade','examples'])require('../'+m);
require('./load-track.cjs');
const board=n=>LabKits.get(n).doc;
const sample=n=>LabSamples[n].make();
const sim=(doc,last)=>CircuitEngine.create(doc,last);
function run(doc,last=null,n=960,h=doc.base/120){
 const s=sim(doc,last);
 for(let j=0;j<n;j++)last=s.step(h);
 return last;
}
const near=(v,target,delta)=>assert.ok(Number.isFinite(v)&&Math.abs(v-target)<delta,v+' ≠ '+target+' ± '+delta);
const getVal=i=>{const k=LabKits.get(i);return LabMeter.read(k.doc,k.probe).value};
const get=(d,id)=>d.parts.find(p=>p.id===id);
test('电阻并联分流和上下段压降',()=>{
 const r=run(board(1)).readings;
 near(r.R1.v,10/3,1e-6);near(r.R2.v,5/3,1e-6);
 near(r.R2.i,1/6000,1e-9);near(r.R3.i,1/6000,1e-9);
 near(r.R1.i,r.R2.i+r.R3.i,1e-11);
});
test('RC 解析值、双上拉 70% 建立时间、555 周期和同步时序',()=>{
 near(getVal(4),5*(1-Math.exp(-5)),.003);
 near(getVal(40),-2350*150e-12*Math.log(.3),4e-9);
 near(getVal(55),1/(Math.log(2)*(10000+2*68000)*10e-9),15);
 near(getVal(57),(25-14-8)*1e-9,.55e-9);
 near(getVal(58),3.3/5,.001);near(getVal(59),.1*.05,.0001);
});
test('被动元件反向接线，定点、峰值和上升时间仍能通过',()=>{
 for(const i of [1,4,6,15,40,45,46,47,50]){
   const k=LabKits.get(i),d=structuredClone(k.doc),id=k.probe.split('.')[0];
   for(const w of d.wires)for(const j of ['from','to'])if(w[j].startsWith(id+':'))w[j]=id+':'+(1-Number(w[j].split(':')[1]));
   const a=LabGrade.grade(k,d);assert.equal(a.level,3,i+' '+a.msg);
 }
});
test('全部示例的工程校验、动态计算和示波器通道',()=>{
 assert.equal(LabSamples.length,163);assert.equal(CircuitDoc.groups.reduce((n,g)=>n+g.length-1,0),105);
 for(const ex of LabSamples){
   const doc=CircuitDoc.validate(ex.make()),r=run(doc).readings;
   for(const ch of doc.channels)if(ch?.id&&ch.show)assert.ok(Number.isFinite(r[ch.id]?.[ch.mode]),ex.name);
 }
});
test('三种串行码形逐位核对，区分最高和最低位先发',()=>{
 const word=0x53;
 for(const [index,expected] of [[47,'0110010101'],[48,'010100110'],[49,'01010011']]){
   const d=sample(index);get(d,'FG1').byte=word;
   const engine=sim(d);
   const bits=Array.from({length:expected.length},(_,j)=>Number(engine.step(j?1e-5:5e-6).readings.FG1.v>1.65)).join('');
   assert.equal(bits,expected);
 }
});
test('继电器的吸合与释放、断开开关时线圈电流保持且有续流',()=>{
 const doc=sample(42);
 const before=run(doc),x=before.readings;
 assert.ok(x.K1.latch);near(x.R1.v,5,.001);near(x.R2.v,0,.001);
 get(doc,'S1').closed=false;
 const first=run(doc,before,1,1e-7);
 near(first.readings.K1.coil,x.K1.coil,2e-5);
 near(first.readings.D1.i,first.readings.K1.coil,1e-6);
 const y=run(doc,first).readings;
 assert.ok(!y.K1.latch);near(y.R2.v,5,.001);near(y.R1.v,0,.001);
});
test('相同过流条件下熔丝保持断路、PTC 断开故障并冷却后恢复',()=>{
 for(const n of [43,44]){
   const doc=sample(n);
   const init=run(doc);assert.ok(!init.readings.F1.latch);
   get(doc,'S1').closed=true;
   const early=run(doc,init,1);assert.ok(!early.readings.F1.latch);
   const hot=run(doc,early);assert.ok(hot.readings.F1.latch);assert.ok(hot.readings.RL.v<.3);
   get(doc,'S1').closed=false;
   const end=run(doc,hot,2400);assert.equal(end.readings.F1.latch,n===43);
   near(end.readings.RL.v,n===43?0:5,.001);
 }
});
test('DAC 满量程、半量程，ADC 码值在采样沿之间保持',()=>{
 const d=sample(45);
 for(const code of [0,1,128,255]){
   get(d,'U1').code=code;
   near(run(d).readings.U1.v,3.3*code/256*10000/10005,1e-6);
 }
 const e=sim(board(21));let last;
 for(let i=0;i<400;i++){
   const r=e.step(1e-6).readings;
   if(r.U1.clock&&!last?.clock)assert.equal(r.U1.latch,Math.floor(r.V2.v/3.3*4096));
   else if(last)assert.equal(r.U1.latch,last.latch);
   last=r.U1;
 }
});
test('D 触发器两种边沿和输出保持',()=>{
 for(const edge of [0,1]){
   const doc=structuredClone(board(57));get(doc,'U1').edge=edge;
   const e=sim(doc);let last,edges=0;
   for(let j=0;j<600;j++){
     const r=e.step(.5e-9).readings;
     if(last&&r.U1.clock!==last.clock&&r.U1.clock===!edge){
       edges++;assert.equal(r.U1.latch,Number(r.FG1.v>1.65));
     }else if(last)assert.equal(r.U1.latch,last.latch);
     last=r.U1;
   }
   assert.ok(edges>4);
 }
});
