'use strict';
require('./load-track.cjs');
const assert=require('node:assert/strict'),F=LabField,A=LabBenchFit;
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
let checks=0;
for(const {id,tests} of F.list)for(const [j,t] of tests.entries()){
 const raw=JSON.stringify(F.build(id,j));
 for(const supply of ['4.5','4.8','5','5.25']){
   const nominal=F.build(id,j),m=A.fit(id,j,{supply});
   assert.deepEqual(m.fit.errors,[]);
   for(const [i,r] of m.readings.entries()){
     if(supply==='5')near(nominal.readings[i].theory,r.theory);
     assert.ok(F.reading(r,String(r.sim)).good,JSON.stringify([id,j,supply,r]));checks++;
   }
 }
 for(const mul of [.96,1.04]){
    const parts=Object.fromEntries(A.fields(id,j).map(f=>[f.k,String(f.value*mul)]));
    const m=A.fit(id,j,{parts,supply:'4.81'});
    assert.deepEqual(m.fit.errors,[]);
    for(const r of m.readings){assert.ok(Number.isFinite(r.sim+r.theory));checks++}
 }
 assert.equal(JSON.stringify(F.build(id,j)),raw);
}
for(const j of [0,1]){
 const model=A.fit(1,j,{supply:'4.8'});
 const data=model.readings.map((r,k)=>F.reading(r,String(j?[1.6,3.2][k]:2.4)));
 assert.ok(data.every(q=>q.good));near(data[0].d,0);near(data[1].ds,0);
 assert.match(A.diagnose(1,j,model,data),/4.8 V/);
 assert.equal(F.build(8,j).d.parts.find(r=>r.id==='RC').value,1000);
 assert.match(F.pinPlan(8,j).parts.find(r=>r.tag==='RC').info,/1 kΩ/);
}
near(A.fit(1,0,{parts:{R1:'10050',R2:'9900'}}).readings[0].theory,5*9900/19950);
near(A.fit(3,1,{parts:{VM1:'1'}}).readings[0].theory,5/3);
near(A.fit(5,0,{supply:'4.75',parts:{C1:'90',R1:'9800'}}).readings[0].theory,4.75*(1-Math.exp(-1/.882)));
for(const s of [{supply:'500'},{supply:'NaN'},{parts:{R1:'-3'}},{parts:{R1:'abc'}}])assert.ok(A.fit(1,0,s).fit.errors.length);
assert.deepEqual(F.clean({1:[{parts:{R1:'9976',unknown:'..'}}]})[1][0].parts,{R1:'9976'});
assert.ok(!('parts' in F.clean({1:[{parts:{}}]})[1][0]));
console.log('PASS bench fit',checks,'readings, calibrated and nominal, untouched fixtures');
