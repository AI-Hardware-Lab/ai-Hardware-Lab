'use strict';
require('./load-track.cjs');
const A=LabProduct,S=LabSheet,P=LabPath,G=LabGrowth,assert=require('node:assert/strict');
const g=G.blank();
assert.equal(A.list.length,8);
let modeCount=0,pairCount=0,pins=0,parts=0,orders=0;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
for(const d of A.list){
 const n=d.lesson,s=A.current(g,n);
 assert.equal(d,A.item(n));assert.ok(d.source.every(([,link])=>/^https:.*\.pdf(?:#page=\d+)?$/.test(link)));
 assert.equal(d.faults.length,3);assert.equal(d.find.length,3);assert.ok(d.modes.length>=3);
 assert.equal(d.ids.length,d.sheet.parts.length);
 for(const p of d.sheet.parts){
   parts++;pins+=p.pins.length;assert.ok(d.cards[p.id].role);
   for(const pin of p.pins)assert.ok(d.sheet.nets[pin.net].pins.includes(pin));
   const svg=S.paint(d.sheet,{selected:p.id,seen:d.ids,net:p.nets[0]});
   assert.doesNotMatch(svg,/NaN|undefined|Infinity/);assert.equal(svg.split('data-pp="pdPart:').length-1,d.ids.length);
 }
 for(const m of d.modes){
   s.view=0;s.mode=d.modes.indexOf(m);modeCount++;
   assert.equal(Object.keys(m.v).length,d.nets.length);
   const z=S.paint(d.sheet,m);
   assert.doesNotMatch(z,/NaN|undefined|Infinity/);
   for(const a of d.meter)for(const b of d.meter){
      const v=A.measure(g,n,a,b),w=A.measure(g,n,b,a);pairCount++;
      if(v===null){assert.equal(w,null);continue}
      close(v,-w);close(v,m.v[a]-m.v[b]);
   }
 }
 s.mode=0;s.view=1;
 const questions=new Set();
 for(let j=0;j<3;j++){
   const [key]=A.question(d,s);questions.add(key);
   s.guess=key;assert.equal(A.find(g,n),true);
   assert.equal(A.find(g,n),undefined);
   s.drill++;s.found=false;
 }
 assert.equal(questions.size,3);
 s.view=2;
 for(let j=0;j<3;j++){
   const f=A.defect(d,s);orders++;
   assert.ok(Number.isFinite(f.target));assert.ok(!s.fixed&&!s.signed);
   s.picked=f.part;s.estimate=String(f.target);assert.equal(A.predict(g,n),undefined);assert.equal(A.repair(g,n),undefined);
   for(const [a,b] of f.marks){
      const k=s.readings.length;
      A.measure(g,n,b,a);assert.equal(s.readings.length,k);
      const v=A.measure(g,n,a,b);close(v,A.meter(d,f.v,a,b));A.measure(g,n,a,b);assert.equal(s.readings.length,k+1);
   }
   assert.equal(A.repair(g,n),undefined);
   if(j===0){A.assist(g,n);s.estimate='999';assert.equal(A.predict(g,n),false);s.estimate=String(f.target)}
   assert.equal(A.predict(g,n),true);s.picked=d.ids.find(id=>id!==f.part);
   if(j===0)assert.equal(A.repair(g,n),false);
   s.picked=f.part;assert.equal(A.repair(g,n),true);assert.ok(!s.signed);
   assert.equal(P.clean(g.path).reading[n].fixed,true);
   for(const [a,b] of f.marks){
      assert.ok(!s.signed);
      close(A.measure(g,n,a,b),A.meter(d,d.modes[0].v,a,b));
   }
   assert.ok(s.signed);assert.equal(P.clean(g.path).reading[n].signed,s.signed);
   A.advance(g,n);
 }
 assert.equal(s.passed,7);assert.equal(P.summary(g,n).first,9);
 assert.equal(P.lesson(g,n).tasks.service.alone,true);
}
const v=i=>A.list[i-1].modes.map(m=>m.v);
close(v(1)[2]['+3V3'],3.3);close(v(1)[2].VDD,0);
close(v(2)[0].VOUT,1+(80.4+.01)/20);close(v(2)[1].FB,1);
close(v(3)[0].VOUT,3.3);close(v(4)[0].A-v(4)[0].B,1.8);
close(v(5)[1].OUT1-v(5)[1].OUT2,-12);close(v(5)[2].OUT1,v(5)[2].OUT2);
close(v(6)[1].AIN2-v(6)[1].AIN3,2.5/3);close(v(6)[1].MID,5/3);
close(v(7)[2].OUT-v(7)[2].BAT,-.04);assert.equal(A.meter(A.list[7],v(8)[0],'GND1','FGND'),null);
assert.equal(A.meter(A.list[7],v(8)[2],'OUT1','GND1'),null);
for(let i=1;i<=120;i++){const s=A.current(g,i);assert.ok(A.item(i).ids.includes(s.part));s.notes='课 '+i+' <状态>'}
const clean=P.clean(g.path);assert.deepEqual(P.clean(JSON.parse(JSON.stringify(clean))),clean);
for(let i=1;i<=120;i++)assert.equal(clean.reading[i].notes,'课 '+i+' <状态>');
console.log('PASS references', {parts,pins,modeCount,pairCount,orders});
