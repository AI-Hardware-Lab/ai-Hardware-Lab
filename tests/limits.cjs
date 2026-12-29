'use strict';
// Exhaust all drop-down combinations. Each state has to yield a finite measurement
// and a drawable schematic. A valid solution and an invalid attempt must both exist.
const T=require('./load-track.cjs'),assert=require('node:assert/strict');
const low=+process.argv[2]||61,high=+process.argv[3]||120;
function* settings(fields,i=0,p={}){
  if(i===fields.length){yield p;return}
  const f=fields[i];
  for(const x of f.choices)yield* settings(fields,i+1,{...p,[f.path]:x});
}
let seen=0,good=0,bad=0,failures=0,k=0;const failed=new Set();
for(const a of T.list){
  if(a.n<low||a.n>high)continue;
  let pass=0,num=0;
  for(const p of settings(a.params)){
    seen++;num++;
    try{
      const r=T.evaluate(a,p);
      assert.ok(r.measures.length===3&&r.measures.every(m=>Number.isFinite(m.value)));
      assert.doesNotMatch([r.caption,r.live,r.svg,JSON.stringify(r.metrics)].join(' '),/\b(?:undefined|NaN|Infinity)\b/);
      if(r.scope){
        const {span,min,max,traces}=r.scope;
        assert.ok(min<max&&span>0&&Number.isFinite(max-min));
        for(const t of traces)for(const f of [0,.2,.73,1])assert.ok(Number.isFinite(t.value(span*f)));
      }
      if(r.pass){good++;pass++}else bad++;
    }catch(e){
      if(!failed.has(a.n))console.error('ERROR',a.n,p,e.stack.slice(0,350));
      failures++;failed.add(a.n);
    }
  }
  if(pass===num||!pass){console.error('One sided target',a.n,pass,num);failed.add(a.n)}
  if(++k%12===0)console.log(a.n,{seen,good,bad,failures});
}
console.log({lessons:k,seen,good,bad,failures,failed:[...failed]});process.exitCode=(failed.size||!k)?1:0;
