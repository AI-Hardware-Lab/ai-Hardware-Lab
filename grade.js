/* 核对电路拓扑与实测值。按端口连接的等价类检查，忽略几何位置和编号。
   理想串联电流表归并成一根线，额外的高阻理想电压表允许并入。 */
(()=>{
'use strict';
const {pins,port,validate,config,mosFields,mos}=CircuitDoc;
const passive=['resistor','capacitor','inductor','switch','lamp','ldr','ntc','fuse','pptc','capESR','coilDCR','rtd','strain','crystal'];
const symmetric=['and','or','xor','xnor','nand','nor'];
const unobtrusive=['ground','junction','ammeter'];
const comparable=part=>!unobtrusive.includes(part.type);
const fields=part=>Object.keys(part).filter(k=>!['rot','x','y','type','id'].includes(k));
const eq=(a,b)=>a===b||typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=Math.max(1e-18,Math.abs(a)*.00005);
const mismatch=(goal,p)=>fields(goal).filter(k=>!eq(goal[k],p[k]));
function pinText(doc,ref){
 const [id,num]=ref.split(':'),p=doc.parts.find(x=>x.id===id);
 if(!p)return ref;
 const i=+num,s=Devices.get(p);
 if(p.type==='ground')return 'GND';
 if(s&&s.ports.length>2)return id+' · '+s.ports[i].label;
 if(s&&s.ports[i]&&s.ports[i].label!=='+'&&s.ports[i].label!=='−')return id+' · '+s.ports[i].label;
 if(mos(p))return id+' · '+['D','S','G'][i];
 if(p.type==='led'||p.type==='diode')return id+(i?' 阴极':' 阳极');
 const point=port(p,i);
 return id+(point.x>p.x?' 右端':point.x<p.x?' 左端':point.y<p.y?' 上端':' 下端');
}
function graph(doc){
 const parent=new Map(),names=new Set();
 function find(k){if(!parent.has(k))return k;let p=parent.get(k);if(parent.has(p)){p=find(p);parent.set(k,p)}return p}
 function join(a,b){a=find(a);b=find(b);if(a===b)return;if(b==='#')parent.set(a,b);else parent.set(b,a)}
 for(const w of doc.wires)join(w.from,w.to);
 for(const part of doc.parts){
   names.add(part.id);
   if(part.type==='ground')join('#',part.id+':0');
   if(part.type==='ammeter')join(part.id+':0',part.id+':1');
 }
 const sets=new Map(),ports=new Map(),items=doc.parts.filter(comparable);
 for(const p of items)ports.set(p.id,pins(p).map(k=>{
   const ref=p.id+':'+k,net=find(ref);
   if(!sets.has(net))sets.set(net,[]);
   sets.get(net).push(ref);return net;
 }));
 return {find,names,sets,ports,items};
}
function topology(ref,doc,{strict=false}={}){
 const target=graph(ref),user=graph(doc);
 if(!doc.parts.some(p=>p.type==='ground'))return {msg:'先放一个接地符号，并把它接到公共参考点。'};
 for(const p of [...target.items,...user.items]){
   const a=target.items.filter(q=>q.type===p.type),b=user.items.filter(q=>q.type===p.type);
   if(a.length>b.length)return {msg:'还缺 '+(a.length-b.length)+' 个'+config[p.type].name+'。从左侧元件库拖入后再核对。'};
   if(a.length<b.length&&p.type!=='voltmeter')return {msg:'比目标多了 '+(b.length-a.length)+' 个'+config[p.type].name+'。测量时可以多接理想电压表或串入电流表。'};
 }
 const order=target.items.map(p=>{
   const same=user.items.filter(q=>q.type===p.type);
   const score=q=>mismatch(p,q).length*4+Number(q.id!==p.id);
   const possible=same.filter(q=>!strict||!mismatch(p,q).length).sort((a,b)=>score(a)-score(b));
   return {p,possible};
 }).sort((a,b)=>a.possible.length-b.possible.length||pins(b.p).length-pins(a.p).length);
 const to=new Map([['#','#']]),back=new Map([['#','#']]),parts=new Map(),used=new Set();
 let count=0;
 function search(index){
   if(index===order.length)return true;
   if(++count>12000)return false;
   const {p,possible}=order[index],ns=target.ports.get(p.id);
   const orders=[pins(p)];
   if(passive.includes(p.type))orders.push([1,0]);
   if(symmetric.includes(p.type))orders.push([0,1,3,2,4]);
   for(const q of possible)if(!used.has(q.id)){
     for(const layout of orders){
       const other=user.ports.get(q.id),fresh=[];
       let ok=true;
       for(let j=0;j<ns.length;j++){
         const a=ns[j],b=other[layout[j]];
         if(to.has(a)){if(to.get(a)!==b){ok=false;break}}
         else if(back.has(b)){ok=false;break}
         else{to.set(a,b);back.set(b,a);fresh.push([a,b])}
       }
       if(ok){
         parts.set(p.id,{p:q,layout});used.add(q.id);
         if(search(index+1))return true;
         parts.delete(p.id);used.delete(q.id);
       }
       for(const [a,b] of fresh){to.delete(a);back.delete(b)}
     }
   }
   return false;
 }
 if(search(0))return {parts};
 if(strict)return {};
 // Pin-level guidance is safe when the learner kept the reference names.
 const common=[...target.ports.keys()].every(id=>user.ports.has(id));
 if(common){
   const raw=new Map();
   for(const [net,refs] of target.sets)for(const ref of refs){
     const n=user.find(ref);
     if(n==='#'&&net!=='#')return {msg:pinText(doc,ref)+' 接到了地。这个点应与地隔开，请检查是否多接了线。',focus:[ref]};
     if(raw.has(n)&&raw.get(n).net!==net){
       const r=raw.get(n).ref;
       return {msg:pinText(doc,r)+' 与 '+pinText(doc,ref)+' 被短接在一起。检查两点之间的导线。',focus:[ref,r]};
     }
     raw.set(n,{net,ref});
   }
   for(const [net,refs] of target.sets){
     if(net==='#'){
       const x=refs.find(t=>user.find(t)!=='#');
       if(x)return {msg:pinText(doc,x)+' 缺少到参考地的通路。检查它和 GND 的连接。',focus:[x,doc.parts.find(p=>p.type==='ground').id+':0']};
     }else for(const x of refs.slice(1))if(user.find(x)!==user.find(refs[0])){
       return {msg:pinText(doc,refs[0])+' 与 '+pinText(doc,x)+' 还没连通。点亮的端点应在同一节点。',focus:[refs[0],x]};
     }
   }
 }
 return {msg:'元件数量符合，连通关系还不一致。展开接线表逐行比对，注意有极性元件的方向。'};
}
function fieldInfo(part,key){
 const d=Devices.get(part);
 const attr=d?.fields.find(f=>f[0]===key)||(mos(part)&&mosFields(part).find(f=>f[0]===key));
 if(attr)return [attr[1],attr[2]];
 if(d?.options?.[0]===key)return [d.options[1],null,d.options[2][part[key]]];
 if(key==='value')return [config[part.type].label,config[part.type].unit];
 return ({freq:['频率','Hz'],offset:['直流偏置','V'],duty:['占空比','%'],closed:['状态',null,part.closed?'闭合':'断开']})[key]||[key,''];
}
function describe(part,key){
 const [label,u,val]=fieldInfo(part,key);
 return label+' '+(val??(CircuitDoc.units[u]?CircuitDoc.fmt(part[key],u):part[key]+u));
}
const getTarget=k=>k.expected??(k.expected=LabMeter.read(k.doc,k.probe));
function grade(kit,input){
 let doc;
 try{doc=validate(input)}catch(e){return {level:0,msg:e.message}}
 const target=kit.doc;
 const exact=topology(target,doc,{strict:true});
 if(!exact.parts){
   const shape=topology(target,doc);
   if(!shape.parts)return {level:0,...shape};
   for(const goal of target.parts.filter(comparable)){
     const {p}=shape.parts.get(goal.id),diff=mismatch(goal,p);
     if(diff.length){
       const [title]=fieldInfo(p,diff[0]);
       return {level:1,selected:p.id,msg:'接线正确。再检查 '+p.id+' 的'+title+'，目前为'+describe(p,diff[0]).slice(title.length)+'。'};
     }
   }
   return {level:1,msg:'请核对元件设置是否符合本课要求。'};
 }
 const [name,mode,...stat]=kit.probe.split('.'),mapped=exact.parts.get(name);
 const reversed=mapped.layout[0]===1;
 let actual;
 try{
   // Normalize before computing signed peaks, timed readings and threshold crossings.
   actual=LabMeter.read(doc,[mapped.p.id,mode,...stat].join('.'),target.base,reversed?-1:1);
   if(reversed)actual.label+=' · 按参考方向';
 }catch(err){return {level:2,msg:'电路还未算出有效读数。'+err.message}}
 const expected=getTarget(kit);
 const comparison=actual.value;
 const tol=Math.max(1e-12,Math.abs(expected.value)*.007);
 const success=Math.abs(comparison-expected.value)<=tol;
 return {level:success?3:2,actual,expected,reversed,selected:mapped.p.id,
   msg:success?'接线、参数和实测值都符合目标。'+(reversed?'这只元件调换了端子，已换算参考方向。':''):
    '接线与参数符合。读数和参考仍有偏差，检查极性与附加仪表。'};
}
function netTable(doc){
 const g=graph(doc),table=[];
 for(const [key,refs] of g.sets){
   if(key==='#'||refs.length>1)table.push({ground:key==='#',refs:refs.map(ref=>({ref,label:pinText(doc,ref)}))});
 }
 return table;
}
globalThis.LabGrade={grade,topology,graph,netTable,pinText,describe,fieldInfo,getTarget};
})();
