'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../cards');require('../drills');require('../growth');require('../projects');require('../clinic');
require('./load-track.cjs');
const G=LabGrowth,D=LabDrills,P=LabProjects,L=LabClinic;
const total=D.sets.length;
test('one field and three quantitative problems for every class, deterministic permutations and precision',()=>{
 assert.equal(LabCards.list.length,total);
 for(let n=1;n<=total;n++){
    const cases=new Set(),positions=new Set();
    for(let z=1;z<=300;z++){
       const {caseText,items}=D.make(n,z*100241);
       cases.add(caseText);assert.equal(items.length,4);
       assert.ok(!/undefined|NaN|Infinity|0\.0+\d{10}/.test(caseText),n+' '+caseText);
       assert.equal(new Set(items[3].options).size,3,n+' unique options');
       positions.add(items[3].answer);
       for(const [j,x] of items.entries()){
         assert.ok(x.ask&&x.method&&Number.isFinite(x.answer)&&Number.isFinite(x.tol));
         assert.ok(D.grade(x,D.fmt(x.answer)),n+' answer '+x.answer);assert.ok(!D.grade(x,''));
         assert.ok(!D.grade(x,x.answer+Math.max(1,3*x.tol)));
         if(j===3)assert.equal(x.options[x.answer],LabCards.list[n-1].answer);
       }
    }
    assert.ok(cases.size>=3,n+' scenarios');assert.equal(positions.size,3,n+' shuffled answer');
 }
 assert.equal(D.number('−１．２５'),-1.25);assert.ok(Number.isNaN(D.number('0x10')));assert.equal(D.number('1e-6'),1e-6);
});
function solve(g,n,day,seed=1,wrong=false){
 const r=G.lesson(g,n),d=G.newSet(r,seed);
 for(const [j,q] of D.make(n,d.seed).items.entries()){
   d.a[j]=D.fmt(q.answer+(wrong&&!j?Math.abs(q.answer)+1:0));
   assert.equal(G.grade(g,n,j,day),!(wrong&&!j));
   assert.equal(G.grade(g,n,j,day),undefined);
 }
}
test('spaced review, missed items and incomplete retry survive backup',()=>{
 const g=G.blank(),a='2026-12-31',b='2027-01-01';
 G.visit(g,1,a,91);solve(g,1,a,1,true);const r=g.lessons[1];
 assert.equal(r.stage,0);assert.equal(r.miss,1);assert.equal(G.due(g,a).length,1);
 assert.deepEqual(G.clean(JSON.parse(JSON.stringify(g))),g);
 solve(g,1,a,2);assert.equal(r.done,15);assert.equal(r.miss,0);assert.equal(r.stage,1);assert.equal(r.due,b);
 solve(g,1,a,3);assert.equal(r.stage,1);
 solve(g,1,b,4);assert.equal(r.stage,2);assert.equal(r.due,'2027-01-04');
 assert.equal(G.stats(g).passes,4);assert.equal(G.stats(g).sec,91);
 assert.equal(G.stats(g).a,16);assert.equal(G.stats(g).k,15);
 assert.deepEqual(G.clean(g),g);
});
test('every stage has 24 deterministic scored problems, unfinished papers reopen and submission is idempotent',()=>{
 for(let i=1;i<=total/12;i++){
    let g=G.blank();const seed=1234*i,t=Date.parse('2026-12-31T15:31:20Z'),p=G.start(g,i,seed,t),q=G.paper(i,seed);
    assert.equal(new Set(q.map(x=>x.n)).size,12);assert.equal(q.filter(x=>x.j===3).length,12);
    p.a=q.map((x,j)=>j<3?'':String(x.answer));p.index=11;
    g=G.clean(g);assert.deepEqual(G.start(g,i),p);
    assert.equal(G.finish(g,i,t+12000),21);assert.equal(G.finish(g,i,t+13000),undefined);
    assert.equal(g.exams[i].history.length,1);assert.equal(g.exams[i].history[0][2],12);
    assert.equal(G.stats(g).nowrong,3);
    assert.deepEqual(G.clean(g),g);
 }
});
test('project and lab checks allow multiple valid parameter sets, no free pass from defaults',()=>{
 function grid(input,fn,a=[]){if(input.length===a.length)fn(a);else input[a.length][2].forEach((_,k)=>grid(input,fn,[...a,k]))}
 assert.equal(P.list.length,total/10);
 for(const x of P.list){
   assert.ok(!P.marks(x.id,{a:[]}).ok);assert.equal(x.jobs.length,3);
   const unique=new Set();
   for(const [num,k] of x.jobs){assert.ok(num<=total&&num>=1);unique.add(num);assert.ok(['design','build','fault'].includes(k))}
   assert.equal(unique.size,3);
   let passes=0;
   grid(x.parts,a=>{
     const res=P.marks(x.id,{a});assert.equal(res.rows.length,4);
     for(const t of res.rows)assert.ok(Number.isFinite(t.value));
     passes+=Number(res.ok);
   });
   assert.ok(passes>=2,x.name+' solutions '+passes);
 }
 for(const t of L.sheets){
   assert.ok(L.evaluate(t,{a:[String(t.answer),String(t.value)]},true).ok);
   assert.ok(!L.evaluate(t,{a:['','']},true).ok);
 }
 for(const t of L.layouts){
   assert.ok(L.evaluate(t,{a:[String(t.where),String(t.route)]},false).ok);
   assert.ok(!L.evaluate(t,{a:['','']},false).ok);
 }
});
test('backup normalizer drops unknown data and invalid dates and protects number ranges',()=>{
 const raw={days:{'2026-02-31':{},'2026-01-01':{sec:9e15,a:-2,k:4,ids:[1,1,-2,1e7]}},lessons:{1:{n:10,last:'bad',done:999,drill:{seed:1,index:120,checked:15,credited:true,a:['','','','']}}},projects:{1:{finished:'bad',a:'bad'}},goal:-1};
 const data=G.clean(raw);assert.deepEqual(Object.keys(data.days),['2026-01-01']);assert.deepEqual(data.days['2026-01-01'],{sec:0,a:0,k:0,ids:[1]});
 assert.equal(data.lessons[1].done,0);assert.equal(data.lessons[1].n,1);assert.equal(data.lessons[1].drill.credited,false);
 assert.equal(data.projects[1].finished,'');assert.equal(data.goal,20);
});

test('Recent lesson order is preserved when reopening a course on the same day',()=>{
 const g=G.blank(),day='2026-11-29';
 for(const i of [1,4,120,4,4])G.visit(g,i,day,7);
 const clean=G.clean(g);
 assert.deepEqual(clean.days[day].ids,[1,120,4]);assert.equal(clean.days[day].sec,35);
 assert.equal(clean.lessons[4].sec,21);
});
