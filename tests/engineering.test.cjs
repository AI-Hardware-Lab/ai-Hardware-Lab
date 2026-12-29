'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+f);
for(const f of ['kits','measure','grade','examples','instruments','engineering','packages'])require('../'+f);
require('./load-track.cjs');
const I=LabInstruments,E=LabEngineering;
const doc=k=>structuredClone(LabKits.get(k).doc);
const near=(x,y,delta=1e-6)=>assert.ok(Math.abs(x-y)<delta,x+' ≠ '+y);
test('各课测点红黑表笔、引脚相对参考和工作台截图通道',()=>{
 for(const k of LabKits.list){
   const d=doc(k.id),keys=d.channels.filter(c=>c.id).map(c=>c.id+'.'+c.mode);
   const {last,traces}=I.capture(d,keys),r=last.readings;
   for(const p of E.channels(d)){
     const q=r[p.id];if(!q||!Number.isFinite(q.v))continue;
     near(I.pin(r,p.id+':0')-I.pin(r,p.id+':1'),q.v);
     for(const i of CircuitDoc.pins(p))assert.ok(Number.isFinite(I.pin(r,p.id+':'+i)),p.id);
   }
   assert.ok(traces.every(a=>a.length===960));
 }
});
test('分压扫描、公差 8 个角点、可重放的随机抽样',()=>{
 const d=doc(1);let plan=E.plans(d,'R1.value',{from:5e3,to:15e3,n:3});
 const a=plan.map(q=>E.evaluate(E.apply(d,q.changes),'R2.v'));
 near(a[0],2.5);near(a[1],5/3);near(a[2],1.25);
 const spec={kind:'corners',group:['R2.value','R3.value']};
 plan=E.plans(d,'R1.value',spec);assert.equal(plan.length,8);
 const b=plan.map(q=>E.evaluate(E.apply(d,q.changes),'R3.v'));
 near(Math.max(...b),5*5250/(9500+5250));near(Math.min(...b),5*4750/(10500+4750));
 spec.kind='random';assert.deepEqual(E.plans(d,'R1.value',spec),E.plans(d,'R1.value',spec));
 assert.throws(()=>E.plans(d,'R1.value',{kind:'log',from:-1,to:2}));
});
test('六种故障保留原始工程和其他端点；应力越界',()=>{
 const d=doc(1);
 for(const [kind,target] of [['open',2.5],['drift',2],['joint',5/3+.00551876],['short',.0000249997],['gnd',.0000249997],['flip',5/3]]){
   const f=E.inject(d,'R3',kind);near(E.evaluate(f,'R2.v'),target,.00001);assert.deepEqual(d,doc(1));
 }
 const ratings=E.stress(d,{limits:{R1:[8,.5,.001]}});
 assert.equal(ratings[0].id,'R1');near(ratings[0].ratio,10/9);
});
test('逻辑解码只读取电压序列，覆盖不对称字节和停止位异常',()=>{
 for(const [i,mode] of [[47,'uart'],[48,'i2c'],[49,'spi']]){
   for(const byte of [1,128,0x53,0,255,0xa5]){
     const d=LabSamples[i].make();E.at(d,'FG1').byte=byte;
     const {dt,traces:[signal,clock]}=I.capture(d,['FG1.v','FG2.v'],{count:1920});
     const input={dt,signal,clock,mode,rate:1e5};
     const frame=I.decode(input)[0];assert.equal(frame.value,byte);
     if(mode==='uart'){signal.fill(0,1080,1200);assert.equal(I.decode(input)[0].flag,'停止位异常')}
     if(mode==='i2c')assert.equal(frame.flag,'ACK');
   }
 }
});
test('全部器件的物理脚映射包含每个仿真引脚且不重复',()=>{
 for(const type of CircuitDoc.groups.flatMap(g=>g.slice(1))){
   const p=CircuitDoc.make(type,'XX',0,0);
   if(CircuitDoc.one(p))continue;
   for(const item of LabPackages.choices(p)){
     assert.deepEqual(item.order.filter(x=>x>=0).sort((a,b)=>a-b),CircuitDoc.pins(p),type);
     for(const board of [true,false])assert.doesNotMatch(LabPackages.draw(p,item,0,board),/NaN|Infinity|undefined/);
   }
 }
});
