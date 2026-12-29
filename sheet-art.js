/* Re-drawn, individually addressable parts and named wires. */
(()=>{
'use strict';
const ink='#153d42',copper='#146a62',grey='#536872';
const e=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const text=(x,y,t,color=ink,size=16,anchor='middle',weight=550)=>`<text fill="${color}" font-size="${size}" font-weight="${weight}" x="${x}" y="${y}" text-anchor="${anchor}">${e(t)}</text>`;
const path=(d,c,w=2.5,fill='none',more='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="${fill}" ${more}/>`;
const box=(x,y,w,h,fill,stroke='none',r=5,width=1.8)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const dot=(x,y,r,c,edge='none')=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${edge}" stroke-width="2" fill="${c}"/>`;
const pinlabel=k=>k.replaceAll('_',' ').replace('!','/');
function body(kind,c,closed){
 const part=(d,fill='none')=>path(d,c,2.7,fill);
 const arm=l=>part('M-50 0H-'+l+'M'+l+' 0H50');
 if(kind==='R'||kind==='NTC'||kind==='F')return arm(25)+box(-25,-9,50,18,'white',c,1,2.4)+(kind==='NTC'?part('M-20 20L12 -18H26'):kind==='F'?part('M-25 0H25'):'');
 if(['C','CP'].includes(kind))return arm(6)+part('M-6 -19V19M6 -19V19')+(kind==='CP'?part('M-16 -20H-27M-21 -25V-15'):'');
 if(kind==='L'||kind==='FB')return kind==='L'?arm(32)+part('M-32 0'+'a8 9 0 0 1 16 0'.repeat(4)):arm(22)+box(-22,-8,44,16,'white',c,1,2.4)+part('M-12 -8l11 16m2 -16l11 16');
 if(kind==='J'||kind==='SW'||kind==='B'){
    return arm(18)+dot(-18,0,4.4,'white',c)+dot(18,0,4.4,'white',c)+
      part(closed?'M-13 0H13':'M-14 -2L13 -17')+(kind==='B'?part('M-16 -21H16M0 -21V-32'):'');
 }
 if(kind==='Y')return arm(15)+box(-9,-19,18,38,'white',c,0,2.6)+part('M-15 -16V16M15 -16V16');
 if(kind==='D'||kind==='LED'||kind==='Z')return arm(15)+part('M-15 -16V16L15 0Z','white')+part('M15 -16V16')+
   (kind==='Z'?part('M7 -16H15M15 16H23'):kind==='LED'?part('M-10 -19l9 -9m-4 0h4v4M2 -19l9 -9m-4 0h4v4'):'');
 if(kind==='TVS')return arm(23)+part('M-23 -14V14L0 0ZM23 -14V14L0 0Z','white')+part('M-6 -16H0V16H6');
 if(kind==='BAT')return arm(5)+part('M-5 -23V23M5 -12V12M-16 -18H-28M-22 -24V-12');
 if(kind==='M')return arm(23)+dot(0,0,23,'white',c)+text(0,7,'M',c,21);
 if(kind==='TP')return dot(0,0,8,'#fff',c)+dot(0,0,3,c);
 throw Error('缺少图符 '+kind);
}
function valueText(p,state={}){
 const v=typeof state.tags?.[p.id]==='string'?state.tags[p.id]:p.value;
 if(!/^[\d.]+[µunpkM]?$/.test(v))return v;
 return v+(['R','NTC'].includes(p.kind)?'Ω':['C','CP'].includes(p.kind)?'F':'');
}
function glyph(p,state){
 const {x,y,w,h,id,value,kind}=p,active=state.selected===id,ok=state.repaired===id,err=state.failed===id,seen=state.seen?.includes(id);
 const c=err?'#a33e17':active?'#14569e':ok?'#197446':ink,bg=err?'#ffebe2':active?'#e3f0ff':ok?'#d9f4df':seen?'#ebfaf1':'#fff';
 const hot=err||active||ok;
 let out='';
 if(kind==='IC'){
   out=box(x,y,w,h,bg,c,8,hot?3:2)+box(x+1.5,y+1.5,w-3,58,hot?c:'#254a4d','none',6)+
   text(x+w/2,y+23,id,'white',17,'middle',700)+text(x+w/2,y+45,value,'#ddfff2',17);
   if(p.isolate)out+=path('M'+(x+w/2-4)+' '+(y+62)+'v'+(h-70)+'m8 0v-'+(h-70),c,1.7,'none','stroke-dasharray="6 5"');
   for(const pin of p.pins){
     const side=pin.side==='L'?1:-1;
     out+=path('M'+pin.x+' '+pin.y+'h'+side*20,c,2.7)+text(pin.x+side*31,pin.y+6,pinlabel(pin.name),c,15,side===1?'start':'end');
   }
 }else{
   const v=p.vertical,dir=p.reverse?-1:1,vertical=v?90:0;
   const closed=state.switches?.[id]??(kind==='J');
   const shift=kind==='B'||kind==='LED'?37:(['CP','BAT','M'].includes(kind)?28:23);
   const w0=Math.max(54,id.length*10,valueText(p,state).length*8.6),left=p.labelSide==='L';
   const ax=v?(left?-shift:shift):0,start=v?(left?'end':'start'):'middle',y1=v?-4:-shift;
   const y2=v?17:32;
   const tag=valueText(p,state);
   out=`<g transform="translate(${x} ${y})">`+
    (v?box(left?-w0-shift-3:-22,-43,w0+shift+25,86,hot?bg:'transparent'):box(-Math.max(48,w0/2),y1-20,Math.max(96,w0),60-y1,hot?bg:'transparent'))+
    `<g transform="rotate(${vertical}) scale(${dir} 1)">${kind==='M'&&v?body(kind,c,closed).replace('<text ','<text transform="rotate(-90)" '):body(kind,c,closed)}</g>`+
    text(ax,y1,id,c,17,start,720)+text(ax,y2,tag,hot?c:grey,15,start,520)+'</g>';
 }
 return `<g class="pdPart" data-pp="pdPart:${e(id)}" aria-label="${e(id+' '+value)}"><title>${e(id+'　'+value)}</title>${out}</g>`;
}
function label(node,net,color){
 const {tag,x,y}=node;
 if(!tag)return '';
 if(tag==='*')return dot(x,y,4.4,color);
 if(tag==='!G')return path(`M${x} ${y}v7m-13 0h26m-21 5h16m-11 5h6`,color,2.3);
 if(tag==='!T')return dot(x,y,5,'#fff',color);
 const dx=tag==='!R'?8:tag==='!L'?-8:0,dy=tag==='!U'?-10:tag==='!D'?21:5;
 return text(x+dx,y+dy,net,color,16,dx>0?'start':dx<0?'end':'middle',700);
}
function paint(sheet,state={}){
 const {width,height,strokes,parts}=sheet;
 const points=new Map(),wires=strokes.map(({net,path:list})=>{
   const isRed=state.red===net,isBlack=state.black===net,sel=net===state.net;
   const color=isRed?'#b93c24':isBlack?'#1f303f':sel?'#3477c9':copper;
   const d='M'+list.map(p=>p.x+' '+p.y).join('L');
   for(const pt of list)if(pt.tag)points.set(net+'@'+pt.x+','+pt.y,[pt,net,color]);
   return `<g class="pdNet" data-pp="pdNet:${e(net)}"><title>${e(net)}</title>${path(d,'transparent',16)}${path(d,color,sel||isRed||isBlack?4.5:2.6)}</g>`;
 }).join('');
 const order=parts.slice().sort((a,b)=>Number(a.id===state.selected)-Number(b.id===state.selected));
 const dots=[...points.values()].map(([p,n,c])=>`<g class="pdNet" data-pp="pdNet:${e(n)}">${label(p,n,c)}</g>`).join('');
 const flags=parts.flatMap(p=>p.pins.map(pin=>{
   const red=pin.net===state.red,black=pin.net===state.black,sel=pin.net===state.net;
   return `<g class="pdNet" data-pp="pdNet:${e(pin.net)}"><title>${e(pin.key+' · '+pin.net)}</title>${dot(pin.x,pin.y,9,'transparent')}${red||black||sel?dot(pin.x,pin.y,5.1,'white',red?'#b93c24':black?'#253040':'#3477c9'):''}</g>`;
 })).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" class="pdMain" role="img" aria-label="可点选元件或网络的原理图" viewBox="0 0 ${width} ${height}" stroke-linejoin="round" stroke-linecap="round" font-family="system-ui, sans-serif">
 ${wires}${order.map(p=>glyph(p,state)).join('')}${dots}${flags}</svg>`;
}
LabSheet.paint=paint;LabSheet.value=valueText;
})();
