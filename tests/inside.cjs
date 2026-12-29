'use strict';
require('./load-track.cjs');
const assert=require('node:assert/strict'),I=LabInside,G=LabGrowth,D=LabDrills;
const approx=(x,y,abs=1e-7)=>assert.ok(Math.abs(x-y)<=abs,x+' ≠ '+y);
let cases=0,frames=0,paths=0;
const g=G.blank();
assert.equal(I.list.length,23);
for(const d of I.list){
 const id=d.id,n=LabDepth.list.find(a=>a.inside===id).n;
 assert.ok(LabRefs.list(id,true).length);
 function visit(i,a){
   if(i<d.fields.length){for(const v of d.fields[i].values)visit(i+1,a.concat(v));return}
   const m=I.run(id,a),s=I.traces(m,160);
   cases++;
   assert.ok(m.end>0);assert.ok(m.bands.length>=2);
   assert.ok(D.grade({answer:m.ask[1],tol:Math.max(1e-8,Math.abs(m.ask[1])*.012)},I.f(m.ask[1],7)));
   assert.ok(m.results.every(x=>Number.isFinite(x[1])));
   m.bands.forEach(([t],j)=>{
      assert.ok(t>=0&&(!j||t>m.bands[j-1][0])&&t<m.end);
      const z=m.read(t);assert.equal(z.at,j);
      const svg=I.art(id,m,z,a);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity|>#[0-9a-f]{6}</);assert.equal(svg.split('data-pp="inPart:').length,4);
      paths++;
   });
   for(const z of s){
     const {t,at,v,flow,charge,control,more}=z;
     assert.ok([t,...v,flow,charge,control].every(Number.isFinite));
     assert.equal(v.length,m.traces.length);
     frames++;
     switch(id){
       case 2:approx(v[0]+a[1]*v[1],at<2?a[0]:0);break;
       case 4:assert.ok(v[2]>=.19999999);approx(v[1]*a[1]/1000+v[2],5);break;
       case 5:if(at===2){approx(v[0],4);approx(more.ig,m.results[0][1])}break;
       case 6:approx(v[0]-a[0],v[1]);break;
       case 7:if(at===3)assert.ok(v[2]<=.25*a[2]+1e-6);break;
       case 8:approx(v[2],a[0]*v[0]*v[0]/2);break;
       case 11:assert.ok(v[1]<=3.3);approx((v[0]-v[1])*a[0]+.1*v[0],v[2]);break;
       case 12:case 13:assert.ok(v[2]>0);break;
       case 14:assert.ok(v[1]<=2.5);if(at>=1)approx(v[1],m.read(m.end).v[1]);break;
       case 16:approx(v[2]+v[1]*a[2],5);break;
       case 17:approx(v[2],3.3*v[1]/(a[0]+v[1]));break;
       case 18:approx(v[0]-v[1],v[2]);break;
       case 19:approx(v[1]+a[1]*v[2],a[0]);break;
       case 22:approx(v[1]+more.ind,v[2]);break;
     }
   }
   if([12,13].includes(id)){
      const p=m.bands[1][0],lo=m.read(0).v[2],hi=m.read(p).v[2];
      approx(m.read(0).v[1]*p+m.read(p).v[1]*(m.end-p),0);
      approx(lo,m.read(m.end).v[2]);approx((lo+hi)/2,id===12?1:6/a[0]);
   }
 }
 visit(0,[]);
 const a=I.state(g,id);a.pin=a.values.slice();a.picked=(a.aim+1)%3+1;
 assert.equal(I.grade(g,n,id,'symbol'),false);
 a.noted=false;a.picked=a.aim+1;
 assert.equal(I.grade(g,n,id,'symbol'),true);
 a.typed=String(I.paper(id,a).answer);assert.equal(I.grade(g,n,id,'inside'),true);
 assert.equal(I.grade(g,n,id,'inside'),undefined);I.reset(id,a);
 assert.equal(a.typed,'');assert.equal(a.checked,false);
}
assert.deepEqual(G.clean(JSON.parse(JSON.stringify(g))).path,g.path);
console.log('PASS internal processes',cases,'parameter sets,',frames,'scope samples,',paths,'transition diagrams, waveform constraints, energy and continuity, clean / grade / retry');
