/* Production review tasks. Show an actual incomplete net, an incorrect part
   setting, and the specification separately. Use the solver to retest a patch. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,K=LabKits,A=LabAssess,P=LabPath;
function tag(d,ref){
 const [id,pin]=ref.split(':'),p=E.at(d,id);
 return C.one(p)?p.type==='ground'?'GND':id+' 连接点':E.pinName(d,ref);
}
function compareParts(d,orig){
 return E.channels(d).map(p=>{
   const ref=E.at(orig,p.id);
   const visible=Object.keys(p).filter(k=>!['id','type','x','y','rot'].includes(k));
   const description=(v,key)=>{const a=LabGrade.describe(v,key);return a.includes('undefined')?key+' '+v[key]:a};
   const desc=v=>visible.map(k=>description(v,k)).join(' · ')||'按符号安装';
   return [p.id,C.config[p.type].name,desc(p),desc(ref)];
 });
}
function setup(n,seed){
 const k=K.get(n),original=k.doc,{mix,pick}=A.rng(seed);
 const faulty=K.draft(k,'fault'),wireIndex=faulty.wires.findIndex(w=>w.from===k.detach||w.to===k.detach);
 if(wireIndex<0)throw Error('没有可供审核的连线。');
 const cut=faulty.wires.splice(wireIndex,1)[0];
 const g=LabGrade.graph(faulty),before=LabGrade.graph(original);
 const refs=d=>d.parts.flatMap(p=>C.pins(p).map(i=>p.id+':'+i));
 const group=v=>refs(faulty).filter(t=>g.find(t)===g.find(v)).sort((a,b)=>+C.one(E.at(original,a.split(':')[0]))-+C.one(E.at(original,b.split(':')[0])));
 let left=group(cut.from),right=group(cut.to);
 if(C.one(E.at(original,left[0].split(':')[0]))||left.length>right.length)[left,right]=[right,left];
 const lead=left[0],goal=right[0],others=E.pins(faulty).filter(t=>before.find(t)!==before.find(lead));
 const wrong=mix([...new Set(others)]).filter((v,i,a)=>a.findIndex(t=>tag(faulty,t)===tag(faulty,v))===i).slice(0,2);
 const options=mix([goal,...wrong]);
 const cards=compareParts(faulty,original),part=k.fault.id;
 const reason='按原始规格，'+part+' 应为'+LabGrade.describe(E.at(original,part),k.fault.key)+'。';
 const choices=mix(cards.map(t=>t[0]));
 const check=(peer,id)=>{
   const net=peer===goal,component=id===part;
   if(!net||!component)return {net,component,ok:false};
   const doc=structuredClone(faulty);
   doc.wires.splice(wireIndex,0,cut);
   const field=k.fault.key;E.at(doc,part)[field]=E.at(original,part)[field];
   const result=LabGrade.grade(k,doc);
   return {net,component,ok:result.level===3,result,doc};
 };
 return {k,faulty,original,cut,wireIndex,lead,goal,options,cards,part,reason,choices,check};
}
function one(a){
 return {seed:a.seed,selected:Array.from({length:6},(_,j)=>P.str(a.selected?.[j],36)),checked:a.checked===true,
       pass:!!a.pass,ever:!!a.ever,round:P.int(a.round),memo:P.str(a.memo,500),variant:P.int(a.variant,120)};
}
function clean(x){
 const out={schematic:{},pcb:{},bom:{}};
 for(const key of Object.keys(out)){
   for(let n=1;n<=120;n++){
      const a=P.object(x?.[key]?.[n]);if(!P.int(a.seed,4294967295))continue;
      out[key][n]=one(a);
      if(key==='pcb'){
         const saved=out[key][n].other={};
         for(let i=1;i<=LabPCB.items.length;i++){
            const v=P.object(a.other?.[i]);if(!P.int(v.seed,4294967295)||i===a.variant)continue;
            saved[i]=one({...v,variant:i});
         }
      }
   }
 }
 return out;
}
const shelf=g=>(g.path??=P.empty()).reviews??=clean({});
const fresh=(old,variant)=>({seed:LabGrowth.roll(),selected:Array(6).fill(''),pass:false,ever:!!old?.ever,round:(old?.round||0)+1,memo:old?.memo||'',variant});
function record(g,key,n,index=0,next=false){
 const group=shelf(g)[key],prior=group[n];
 if(key==='pcb'&&next&&prior){
    const {other={},...active}=prior;
    if(index!==active.variant){
       other[active.variant]=active;
       const value=other[index]||fresh(null,index);
       delete other[index];return group[n]={...value,other};
    }
    return group[n]={...fresh(active,index),other};
 }
 if(next||!prior)return group[n]=fresh(prior,index);
 return prior;
}
P.register('reviews',clean);
globalThis.LabReview={setup,tag,compareParts,clean,shelf,record};
})();
