'use strict';
require('./load-track.cjs');
const I=LabInverter,A=require('node:assert/strict'),pi=Math.PI;
const near=(a,b,e=1e-8)=>A.ok(Math.abs(a-b)<e,[a,b,e].join(' / '));
const sum=a=>a.reduce((s,v)=>s+v,0);
let angles=0,count=0,transitions=0;
for(let deg=0;deg<360;deg+=.5)for(const m of [0,.5,1,2/Math.sqrt(3),1.2,1.35]){
 const t=deg*pi/180,r=I.reference(m,t),phase=I.invPark(m,0,t),[a,b]=I.clarke(phase);
 A.equal(r.sect,Math.floor(deg/60));
 const [vd,vq]=I.park(phase,t);near(vd,m);near(vq,0);
 near(a,m*Math.cos(t));near(b,m*Math.sin(t));
 const v1=I.clarke([...r.c1].map(Number)),v2=I.clarke([...r.c2].map(Number));
 near(r.t1*v1[0]+r.t2*v2[0],a/2);near(r.t1*v1[1]+r.t2*v2[1],b/2);
 near(r.t0+r.t1+r.t2,1);
 const u=r.base.map(v=>v+r.z);
 near(Math.max(...u),-Math.min(...u));
 if(m<=I.LIMIT){A.ok(Math.min(...u)>=-1-1e-9);A.ok(r.t0>=-1e-9)}
 near(u[0]-u[1],r.base[0]-r.base[1]);angles++;
}
for(const mod of [0,.3,.9,1,1.11,I.LIMIT,1.35])for(const ratio of [12,45,60,180])for(const dt of [0,1.3,4])for(const method of [0,1]){
 const r=I.solve({mod,ratio,dt,method});count++;const c=r.c;
 A.ok(r.error<1e-6);A.ok(r.residual<1e-7);A.ok(r.vrms+1e-6>=r.v1);A.ok(r.irms+1e-6>=r.i1);
 near(sum(r.pieces.map(t=>t.to-t.t)),c.ratio);
 if(c.mod<=(method?I.LIMIT:1)&&dt===0){
   A.equal(r.clipped,0);near(r.v1,r.goal,Math.max(1e-8,r.goal*2/ratio**2));
   near(r.v1/Math.sqrt(3),r.i1*Math.hypot(c.ohms,2*pi*c.hz*c.mh/1000),1e-4);
 }
 if(!mod)near(r.v1,0);
 let last=0;
 for(const row of r.moments){
  near(sum(row.events.map(t=>t.to-t.t)),1);near(sum(row.u),0);
  near(row.u[0]-row.u[1],row.vab);
  if(dt===0)near(row.vab,c.dc*(row.duty[0]-row.duty[1]));
  const avg=row.segments.reduce((a,s)=>a.map((v,j)=>v+(s.r-s.l)*s.bit[j]),[0,0,0]);
  if(method&&!row.clipped){
   const dur=code=>sum(row.segments.filter(z=>z.code===code).map(z=>z.r-z.l));
   near(dur(row.c1),row.t1);near(dur(row.c2),row.t2);near(dur('111')+dur('000'),row.t0);
   near(dur('111'),dur('000'));
  }
  row.duty.forEach((v,j)=>near(v,avg[j]));
  for(const e of row.events){
    near(e.t,last);last=e.to;transitions++;
    for(let j=0;j<3;j++){
      if(e.st[j]!==-1)A.equal(e.st[j],e.cmd[j]);
      else if(Math.abs(e.i[j])>1e-7)near(e.u[j]+e.neutral,e.i[j]>0?0:c.dc);
    }
  }
  near(sum(I.at(r,row.k,.452).i),0);
 }
 for(let j=0;j<3;j++){
    let start=-99,signal=-1;
    for(const e of [...r.pieces,...r.pieces.map(v=>({...v,t:v.t+r.n,to:v.to+r.n}))]){
       if(e.st[j]===-1)continue;
       if(signal!==-1&&e.st[j]!==signal)A.ok((e.t-start)*r.ts>=dt*1e-6-1e-10);
       start=e.to;signal=e.st[j];
    }
 }
}
for(const fail of [0,1,2,3,4])for(const hz of [10,120])for(const mh of [.5,12])for(const dt of [0,4]){
 const r=I.solve({ohms:.5,method:1,fail,dt,hz,mh,ratio:45});count++;
 A.ok(r.error<1e-6);A.ok(r.residual<1e-6);A.ok(Number.isFinite(r.irms+r.loss+r.v1+r.cmrms));
 if(fail===2)A.ok(!r.pieces.some(e=>e.st[0]===1));
 if(fail===3)A.ok(!r.pieces.some(e=>e.st[1]===0));
 if(fail===4)A.ok(r.pieces.every(e=>e.st[2]===-1));
}
console.log('PASS inverter',angles,'reference vectors,',count,'operating points,',transitions,'conduction intervals');
const W=LabMotorStudy;
let m=W.state(LabGrowth.blank());
for(let j=0;j<8;j++)for(let t=0;t<15;t++){
 W.next(m,j);const q=W.item(m.topic,m.round);
 A.ok(q.ans>0&&Number.isFinite(q.ans));A.doesNotMatch(q.ask,/undefined|%[a-z]/);
 m.answer='';A.equal(W.grade(m),null);
 m.answer=String(t%2?q.ans/2:q.ans.toPrecision(5));A.equal(W.grade(m),!(t%2));
 const next=W.tidy(m);A.deepEqual(next,m);A.equal(W.grade(next),null);
 if(t%2){m.checked=false;m.retry=true;m.answer=String(q.ans);A.equal(W.grade(m),true)}
}
A.equal(m.done,255);A.equal(m.first,64);A.equal(m.total,120);
for(let i=0;i<4;i++){
 const z=W.clues(m);
 A.equal(z.length,3);A.doesNotMatch(JSON.stringify(z),/NaN|undefined/);
 m.guess=W.fault(m)+1;A.equal(W.diagnose(m),null);
 m.evidence=3;m.guess=1;A.equal(W.diagnose(m),false);
 m.guess=W.fault(m)+1;A.equal(W.diagnose(m),true);
 A.deepEqual(W.tidy(m),m);
 A.equal(W.job(m).c.fail,0);W.nextJob(m);
}
A.equal(m.passed,15);
console.log('PASS 120 modulation calculation cases and four blind drive faults');
