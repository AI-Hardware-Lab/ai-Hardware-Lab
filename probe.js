/* Live voltage taps on the actual editor. No loading, no changes to the saved project. */
(()=>{
'use strict';
const H=PulseHub,C=CircuitDoc,E=LabEngineering,I=LabInstruments;
const by=k=>document.getElementById(k),bar=by('meterRail');
let timer,api,svg,layer,picks=['','GND'],choosing=0,nodes=false,view='point',last,savedGeometry;
const f=v=>E.format(v,'V',4);
function off(){
 clearInterval(timer);
 if(svg)svg.removeEventListener('pointerdown',take,true);
 layer?.remove();bar.hidden=true;svg=layer=api=null;
}
function take(e){
 if(choosing<0)return;
 const el=e.target.closest('[data-pin],[data-wire]');
 if(!el)return;
 const key=el.dataset.pin||api.instant().doc.wires[Number(el.dataset.wire)]?.from;
 if(!key)return;
 e.preventDefault();e.stopImmediatePropagation();
 picks[choosing]=key;choosing=choosing===0?1:-1;savedGeometry=null;refresh();
}
function setup(){
 const doc=by('workbench').contentDocument;
 svg=doc.getElementById('circuit');
 layer=doc.createElementNS('http://www.w3.org/2000/svg','g');layer.id='testOverlay';
 layer.setAttribute('pointer-events','none');
 doc.getElementById('world').append(layer);
 svg.addEventListener('pointerdown',take,true);
}
function start(initial=[],showNodes=false){
 off();api=H.editor();if(!api)return;
 H.showDrawer(false);api.resetTool();
 const q=api.current();
 picks=[initial[0]||'',initial[1]||'GND'];
 choosing=picks[0]||showNodes?-1:0;nodes=showNodes;last=null;savedGeometry=null;
 bar.innerHTML='<button id="redPin"></button><button id="blackPin"></button><button id="swapPins" title="交换表笔" aria-label="交换表笔">⇄</button><button id="meterGround">黑笔接地</button><output id="tipReading"></output><span class="fill"></span><button id="freezeMeter"></button><button id="toggleNets">节点值</button><button id="toggleFlow">电流</button><button id="tipNote">记笔记</button><button id="exitMeter" title="关闭表笔" aria-label="关闭表笔">×</button>';
 bar.hidden=false;setup();
 by('redPin').onclick=()=>{choosing=choosing===0?-1:0;refresh()};
 by('blackPin').onclick=()=>{choosing=choosing===1?-1:1;refresh()};
 by('meterGround').onclick=()=>{picks[1]='GND';choosing=-1;savedGeometry=null;refresh()};
 by('swapPins').onclick=()=>{picks.reverse();choosing=-1;savedGeometry=null;refresh()};
 by('freezeMeter').onclick=()=>{api.setRun(!api.instant().running);refresh()};
 by('toggleNets').onclick=()=>{nodes=!nodes;savedGeometry=null;refresh()};
 by('toggleFlow').onclick=()=>{api.flows(!api.instant().flowOn);refresh()};
 by('tipNote').onclick=()=>{if(last)H.note(last)};
 by('exitMeter').onclick=off;
 timer=setInterval(refresh,120);refresh();
}
function buildMarks(d,scale){
 const lookup=new Map();
 for(const p of d.parts)for(const i of C.pins(p))lookup.set(p.id+':'+i,C.port(p,i));
 const ground=d.parts.find(p=>p.type==='ground');
 if(ground)lookup.set('GND',C.port(ground,0));
 const a=Math.min(2.3,Math.max(.55,1/scale));
 const blocked=[],canvas=svg.getBoundingClientRect(),world=layer.getScreenCTM();
 const project=el=>{
   const b=el.getBoundingClientRect();
   return [(b.left-world.e)/scale,(b.top-world.f)/scale,(b.right-world.e)/scale,(b.bottom-world.f)/scale];
 };
 for(const el of svg.querySelectorAll('#symbols .label,#pins .probe,#symbols .electronic,#pins .terminal'))blocked.push(project(el));
 const range=[(canvas.left-world.e)/scale,(canvas.top-world.f+6)/scale,(canvas.right-world.e)/scale,(canvas.bottom-world.f-6)/scale];
 const intersects=([x,y,x2,y2],[l,t,r,b])=>x<r&&x2>l&&y<b&&y2>t;
 const used=[],marks=[];
 function tag(ref,text,color,fixed){
   const p=lookup.get(ref);if(!p)return;
   const w=(fixed?28:76)*a,h=22*a;
   const variants=[];
   for(const y of [1,-1])for(const x of [-1,1]){
     for(const dy of [25,48,72])for(const dx of [w*.5+5*a,0,w+5*a]){
       const u=p.x+x*dx,v=p.y+y*dy*a;
       const rect=[u-w/2,v-h/2,u+w/2,v+h/2];
       let score=dy+Math.abs(dx)*.13;
       if(rect[0]<range[0]||rect[1]<range[1]||rect[2]>range[2]||rect[3]>range[3])score+=410;
       score+=blocked.filter(q=>intersects(q,rect)).length*180+used.filter(q=>intersects(q,rect)).length*500;
       variants.push({u,v,rect,score});
     }
   }
   const t=variants.sort((x,y)=>x.score-y.score)[0];
   used.push(t.rect);
   marks.push({ref,text,color,x:p.x,y:p.y,u:t.u,v:t.v,w,h,fixed});
 }
 picks.forEach((q,i)=>{if(q&&(i===0||q!=='GND'||picks[0]))tag(q,i?'COM':'V+',i?'#c4d4e2':'#ff897e',true)});
 if(nodes){
   const nets=E.nets(d);
   for(const n of nets){
     const choices=n.refs.filter(r=>lookup.has(r)&&E.at(d,r.split(':')[0])?.type!=='junction');
     const anchor=n.ground&&ground?'GND':choices.find(r=>!picks.includes(r))||choices[0];
     if(anchor)tag(anchor,'',n.ground?'#b1bbcd':'#6fe9bf',false);
   }
 }
 layer.innerHTML=marks.map(o=>'<g><path stroke="'+o.color+'" stroke-width="'+a*1.4+'" d="M'+o.x+' '+o.y+'L'+o.u+' '+o.v+'"/><circle cx="'+o.x+'" cy="'+o.y+'" r="'+a*(o.fixed?6:3)+'" fill="#16202d" stroke="'+o.color+'" stroke-width="'+a*2+'"/><g transform="translate('+o.u+' '+o.v+')"><rect x="'+(-o.w/2)+'" y="'+(-o.h/2)+'" width="'+o.w+'" height="'+o.h+'" fill="#13222d" stroke="'+o.color+'" stroke-width="'+a+'" rx="'+5*a+'"/><text text-anchor="middle" y="'+4*a+'" fill="'+o.color+'" font-size="'+a*(o.fixed?11:12)+'" font-family="Consolas,monospace" font-weight="bold">'+o.text+'</text></g></g>').join('');
 marks.forEach((m,j)=>m.el=layer.children[j].querySelector('text'));
 return marks;
}
let currentMarks=[];
function refresh(){
 if(!api||!svg?.isConnected){off();return}
 const {running,flowOn,error,doc:d,sample,scale}=api.instant();
 const r=sample?.readings||{};
 const names=picks.map(q=>q?E.pinName(d,q):'选择端点');
 const put=(k,v)=>{const b=by(k);if(b.textContent!==v)b.textContent=v};
 for(let j=0;j<2;j++){
   const id=j?'blackPin':'redPin';
   put(id,(j?'黑　':'红　')+names[j]);by(id).setAttribute('aria-pressed',String(choosing===j));
 }
 by('toggleNets').setAttribute('aria-pressed',String(nodes));
 by('toggleFlow').setAttribute('aria-pressed',String(flowOn));
 put('freezeMeter',running?'冻结':'继续');
 last=null;
 try{
   if(error)throw Error(error);
   if(!sample||!picks.every(Boolean))throw Error(nodes?'节点对地瞬时值':'点画布端点');
   const v=f(I.pin(r,picks[0])-I.pin(r,picks[1]));
   put('tipReading',v+(choosing>=0?' · 选'+(choosing?'黑':'红')+'笔':''));
   last='【表笔】'+names.join(' − ')+' = '+v+'　t = '+E.format(sample.time,'s');
 }catch(err){put('tipReading',choosing>=0?'点'+(choosing?'黑':'红')+'笔测点':err.message.slice(0,25))}
 by('tipNote').disabled=!last;
 const key=JSON.stringify([d.parts.map(p=>[p.type,p.id,p.x,p.y,p.rot]),d.wires.map(w=>[w.from,w.to]),d.channels,svg.querySelector('#world')?.getAttribute('transform'),svg.clientWidth,svg.clientHeight]);
 if(key!==savedGeometry&&scale>0&&layer.getScreenCTM()){
   currentMarks=buildMarks(d,scale);savedGeometry=key;
 }
 for(const m of currentMarks)if(!m.fixed){
   try{m.el.textContent=error?'—':f(I.pin(r,m.ref))}
   catch{m.el.textContent='悬空'}
 }
}
globalThis.PulseProbes={start,off,get current(){return api?picks.slice():null}};
})();
