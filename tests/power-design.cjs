'use strict';
require('./load-track.cjs');
const A=LabOpen,P=LabOpenPower,C=CircuitDoc,assert=require('node:assert/strict');
let comparison=0,negative=0;
function wrong(q,d,fn,match){
 const t=structuredClone(d);
 fn(Object.fromEntries(t.parts.map(p=>[p.id,p])),t);
 const z=A.evaluate(q,t);
 assert.ok(!z.ok,'unexpected acceptance '+q.id+' '+q.variant);
 if(match)assert.match(z.error||z.rows.filter(t=>!t.ok).flatMap(t=>t.checks.filter(a=>!a.ok).map(p=>p.label)).join(' '),match);
 negative++;
}
const approx=(u,v,tol)=>assert.ok(Number.isFinite(u)&&Number.isFinite(v)&&Math.abs(u-v)<=tol,u+' vs '+v+' with '+tol);
for(const id of [9,10,11])for(let v=0;v<3;v++){
 const q=A.spec(id,v),d=A.example(q).doc,z=A.evaluate(q,d);
 assert.equal(z.ok,true);
 if(id===9){
   assert.ok(z.traces[0].points[0][1]<z.traces[0].points[2][1]);
   wrong(q,d,p=>p.U1.drop=.6,/剩余压差/);
   wrong(q,d,p=>p.U1.iq=.001,/空载取电/);
   wrong(q,d,p=>p.U1.set=1,/稳压输出/);
   wrong(q,d,p=>p.C1.value=100e-9,/电容/);
   const x=z.traces[0].points[1][1];
   const vo=q.target*q.load/(q.load+.05);
   approx(x,q.ambient+q.theta*((q.rail-vo)*vo/q.load+q.rail*.00001),.001);
   continue;
 }
 wrong(q,d,p=>p.V2.duty=10,/输出平均值|异常/);
 wrong(q,d,p=>p.V2.offset=0,/偏置/);
 wrong(q,d,p=>p.V2.freq=60000,/频率/);
 wrong(q,d,p=>p.L1.value=12e-6,/电感纹波|异常/);
 wrong(q,d,p=>p.C2.value=1e-6,/输出纹波|异常/);
 wrong(q,d,p=>p.C2.value=1e-9,/电容/);
 wrong(q,d,(_,t)=>{
   for(const w of t.wires)for(const k of ['from','to'])if(w[k].startsWith('D1:'))w[k]='D1:'+(1-(+w[k].at(-1)));
 });
 const reversed=structuredClone(d);
 for(const w of reversed.wires)for(const k of ['from','to'])if(w[k].startsWith('L1:'))w[k]='L1:'+(1-(+w[k].at(-1)));
 assert.ok(A.evaluate(q,reversed).ok);
 // Verify converged traces and compare against a finer 192-point integration,
 // with an explicit load. No substitution of the input, PWM or probe.
 for(const alt of [true,false]){
    const raw=A.example(q,alt).doc;
    const fixture=()=>{
       const c=structuredClone(raw);c.parts.find(p=>p.id==='V2').waveDelay=1e-6;
       const m=CircuitEngine.create(c);
       return {z:c,step:dt=>{
          const r=m.step(dt).readings;
          return {r,v:r.VM1.v,i:Math.abs(r.V1.i),chip:r.L1,il:r.RL.i};
       }};
    };
    const a=P.run(q,fixture()),b=P.run(q,fixture(),192);
    assert.ok(a.settle&&b.settle&&a.firstPeak>a.imax);
    approx(a.v,b.v,.008);approx(a.pp,b.pp,.003);approx(a.ipp,b.ipp,.002);
    const T=1/q.frequency;
    const volts=a.ps.reduce((s,x)=>s+x.vl*x.dt,0)/T/2;
    assert.ok(Math.abs(volts)<.005);
    const drive=a.ps.filter(x=>id===10?x.vgs< -2:x.vgs>2).reduce((s,x)=>s+x.dt,0)/T/2;
    const duty=raw.parts.find(p=>p.id==='V2').duty/100;
    approx(drive,id===10?1-duty:duty,1e-10);
    const L=raw.parts.find(p=>p.id==='L1').value;
    const rise=a.ps.filter(x=>x.vl>0).reduce((s,x)=>s+x.vl*x.dt,0)/2/L;
    approx(rise,a.ipp,.0015);
    if(!alt)approx(a.v,parseFloat(z.rows[1].checks[0].value),.001);
    comparison++;
 }
}
console.log('PASS power stage models',{comparison,negative});
