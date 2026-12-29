/* Version 5. Keep lifetime progress in its old fields and collect new evidence
   separately. One sample per distinct question & seed, no duplicate credit for
   pressing Check repeatedly. Counts are independent of the older attempt radar. */
(()=>{
'use strict';
const G=LabGrowth,schemas={};
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const str=(s,max=96)=>typeof s==='string'?s.slice(0,max):'';
const int=(x,hi=1e8)=>Number.isSafeInteger(x)&&x>=0&&x<=hi?x:0;
const date=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&G.shift(x,0)===x?x:'';
const counters=['first','correct','independent','solved','hints','delayed','retained','failed','recall','assisted'];
// A bounded compact cache distinguishes repeatedly selected parts, question
// pairs, layouts and BOMs. A return to the same sample is never a new first
// try while it remains selectable. Random-only samples cannot be restored.
const cap=512;
const validId=x=>/^[a-zA-Z0-9_-]{1,36}$/.test(x);
const pack=t=>(t.first?16:0)|(t.pass?32:0)|t.help;
const unpack=(token,v)=>({token,first:!!(v&16),help:v&15,pass:!!(v&32)});
const empty=()=>({course:{},mode:0});
const clean=x=>{
 const a=object(x),z=empty();z.mode=int(a.mode,2);
 for(let j=1;j<=120;j++){
   const old=object(a.course?.[j]);if(!Object.keys(old).length)continue;
   const r=z.course[j]={tasks:{},errors:{}};
   for(const k of counters)r[k]=int(old[k]);
   for(const [key,item] of Object.entries(object(old.tasks))){
     if(!/^(classic[012]|var[0-3]|extra[012][01]|exam[0-3]|identify|read|blank|spec|sheet|layout|basics[0-5]|random|repair|fix|replace|motion|guess|build|design|fault|review|test|card|concept|check|bom|optimize|pcb|system|project|recap[0-3]|test[0-3]|reason|inside|schematic|transfer|probe|wireup|openboard|planboard|layoutplan|trace|service|symbol)$/.test(key))continue;
     const t=object(item);
     const seen={};
     for(const [id,v] of Object.entries(object(t.seen)).slice(-cap))if(id.startsWith('@')&&validId(id.slice(1))&&int(v,63))seen[id]=v;
     r.tasks[key]={token:str(t.token,36),first:t.first===true,help:int(t.help,15),pass:t.pass===true,ever:t.ever===true,last:date(t.last),
         seen,alone:t.alone===true,review:date(t.review),attempt:date(t.attempt)};
   }
   for(const [k,v] of Object.entries(object(old.errors)).slice(0,40)){
     if(!/^[a-z]{2,18}$/.test(k)||Object.hasOwn(Object.prototype,k))continue;
     r.errors[k]={label:str(v?.label,45),count:int(v?.count),day:date(v?.day),task:str(v?.task,24),fixed:date(v?.fixed)};
   }
 }
 for(const [name,f] of Object.entries(schemas))if(Object.hasOwn(a,name))z[name]=f(a[name]);
 return z;
};
function lesson(g,n){
 const p=g.path??=empty();
 return p.course[n]??={tasks:{},errors:{},...Object.fromEntries(counters.map(k=>[k,0]))};
}
function lookup(g,n,key,token){
 const id=String(token??'1'),t=g.path?.course?.[n]?.tasks?.[key];
 if(!t||t.token===id)return t;
 const v=t.seen?.['@'+id];
 return v?unpack(id,v):undefined;
}
function task(r,key,token){
 const id=String(token??'1'),last=r.tasks[key];
 if(last?.token===id)return last;
 const seen=last?.seen||{},item=seen['@'+id]||0;
 delete seen['@'+id];
 if(last&&(last.first||last.help)&&validId(last.token)){
    seen['@'+last.token]=pack(last);
    const ids=Object.keys(seen);
    if(ids.length>cap)delete seen[ids[0]];
 }
 return r.tasks[key]={...unpack(id,item),ever:!!last?.ever,last:last?.last||'',seen,alone:!!last?.alone,
   review:last?.review||'',attempt:last?.attempt||''};
}
function help(g,n,key,token,level,count=true){
 if(![1,2,3,4].includes(level))return false;
 const r=lesson(g,n),t=task(r,key,token),mask=1<<(level-1);
 if(t.help&mask)return false;
 t.help|=mask;if(count)r.hints++;return true;
}
function resolved(g,n,key,day=G.key()){
 const r=g.path?.course?.[n];
 globalThis.LabMastery?.closeGap(g,n,key);
 if(r)for(const v of Object.values(r.errors))if(v.task===key&&!v.fixed)v.fixed=day;
}
function record(g,n,key,token,ok,error,day=G.key()){
 if(typeof ok!=='boolean')return;
 const r=lesson(g,n),t=task(r,key,token);
 globalThis.LabMastery?.remember(g,n,key,token,ok,error,day,!t.first,t.help);
 if(!t.first){
   r.first++;r.correct+=+ok;t.first=true;t.attempt=day;
   if(t.help)r.assisted++;
   if(t.last&&t.last<day&&t.review!==day){
     t.review=day;r.delayed++;r.recall+=+ok;r.retained+=+(ok&&!t.help);
   }
   if(ok&&!t.help){r.independent++;t.alone=true}
   if(!ok){
     r.failed++;
     const k=/^[a-z]{2,18}$/.test(error?.type||'')&&!Object.hasOwn(Object.prototype,error.type)?error.type:'model';
     const v=r.errors[k]??={count:0};
     Object.assign(v,{count:v.count+1,label:str(error?.label||'重新列式',45),task:key,day,fixed:''});
   }
 }
 if(ok&&!t.pass){
   t.pass=true;t.ever=true;r.solved++;t.last=day;
   resolved(g,n,key,day);
 }
 return t;
}
function summary(g,n=0){
 const out=Object.fromEntries(counters.map(k=>[k,0]));
 const rows=g.path?.course||{};
 for(const r of (n?[rows[n]]:Object.values(rows)))if(r)for(const key of counters)out[key]+=r[key]||0;
 return out;
}
function errorRows(g){
 return Object.entries(g.path?.course||{}).flatMap(([n,r])=>Object.entries(r.errors).map(([k,v])=>({...v,key:k,n:+n}))).sort((a,b)=>b.day.localeCompare(a.day)||b.count-a.count);
}
globalThis.LabPath={clean,lesson,task,lookup,record,resolved,help,empty,summary,errorRows,register:(name,f)=>schemas[name]=f,object,date,str,int};
})();
