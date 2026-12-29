'use strict';
require('./load-track.cjs');
const assert=require('node:assert/strict'),A=LabFan,P=LabPath,G=LabGrowth,C=CircuitDoc;
const g=G.blank(),u=C.make('fanctl','U',0,0);
u.ton=45;u.toff=40;
const approx=(x,y,k=1e-6)=>assert.ok(Math.abs(x-y)<k,x+' vs '+y);
let total=0,codes=0;
const verify=(d,ok)=>{
 const src=JSON.stringify(d),z=A.evaluate(d);
 total++;assert.equal(z.ok,ok,[z.errors,z.rows.filter(r=>!r.ok).map(r=>r.title)].join(' '));
 assert.equal(JSON.stringify(d),src);
 if(ok){
    assert.equal(z.rows.length,15);assert.equal(z.history.length,9);
    assert.deepEqual(z.history.map(r=>Number(r.on)),[0,0,0,1,1,1,1,0,0]);
    assert.equal(z.history[1].code,z.history[5].code);
    assert.ok(z.jam.time>0&&z.jam.time<.15);
    approx((Math.abs(z.jam.amps)/z.jam.hold)**2*(1-Math.exp(-z.jam.time/z.jam.rc)),1);
    for(const row of z.waves)assert.ok(row.every(Number.isFinite));
 }
 return z;
};
assert.equal(Devices.thermostat(u,0,0,true).on,false);
assert.equal(Devices.thermostat(u,3.7,1.2,true).on,false);
assert.equal(Devices.thermostat(u,3.3,3.28,false).fault,false);
assert.equal(Devices.thermostat(u,3.3,0,false).fault,true);
for(const upper of [0,1]){
 u.upper=upper;
 for(const bias of [4700,10000,22000,47000]){
  u.bias=bias;
  for(const supply of [3.2,3.3,3.4]){
    let held=false;
    for(const temps of [Array.from({length:81},(_,j)=>10+j*.5),Array.from({length:81},(_,j)=>50-j*.5)]){
       for(const temp of temps){
          const rt=1e4*Math.exp(3950*(1/(temp+273.15)-1/298.15));
          const voltage=supply*(upper?bias:rt)/(bias+rt);
          const m=Devices.thermostat(u,supply,voltage,held);
          held=temp>=45?true:temp<=40?false:held;
          assert.equal(m.on,held);assert.equal(m.fault,false);codes++;
       }
    }
  }
 }
}
for(const upper of [false,true])for(const supply of ['ldo','buck'])for(const protect of ['idealdiode','diode','schottky']){
 const d=A.example(upper,supply,protect);
 const z=verify(d,true),s=A.inspect(d),p=s.p;
 assert.equal(s.named[p.mcu.id+':2'],'ADC');
 assert.equal(s.named[p.motor.id+':1'],'SW');
 assert.equal(s.named[p.reg.id+':0'],'3V3');
 assert.ok(A.bom(d).some(t=>t[0]===p.mcu.id));
 const blocked=A.frame(d,{temp:25,vin:-12});assert.ok(Math.abs(blocked.it)<.0001);
 const q=A.frame(d,{temp:25});
 approx(q.adc/q.vdd,.5,1e-5);
 assert.equal(q.on,false);
 if(supply==='ldo')assert.ok(q.regLoss>.05);
 else assert.ok(q.regLoss<.01);
 const h=A.frame(d,{temp:45});assert.ok(h.on&&h.im>.5&&h.pwm>2);
 const fault=A.frame(d,{temp:42,fault:'open'});
 assert.ok(fault.on&&fault.bad);assert.equal(fault.code,upper?0:4095);
 const failure=A.frame(d,{temp:42,fault:'short'});
 assert.ok(failure.on&&failure.bad);assert.equal(failure.code,upper?4095:0);
 p.mcu.upper=+!upper;verify(d,false);
}
const d=A.example();verify(A.blank(),false);
for(let i=0;i<d.wires.length;i++){
 const x=structuredClone(d);x.wires.splice(i,1);verify(x,false);
}
for(const [id,key,val] of [['F1','hold',5],['F1','hold',.03],['U1','set',3],['R1','value',1000],['U2','bias',47000],['U2','ton',42],['R2','value',22],['R3','value',500],['R4','value',1e6],['C1','value',1e-6],['C2','value',1e-8]]){
 const x=structuredClone(d);x.parts.find(p=>p.id===id)[key]=val;verify(x,false);
}
for(const id of ['D1','D2','LED1','M1']){
 const x=structuredClone(d);
 for(const w of x.wires)for(const k of ['from','to'])if(w[k].startsWith(id+':'))w[k]=id+':'+(1-(+w[k].at(-1)));
 verify(x,false);
}
const tuned=A.example(true);tuned.parts.find(p=>p.id==='R1').value=4700;A.components(tuned).mcu.bias=4700;verify(tuned,true);
const s=A.state(g);A.put(g,d);assert.ok(A.submit(g).ok);
for(const t of [42,45,42,40,42])A.observe(g,t);
assert.deepEqual(s.work[0].log.map(v=>v[1]),[0,1,1,0,0]);
for(const f of ['open','short','jam'])A.observe(g,46,f);
assert.equal(s.work[0].log.length,8);
s.side=1;A.put(g,tuned,1,true);assert.ok(A.submit(g).ok);assert.equal(s.hint,4);
assert.equal(P.summary(g,120).first,2);
const pack=P.clean(g.path);assert.deepEqual(pack.fanlab,s);assert.deepEqual(P.clean(structuredClone(pack)),pack);
assert.ok(!A.clean({work:[{doc:{bad:true},log:[null,'x']},{}]}).work[0].doc);
console.log('PASS fan board, real DC solver, currents and fault checks',{total,codes});
