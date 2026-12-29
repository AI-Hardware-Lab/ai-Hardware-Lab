'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','measure','examples','instruments','engineering','packages'])require('../'+m);
const D=SignalLab.extra,C=CircuitEngine;
const near=(x,y,eps=1e-6)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=eps,x+' vs '+y);
function doc(type,changes={}){
 const info=D[type],d=CourseLayout(type,info.rows,info.base,info.watch.split(' '));
 for(const [id,values] of Object.entries(changes))Object.assign(d.parts.find(p=>p.id===id),values);
 return CircuitDoc.validate(d);
}
function read(type,changes={},count=1,step=1e-6){
 const sim=C.create(doc(type,changes));let snap;
 for(let j=0;j<count;j++)snap=sim.step(step);
 return snap.readings;
}
test('every added component has a live demo, art and all port voltages and currents are finite',()=>{
 for(const [t,item] of Object.entries(D)){
   const d=doc(t),p=d.parts.find(p=>p.id==='U1'),data=C.create(d).step(item.base/120).readings.U1;
   assert.ok(DeviceArt.symbol(p).includes('path'),t+' drawable');
   assert.doesNotMatch(DeviceArt.tile(t),/NaN|undefined/);
   assert.ok(Number.isFinite(data.v)&&Number.isFinite(data.i),t);
   if(data.ports){
     assert.equal(data.ports.length,Devices.get(t).ports.length);
     for(const amp of data.currents)assert.ok(Number.isFinite(amp));
     near(data.currents.reduce((sum,i)=>sum+i,0),0,1e-8);
   }
 }
});
test('source and load behavior, ORing reverse current and current-limited recovery across resistance changes',()=>{
 const emf=3.7,open=read('battery',{R1:{value:1e6}}).U1;
 near(open.v,emf,1e-5);
 const b=read('battery').U1;near(b.i,-emf/(3.7+.15));near(b.v,emf+.15*b.i);
 const one=read('idealdiode'),other=read('idealdiode',{V1:{value:4.5}});
 near(one.U1.i,5/10.08);near(one.U2.i,0);near(other.U1.i,0);near(other.U2.i,4.8/10.1);
 near(read('loadsw').U1.v,5*25/25.08);near(read('loadsw',{V2:{offset:0,value:.1}}).U1.v,0);
 const limit=read('efuse').U1,ok=read('efuse',{R1:{value:30}}).U1;
 near(limit.v,2.5);near(limit.input,.5);near(ok.v,5*30/30.08);near(ok.input,5/30.08);
 near(read('efuse',{R1:{value:1}}).U1.v,.5);
});
test('power-good elapsed time, shunt range, constant-current, charge pump and average converter efficiency',()=>{
 near(read('supervisor',{},200,2e-6).U1.v,0);
 near(read('supervisor',{},600,2e-6).U1.v,3.3*10000/10010);
 near(read('supervisor',{},1600,2e-6).U1.v,0);
 near(read('shuntref').U1.v,(5/1000+2.5/.5)/(1/1000+1/1e4+1/.5));
 near(read('shuntref',{R2:{value:100}}).U1.v,5/11);
 near(read('leddriver').U1.i,-.01);assert.ok(-read('leddriver',{V1:{value:1.82}}).U1.i<.01);
 const neg=read('chargepump').U1;
 near(neg.v,-3.3*330/(330+15));near(neg.input,neg.i+.0001);
 const bb=read('buckboost').U1;
 near(-bb.i*bb.v/(bb.input*bb.vin),.9);near(read('buckboost',{V1:{value:1.4}}).U1.v,2.8*33/33.05);
 near(read('vcsink').U1.i,.012);near(read('vcsink',{R1:{value:1000}}).U1.i,5/(1000+.2/.012));
 const mod=doc('pwmcmp');near(LabMeter.read(mod,'U1.v.mean').value,2,.05);
});
test('sensors follow excitation, temperature difference, pressure ratio, light current and offsets',()=>{
 near(read('rtd').U1.v,.109625);
 near(read('strain').VM1.v,3.3*(350.7/700.7-.5),2e-7);
 near(read('thermocouple').U1.v,.00205);
 near(read('photodiode').R1.v,1.0001,.00001);
 near(read('hall').U1.v,1.85*10000/10001);
 near(read('pressure').U1.v,2.9*10000/10001);
 const sense=read('difsense').U1;
 near(sense.sense,5/10.05);near(sense.v,(1.65+5/10.05)*1000/1001);
 near(read('motor',{},2000,2e-6).U1.i,.75,1e-5);
 near(read('motor',{U1:{rpm:0}},2000,2e-6).U1.i,1.125,1e-5);
});
test('triggered and bidirectional switches, output stages and differential signaling',()=>{
 assert.equal(read('darlington').U1.region,'饱和');
 const on=read('scr',{},500,2e-6);
 near(on.V2.v,0);near(on.U1.i,4/100.08,.00001);
 near(read('scr',{V2:{value:.1,offset:.1}}).U1.i,0);
 near(read('scr',{U1:{ih:.06}},500,2e-6).U1.i,0);
 const ac=doc('triac');
 assert.ok(LabMeter.read(ac,'U1.i.max').value>.045);assert.ok(LabMeter.read(ac,'U1.i.min').value<-.045);
 near(read('ssr').R2.v,9*330/330.08);near(read('ssr',{R1:{value:2200}}).R2.v,0);
 const analog=read('aswitch');near(analog.R1.v,analog.V2.v*100/108);
 near(read('canphy',{},80,1e-7).U1.v,2);near(read('canphy').U1.v,0);
 near(read('isolator',{V3:{value:10}}).U1.v,5*1000/1001);
});
test('stored energy survives topology rebuild and passive nonideal devices solve at AC',()=>{
 for(const t of ['capESR','coilDCR','motor','crystal']){
   const d=doc(t),sim=C.create(d);let s;
   for(let j=0;j<50;j++)s=sim.step(d.base/120);
   const x=C.create(d,s).step(1e-12).readings.U1;
   for(const k of ['uc','il','u0'])if(k in x)near(s.readings.U1[k],x[k],.00001);
 }
 const coil=read('coilDCR',{},1000,4e-6).U1;near(coil.i,.5,.00001);near(coil.loss,.25,.00001);
 const y=read('crystal').U1;near(y.fs,1e6,20);
 const x=C.ac(doc('crystal'),'V1','U1');
 assert.ok(x(y.fs).gain<x(y.fs*.97).gain*.5);
});

test('current limit handles the boundary at RL × ILIM = VIN and nearby operating points',()=>{
 for(const rs of [.003,.08,.5,2])for(const limit of [.25,.5,1])for(const delta of [-.01,-1e-9,0,1e-9,.01]){
   const R=5/limit+delta;
   const a=read('efuse',{U1:{rs,limit},R1:{value:R}});
   near(a.R1.v,Math.min(limit*R,5*R/(R+rs)),2e-6);
 }
});

test('LED with a series regulator stays off below the diode knee and rises to the setpoint',()=>{
 for(const iset of [.002,.01,.02])for(const drop of [.05,.2,.5])for(const value of [0,.9,1.7,1.8,1.81,1.9,2,2.03,2.4,3.3,5]){
   const a=read('leddriver',{V1:{value},U1:{iset,drop}});
   near(a.LED1.i,Math.min(iset,Math.max(0,(value-1.8)/(3+drop/iset))),1e-7);
 }
});
