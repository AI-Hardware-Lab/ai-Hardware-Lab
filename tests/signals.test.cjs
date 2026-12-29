'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','measure','examples'])require('../'+m);
const {rows,pulse,wave}=SignalLab;
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const doc=(t,x,p={},pull=0)=>CourseLayout('Test',rows(t,x,p,pull),.0005,['V2','U1']);
function capture(t,x,p,count=1000,dt=2e-6,pull=0){
 const engine=CircuitEngine.create(doc(t,x,p,pull));
 return Array.from({length:count},()=>engine.step(dt).readings.U1);
}
const dc=(t,x,p={},pull=0)=>capture(t,x,p,2,1e-5,pull)[1].v;
const gain=10000/10010;
test('powered linear and nonlinear blocks include nonzero output impedance, differential rejection and clipping',()=>{
 near(dc('diffamp',[2,1]),2*gain);
 near(dc('diffamp',[4,3]),2*gain);
 near(dc('instramp',[1.02,1,1.65]),2.05*gain);
 near(dc('adder',[3,2],{ga:1,gb:-1}),gain);
 near(dc('precisionrect',[-1.2,0]),2.4*gain);
 near(dc('windowcmp',[2,1,3]),5*gain);
 near(dc('windowcmp',[4,1,3]),0);
 near(dc('limiter',[4]),2.8*gain);
 near(dc('multiply',[3,4]),2.4*gain);
 near(dc('isobuffer',[.25]),1.9*gain);
 near(dc('instramp',[3,1,1.65]),5*gain);
});
test('time-dependent analog blocks and release dynamics',()=>{
 near(dc('trackhold',[2,5]),2*gain);
 near(dc('peakdet',[3,5]),0);
 near(dc('peakdet',[3,0]),3*gain);
 near(capture('slewamp',[4],{slew:5000},100).at(-1).v,gain,.02);
 near(capture('rmsdc',[wave(2,0,2000)],{tau:.001},4000).at(-1).v,Math.SQRT2*gain,.05);
});
test('combinational blocks and pull resistors see the correct port currents',()=>{
 for(const a of [0,5])for(const b of [0,5])for(const c of [0,5]){
    near(dc('parity',[a,b,c]),((a+b+c)%10)*gain);
    near(dc('mux2',[a,b,c]),(c?b:a)*gain);
    near(dc('majority',[a,b,c]),(a+b+c>=10?5:0)*gain);
 }
 near(dc('tristate',[0,0],{},1),5,1e-4);
 near(dc('odbuf',[0],{},1),5-5*gain);
 near(dc('odbuf',[5],{},1),5,1e-4);
 near(dc('dlatch',[5,5]),5*gain);
 near(dc('srlatch',[5,5]),0);
 near(dc('srlatch',[5,0]),5*gain);
});
test('T and JK flip-flops, divide-by-four, monostable and minimum pulse filter',()=>{
 const periods=(arr)=>{const hit=arr.map((r,i)=>i>0&&r.v>2.5&&arr[i-1].v<2.5?i:0).filter(Boolean);
 assert.ok(hit.length>=3);return hit.slice(1).map((j,i)=>j-hit[i])};
 for(const [t,x,length] of [['tff',[5,pulse(4000)],250],['jkff',[5,5,pulse(4000)],250],['divider',[pulse(4000),0],500]]){
   for(const k of periods(capture(t,x,{},2200)))near(k,length,2);
 }
 const mono=capture('monostable',[pulse(1000,5),0],{width:.0003},2200);
 near(mono.slice(500,1000).filter(r=>r.v>2.5).length,150,2);
 const delay=capture('delaybuf',[pulse(1000,10)],{delay:.0002},1200);
 assert.ok(delay.every(r=>r.v<.001));
});
