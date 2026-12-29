'use strict';
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','measure'])require('../'+m);
require('./load-track.cjs');
const {read,format}=LabMeter;
let fails=0;
for(const item of LabKits.list.slice((+process.argv[2]||1)-1,+process.argv[3]||120)){
 try{
  const kit=LabKits.get(item.id),doc=kit.doc;
  const a=read(doc,kit.probe);
  let line=item.id+' '+kit.probe+' '+format(a);
  const run=(which,doc)=>{
    try{const b=read(doc,kit.probe);return format(b)+(Math.abs(b.value-a.value)<.001*Math.abs(a.value)?' ≈':'')}
    catch(e){return e.message}
  };
  const fault=LabKits.draft(kit,'fault'),task=LabKits.draft(kit,'build');
  const broken=doc.wires.find(w=>w.from===kit.detach||w.to===kit.detach);
  task.wires.push(broken);
  line+='  调 '+run('adjust',task)+'  故 '+run('fault',fault);
  console.log(line);
 }catch(e){fails++;console.log('FAIL',item.id,e.message)}
}
if(fails)process.exitCode=1;
