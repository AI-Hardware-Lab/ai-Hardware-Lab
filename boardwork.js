/* One shared draft per case, separate PCB revisions for the schematic slots.
   Re-reading a course does not award duplicate board credit. */
(()=>{
'use strict';
const T=LabBoard,P=LabPath,B=LabLayout,A=LabFan,C=CircuitDoc;
const initial=(d,doc)=>({s:d.make(),base:null,memo:'',checked:false,attempts:0,last:'',hint:0,...doc?{doc}:{}});
function read(d,raw){
 const x=P.object(raw);
 return {s:B.clean(d,x.s),base:x.base?B.clean(d,x.base):null,memo:P.str(x.memo,1400),checked:x.checked===true,
    attempts:P.int(x.attempts),last:P.date(x.last),hint:P.int(x.hint,4)};
}
function dynamic(raw){
 if(!raw?.doc)return;
 try{
    const doc=C.validate(raw.doc);
    if(!A.evaluate(doc).ok)return;
    const d=T.transfer(doc);
    return {...read(d,raw),doc};
 }catch{}
}
function clean(x){
 const rows={};
 for(const d of T.list)if(x?.[d.id]?.s)rows[d.id]=read(d,x[d.id]);
 for(const code of ['f0','f1']){
    const row=dynamic(x?.[code]);
    if(!row)continue;
    const prior=dynamic(x[code].prior);
    if(prior)row.prior=prior;
    rows[code]=row;
 }
 return rows;
}
const rows=g=>(g.path??=P.empty()).boardwork??={};
function swap(g,slot){
 const all=rows(g),old=all[slot];
 if(!old?.prior)return;
 const a=old.prior;delete old.prior;a.prior=old;all[slot]=a;
}
function resolve(g,id,side='auto'){
 const all=rows(g),d=T.list[id-1]||T.list[0];
 if(d.id!==7||side==='sample')return {d,code:String(d.id),row:all[d.id]??=initial(d),label:d.id===7?'练习网表':''};
 const fan=A.state(g),j=side==='auto'?fan.side:side===1?1:0,w=fan.work[j];
 const key='f'+j,label='方案 '+['A','B'][j];
 const doc=w.checked&&w.doc&&A.evaluate(w.doc).ok?w.doc:null;
 let t=all[key],target=doc?T.transfer(doc):null;
 if(!t&&!doc)return {...resolve(g,7,'sample'),note:label+' 尚未通过整板验收。当前使用练习网表，完成自己的方案后可直接转入。',side:j};
 if(!t)t=all[key]=initial(target,doc);
 const saved=T.transfer(t.doc);
 const out={d:saved,code:key,row:t,label,side:j};
 if(!doc)return {...out,note:label+' 当前原理图还没有通过。这里保留上次通过的电路与布线。',stale:true};
 if(target.signature!==saved.signature){
    const previous=t.prior&&T.transfer(t.prior.doc).signature===target.signature;
    return {...out,note:label+' 的原理图连接已改变。正在显示旧网表，可切换到新网表。',pending:{previous,doc,d:target},stale:true};
 }
 t.doc=doc;
 return {...out,d:target};
}
function sync(g,context){
 const {pending:p,code:k,side}=context;
 if(!p)return context;
 if(p.previous)swap(g,k);
 else{
    const all=rows(g),old=all[k];
    delete old.prior;
    all[k]={...initial(p.d,p.doc),prior:old};
 }
 return resolve(g,7,side);
}
const token=m=>'route'+m.code;
function hint(g,m,level){
 const {d,row}=m;
 row.hint=Math.max(row.hint,level);
 P.help(g,d.lesson,'trace',token(m),level);
 P.help(g,d.lesson,'layoutplan',token(m),level,false);
}
function submit(g,m){
 const {d,row}=m,z=T.evaluate(d,row.s);
 if(!row.s.lines.length&&!row.s.vias.length)return z;
 if(row.hint)hint(g,m,row.hint);
 row.checked=true;row.attempts++;
 const first=z.a.issues[0],gap=z.checks.find(t=>!t.ok);
 P.record(g,d.lesson,'trace',token(m),z.a.ok,{type:'copper',label:d.title+' · '+(first?.title||'铜层连接')});
 P.record(g,d.lesson,'layoutplan',token(m),z.ok,{type:'layout',label:d.title+' · '+(gap?.name||'布线复核')});
 if(z.ok)row.last=LabGrowth.key();
 return z;
}
P.register('boardwork',clean);
Object.assign(T,{initial,clean,rows,resolve,sync,swap,hint,submit});
})();
