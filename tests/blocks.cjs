'use strict';
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','measure','examples'])require('../'+m);
let fails=0;
for(const [i,d] of LabSamples.entries()){
 if(i<50||i>=103)continue;
 try{
   const doc=d.make(),e=CircuitEngine.create(doc);
   let min=Infinity,max=-Infinity;
   for(let j=0;j<960;j++){
     const r=e.step(doc.base/120).readings;
     if(!Number.isFinite(r.U1?.v))throw Error('bad signal');
     min=Math.min(min,r.U1.v);max=Math.max(max,r.U1.v);
   }
   console.log(i,d.name.split(' · ')[0],min.toFixed(3),max.toFixed(3));
 }catch(err){console.error(i,d.name,err.message);fails++}
}
process.exitCode=fails?1:0;
