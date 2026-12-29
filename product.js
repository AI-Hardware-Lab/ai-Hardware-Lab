/* Functional redraws. Static measurement cases are reproducible test fixtures,
   separate from the nonlinear solver in the general-purpose workbench. */
(()=>{
'use strict';
const S=LabSheet,P=LabPath,G=LabGrowth,D=LabDrills;
const sources={
 "1": "https://www.st.com/resource/en/user_manual/dm00105823-stm32-nucleo64-boards-mb1136-stmicroelectronics.pdf",
 "4": "https://www.ti.com/lit/ds/symlink/thvd1450.pdf",
 "6": "https://www.analog.com/media/en/reference-design-documentation/reference-designs/cn0545.pdf",
 "7": "https://www.ti.com/lit/ds/symlink/bq24074.pdf",
 "8": "https://www.ti.com/lit/ds/symlink/iso1212.pdf",
 "1a": "https://www.st.com/resource/en/schematic_pack/mb1136-default-c04_schematic.pdf",
 "2c": "https://www.ti.com/lit/ug/snvu573/snvu573.pdf",
 "2a": "https://www.ti.com/lit/ds/symlink/lmr33630.pdf",
 "3b": "https://www.ti.com/lit/ds/symlink/tlv755p.pdf",
 "5a": "https://www.ti.com/lit/ds/symlink/drv8871.pdf",
 "5b": "https://www.ti.com/lit/ug/slvuaj4/slvuaj4.pdf",
 "8a": "https://www.ti.com/lit/ug/sllu254a/sllu254a.pdf"
};
const list=[];
const fmt=x=>D.fmt(x,5);
const mode=(name,v,why,stats=[],switches={},tags={})=>({name,v,why,stats,switches,tags});
const issue=(part,symptom,patch,marks,reason,repair)=>({part,symptom,patch,marks:marks.split(' ').map(s=>s.split('/')),reason,repair});
const reference=(id,page,title)=>[title,sources[id]+'#page='+page];
const item=n=>list[LabDepth.lesson(n).product-1];
const known=(m,k)=>Object.hasOwn(m,k);
function register(x){
 const sheet=x.sheet;
 if(x.id!==list.length+1)throw Error('产品次序');
 const fail=(s)=>{throw Error(x.title+' '+s)};
 const cards={};x.rows.trim().split('\n').forEach(line=>{
   const [ids,role,value,absent,measure]=line.trim().split('|');
   if(!measure)fail(ids+' 缺少说明');
   for(const id of ids.split(' ')){
     if(cards[id]||!sheet.parts.some(p=>p.id===id))fail('重复位号或没有元件 '+id);
     cards[id]={role,value,absent,measure};
   }
 });
 const nets=Object.keys(sheet.nets),ids=sheet.parts.map(p=>p.id);
 for(const id of ids)if(!cards[id])fail(id+' 无卡片');
 for(const m of x.modes){
   for(const net of nets)if(!known(m.v,net))fail(net+' 不在工况 '+m.name);
   for(const net of Object.keys(m.v))if(!nets.includes(net))fail(net+' 没有网络');
 }
 x.nets=nets;x.ids=ids;x.cards=cards;
 x.meter=x.meter||nets.filter(k=>x.modes.some(m=>Number.isFinite(m.v[k])));
 for(const [id,ask] of x.find)if(!cards[id]||!ask)fail('结构题 '+id);
 for(const fault of x.faults){
    if(!cards[fault.part])fail('缺故障位号 '+fault.part);
    for(const k of Object.keys(fault.patch))if(!nets.includes(k))fail('缺故障网 '+k);
    fault.v={...x.modes[0].v,...fault.patch};
    if(fault.marks.length<2)fail('缺复核读数');
    for(const [a,b] of fault.marks){
        if(!Number.isFinite(meter(x,fault.v,a,b))||!Number.isFinite(meter(x,x.modes[0].v,a,b)))fail('表笔 '+a+' '+b);
    }
    fault.test=fault.marks.find(([a,b])=>Math.abs(meter(x,x.modes[0].v,a,b)-meter(x,fault.v,a,b))>.01);
    if(!fault.test)fail('没有可复现的偏差 '+fault.part);
    fault.target=meter(x,x.modes[0].v,...fault.test);
 }
 list.push(x);
}
function meter(d,v,a,b){
 if(!Number.isFinite(v[a])||!Number.isFinite(v[b]))return null;
 const source=key=>d.domain?.findIndex(arr=>arr.split(' ').includes(key))??0;
 if(source(a)!==source(b)||source(a)<0)return null;
 return v[a]-v[b];
}
const point=(arr,val)=>arr.includes(val)?val:arr[0];
const words=(m)=>m.map(a=>a.join('/'));
function cleanRow(d,x={}){
 const seed=P.int(x.seed,4294967295)||G.roll();
 const a={seed,part:point(d.ids,x.part),net:point(d.nets,x.net),view:P.int(x.view,2),
    mode:P.int(x.mode,d.modes.length-1),red:point(d.meter,x.red||d.red),black:point(d.meter,x.black||d.black),
    seen:d.ids.filter(k=>x.seen?.includes?.(k)),notes:P.str(x.notes,1300),passed:P.int(x.passed,255),
    drill:P.int(x.drill,1e5),estimate:P.str(x.estimate,32),tried:!!x.tried,predicted:false,asked:!!x.asked,found:!!x.found,guess:d.ids.includes(x.guess)?x.guess:'',
    active:x.active===1?1:0,clue:!!x.clue,job:P.int(x.job,1e5),fixed:!!x.fixed,signed:P.date(x.signed),picked:d.ids.includes(x.picked)?x.picked:'',
    readings:[],recheck:[],called:!!x.called,assist:!!x.assist};
 const f=defect(d,a),tags=words(f.marks);
 a.readings=tags.filter(k=>Array.isArray(x.readings)&&x.readings.includes(k));
 a.recheck=tags.filter(k=>Array.isArray(x.recheck)&&x.recheck.includes(k));
 a.found=a.found&&a.guess===question(d,a)[0];
 a.predicted=!!x.predicted&&a.readings.length===tags.length&&matches(f,a.estimate);
 if(!a.fixed||!a.predicted||a.picked!==f.part){a.recheck=[];a.fixed=false}
 if(!a.fixed||a.recheck.length!==tags.length)a.signed='';
 return a;
}
function clean(x){
 const out={};for(let i=1;i<=120;i++)if(x?.[i])out[i]=cleanRow(item(i),x[i]);return out;
}
function current(g,n){
 const entries=(g.path??=P.empty()).reading??={};
 return entries[n]??=cleanRow(item(n));
}
const question=(d,s)=>d.find[(s.seed+s.drill)%d.find.length];
const faultIndex=(d,s)=>(s.seed+s.job)%d.faults.length;
const defect=(d,s)=>d.faults[faultIndex(d,s)];
const code=(d,s,role=false)=>'p'+d.id+'-'+(role?question(d,s)[0]:faultIndex(d,s));
function find(g,n){
 const d=item(n),s=current(g,n);if(!s.guess||s.found)return;
 s.asked=true;s.found=s.guess===question(d,s)[0];
 P.record(g,n,'schematic',code(d,s,true),s.found,{type:'schematic',label:d.title+' · 元件职责'});return s.found;
}
function assist(g,n,role=false){
 const d=item(n),s=current(g,n),token=code(d,s,role);
 if(role){s.clue=true;P.help(g,n,'schematic',token,1)}
 else {s.assist=true;P.help(g,n,'probe',token,1);P.help(g,n,'service',token,1,false)}
}
function measure(g,n,a,b){
 const d=item(n),s=current(g,n),f=defect(d,s),m=s.view===2?(s.fixed?d.modes[0].v:f.v):d.modes[s.mode].v;
 if(!d.meter.includes(a)||!d.meter.includes(b))return null;
 s.red=a;s.black=b;
 const v=meter(d,m,a,b);if(v===null||s.view!==2||s.signed)return v;
 const marks=words(f.marks),id=a+'/'+b;
 const readings=s.fixed?s.recheck:s.readings;
 if(marks.includes(id)&&!readings.includes(id)){
   readings.push(id);readings.sort((a,b)=>marks.indexOf(a)-marks.indexOf(b));
   if(readings.length===marks.length&&s.fixed){
        s.signed=G.key();s.passed|=1<<faultIndex(d,s);
        P.record(g,n,'service',code(d,s),true);
   }
 }
 return v;
}
function matches(f,value){
 return Math.abs(D.number(value)-f.target)<=Math.max(.03,.05*Math.abs(f.target))+1e-9;
}
function predict(g,n){
 const d=item(n),s=current(g,n),f=defect(d,s);
 if(s.predicted||s.readings.length!==f.marks.length||!Number.isFinite(D.number(s.estimate)))return;
 s.tried=true;s.predicted=matches(f,s.estimate);
 P.record(g,n,'probe',code(d,s),s.predicted,{type:'probe',label:d.title+' · 正常基准'});
 return s.predicted;
}
function repair(g,n){
 const d=item(n),s=current(g,n),f=defect(d,s);
 if(s.fixed||!s.predicted||!s.picked||s.readings.length!==f.marks.length)return;
 s.called=true;s.fixed=s.picked===f.part;
 if(!s.fixed)P.record(g,n,'service',code(d,s),false,{type:'service',label:d.title+' · 故障定位'});
 return s.fixed;
}
function advance(g,n){
 const s=current(g,n);if(!s.signed)return;
 Object.assign(s,{job:s.job+1,estimate:'',tried:false,predicted:false,picked:'',fixed:false,called:false,assist:false,signed:'',readings:[],recheck:[]});
}
P.register('reading',clean);
globalThis.LabProduct={list,item,fmt,mode,issue,reference,register,clean,meter,current,defect,faultIndex,question,find,assist,measure,predict,repair,advance};
})();
