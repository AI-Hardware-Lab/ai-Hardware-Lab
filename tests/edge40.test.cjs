'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('./load-track.cjs');
require('../polaris/edge.js');
const {crossings,sample}=PairEdge;
const course=LabPair.classroom({r:4.7,c:150,count:2,ns:300});
const cases=[
 ['A',4.7,1,150,0,'597.34','0.617',false,true],
 ['B',4.7,2,150,0,'298.67','1.234',true,true],
 ['C',4.7,2,150,5,'313.61','1.299',false,true],
 ['D',3.3,2,150,5,'220.19','1.850',true,true],
 ['E',1.5,2,150,0,'95.32','3.867',true,false],
 ['F',3.3,2,220,5,'322.95','1.850',false,true]
];
for(const [id,rK,count,cPf,tolPct,time,current,timeOK,currentOK] of cases){
 test('40 / '+id+' · 解析限值、同沿插值与旧复测',()=>{
   const c={...course,rK,count,cPf,tolPct},model=LabPair.model(c);
   assert.deepEqual([model.riseNs.toFixed(2),model.currentMa.toFixed(3),model.timeOK,model.currentOK],
     [time,current,timeOK,currentOK]);
   const {doc,probe}=LabPair.link(c),before=structuredClone(doc);
   assert.equal(probe,'C1.v.t70');
   const old=LabMeter.read(doc,probe).value*1e9;
   for(const fine of [false,true]){
     const {t30,t70,riseNs,dtNs,legacyNs,uncertain,points}=sample(doc,{fine});
     assert.equal(legacyNs,old);
     assert.equal(dtNs,doc.base/120/(fine?8:1)*1e9);
     assert.equal(uncertain,id==='B'&&!fine);
     assert.equal(riseNs,t70-t30);
     assert.equal(riseNs<=c.limitNs,timeOK);
     assert.ok(Math.abs(riseNs-model.riseNs)<(fine?.001:.005));
     assert.ok(Math.abs(riseNs-model.riseNs)<dtNs);
     if(fine)assert.equal(riseNs.toFixed(2),time);
     assert.deepEqual(points[0],[0,0]);
     for(const [t,v] of [[t30,.99],[t70,2.31]]){
       const index=points.findIndex(([,value])=>value>=v);
       const [x1,y1]=points[index-1],[x2,y2]=points[index];
       assert.ok(Math.abs(x2-x1-dtNs)<1e-8);
       assert.ok(Math.abs(x1+(v-y1)/(y2-y1)*(x2-x1)-t)<1e-8);
       assert.ok(Math.abs(t+Math.log(1-v/c.vddV)*model.slowK*cPf)<dtNs);
     }
     console.log(id,fine?'精测':'常规','解析 ns/mA',time,current,'旧复测 ns',legacyNs.toFixed(2),
       '采样 ns',dtNs.toFixed(6),'交点 ns',t30.toFixed(4),t70.toFixed(4),
       '差值 ns',riseNs.toFixed(6),'误差 ns',(riseNs-model.riseNs).toFixed(6),uncertain?'需精测':'');
   }
   assert.deepEqual(doc,before);
 });
}
test('40 · 阈值只在同一上升沿内配对，支持恰好命中和中断后重新捕获',()=>{
 const hit=crossings([0,.99,.99,1.5,2.31,3.2],10);
 assert.equal(hit.t30,10);assert.equal(hit.t70,40);
 assert.throws(()=>crossings([0,1.1,1.7,1.2,2.5],1),/同一上升沿/);
 assert.throws(()=>crossings([1.2,1.8,2.9],1),/同一上升沿/);
 const second=crossings([0,1.2,1.5,.1,0,.99,1.4,2.31],5);
 assert.deepEqual([second.t30,second.t70],[25,35]);
 assert.throws(()=>crossings([0,.9,1.7,2.309],1),/2.31 V/);
 assert.throws(()=>crossings([0,NaN,3.3],1),/电压无效/);
 assert.throws(()=>crossings([0,1,3],0),/时基/);
 assert.equal(crossings([0,3.3],10).uncertain,true);
});
test('40 · 窗口截断、下拉未释放、测点或参考地断开均不发放读数',()=>{
 const doc=()=>LabPair.link(course).doc;
 const short=doc();short.base=4e-8;
 assert.throws(()=>sample(short),/时窗/);
 const low=doc();low.parts.find(p=>p.id==='S1').closed=true;
 assert.throws(()=>sample(low),/重新测量/);
 for(const pin of ['C1:0','C1:1','GND1:0']){
   const broken=doc();broken.wires=broken.wires.filter(w=>w.from!==pin&&w.to!==pin);
   assert.throws(()=>sample(broken),/参考地/);
 }
 const wrong=doc();wrong.parts.find(p=>p.id==='V1').value=5;
 assert.throws(()=>sample(wrong),/3.3 V/);
 const missing=doc();missing.parts=missing.parts.filter(p=>p.id!=='C1');
 assert.throws(()=>sample(missing),/未找到/);
});
test('40 · 读数分辨率不能放宽限值，课堂限值和最高速工况可复测',()=>{
 const doc=LabPair.link(course).doc;
 assert.equal(sample(doc,{limitNs:1000}).uncertain,false);
 const fast=LabPair.link({...course,rK:1,count:3,cPf:50}).doc;
 assert.equal(sample(fast).uncertain,true);
 assert.equal(sample(fast,{fine:true}).uncertain,false);
 const justOver={...course,rK:300.004*2/(150*Math.log(7/3))};
 const m=LabPair.model(justOver);
 assert.equal(m.riseNs.toFixed(2),'300.00');assert.equal(m.timeOK,false);
 const wave=sample(LabPair.link(justOver).doc,{fine:true});
 assert.equal(wave.uncertain,true);
 const row=LabPair.enter(LabPair.blank(),'example',{id:'boundary'},'r',justOver);
 assert.throws(()=>LabPair.submit(row,{},wave),/重新测量/);
 assert.equal(row.attempts,0);
});
