'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.resolve(__dirname,'../lab-next/chapter2/reading/index.html'),'utf8');
const source=html.match(/<script id="circuit-model">([\s\S]*?)<\/script>/)[1];
const model=vm.runInNewContext(source+'\nCircuit',{}, {timeout:1000});
const ref=[[0,1],[2,3],[4,5],[6,7]];
function* pairings(list){
  if(!list.length){yield [];return}
  for(let i=1;i<list.length;i++){
    const tail=list.slice(1,i).concat(list.slice(i+1));
    for(const rest of pairings(tail))yield [[list[0],list[i]],...rest];
  }
}
test('2.1 · every one-to-one pairing requires the specified four networks before power',()=>{
  let count=0,accepted=0;
  for(const p of pairings([0,1,2,3,4,5,6,7])){
    count++;
    if(model.check(p)){
      assert.equal(model.solve(p,330,3,4),null);
    }else{
      accepted++;assert.deepEqual(p,ref);
    }
  }
  assert.equal(count,105);assert.equal(accepted,1);
  assert.equal(model.check([[5,4],[7,6],[1,0],[3,2]]),'');
});
test('2.1 · wrong polarity, bypasses, partial circuits and repeated pins are diagnosed',()=>{
  for(const [lines,why] of [[[[0,7]],/正负端/],[[[3,4]],/限流/],[[[1,2]],/开关/],
    [[[5,6]],/绕过/],[[[4,6],[5,7]],/接反/],[ref.slice(0,3),/补全/],[[[1,2],[2,3]],/一次|一根/]]){
    assert.match(model.check(lines),why);
    assert.equal(model.solve(lines,330,0,1),null);
  }
});
test('2.1 · signed voltage and loop current at 3 loads × 64 probe placements',()=>{
  const volts=[3.3,3.3,3.3,3.3,2,2,0,0];
  for(const [ohms,expected] of [[220,'5.91'],[330,'3.94'],[1000,'1.30']]){
    for(let a=0;a<8;a++)for(let b=0;b<8;b++){
      const {ma,v}=model.solve(ref,ohms,a,b);
      assert.equal(ma.toFixed(2),expected);
      assert.ok(Math.abs(v-(volts[a]-volts[b]))<1e-10);
      assert.ok(Math.abs(ma*ohms/1000+2-3.3)<1e-10);
    }
  }
  assert.equal(model.solve(ref,0,0,1),null);
  assert.equal(model.solve(ref,330,8,1),null);
  assert.doesNotMatch(html,/<script [^>]*src=|<link [^>]*stylesheet|https?:\/\//i);
});
