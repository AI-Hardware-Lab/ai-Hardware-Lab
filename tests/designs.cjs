'use strict';
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','measure','grade','instruments','engineering','design'])require('../'+m);
require('./load-track.cjs');
const D=LabDesign;
let errs=0;const alternatives={};
for(const {id} of LabKits.list.slice((+process.argv[2]||1)-1,+process.argv[3]||undefined)){
 try{
   const k=LabKits.get(id),src=k.doc,spec=D.get(k),pass=D.verify(k,src),bad=D.verify(k,D.starter(k));
   if(!pass.ok||bad.ok){errs++;console.log(id,'standard',pass.ok,'initial',bad.ok,pass.rows.map(t=>t.label+' '+t.value.toPrecision(4)+(t.ok?'':'!')).join(' / '));continue}
   let alt;
   if(id===28){
     const scaled=structuredClone(src);
     for(const p of scaled.parts)if(['R1','R2'].includes(p.id))p.value=12000;
     if(D.verify(k,scaled).ok)alt=['成对替换',12000];
   }
   for(const path of spec.adjustable){
     if(alt)break;
     const [name,key]=path.split('.');
     for(const f of [.94,1.06,.99,1.01,.998,1.002]){
       const d=structuredClone(src),p=d.parts.find(q=>q.id===name);
       if(!p)throw Error(path+'不存在');
       if(!Number.isFinite(p[key]))continue;
       p[key]=Number((p[key]*f).toPrecision(6));
       if(!p[key])continue;
       try{const r=D.verify(k,d);if(r.ok){alt=[path,p[key]];break}}catch{}
     }
     if(alt)break;
   }
   if(!alt){console.log(id,'no alternative');errs++}else alternatives[id]=alt;
 }catch(e){console.log(id,e.message);errs++}
}
console.log(Object.keys(alternatives).length,'verified,',errs,'issues');if(errs)process.exitCode=1;
