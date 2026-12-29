'use strict';
require('./load-track.cjs');
const A=LabAssess,M=LabMission,D=LabDesign,K=LabKits,C=CircuitDoc;
const assert=require('node:assert/strict');let total=0,failed=[];
for(let n=1;n<=120;n++)try{
 const k=K.get(n),spec=D.get(k);
 assert.ok(!M.blank(k).wires.length);
 for(const s of [1,2,5,7,12345,5100003,7e8,4294967295]){
   const extra=M.cases(k,s),goal=M.goal(k,extra);
   assert.equal(goal.rows.length,spec.tests.length+1);
   const result=M.verify(k,k.doc,extra);
   assert.ok(result.ok,'unachievable conditions');
   if(s===1){
      assert.throws(()=>M.verify(k,M.blank(k),extra));
      assert.ok(!M.verify(k,D.starter(k),extra).ok);
      const plan=M.boardPlan(k);assert.ok(!JSON.stringify(plan).includes('undefined'));
   }
   total++;
 }
}catch(e){failed.push([n,e.message.slice(0,90)])}
console.log({total,failed});assert.equal(failed.length,0);
