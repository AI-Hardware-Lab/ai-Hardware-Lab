/* Transient probes in the current circuit. Solve a spanning forest of the wire
   graph using KCL. Positive flow follows w.from → w.to. A ground symbol joins
   the (virtual) common return. Parallel ideal wires do not have unique currents. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,I=LabInstruments;
function wireModel(d){
 const graph=new Map(),roots=[],groups=[],ambiguous=new Set();
 const node=k=>{if(!graph.has(k))graph.set(k,[]);return graph.get(k)};
 function edge(a,b,i){
   node(a).push({to:b,i,sign:1});node(b).push({to:a,i,sign:-1});
 }
 d.wires.forEach((w,i)=>edge(w.from,w.to,i));
 let virtual=-2;
 for(const p of d.parts)if(p.type==='ground')edge('GND',p.id+':0',virtual--);
 const seen=new Set();
 function walk(ref,prev,group){
   const [id,k]=ref.split(':'),p=E.at(d,id),branch={ref,id,k:+k,blank:!p||C.one(p),kids:[]};
   seen.add(ref);
   for(const e of node(ref)){
     if(e.i===prev)continue;
     if(seen.has(e.to)){group.cycle=true;continue}
     group.wires.push(e.i);
     branch.kids.push({...e,sub:walk(e.to,e.i,group)});
   }
   return branch;
 }
 for(const ref of graph.keys())if(!seen.has(ref)){
   const group={cycle:false,wires:[]};
   roots.push(walk(ref,-1,group));groups.push(group);
   if(group.cycle)group.wires.forEach(i=>{if(i>=0)ambiguous.add(i)});
 }
 function measure(r){
   const values=new Float64Array(d.wires.length);
   const add=b=>{
     const x=r[b.id];
     let sum=b.blank||!x?0:x.currents?.[b.k]??(b.k===0?x.i:b.k===1?-x.i:0);
     for(const e of b.kids){
       const a=add(e.sub);
       if(e.i>=0)values[e.i]=e.sign*a;
       sum+=a;
     }
     return sum;
   };
   let residual=0;
   roots.forEach((b,i)=>{
     const z=Math.abs(add(b));
     residual=Math.max(residual,z);
     if(z>2e-6)for(const ix of groups[i].wires)if(ix>=0)ambiguous.add(ix);
   });
   return {values,residual};
 }
 return {measure,ambiguous};
}
function capture(doc){
 const d=C.validate(doc),sim=CircuitEngine.create(d),dt=d.base/120;
 const freq=Math.max(0,...d.parts.filter(C.source).map(p=>p.freq));
 const sub=Math.max(1,Math.ceil(freq*d.base-1e-7));
 if(sub>6)throw Error('信号频率太高，当前时基无法分辨。请降低频率或到工作台调整时基。');
 const model=wireModel(d),flow=[],frames=[],parts=E.channels(d);
 let residual=0,peak=0;
 const count=960;
 for(let j=0;j<count;j++){
   let m;for(let z=0;z<sub;z++)m=sim.step(dt/sub);
   const r=Object.create(null);
   for(const p of parts)if(m.readings[p.id])r[p.id]=m.readings[p.id];
   const wire=model.measure(r);
   for(const a of wire.values)peak=Math.max(peak,Math.abs(a));
   residual=Math.max(residual,wire.residual);
   flow.push(wire.values);frames.push(r);
 }
 const signals=new Map();
 function trace(expr){
   if(!signals.has(expr))signals.set(expr,Float64Array.from(frames,x=>I.probe(x,expr)));
   return signals.get(expr);
 }
 const flags=parts.filter(p=>!sim.activeIds.has(p.id)).map(p=>p.id);
 return {doc:d,frames,count,flow,dt,peak,residual,trace,ambiguous:model.ambiguous,flags,floating:sim.floatingGates};
}
// Removing a component leaves the copper continuous at each pad. Pads are
// independent junctions so a fan-out at a pin never disappears with the part.
function remove(doc,id){
 const d=structuredClone(doc),p=E.at(d,id);
 if(!p||C.one(p))throw Error('请选择要拆除的元件。');
 for(const k of C.pins(p)){
   const key=id+':'+k;
   if(!d.wires.some(w=>w.from===key||w.to===key))continue;
   let n=1;while(E.at(d,'PAD'+n))n++;
   const pos=C.port(p,k),q=C.make('junction','PAD'+n,pos.x,pos.y);
   d.parts.push(q);
   for(const w of d.wires)for(const side of ['from','to'])if(w[side]===key)w[side]=q.id+':0';
 }
 d.parts.splice(d.parts.indexOf(p),1);
 return C.validate(d);
}
function readValue(text,unit){
 // Switch state and divider count are unitless, even outside the classroom.
 const raw=String(text??'').normalize('NFKC').trim().replace(/−/g,'-');
 const v=C.parseValue(raw,unit)?.value??(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)?Number(raw):NaN);
 if(!Number.isFinite(v))throw Error('请按标注的单位填写数值。电阻也可填 4.7k 或 4.7kΩ。');
 return v;
}
function put(d,id,key,v){
 const part=E.at(d,id);
 if(!part||!fields(d,id).some(f=>f.key===key))throw Error('请选择可调整的参数。');
 part[key]=key==='closed'?!!v:v;
}
function fields(doc,id){
 const q=E.fields(doc).filter(f=>f.id===id),p=E.at(doc,id);
 if(p?.type==='divider')q.unshift({id,key:'half',path:id+'.half',name:id+' · 半周期计数',unit:'',v:p.half});
 if(p?.type==='switch')q.unshift({id,key:'closed',path:id+'.closed',name:id+' · 闭合为 1，断开为 0',unit:'',v:+p.closed});
 return q;
}
const alternatives=[['diode','schottky','led','zener'],['nmos','pmos'],['npn','pnp'],['sine','square'],['resistor','capacitor','inductor'],['and','or','xor']];
function options(p){
 return (alternatives.find(a=>a.includes(p.type))||[]).filter(t=>t!==p.type&&C.config[t]&&C.pins(C.make(t,p.id,0,0)).length===C.pins(p).length);
}
function swap(doc,id,key,v){
 if(key==='remove')return remove(doc,id);
 const d=structuredClone(doc),p=E.at(d,id);
 if(key==='sub'){
    if(!options(p).includes(v))throw Error('这种元件没有兼容引脚。');
    const q=C.make(v,id,p.x,p.y,p.rot);
    if(C.source(p)&&C.source(q))for(const k of ['freq','value','offset'])q[k]=p[k];
    d.parts[d.parts.indexOf(p)]=q;
 }else{
   if(key==='closed'&&v!==1&&v!==0)throw Error('开关只能填 0 或 1。');
   put(d,id,key,v);
 }
 return C.validate(d);
}
function measure(d,expr){
 const id=expr.split('.')[0];
 if(!E.at(d,id))return {error:'测量的元件已拆除，请换一个仍在电路中的测点。'};
 try{
   const r=LabMeter.read(d,expr,d.base);
   const engine=CircuitEngine.create(d);
   return {...r,warn:engine.floatingGates.length?'栅极悬空 '+engine.floatingGates.join('、')+'。数值取决于模型的泄漏假设。':''};
 }catch(err){return {error:String(err.message)}}
}
function diff(a,b){
 if(a.error||b.error)return 'invalid';
 const e=b.value-a.value;
 if(Math.abs(e)<=Math.max(Math.abs(a.value)*.001,1e-10))return 'flat';
 return e>0?'up':'down';
}
function labels(d,k){
 const main=measure(d,k.probe),list=new Map([[k.probe,'课内指标 · '+(main.label||k.probe)]]);
 for(const [path,title] of E.labels(d)){
    if(!list.has(path))list.set(path,title+' · 末值');
    if(path.endsWith('.v')||path.endsWith('.i'))list.set(path+'.full',title+' · 全窗峰峰值');
 }
 return [...list];
}
globalThis.LabMotion={wireModel,capture,remove,readValue,put,fields,options,swap,measure,diff,labels};
})();
