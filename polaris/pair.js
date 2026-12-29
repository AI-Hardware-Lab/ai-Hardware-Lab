/* LEARN-P0. Plain data in, normalized evidence out. The classroom owns navigation and storage. */
(()=>{
'use strict';
const api=1,fields=['rK','count','cPf','tolPct','limitNs','vddV','volV','maxMa'];
const groups=['prediction','probe','definition','evidence'];
const token=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(s);
const text=(s,n=600)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
function ensure(ok,what){if(!ok)throw Error('LEARN-S1 · 请检查 '+what)}
function condition(x){
 ensure(x&&Number.isFinite(x.rK)&&x.rK>=1&&x.rK<=10&&[1,2,3].includes(x.count)
   &&Number.isInteger(x.cPf)&&x.cPf>=50&&x.cPf<=400&&[0,5].includes(x.tolPct)
   &&[300,1000].includes(x.limitNs)&&x.vddV===3.3&&x.volV===.4&&x.maxMa===3,'工况或单位');
 return Object.fromEntries(fields.map(k=>[k,x[k]]));
}
function classroom({r,count,c,ns}){
 return condition({rK:r,count,cPf:c,tolPct:0,limitNs:ns,vddV:3.3,volV:.4,maxMa:3});
}
function validate(x){
 ensure(x?.api===api&&x.lesson===40&&token(x.id)&&text(x.title,80)&&text(x.intro),'api / lesson / id / title / intro');
 ensure(Array.isArray(x.hints)&&x.hints.length>0&&x.hints.length<=5&&x.hints.every(v=>text(v))&&text(x.solution,1200),'hints / solution');
 for(const k of groups){
   const a=x[k];
   ensure(text(a?.prompt)&&Array.isArray(a.choices)&&a.choices.length>=2&&a.choices.length<=6&&a.choices.every(v=>text(v,180))&&new Set(a.choices).size===a.choices.length&&Number.isInteger(a.correct)&&a.correct>=0&&a.correct<a.choices.length&&text(a.feedback),k);
 }
 ensure(Array.isArray(x.cases)&&x.cases.length>0&&x.cases.length<=24,'cases');
 const ids=new Set();
 for(const c of x.cases){
   ensure(c&&token(c.id)&&!ids.has(c.id)&&text(c.label,80)&&typeof c.retest==='boolean','case id / label / retest');
   ids.add(c.id);condition(c);
 }
 return x;
}
function model(x){
 const {rK,count,cPf,tolPct,limitNs,vddV,volV,maxMa}=condition(x);
 const reqK=rK/count,slowK=reqK*(1+tolPct/100),strongK=reqK*(1-tolPct/100);
 const riseNs=Math.log(7/3)*slowK*cPf,currentMa=(vddV-volV)/strongK;
 return {reqK,slowK,strongK,riseNs,currentMa,timeMargin:limitNs-riseNs,currentMargin:maxMa-currentMa,
         timeOK:riseNs<=limitNs,currentOK:currentMa<=maxMa};
}
function link(x){
 const c=condition(x);
 return LabSync.mirror(LabKits.get(40),{r:c.rK*(1+c.tolPct/100),count:c.count,c:c.cPf,ns:c.limitNs},'I²C · SDA 释放沿');
}
const sources=['polaris','example','sirius'];
const key=(src,id,caseId,c)=>[src,id,caseId,...fields.map(k=>c[k])].join(':');
const answers=[...groups,'t30','t70','rise','current','timeUnit','currentUnit','timeOK','currentOK'];
const stages=['predict','probe','read','answer','result'];
const types=['independent','assisted','retry'];
function blank(){return {active:'',previous:'',rows:{}}}
function clean(raw){
 const out=blank();
 for(const item of Object.values(raw?.rows||{}).slice(-500)){
   if(!sources.includes(item?.source)||!token(item.id)||!token(item.caseId))continue;
   let c;try{c=condition(item.c)}catch{continue}
   const k=key(item.source,item.id,item.caseId,c),a={};
   for(const f of answers)if(typeof item.a?.[f]==='string')a[f]=item.a[f].slice(0,48);
   const r=out.rows[k]={source:item.source,id:item.id,caseId:item.caseId,c,a,
     stage:stages.includes(item.stage)?item.stage:'predict',
     hints:Number.isInteger(item.hints)?Math.min(5,Math.max(0,item.hints)):0,
     attempts:Number.isSafeInteger(item.attempts)&&item.attempts>=0?item.attempts:0,
     credit:types.includes(item.credit)?item.credit:'',fine:item.fine===true,probeMiss:item.probeMiss===true};
   if(!r.attempts){r.credit='';if(r.stage==='result')r.stage='answer'}
   if(k===raw.active)out.active=k;
   if(k===raw.previous)out.previous=k;
 }
 return out;
}
function enter(state,source,pack,caseId,c){
 ensure(sources.includes(source)&&token(caseId)&&token(pack.id),'来源或题号');
 const x=condition(c),k=key(source,pack.id,caseId,x);
 if(state.active!==k){state.previous=state.active;state.active=k}
 return state.rows[k]??={source,id:pack.id,caseId,c:x,stage:'predict',a:{},hints:0,attempts:0,credit:'',fine:false,probeMiss:false};
}
function hint(row,pack){
 row.hints=Math.min(pack.hints.length,row.hints+1);
 return pack.hints[row.hints-1];
}
function grade(row,pack,wave){
 const {a,c}=row,m=model(c),errors=[];
 const near=(k,target,d)=>typeof a[k]==='string'&&/^(?:\d+\.?\d*|\.\d+)$/.test(a[k].trim())&&Math.abs(Number(a[k])-target)<=d+1e-9;
 for(const k of groups)if(a[k]!==String(pack[k].correct))errors.push(k);
 for(const k of ['t30','t70'])if(!near(k,wave?.[k],.01))errors.push(k);
 if(!near('rise',m.riseNs,.01))errors.push('rise');
 if(!near('current',m.currentMa,.001))errors.push('current');
 if(a.timeUnit!=='ns')errors.push('timeUnit');
 if(a.currentUnit!=='mA')errors.push('currentUnit');
 for(const k of ['timeOK','currentOK'])if(a[k]!==String(m[k]))errors.push(k);
 return {pass:!errors.length,errors,model:m};
}
function submit(row,pack,wave){
 ensure(wave&&Number.isFinite(wave.t30)&&Number.isFinite(wave.t70)&&wave.t30>0&&wave.t70>wave.t30&&!wave.uncertain,'同一上升沿，请重新测量');
 const result=grade(row,pack,wave);
 row.attempts++;row.stage='result';
 if(result.pass&&!row.credit)row.credit=row.hints?'assisted':row.attempts===1&&!row.probeMiss?'independent':'retry';
 return {...result,credit:row.credit};
}
function back(close){close();document.getElementById('pair40Start')?.focus({preventScroll:true})}
globalThis.LabPair={api,condition,classroom,validate,model,link,blank,clean,enter,hint,grade,submit,back};
})();
