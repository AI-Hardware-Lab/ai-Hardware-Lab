'use strict';
const assert=require('node:assert/strict');
require('../copper.js');
const {track,pad,disc,dist,area,same,elbow,touch,gap,sub}=LabCopper;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
const a=track([0,4],[4,0],.4),b=track([0,0],[4,4],.25),c=track([0,0],[4,4],.25,1);
assert.ok(touch(a,b)&&!touch(a,c));
assert.ok(touch(a,disc([2,2],.6))&&touch(c,disc([2,2],.6)));
assert.ok(!touch(pad([2,2],1,1),c));
near(gap(a,pad([4,4],2,2)),Math.sqrt(2)-.2);
near(gap(pad([0,0],2,2),disc([4,5],.8)),4.6);
near(gap(pad([0,0],1,2),pad([2,1],1,2)),1);
near(gap(track([0,0],[2,0],.25),track([1,1],[3,1],.5)),.625);
near(area([[2,1],[3,0],[4,1],[3,2]]),2);
let tests=0;
for(let i=-12;i<=12;i++)for(let j=-10;j<=10;j++)for(let m=0;m<4;m++){
 const target=[i*.25,j*.25],z=elbow([0,0],target,m);
 assert.ok(same(z[0],[0,0])&&same(z.at(-1),target));
 for(let t=1;t<z.length;t++){
   const [x,y]=sub(z[t],z[t-1]);assert.ok(!x||!y||Math.abs(x)===Math.abs(y));
   assert.ok(dist(z[t],z[t-1])>0);
 }
 const w=track(target,[j,-i],.2,m%2);
 for(const v of [a,b,pad([1,1],.7,.3,1),disc([1,0],.55)]){
   near(gap(w,v),gap(v,w));assert.equal(touch(w,v),touch(v,w));tests++;
 }
}
console.log('PASS two-layer pads, vias, elbows, clearance',tests);
