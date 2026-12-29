'use strict';
const test=require('node:test'),A=require('node:assert/strict');
require('./load-track.cjs');require('../polaris/edge.js');
const P=LabPair,pack=P.validate(require('../polaris/example.json')),c=pack.cases[0];
const wave=PairEdge.sample(P.link(c).doc,{fine:true});
const solution=()=>({prediction:'1',probe:'0',definition:'1',evidence:'2',t30:'125.73',t70:'424.40',rise:'298.67',current:'1.234',timeUnit:'ns',currentUnit:'mA',timeOK:'true',currentOK:'true'});
test('40 · 每个答案均参与判定，旧复测值、错误单位和证据不足都会被识别',()=>{
 const row=P.enter(P.blank(),'example',pack,'B',c);
 const bad={prediction:'0',probe:'1',definition:'0',evidence:'1',t30:'0',t70:'425.94',rise:'425.94',current:'1.404',timeUnit:'µs',currentUnit:'A',timeOK:'false',currentOK:'false'};
 for(const [k,v] of Object.entries(bad)){
   row.a={...solution(),[k]:v};
   A.deepEqual(P.grade(row,pack,wave).errors,[k]);
 }
 A.equal(row.attempts,0);
});
test('40 · 同一工况一次记功，提示和答错跨存档保留，来源隔离，成绩不写原课',()=>{
 const g=LabGrowth.blank(),before=LabGrowth.stats(g),z=g.pair40=P.blank();
 for(const src of ['example','sirius','polaris']){
   const row=P.enter(z,src,pack,'B',c);row.a=solution();
   if(src==='example')P.hint(row,pack);
   if(src==='sirius'){row.a.currentUnit='A';A.equal(P.submit(row,pack,wave).pass,false);row.a=solution()}
 }
 const book=LabPack.book({slots:{},progress:{},growth:g}),stored=book.growth.pair40;
 A.deepEqual(stored,z);
 for(const [source,expected] of [['example','assisted'],['sirius','retry'],['polaris','independent']]){
   const row=P.enter(stored,source,pack,'B',c);
   for(let i=0;i<3;i++)A.equal(P.submit(row,pack,wave).credit,expected);
 }
 A.equal(Object.keys(stored.rows).length,3);
 A.deepEqual(book.slots,{});A.deepEqual(book.progress,{});A.deepEqual(LabGrowth.stats(book.growth),before);
 A.deepEqual(P.clean(stored),stored);
 A.equal(LabPack.book({slots:{},progress:{},growth:LabGrowth.blank()}).growth.pair40,undefined);
});
test('40 · 缺包、异常导入与非法模块不会执行内容或伪造空白题通过',()=>{
 const row=P.enter(P.blank(),'example',pack,'F',pack.cases[1]);
 const wrong={...row,stage:'result',credit:'independent',a:{x:'unused',current:'5'}};
 const z=P.clean({rows:{a:wrong,b:{...wrong,id:'<img>'},c:{...wrong,c:{...c,cPf:0}},d:null}});
 const restored=Object.values(z.rows);
 A.equal(restored.length,1);A.equal(restored[0].credit,'');A.equal(restored[0].stage,'answer');
 A.deepEqual(restored[0].a,{current:'5'});
 A.equal(require('../polaris/content.cjs')(require('node:path').join(__dirname,'missing-dir')),null);
 for(const mod of [{api:2},{lesson:120},{cases:[c,c]},{hints:[]},{probe:{...pack.probe,correct:99}}])A.throws(()=>P.validate({...pack,...mod}));
});
