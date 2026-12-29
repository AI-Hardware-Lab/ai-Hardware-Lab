'use strict';
require('./load-track.cjs');
const F=LabField,E=LabEngineering,K=LabKits,G=LabGrowth;
const assert=require('node:assert/strict');
let total=0,meters=0,jumpers=0;
assert.equal(F.map.length,120);assert.equal(F.list.length,18);assert.ok(F.map.every(id=>F.get(id)));
for(const item of F.list)for(let j=0;j<item.tests.length;j++){
 const id=item.id,{t,d,item:lab,readings}=F.build(id,j);
 const plan=F.pinPlan(id,j),holes=plan.rows.flatMap(r=>r.holes.map(p=>p.hole));assert.equal(holes.length,new Set(holes).size);
 assert.ok(plan.rows.every(q=>q.holes.length<=5&&q.no<=30));
 const nets=Object.fromEntries(plan.rows.flatMap(q=>q.holes.map(p=>[p.hole,q.net])));
 for(const p of plan.parts){
   for(const t of p.pins){assert.equal(nets[t.hole],t.net);assert.ok(t.key&&!t.key.includes('undefined'))}
   const v=E.at(d,p.tag);if(!v)continue;
   const signals=t.rows.find(x=>x[1]===p.tag)[2].split(' ');
   assert.deepEqual(p.pins.slice(0,signals.length).map(k=>k.net),signals);
 }
 for(const t of plan.links){assert.equal(nets[t.a],nets[t.b]);assert.equal(nets[t.a],t.net);jumpers++}
 for(const net of new Set(Object.values(nets))){
   const n=plan.rows.filter(r=>r.net===net).length;
   assert.equal(plan.links.filter(t=>t.net===net).length,n-1);
 }
 const circuit=CircuitEngine.create(d);
 const input=circuit.step(d.base/120).readings;
 for(const r of readings){
   assert.ok(Math.abs(r.sim-r.theory)<=r.tol,r.label+' '+r.theory+' '+r.sim);
   assert.ok(F.reading(r,String(r.sim)).good);meters++;
 }
 for(const test of [d.parts.find(p=>p.type==='dc')].filter(Boolean)){
    const current=LabMeter.read(d,test.id+'.i').value;
    assert.ok(Math.abs(current)<=.001*(item.limit||20),id+' '+current);
 }
 for(const p of d.parts.filter(p=>p.type==='resistor')){
   const diss=LabMeter.read(d,p.id+'.p.max').value;
   assert.ok(diss<.125,'power '+id+' '+p.id+' '+diss);
 }
 if(item.dual){
    const map=Object.fromEntries(plan.parts.find(p=>p.tag==='U1').pins.map(x=>[x.pin,x.net]));
    assert.deepEqual(map,{1:'EN',2:'A',3:'B',4:'0',5:'B',6:'A',8:'P'});
 }
 total++;
}
for(const t of [10,18.2,25,35,45]){
 const r=F.build(12,0,t).readings[0];assert.ok(Math.abs(r.sim-r.theory)<1e-5)
}
console.log('PASS low-voltage benches',total,'circuits',meters,'meter readings',jumpers,'cross-row links. Verified theory, current / resistor power and unique hole wiring.');
