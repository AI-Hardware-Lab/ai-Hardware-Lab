/* 根据教学板上的元件坐标与命名网络生成直角连接。生成后仍是标准可编辑工程。
   布线按 20 像素栅格搜索，避开元件体和引脚。只有同一网络的分支才生成连接点。 */
(()=>{
'use strict';
const {make,port,pins,validate,channel,wire}=CircuitDoc;
const loc=(x,y)=>x+4096*y,read=k=>{const x=((k+2048)%4096+4096)%4096-2048;return {x:x*20,y:(k-x)/4096*20}};
const diffs=[1,-1,4096,-4096];
function layout(name,rows,base,watch){
 const parts=[],wires=[],nets=new Map(),hard=new Set(),cost=new Map(),taken=new Map(),term=new Map();
 let lo=0,hi=0,top=0,bottom=0;
 const pad=(q,r,c)=>{const k=loc(q,r);cost.set(k,Math.max(cost.get(k)||0,c))};
 const add=(part,signals)=>{
   const {x,y,rot,type}=part,u=x/20,v=y/20;
   if(!Number.isInteger(u)||!Number.isInteger(v))throw Error(name+' 非网格坐标 '+part.id);
   parts.push(part);
   const pinsList=pins(part),d=Devices.get(part),large=d&&DeviceArt.typeChip(d);
   let w=large?3:type==='junction'||type==='ground'?0:2,h=large?2:type==='junction'||type==='ground'?0:1;
   if(type==='timer555'){w=4;h=3}
   if(['npn','pnp','igbt','nmos','pmos'].includes(type)){w=1;h=2}
   if(rot%180)[w,h]=[h,w];

   for(let dx=-w;dx<=w;dx++)for(let dy=-h;dy<=h;dy++)hard.add(loc(u+dx,v+dy));
   if(!large&&type!=='ground'){
     if(pinsList.length===3&&type!=='pot'){
       for(let q=1;q<=5;q++)for(let r=-1;r<=1;r++)pad(u+q,v+r,65);
     }else if(rot%180){
       const s=['sine','square','generator','dc','current'].includes(type)?-1:1;
       for(let q=1;q<=5;q++)for(let r=-1;r<=1;r++)pad(u+q*s,v+r,80);
     }else{
       for(let q=-2;q<=2;q++)for(const r of [-2,2,3])pad(u+q,v+r,58);
     }
   }
   const names=signals.split(' ');
   if(names.length!==pinsList.length)throw Error(name+' '+type+' '+part.id+' 端口数量不对');
   for(const i of pinsList){
     const p=port(part,i),x=p.x/20,y=p.y/20,k=loc(x,y);
     if(term.has(k))throw Error(name+' 端点重叠 '+term.get(k)+' '+part.id+':'+i);
     const net=names[i];if(!nets.has(net))nets.set(net,[]);
     const key=part.id+':'+i;term.set(k,key);hard.add(k);
     lo=Math.min(lo,x);hi=Math.max(hi,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
     const axis=p.axis==='v'?4096:1,sign=p.axis==='v'?Math.sign(y-v):Math.sign(x-u);
     nets.get(net).push({k,key,fwd:sign*axis,axis:p.axis?axis:0});
   }
 };
 for(const [type,id,signals,x,y,val,rot=0] of rows)add(Object.assign(make(type,id,x,y,rot),typeof val==='number'?{value:val}:val||{}),signals);
 if(!parts.some(p=>p.type==='ground')){
   const choices=nets.get('0')||[];
   const bottoms=choices.filter(p=>read(p.k).y===bottom*20);
   const x=bottoms.sort((a,b)=>Math.abs(read(a.k).x)-Math.abs(read(b.k).x))[0];
   add(make('ground','GND1',x?read(x.k).x:0,(bottom+2)*20),'0');
 }
 const ground=parts.find(p=>p.type==='ground');
 if(ground)for(let y=0;y<=2;y++)for(let x=-1;x<=1;x++)pad(ground.x/20+x,ground.y/20+y,200);
 const minx=lo-6,maxx=hi+6,miny=top-5,maxy=bottom+5;
 const q=[],push=node=>{
   let i=q.length;q.push(node);
   while(i>0){let j=(i-1)>>1;if(q[j][0]<=node[0])break;q[i]=q[j];i=j}q[i]=node;
 };
 const pop=()=>{
   const first=q[0],last=q.pop();
   if(q.length){let i=0;while(i*2+1<q.length){
     let j=2*i+1;if(j+1<q.length&&q[j+1][0]<q[j][0])j++;
     if(last[0]<=q[j][0])break;q[i]=q[j];i=j;
   }q[i]=last}
   return first;
 };
 // Use shortest paths from the remaining terminals to the existing tree.
 let jc=0;
 const sorted=[...nets].sort((a,b)=>(a[0]==='0'?1:b[0]==='0'?-1:a[1].length-b[1].length));
 for(const [net,ends] of sorted){
   if(ends.length<2)continue;
   const first=ends[0],tree=new Map([[first.k,new Set()]]),todo=ends.slice(1),dirs=new Map(ends.map(o=>[o.k,o]));
   while(todo.length){
     const dist=new Map();q.length=0;
     for(const a of todo)push([0,a.k,0,null,a]);
     let finish;
     while(q.length){
       const cur=pop(),[score,k,dir,prev,src]=cur;
       if(tree.has(k)){finish=cur;break}
       const key=k*4+(Math.abs(dir)===4096?2:dir?1:0);
       if((dist.get(key)??Infinity)<=score)continue;
       dist.set(key,score);
       const crossing=taken.get(k);
       for(const step of diffs){
         if(dir===-step||crossing&&step!==dir)continue;
         const d=k+step,axis=Math.abs(step);
         const {x,y}=read(d);
         if(x<minx*20||x>maxx*20||y<miny*20||y>maxy*20)continue;
         if(!tree.has(d)&&hard.has(d))continue;
         if(taken.has(d)&&(taken.get(d)===axis||taken.get(d)===-1||tree.has(d)))continue;
         if(!dir&&src.fwd&&step===-src.fwd)continue;
         const dest=dirs.get(d);
         if(dest?.fwd===step&&tree.has(d))continue;
         let penalty=10+(dir&&dir!==step?22:0);
         if(!dir&&src.fwd&&step!==src.fwd)penalty+=20;
         if(tree.has(d)&&dest?.fwd&&-step!==dest.fwd)penalty+=6;
         if(!tree.has(d))penalty+=(cost.get(d)||0)+(taken.has(d)?110:0);
         if(tree.has(d)&&term.has(d)&&tree.get(d).size)penalty+=2;
         if((dist.get(d*4+(axis===4096?2:1))??Infinity)<=score+penalty)continue;
         push([score+penalty,d,step,cur,src]);
       }
     }
     if(!finish)throw Error(name+' 无可用布线路径 '+net+' '+todo.map(x=>x.key));
     todo.splice(todo.indexOf(finish[4]),1);
     let cur=finish;
     while(cur[3]){
       const a=cur[1],b=cur[3][1];if(!tree.has(b))tree.set(b,new Set());
       tree.get(a).add(b);tree.get(b).add(a);cur=cur[3];
     }
   }
   const anchors=new Map();
   for(const [k,nei] of tree){
     if(term.has(k))anchors.set(k,term.get(k));
     else if(nei.size>2){
       const {x,y}=read(k);const id='J'+(++jc);parts.push(make('junction',id,x,y));anchors.set(k,id+':0');
     }
     const [a,b]=[...nei];
     taken.set(k,taken.has(k)||nei.size!==2||a+b!==2*k||anchors.has(k)?-1:Math.abs(a-k));
   }
   const used=new Set();
   for(const [key,ref] of anchors){
     for(const d of tree.get(key)){
       if(used.has(key+'>'+d))continue;
       let k=d,prev=key,via=[];
       while(!anchors.has(k)){
         const next=[...tree.get(k)].find(n=>n!==prev);
         if(next-k!==k-prev)via.push(read(k));
         prev=k;k=next;
       }
       used.add(k+'>'+prev);wires.push(wire(ref,anchors.get(k),via));
     }
   }
 }
 const channels=watch.map(s=>{const [id,mode]=s.split('.');return channel(id,mode||'v',true)});
 return validate({name,parts,wires,base,channels});
}
globalThis.CourseLayout=layout;
})();
