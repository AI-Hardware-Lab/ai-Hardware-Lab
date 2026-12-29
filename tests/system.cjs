'use strict';
require('./load-track.cjs');
const S=LabSystem,G=LabGrowth,F=LabField,C=CircuitDoc,I=LabInstruments;
const assert=require('node:assert/strict');
assert.equal(S.map.length,120);assert.ok(S.map.every(x=>x>=1&&x<=5));
let count=0,verify=0,diffs=0;
const g=G.blank();
for(const p of S.list){
 const {s}=S.get(g,p.id),base=JSON.stringify(F.get(p.field)),pass=[];
 assert.equal(S.map[p.home-1],p.id);
 const recur=xs=>{
   const part=p.parts[xs.length];
   if(part)return part.opts.forEach((_,i)=>recur([...xs,i]));
   const x=S.run(p,xs);
   assert.ok(x.checks.every(t=>Number.isFinite(t.x))&&x.states.every(t=>C.validate(t.doc)));
   count++;if(x.ok)pass.push(xs);
   if(!x.ok)return;
   const refs=new Set();
   for(const i of [-1,0,1,2]){
      const z=i<0?x:S.run(p,xs,i);assert.equal(z.ok,i===-1,'undetected fault '+p.name+' '+xs+' '+i);
      const fingerprint=z.states.map(t=>t.nums.map(v=>v.toFixed(4))).join('/');
      assert.ok(!refs.has(fingerprint));refs.add(fingerprint);if(i>=0)diffs++;
      for(const {doc,nums} of z.states){
         const back=C.validate(JSON.parse(JSON.stringify(doc)));
         for(const [j,w] of p.watch.entries()){
            const tmp=LabMeter.read(back,w.probe).value*w.mult;
            assert.ok(Math.abs(tmp-nums[j])<.0002,p.name+' '+w.probe+' '+tmp+' '+nums[j]);verify++;
         }
      }
   }
 };
 recur([]);
 assert.equal(base,JSON.stringify(F.get(p.field)));
 assert.ok(pass.length);assert.ok(!S.run(p,s.a).ok);
 assert.ok(!S.sign(p,s));s.a=pass[0].slice();s.checked=true;s.repair=true;s.pick=S.defect(p,s)+1;
 assert.ok(!S.sign(p,s));s.memo='本机验收记录与电压复核结果';
 assert.ok(S.sign(p,s));const save=structuredClone(s.signed);
 S.choose(s,0,(s.a[0]+1)%p.parts[0].opts.length);
 assert.equal(s.day,'');assert.equal(s.checked,false);assert.deepEqual(s.signed,save);
 S.restore(p,s);assert.ok(S.sign(p,s));assert.deepEqual(s.signed,save);
 assert.ok(LabStock.list[p.stock-1]&&LabPCB.items[p.pcb-1]);assert.ok(p.more.every(j=>LabProjects.list[j-1]));
 console.log(p.id,p.name,pass.length,'valid',pass[0]);
}
assert.deepEqual(G.clean(JSON.parse(JSON.stringify(g))).path.systems,g.path.systems);
console.log('PASS system',count,'designs,',diffs,'faults,',verify,'readings, signed snapshot and restore');
