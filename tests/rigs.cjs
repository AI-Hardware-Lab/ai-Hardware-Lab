'use strict';
require('./load-track.cjs');require('../concepts');require('../bridge');
const assert=require('node:assert/strict');
const low=+process.argv[2]||1,high=+process.argv[3]||120,deep=process.argv.includes('deep'),full=process.argv.includes('full');
function* all(p,n=0,x=[]){
 if(n>=p.length){yield x;return}
 for(const k of p[n].values)yield* all(p,n+1,[...x,k]);
}
let runs=0,probes=0,linked=0,errs=0,seen=new Set(),byLesson=[];
const sentry=new Set([1,2,3,5,6,14,17,20,21,22,23,25,26,27,36,42,43,44,47,49,52,58,60,62,66,68,75,76,79,83,86,88,89,93,94,95,97,101,102,104,106,108,110,112,115,116,119,120]);
for(let n=low;n<=high;n++){
 const s=LabDrills.make(n,12345),ends=[0,-1].map(k=>s.inputs.map(q=>q.values.at(k))),mid=s.inputs.map(q=>q.value);
 const tests=full||deep?all(s.inputs):[mid,...ends];
 const samples=[];
 try{
 for(const p of tests){
  const vary=LabDrills.make(n,12345,p);
  for(const j of sentry.has(n)||!full?[0,1,2]:[0]){
    runs++;
    const r=LabBridge.rig(n,vary,j);
    assert.ok(r.info.length>12);
    const k=JSON.stringify([r.probe,r.doc]);
    if(seen.has(k))continue;
    seen.add(k);
    for(const id of r.watch)assert.ok(r.doc.parts.some(q=>q.id===id.split('.')[0]),n+' Channel '+id);
    if(!full||deep||!samples.length){
       const a=LabMeter.read(r.doc,r.probe);probes++;
       if(samples.length<3)samples.push(LabMeter.format(a));
       assert.ok(Number.isFinite(a.value));
       if(n===1)assert.ok(Math.abs(a.value-vary.items[j===2?2:1].answer)<1e-7);
    }
    if(!r.subset)linked++;
  }
 }
 byLesson.push(n+' '+samples.join('/'));
 }catch(e){errs++;console.log('Fail',n,e.message,e.stack.split('\n')[1])}
}
if(process.argv.includes('list'))console.log(byLesson.join(' · '));
console.log({runs,probes,linked,errs,done:byLesson.length});process.exitCode=errs?1:0;
