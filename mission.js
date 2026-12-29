/* The learner receives parts without nets, fixed interface conditions,
   performance limits and one controlled variation of operating conditions. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,D=LabDesign,A=LabAssess,K=LabKits,M=LabMotion;
function blank(k){
 const d=D.starter(k);
 d.wires=[];d.parts=d.parts.filter(p=>p.type!=='junction');
 d.name='独立考核 · '+k.id;
 return C.validate(d);
}
function change(doc,trial){
 const copy=structuredClone(doc),p=E.at(copy,trial.id);
 if(!p||!Object.hasOwn(p,trial.key))throw Error('缺少工况器件 '+trial.id);
 p[trial.key]=+(p[trial.key]*trial.factor).toPrecision(12);
 return C.validate(copy);
}
function cases(k,seed){
 const spec=D.get(k),ref=k.doc,{mix,pick}=A.rng(seed);
 const group=E.fields(ref).filter(f=>f.v>0&&['value','offset','freq','iset','rin','rOn','temp','rst','duty','rs','flux','r','rpm','speed','vth','rint','emf','vf','esr','rcoil','res'].includes(f.key));
 const controls=group.filter(f=>!spec.adjustable.includes(f.path));
 const drives=controls.filter(f=>['dc','sine','square','current','generator','eload','battery'].includes(E.at(ref,f.id).type));
 const testable=[...new Set([...mix(drives),...mix(controls),...mix(group)])];
 const makeProbe=key=>key.split('.').slice(0,2).join('.')+'.rms';
 const [main,key]=k.probe.split('.');
 const paths=[...new Set([makeProbe(k.probe),main+'.v.rms',main+'.i.rms',...k.watch.map(w=>w.includes('.')?makeProbe(w):w+'.v.rms')])];
 for(const item of testable)for(const factor of mix([.95,1.05,.97,1.03])){
    try{
      const t={...item,factor},test=change(ref,t);
      for(const path of paths){
        const result=M.measure(test,path);
        if(result.error||Math.abs(result.value)<(result.unit==='A'?1e-8:1e-6))continue;
        const span=pick([.055,.06,.075,.08,.09,.1]);
        return {...t,probe:path,label:result.label,unit:result.unit,low:result.value*(1-span),high:result.value*(1+span),
          why:'将 '+item.name+' 临时调整到提交值的 '+Math.round(factor*100)+'%，其余条件保持不变。'};
      }
    }catch(err){}
 }
 throw Error('第 '+k.id+' 课缺少可复测的变化工况。');
}
function verify(k,doc,extra){
 const d=C.validate(doc);
 if(!d.wires.length)throw Error('尚未布线。先把电源、地、输入与负载连起来。');
 const result=D.verify(k,d),test=change(d,extra);
 const r=LabMeter.read(test,extra.probe,k.base);
 const on=r.value>=extra.low&&r.value<=extra.high;
 return {rows:[...result.rows,{...extra,...r,why:extra.why,ok:on}],ok:result.ok&&on};
}
function goal(k,extra){
 const spec=D.get(k),rows=[...D.describe(k),extra];
 return {spec,rows,paths:spec.adjustable.map(path=>{
   const [id,key]=path.split('.');return id+' '+LabGrade.fieldInfo(E.at(k.doc,id),key)[0];
 })};
}
function boardPlan(k){
 // Describe external fixtures while leaving internal routing to the learner.
 const fixed=new Set(['sine','square','dc','generator','current','voltmeter','ammeter','eload','dmm','battery']);
 const labels={'0':'GND'};
 const refs=new Map();
 const pins=Object.fromEntries(k.rows.map(([type,id,signals])=>[id,signals.split(' ')]));
 let index=0;
 for(const p of E.channels(k.doc)){
   const list=pins[p.id];if(!list)continue;
   list.forEach((signal,i)=>{
      if(!labels[signal])labels[signal]='N'+(++index);
      const r=refs.get(signal)||[];r.push({id:p.id,fixed:fixed.has(p.type),key:p.id+':'+i,chip:C.pins(p).length>2});
      refs.set(signal,r);
   });
 }
 const pairs=[];
 for(const [signal,row] of refs){
   if(!row.some(t=>t.fixed))continue;
   const exposed=row.filter(t=>t.fixed||t.chip);
   if(exposed.length<1)continue;
   pairs.push([labels[signal],exposed.map(t=>E.pinName(k.doc,t.key))]);
 }
 return pairs;
}
globalThis.LabMission={blank,cases,change,verify,goal,boardPlan};
})();
