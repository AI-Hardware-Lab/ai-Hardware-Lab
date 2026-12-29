/* PCB exercise geometry. All dimensions are mm, top=0, bottom=1, through=2.
   Deliberately bounded educational footprints. No fabrication output. */
(()=>{
'use strict';
const C=LabCopper,{EPS,dist,at,clamp,track,disc,pad,box,apart,common,gap,inside,target,same}=C;
const clearance=.2,edge=.45,margin=.3,hole=.4,diameter=.9,grid=.25;
const widths=[.25,.4,.6,.8,1.2,1.6],maxLines=256,maxVia=96,maxSegments=640;
const safe=x=>typeof x==='string'&&/^[a-zA-Z0-9_+-]{1,24}$/.test(x)&&!Object.hasOwn(Object.prototype,x);
const copy=x=>structuredClone(x);
const rounded=x=>Math.round(x*10000)/10000;
function register(d){
 const pins={},by={},nets={};
 const fail=t=>{throw Error('布线案例 '+d.title+' · '+t)};
 if(d.w<12||d.w>140||d.h<12||d.h>100)fail('板框');
 for(const p of d.parts){
   if(!safe(p.id)||Object.hasOwn(by,p.id))fail('重复位号 '+p.id);
   by[p.id]=p;p.r??=0;
   if(!p.pins.length)fail('无引脚 '+p.id);
   p.nets=[];
   for(const m of p.pins){
     if(!safe(m.id)||!safe(m.net))fail('焊盘或网名 '+p.id+'.'+m.id+' '+m.net);
     m.key=p.id+'.'+m.id;m.part=p.id;
     if(pins[m.key])fail('焊盘冲突 '+m.key);
     pins[m.key]=m;
     const row=nets[m.net]??={net:m.net,keys:[],width:d.widths?.[m.net]||.25};
     row.keys.push(m.key);
     if(!p.nets.includes(m.net))p.nets.push(m.net);
   }
 }
 d.by=by;d.pins=pins;d.nets=nets;d.names=Object.keys(nets);
 return d;
}
const angle=r=>[0,1,2,3].includes(r)?r:0;
function legal(d,p,v){
 const w=(v.r%2?p.h:p.w)/2,h=(v.r%2?p.w:p.h)/2;
 return {x:clamp(v.x,w,d.w-w),y:clamp(v.y,h,d.h-h),r:angle(v.r)};
}
function fresh(d){
 return {parts:Object.fromEntries(d.parts.map(p=>[p.id,{x:p.x,y:p.y,r:p.r||0}])),lines:[],vias:[],plane:d.plane!==false,slot:!!d.slot};
}
function clean(d,input){
 const s=fresh(d),v=input||{};
 const known=n=>typeof n==='string'&&Object.hasOwn(d.nets,n);
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&inside(p,[0,0,d.w,d.h]);
 for(const p of d.parts){
   const a=v.parts?.[p.id];
   if(!p.lock&&a&&valid([a.x,a.y]))s.parts[p.id]=legal(d,p,{x:a.x,y:a.y,r:angle(a.r)});
 }
 let segments=0;
 if(Array.isArray(v.lines))for(const r of v.lines.slice(0,maxLines)){
   if(!known(r?.net)||!widths.includes(r.width)||![0,1].includes(r.layer)||!Array.isArray(r.pts)||r.pts.length>64||!r.pts.every(valid))continue;
   const pts=C.path(r.pts.map(p=>p.map(rounded)));
   if(pts.length>1&&(segments+=pts.length-1)<=maxSegments)s.lines.push({net:r.net,width:r.width,layer:r.layer,pts});
 }
 if(Array.isArray(v.vias))for(const a of v.vias.slice(0,maxVia)){
   if(known(a?.net)&&valid(a.p))s.vias.push({net:a.net,p:a.p.map(rounded)});
 }
 if(typeof v.plane==='boolean')s.plane=v.plane;
 if(d.slot&&typeof v.slot==='boolean')s.slot=v.slot;
 return s;
}
function pin(d,s,key){
 const p=d.pins[key];if(!p)throw Error('缺焊盘 '+key);
 return target(s.parts[p.part],[p.x,p.y]);
}
function geometry(d,s){
 const shapes=[],pads={},bodies=[],byKey=new Map(),lines=[],vias=[];
 const push=(cap,net,key,kind,fields)=>{
    const item=Object.assign(cap,{key,net,kind,i:shapes.length},fields);
    shapes.push(item);
    if(!byKey.has(key))byKey.set(key,[]);
    byKey.get(key).push(item);return item;
 };
 for(const p of d.parts){
    const a=s.parts[p.id],turn=a.r%2;
    bodies.push({id:p.id,x:a.x,y:a.y,r:a.r,bounds:box(a.x,a.y,turn?p.h:p.w,turn?p.w:p.h)});
    for(const m of p.pins){
       const pos=pin(d,s,m.key),shape=m.drill?disc(pos,m.w):pad(pos,turn?m.h:m.w,turn?m.w:m.h);
       pads[m.key]=push(shape,m.net,'p.'+m.key,'pad',{ref:m.key,part:p.id,pin:m.id,drill:m.drill||0});
    }
 }
 for(const [i,l] of s.lines.entries()){
   const row=[];
   for(let j=1;j<l.pts.length;j++)row.push(push(track(l.pts[j-1],l.pts[j],l.width,l.layer),l.net,'w.'+i,'line',{line:i,j:j-1}));
   lines.push(row);
 }
 for(const [i,v] of s.vias.entries())vias.push(push(disc(v.p,diameter),v.net,'v.'+i,'via',{via:i,drill:hole}));
 return {shapes,pads,bodies,lines,vias,byKey};
}
function groups(n){
 const a=Array.from({length:n},(_,i)=>i);
 const root=k=>{let i=k;while(a[i]!==i)i=a[i];while(a[k]!==k){const j=a[k];a[k]=i;k=j}return i};
 const join=(i,j)=>{const x=root(i),y=root(j);if(x===y)return false;a[y]=x;return true};
 return {root,join};
}
// Conservative raster flood on a quarter-millimetre grid. The bottom pour
// has an antipad around every non-ground bottom conductor and plated hole.
function pour(d,s,geom,ds){
 const w=Math.ceil(d.w/grid),h=Math.ceil(d.h/grid),area=w*h;
 const cells=new Int32Array(area),sites=new Map(),filled=new Map(),viaRefs=new Map();
 const p=(x,y)=>[(x+.5)*grid,(y+.5)*grid];
 const cell=([x,y])=>Math.floor(x/grid)+w*Math.floor(y/grid);
 const slot=s.slot?d.slot:null;
 const inner=[edge,edge,d.w-edge,d.h-edge];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const point=p(i,j);if(!inside(point,inner)||(slot&&inside(point,slot)))cells[j*w+i]=-1;
 }
 function scan(shape,extra,visit){
   const [l,t,r,b]=shape.bounds;
   const x1=Math.max(0,Math.floor((l-extra)/grid)),x2=Math.min(w-1,Math.floor((r+extra)/grid));
   const y1=Math.max(0,Math.floor((t-extra)/grid)),y2=Math.min(h-1,Math.floor((b+extra)/grid));
   for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
      const index=x+w*y;if(cells[index]<0)continue;
      const here=p(x,y);
      if(C.pointLine(here,shape.a,shape.b)<=extra+shape.r+EPS)visit(index);
   }
 }
 const other=geom.shapes.filter(t=>t.layer!==0&&t.net!=='GND');
 for(const item of other)scan(item,clearance+grid*.707107,j=>cells[j]=-1);
 const stack=new Int32Array(area);
 let count=0;
 for(let j=0;j<area;j++)if(!cells[j]){
   let tail=1;stack[0]=j;cells[j]=++count;
   for(let k=0;k<tail;k++){
     const v=stack[k];
     for(const u of [v-1,v+1,v-w,v+w])if(!cells[u]&&u>=0&&u<area){
       cells[u]=count;stack[tail++]=u;
     }
   }
   filled.set(count,tail);
 }
 for(const sh of geom.shapes)if(sh.net==='GND'&&sh.layer!==0){
   scan(sh,grid*.5,j=>{
     const id=cells[j];if(id<=0)return;
     if(!sites.has(id))sites.set(id,new Set());
     sites.get(id).add(sh.i);
     if(!viaRefs.has(sh.i))viaRefs.set(sh.i,new Set());
     viaRefs.get(sh.i).add(id);
   });
 }
 for(const ids of sites.values()){
   const [first,...rest]=ids;for(const i of rest)ds.join(first,i);
 }
 const ref=Array.from(sites.keys()).sort((a,b)=>filled.get(b)-filled.get(a))[0]||0;
 const activeAt=a=>{
   const id=inside(a,inner)?cells[cell(a)]:0;
   return id>0&&sites.has(id)?id:0;
 };
 const regions=Array.from(filled.keys()).filter(i=>filled.get(i)>=4);
 return {cells,w,h,count,sites,ref,regions,filled,viaRefs,activeAt,
   area:[...sites.keys()].reduce((sum,id)=>sum+filled.get(id),0)*grid*grid,
   isolated:regions.filter(i=>!sites.has(i))};
}
function nearPair(a,b){
 const candidates=[];
 const add=(p,q)=>candidates.push({a:p,b:q,d:dist(p,q)});
 add(a.a,C.closest(a.a,b.a,b.b));add(a.b,C.closest(a.b,b.a,b.b));
 add(C.closest(b.a,a.a,a.b),b.a);add(C.closest(b.b,a.a,a.b),b.b);
 const r=C.sub(a.b,a.a),s=C.sub(b.b,b.a),den=C.cross(r,s);
 if(Math.abs(den)>EPS){
   const t=C.cross(C.sub(b.a,a.a),s)/den,u=C.cross(C.sub(b.a,a.a),r)/den;
   if(t>=0&&t<=1&&u>=0&&u<=1){const x=at(a.a,a.b,t);return {a:x,b:x,d:0}}
 }
 return candidates.sort((x,y)=>x.d-y.d)[0];
}
const keyName=(t)=>t.kind==='pad'?t.ref:t.kind==='via'?t.net+' 过孔 '+(t.via+1):t.net+' 线 '+(t.line+1);
function inspect(d,s){
 const geom=geometry(d,s),{shapes,pads,bodies}=geom,ds=groups(shapes.length);
 const issues=[],warn=[],contacts=[],nets={},done=new Set();
 const fail=(code,id,title,detail,keys=[],point=null,weak=false)=>{
    if(issues.length>=120&&code!=='density')return;
    const unique=code+'-'+id;if(done.has(unique))return;done.add(unique);
    (weak?warn:issues).push({code,title,detail,keys,point});
 };
 for(let i=0;i<bodies.length;i++){
    const a=bodies[i],pos=[a.x,a.y];
    const [l,t,r,b]=a.bounds;
    if(l<margin-EPS||t<margin-EPS||r>d.w-margin+EPS||b>d.h-margin+EPS)fail('bodyEdge',a.id,a.id+' 靠近板边','移动器件，使外形离板边至少 0.3 mm。',['c.'+a.id],pos);
    for(const v of bodies.slice(i+1))if(apart(a.bounds,v.bounds)<margin-EPS)fail('body',a.id+'-'+v.id,a.id+' 与 '+v.id+' 外形过近','本练习器件外形之间留出 0.3 mm。',['c.'+a.id,'c.'+v.id],pos);
 }
 let closest=null,pairs=0,crowded=false;
 const sorted=shapes.slice().sort((a,b)=>a.bounds[0]-b.bounds[0]);
 // Do not compare segments on opposite layers unless a through feature is involved.
 for(let i=0;i<sorted.length;i++){
   const a=sorted[i],[l,t,r,b]=a.bounds;
   if(l<edge-EPS||t<edge-EPS||r>d.w-edge+EPS||b>d.h-edge+EPS)fail('edge',a.key,keyName(a)+' 太靠近板边','铜边至板边至少 '+edge+' mm。',[a.key],a.a);
   if(a.kind==='line'&&a.net===d.wide&&a.r*2<(d.widths[a.net]||.25)-EPS){
     fail('narrow',a.key,keyName(a)+' 宽度不足','该功率干线的练习要求为 '+d.widths[a.net]+' mm 或以上。',[a.key],a.a);
   }
   for(let j=i+1;j<sorted.length;j++){
      const v=sorted[j];if(v.bounds[0]>r+Math.max(clearance,closest?.value??5))break;
      if(!common(a,v))continue;
      const lower=apart(a.bounds,v.bounds);
      if(lower>Math.max(clearance,closest?.value??5))continue;
      const g=gap(a,v);pairs++;
      const code=a.key+';'+v.key,keys=[a.key,v.key];
      if(a.net!==v.net){
         if(!closest||g<closest.value)closest={value:g,keys};
         if(g<clearance-EPS){
           const here=nearPair(a,v);
           fail(g<=EPS?'short':'gap',code,keyName(a)+' 与 '+keyName(v)+(g<=EPS?' 短接':' 间距不足'),g<=EPS?'不同网络的铜箔相接。换层时要检查过孔两侧。':'铜边间距 '+g.toFixed(3)+' mm，要求 ≥ '+clearance+' mm。',keys,at(here.a,here.b,.5));
         }
      }else if(g<=EPS){
         if(a.kind!=='line'&&v.kind!=='line'&&a.key!==v.key){
           fail('pads',code,keyName(a)+' 与 '+keyName(v)+' 重叠','本练习不使用盘中孔或重合焊盘。移开过孔或器件后，用短线相连。',keys,a.a);
         }
         ds.join(a.i,v.i);
         if(contacts.length<4200)contacts.push([a.i,v.i]);
         else if(!crowded){
           crowded=true;
           fail('density','limit','局部重叠铜太多','请先移除重复的线段，然后重新分析。',keys,a.a);
         }
      }
   }
 }
 const plane=s.plane&&d.nets.GND?pour(d,s,geom,ds):null;
 const roots=new Set(Object.values(pads).map(p=>ds.root(p.i)));
 const unlinked=new Set();
 for(const v of shapes)if(!roots.has(ds.root(v.i)))unlinked.add(ds.root(v.i));
 for(const root of unlinked){
    const obj=shapes[root];fail('orphan',root,keyName(obj)+' 没接到焊盘','检查断口，或删除不再使用的走线和过孔。',[obj.key],obj.a);
 }
 const rats=[];
 for(const name of d.names){
    const taps=d.nets[name].keys.map(key=>pads[key]),islands=new Set(taps.map(t=>ds.root(t.i)));
    const seg=shapes.filter(t=>t.net===name&&t.kind==='line');
    nets[name]={net:name,taps,seg,groups:islands.size,connected:islands.size===1,len:seg.reduce((s,t)=>s+dist(t.a,t.b),0),
       vias:geom.vias.filter(t=>t.net===name),min:seg.length?Math.min(...seg.map(t=>2*t.r)):0};
    if(islands.size<=1)continue;
    const nd=groups(taps.length),edges=[];
    for(let i=0;i<taps.length;i++)for(let j=i+1;j<taps.length;j++){
        if(ds.root(taps[i].i)===ds.root(taps[j].i))nd.join(i,j);
        else edges.push({i,j,len:dist(taps[i].a,taps[j].a)});
    }
    const links=[];
    for(const {i,j} of edges.sort((a,b)=>a.len-b.len))if(nd.join(i,j)){
       const a=taps[i],b=taps[j];rats.push({net:name,a,b});links.push(a,b);
    }
    fail('open',name,name+' 还有 '+(islands.size-1)+' 处未连','先接 '+links[0].ref+' 和 '+links[1].ref+'。虚线是连接提示，不算铜箔。',[...new Set(links.map(t=>t.key))],links[0].a);
 }
 if(plane?.isolated.length)fail('island','GND','存在未接地的孤岛','底层有 '+plane.isolated.length+' 个未接地铜区。尝试移动切入参考面的底层走线。',[],null,true);
 return {d,s,...geom,ds,nets,rats,issues,warn,contacts,plane,closest,pairs,crowded,ok:!issues.length};
}
globalThis.LabLayout={clearance,edge,margin,hole,diameter,grid,widths,maxLines,maxVia,maxSegments,safe,copy,rounded,register,legal,fresh,clean,pin,geometry,groups,pour,nearPair,inspect,keyName};
})();
