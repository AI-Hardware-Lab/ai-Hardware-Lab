/* Local progress ledger. Weeks/days use the learner's own time zone.
   Imported keys, numeric ranges, paper contents and bit masks are normalized before display. */
(()=>{
'use strict';
const D=LabDrills;
const key=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,0),String(date.getDate()).padStart(2,0)].join('-');
function shift(ymd,delta){
 const d=new Date(ymd+'T12:00:00');d.setDate(d.getDate()+delta);return key(d);
}
const validDay=x=>typeof x==='string'&&/^(19|20|21)\d\d-[01]\d-[0-3]\d$/.test(x)&&shift(x,0)===x?x:'';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x:{};
const list=x=>Array.isArray(x)?x:[];
const num=(x,max=1e8,low=0)=>Number.isSafeInteger(x)&&x>=low&&x<=max?x:low;
const str=(s,l=90)=>typeof s==='string'?s.slice(0,l):'';
const blank=()=>({days:{},lessons:{},exams:{},projects:{},sheets:{},layouts:{},goal:20});
const roll=()=>Math.floor(Math.random()*4294967295)+1;
const count=x=>((x||0)>>>0).toString(2).replaceAll('0','').length;
const levelNames=['判断','计算','搭建','设计','选型','排错'];
const intervals=[1,3,7,14,30,60];
const row=()=>({sec:0,done:0,miss:0,last:'',due:'',stage:0,stats:Array(12).fill(0),revision:0,examMiss:0});
const lesson=(g,n)=>g.lessons[n]??={...row(),n};
const values=(v,m)=>Array.from({length:m},(_,j)=>str(v?.[j]));
function newSet(r,seed=roll(),index=0){
 const prior=r.drill,was=prior&&D.make(r.n,prior.seed).caseText;
 if(prior&&r.n){
   for(let i=0;i<15&&D.make(r.n,seed).caseText===was;i++)seed=roll();
 }
 return r.drill={seed,index,a:values([],4),checked:0,credited:false};
}
function clean(raw,total=LabCards.list.length){
 const x=object(raw),g=blank();
 if(Number.isInteger(x.goal)&&x.goal>=1&&x.goal<=180)g.goal=x.goal;
 for(const [date,entry] of Object.entries(object(x.days))){
   if(!validDay(date))continue;
   const d=object(entry),a=num(d.a);
   g.days[date]={sec:num(d.sec,86400),a,k:num(d.k,a),ids:[...new Set(list(d.ids).filter(v=>num(v,total,0)>0))]};
 }
 for(let n=1;n<=total;n++){
   const s=object(x.lessons?.[n]);if(!Object.keys(s).length)continue;
   const r=lesson(g,n);r.n=n;r.sec=num(s.sec,1e10);r.last=validDay(s.last);r.due=validDay(s.due);
   r.done=num(s.done,15);r.miss=num(s.miss,15);r.stage=num(s.stage,intervals.length);
   r.revision=num(s.revision);r.examMiss=num(s.examMiss,15);
   for(let j=0;j<12;j+=2){r.stats[j]=num(s.stats?.[j]);r.stats[j+1]=num(s.stats?.[j+1],r.stats[j])}
   const d=s.drill;
   if(d&&num(d.seed,4294967295)>0){
     r.drill={seed:d.seed,index:num(d.index,3),a:values(d.a,4),checked:num(d.checked,15),credited:d.credited===true};
     const items=D.make(n,d.seed).items;
     for(let j=0;j<4;j++)if(!Number.isFinite(D.number(r.drill.a[j])))r.drill.checked&=~(1<<j);
     if(r.drill.a[3]!==''&&!/^[0-2]$/.test(r.drill.a[3])){r.drill.a[3]='';r.drill.checked&=7}
     r.drill.credited&&=r.drill.checked===15&&items.every((q,k)=>D.grade(q,r.drill.a[k]));
   }
 }
 for(let stage=1;stage<=total/12;stage++){
   const x0=x.exams?.[stage];if(!x0)continue;
   const history=list(x0.history).filter(e=>Array.isArray(e)&&validDay(e[0])).map(e=>[e[0],num(e[1],24),num(e[2],1e10)]);
   const e=g.exams[stage]={history},p=x0.paper;
   if(p&&num(p.seed,4294967295)&&num(p.start,9e15)){
      e.paper={seed:p.seed,start:p.start,index:num(p.index,23),a:values(p.a,24),end:num(p.end,9e15)};
   }
 }
 for(let j=1;j<=Math.floor(total/10);j++){
   const v=x.projects?.[j];if(!v)continue;
   g.projects[j]={a:values(v.a,4),checked:num(v.checked,15),memo:str(v.memo,6000),finished:validDay(v.finished)};
 }
 for(const type of ['sheets','layouts'])for(let j=1;j<=total;j++){
   const v=x[type]?.[j];if(!v)continue;
   g[type][j]={passed:v.passed===true,tries:num(v.tries),a:values(v.a,12)};
 }
 if(num(x.resumeProject,Math.floor(total/10)))g.resumeProject=x.resumeProject;
 if(x.path&&globalThis.LabPath)g.path=LabPath.clean(x.path);
 if(x.pair40&&globalThis.LabPair)g.pair40=LabPair.clean(x.pair40);
 return g;
}
function visit(g,n,day=key(),seconds=0){
 const r=lesson(g,n);r.n=n;r.last=day;
 const d=g.days[day]??={sec:0,a:0,k:0,ids:[]};
 // Each day keeps unique lessons ordered by the latest interaction.
 if(d.ids.at(-1)!==n){
   const prev=d.ids.indexOf(n);if(prev>=0)d.ids.splice(prev,1);
   d.ids.push(n);
 }
 const ds=Math.max(0,Math.min(seconds,86400-d.sec));
 d.sec+=ds;r.sec+=ds;return d;
}
function record(g,n,level,ok,day=key()){
 if(typeof ok!=='boolean')return;
 const d=visit(g,n,day),r=lesson(g,n);
 d.a++;d.k+=+ok;
 r.stats[level*2]++;r.stats[level*2+1]+=+ok;
 if(!ok){r.stage=0;r.due=day}
 else if(!r.due)r.due=shift(day,1);
}
function grade(g,n,j,day=key()){
 const r=lesson(g,n),d=r.drill,mask=1<<j;
 if(!d||d.checked&mask)return;
 const items=D.make(n,d.seed).items,x=d.a[j];
 if(!Number.isFinite(D.number(x))||(j===3&&!/^[0-2]$/.test(x)))return;
 const ok=D.grade(items[j],x);
 record(g,n,j===3?4:1,ok,day);d.checked|=mask;
 if(ok){r.done|=mask;r.miss&=~mask;r.examMiss&=~mask}
 else r.miss|=mask;
 if(!d.credited&&d.checked===15&&items.every((item,k)=>D.grade(item,d.a[k]))){
   d.credited=true;r.revision++;
   if(!r.stage||r.due<=day){
     r.stage=Math.min(intervals.length,r.stage+1);r.due=shift(day,intervals[r.stage-1]);
   }
   r.examMiss=0;
 }
 return ok;
}
function due(g,day=key()){
 return Object.values(g.lessons).filter(v=>v.due&&v.due<=day).sort((a,b)=>Number(!!(b.miss|b.examMiss))-Number(!!(a.miss|a.examMiss))||a.due.localeCompare(b.due)||a.n-b.n);
}
function stats(g){
 const t=Array(12).fill(0);
 let sec=0,passes=0,nowrong=0,a=0,k=0;
 for(const r of Object.values(g.lessons)){
   r.stats.forEach((v,i)=>t[i]+=v);
   sec+=r.sec;passes+=count(r.done);nowrong+=count(r.miss|r.examMiss);
 }
 const skill=levelNames.map((name,j)=>{
   const tries=t[j*2],hits=t[j*2+1];a+=tries;k+=hits;
   return {name,tries,hits,value:tries?Math.round(100*hits/tries):null};
 });
 return {sec,passes,nowrong,a,k,skill};
}
function start(g,stage,seed=roll(),time=Date.now()){
 const e=g.exams[stage]??={history:[]};
 if(e.paper&&!e.paper.end)return e.paper;
 return e.paper={seed,start:time,index:0,a:values([],24),end:0};
}
function paper(stage,seed){
 const p=D.rand(seed),out=[];
 for(let i=0;i<12;i++){
   const n=(stage-1)*12+i+1,s=D.make(n,(Math.imul(seed,16777619)^Math.imul(n,2654435761))>>>0),j=p(0,1,2);
   out.push({n,j,caseText:s.caseText,...s.items[j]},{n,j:3,caseText:'',...s.items[3]});
 }
 for(let i=23;i>0;i--){
   const j=p(...Array.from({length:i+1},(_,k)=>k));[out[i],out[j]]=[out[j],out[i]];
 }
 return out;
}
function finish(g,stage,now=Date.now()){
 const e=g.exams[stage],p=e?.paper;if(!p||p.end)return;
 const qs=paper(stage,p.seed),day=key(new Date(now));let hits=0;
 p.end=Math.max(p.start,now);
 for(const [j,q] of qs.entries()){
    const ok=D.grade(q,p.a[j]),r=lesson(g,q.n);hits+=+ok;
    record(g,q.n,q.j===3?4:1,ok,day);
    if(globalThis.LabPath&&p.a[j]?.trim()){
       const diag=ok?null:globalThis.LabConcepts?.diagnose(q.n,q.j,null,q,p.a[j]);
       LabPath.record(g,q.n,'exam'+q.j,p.seed,ok,diag,day);
    }
    if(!ok)r.examMiss|=1<<q.j;
    else r.examMiss&=~(1<<q.j);
 }
 e.history.push([day,hits,Math.max(0,Math.round((p.end-p.start)/1000))]);return hits;
}
globalThis.LabGrowth={key,shift,blank,clean,roll,count,levelNames,intervals,lesson,newSet,visit,record,grade,due,stats,start,paper,finish};
})();
