'use strict';
require('./load-track.cjs');
const {LabRoute:R,LabDrills:D,LabMastery:M,LabGrowth:G,LabPath:P}=globalThis,assert=require('node:assert/strict');
const day='2026-12-30',at=x=>G.shift(day,x);
const round=g=>G.clean(JSON.parse(JSON.stringify(g)));
const evidence=(g,n=1,i=0)=>R.evidence(g,n,{},{},at(i));
const finish=(g,n,i=0,help=-1,miss=-1)=>{
 const p=M.open(g,n,true),set=D.make(n,p.seed);
 p.a=set.items.map(q=>String(q.answer));
 if(help!==-1)M.help(g,n,help,1);
 if(miss!==-1)p.a[miss]=miss===3?String((set.items[3].answer+1)%3):'9e50';
 const r=M.grade(g,n,at(i));
 assert.equal(r.first,true);assert.equal(r.ok,miss===-1);
 assert.equal(M.grade(g,n,at(i)),undefined);
 return set;
};
{
 let g=G.blank();
 const seed=1973,s=D.make(1,seed);
 assert.deepEqual(s.inputs.map(x=>x.value),[3.3,4.7,22,22]);
 const check=(j,v)=>P.record(g,1,'var'+j,seed,D.grade(s.items[j],v),{type:'reference',label:'A 对地'},day);
 check(0,11);check(1,.988);
 let a=evidence(g);
 assert.equal(a.steps[2].independent,false);
 assert.deepEqual(a.steps[2].gap,['var1']);assert.equal(a.streak,0);
 assert.equal(a.steps[2].done,true);
 g=round(g);check(1,2.312);check(2,-.988);check(3,s.items[3].answer);
 a=evidence(g);assert.deepEqual(a.all,[]);assert.equal(a.streak,0);
 assert.equal(M.entry(g,1).total,1);
 for(let i=1;i<=3;i++){
   D.make(1,i).items.forEach((q,j)=>P.record(g,1,'var'+j,i,true,null,day));
   assert.equal(evidence(g).streak,i);
 }
 check(2,-.988);assert.equal(M.entry(g,1).total,4);
 const v4=round(g);delete v4.path.proficiency;
 const old=evidence(v4);
 assert.equal(old.steps[2].done,true);assert.equal(old.steps[2].independent,false);assert.equal(old.streak,0);
 assert.equal(R.evidence(g,1,{exercises:[{}, {wrong:true}]},{},day).steps[2].independent,false);
}
let totals=0;
for(let n=1;n<=120;n++){
 let g=G.blank();const d=G.newSet(G.lesson(g,n),333);d.a[0]='321';
 const p=M.open(g,n);assert.equal(M.grade(g,n,day).invalid,0);
 const s=finish(g,n,0,-1,n%4);
 assert.equal(evidence(g,n).streak,0);assert.equal(evidence(g,n).all.length,1);
 assert.ok(R.data(g,{},{},n,day).weak.some(x=>x.cmd==='to:cert:'+n));
 assert.equal(p.solved,false);assert.equal(M.open(g,n,true).seed,p.seed);
 M.retry(p);assert.equal(p.a.filter(Boolean).length,3);
 g=round(g);const b=M.open(g,n);b.a[n%4]=String(s.items[n%4].answer);
 assert.equal(M.grade(g,n,day).first,false);assert.equal(evidence(g,n).streak,0);
 assert.deepEqual(evidence(g,n).all,[]);
 finish(g,n,0,2);assert.equal(evidence(g,n).streak,0);
 const marks=new Set();
 for(let i=1;i<=3;i++){
  const a=finish(g,n);marks.add(M.fingerprint(a));
  assert.equal(evidence(g,n).streak,i);assert.equal(evidence(g,n).rank,i<3?3:4);
 }
 assert.equal(marks.size,3);
 const m=M.entry(g,n);
 assert.equal(m.due,at(1));
 M.group(m,D.make(n,m.paper.seed),'重复',15,0,day);assert.equal(m.delay,1);
 finish(g,n);assert.equal(m.delay,1);
 assert.equal(evidence(g,n,1).late,true);assert.equal(evidence(g,n,1).rank,4);
 finish(g,n,1);assert.equal(m.due,at(4));assert.equal(evidence(g,n,1).rank,4);
 finish(g,n,3);assert.equal(m.due,at(4));assert.equal(evidence(g,n,3).rank,4);
 finish(g,n,4);assert.equal(m.due,at(11));assert.equal(evidence(g,n,4).rank,5);
 P.record(g,n,'openboard','demo',true,null,at(4));
 P.record(g,n,'service','demo',true,null,at(4));
 assert.equal(evidence(g,n,4).rank,6);
 assert.equal(evidence(g,n,11).rank,4);
 for(const [i,k] of [[11,25],[25,55],[55,115],[115,175]]){finish(g,n,i);assert.equal(m.due,at(k))}
 assert.deepEqual(round(g).path,g.path);
 assert.equal(g.lessons[n].drill.a[0],'321');
 finish(g,n,117,3);assert.equal(evidence(g,n,117).streak,0);assert.equal(m.delay,0);
 totals+=m.total;
}
console.log('PASS mastery, original wrong reference regression / correction / assisted / 3 fresh groups / 1,3,7,14,30,60 day checks, 120 lessons,',totals,'groups');
