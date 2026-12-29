/* Time-resolved current paths and controlled before/after experiments. */
(()=>{
'use strict';
const X=PulsePlus,{C,E,I,K,M,$,e,btn,html,opts,select,title,msg,board,fmt,part,byPart,draw,rig}=X;
const scope=(value,u,p=4)=>Math.abs(value)<1e-12?'0 '+u:fmt(value,u,p);
const coord=(v,lo,hi,h=114)=>h-(v-lo)/(hi-lo||1)*h;
const colorA='#145aba',colorB='#008972';
const maxAbs=a=>Math.max(1e-18,Math.abs(Math.min(...a)),Math.abs(Math.max(...a)));
const pct=(x,top)=>Math.max(0,Math.min(1,Math.abs(x/top)));
function chart(lines,dt,u,cursor='',desc='两次读数对照'){
 const n=lines[0].length;
 let low=Math.min(...lines.map(x=>Math.min(...x))),high=Math.max(...lines.map(x=>Math.max(...x)));
 const pad=(high-low)<Math.max(1e-11,Math.abs(high)*.01)?Math.max(Math.abs(high)*.1,1e-6):(high-low)*.09;
 low-=pad;high+=pad;
 const left=105,width=602,top=17,X=j=>left+j/(n-1)*width,Y=v=>top+coord(v,low,high);
 const paths=lines.map((x,k)=>`<polyline fill="none" stroke="${k?colorB:colorA}" stroke-width="2.4" ${lines.length>1&&!k?'stroke-dasharray="6 4"':''} stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${Array.from(x,(v,j)=>X(j).toFixed(1)+','+Y(v).toFixed(2)).join(' ')}"/>`).join('');
 const hor=[high,(low+high)/2,low].map(v=>`<path stroke="#d6e6e5" stroke-dasharray="4 4" d="M105 ${Y(v)}h602"/><text fill="#496a70" x="97" y="${Y(v)+5}" text-anchor="end">${e(scope(v,u,3))}</text>`).join('');
 return `<div class="ppWave"><svg role="img" aria-label="${e(desc)}" viewBox="0 0 726 166" ${cursor?'data-wave="1"':''}>
 <g font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="14">${hor}
 ${[0,.25,.5,.75,1].map((f,i)=>`<path d="M${left+f*width} 17V131" stroke="#dcece9"/>
 <text x="${left+f*width}" y="154" text-anchor="${i===0?'start':i===4?'end':'middle'}" fill="#496a70">${e(scope((1+(n-1)*f)*dt,'s',3))}</text>`).join('')}
 ${low<0&&high>0?`<path d="M105 ${Y(0)}h602" stroke="#829e9d"/>`:''}
 ${paths}${cursor?`<g id="${cursor}" data-low="${low}" data-high="${high}" stroke="#b96507" stroke-width="2"><path d="M0 10V137"/><circle r="5" fill="white"/></g>`:''}</g></svg></div>`;
}
const motionFocus={4:'C1',5:'C1',6:'C1',9:'C1',10:'U1',11:'C1',12:'Q1',13:'M1',14:'M1',15:'Q1',16:'L1',19:'L1',26:'CI',29:'CP',35:'C1',36:'CS',37:'C1',39:'U1',41:'M1',44:'M1',45:'TVS1',46:'M1',48:'U1',50:'CM',53:'LS',56:'U1',57:'U1',60:'U1',73:'U1',75:'U1',76:'U1',84:'U1',94:'U1',98:'U1',99:'U1',100:'U1',102:'U1',107:'U1',111:'C1',113:'TVS1',114:'CM',116:'C1',117:'D1'};
let q,raf=0;
function start(n,params){
 if(q&&q.n===n&&params?.resume)return;
 const k=K.get(n),d=params?.doc||k.doc;
 const focus=[params?.select,motionFocus[n],k.probe.split('.')[0],E.channels(d)[0].id].find(id=>E.at(d,id));
 const run=M.capture(d);
 q={n,k,run,d,focus,at:0,volume:1,go:!matchMedia('(prefers-reduced-motion: reduce)').matches,phase:0,pick:'',mark:0,alt:!!params?.doc,extra:params?.note||''};
}
const pinLabel=(p,i)=>E.describePin(p,i);
const isFet=p=>C.mos(p)||p.type==='igbt';
const isBjt=p=>['npn','pnp','darlington'].includes(p.type);
const actionNames={linear:'线性区',saturation:'饱和区',off:'沟道截止',body:'体二极管导通'};
const cap=p=>p.type==='capacitor',coil=p=>p.type==='inductor';
function mechanism(p){
 if(cap(p))return '看两极板的带电标记。外电路电流让电荷量改变，理想电容的介质中没有传导电流。Q = C × V。';
 if(coil(p))return '电感两端的电压决定电流斜率。V = L × ΔI / Δt。电流暂时延续时，能量也可能送回电路。';
 if(C.mos(p))return (p.type==='pmos'?'观察相对源极为负的栅压。':'观察相对源极为正的栅压。')+'跨过阈值只是开始形成沟道，要再看电流和导通压降。体二极管也可能导电。';
 if(isBjt(p))return '比较 B 对 E 的电压和基极电流，再检查集电极电流及 C、E 间的压降。饱和时还要看负载。';
 if(p.type==='igbt')return '用 G、E 之间的电压判断驱动，再看 C、E 间的压降和电流。外接的栅极电容用来近似充放电。';
 if(p.type==='resistor')return '两端的电位差决定电流。沿正电流方向电位下降，功率等于电压与电流之积。';
 if(p.type==='led')return '正向电流越大，图中的亮度越高。亮度为示意，实际还受器件效率和温度影响。';
 if(C.pins(p).length>2)return '逐个比较控制、供电和输出端相对地的电位。电压与电流正方向见读数栏。';
 return '先确认两端电位和电流方向，再观察器件吸收或送出功率的时段。';
}
function names(p,r){
 const out=[['v',pinLabel(p,0)+' − '+pinLabel(p,1)+' · 电压'],['i','流入'+pinLabel(p,0)+' · 电流']];
 for(const [key,label] of [['vgs','VGS 栅源电压'],['control','控制电压'],['vin','输入电压'],['input','供电电流'],['drive','驱动电流'],['iBody','体二极管电流'],['iChannel','沟道电流'],['emf','反电动势']])if(Number.isFinite(r[key]))out.push([key,label]);
 if(C.pins(p).length<=2)out.push(['p','器件功率']);
 return out;
}
const scaleUnit=k=>k==='p'?'W':['i','drive','input','iBody','iChannel'].includes(k)?'A':'V';
const nums=(tag,read)=>`<div><small>${e(tag)}</small><b class="ppMetric" id="${read}"></b></div>`;
function diagram(p,r){
 const svg=grp=>`<svg class="mDetail" viewBox="0 0 324 100" aria-hidden="true"><g stroke-linejoin="round" stroke-linecap="round" fill="none" stroke="#306269" stroke-width="2.4">${grp}</g></svg>`;
 if(cap(p)){
   const cells=(x,k)=>Array.from({length:6},(_,i)=>`<text text-anchor="middle" stroke="none" fill="${k?'#105aab':'#a85310'}" font-size="17" font-weight="700" x="${x}" y="${18+15*i}" data-cell="${i}" data-sign="${k}"></text>`).join('');
   return svg(`<rect x="149" y="6" width="26" height="87" stroke="none" fill="#e1eceb"/><path d="M28 50H149M149 7V93 M175 7V93M175 50H296" stroke-width="3"/>${cells(132,0)}${cells(192,1)}`);
 }
 if(coil(p)){
    return svg(`<g id="mFlux" stroke="#289d86">${[1,2,3,4].map(i=>`<ellipse cx="162" cy="50" rx="${58+i*11}" ry="${12+i*8}"/>`).join('')}</g><path stroke-width="4" d="M21 55H98a16 16 0 0 1 32 0a16 16 0 0 1 32 0a16 16 0 0 1 32 0a16 16 0 0 1 32 0H303"/>`);
 }
 if(isFet(p)||isBjt(p)){
   const ctrl=isBjt(p)?'B':'G',top=C.mos(p)?'D':'C',bottom=C.mos(p)?'S':'E';
   return svg(`<path d="M28 50H129M129 22V78M161 9V26M161 74V91M162 9H284M162 91H284"/>
   <path d="M161 26V74" stroke="#c1d4d2" stroke-width="10"/><path id="mChannel" d="M161 26V74" stroke="#008e75" stroke-width="10"/>
   <path d="M50 50H119" id="mGate" stroke="#995511" stroke-width="5"/><path d="M197 50H281" stroke="#c3d4d5" stroke-dasharray="2 4"/>
   <g font-size="14" stroke="none" fill="#123f4b" font-weight="700"><text x="9" y="55">${ctrl}</text><text x="292" y="15">${top}</text><text x="292" y="96">${bottom}</text><text x="217" y="43">电流</text><text x="59" y="40">驱动</text></g>`);
 }
 if(p.type==='led')return svg('<circle id="mGlow" cx="162" cy="50" r="42" fill="#ffb638" stroke="none"/><circle cx="162" cy="50" r="30"/><path d="M50 50H274M144 35V65L179 50Z M179 35V65" stroke-width="3"/>');
 return '';
}
function view(){
 const {run,d,n,k,focus}=q,p=E.at(d,focus),r=run.frames[q.at][focus];
 const fields=names(p,r),def=k.probe.split('.');
 if(!q.pick||!fields.some(([v])=>v===q.pick))q.pick=C.mos(p)?'vgs':isFet(p)||isBjt(p)?'control':coil(p)?'i':def[0]===focus&&fields.some(([v])=>v===def[1])?def[1]:'v';
 if(!fields.some(([v])=>v===q.pick))q.pick='v';
 const expr=p.id+'.'+q.pick,values=q.values=run.trace(expr),u=q.unit=scaleUnit(q.pick);
 const {concept}=LabCards.list[n-1],storage=coil(p)||cap(p),ctrl=isFet(p)||isBjt(p);
 const staticTrace=Math.max(...values)-Math.min(...values)<Math.max(1e-10,maxAbs(values)*.00001);
 const count=run.frames.length,slider=`<input data-field="time" type="range" min="0" max="${count-1}" step="1" value="${q.at}" id="mSlider" aria-label="拖动观察时间">`;
 const pins=C.pins(p),meta=storage?[cap(p)?'首端电荷 Q':'储能 E','mWork']:ctrl?[C.mos(p)?'栅源电压 VGS':'控制电压','mCtrl']:pins.length<3?['吸收功率','mPower']:null;
 const desc=LabConcepts.info(n);
 return title('第 '+n+' 课　/　'+(q.alt?'自定义电路':'参考电路'),desc.focus,X.mode()===2?'先看波形和电流方向，独立判断元件作用。':q.extra||concept)+
 `<div class="ppCols">
 <div class="ppStack">
  <div class="ppCard ppStack">
    <div class="ppSplit"><label class="mLegend"><input id="mShow" type="checkbox" checked data-field="arrows"> <b>›</b> 常规电流</label><span class="ppFine">点击图中元件或导线查看读数</span></div>
    <div class="ppCanvas mBoard">${board(d,k.watch)}</div>
    <div class="mControls">${btn('mp','播放','primary','id="mPlay"')}${btn('mr','回起点')}${btn('ms','单步','', 'aria-label="前进一个采样点"')}
    <select data-field="speed" aria-label="回放速度">${opts([[.25,'0.25×'],[.5,'0.5×'],[1,'1×'],[2,'2×']],q.volume)}</select>
    <b id="mTime"></b>${slider}</div>
    <p id="mWire" class="ppFine"></p>
  </div>
  <div class="ppCard ppStack">
   <div class="ppSplit">${select('pick',focus+' · 观察波形',fields,q.pick)}<strong id="mValue" class="ppMetric"></strong></div>
   ${chart([values],run.dt,u,'mCursor',part(p)+' 波形')}
   <div class="ppRow">${btn('mlow','最低点')+btn('mhigh','最高点')+btn('medge','最大变化')}<small>${staticTrace?'当前波形近似恒定，流动标记仅表示方向。':'点波形可停在该时刻。'}</small></div>
  </div>
 </div>
 <div class="ppStack">
  <div class="ppCard ppStack">
   <div class="ppSplit">${select('part','当前元件',byPart(d),focus)}${btn('mAsk','问这个元件')}</div>
   <div class="ppSplit"><b id="mState"></b><span id="mIdx" class="ppPill"></span></div>
   ${diagram(p,r)}
   <div class="ppTwo">${nums(fields[0][1],'mVolt')}${nums(fields[1][1],'mAmp')}${meta?nums(...meta):''}${r.drive!=null?nums('驱动电流','mDrive'):r.input!=null?nums('供电电流','mDrive'):storage?nums(cap(p)?'储能 E':'电流斜率','mExtra'):''}</div>
   <div class="mPins">${pins.map(i=>`<div><span>${e(pinLabel(p,i))}</span><div><i id="mBar${i}"></i></div><b id="mPin${i}"></b></div>`).join('')}</div>
   <small>各引脚相对 GND，条长共用当前元件全时窗的电位幅值标尺。箭头速度不代表电子速度。</small>
   ${X.mode()===2?'':msg(mechanism(p))}
   <div class="ppRow">${btn('mSwap',q.alt?'回到拆换对照':'拆换 '+focus,'primary')+btn('mRig','进入工作台 ↗')}</div>
  </div>
  <div class="ppCard ppStack"><h4>看图自测</h4>${motionTest()}
  <details><summary>读图约定与仿真假设</summary><p class="ppFine">电压按读数栏标出的第一端减第二端，正电流流入列出的首端。从零初态计算 8 格，1 倍速约 12 秒播完一窗，随后回到起点。流向按端口电流与连接关系计算。小于显示阈值的电流、无法唯一分配电流的理想导线及未闭合的支路可能不显示箭头。元件细节为读数示意，黑盒芯片和开关采用教学模型。</p></details></div>
 </div></div>`;
}
function motionTest(){
 const {focus,run,d}=q,p=E.at(d,focus),a=run.trace(focus+'.i'),idx=a.reduce((best,v,j)=>Math.abs(v)>Math.abs(a[best])?j:best,0);
 const zero=Math.abs(a[idx])<1e-8;
 const ask=`观察 ${e(focus)} 在 ${e(scope((1+idx)*run.dt,'s',6))} 附近的首端（${e(pinLabel(p,0))}）。电流方向如何？以 10 nA 为零值界限。`;
 const key='motion',seed=X.token(q.n+JSON.stringify(p)+q.extra),ok=zero?2:a[idx]>0?0:1;
 q.test={key,seed,idx,ok};
 return `<p>${ask}</p><div class="ppRow">${['流入','流出','近似为零'].map((s,i)=>btn('mAns:'+i,s)).join('')}${btn('mFind','定位时刻','plain')}</div><div id="mResult"></div>`;
}
function wireArrows(run){
 const layer=$('plusBody').querySelector('.mBoard svg');
 const marked=[],wires=layer.querySelectorAll('[data-wire]');
 for(const w of wires){
   const i=+w.dataset.wire,l=w.getTotalLength(),arrow=document.createElementNS('http://www.w3.org/2000/svg','path');
   if(l<1)continue;
   const hit=w.cloneNode(false);hit.setAttribute('stroke','transparent');hit.setAttribute('stroke-width','16');
   hit.style.cursor='pointer';w.after(hit);hit.dataset.measure=i;
   arrow.setAttribute('fill','none');arrow.setAttribute('stroke','#009776');arrow.setAttribute('stroke-width','4');
   arrow.style.pointerEvents='none';arrow.setAttribute('stroke-linecap','round');arrow.setAttribute('stroke-linejoin','round');
   hit.after(arrow);
   const points=Array.from(w.points,c=>[c.x,c.y]),segs=[];let t=0;
   for(let j=1;j<points.length;j++){
     const [x,y]=points[j-1],dx=points[j][0]-x,dy=points[j][1]-y,r=Math.hypot(dx,dy);
     if(r>0)segs.push([x,y,dx/r,dy/r,t,t+r]);
     t+=r;
   }
   marked.push({w,i,arrow,l:t,segs});
 }
 return marked;
}
const num=x=>+x.toFixed(1);
function flow(delta){
 const {run,arrows,at}=q;
 const limit=Math.max(1e-11,run.peak*1e-7),selected=q.wire??-1;
 for(const a of arrows){
   const {w,arrow,l,i,segs}=a,v=run.flow[at][i],amp=Math.abs(v),active=amp>limit&&!run.ambiguous.has(i),on=selected===i;
   w.setAttribute('stroke',on?'#b6650e':active?'#498c83':'#889eaa');
   arrow.setAttribute('stroke',on?'#ca7213':'#008669');
   if(!active||!q.arrowsOn){arrow.setAttribute('d','');continue}
   a.f=((a.f||0)+delta*Math.sign(v)*(.0004+.0018*Math.pow(amp/run.peak,.28))%1+1)%1;
   const n=Math.max(1,Math.round(l/48));let path='';
   for(let j=0;j<n;j++){
     const pos=(j+a.f)*l/n;
     if(pos<4||pos>l-4)continue;
     const seg=segs.find(s=>pos<=s[5])||segs.at(-1);
     if(!seg)continue;
     const [x,y,ux,uy,start]=seg,R=pos-start,cx=x+R*ux,cy=y+R*uy;
     const m=Math.min(5,l*.19),f=Math.sign(v)*m;
     path+='M'+num(cx-ux*f-uy*m*.78)+' '+num(cy-uy*f+ux*m*.78)+' L'+num(cx+f*ux*.55)+' '+num(cy+f*uy*.55)+' L'+num(cx-ux*f+uy*m*.78)+' '+num(cy-uy*f-ux*m*.78)+' ';
   }
   arrow.setAttribute('d',path);
 }
 for(const a of q.terminals){
   const v=run.frames[at][a.id]?.i||0,active=Math.abs(v)>limit&&q.arrowsOn;
   a.el.toggleAttribute('data-off',!active);
   if(active){
     a.phase=((a.phase||0)+Math.sign(v)*delta/420+1)%1;
     const pos=-49+7*a.phase;
     a.el.setAttribute('transform','rotate('+a.angle+') translate('+pos+' 0) scale('+(v<0?-1:1)+' 1)');
   }
 }
 const wire=q.d.wires[selected];
 if(wire){
    const v=run.flow[at][selected],pair=v<0?[wire.to,wire.from]:[wire.from,wire.to];
    $('mWire').textContent=run.ambiguous.has(selected)?'理想并行线段的电流无法唯一确定。':pair.map(s=>E.pinName(q.d,s)).join(Math.abs(v)<limit?' — ':' → ')+'　'+scope(Math.abs(v),'A',5);
 }else $('mWire').textContent=run.floating.length?'注意，栅极悬空 '+run.floating.join('、'):'沿箭头追踪电流方向。点击一段导线可看该段电流。';
}
function update(delta=0){
 const {d,focus,run,at,values,unit}=q,p=E.at(d,focus),r=run.frames[at][focus],v=values[at],z=r.v*r.i;
 $('mTime').textContent=scope(run.dt*(at+1),'s',5);$('mIdx').textContent=(at+1)+' / '+run.count;
 $('mValue').textContent=scope(v,unit,5);
 $('mVolt').textContent=scope(r.v,'V');$('mAmp').textContent=scope(r.i,'A');
 $('mSlider').value=at;$('mPlay').textContent=q.go?'暂停':'播放';
 const cursor=$('mCursor'),x=105+602*at/(run.count-1);
 cursor.setAttribute('transform','translate('+x+',0)');
 cursor.querySelector('circle').setAttribute('cy',17+coord(v,+cursor.dataset.low,+cursor.dataset.high));
 let state=r.region||actionNames[r.mode]||(Math.abs(r.i)<1e-9?'近似无电流':z>1e-12?'吸收功率':z<-1e-12?'输出功率':'近似零功率');
 if($('mWork')){
   const c=cap(p);
   state=Math.abs(z)<=1e-12?'能量几乎不变':c?(z>0?'充电 · 储能增加':'放电 · 释放能量'):(z>0?'磁场储能增加':'磁场储能减少');
   const store=.5*p.value*(c?r.v:r.i)**2,energy=+Number(store*1e6).toPrecision(4)+' μJ';
   $('mWork').textContent=c?+Number(r.v*p.value*1e6).toPrecision(4)+' μC':energy;
   $('mExtra').textContent=c?energy:+Number(r.v/p.value).toPrecision(4)+' A/s';
   if(c)for(const cell of q.cells){
     const strength=6*pct(r.v,q.vpeak)-Number(cell.dataset.cell);
     cell.textContent=(r.v<0)!==!!+cell.dataset.sign?'−':'+';
     cell.style.opacity=Math.min(1,Math.max(0,strength));
   }else $('mFlux').style.opacity=pct(r.i,q.ipeak);
 }
 if($('mCtrl')){
    $('mCtrl').textContent=scope(r.vgs??r.control,'V');
    $('mGate').setAttribute('stroke-width',1+6*pct(r.vgs??r.control,q.control));
    $('mChannel').style.opacity=Math.sqrt(pct(r.i,q.ipeak));
 }
 if($('mPower'))$('mPower').textContent=scope(z,'W');
 if($('mDrive'))$('mDrive').textContent=scope(r.drive??r.input,'A');
 if($('mGlow'))$('mGlow').style.opacity=pct(Math.max(r.i,0),Math.max(q.ipeak,1e-6));
 $('mState').textContent=state;
 for(const [k,a] of q.pins.entries()){
   const v=a[at],bar=$('mBar'+k);$('mPin'+k).textContent=scope(v,'V');
   bar.style.width=50*pct(v,q.pinmax)+'%';bar.style.left=v<0?(50-50*pct(v,q.pinmax))+'%':'50%';bar.style.background=v<0?'#b46515':'#0b8d77';
 }
 flow(delta);
}
function animation(){
 cancelAnimationFrame(raf);
 if(!q.go)return;
 let prev=performance.now(),at=q.at;
 const play=time=>{
   if(!q.go||X.active()!=='motion')return;
   const delta=Math.min(90,time-prev);
   if(delta>=30&&!document.hidden){
     prev=time;at=(at+delta*q.run.count*q.volume/12000)%q.run.count;
     q.at=Math.floor(at);update(delta*q.volume);
   }else if(document.hidden)prev=time;
   raf=requestAnimationFrame(play);
 };
 raf=requestAnimationFrame(play);
}
function locate(at){
 q.go=false;q.at=Math.min(q.run.count-1,Math.max(0,Math.round(at)));animation();update();
}
function selectPart(id){
 const p=E.at(q.d,id);
 if(!p||C.one(p)||!q.run.frames[0][id])return;
 q.focus=id;q.pick='';q.wire=null;draw();
}
function mount(){
 const {run,focus,d}=q,p=E.at(d,focus);
 q.arrows=wireArrows(run);q.arrowsOn=$('mShow').checked=q.arrowsOn??true;
 q.cells=X.body.querySelectorAll('[data-cell]');
 q.terminals=[];
 for(const el of X.body.querySelectorAll('[data-device]')){
   const p=E.at(d,el.dataset.device);
   if(!['resistor','capacitor','inductor','diode','led','switch'].includes(p.type))continue;
   const line=document.createElementNS('http://www.w3.org/2000/svg','path');
   line.dataset.liveCurrent=p.id;line.setAttribute('d','M-4 -4L2 0L-4 4');el.append(line);
   q.terminals.push({id:p.id,el:line,angle:p.rot});
 }
 q.vpeak=maxAbs(run.trace(focus+'.v'));q.ipeak=maxAbs(run.trace(focus+'.i'));
 q.control=maxAbs(run.frames.map(t=>t[focus].vgs??t[focus].control??0));
 q.pins=C.pins(p).map(i=>run.trace(focus+':'+i));
 q.pinmax=Math.max(...q.pins.map(maxAbs));
 for(const el of X.body.querySelectorAll('[data-device],[data-label-for]')){
   if((el.dataset.device||el.dataset.labelFor)===focus)el.classList.add('ppOn');
 }
 update();animation();
}
function hit(ev){
 const target=ev.target,x=target.closest('[data-device],[data-label-for]'),w=target.closest('[data-wire]');
 if(x)selectPart(x.dataset.device||x.dataset.labelFor);
 if(w){q.wire=+w.dataset.wire;update()}
 const wave=target.closest('[data-wave]');
 if(wave){
   const pt=wave.createSVGPoint();pt.x=ev.clientX;pt.y=ev.clientY;
   locate((pt.matrixTransform(wave.getScreenCTM().inverse()).x-105)/602*(q.run.count-1));
 }
}
X.register('motion',{label:'原理动画',show:view,enter:start,mount,hit,exit(){cancelAnimationFrame(raf)},
 input(t,k){if(k==='time')locate(+t.value)},
 change(t,k){
  if(k==='arrows'){q.arrowsOn=t.checked;update()}
  if(k==='speed')q.volume=+t.value;
  if(k==='part')selectPart(t.value);
  if(k==='pick'){q.pick=t.value;draw()}
 },
 action(key,[arg]){
   if(key==='mp'){q.go=!q.go;animation();update()}
   if(key==='mr')locate(0);
   if(key==='ms')locate((q.at+1)%q.run.count);
   if(key==='mSwap')X.open('swap',q.n,q.alt?{resume:true}:{select:q.focus});
   if(key==='mAsk'){q.go=false;animation();PartGuide.show({doc:q.d,lesson:q.alt?0:q.n,selected:q.focus,live:{readings:q.run.frames[q.at]}})}
   if(key==='mRig')rig(q.d,q.alt?q.focus+'.v':q.k.probe,'在工作台改动临时副本，点“回到实验”继续播放。');
   if(key==='mhigh')locate(q.values.indexOf(Math.max(...q.values)));
   if(key==='mlow')locate(q.values.indexOf(Math.min(...q.values)));
   if(key==='medge'){
     const a=q.values;let best=1;
     for(let j=2;j<a.length;j++)if(Math.abs(a[j]-a[j-1])>Math.abs(a[best]-a[best-1]))best=j;
     locate(best);
   }
   if(key==='mFind'){locate(q.test.idx);X.assist(q.test.key,q.test.seed)}
   if(key==='mAns'){
     const {ok,idx,key,seed}=q.test,pass=+arg===ok;
     X.record(key,seed,pass,{type:'polarity',label:'电流参考方向'});
     if(pass)locate(idx);
     $('mResult').innerHTML=pass?msg('正确。已停在该采样点，读数为 '+scope(q.run.frames[idx][q.focus].i,'A',6)+'。电流正号表示流入首端。','ok'):msg('再核对首端的定义和读数正负，也可以点“定位时刻”查看。','bad');
   }
 }
});
X.chart=chart;
/* Single-variable, repeatable substitution experiments. */
let z;
const predictions=[['up','升高'],['down','降低'],['flat','基本不变'],['invalid','无法读数']];
const predName=v=>predictions.find(x=>x[0]===v)?.[1]||'尚未选择';
function entry(n,params){
 if(z?.n===n&&params?.resume)return;
 const k=K.get(n),d=k.doc;
 z={n,k,d,a:k.adjust,id:params?.select||k.adjust.id,labels:M.labels(d,k),probe:k.probe,history:[],pred:'',after:null};
 initSwap();
}
function resetSwap(){z.after=null;z.pred='';z.review=''}
function initSwap(key){
 const p=z.p=E.at(z.d,z.id),fs=z.fields=M.fields(z.d,p.id),o=z.types=M.options(p);
 z.params=[...fs.map(f=>[f.key,'换值 · '+f.name.split(' · ').at(-1)]),...o.map(t=>['sub-'+t,'换型 · '+C.config[t].name]),['remove','拆除元件 · 保留焊盘']];
 z.key=key||((p.id===z.a.id&&fs.some(f=>f.key===z.a.key))?z.a.key:z.params[0][0]);
 z.f=fs.find(f=>f.key===z.key);
 if(z.f){
    const {key,v}=z.f;
    const alt=p.id===z.a.id&&key===z.a.key?+z.a.value:key==='closed'?+!v:v===0?1:v===100?50:v*2;
    z.user=String(+alt.toPrecision(10));
 }
 resetSwap();
}
function setSwap(d,id,key,value){
 if(key==='remove')return M.remove(d,id);
 if(key.startsWith('sub-'))return M.swap(d,id,'sub',key.slice(4));
 return M.swap(d,id,key,M.readValue(value,z.f.unit));
}
function descSwap(){
 const {key,p,f,user}=z;
 return key==='remove'?'拆掉 '+p.id:key.startsWith('sub-')?p.id+' 换为 '+C.config[key.slice(4)].name:f.name+'　'+fmt(f.v,f.unit)+' → '+fmt(M.readValue(user,f.unit),f.unit);
}
function compute(pred){
 const box=$('swError');
 try{
    const {n,d,id,key,probe,user}=z,doc=setSwap(d,id,key,user);
    const desc=descSwap(),orig=M.measure(d,probe),next=M.measure(doc,probe);
    if(orig.error)throw Error(orig.error);
    const result=M.diff(orig,next),win=pred===result,seed=X.token(desc+'|'+probe);
    if(pred)X.record('replace',seed,win,{type:'effect',label:'拆换与负载的影响'});
    else X.assist('replace',seed,4);
    z.after={doc,desc,orig,next,result,win};z.pred=pred;
    z.history.unshift({id,key,user,desc,probe,result,orig,next});z.history.length=Math.min(6,z.history.length);
    draw();$('swResult')?.scrollIntoView({block:'nearest'});
 }catch(err){box.innerHTML=msg(err.message,'bad');$('swError').scrollIntoView({block:'nearest'})}
}
function runChart(){
 const {d,probe,after:{doc,next}}=z;if(next.error)return '';
 try{
   const a=M.capture(d),b=M.capture(doc),where=probe.split('.').slice(0,2).join('.'),u=scaleUnit(where.split('.')[1]);
   return `<div class="ppStack swTrace">
      <div class="ppSplit"><b>${e(where)} · 启动波形</b><small><span style="color:#145aba">╌╌ 原电路</span>　<span style="color:#008972">━ 拆换后</span></small></div>
      ${chart([a.trace(where),b.trace(where)],a.dt,u)}
      <small>相同初态、时基与输入，换源实验除外。波形显示原始信号，表内按所选指标计算。${probe.endsWith('.steady')?'稳态指标额外预热了 10 ms。':''}</small></div>`;
 }catch(err){return msg('无法绘制对照曲线。'+err.message,'bad')}
}
function tolerance(){
 const {f,d,id,probe}=z;
 if(!f||[0].includes(f.v)||['closed','half'].includes(f.key))return '';
 return `<details><summary>原器件参数变动 ±5% 时会怎样？</summary><div class="ppTwo">
 ${[.95,1.05].map(x=>{
   let v;
   try{const r=M.measure(M.swap(d,id,f.key,f.v*x),probe);v=r.error||fmt(r.value,r.unit)}
   catch{v='超出模型范围'}
   return `<div><small>${x<1?'−5%':'+5%'} · ${e(fmt(f.v*x,f.unit))}</small><div>${e(v)}</div></div>`;
 }).join('')}</div><small>仅检查这一个参数的两个端点，不代表整板误差范围。</small></details>`;
}
function resultSwap(){
 if(!z.after)return '';
 const {n,probe,p,pred}=z,{doc,orig,next,result,win}=z.after;
 const delta=next.value-orig.value;
 const change=next.error?'当前指标不可测':predName(result)+'　'+(delta>0?'+':'')+fmt(delta,orig.unit,5)+(Math.abs(orig.value)>1e-9?'　'+(delta>0?'+':'')+(100*delta/Math.abs(orig.value)).toFixed(2)+' %':'');
 const extra=next.error||next.warn||(z.key==='remove'?'已断开器件本体，各焊盘处原有的分支仍相连。孤立节点可能出现由求解器泄漏路径决定的近零读数。':'保持连线，比较修改后的读数。');
 const labId=E.at(doc,p.id)?p.id:probe.split('.')[0],able=!!E.at(doc,labId);
 return `<div class="ppCard ppStack" id="swResult">
 <div class="ppSplit"><h3>${e(orig.label)}</h3><span class="ppPill">${pred?win?'预测正确':'回看预测':'自由观察'}</span></div>
 <div class="ppTwo"><div><small>原电路</small><div class="ppMetric">${fmt(orig.value,orig.unit,5)}</div></div><div><small>修改后</small><div class="ppMetric">${next.error?'—':fmt(next.value,next.unit,5)}</div></div></div>
 ${msg((pred&&!win?'你预判“'+predName(pred)+'”。':'')+change+'。'+extra,(win&&!next.error)?'ok':next.error||next.warn||pred?'bad':'')}
 ${runChart()}
 <div class="ppRow">${able&&!next.error?btn('swPlay','观察修改后的动画','primary'):''}${btn('swDesk','送到工作台 ↗')+btn('swUndo','还原')}</div>
 ${tolerance()}
 </div>`;
}
function swHelp(){
 const {p,n}=z;
 const message=n===1?({
   R1:'上臂和下臂串联。改变 R1 会改变总电流和上段压降。拆掉它后，A 点还能从哪里得到供电？',
   R2:'下臂并着 R3。只拆 R2 时，A 到地还有一条路径。',
   R3:'这是并在下臂的负载。先看 R2 与 R3 的等效阻值，再用下段比例求 A 点电压。',
   V1:'理想直流源确定两端总电压。阻值不变时，中点电压与电源成正比。'
 })[p.id]:null;
 return message||Devices.get(p)?.help||mechanism(p);
}
function swapView(){
 const {n,d,id,p,params,key,k,labels,probe,after,f}=z,orig=LabCards.list[n-1];
 const local=after?after.doc:d;
 return title('第 '+n+' 课　/　单一变量实验','如果改变 '+id+'，读数会怎么变？','在参考电路副本上操作。每次只改一项，切换元件会从原图重新开始。')+
 `<div class="ppCols">
 <div class="ppStack">
  <div class="ppCard ppStack">
  <div class="ppSplit"><h4>${after?e(after.desc):'原电路 · 选择一个元件'}</h4>${after?btn('swUndo','还原原图','plain'):btn('swOpen','直接拆除 '+id,'subtle')}</div>
  <div class="ppCanvas">${board(local,[id,k.watch[0]])}</div>
  ${after&&key==='remove'?'<small>原器件所在位置保留各自的独立焊盘。两焊盘没有短接。</small>':''}
  ${!after?`<div class="ppMsg"><b>观察目标</b>　${e(LabConcepts.info(n).guide)}</div>`:''}
  </div>
  ${resultSwap()}
  <div class="ppCard ppStack"><h4>${e(part(p))} 在这里做什么？</h4>
  <details ${X.mode()===0||after?'open':''}><summary>元件作用与选型</summary><p>${e(swHelp())}</p><p class="ppFine">本课选型　${e(orig.choose)}</p></details>
  <details><summary>换到两层板时怎么放？</summary><p>${e(orig.pcb)}</p></details>
  </div>
 </div>
 <div class="ppStack">
  <div class="ppCard ppStack">
  <div class="ppSplit"><h3>拆换设置</h3>${btn('swReset','本课初值','plain')}</div>
  ${select('member','1　元件',byPart(d),id)}${select('method','2　操作',params,key)}
  ${f?`<label class="ppField">新值（${e(f.unit||'数值')}） · 当前 ${e(fmt(f.v,f.unit))}<input data-field="newValue" id="swValue" maxlength="36" value="${e(z.user)}"></label>
  ${f.key!=='closed'&&f.v!==0?`<div class="ppRow">${[.1,.5,2,10].map(a=>btn('swTimes:'+a,a+' 倍')).join('')}</div>`:''}
  <small>按上面标注的单位输入。电阻支持 1k、10kΩ，电容支持 100nF、0.1μF。</small>`:key==='remove'?msg('断开这个元件的全部引脚。若它本身是测量对象，可先换测点。'):msg('保持各脚连接次序，其余参数采用替换器件的默认值。请另行核实实物封装和引脚。')}
  ${select('meter','3　观察指标',labels,probe)}
  <h4>先预测，再对照</h4>
  <div class="ppTwo">${predictions.map(([k,v])=>btn('swRun:'+k,v,'','aria-pressed="'+(z.pred===k)+'"')).join('')}</div>
  <small>选择一个判断立即验算。读数变化不超过原值绝对值的 0.1% 或 10⁻¹⁰ 基本单位，按基本不变处理。比较有符号数值。</small>
  <div id="swError" role="alert"></div>
  ${btn('swRun','跳过预测，直接观察','subtle')}
  </div>
  ${z.history.length?`<div class="ppCard ppStack"><h4>近六次对照</h4>${z.history.map(({desc,orig,next},i)=>html('swBack:'+i,`${e(desc)}<br><small>${e(orig.label)}　${e(fmt(orig.value,orig.unit))} → ${e(next.error?'—':fmt(next.value,next.unit))}</small>`,'swBack')).join('')}</div>`:''}
 </div>
 </div>`;
}
function pickSwap(id){if(!E.at(z.d,id)||C.one(E.at(z.d,id)))return;z.id=id;initSwap();draw()}
X.register('swap',{label:'拆换元件',show:swapView,enter:entry,
 hit(ev){const el=ev.target.closest('[data-device],[data-label-for]');if(el)pickSwap(el.dataset.device||el.dataset.labelFor)},
 change(t,k){
   if(k==='member')pickSwap(t.value);
   if(k==='method'){initSwap(t.value);draw()}
   if(k==='meter'){z.probe=t.value;resetSwap();draw()}
 },
 input(t,k){
   if(k==='newValue'){
     z.user=t.value;$('swError').textContent='';
     if(z.after){resetSwap();draw();$('swValue').focus({preventScroll:true});$('swValue').setSelectionRange(t.selectionStart,t.selectionEnd)}
   }
 },
 action(k,[value]){
  if(k==='swOpen'){initSwap('remove');draw();X.body.querySelector('[data-field=method]').focus()}
  if(k==='swTimes'){z.user=String(+(z.f.v*Number(value)).toPrecision(10));resetSwap();draw()}
  if(k==='swRun')compute(value||'');
  if(k==='swReset'){z.probe=z.k.probe;pickSwap(z.a.id)}
  if(k==='swUndo'){resetSwap();initSwap();draw(false)}
  if(k==='swDesk')rig(z.after.doc,z.probe,z.after.desc+'。临时电路，返回后保留本次对照。');
  if(k==='swPlay'){
    const d=z.after.doc;try{M.capture(d);X.open('motion',z.n,{doc:d,select:z.id,note:z.after.desc})}catch(err){$('swError').innerHTML=msg(err.message,'bad')}
  }
  if(k==='swBack'){
    const t=z.history[+value];z.id=t.id;z.probe=t.probe;initSwap(t.key);z.user=t.user;draw();compute('');
  }
 }
});
})();
