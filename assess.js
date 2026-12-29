/* Anonymous diagram variants, diagnostic notebooks and independent board exams. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,K=LabKits,I=LabInstruments,M=LabMotion,G=LabGrowth,P=LabPath,F=LabChallenge,D=LabDesign;
const copy=structuredClone;
function rng(seed){
 let z=seed>>>0;
 const rand=n=>{z=(Math.imul(z,1664525)+1013904223)>>>0;return Math.floor(z/4294967296*n)};
 const mix=a=>{
   a=a.slice();
   for(let j=a.length-1;j>0;j--){const i=rand(j+1);[a[i],a[j]]=[a[j],a[i]]}
   return a;
 };
 return {rand,mix,pick:xs=>xs[rand(xs.length)]};
}
const table=(src,parse)=>{
 const raw=P.object(src),result={};
 for(let n=1;n<=120;n++){
    const r=P.object(raw[n]);if(!P.int(r.seed,4294967295))continue;
    result[n]={...parse(r,n),seed:r.seed};
 }
 return result;
};
const normal=x=>P.str(x,64);
function clean(raw){
 const v=P.object(raw),result={
    read:table(v.read,(x,n)=>({blind:x.blind===true,checked:x.checked===true,passed:x.passed===true,
      answer:Array.from({length:3},(_,i)=>normal(x.answer?.[i]))})),
    faults:table(v.faults,(x,n)=>{
      const key=P.int(x.key,LabFaults[n-1].length-1);
      const ok=Array.isArray(x.log)?x.log.filter(s=>typeof s==='string'&&s.length<=60&&/^[a-zA-Z0-9.:|_-]+$/.test(s)).slice(-20):[];
      return {key,log:ok,part:normal(x.part),kind:normal(x.kind),repair:normal(x.repair),diagnosed:x.diagnosed===true,
       restored:x.restored===true&&x.diagnosed===true,passed:x.passed===true&&x.restored===true,checked:x.checked===true,why:P.str(x.why,300)};
    }),
    exams:table(v.exams,(x,n)=>{
       const r={pass:x.pass===true,attempts:P.int(x.attempts),memo:P.str(x.memo,800),hint:P.int(x.hint,3)};
       if(x.doc)r.doc=C.validate(x.doc);return r;
    })
 };
 return result;
}
const shelf=g=>(g.path??=P.empty()).assessment??=clean({});
P.register('assessment',clean);
function get(g,n,key,reroll=false,blind=false,seed=G.roll()){
 const data=shelf(g)[key],old=data[n];
 if(!reroll&&old)return old;
 if(old?.seed===seed)seed=(seed+1)>>>0||1;
 if(key==='read')return data[n]={seed,answer:['','',''],blind};
 if(key==='exams')return data[n]={seed,attempts:0,memo:'',pass:false,hint:0};
 if(key==='faults'){
    const cap=LabFaults[n-1].length,roll=rng(seed).rand;
    const index=old?(old.key+1+roll(cap-1))%cap:roll(cap);
    return data[n]={seed,key:index,log:[],part:'',kind:'',repair:'',why:''};
 }
}
function assemble(k,seed){
 const {mix,rand}=rng(seed),role=LabRoles[k.id-1],ids=mix(Array.from({length:85},(_,i)=>i+10)),map={};
 const target=k.rows.find(row=>row[1]===role.id),nets=[...new Set(k.rows.flatMap(row=>row[2].split(' ')))];
 const pair=mix(target[2].split(' ').filter((v,i,a)=>a.indexOf(v)===i));
 const red=pair[0]||nets[0],black=pair[1]||nets.find(w=>w!==red);
 const flip=rand(2)?1:-1;
 const rows=k.rows.map(([type,id,signals,x,y,val,rot])=>{
    const tag=C.config[type].prefix||id.replace(/[0-9]/g,'')||'X';
    const code=map[id]=tag.toUpperCase().slice(0,4)+ids.pop();
    return [type,code,signals,flip*(x+Math.sign(x)*40),y+Math.sign(y)*20,copy(val),rot||0];
 });
 const name=map[role.id],sense='VM'+ids.pop(),max=Math.max(...rows.map(a=>a[3]));
 rows.push(['voltmeter',sense,red+' '+black,max+260,0,null,90]);
 let d;
 try{d=CourseLayout('识图任务',rows,k.base,[name,sense])}
 catch(err){
   k.rows.forEach((row,j)=>{rows[j][3]=row[3];rows[j][4]=row[4]});
   rows.at(-1)[3]=Math.max(...k.rows.map(a=>a[3]))+300;
   d=CourseLayout('识图任务',rows,k.base,[name,sense]);
 }
 const probes=nets.map(v=>{
    const list=rows.slice(0,-1).flatMap((row,j)=>row[2].split(' ').flatMap((signal,i)=>signal===v?[row[1]+':'+i]:[]));
    return {net:v,pin:mix(list)[0]};
 });
 const leads=(a,b)=>[a,b].map(net=>E.pinName(d,probes.find(t=>t.net===net).pin)).join('　减　');
 const part=E.at(d,name);
 const wrong=mix(Object.keys(C.config).filter(k=>!['ground','junction',part.type].includes(k)&&C.config[k].name!==C.config[part.type].name));
 const nearby=wrong.filter(k=>C.pins(C.make(k,'X1',0,0)).length===C.pins(part).length);
 const type=C.config[part.type].name;
 const types=[...new Set([type,...nearby.map(k=>C.config[k].name),...wrong.map(k=>C.config[k].name)])].slice(0,3);
 const other=mix(nets.filter(n=>n!==red&&n!==black))[0];
 const q=(ask,choices,note)=>{
    const options=mix(choices);return {ask,options,solution:options.indexOf(choices[0]),note};
 };
 const pins=C.pins(part).map(i=>E.describePin(part,i)).join('、');
 const alternatives=[leads(red,black),leads(black,red),leads(red,other||red)];
 const qs=[
  q('1　蓝色元件 '+name+' 是什么？',types,'识别符号和端子。从图中可读到 '+pins+'。'),
  q('2　它在这个连接位置起什么作用？',[role.role,...role.alts],LabCards.list[k.id-1].concept),
  q('3　沿导线找节点。绿色电压表 '+sense+' 的正端和负端分别接到了哪里？',alternatives,'沿同一根导线追踪到连接点，先找正端，再找负端。地符号代表相同参考点。')
 ];
 return {d,qs,name,sense,role,pins,rows};
}
function entryFault(n,state){
 const k=K.get(n),[t,witness]=LabFaults[n-1][state.key];
 const d=k.doc,b=F.faulty(d,t);
 const valid=new Set([...F.probes(d),witness]);
 const pins=E.pins(d);
 const usable=key=>valid.has(key)||key.split('|').length===2&&key.split('|').every(k=>k==='GND'||pins.includes(k));
 const cache=new Map();
 function measure(key){
   if(!usable(key))throw Error('无法定位这个测点，请改选本图中的引脚。');
   if(!cache.has(key))cache.set(key,F.evidence(d,b,key));
   return cache.get(key);
 }
 state.log=state.log.filter(k=>usable(k)||k.startsWith('inspect.')&&E.channels(d).some(p=>'inspect.'+p.id===k));
 const shown=()=>state.log.filter(k=>usable(k)).map(k=>[k,measure(k)]);
 const evidence=()=>shown().length>=2&&shown().some(([,v])=>v.changed);
 const detail=()=>{
    const [id,kind,k,v]=t,p=E.at(d,id);
    if(kind==='set')return id+' 装配值为 '+LabGrade.describe(E.at(b,id),k)+'，设计要求为 '+LabGrade.describe(p,k)+'。';
    if(kind==='reverse')return id+' 的两个端子接反。';
    return id+' 的'+E.describePin(p,+k)+(kind==='open'?'与设计节点断开。':'多出了 '+E.format(v,'Ω')+' 串联电阻。');
 };
 const restored=()=>{
   const fixed=F.evidence(d,copy(d),witness);
   if(fixed.changed)throw Error('复测未通过，请核查装配。');
   return {fixed,before:measure(witness)};
 };
 return {d,b,t,k,witness,usable,measure,shown,evidence,detail,restored};
}
globalThis.LabAssess={get,shelf,assemble,entryFault,clean,rng};
})();
