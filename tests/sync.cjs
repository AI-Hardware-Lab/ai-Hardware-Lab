'use strict';
const fs=require('node:fs'),path=require('node:path');
for(const m of ['devices','device-art','macros','model','engine','boards'])require('../sim/'+m);
for(const m of ['kits','synchronize','measure'])require('../'+m);
const src=fs.readFileSync(path.join(__dirname,'../course.html'),'utf8').split('<script>')[1].split('const saveKey')[0];
const labs=new Function('const ResizeObserver=class {observe(){}};const document={getElementById(){}};'+src+'return course;')();
let issues=0,trials=0;
for(let j=(+process.argv[2]||1);j<=(+process.argv[3]||58);j++){
 const lab=labs[j-1],kit=LabKits.get(j,lab.name);
 const p=Object.fromEntries(lab.fields.map(f=>[f.key,f.initial]));
 let seen=0,tries=[p];if(process.argv[4]!=='quick'){
   for(const f of lab.fields)for(const [v] of f.options)if(v!==p[f.key])tries.push({...p,[f.key]:v});
   for(const n of [0,-1])tries.push(Object.fromEntries(lab.fields.map(f=>[f.key,f.options.at(n)[0]])));
 }
 for(const t of tries){
   trials++;
   try{
     const {doc,probe}=LabSync.mirror(kit,t,lab.name);
     const val=LabMeter.read(doc,probe);
     if(!isFinite(val.value))throw Error('无穷大');
   }catch(e){if(++seen<4)console.log(j,JSON.stringify(t),e.message);issues++}
 }
}
console.log(trials+' cases '+issues+' errors');
if(issues)process.exitCode=1;
