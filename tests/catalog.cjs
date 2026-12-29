'use strict';
const fs=require('node:fs'),path=require('node:path');
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','synchronize','measure','grade','instruments','engineering'])require('../'+m);
const src=fs.readFileSync(path.join(__dirname,'../course.html'),'utf8').split('<script>')[1].split('const saveKey')[0];
const labs=new Function('const ResizeObserver=class {observe(){}};const document={getElementById(){}};'+src+'return course;')();
for(const k of LabKits.list){
 const d=LabKits.get(k.id).doc;
 console.log(k.id,labs[k.id-1].name,k.probe,LabMeter.format(LabGrade.getTarget(k)),
 '调'+k.adjust.id+'.'+k.adjust.key+'='+k.adjust.value,'故'+k.fault.id+'.'+k.fault.key+'='+k.fault.value,
 d.parts.filter(p=>!CircuitDoc.one(p)).map(p=>p.id+'('+p.type.slice(0,4)+')'+(p.value??(p.closed!=null?'='+Number(p.closed):''))).join(' '));
}
