'use strict';
require('./load-track.cjs');
const assert=require('node:assert/strict'),A=LabOpen,P=LabPath,C=CircuitDoc;
const g=LabGrowth.blank();
let total=0,rows=0,signals=0,failed=0;
function grade(q,doc,pass=true,b={}){
   const before=JSON.stringify(doc);
   const z=A.evaluate(q,doc,b);total++;
   assert.equal(JSON.stringify(doc),before,'temporary fixture stays out of the drawing');
   assert.equal(z.ok,pass,[q.id,q.variant,JSON.stringify(z.error||z.rows.find(r=>!r.ok)||doc)].join(' '));
   if(pass){
      assert.ok(z.wired);assert.ok(z.rows.length>=3);
      assert.ok(z.rows.every(r=>r.checks.length&&r.ok));rows+=z.rows.length;
      assert.doesNotMatch(JSON.stringify(z),/undefined|Infinity|NaN/);
      assert.ok(z.traces.every(t=>t.points.every(a=>a.every(Number.isFinite))));signals+=z.traces.length;
   }else failed++;
   return z;
}
function rename(doc){
  const refs=new Map();
  for(const [i,p] of doc.parts.entries()){
    const renamed=i?'node'+i:'FX0';
    for(const j of C.pins(p))refs.set(p.id+':'+j,renamed+':'+j);
    for(const c of doc.channels)if(c.id===p.id)c.id=renamed;
    p.id=renamed;p.x+=420;p.y-=330;
  }
  for(const w of doc.wires)[w.to,w.from]=[refs.get(w.from),refs.get(w.to)];
  doc.parts.reverse();doc.wires.reverse();return doc;
}
for(const d of A.list){
 assert.equal(A.item(d.lesson).id,d.id);
 if(d.id===8)continue;
 for(let v=0;v<3;v++){
    const q=A.spec(d.id,v),empty=A.blank(q);
    assert.equal(empty.parts.length,0);assert.equal(empty.wires.length,0);grade(q,empty,false);
    for(const alt of [true,false]){
       const {doc}=A.example(q,alt);
       const z=grade(q,doc);grade(q,rename(structuredClone(doc)));
       if(q.port)grade(q,doc,false,{out:'V1:0'});
       const wrong=structuredClone(doc);wrong.parts.find(p=>p.id==='V1').value=q.rail-.05;grade(q,wrong,false);
       if(!v&&!alt){
         for(let k=0;k<doc.wires.length;k++){
           const broken=structuredClone(doc);broken.wires.splice(k,1);grade(q,broken,false);
         }
       }
       for(const p of doc.parts)if(p.type==='resistor'&&p.id!==A.bindings(q,doc).load){
          const mistake=structuredClone(doc);mistake.parts.find(t=>t.id===p.id).value=1e7;
          const zz=A.evaluate(q,mistake);assert.equal(zz.ok,false,'wrong R '+q.id+' '+p.id);
       }
       if(q.id===4){
          const tr=doc.parts.find(p=>p.id==='R1').value*q.maxCap/1000*Math.log(7/3);
          assert.ok(Math.abs(parseFloat(z.rows[2].checks[0].value)-tr)<1);
       }
       if(q.id===3)assert.ok(Math.abs(parseFloat(z.rows[1].checks[0].value)-Math.SQRT1_2)<1e-4);
       if(q.id===2){
          const r=doc.parts.filter(p=>p.type==='resistor').reduce((a,t)=>a+t.value,0);
          assert.ok(Math.abs(parseFloat(z.rows[1].checks[0].value)-(q.rail-1.8)/(r+3)*1e3)<.001);
       }
    }
 }
}
for(let n=1;n<=120;n++){
 if(A.item(n).id===8)continue;
 const s=A.state(g,n),q=A.question(n,s);
 assert.equal(s.work[0].doc,null);
 const a=A.example(q);A.put(g,n,a.doc);assert.ok(A.submit(g,n).ok);
 s.side=1;A.put(g,n,A.example(q,true).doc,1,true);assert.ok(A.submit(g,n).ok);
 assert.ok(s.helped&(1<<s.variant));assert.equal(P.summary(g,n).first,2);
}
const original=P.clean(g.path);
assert.deepEqual(P.clean(JSON.parse(JSON.stringify(original))),original);
const one=A.spec(1),divider=A.example(one).doc;
// Split the upper arm into an arbitrary series chain. Include an extra branch.
const r=divider.parts.find(p=>p.id==='R1');r.value/=2;
divider.parts.push(C.make('resistor','RA',0,0,0,r.value),C.make('resistor','RB',0,0,0,4e5));
divider.wires.find(w=>w.from==='R1:1').from='RA:1';
divider.wires.push(C.wire('R1:1','RA:0'),C.wire('RA:1','RB:0'),C.wire('RB:1','GND1:0'));
grade(one,divider);
const dc=A.example(one).doc;dc.parts=dc.parts.filter(p=>p.type!=='voltmeter');dc.wires=dc.wires.filter(w=>!w.to.startsWith('VM')&&!w.from.startsWith('VM'));grade(one,dc);
for(const p of dc.parts)if(p.type==='resistor')p.value*=20;
const heavy=grade(one,dc,false);
assert.ok(heavy.rows[0].ok&&!heavy.rows[1].ok);
const open=A.spec(7),rev=A.example(open).doc;
for(const w of rev.wires)for(const k of ['from','to'])if(/^M1:[01]$/.test(w[k]))w[k]=w[k]==='M1:0'?'M1:1':'M1:0';
grade(open,rev,false);
const PM=A.example(open).doc;PM.parts=PM.parts.filter(p=>p.id!=='R1');PM.wires=PM.wires.filter(w=>!w.to.startsWith('R1')&&!w.from.startsWith('R1'));PM.wires.push(C.wire('S1:0','M1:2'));
assert.match(grade(open,PM,false).error,/栅极/);
const two=A.spec(2),led=A.example(two).doc;led.parts.find(p=>p.type==='resistor').value=280;
const edge=grade(two,led,false);assert.ok(edge.rows[1].ok&&!edge.rows[2].ok);
const amp=A.spec(6),neg=A.example(amp).doc;neg.parts.find(p=>p.id==='V2').value=5;grade(amp,neg,false);
const pull=A.spec(4),slow=A.example(pull).doc;slow.parts.find(p=>p.type==='resistor').value=3900;
const rise=grade(pull,slow,false);assert.equal(rise.rows[1].ok,true);assert.equal(rise.rows[2].ok,false);
console.log('PASS open-sheet designs',{total,rows,signals,failed,notes:Object.keys(g.path.openwork).length});
