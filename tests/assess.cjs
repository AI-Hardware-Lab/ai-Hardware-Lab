'use strict';
require('./load-track.cjs');
const A=LabAssess,F=LabChallenge,C=CircuitDoc,E=LabEngineering,K=LabKits,G=LabGrowth,M=LabMotion;
const assert=require('node:assert/strict');
const what=process.argv[2]||'all';
let count=0,failures=[];
if(['read','all'].includes(what))for(let n=1;n<=120;n++){
 const k=K.get(n);
 for(let j=1;j<=8;j++)try{
   const t=A.assemble(k,(j*1140071481+n)>>>0);
   const q=t.qs;assert.ok(q.every(x=>new Set(x.options).size===3),JSON.stringify(q));
   const result=LabMeter.read(t.d,t.sense+'.v');
   assert.ok(Number.isFinite(result.value));
   const nets=E.nets(t.d);
   for(const [type,id,keys] of t.rows)keys.split(' ').forEach((key,j)=>{
     const expected=t.rows.flatMap(r=>r[2].split(' ').flatMap((k,b)=>k===key?[r[1]+':'+b]:[]));
     if(expected.length<=1)return;
     const group=nets.find(g=>g.refs.includes(id+':'+j));
     assert.ok(group&&expected.every(ref=>group.refs.includes(ref)),n+' '+key);
   });
   count++;
 }catch(e){failures.push([n,j,e.message.substring(0,96)]);break}
}
if(what!=='read')for(let n=1;n<=120;n++){
 const g=G.blank(),bank=LabFaults[n-1],k=K.get(n);
 assert.ok(bank.length>=4&&new Set(bank.map(([t])=>t[0])).size>1);
 const state=A.get(g,n,'faults');
 for(let j=0;j<bank.length;j++)try{
    state.key=j;
    const t=A.entryFault(n,state),ev=t.measure(t.witness);
    assert.ok(ev.changed);
    assert.ok(t.detail().length>4&&!t.detail().includes('undefined'));
    const other=F.probes(k.doc).find(w=>w!==t.witness);state.log=[t.witness,other];
    assert.ok(t.evidence());assert.ok(!t.restored().fixed.changed);
    count++;
 }catch(e){failures.push([n,j,e.message.slice(0,96)])}
}
console.log(count+' passed. failures '+failures.length,failures.slice(0,8));
assert.equal(failures.length,0);
