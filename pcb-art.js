/* Native SVG, physical viewBox in mm. The GND artwork uses exactly the raster
   queried for reference-coverage checks. No remote artwork or fonts. */
(()=>{
'use strict';
const C=LabCopper,B=LabLayout,R=LabRouter;
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rd=x=>Number(x.toFixed(4)),xy=p=>p.map(rd).join(','),pts=ps=>ps.map(xy).join(' ');
const top='#ff914a',bottom='#69bdfb',gold='#ffe49b',bright='#caff63',ice='#70ffea',dark='#061f27';
const rect=([l,t,r,b],attr,rx=.16)=>`<rect x="${l}" y="${t}" width="${r-l}" height="${b-t}" rx="${rx}" ${attr}/>`;
const dot=(p,r,color,more='')=>`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${color}" ${more}/>`;
const trace=(line,w,color,more='')=>`<polyline points="${pts(line)}" fill="none" stroke="${color}" stroke-width="${rd(w)}" ${more}/>`;
const text=(p,value,size=1,color='#fff',more='')=>`<text x="${p[0]}" y="${p[1]}" font-size="${size}" fill="${color}" text-anchor="middle" dy=".34em" ${more}>${e(value)}</text>`;
const halo='stroke="#0a322f" stroke-width=".3" paint-order="stroke"';
const defs=`<defs>
 <pattern id="btDots" width="1" height="1" patternUnits="userSpaceOnUse"><circle r=".047" cx=".5" cy=".5" fill="#abdfd4" opacity=".38"/></pattern>
 <pattern id="btVoid" width=".9" height=".9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".9" height=".9" fill="#332f39"/><path d="M0 0V.9" stroke="#ee856b" stroke-width=".18" opacity=".86"/></pattern>
 <linearGradient id="btMask" x2=".45" y2="1"><stop stop-color="#14594b"/><stop offset="1" stop-color="#0c483f"/></linearGradient>
 <linearGradient id="btMetal" x2=".24" y2="1"><stop stop-color="#fff0b6"/><stop offset=".55" stop-color="#ffd174"/><stop offset="1" stop-color="#edac53"/></linearGradient>
 <linearGradient id="btEpoxy" x2=".35" y2="1"><stop stop-color="#293f45"/><stop offset="1" stop-color="#142329"/></linearGradient>
</defs>`;
function plane(a){
 const p=a.plane;
 if(!p)return '';
 if(p.svg)return p.svg;
 // Merge consecutive rows with the same spans to avoid a large SVG.
 const spans=[],open=new Map();
 for(let j=0;j<p.h;j++){
    for(let i=0;i<p.w;){
       const id=p.cells[j*p.w+i];
       if(id<=0){i++;continue}
       const start=i;
       while(i<p.w&&p.cells[j*p.w+i]===id)i++;
       const key=start+'-'+i+'-'+id,t=open.get(key);
       if(t&&t.b===j){t.b++;continue}
       const box={l:start,t:j,r:i,b:j+1,id};spans.push(box);open.set(key,box);
    }
 }
 const areas=['','',''];
 for(const {l,t,r,b,id} of spans){
    const row=id===p.ref?0:p.sites.has(id)?1:2;
    areas[row]+='M'+l*B.grid+' '+t*B.grid+'H'+r*B.grid+'V'+b*B.grid+'H'+l*B.grid+'Z';
 }
 p.svg=areas.map((d,j)=>d?' <path d="'+d+'" shape-rendering="crispEdges" fill="'+['#206486','#367b95','#876146'][j]+'"/>':'').join('');
 return p.svg;
}
function labelPosition(a,p,body,boxes,size){
 const [l,t,r,b]=body.bounds,k=p.id.length*size*.62+.45,h=size+.26,c=size*.72,x=body.x,y=body.y;
 const spots=[[x,t-c],[x,b+c],[r+k/2+.18,y],[l-k/2-.18,y],[r+k/2,t],[l-k/2,b],[x,t-c-h],[x,b+c+h]];
 const cost=point=>{
    const box=C.box(...point,k,h);let s=0;
    const [x0,y0,x1,y1]=box;
    if(x0<.08||y0<.08||x1>a.d.w-.08||y1>a.d.h-.08)s+=100;
    for(const q of a.bodies)if(!C.apart(q.bounds,box))s+=9;
    for(const q of boxes)if(!C.apart(q,box))s+=8;
    for(const q of a.shapes)if(!C.apart(q.bounds,box)){
       if(q.kind==='pad')s+=6;
       else if(q.kind==='via')s+=4;
       else if(q.layer===0&&C.lineBox(q.a,q.b,box)<q.r)s+=1;
    }
    return s;
 };
 const pos=spots.map((p,i)=>[p,cost(p)+i*.05]).sort((x,y)=>x[1]-y[1])[0][0];
 boxes.push(C.box(...pos,k,h));return pos;
}
function partBody(p,q,body,active,selected){
 const {x,y,r}=body;
 const chip=['ic','mos'].includes(p.kind),jack=p.kind==='connector',w=p.w,h=p.h;
 const stroke=selected?ice:active?bright:'#b5d7cf';
 const fill=chip?'url(#btEpoxy)':jack?'#173d38':({cap:'#91694b',led:'#337969',fuse:'#426b5c',ntc:'#2c4255',ind:'#374146',shunt:'#576a65'})[p.kind]||'#243339';
 let paint=rect([-w/2,-h/2,w/2,h/2],`fill="${fill}" stroke="${stroke}" stroke-width="${selected?.17:.082}"`,chip?.38:.22);
 if(chip){
    paint+=rect([-w/2+.82,-h/2+.86,w/2-.82,h/2-.86],'fill="none" stroke="#758587" stroke-width=".06"',.25);
    paint+=dot([-w/2+1.18,-h/2+1.12],.22,'#b7d5c8');
 }else if(!jack){
    if(p.kind==='ind'){
       for(const rx of [1.32,.99,.66,.33])paint+=dot([0,0],rx,'none','stroke="#e2a15e" stroke-width=".15"');
    }else if(p.kind==='shunt'){
       paint+=rect([-1.75,-h*.33,1.75,h*.33],'fill="#8f9993" stroke="#bec4bb" stroke-width=".08"');
    }else if(['tvs','diode','led'].includes(p.kind)){
       const cathode=p.pins.find(m=>m.id==='K')||p.pins[1];
       if(Math.abs(cathode.x)>Math.abs(cathode.y)){
          const cx=Math.sign(cathode.x)*.62;
          paint+=rect([cx-.16,-h*.42,cx+.16,h*.42],'fill="#e8eddf"',.035);
       }else paint+=rect([-w*.42,-1.6,w*.42,-1.24],'fill="#ecf1dd"',.035);
    }else if(p.kind==='res'||p.kind==='ntc')paint+=rect([-.82,-h*.34,.82,h*.34],'fill="#142427"');
 }
 return `<g data-part="${e(p.id)}" transform="translate(${x} ${y}) rotate(${r*90})" opacity="${q.layer===1&&!selected&&!jack?.28:1}"><title>${e(p.id+'　'+p.label)}</title>${paint}</g>`;
}
function padShape(sh,more=''){
 return sh.rect?rect(sh.bounds,more,.12):dot(sh.a,sh.r,'inherit',more);
}
function padFace(q,sh,active,selected,muted){
 const id=sh.ref,n=sh.net;
 const color=selected?ice:active?bright:'url(#btMetal)',pos=sh.a;
 let art=`<g data-pad="${e(id)}" opacity="${muted?.34:1}" fill="${color}"><title>${e(id+' · '+n)}</title>`;
 if(sh.rect)art+=rect(sh.bounds,`stroke="${active?bright:'#382918'}" stroke-width=".094"`,.12);
 else art+=dot(pos,sh.r,color,'stroke="#271e14" stroke-width=".1"')+dot(pos,sh.drill/2,dark,'stroke="#886136" stroke-width=".11"');
 if(q.labels&&sh.rect){
    const w=sh.bounds[2]-sh.bounds[0];
    art+=text(pos,sh.pin,Math.min(.88,(w-.08)/(.66*sh.pin.length)),'#2a271b','font-weight="800"');
 }
 return art+'</g>';
}
function glow(a,keys,color){
 const set=new Set(keys),output=[];
 for(const k of set){
    if(k.startsWith('w.')){
       const line=a.s.lines[+k.slice(2)];
       if(line)output.push(trace(line.pts,line.width+.43,color,'opacity=".9"'));
    }
    if(k.startsWith('p.')||k.startsWith('v.')){
       const sh=a.byKey.get(k)?.[0];
       if(sh)output.push(padShape(sh,`fill-opacity="0" stroke="${color}" stroke-width=".44"`));
    }
    if(k.startsWith('c.')){
       const body=a.bodies.find(t=>t.id===k.slice(2));
       if(body)output.push(rect(body.bounds,`fill="none" stroke="${color}" stroke-width=".42"`));
    }
 }
 return output.join('');
}

function draw(q){
 const {d,s,a}=q,{w,h}=d,colors=[top,bottom],box=[0,0,w,h],high=q.overlay;
 const connected=t=>q.net&&t.net===q.net;
 const labels=[],boxes=[],bod=[],pads=[],axes=[],routes=[[],[]],via=[],rats=[],rings=[];
 const size=w>60?1.23:1.02;
 for(let i=5;i<w;i+=5){
    axes.push(trace([[i,0],[i,-.28]],.066,'#739797'));
    if(i%10===0)axes.push(text([i,-.9],i,size*.82,'#b0d5d1'));
 }
 for(let i=5;i<h;i+=5){
    axes.push(trace([[0,i],[-.28,i]],.066,'#739797'));
    if(i%10===0)axes.push(text([-1.12,i],i,size*.78,'#b0d5d1'));
 }
 axes.push(text([-.8,-.85],'mm',.8,'#b5d6d1'));
 for(const body of a.bodies){
    const p=d.by[body.id],selected=q.pick==='c.'+p.id,active=p.nets.includes(q.net);
    bod.push(partBody(p,q,body,active,selected));
    if(!q.labels)continue;
    const large=['ic','mos'].includes(p.kind)&&p.id.length<=5;
    const pos=large?[body.x,body.y]:labelPosition(a,p,body,boxes,size);
    const muted=q.layer&&!selected&&p.kind!=='connector';
    labels.push(text(pos,p.id,Math.min(size*(large?1.15:1),8/p.id.length),selected?ice:active?bright:'#f2faf3',halo+' opacity="'+(muted?.58:1)+'"'));
 }
 for(const sh of Object.values(a.pads)){
    const active=connected(sh),selected=q.pick===sh.key,muted=q.layer===1&&sh.layer===0&&!selected;
    pads.push(padFace(q,sh,active,selected,muted));
    if(active&&q.draft&&sh.key!==q.pick)rings.push(dot(sh.a,(sh.rect?.54*Math.max(sh.bounds[2]-sh.bounds[0],sh.bounds[3]-sh.bounds[1]):sh.r)+.31,'none','stroke="#dbff81" stroke-width=".12" stroke-dasharray=".31 .21"'));
 }
 for(const [j,l] of s.lines.entries()){
    const active=connected(l),chosen=q.pick==='w.'+j;
    const color=chosen?ice:active?bright:colors[l.layer];
    routes[l.layer].push(`<g data-track="${j}" opacity="${q.layer===l.layer||chosen?1:active?.8:.46}"><title>${e(l.net+'　'+l.width+' mm')}</title>${trace(l.pts,l.width+.115,'#042927')}${trace(l.pts,l.width,color)}${l.width>=.8?trace(l.pts,.054,'#fff2bd','opacity=".68"'):''}</g>`);
 }
 for(const [j,v] of s.vias.entries()){
    const color=q.pick==='v.'+j?ice:connected(v)?bright:'#a7d9fa';
    via.push(`<g data-via="${j}"><title>${e(v.net)} 过孔</title>${dot(v.p,B.diameter/2,color,'stroke="#142429" stroke-width=".13"')}${dot(v.p,B.hole/2,dark)}</g>`);
 }
 if(q.rats)for(const [j,t] of a.rats.entries()){
    const active=connected(t);
    rats.push(trace([t.a.a,t.b.a],active?.17:.112,active?bright:'#cdf7f2',`stroke-dasharray=".42 .31" opacity="${active?1:q.net?.38:.76}" data-air="${j}"`));
 }
 const slot=s.slot&&s.plane&&q.pour;
 const area=high?.polygon;
 const arrow=high?.point,color=high?.ok?bright:'#ff7682';
 const metal=routes.map(arr=>arr.join(''));
 const bands=`<g opacity="${q.layer?1:.15}">${s.plane&&q.pour?plane(a):''}</g>`;
 const outline=rect(box,'fill="none" stroke="#7ad6b4" stroke-width=".11"',.55);
 const grid=rect(box,'fill="url(#btDots)"',.55);
 const lite=high?glow(a,high.keys||[],color):'';
 return `<svg id="btSvg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${e(d.title+'，'+w+' 乘 '+h+' 毫米，双层板，'+a.rats.length+' 处未连。')}" viewBox="-2 -1.7 ${w+3} ${h+2.7}" preserveAspectRatio="xMidYMid meet" font-family="Consolas,ui-monospace,monospace" font-weight="650" stroke-linecap="round" stroke-linejoin="round">
 ${defs}${rect(box,'fill="url(#btMask)"',.55)}${bands}${slot?rect(d.slot,'fill="url(#btVoid)" stroke="#ffb286" stroke-width=".09"',0):''}${grid}${axes.join('')}${outline}
 ${area?' <polygon fill="#f2db67" fill-opacity=".33" stroke="#ffed75" stroke-dasharray=".39 .23" stroke-width=".15" points="'+pts(area)+'"/>':''}
 ${lite}${q.pick?glow(a,[q.pick],ice):''}${metal[1-q.layer]}${bod.join('')}${metal[q.layer]}${rats.join('')}${pads.join('')}${via.join('')}${labels.join('')}${rings.join('')}
 ${arrow?dot(arrow,1.4,'none',`stroke="${color}" stroke-width=".19" stroke-dasharray=".48 .33"`):''}
 <g id="btCursor" pointer-events="none">${cursor(q)}</g></svg>`;
}
function cursor(q){
 const {hover,draft,place,measure}=q,h=hover?.p,out=[];
 const reticle=(x,y,color)=>trace([[x-1,y],[x+1,y]],.085,color)+trace([[x,y-1],[x,y+1]],.085,color);
 if(measure.length&&q.mode==='meter'){
    const pair=measure.length===2?measure:h?[...measure,h]:measure;
    out.push(trace(pair,.12,'#fefa94'),...pair.map(p=>dot(p,.22,'#ffef8a')));
    if(pair.length>1){
       const p=C.at(pair[0],pair[1],.5);p[1]-=.85;
       p[0]=C.clamp(p[0],3.5,q.d.w-3.5);p[1]=C.clamp(p[1],1,q.d.h-1);
       out.push(text(p,rd(C.dist(...pair)).toFixed(2),1.15,'#fffbca',halo));
    }
 }
 if(draft){
    const ps=q.trace(h),w=q.widthNow,not=R.preview(q.a,draft.net,q.layer,w,ps);
    if(hover)hover.problems=not;
    out.push(trace(ps,w+.15,dark),trace(ps,w,not.length?'#ff7677':'#e5ff7a','opacity=".93"'));
    for(const p of draft.pts)out.push(dot(p,.14,'#fdfffa'));
 }
 if(h&&place){
    const p=q.d.by[place],v=B.legal(q.d,p,{x:h[0],y:h[1],r:q.s.parts[place].r}),turn=v.r%2;
    out.push(rect(C.box(v.x,v.y,turn?p.h:p.w,turn?p.w:p.h),'fill="#74ffee" fill-opacity=".2" stroke="#8affd6" stroke-width=".15" stroke-dasharray=".34 .22"'));
    for(const m of p.pins){
       const pos=C.target(v,[m.x,m.y]);
       out.push(trace([q.a.pads[m.key].a,pos],.083,ice,'stroke-dasharray=".32 .28"'));
       out.push(rect(C.box(...pos,turn?m.h:m.w,turn?m.w:m.h),'fill="#9affef" fill-opacity=".62" stroke="#bafffa" stroke-width=".1"'));
    }
 }else if(h){
    if(hover.hit||q.viaNext)out.push(dot(h,q.viaNext?.46:1.21,'none','stroke="#e8ff92" stroke-width=".13"'));
    out.push(reticle(h[0],h[1],q.viaNext?gold:'#ffffff'));
 }
 return out.join('');
}
globalThis.LabPCBArt={draw,cursor,plane,top,bottom,pts};
})();
