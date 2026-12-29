'use strict';
require('./load-track.cjs');
const {LabDepth:L,LabGrowth:G,LabDrills:D,LabConcepts:C,LabRoute:R,LabPath:P}=globalThis,assert=require('node:assert/strict');
const count=+process.argv[2]||120;
assert.equal(L.list.length,count);
const g=G.blank();
let trials=0;
for(const key of ['why','ask','measure','explain'])assert.equal(new Set(L.list.map(d=>d[key])).size,count,key);
const profile=(num)=>[LabInside.list.length,LabProduct.list.length,LabBoard.list.length,LabOpen.list.length][num];
for(const d of L.list){
 const {n}=d;
 for(const [i,k] of ['inside','product','board','open'].entries())assert.ok(d[k]>0&&d[k]<=profile(i));
 assert.equal(new Set(d.options).size,3);
 for(const section of ['why','measure','explain'])assert.ok(d[section].length>=26,n+' '+section);
 const s=L.get(g,n),t=L.sel(n,s.seed,s.option);
 if(n===1){
    assert.equal(t.q.unit,'V');assert.equal(t.trend,2);
    assert.equal(L.why(n,t,'0.988').type,'legacy');
    assert.equal(L.why(n,t,'2.3121').type,'previous');
 }
 for(let seed=1;seed<=14;seed++){
    const z=L.trials(n,seed*7432233);
    assert.ok(z.length);
    for(const p of z){
       const {base,set,i,j,q,trend}=p;
       assert.deepEqual(set.inputs.map((it,k)=>it.value!==base.inputs[k].value?k:-1).filter(k=>k>=0),[i]);
       assert.ok(p.field&&p.field.name);
       assert.equal(q.unit,base.items[j].unit);
       assert.notEqual(p.origin.answer,q.answer);
       assert.ok(trend===1||trend===2);
       const eq=C.solution(n,set,j);
       assert.ok(!/undefined|NaN|Infinity/.test(eq),eq);
       assert.ok(D.grade(q,D.fmt(q.answer,9)));
       trials++;
    }
 }
 s.choice=2;assert.equal(L.submit(g,n,'reason'),false);
 s.judged=false;s.choice=1;assert.equal(L.submit(g,n,'reason'),true);
 s.note='记录 '+n;
 s.trend=3-t.trend;s.v=String(t.q.answer);assert.equal(L.submit(g,n,'transfer'),false);
 assert.ok(R.evidence(g,n).all.includes('transfer'));assert.equal(L.submit(g,n,'transfer'),undefined);
 s.checked=false;s.trend=t.trend;assert.equal(L.submit(g,n,'transfer'),true);
 assert.ok(!R.evidence(g,n).all.length);
 const old=L.token(n,s);L.revision(g,n);assert.notEqual(old,L.token(n,s));
 const pick=L.sel(n,s.seed);s.v=String(pick.q.answer);s.trend=pick.trend;
 P.help(g,n,'transfer',L.token(n,s),1);s.hint=true;
 assert.equal(L.submit(g,n,'transfer'),true);assert.equal(s.correct,true);
 assert.equal(s.note,'记录 '+n);
 assert.equal(R.evidence(g,n).streak,0);
}
assert.deepEqual(G.clean(JSON.parse(JSON.stringify(g))).path,g.path);
console.log('PASS depth',count,'lessons,',trials,'single-variable comparisons, new controls / misconception / retry / restore');
