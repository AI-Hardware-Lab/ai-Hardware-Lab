'use strict';
require('./load-track.cjs');
const S=LabStock,assert=require('node:assert/strict');
const P=LabPath,G=LabGrowth;
let cases=0,variants=0,both=0;
assert.equal(S.map.length,120);assert.equal(new Set(S.map).size,S.list.length);
for(const p of S.list){
 if(p.link)assert.ok(S.refs[p.link]?.[1].startsWith('https://'));
 for(let i=0;i<3;i++){
  cases++;
  for(const fee of [0,1,3,5,10,20])for(const policy of [0,1]){
   const {all,viable,first,better}=S.survey(p,i,fee,policy);
   assert.ok(first?.ok&&viable.length<all.length);
   assert.equal(all.length,p.slots.reduce((s,a)=>s*a.choices.length,1));
   assert.equal(new Set(all.map(r=>String(r.indices))).size,all.length);
   const cmp=x=>policy?x.count*100000+x.total:x.total*100000+x.count;
   const goal=Math.min(...all.filter(x=>x.ok).map(cmp));
   for(const r of all){
     variants++;
     assert.ok(r.tests.every(t=>typeof t.x==='number'&&Number.isFinite(t.x)&&typeof t.ok==='boolean'&&t.ok===(t.x>=t.lo-1e-10&&t.x<=t.hi+1e-10)));
     assert.ok(r.tests.length>=2);
     const money=r.pick.reduce((s,c)=>s+c.count*(c.fen+fee),0);
     assert.ok(r.count>=1&&Number.isInteger(money));assert.equal(r.total,money);
     assert.equal(better(r),r.ok&&cmp(r)===goal);
     if(r.ok&&!better(r)&&first.total<r.total&&first.count<r.count)both++;
   }
   assert.equal(cmp(first),goal);
  }
 }
}
assert.ok(both);
const div=S.list[0];const d=S.calc(div,0,[2,1]);
assert.ok(d.ok);for(const test of d.tests)assert.ok(test.ok);
const b=S.calc(S.list[5],0,[1,2]);assert.ok(b.ok);
assert.ok(Math.abs(b.tests[0].x-7*5/12/5)<1e-10);
const g=G.blank();
for(let n=1;n<=120;n++){
 const {plan:p,s}=S.get(g,n);assert.equal(p.id,S.map[n-1]);
 s.choices=S.survey(p,s.scenario).first.indices;s.ever=true;
 s.memo='测试 '+n;s.checked=true;
}
const state=P.clean(JSON.parse(JSON.stringify(g.path)));
for(let n=1;n<=120;n++){
 const {plan:p,s}=S.get({path:state},n);assert.ok(s.checked);
 assert.equal(s.memo,'测试 '+n);assert.ok(S.calc(p,s.scenario,s.choices).ok);
 S.get({path:state},n,p.id%S.list.length+1);
 assert.equal(S.get({path:state},n,p.id).s.memo,'测试 '+n);
}
console.log('PASS BOM choice checks',cases,'situations,',variants,'evaluations,',both,'both cheaper and fewer parts');
