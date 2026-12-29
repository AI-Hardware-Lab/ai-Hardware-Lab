/* Editable, deterministic measurements. All device values are in base SI units. */
(()=>{
'use strict';
const C=CircuitDoc,I=LabInstruments;
const copy=x=>structuredClone(x);
const channels=d=>d.parts.filter(p=>!C.one(p));
const at=(d,id)=>d.parts.find(p=>p.id===id);
function describePin(part,k){
 const d=Devices.get(part);
 if(d&&d.ports.length>2)return d.ports[k].label;
 if(C.one(part))return part.type==='ground'?'地':'连接点';
 if(C.mos(part))return ['D','S','G'][k];
 if(['led','diode','zener','schottky','tvs'].includes(part.type))return k?'K 阴极':'A 阳极';
 if(['dc','square','sine','generator','voltmeter','dmm','eload'].includes(part.type))return k?'−':'+';
 const pt=C.port(part,k);return pt.y<part.y?'上端':pt.y>part.y?'下端':pt.x<part.x?'左端':'右端';
}
function pinName(d,key){
 const [id,k]=key.split(':'),p=at(d,id);
 if(!p)return key;
 return p.type==='ground'?'GND':id+' · '+describePin(p,+k);
}
const pins=d=>d.parts.filter(p=>p.type!=='junction').flatMap(p=>C.pins(p).map(n=>p.id+':'+n));
function nets(d){
 const sets=new Map(),nodes=new Map();
 const get=k=>{if(!sets.has(k))sets.set(k,k);const t=sets.get(k);if(t===k)return t;const root=get(t);sets.set(k,root);return root};
 function join(a,b){const left=get(a),right=get(b);if(left!==right)sets.set(right,left)}
 for(const w of d.wires)join(w.from,w.to);
 for(const p of d.parts)if(p.type==='ground')join('GND',p.id+':0');
 for(const p of d.parts)for(const j of C.pins(p)){
   const ref=p.id+':'+j,x=get(ref);
   if(!nodes.has(x))nodes.set(x,[]);
   nodes.get(x).push(ref);
 }
 const ground=get('GND');
 return Array.from(nodes,([net,refs])=>({refs,ground:net===ground})).filter(n=>n.refs.length>1||n.ground);
}
function labels(d){
 return channels(d).flatMap(p=>{
   const list=[['v','电压'],['i','电流'],['p','端口功率']];
   if(C.mos(p))list.unshift(['vgs','VGS']);
   if(['npn','pnp','igbt','opto','relay','schmitt','timer555','adc','dff','opamp','comparator','scr','triac','darlington','ssr','vcsink','loadsw','canphy','pwmcmp','aswitch','isolator','difsense'].includes(p.type))list.push(['control','控制电压']);
   if(p.type==='relay')list.push(['coil','线圈电流']);
   if(['npn','pnp','opto'].includes(p.type))list.push(['drive','驱动电流']);
   if(['ldo','buck','boost','fbreg','buckboost','chargepump','leddriver','loadsw','efuse','supervisor','difsense','isolator','hall','pressure','canphy','pwmcmp'].includes(p.type))list.push(['input','供电电流']);
   return list.map(([mode,name])=>[p.id+'.'+mode,p.id+' '+name]);
 });
}
const unit=k=>k.endsWith('.p')?'W':/\.(i|drive|input|coil)$/.test(k)?'A':'V';
const format=(v,u='V',precision=5)=>{
 if(!Number.isFinite(v))return '—';
 if(['V','A','W','Hz','s'].includes(u)){
   if(Math.abs(v)>0&&Math.abs(v)<1e-10)return (+v.toExponential(3))+' '+u;
   return LabMeter.format({value:+v.toPrecision(precision),unit:u});
 }
 return C.units[u]?C.fmt(v,u):+v.toPrecision(precision)+' '+u;
};
function fields(doc){
 return channels(doc).flatMap(p=>Object.keys(p).filter(k=>!['x','y','rot','style','edge','wave','byte','code','bits','half','invert','mode'].includes(k)&&typeof p[k]==='number'&&Devices.get(p)?.options?.[0]!==k&&!(p.type==='generator'&&k==='duty'&&p.wave!==1)).map(k=>{
   let [name,u]=LabGrade.fieldInfo(p,k);return {id:p.id,key:k,path:p.id+'.'+k,name:p.id+' · '+name,unit:u||'',v:p[k]};
 }));
}
function set(d,path,v){
 const [id,key]=path.split('.'),p=at(d,id);
 if(!p||!Object.hasOwn(p,key)||!Number.isFinite(v)||typeof p[key]!=='number'||['x','y','rot'].includes(key))throw Error('请先选择有效的参数');
 p[key]=v;
}
function evaluate(d,k,stat='end',base=d.base){
 const doc=C.validate(d),frequency=Math.max(0,...doc.parts.filter(C.source).map(p=>p.freq));
 const fixed=!frequency&&!doc.parts.some(p=>['capacitor','inductor','relay','timer555','fuse','pptc'].includes(p.type));
 const count=fixed?3:960;
 const run=I.capture(doc,[k],{span:base*8,count});
 const id=k.split('.')[0];
 if(!run.active.has(id))throw Error(id+' 未接入有效回路');
 const x=run.traces[0];
 return I.stats(x,stat==='peak'?0:Math.floor(count/2))[stat];
}
function plans(d,path,{kind='lin',n=15,from,to,tol=.05,group=[],seed=37}){
 const options=fields(d),focus=options.find(f=>f.path===path);
 if(!focus)throw Error('请先选一个可调元件');
 if(!Number.isInteger(n)||n<2||n>121)throw Error('取点数应在 2 至 121 之间');
 if(kind==='lin'||kind==='log'){
   if(!(Number.isFinite(from)&&Number.isFinite(to)&&to>from)||kind==='log'&&from<=0)throw Error('请检查起止值。对数扫描需要正数');
   return Array.from({length:n},(_,i)=>{
     const x=i/(n-1),v=i===0?from:i===n-1?to:(kind==='log'?from*(to/from)**x:from+(to-from)*x);
     return {x:v,changes:[[path,v]]};
   });
 }
 if(!(tol>0&&tol<1))throw Error('容差应大于 0%，小于 100%');
 const selected=options.filter(f=>f.path===path||group.includes(f.path));
 if(!selected.length||selected.length>8)throw Error('请选 1 至 8 个参数做分析');
 if(kind==='corners'&&selected.length>6)throw Error('端点组合最多支持 6 个参数');
 if(kind==='corners')n=2**selected.length;
 const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 return Array.from({length:n},(_,i)=>({x:i+1,changes:selected.map((f,j)=>[f.path,f.v*(1+tol*(kind==='corners'?((i>>j)&1?1:-1):rng()*2-1))])}));
}
const apply=(d,changes)=>{const doc=copy(d);for(const [path,v] of changes)set(doc,path,v);return C.validate(doc)};
function inject(doc,id,kind,index=0,opt={}){
 const d=copy(doc),p=at(d,id);
 if(!p||C.one(p))throw Error('请先选中故障元件');
 const pin=id+':'+index;if(!C.pins(p).includes(+index))throw Error('检查目标引脚');
 const nextId=prefix=>{let n=1;while(at(d,prefix+n))n++;return prefix+n};
 if(kind==='drift'){
   const group=fields(d).filter(o=>o.id===id);
   if(!group.length)throw Error('没有可偏移的参数，请选择另一类故障');
   const f=group.find(o=>o.path===opt.path)||group[0];set(d,f.path,f.v*(opt.factor??2));
 }else if(kind==='flip'){
   for(const w of d.wires)for(const t of ['from','to'])if(w[t]===id+':0')w[t]=id+':1';else if(w[t]===id+':1')w[t]=id+':0';
 }else if(kind==='short'||kind==='gnd'){
   const other=kind==='short'?id+':'+(index===0?1:0):d.parts.find(p=>p.type==='ground')?.id+':0';
   if(!d.parts.some(p=>other.startsWith(p.id+':')))throw Error('请接入参考地');
   const key=nextId('RF'),loc=spare(d),q=C.make('resistor',key,loc.x,loc.y);
   q.value=opt.ohms??.05;d.parts.push(q);d.wires.push(C.wire(pin,key+':0'),C.wire(key+':1',other));
 }else if(kind==='open'||kind==='joint'){
   const wires=d.wires.filter(w=>w.from===pin||w.to===pin);
   if(!wires.length)throw Error('该引脚本来就没有接线');
   const end=C.port(p,index),j=nextId('JF');
   if(wires.length>1||kind==='joint'){
     d.parts.push(C.make('junction',j,end.x+(end.axis==='h'?(end.x<p.x?-40:40):0),end.y+(end.axis==='v'?(end.y<p.y?-40:40):0)));
     for(const w of wires)w[w.from===pin?'from':'to']=j+':0';
   }else d.wires.splice(d.wires.indexOf(wires[0]),1);
   if(kind==='joint'){
     const key=nextId('RF'),loc=spare(d),q=C.make('resistor',key,loc.x,loc.y);
     q.value=opt.ohms??100;d.parts.push(q);d.wires.push(C.wire(pin,key+':0'),C.wire(key+':1',j+':0'));
   }
 }else throw Error('未知故障');
 d.name='故障 · '+doc.name.slice(0,34);
 return C.validate(d);
}
function spare(d){return {x:Math.max(...d.parts.map(p=>p.x))+240,y:Math.min(...d.parts.map(p=>p.y))}}
const ratings={
 capESR:[16,2,.5],coilDCR:[null,1.5,.3],shuntref:[8,.025,.1],rtd:[5,.003,.002],strain:[5,.015,.06],loadsw:[6,2,.5],efuse:[12,1,.7],leddriver:[12,.05,.4],chargepump:[10,.1,.5],buckboost:[15,2,1],idealdiode:[20,3,.65],darlington:[40,.5,.55],photodiode:[12,.01,.04],motor:[12,1,null],scr:[25,1,1.5],triac:[25,1,1.5],ssr:[15,1,.4],
 resistor:[50,null,.125],capacitor:[10,null,null],inductor:[null,1,null],diode:[50,.2,.3],led:[3.6,.02,.06],nmos:[30,2,.8],pmos:[30,2,.8],
 igbt:[100,3,1.5],npn:[30,.2,.4],pnp:[30,.2,.4],tvs:[24,1,1],zener:[10,.1,.4],schottky:[30,1,.5],lamp:[12,1,5],ldo:[6,.5,.5],buck:[15,1,1],boost:[24,1,1],fbreg:[15,1,.8],pot:[20,.1,.1],ntc:[20,.1,.1],ldr:[20,.01,.05],relay:[24,.5,1],opto:[20,.05,.15]
};
function stress(d,{n=720,limits={}}={}){
 const doc=C.validate(d),parts=channels(doc).filter(p=>ratings[p.type]||Object.hasOwn(limits,p.id));
 const map=new Map(parts.map(p=>[p.id,{id:p.id,value:[0,0,0],max:limits[p.id]||ratings[p.type],power:'端口正功率'}]));
 const sim=CircuitEngine.create(doc);
 const dt=d.base*8/n,rate=Math.max(0,...d.parts.filter(C.source).map(p=>p.freq));
 const sub=Math.max(1,Math.ceil(rate*dt*90-1e-7));
 if(sub*n>50000)throw Error('时窗过长，请调小时基');
 for(let j=0;j<n;j++){
   let r;
   for(let k=0;k<sub;k++)r=sim.step(dt/sub).readings;
   for(const p of parts){
     if(!sim.activeIds.has(p.id))continue;
     const q=r[p.id],row=map.get(p.id),v=row.value;
     v[0]=Math.max(v[0],Math.abs(q.v));v[1]=Math.max(v[1],Math.abs(q.i));
     let watts=q.v*q.i;
     if(q.currents&&q.ports){watts=q.ports.reduce((sum,u,i)=>sum+u*q.currents[i],0);row.power='各端口净输入功率'}
     v[2]+=watts/n;
   }
 }
 const rows=[...map.values()].filter(o=>sim.activeIds.has(o.id));
 for(const row of rows){
   row.value[2]=Math.max(row.value[2],0);
   row.fractions=row.value.map((v,j)=>row.max[j]>0?v/row.max[j]:0);
   row.ratio=Math.max(...row.fractions);
 }
 return rows.sort((a,b)=>b.ratio-a.ratio);
}
globalThis.LabEngineering={pinName,describePin,pins,labels,unit,format,fields,nets,evaluate,plans,apply,inject,stress,ratings,at,channels};
})();
