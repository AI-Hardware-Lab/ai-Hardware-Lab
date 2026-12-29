'use strict';
// Copy and extend this smoke check for LEARN-S1. No browser, no real workbook.
const assert=require('node:assert/strict');
require('../../tests/load-track.cjs');
const read=require('../../polaris/content.cjs');
const P=LabPair,installed=read(),pack=installed||P.validate(require('../../polaris/example.json'));
const state=P.blank(),c=pack.cases[0],source=installed?'sirius':'example';
const row=P.enter(state,source,pack,c.id,c),link=P.link(c);
const t70=LabMeter.read(link.doc,link.probe).value*1e9;
const m=P.model(c),tau=m.slowK*c.cPf;
// Synthetic crossings for demonstrating the contract only.
const wave={t30:-Math.log(.7)*tau,t70:-Math.log(.3)*tau};
row.a={prediction:String(pack.prediction.correct),probe:String(pack.probe.correct),
 definition:String(pack.definition.correct),evidence:String(pack.evidence.correct),
 t30:wave.t30.toFixed(2),t70:wave.t70.toFixed(2),timeUnit:'ns',currentUnit:'mA',
 rise:m.riseNs.toFixed(2),current:m.currentMa.toFixed(3),timeOK:String(m.timeOK),currentOK:String(m.currentOK)};
assert.equal(P.hint(row,pack),pack.hints[0]);
assert.equal(P.submit(row,pack,wave).credit,'assisted');
assert.equal(P.submit(row,pack,wave).credit,'assisted');
assert.deepEqual(P.clean(state),state);
assert.equal(Object.keys(state.rows).length,1);
assert.equal(P.grade({...row,a:{...row.a,probe:'-1'}},pack,wave).pass,false);
assert.throws(()=>P.submit(row,pack,{...wave,uncertain:true}));
assert.throws(()=>P.validate({...pack,lesson:121}));
assert.throws(()=>P.validate({...pack,cases:[c,c]}));
assert.throws(()=>P.condition({...c,cPf:1.5e-10}));
const html=require('../../build.cjs')();
assert.deepEqual(JSON.parse(html.match(/<script id="sirius40" type="application\/json">(.*?)<\/script>/s)[1]),installed);
console.log('PASS',source,pack.id,c.id,'旧复测',t70.toFixed(2),'ns；解析',m.riseNs.toFixed(2),'ns',m.currentMa.toFixed(3),'mA',row.credit);
