/* Independent circuit audits. A hidden fault is selected from offline-tested
   mutations. Every answer is derived afresh from the public component models. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,K=LabKits,I=LabInstruments,M=LabMotion,G=LabGrowth,P=LabPath;
const copy=structuredClone;
const typeText={set:'型号或参数不符',open:'端子开焊',joint:'端子接触电阻过大',reverse:'两端装反'};
function faulty(d,[id,kind,field,v]){
 switch(kind){
 case 'set':{
    const q=copy(d),p=E.at(q,id);p[field]=typeof p[field]==='boolean'?!!v:v;return C.validate(q);
 }
 case 'open':return E.inject(d,id,'open',+field);
 case 'joint':return E.inject(d,id,'joint',+field,{ohms:v});
 case 'reverse':return E.inject(d,id,'flip');
 default:throw Error('未知故障类型。');
 }
}
function probes(d){
 return [...E.channels(d).flatMap(p=>[p.id+'.v',p.id+'.i']),
  ...E.pins(d).filter(x=>E.at(d,x.split(':')[0]).type!=='ground').map(p=>p+'|GND')];
}
function compare(a,b,unit='V'){
 const diffs=Float64Array.from(b,(v,i)=>v-a[i]),d=I.stats(diffs),normal=I.stats(a),bad=I.stats(b);
 const floor=unit==='A'?5e-9:2e-6;
 let index=0;
 for(let i=1;i<diffs.length;i++)if(Math.abs(diffs[i])>Math.abs(diffs[index]))index=i;
 return {normal,bad,index,dtPeak:d.peak,signal:d.peak/Math.max(normal.peak,bad.peak,floor*100),changed:d.peak>Math.max(normal.peak*.005,floor)};
}
function evidence(d,bad,expr){
 const a=I.capture(d,[expr]),b=I.capture(bad,[expr]);
 const unit=expr.endsWith('.i')?'A':'V',normal=a.traces[0],after=b.traces[0];
 return {...compare(normal,after,unit),dt:a.dt,unit,lines:[normal,after]};
}
function display(d,probe){
 const [red,black]=probe.split('|');
 if(black)return E.pinName(d,red)+' 对 '+(black==='GND'?'地':E.pinName(d,black));
 const [id,mode]=red.split('.'),p=E.at(d,id);
 return id+(mode==='i'?' · 流入'+E.describePin(p,0):' · '+E.describePin(p,0)+' 减 '+E.describePin(p,1));
}
function issues(d){
 const all=probes(d);
 const stats=I.capture(d,all);
 return {all,stats};
}
function scoreFault(d,trial,base){
 const abnormal=faulty(d,trial),{all,stats}=base;
 const run=I.capture(abnormal,all);
 if(CircuitEngine.create(abnormal).floatingGates.length)throw Error('floating gate');
 const diff=all.map((k,i)=>{
    const a=stats.traces[i],b=run.traces[i],x=compare(a,b,k.endsWith('.i')?'A':'V');
    if(x.bad.peak>(k.endsWith('.i')?200:500))throw Error('implausible');
    return {key:k,...x};
 }).filter(x=>x.changed&&x.signal>.017).sort((a,b)=>b.signal-a.signal);
 return diff;
}
const Challenges={faulty,issues,probes,scoreFault,evidence,compare,display,typeText};
globalThis.LabChallenge=Challenges;
})();
