/* Schematic geometry and connectivity for the product desk.
   All coordinates are SVG units. Pin names ending .a and .b are the first
   (left/top) and second electrodes. IC coordinates are the top left corner.
   Each wire specifies its electrical net; only explicit dots form branches.
   Nets on separate labelled stubs are identical. Only fixed course data is parsed.
   R1 R 10k 150 200 V
   U1 IC Model 300 120 216 VIN,EN,GND SW,BST,FB
   VIN U1.VIN 214,202* R1.a
   VIN 214,202 214,84!U
   Special suffixes: !G ground, !L !R !U !D net labels, * junction, !T testpoint. */
(()=>{
'use strict';
const clean=s=>s.trim().split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>l.split(/\s+/));
function circuit(width,height,components,wires){
 const parts=[],pins={},nets={},strokes=[];
 const fail=s=>{throw Error('产品原理图 · '+s)};
 for(const [id,kind,desc,x0,y0,dim='H',left='',right=''] of clean(components)){
   const x=+x0,y=+y0;
   if(!/^[\w-]+$/.test(id)||parts.some(t=>t.id===id))fail('重复或无效位号 '+id);
   const part={id,kind,value:desc.replaceAll('_',' '),x,y,pins:[],index:parts.length};
   parts.push(part);
   const set=(name,x,y,side)=>{
     const key=id+'.'+name;
     if(pins[key])fail('重复引脚 '+key);
     const pin={name,key,x,y,side,net:null};
     part.pins.push(pin);pins[key]=pin;
   };
   if(kind==='IC'){
     const lists=[left,right].map(s=>s==='-'?[]:s.split(','));
     part.w=+dim;part.h=70+50*Math.max(...lists.map(l=>l.length));
     lists.forEach((names,i)=>names.forEach((key,j)=>set(key,x+(i?part.w+20:-20),y+90+50*j,i?'R':'L')));
   }else if(kind==='TP'){set('a',x,y,'U')}
   else{
     part.vertical=dim.startsWith('V');part.reverse=dim.endsWith('-');
     for(const sign of [-1,1])set(sign===-1?'a':'b',x+(part.vertical?0:50*sign),y+(part.vertical?50*sign:0),part.vertical?(sign===1?'D':'U'):(sign===1?'R':'L'));
   }
 }
 const coord=q=>q.x+','+q.y;
 const used=new Map();
 for(const [net,...points] of clean(wires)){
   const nodes=nets[net]??={net,pins:[],labels:[]};
   const path=[];
   for(const word of points){
       const [,point,tag='']=word.match(/^([^!*]+)(\*|![LRUDGT])?$/)||[];
       if(!point)fail(word);
       const pin=pins[point];
       let q;
       if(pin){
         if(pin.net!==null&&pin.net!==net)fail('冲突 '+point+' '+pin.net+'/'+net);
         pin.net=net;if(!nodes.pins.includes(pin))nodes.pins.push(pin);
         q={x:pin.x,y:pin.y,tag};
       }else{
         const [x,y]=point.split(',').map(Number);q={x,y,tag};
       }
       if(!Number.isFinite(q.x)||!Number.isFinite(q.y)||q.x<0||q.x>width||q.y<0||q.y>height)fail('端点 '+word);
       if(tag.startsWith('!'))nodes.labels.push(q);
       const here=coord(q),prev=path.at(-1);
       if(used.has(here)&&used.get(here)!==net)fail('同一端点 '+here+' 同时接到 '+used.get(here)+' 与 '+net);
       used.set(here,net);
       if(prev&&prev.x!==q.x&&prev.y!==q.y)fail('转角缺失 '+net+' '+coord(prev)+' 至 '+coord(q));
       path.push(q);
   }
   strokes.push({net,path});
 }
 // A wire endpoint landing in the middle of another net looks like a
 // junction. Allow only full crossings of two wire interiors.
 const onSegment=(p,a,b)=>p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);
 for(const a of strokes)for(const b of strokes){
   if(a.net===b.net)continue;
   for(const p of a.path){
     for(let j=1;j<b.path.length;j++)if(onSegment(p,b.path[j-1],b.path[j]))fail('异网压线 '+a.net+' / '+b.net+' @ '+coord(p));
     for(const part of parts)if(part.kind==='IC'&&p.x>part.x&&p.x<part.x+part.w&&p.y>part.y&&p.y<part.y+part.h)fail('端点被器件遮住 '+coord(p)+' '+part.id);
   }
 }
 for(const p of Object.values(pins))if(!p.net)fail('悬空引脚 '+p.key);
 for(const p of parts)p.nets=[...new Set(p.pins.map(t=>t.net))];
 // Every island in a named net needs a labelled continuation.
 for(const net of Object.keys(nets)){
    const islands=[];
    for(const r of strokes.filter(t=>t.net===net)){
       const ids=new Set(r.path.map(coord));
       for(let j=islands.length-1;j>=0;j--){
          if([...islands[j]].some(x=>ids.has(x))){for(const x of islands[j])ids.add(x);islands.splice(j,1)}
       }
       islands.push(ids);
    }
    for(const group of islands)if(islands.length>1&&!nets[net].labels.some(p=>group.has(coord(p))))fail('分段导线缺同名标志 '+net+' '+[...group].join('/'));
 }
 return {width,height,parts,pins,nets,strokes};
}
globalThis.LabSheet={circuit};
})();
