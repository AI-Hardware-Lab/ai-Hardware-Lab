'use strict';
const T=require('./load-track.cjs');
const assert=require('node:assert/strict');
const low=+process.argv[2]||61,high=+process.argv[3]||120;
const near=(x,y,n)=>assert.ok(Math.abs(x-y)<1e-6*Math.max(.001,Math.abs(x),Math.abs(y)),n+' '+x+' vs '+y);
const str=q=>q.map(x=>+x.value.toPrecision(5)).join(', ');
let probes=0,issues=0,solved=0;
const failures=[];
for(const a of T.list){
 const {n,name,params,target,nominal,initial}=a;
 if(n<low||n>high)continue;
 try{
 const k=LabKits.get(n,name),item=LabDesign.get(k);
 const out=T.evaluate(a,nominal),bad=T.evaluate(a,initial),fault=LabKits.draft(k,'fault');
 const f=LabMeter.read(fault,k.probe);
 const dm=LabDesign.verify(k,k.doc),wrong=LabDesign.verify(k,LabDesign.starter(k));
 const mark=!dm.ok||wrong.ok||bad.pass||!out.pass||Math.abs(f.value-out.measures[0].value)<1e-6*Math.max(1e-4,Math.abs(f.value),Math.abs(out.measures[0].value));
 console.log(n,name,str(out.measures),'构建',str([bad.measures[0]]),'故障',str([f]),'设计',str(dm.rows),mark?'⚠':'');
 if(mark){issues++;failures.push(n)}
 assert.equal(LabGrade.grade(k,k.doc).level,3,'nominal should pass');
 assert.ok(LabGrade.grade(k,fault).level<3,'fault should fail');
 assert.ok(LabGrade.grade(k,LabKits.draft(k,'build')).level<3);
 assert.ok(Object.values(nominal).every(Number.isFinite));
 assert.equal(new Set(k.options).size,3);
 for(const i of [1,10,11223344]){
   for(const row of LabDrills.make(n,i).items)assert.ok(LabDrills.grade(row,String(row.answer)),row.ask);
 }
 assert.ok(!k.question.includes('undefined'));
 const rendered=new Set();
 const demo=LabSamples[103+n-61].make();
 LabMeter.read(demo,k.probe);
 const tests=[nominal,initial];if(process.argv[4]!=='quick'){
    for(const f of params)for(const v of f.choices)tests.push({...nominal,[f.path]:v});
    for(const i of [0,-1])tests.push(Object.fromEntries(params.map(f=>[f.path,f.choices.at(i)])));
 }
 for(const set of tests){
    const key=JSON.stringify(set);if(rendered.has(key))continue;
    const r=T.evaluate(a,set);
    const link=LabSync.mirror(k,set,a.name),reading=LabMeter.read(link.doc,link.probe);
    near(reading.value,r.measures[0].value,n+' mirror');
    assert.equal(r.metrics.length,3);assert.doesNotMatch(r.svg+JSON.stringify(r.metrics),/undefined|NaN|Infinity/);
    if(r.scope){for(const t of r.scope.traces)assert.ok(Number.isFinite(t.value(r.scope.span*.553)))}
    probes++;rendered.add(key);
 }
 solved++;
 }catch(e){issues++;failures.push(n);console.log('ERROR',n,name,e.stack.slice(0,590))}
}
console.log('total',solved,'trials',probes,'issues',issues,failures);process.exitCode=issues?1:0;
