'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('./load-track.cjs');require('../concepts');
const C=LabConcepts,D=LabDrills;
function* all(p,n=0,x=[]){
 if(n>=p.length){yield x;return}
 for(const k of p[n].values)yield* all(p,n+1,[...x,k]);
}
// Developer-authored formula strings only. No dynamic script evaluation ships in the app.
test('all 360 worked solutions agree with every offered numerical scenario',()=>{
 assert.equal(C.list.length,120);
 let count=0,bad=[];
 for(const row of C.list){
  const {n}=row,obs=C.observed[n],init=D.make(n,12345);
  assert.equal(row.fields.length,init.inputs.length);
  const compile=(obs?obs[2]:row.formula).map(s=>new Function('a','b','c','d','e','f','g','x','y','const {sqrt,exp,min,max,ceil,floor,log:ln,PI:pi}=Math;return '+s.replaceAll('^','**')));
  for(const p of all(init.inputs)){
    count++;const sheet=D.make(n,12345,p),r=sheet.items;
    const args=obs?obs[1](p):[...p];args.length=7;args.push(r[0].answer,r[1].answer);
    for(let j=0;j<3;j++){
      const a=compile[j](...args);
      if(!D.grade(r[j],String(a))||Math.abs(a-r[j].answer)>Math.max(1,Math.abs(a))*1e-7){
        bad.push([n,j,p,a,r[j].answer]);break;
      }
      assert.doesNotMatch(C.solution(n,sheet,j),/undefined|NaN|Infinity|—/);
    }
    if(bad.at(-1)?.[0]===n)break;
  }
 }
 console.log('Checked',count,'parameter sets');assert.deepEqual(bad,[]);
});
test('feedback distinguishes reference, load, scale, polarity and switching errors',()=>{
 const s=D.make(1,12345,[5,10,10,10]),d=(j,v)=>C.diagnose(1,j,s,s.items[j],v).type;
 assert.equal(d(1,3.333),'reference');assert.equal(d(1,2.5),'load');assert.equal(d(0,20),'series');
 assert.equal(d(1,1667),'scale');assert.equal(d(2,3.333),'polarity');
 for(let i=1;i<=120;i++){
   const p=D.make(i);
   for(const [k,q] of p.items.entries())assert.ok(C.diagnose(i,k,p,q,0).label);
 }
});
