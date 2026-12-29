/* Split routes at pad/via taps, T junctions, and same-layer crossings.
   The resistance network has ideal pad/via taps and excludes the ground pour.
   Report only copper in explicitly drawn traces; a plane is not a 1-D trace. */
(()=>{
'use strict';
const B=LabLayout,C=LabCopper;
const {dist,closest,same,at,area,EPS}=C;
const resistance=(length,width,thickness=.035)=>.0175*length/(1000*width*thickness);
function network(a,net){
 const members=a.shapes.filter(t=>t.net===net);
 const terminals=new Map(),points=[],taps=new Map(),pair=[],edges=[],sameRun=[];
 function put(s,p){
    let list=taps.get(s.i);if(!list){list=[];taps.set(s.i,list)}
    const point=s.kind==='line'?closest(p,s.a,s.b):s.a;
    const k=list.find(i=>same(points[i],point));
    if(k!==undefined)return k;
    const i=points.length;list.push(i);points.push(point);return i;
 }
 for(const t of members){
   const n=put(t,t.a);
   if(t.kind==='pad')terminals.set(t.ref,n);
   if(t.kind==='via')terminals.set('@'+t.via,n);
   if(t.kind==='line')put(t,t.b);
 }
 for(const [u,v] of a.contacts){
    const s=a.shapes[u],t=a.shapes[v];if(s.net!==net)continue;
    const {a:p,b:q}=B.nearPair(s,t);
    pair.push([put(s,p),put(t,q)]);
    // Collinear overdraw is one physical strip, not two resistors in parallel.
    // Split it at all common endpoints, T taps and crossing points.
    if(s.kind==='line'&&t.kind==='line'&&s.layer===t.layer){
       const x=C.sub(s.b,s.a);
       if(Math.abs(C.cross(x,C.sub(t.b,s.a)))<EPS&&Math.abs(C.cross(x,C.sub(t.a,s.a)))<EPS)sameRun.push([s,t]);
    }
 }
 if(sameRun.length){
    const original=new Map();
    for(const [i,ids] of taps)original.set(i,ids.map(k=>points[k]));
    const split=(a,b)=>{
       for(const pt of original.get(a.i))if(C.pointLine(pt,b.a,b.b)<EPS)pair.push([put(a,pt),put(b,pt)]);
    };
    for(const [s,t] of sameRun){split(s,t);split(t,s)}
 }
 const ds=B.groups(points.length);
 for(const [p,q] of pair)ds.join(p,q);
 const adj=new Map(),covered=new Map();
 for(const [key,n] of terminals)terminals.set(key,ds.root(n));
 for(const s of members)if(s.kind==='line'){
    const px=taps.get(s.i);
    px.sort((u,v)=>dist(s.a,points[u])-dist(s.a,points[v]));
    for(let i=1;i<px.length;i++){
       const p=points[px[i-1]],q=points[px[i]],u=ds.root(px[i-1]),v=ds.root(px[i]),len=dist(p,q);
       if(len<EPS||u===v)continue;
       const key=s.key,r=resistance(len,s.r*2);
       const signature=s.layer+' '+[p,q].map(t=>t.map(B.rounded).join(',')).sort().join(' ');
       const overlap=covered.get(signature);
       if(overlap){
          if(overlap.width<s.r*2)Object.assign(overlap,{key,r,width:s.r*2});
          continue;
       }
       const k=edges.length;edges.push({k,u,v,p,q,key,r,len,layer:s.layer,width:s.r*2});
       covered.set(signature,edges[k]);
       if(!adj.has(u))adj.set(u,[]);if(!adj.has(v))adj.set(v,[]);
       adj.get(u).push({j:v,k});adj.get(v).push({j:u,k});
    }
 }
 return {net,edges,terminals,points,adj,ds};
}
function graph(a,net){
 a.graphs??=new Map();
 if(!a.graphs.has(net))a.graphs.set(net,network(a,net));
 return a.graphs.get(net);
}
function contact(a,key){
 return key.startsWith('@')?a.vias[Number(key.slice(1))]:a.pads[key];
}
function route(a,from,to,top=false){
 const f=contact(a,from),t=contact(a,to);
 if(!f||!t||f.net!==t.net)return null;
 const z=graph(a,f.net),start=z.terminals.get(from),end=z.terminals.get(to);
 const best=new Map([[start,0]]),last=new Map(),next=new Set([start]);
 while(next.size){
   let key=null,min=Infinity;
   for(const i of next)if(best.get(i)<min){key=i;min=best.get(i)}
   if(key===end)break;
   next.delete(key);
   for(const {k,j} of z.adj.get(key)||[]){
      const edge=z.edges[k];if(top&&edge.layer!==0)continue;
      const d=min+edge.len;
      if(d<(best.get(j)??Infinity)){
        best.set(j,d);last.set(j,[key,k]);next.add(j);
      }
   }
 }
 if(!best.has(end))return null;
 const steps=[];let i=end;
 while(i!==start){
    const [u,k]=last.get(i),e=z.edges[k];
    steps.unshift({...e,first:e.u===u?e.p:e.q,second:e.u===u?e.q:e.p});i=u;
 }
 const points=C.path([f.a,...steps.flatMap(s=>[s.first,s.second]),t.a]);
 return {len:C.length(points),points,keys:[f.key,...new Set(steps.map(s=>s.key)),t.key],
    r:steps.reduce((r,s)=>r+s.r,0),width:steps.length?Math.min(...steps.map(s=>s.width)):null,steps};
}
// Solve G V = I on the connected component containing the sink. Scale by
// the conductance diagonal before iterating to handle parallel paths.
function voltage(a,from,to,current=1){
 const target=a.pads[to],source=a.pads[from];
 if(!target||!source||target.net!==source.net)return null;
 const z=graph(a,target.net),end=z.terminals.get(to),src=z.terminals.get(from);
 const active=new Set([end]);
 for(const i of active)for(const {j} of z.adj.get(i)||[])active.add(j);
 if(!active.has(src))return null;
 const key=[...active].filter(i=>i!==end),index=new Map(key.map((k,i)=>[k,i]));
 const n=key.length,mk=()=>new Float64Array(n);
 const diag=mk(),v=mk(),r=mk(),p=mk(),y=mk(),w=mk();
 const edges=z.edges.filter(e=>active.has(e.u)).map(e=>{
   const i=index.get(e.u)??-1,j=index.get(e.v)??-1,g=1/e.r;
   if(i>=0)diag[i]+=g;if(j>=0)diag[j]+=g;
   return {i,j,g,e};
 });
 const dot=(u,y)=>{let s=0;for(let i=0;i<n;i++)s+=u[i]*y[i];return s};
 if(src!==end&&current){
   r[index.get(src)]=current;
   for(let i=0;i<n;i++)p[i]=r[i]/diag[i];
   let rho=dot(r,p);
   for(let k=0;k<Math.min(n*3+20,2400)&&rho>1e-30;k++){
      y.fill(0);
      for(const {i,j,g} of edges){
         const v=((p[i]||0)-(p[j]||0))*g;
         if(i>=0)y[i]+=v;if(j>=0)y[j]-=v;
      }
      const alpha=rho/dot(p,y);
      if(!Number.isFinite(alpha))return null;
      for(let i=0;i<n;i++){v[i]+=alpha*p[i];r[i]-=alpha*y[i];w[i]=r[i]/diag[i]}
      if(dot(r,r)<1e-20)break;
      const h=dot(w,r);for(let i=0;i<n;i++)p[i]=w[i]+h/rho*p[i];
      rho=h;
   }
   if(dot(r,r)>1e-10)return null;
 }
 const read=k=>{
   const node=z.terminals.get(k);if(!active.has(node))return null;
   return node===end?0:v[index.get(node)];
 };
 const currents=edges.map(({i,j,g,e})=>({edge:e,i:((v[i]||0)-(v[j]||0))*g}));
 return {drop:read(from),read,currents};
}
function loop(a,from,to,back,home){
 const x=route(a,from,to,true),y=route(a,back,home,true);
 if(!x||!y)return null;
 const polygon=[...x.points,...y.points];
 return {polygon,area:area(polygon),len:x.len+y.len,keys:[...x.keys,...y.keys],width:Math.min(x.width||0,y.width||0)};
}
function coverage(a,path){
 if(!path||!a.plane?.ref)return 0;
 const sample=a.plane.activeAt,ref=a.plane.ref;
 let total=0,ground=0;
 for(const e of path.steps){
    const n=Math.max(1,Math.ceil(e.len/.2));total+=e.len;
    if(e.layer!==0)continue;
    for(let j=0;j<n;j++)if(sample(at(e.p,e.q,(j+.5)/n))===ref)ground+=e.len/n;
 }
 return Math.min(1,ground/(total||1));
}
function clearance(a,net1,net2){
 let min=Infinity,x,y;
 for(const p of a.shapes)if(p.net===net1)for(const q of a.shapes)if(q.net===net2){
   const r=C.gap(p,q);
   if(r<min){min=r;x=p;y=q}
 }
 return x?{min,keys:[x.key,y.key],point:x.a}:null;
}
function between(p,path){
 return path?Math.max(0,Math.min(...path.steps.map(s=>C.pointLine(p,s.p,s.q)))):Infinity;
}
function trackGap(s,t){
 return Math.max(0,C.segment(s.a,s.b,t.a,t.b)-s.r-t.r);
}
Object.assign(B,{graph,route,resistance,voltage,loop,coverage,netClearance:clearance,between,trackGap});
})();
