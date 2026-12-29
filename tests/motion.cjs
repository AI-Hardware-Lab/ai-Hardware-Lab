'use strict';
require('./load-track.cjs');
const M=LabMotion,E=LabEngineering,C=CircuitDoc,K=LabKits,assert=require('node:assert/strict');
const stats={courses:0,removed:0,edges:0,changed:0,masked:[],flag:[],bad:[],missing:[],step:0};
for(let n=1;n<=120;n++){
 const k=K.get(n),d=k.doc,original=JSON.stringify(d);
 try{
 const run=M.capture(d);
 assert.equal(run.frames.length,960);assert.ok(run.peak>=0&&Number.isFinite(run.peak));stats.courses++;
 if(run.ambiguous.size)stats.masked.push([n,run.ambiguous.size,run.residual.toExponential(3)]);
 if(run.flags.length)stats.flag.push([n,run.flags]);
 const sample=M.measure(d,k.probe);assert.ok(!sample.error,sample.error);
 const [name,field]=k.probe.split('.');
 const trace=run.trace(name+'.'+(field||'v'));assert.ok([...trace].every(Number.isFinite));
 for(const p of E.channels(d)){
   const without=M.remove(d,p.id);
   assert.ok(!E.at(without,p.id));assert.equal(without.wires.length,d.wires.length);stats.removed++;
   for(const t of M.options(p))assert.equal(E.at(M.swap(d,p.id,'sub',t),p.id).type,t);
   const r=run.frames[0][p.id];
   if(!r)stats.missing.push([n,p.id]);else for(const i of C.pins(p))assert.ok(Number.isFinite(LabInstruments.pin(run.frames[0],p.id+':'+i)),n+' '+p.id);
 }
 stats.edges+=run.flow[0].length;
 const a=k.adjust;
 if(a&&M.fields(d,a.id).find(f=>f.key===a.key)){
   const swapped=M.swap(d,a.id,a.key,+a.value);assert.ok(!M.measure(swapped,k.probe).error,'swap error');stats.changed++;
 }else stats.missing.push([n,a?.id,a?.key]);
 assert.equal(JSON.stringify(d),original);
 if(n===1){assert.ok(Math.abs(run.flow[0][1]-1/3000)<1e-8);assert.ok(Math.abs(run.flow[0][3]+1/3000)<1e-8);const open=M.remove(d,'R3');assert.equal(M.diff(sample,M.measure(open,k.probe)),'up');assert.ok(Math.abs(M.measure(open,k.probe).value-2.5)<1e-5)}
 if(n===4){const a=run.trace('C1.i');assert.ok(Math.max(...a)>0&&Math.min(...a)<0)}
 if(n===13){assert.ok(new Set(run.frames.map(r=>r.M1.mode)).size>1)}
 }catch(e){stats.bad.push([n,e.message.slice(0,110)])}
}
console.log(JSON.stringify(stats));assert.deepEqual(stats.bad,[]);assert.equal(stats.courses,120);
