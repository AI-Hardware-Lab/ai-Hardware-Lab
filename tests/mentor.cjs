'use strict';
require('./load-track.cjs');
const A=LabMentor,assert=require('node:assert/strict'),C=CircuitDoc;
let seen=0,linked=0;
for(let n=1;n<=120;n++){
 const doc=LabKits.get(n).doc,raw=JSON.stringify(doc);
 for(const p of doc.parts){
    const m=A.answer({doc,selected:p.id,lesson:n});
    assert.ok(m.line&&m.measure&&m.remove);assert.doesNotMatch(JSON.stringify(m),/undefined|NaN|Infinity/);
    const z=A.quiz(m,doc,1);assert.equal(new Set(z.options).size,3);assert.equal(m.pins.length,C.pins(p).length);
    seen++;if(m.contextual)linked++;
 }
 assert.equal(JSON.stringify(doc),raw);
}
for(const t of Object.keys(C.config)){
 const p=C.make(t,'A7',0,0),doc={...C.example(-1),parts:[p],wires:[]};
 const card=A.answer({doc,selected:'A7',question:'A7是干什么的'});
 assert.equal(card.type,t);assert.equal(A.find(C.config[t].name).type,t,t);
 const quiz=A.quiz(card,doc,2);assert.equal(quiz.options[quiz.key],A.cards[t].does);
 assert.equal(card.pins.length,C.pins(p).length);
}
const d=LabKits.get(1).doc;
const ask=(q,selected='R3',doc=d)=>A.answer({doc,selected,question:q});
assert.match(ask('R1是干什么的').role,/上臂/);assert.match(ask('拆掉R3').line,/2.5 V/);
assert.match(ask('换成20kΩ').line,/升高/);assert.equal(A.changeRequest('换成 20 kΩ',ask('')).value,20000);
assert.match(ask('R1 怎么测？').line,/地/);assert.ok(ask('R99呢').error);
assert.ok(ask('今天天气').error);
assert.match(ask('PMOS如何工作').line,/源极/);
assert.match(ask('为什么用下拉电阻').additional,/偏置|正电源/);
assert.match(ask('','RB',LabKits.get(12).doc).role,/串联/);
assert.match(ask('','R1',LabKits.get(13).doc).role,/栅极上拉/);
const clone=structuredClone(d);
clone.wires=clone.wires.filter(w=>w.from!=='R3:1'&&w.to!=='R3:1');
assert.ok(ask('','R3',clone).incomplete);
const out=A.compare(d,'R3');assert.ok(out.rows.some(t=>t.key==='R2'&&t.next===2.5));
const m=A.quiz(ask(''),d,0);assert.equal(m.options[m.key],'变大');
for(const n of [1,4,5,7,8,12,13,17,24,38,42,45,60,108,120]){
 const doc=LabKits.get(n).doc,t=LabRoles[n-1].id;
 const q=A.quiz(A.answer({doc,selected:t}),doc,0);
 assert.ok(q?.options[q.key]);
}
console.log('PASS part assistant',Object.keys(C.config).length,'types',seen,'items,',linked,'context-specific roles');
