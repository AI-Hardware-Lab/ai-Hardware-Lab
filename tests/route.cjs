'use strict';
require('./load-track.cjs');
const R=LabRoute,G=LabGrowth,P=LabPath,D=LabDrills,assert=require('node:assert/strict');
const day='2026-12-29',tomorrow=G.shift(day,1),after=G.shift(day,2);
{
 const g=G.blank();
 assert.equal(R.data(g).queue[0].cmd,'pathStart:1');assert.equal(R.data(g).stats.first,0);
 const intro=R.start(g);
 for(let i=0;i<intro.length;i++){
   if(i===3){intro[i].a='0';assert.equal(R.evaluateStart(g,i,day),false);intro[i].checked=false}
   intro[i].a=String(R.basics[i].answer);assert.ok(R.evaluateStart(g,i,day));
 }
 assert.equal(R.data(g).pick.depth,3);assert.equal(R.data(g).stats.first,6);
 assert.equal(R.data(g).stats.correct,5);assert.equal(R.data(g).stats.solved,6);
 assert.equal(R.data(g).weak.length,0);
 assert.deepEqual(G.clean(JSON.parse(JSON.stringify(g))).path,g.path);
}
{
 const g=G.blank(),h=(t,l)=>P.help(g,18,'bom',t,l);
 assert.ok(h(21,1));assert.ok(!h(21,1));assert.ok(h(21,2));
 P.record(g,18,'bom',21,true,null,day);
 P.record(g,18,'bom',22,false,{type:'rating',label:'最低输入'},day);
 P.record(g,18,'bom',21,true,null,day);
 assert.ok(!h(21,1));assert.ok(P.lookup(g,18,'bom',22).first);assert.equal(P.summary(g).first,2);
 P.record(g,18,'bom',22,true,null,day);
 assert.equal(P.summary(g).solved,2);assert.equal(P.summary(g).independent,0);
 const clean=G.clean(JSON.parse(JSON.stringify(g)));
 assert.deepEqual(clean.path,g.path);
 P.record(clean,18,'bom',21,true,null,tomorrow);
 assert.equal(P.summary(clean).delayed,0);
 P.record(clean,18,'bom',23,false,null,tomorrow);
 P.record(clean,18,'bom',24,true,null,tomorrow);
 assert.equal(P.summary(clean).delayed,1);assert.equal(P.summary(clean).retained,0);
 P.help(clean,18,'bom',25,2);P.record(clean,18,'bom',25,true,null,after);
 assert.equal(P.summary(clean).delayed,2);assert.equal(P.summary(clean).recall,1);assert.equal(P.summary(clean).retained,0);
}
{
 const g=G.blank(),r=G.lesson(g,1);r.done=15;r.stage=5;r.revision=4;r.last=day;
 const old={0:{exercises:[{ok:true},{ok:true}]}},desk={1:{fault:true,build:true,design:true}};
 const a=R.data(g,old,desk);
 assert.equal(a.pick.depth,6);assert.equal(a.pick.standalone,0);assert.equal(a.stats.first,0);
 assert.equal(a.pick.steps[2].done,true);
 assert.equal(R.data(g,{},desk).pick.depth,1);
 const pr=R.data(g,{},desk,10);
 assert.ok(pr.queue[0]);assert.ok(pr.queue[0].n<10);
 g.path=P.empty();g.path.mode=1;
 assert.equal(R.data(g,{},desk,10).queue[0].cmd,'to:exam:10');
 g.path.mode=2;assert.equal(R.data(g,{},desk,10).queue[0].cmd,'to:read:10');
}
let cnt=0;
for(let n=1;n<=120;n++){
 const g=G.blank(),r=G.lesson(g,n),d=G.newSet(r,475);
 d.a[2]='34';const before=JSON.stringify(r);
 for(const day1 of [day,tomorrow]){
    const item=R.open(g,n,n%3,day1),set=D.make(n,item.seed);
    assert.notEqual(set.caseText,D.make(n,d.seed).caseText);
    const q=set.items[item.j];item.a=String(q.answer);
    assert.ok(R.grade(g,n,day1).ok);
    assert.equal(R.grade(g,n,day1),undefined);
    assert.equal(JSON.stringify(r),before);
    assert.equal(R.nextDate(g,n),day1===day?tomorrow:G.shift(tomorrow,3));
    cnt++;
 }
 assert.equal(P.summary(g).retained,1);
 const future=R.nextDate(g,n),x=R.open(g,n,n%3,tomorrow,true);
 x.a=String(D.make(n,x.seed).items[x.j].answer);assert.ok(R.grade(g,n,tomorrow).ok);
 assert.equal(R.nextDate(g,n),future);
 const u=R.open(g,n,n%3,future);u.a='99999999999999999999999';assert.equal(R.grade(g,n,future).ok,false);
 u.checked=false;u.a=String(D.make(n,u.seed).items[u.j].answer);
 assert.equal(R.open(g,n,n%3,future,true).seed,u.seed);assert.ok(R.grade(g,n,future).ok);
 assert.equal(R.nextDate(g,n),G.shift(future,1));assert.equal(P.summary(g).delayed,2);assert.equal(P.summary(g).recall,1);
 assert.deepEqual(G.clean(JSON.parse(JSON.stringify(g))).path,g.path);
}
console.log('PASS route: first, assisted, prior evidence and dates, new drills',cnt,'with retries and rollovers');
