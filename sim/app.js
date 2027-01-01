/* PulseLab — workspace controller. Classic scripts also run from file://. */
(() => {
'use strict';
const $=id=>document.getElementById(id), all=(q,el=document)=>[...el.querySelectorAll(q)];
const {ico,shape,tile}=Art, {config,groups,units,scale,fmt,source,gauge,one,mos,pins,mosFields,make,port,wire,examples,exampleIcons,mosExamples,initialPart,example,validate,validId}=CircuitDoc;
const {metric,formatTime}=Scope, colors=['#51e1ba','#ffb451'];
const host=location.href==='about:srcdoc'&&window.parent!==window?window.parent.PulseClassroom:null;
let partGuide=null;
const key=host?'pulselab:course:current':'pulselab:workspace:1', body=document.body, board=$('board'), svg=$('circuit'), menu=$('menu'), modal=$('modal');
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)), grid=n=>Math.round(n/20)*20;
const shortName=type=>({dc:'直流',sine:'正弦',square:'方波',current:'电流',led:'LED',diode:'二极管',ammeter:'电流',voltmeter:'电压'}[type]||config[type].name);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const split=s=>s.split(':'), idOf=s=>split(s)[0];
const actBtn=(a,i,t)=>'<button data-act="'+a+'" class="icon" title="'+t+'" aria-label="'+t+'">'+ico(i)+'</button>';
const option=(val,text,sel)=>'<option value="'+val+'" '+(sel?'selected':'')+'>'+esc(text)+'</option>';
const sep='<i class="divider"></i>';
let doc=example(), savedDoc='', selected='R1', selWire=-1, tool='cursor', adding='', drawing=null, drag=null, hover=null;
let running=true, speed=1, error='', sim, samples=[], dt, substeps, count=0, lastFrame=0, lastMeter=0, rms=true, meterFrom=0;
let floating=[],pwmLeds=[];
const ledMeans=new Map();
let scaleFit=1, zoom=1, pan={x:0,y:0}, origin={x:0,y:0}, box={x:0,y:0}, paths=[], flows=[], gridOn=true, flowOn=true;
let toastId, timeline=[], future=[], showInfo=innerWidth>940, showLib=innerWidth>760;
const getPart=id=>doc.parts.find(p=>p.id===id), part=()=>getPart(selected);
const endpoint=ref=>port(getPart(idOf(ref)),split(ref)[1]);
const refs=()=>doc.parts.flatMap(p=>pins(p).map(n=>p.id+':'+n));
const newId=type=>{let n=1,base=config[type].prefix;while(getPart(base+n))n++;return base+n};
const snapshot=()=>JSON.stringify(doc);
let multi=new Set();
const picked=id=>multi.size?multi.has(id):selected===id;
const pickedIds=()=>multi.size?new Set(multi):new Set(selected?[selected]:[]);
const internalWires=ids=>doc.wires.filter(w=>ids.has(idOf(w.from))&&ids.has(idOf(w.to)));
/* standalone */
const practice = globalThis.LabPractice;
if (!practice && window.parent !== window && new URLSearchParams(location.search).has('practice')) {
  throw Error('缺少试学电路，请使用完整项目。');
}
if (practice) {
  doc = validate(practice.circuit);
  selected = practice.focus;
} else
/* /standalone */
try{
  const local=host?JSON.stringify(host.start()):localStorage.getItem(key);
  if(local){doc=validate(JSON.parse(local));selected=initialPart(doc)}
}catch{}
function notify(text){
  $('toast').textContent=text;$('toast').hidden=false;
  clearTimeout(toastId);toastId=setTimeout(()=>$('toast').hidden=true,2600);
}
function save(){
  savedDoc=snapshot();
  /* standalone */
  if (practice) {
    $('saved').title = '试学副本仅在本页保留，使用导出保存工程';
    return;
  }
  /* /standalone */
  try{
    const status=host?host.record(savedDoc):localStorage.setItem(key,savedDoc);
    $('saved').title=status==='temporary'?'临时试搭，导出工程或复制到自由搭建后可保留':status==='failed'?'无法写入本机，请导出备份':'更改已保存到本机浏览器';
    $('saved').style.color=status==='failed'?colors[1]:'';
  }
  catch{$('saved').title='浏览器不支持本地存储，请导出工程';$('saved').style.color=colors[1]}
}
const historyKey=key+':recent';
function recent(){
  /* standalone */
  if (practice) return [];
  /* /standalone */
  try{
    const records=JSON.parse(localStorage.getItem(historyKey)||'[]');
    if(!Array.isArray(records))return [];
    return records.slice(0,8).flatMap(({data,date})=>{
      try{return [{data:validate(data),date:Number(date)||0}]}catch{return []}
    });
  }catch{return []}
}
function archiveCurrent(){
  /* standalone */
  if (practice) return;
  /* /standalone */
  if(!doc.parts.length||!savedDoc)return;
  const prior=recent().filter(r=>JSON.stringify(r.data)!==savedDoc);
  const records=[{date:Date.now(),data:doc},...prior];
  for(let size=Math.min(8,records.length);size>0;size--){
    try{localStorage.setItem(historyKey,JSON.stringify(records.slice(0,size)));return}catch{}
  }
}
function record(){
  if(savedDoc && savedDoc!==snapshot()){
    timeline.push(savedDoc); if(timeline.length>80)timeline.shift(); future=[];
  }
  save();toolState();
}
function change(shouldFit=false,restart=true){
  record(); refresh(shouldFit,restart);
}
function historyStep(redo){
  const from=redo?future:timeline, to=redo?timeline:future;
  if(!from.length) return;
  cancel(); to.push(savedDoc);
  const prev=doc.name;
  doc=JSON.parse(from.pop());save();
  multi.clear();selWire=-1;selected=getPart(selected)?selected:'';
  refresh(doc.name!==prev);
}
function loadDoc(d,provided=false){
  partGuide?.reset();
  cancel();
  if(host&&!provided&&!host.external(d))return false;
  if(!provided&&JSON.stringify(d)!==savedDoc)archiveCurrent();
  if(host&&provided){timeline=[];future=[];savedDoc=''}
  multi.clear();doc=d;selected=initialPart(doc);selWire=-1;
  running=true; $('editor').className=host&&innerHeight<375?'small':''; $('expand').innerHTML=ico('expand');
  $('expand').title='放大示波器';
  if(innerWidth<=940)showInfo=false;
  if(innerWidth<=760)showLib=false;
  panels();change(true);
}
function panels(){
  body.classList.toggle('noInfo',!showInfo);body.classList.toggle('noLib',!showLib);
  if(showInfo)$('inspector').scrollTop=0;
}
function choose(id='',index=-1,open=true,ids=null){
  selected=id;selWire=index;multi=ids&&ids.size>1?ids:new Set();
  if(open && (id||index>=0)){
    showInfo=true;if(innerWidth<=760)showLib=false;panels();
  }
  props();render();toolState();readMeter();
}
function chooseGroup(ids){
  choose(ids.values().next().value||'',-1,innerWidth>940,ids);
}
function capturePositions(ids){
  const members=doc.parts.filter(p=>ids.has(p.id));
  const points=members.concat(internalWires(ids).flatMap(w=>w.via));
  const init=points.map(p=>({p,x:p.x,y:p.y}));
  const restore=()=>init.forEach(({p,x,y})=>Object.assign(p,{x,y}));
  const translate=(dx,dy)=>init.forEach(({p,x,y})=>Object.assign(p,{x:x+dx,y:y+dy}));
  const check=()=>{
    if(points.some(q=>Math.abs(q.x)>100000||Math.abs(q.y)>100000)){
      restore();notify('请在画布范围内放置元件');return false;
    }
    if(members.some(p=>doc.parts.some(other=>!ids.has(other.id)&&same(p,other)))){
      restore();notify('此处已有元件，请换个位置');return false;
    }
    return true;
  };
  return {members,points,translate,restore,check};
}
function nudge(dx,dy){
  if(!selected||drawing||adding)return;
  const group=capturePositions(pickedIds());group.translate(dx,dy);
  if(group.check())change(false,false);
}
function rotateGroup(){
  const group=capturePositions(pickedIds());
  const center=k=>{
    const a=group.members.map(p=>p[k]);
    return grid((Math.min(...a)+Math.max(...a))/2);
  };
  const x=center('x'),y=center('y');
  for(const q of group.points)Object.assign(q,{x:x-(q.y-y),y:y+q.x-x});
  if(!group.check())return;
  for(const p of group.members)p.rot=(p.rot+90)%360;
  change(false,false);
}
function duplicateGroup(){
  const group=doc.parts.filter(p=>multi.has(p.id)),wires=internalWires(multi);
  if(doc.parts.length+group.length>120||doc.wires.length+wires.length>360){
    notify('复制后将超过工程容量上限');return;
  }
  const pos=p=>p.x+','+p.y,occupied=new Set(doc.parts.map(pos));
  let offset=60;
  const shift=q=>({x:q.x+offset,y:q.y+offset});
  while(group.some(p=>occupied.has(pos(shift(p)))))offset+=20;
  if([...group,...wires.flatMap(w=>w.via)].some(q=>q.x+offset>100000||q.y+offset>100000)){
    notify('复制后超出画布范围');return;
  }
  const map=new Map();
  for(const p of group){
    const id=newId(p.type);map.set(p.id,id);doc.parts.push({...p,...shift(p),id});
  }
  const copyRef=ref=>map.get(idOf(ref))+':'+split(ref)[1];
  for(const w of wires)doc.wires.push(wire(copyRef(w.from),copyRef(w.to),w.via.map(shift)));
  multi=new Set(map.values());selected=multi.values().next().value;
  change(true);
}
function updateNotice(){
  const gates=sim?.floatingGates||[];
  const gateHint=gates.length?(gates.length>3?gates.length+' 个 MOS 管':gates.join('、'))+' 栅极悬空，按 VGS = 0 V 计算':'';
  const s=drawing?'点击另一端完成连线，点击空白处转弯，Esc 取消':
    adding?'点击放置'+config[adding].name+'，按 Esc 取消':tool==='wire'?'点击元件端点或导线，开始连线':
    error||gateHint||(!doc.parts.length?'从元件库拖入元件，或点击左上角项目名打开示例':'');
  $('notice').hidden=!s;$('notice').textContent=s;$('notice').classList.toggle('warning',s===error||s===gateHint);
}
function state(){
  const ready=!!sim&&!error, active=running&&ready;
  $('status').className=error?'error':active?'':'stopped';
  $('status').lastElementChild.textContent=error?'检查电路':active?'仿真中':ready?'已暂停':'待连接';
  $('play').innerHTML=ico(active?'pause':'play',16)+'<span>'+(active?'暂停':'运行')+'</span>';
  $('next').disabled=!ready;updateNotice();
}
function advance(n){
  if(!sim) return;
  try{
    for(let j=0;j<n;j++){
      let snap;
      const sums=pwmLeds.length&&substeps>1?Object.create(null):null;
      for(let k=0;k<substeps;k++){
        snap=sim.step(dt);
        if(sums)for(const id of pwmLeds)sums[id]=(sums[id]||0)+Math.max(0,snap.readings[id]?.i||0);
      }
      if(sums)for(const id of pwmLeds)if(snap.readings[id])snap.readings[id].mean=sums[id]/substeps;
      for(const id of floating)delete snap.readings[id];
      samples.push(snap);
    }
    if(samples.length>960)samples.splice(0,samples.length-960);
  }catch(e){sim=null;error=e.message;state()}
}
function activeFrequency(){
  return Math.max(0,...doc.parts.filter(p=>source(p)&&(!sim||sim.activeIds.has(p.id))).map(p=>p.freq));
}
function restart(fill=true){
  partGuide?.schedule();
  samples=[];sim=null;count=0;error='';meterFrom=0;
  ledMeans.clear();
  /* standalone */
  if (practice?.initial && snapshot() === JSON.stringify(practice.circuit)) {
    try { sim = CircuitEngine.create(doc, practice.initial) } catch (e) { error = e.message }
  } else
  /* /standalone */
  if(doc.wires.length)try{sim=CircuitEngine.create(doc)}catch(e){error=e.message}
  const pulseSources=doc.parts.filter(p=>(p.type==='square'||p.type==='generator'&&p.wave===1)&&sim?.activeIds.has(p.id));
  pwmLeds=pulseSources.length?
    doc.parts.filter(p=>p.type==='led'&&sim?.activeIds.has(p.id)).map(p=>p.id):[];
  const fmax=activeFrequency();
  floating=doc.parts.filter(p=>!one(p)&&!sim?.activeIds.has(p.id)).map(p=>p.id);
  const sampleStep=doc.base/120;
  substeps=Math.max(1,Math.ceil(sampleStep*fmax*120-1e-8));
  // Align PWM edges with internal samples when possible. The scope always
  // keeps its 120 points/division and LED current includes all substeps.
  if(pulseSources.length&&substeps<=5){
    const integral=v=>Math.abs(v-Math.round(v))<1e-7;
    for(let n=substeps;n<=5;n++){
      if(pulseSources.every(p=>{
        const period=n/(p.freq*sampleStep);
        return integral(period)&&integral(period*p.duty/100);
      })){substeps=n;break}
    }
  }
  dt=sampleStep/substeps;
  if(sim){
    if(doc.base*fmax>5.0001){
      sim=null;error='信号频率较高，请减小示波器每格时长';
    }else if(!sim.activeIds.size)sim=null;
    else if(fill) advance(960);
  }
  $('floating').hidden=!floating.length||!!error;
  $('floating').textContent=floating.length+' 个元件未接地';
  $('floating').title=floating.join('、')+' 未连接到接地网络，单击选中';
  $('interval').textContent='仿真步长  '+formatTime(dt);
  $('timebase').firstElementChild.textContent=formatTime(doc.base)+'/格';
  state();readMeter();Scope.draw(doc,samples);animateFlow(0);
}
function runToggle(){
  if(!sim){notify(error||'请先添加元件，连线并接地');return}
  running=!running;state();readMeter();
}
function single(){
  if(!sim)return;running=false;advance(1);state();readMeter();Scope.draw(doc,samples);animateFlow(0);
}
function frame(now){
  const elapsed=Math.min(80,now-lastFrame);
  if(sim&&running&&elapsed>=22&&(!host||host.live())){
    lastFrame=now;count+=.24*elapsed*speed;
    const n=Math.floor(count);count-=n;advance(n);
    Scope.draw(doc,samples);animateFlow(elapsed*speed);
    if(now-lastMeter>100){readMeter();lastMeter=now}
  }else if(!sim||!running) lastFrame=now;
  requestAnimationFrame(frame);
}
function measured(id){
  const vals=samples.at(-1)?.readings[id];
  let v=vals?.v,i=vals?.i,power=v*i;
  if(rms&&vals){
    let vs=0,is=0,ps=0,n=0;
    for(const row of samples){
      if(row.time<meterFrom)continue;
      n++;
      const r=row.readings[id];if(!r){n--;continue}
      vs+=r.v*r.v;is+=r.i*r.i;ps+=r.v*r.i;
    }
    if(n){v=Math.sqrt(vs/n);i=Math.sqrt(is/n);power=ps/n}
  }
  return [v,i,power].map(a=>Math.abs(a)<1e-13?0:a);
}
function gaugeValue(p){
  const a=p.type==='ammeter';
  return metric(measured(p.id)[a?1:0],a?'A':'V',4);
}
function meanLED(id){
  let sum=0,n=0;
  for(const row of samples){
    const r=row.readings[id];
    if(!r||row.time<meterFrom)continue;
    sum+=r.mean??Math.max(0,r.i);n++;
  }
  return n?sum/n:NaN;
}
function meterText(value,unit){
  const [number,suffix]=metric(value,unit,4).split(' ');
  return number+(suffix?' <small>'+suffix+'</small>':'');
}
function readMeter(){
  const last=samples.at(-1),p=part();
  $('timer').textContent='t = '+formatTime(last?.time||0,6);
  for(const id of pwmLeds)ledMeans.set(id,meanLED(id));
  for(const el of all('[data-mean-led]')){
    const id=el.dataset.meanLed,mean=ledMeans.get(id)??meanLED(id);
    el.innerHTML=meterText(mean<1e-13?0:mean,'A');
  }
  for(const el of all('#symbols [data-gauge]')){
    const g=getPart(el.dataset.gauge);if(g)el.textContent=gaugeValue(g);
  }
  if(!p || !$('meter0'))return;
  if($('inactive'))$('inactive').hidden=!floating.includes(p.id)||!!error;
  if(mos(p)){
    const r=last?.readings[p.id],chip=$('mosState');
    chip.dataset.state=r?.floatingGate?'float':r?.mode||'';
    chip.textContent=({float:'栅极悬空',body:'体二极管导通',linear:'线性区',saturation:'饱和区',off:'截止'})[chip.dataset.state]||'待连接';
    [r?.vgs,r?.v,r?.i,r?.iBody,r?.v*r?.i].forEach((a,n)=>{
      $('meter'+n).innerHTML=meterText(Math.abs(a)<1e-13?0:a,['V','V','A','A','W'][n]);
    });
    return;
  }
  if($('extRead')){
    const rows=DeviceArt.info(p,last?.readings[p.id]);
    $('extRead').innerHTML=rows.length?'<div class="dev-hint">瞬时工作点</div>'+rows.map(([k,v,u])=>'<div class="readout"><span>'+k+'</span><span>'+(u?(u==='%'?+v.toFixed(2)+'%':meterText(v,u)):esc(v))+'</span></div>').join(''):'';
  }
  measured(p.id).forEach((a,n)=>{
    $('meter'+n).innerHTML=meterText(a,['V','A','W'][n]);
  });
}
function setBase(base){
  doc.base=base;record();restart();
}
function setChannel(i,change){
  Object.assign(doc.channels[i],change);
  const c=doc.channels[i];
  if(c.mode==='vgs'&&!mos(getPart(c.id)))c.mode='v';
  record();channels();render();Scope.draw(doc,samples);
}
function channelLabel({mode,id}){
  const name=mos(getPart(id))?({v:'VDS',i:'ID',vgs:'VGS'})[mode]:mode==='v'?'U':'I';
  return name+'('+id+')';
}
function channels(){
  $('channels').innerHTML='<div class="row">'+ico('scope')+'通道设置</div>'+doc.channels.map(({id,mode,show},i)=>
    '<div class="channel"><b style="color:'+colors[i]+'">CH'+(i+1)+'</b>'+
    '<select aria-label="通道 '+(i+1)+' 测量元件" data-probe="'+i+'" title="'+(getPart(id)?id+' · '+config[getPart(id).type].name:'选择测量元件')+'">'+option('','未选择',!id)+doc.parts.filter(p=>!one(p)).map(p=>option(p.id,p.id.length>4?p.id:p.id+' · '+shortName(p.type),id===p.id)).join('')+'</select>'+
    '<select aria-label="通道 '+(i+1)+' 测量类型" title="测量电压或电流" data-mode="'+i+'" class="mode'+(mos(getPart(id))?' mosMode':'')+'">'+(mos(getPart(id))?option('v','VDS',mode==='v')+option('vgs','VGS',mode==='vgs')+option('i','ID',mode==='i'):option('v','V',mode==='v')+option('i','A',mode==='i'))+'</select>'+
    '<button class="icon" data-show="'+i+'" title="'+(show?'隐藏':'显示')+'通道">'+ico(show?'eye':'hidden',16)+'</button></div>').join('')+
    '<div class="hint">'+(doc.channels.some(c=>mos(getPart(c.id)))?'VGS 栅源电压，VDS 漏源电压，ID 漏极电流（D → S 为正）':'V 测量两端电压，A 测量支路电流')+'</div>';
  $('legend').innerHTML=doc.channels.map(({id,show,mode},i)=>
    '<button data-show="'+i+'" class="'+(show&&id?'':'off')+'" title="显示或隐藏 CH'+(i+1)+'"><b style="background:'+colors[i]+'"></b>CH'+(i+1)+'<span>'+(id?channelLabel({id,mode}):'未选择')+'</span></button>').join('');
  all('[data-show]').forEach(b=>b.onclick=()=>{const i=+b.dataset.show;if(!doc.channels[i].id){showInfo=true;panels();$('channels').scrollIntoView({block:'nearest'});return}setChannel(i,{show:!doc.channels[i].show})});
  all('[data-probe]').forEach(s=>s.onchange=()=>setChannel(+s.dataset.probe,{id:s.value,show:true,mode:getPart(s.value)?.type==='ammeter'?'i':['voltmeter','dmm'].includes(getPart(s.value)?.type)?'v':doc.channels[+s.dataset.probe].mode}));
  all('[data-mode]').forEach(s=>s.onchange=()=>setChannel(+s.dataset.mode,{mode:s.value}));
}
function library(){
  const q=$('search').value.toLowerCase().replace(/\s+/g,'');
  $('parts').innerHTML=groups.map(([name,...types])=>{
    const aliases={sine:'正弦 交流电压源 ac',dc:'直流电压源 电池',ground:'地线',square:'脉冲 PWM 占空比',
      nmos:'MOS管 MOSFET NMOS管 NMOSFET N沟道 场效应管',pmos:'MOS管 MOSFET PMOS管 PMOSFET P沟道 场效应管',lamp:'灯泡 负载'};
    const matched=types.filter(t=>[config[t].name,t,config[t].prefix,name,config[t].unit,aliases[t],Devices.get(t)?.glyph,({relay:'继电器 常开 常闭 线圈 SPDT',fuse:'熔丝 过流保护',pptc:'热敏 过流保护',dac:'数模转换器',npn:'BJT 双极型',pnp:'BJT 双极型',opamp:'运放 operational amplifier',generator:'信号源 三角波 锯齿 方波 正弦',opto:'光电耦合器',dmm:'电压表',eload:'负载 CC CR',ldo:'低压差',tvs:'瞬态抑制',schmitt:'迟滞 回差',fbreg:'反馈 调压 分压',buck:'DC-DC DCDC',boost:'DC-DC DCDC'})[t]]
      .filter(Boolean).some(s=>s.toLowerCase().includes(q)));
    return matched.length?'<div class="groupBar"><button class="groupTitle">'+ico('down',14)+name+'</button>'+(name==='半导体'?'<button id="mosLab" title="打开 MOS 管示例电路">MOS 实验'+ico('right',13)+'</button>':'')+'</div><div class="tiles">'+matched.map(type=>'<button title="点击或拖入画布" data-tile="'+type+'" class="tile">'+tile(type)+config[type].name+'</button>').join('')+'</div>':'';
  }).join('')||'<div class="empty">未找到匹配元件</div>';
  if($('mosLab'))$('mosLab').onclick=()=>openExamples(true);
  all('.groupTitle').forEach(b=>b.onclick=()=>{
    const list=b.parentElement.nextElementSibling;list.hidden=!list.hidden;b.firstElementChild.style.transform=list.hidden?'rotate(-90deg)':'';
  });
  all('.tile').forEach(b=>{
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      cancel();drag={kind:'palette',sx:e.clientX,sy:e.clientY,type:b.dataset.tile};
      e.preventDefault();
    };
    b.onclick=e=>{if(!e.detail)startAdd(b.dataset.tile)};
  });
}
function startAdd(type){
  cancel();adding=type;addAngle=defaultAngle(type);toolState();
  if(innerWidth<=760){showLib=false;showInfo=false;panels()}
}
function readValue(p,k,unit){
  const [u,f]=scale(p[k],unit);
  return {u,v:+(p[k]/f).toPrecision(9)};
}
function field(p,k,label,unit,min,max){
  const {u,v}=readValue(p,k,unit);
  return '<div class="field" data-unit="'+unit+'" data-key="'+k+'" data-min="'+min+'" data-max="'+max+'"><span>'+label+'</span><div class="inputWrap"><input type="text" inputmode="decimal" autocomplete="off" aria-label="'+label+'" value="'+v+'"><select aria-label="'+label+'单位">'+units[unit].map(([name,f])=>option(f,name,u===name)).join('')+'</select></div></div>';
}
function extraControls(p){
  const d=Devices.get(p);if(!d)return '';
  let html='';
  if(d.options){
    const [k,label,options]=d.options;
    html+='<label class="dev-mode">'+label+'<select id="devMode">'+options.map((n,i)=>option(i,n,i===p[k])).join('')+'</select></label>';
  }
  for(const [k,title,u,lo,hi] of d.fields){
    if(p.type==='eload'&&(p.style===1)!==(k==='ohms'))continue;
    if(p.type==='generator'&&(k==='duty'&&p.wave!==1||k==='byte'&&p.wave<5))continue;
    html+=field(p,k,title,u,lo,hi);
    if(['temp','tap','duty'].includes(k))html+='<input class="range" data-adjust="'+k+'" type="range" aria-label="滑动调整'+title+'" value="'+p[k]+'" min="'+lo+'" max="'+hi+'" step="1">';
  }
  return html+'<div class="dev-hint">'+d.help+'</div><div class="dev-pins">'+d.ports.map(({label},i)=>'<span>'+i+' '+label+'</span>').join('')+'</div>'+
    (d.ports.length>2?'<div class="dev-hint">电压为 '+d.ports[0].label+' 对 '+d.ports[1].label+'，电流以流入 '+d.ports[0].label+' 为正。</div>':'');
}
function bindExtra(p){
  const d=Devices.get(p);if(!d)return;
  if($('devMode'))$('devMode').onchange=()=>{p[d.options[0]]=+$('devMode').value;change()};
  for(const input of all('[data-adjust]')){
    const k=input.dataset.adjust;
    const pct=()=>input.style.setProperty('--pct',((p[k]-input.min)/(input.max-input.min))*100+'%');
    pct();input.oninput=()=>{
      p[k]=+input.value;document.querySelector('[data-key="'+k+'"] input').value=p[k];pct();render();restart();
    };
    input.onchange=()=>record();
  }
}
function props(){
  partGuide?.schedule();
  const p=part(),w=doc.wires[selWire], content=$('properties');
  $('readings').innerHTML='';
  $('inspection').className=content.className=!multi.size&&(mos(p)||p?.type==='square'||Devices.get(p))?'compactProps':'';
  if(multi.size){
    $('inspectorTitle').textContent='批量编辑';
    content.innerHTML='<div class="batch"><div class="row">已选 '+multi.size+' 项</div>'+
      '<div class="hint">拖动选中元件或使用方向键移动，内部导线会一起移动。</div>'+
      '<div class="batchActions"><button data-act="rotate">'+ico('rotate',16)+'旋转</button><button data-act="copy">'+ico('copy',16)+'复制</button><button data-act="trash">'+ico('trash',16)+'删除</button></div>'+
      [...multi].map(id=>'<button data-focus-part="'+id+'">'+tile(getPart(id).type)+'<b>'+id+'</b> '+config[getPart(id).type].name+'</button>').join('')+'</div>';
    all('[data-focus-part]',content).forEach(b=>b.onclick=()=>choose(b.dataset.focusPart));
    return;
  }
  $('inspectorTitle').textContent=p?'元件属性':w?'导线属性':'工程概览';
  if(!p){
    if(w){
      content.innerHTML='<div class="row">'+ico('wire')+esc(w.from)+' → '+esc(w.to)+'</div><p class="hint">一般端点 0 为正参考端，1 为负参考端。MOS 管的 0、1、2 分别为漏极 D、源极 S、栅极 G。</p><button class="outline" data-act="straight">自动布线</button> <button class="outline" data-act="trash">删除导线</button>';
    }else{
      content.innerHTML='<div class="empty">'+ico('layers',28)+'<strong>'+esc(doc.name)+'</strong><p>单击元件查看属性与测量值<br>拖动端点连接电路</p><button class="outline" data-act="examples">打开示例电路</button></div>';
    }
    return;
  }
  const spec=config[p.type];
  const presets=({resistor:[100,1000,10000,1e5],capacitor:[1e-9,1e-8,1e-7,1e-6],inductor:[1e-6,1e-3,.01,.1],dc:[1.5,3.3,5,12],lamp:[10,50,100,200]})[p.type];
  const log=spec.min>0;
  const ratio=()=>log?(Math.log(p.value/spec.min)/Math.log(spec.max/spec.min)):clamp((p.value+15)/30,0,1);
  const leds=doc.parts.filter(x=>x.type==='led');
  const title=mos(p)?spec.name+(p.type==='nmos'?' · N 沟道':' · P 沟道'):spec.name;
  content.innerHTML='<div id="portrait"></div><div class="titleRow">'+title+' <button id="rename" title="修改元件编号">'+p.id+ico('edit',13)+'</button></div>'+
    extraControls(p)+
    (mos(p)?mosFields(p).map(a=>field(p,...a)).join('')+'<div class="mosHint">导通电阻按 |VGS| 比 |Vth| 高 3 V、漏源压降接近零时标定。</div>':'')+
    (p.type==='square'?field(p,'duty','占空比','%',0,100)+
      '<input id="dutySlider" class="range" aria-label="滑动调整占空比" type="range" min="0" max="100" step="1">'+
      '<div class="presets dutySteps">'+[0,25,50,75,100].map(v=>'<button data-duty="'+v+'">'+v+'%</button>').join('')+'</div>'+
      leds.map(x=>'<div class="readout pwmMonitor" title="当前时间窗内的平均正向电流"><span>'+x.id+' 平均电流</span><span data-mean-led="'+x.id+'">—</span></div>').join(''):'')+
    (spec.unit?field(p,'value',spec.label,spec.unit,spec.min,spec.max):'')+
    (presets?'<input class="range" aria-label="滑动调整'+spec.label+'" type="range" min="0" max="1000" step="1"><div class="presets">'+presets.map(v=>'<button data-value="'+v+'">'+fmt(v,spec.unit).replace(' ','')+'</button>').join('')+'</div>':'')+
    (source(p)?field(p,'freq','频率','Hz',1,p.type==='generator'?1e8:1e6)+field(p,'offset','直流偏置','V',-1e4,1e4):'')+
    (p.type==='switch'?'<div class="row">开关状态<div class="spacer"></div><button id="switch" class="outline">'+(p.closed?'已闭合 · 断开':'已断开 · 闭合')+'</button></div>':'')+
    ({diode:'正向压降约 0.7 V',led:'正向压降约 1.8 V，请串联限流电阻。',ground:'此端点作为零电位参考。所有接地端相通。',junction:'此处导线电气相连。没有连接点的交叉导线互不导通。',voltmeter:'理想电压表，内阻无穷大。将两端并联在待测元件上。',ammeter:'理想电流表，内阻为零。可拖到直导线上自动串入支路。'}[p.type]||'');
  bindExtra(p);
  $('rename').onclick=()=>renamePart(p);
  if($('switch'))$('switch').onclick=()=>flip(p);
  const range=presets?content.querySelector('.range'):null,duty=$('dutySlider');
  function syncDuty(){
    duty.value=p.duty;
    duty.style.setProperty('--pct',p.duty+'%');
    content.querySelector('[data-key="duty"] input').value=p.duty;
    all('[data-duty]',content).forEach(b=>b.classList.toggle('active',+b.dataset.duty===p.duty));
  }
  function sync(slide=false,keepInput=false){
    $('portrait').innerHTML=Devices.get(p)?DeviceArt.portrait(p):partPortrait(p);
    for(const slider of all('[data-adjust]')){
      slider.value=p[slider.dataset.adjust];
      slider.style.setProperty('--pct',(slider.value-slider.min)/(slider.max-slider.min)*100+'%');
    }
    if(duty)syncDuty();
    if(!range)return;
    if(!slide)range.value=ratio()*1000;
    range.style.setProperty('--pct',range.value/10+'%');
    if(!keepInput){
      const val=readValue(p,'value',spec.unit);
      content.querySelector('input').value=val.v;
      content.querySelector('select').value=scale(p.value,spec.unit)[1];
    }
    all('[data-value]',content).forEach(b=>b.classList.toggle('active',Math.abs(+b.dataset.value-p.value)<p.value*1e-8));
  }
  sync();
  if(duty){
    duty.oninput=()=>{p.duty=+duty.value;syncDuty();render();restart()};
    duty.onchange=()=>record();
    all('[data-duty]',content).forEach(b=>b.onclick=()=>{p.duty=+b.dataset.duty;change()});
  }
  if(range){
    range.oninput=()=>{
      p.value=+(log?spec.min*(spec.max/spec.min)**(range.value/1000):range.value*.03-15).toPrecision(3);
      sync(true);render();restart();
    };
    range.onchange=()=>record();
    all('[data-value]',content).forEach(b=>b.onclick=()=>{p.value=+b.dataset.value;change()});
  }
  all('.field',content).forEach(f=>{
    const input=f.querySelector('input'),sel=f.querySelector('select'),k=f.dataset.key;
    const unit=f.dataset.unit;
    const commit=()=>{
      const parsed=CircuitDoc.parseValue(input.value,unit,Number(sel.value));
      const n=parsed?.value;
      if(['bits','byte','code','half'].includes(k)&&!Number.isInteger(n)){input.value=p[k];notify('请填整数');return}
      if((p.type==='relay'&&(k==='pick'?n<=p.release:k==='release'&&n>=p.pick))||
         (p.type==='pptc'&&(k==='rhot'?n<=p.rcold:k==='rcold'&&n>=p.rhot))){
        input.value=+(p[k]/Number(sel.value)).toPrecision(9);
        notify(p.type==='relay'?'吸合电压必须高于释放电压':'热态电阻必须高于冷态电阻');return;
      }
      if(p.type==='supervisor'&&(k==='hyst'&&n>=p.th||k==='th'&&n<=p.hyst)){input.value=p[k];notify('迟滞必须小于门限');return}
      if((p.type==='schmitt'||p.type==='limiter')&&((k==='low'&&n>=p.high)||(k==='high'&&n<=p.low))){
        input.value=p[k];notify('下阈值必须低于上阈值');return;
      }
      if(!Number.isFinite(n)||n<+f.dataset.min||n>+f.dataset.max){
        notify('有效范围为 '+fmt(+f.dataset.min,unit)+' 至 '+fmt(+f.dataset.max,unit));
        const [u,factor]=scale(p[k],unit);
        sel.value=factor;input.value=+(p[k]/factor).toPrecision(9);return;
      }
      sel.value=parsed.factor;
      input.value=+(n/parsed.factor).toPrecision(10);
      if(n===p[k])return;
      p[k]=+n.toPrecision(10);
      if(k==='freq'&&(!sim||sim.activeIds.has(p.id))){
        const target=.5/activeFrequency();
        doc.base=clamp(target,1e-10,1);
      }
      record();render();restart();sync(false,true);
    };
    input.onkeydown=e=>{if(e.key==='Enter')input.blur();if(e.key==='Escape'){input.value=+(p[k]/Number(sel.value)).toPrecision(9);input.blur()}};
    input.onchange=commit;sel.onchange=commit;
  });
  if(mos(p)){
    $('readings').innerHTML='<div class="row">'+ico('activity')+'瞬时工作点<div class="spacer"></div><span id="mosState"></span></div>'+
      '<p id="inactive" hidden>请将漏源回路接入有参考地的电路。</p>'+
      ['栅源电压 VGS','漏源电压 VDS','漏极电流 ID','体二极管电流','瞬时功率'].map((n,j)=>'<div class="readout"><span>'+n+'</span><span id="meter'+j+'">—</span></div>').join('');
    readMeter();
  }else if(!one(p)){
    $('readings').innerHTML='<div class="row">'+ico('activity')+'实时测量<div class="spacer"></div><button id="rms" title="切换有效值与瞬时值"></button></div><p id="inactive" hidden>元件尚未接入有参考地的电路，暂无测量值。</p>'+['电压','电流','功率'].map((n,j)=>'<div class="readout"><span>'+n+'</span><span id="meter'+j+'">—</span></div>').join('');
    if(Devices.get(p))$('readings').insertAdjacentHTML('beforeend','<div id="extRead"></div>');
    const update=()=>{
      $('rms').innerHTML=(rms?'有效值':'瞬时值')+ico('down',13);
      $('meter2').previousElementSibling.textContent=(rms?'平均':'瞬时')+(pins(p).length>2?'端口功率':'功率');readMeter();
    };
    $('rms').onclick=()=>popup($('rms'),['有效值','瞬时值'].map((name,i)=>({name,active:rms===!i,run:()=>{rms=!i;update()}})));
    update();
  }
}

/* The drawing uses a 20-unit snap grid; the world transform is independent of simulation. */
function bounds(){
  const points=[...doc.parts,...doc.wires.flatMap(w=>w.via)];
  if(!points.length)return {x:0,y:0,w:680,h:360};
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  const hasWave=doc.parts.some(p=>source(p)&&p.rot%180);
  const padding=Math.max(118,...doc.parts.filter(p=>p.rot%180).map(p=>50+10*p.id.length));
  const extraLeft=hasWave?Math.max(0,185-padding-Math.min(...doc.parts.filter(p=>source(p)&&p.rot%180).map(p=>p.x-l))):0;
  const tall=doc.parts.some(q=>Devices.get(q));
  return {x:(l+r-extraLeft)/2,y:(t+b)/2,w:Math.max(r-l+2*padding+extraLeft,600),h:Math.max(b-t+(tall?208:142),310)};
}
function transform(){
  const f=scaleFit*zoom, width=svg.clientWidth,height=svg.clientHeight;
  svg.style.setProperty('--idSize',clamp(12.5/f,16,24)+'px');
  svg.style.setProperty('--valueSize',clamp(11.5/f,15,22)+'px');
  svg.style.setProperty('--probeScale',clamp(.84/f,1,1.6));
  origin.x=width/2+(pan.x-box.x)*f;origin.y=height/2+12+(pan.y-box.y)*f;
  $('world').setAttribute('transform','translate('+origin.x+' '+origin.y+') scale('+f+')');
  const pitch=(f<.62?40:20)*f, pattern=$('pattern');
  pattern.setAttribute('x',origin.x-pitch/2);pattern.setAttribute('y',origin.y-pitch/2);
  pattern.setAttribute('width',pitch);pattern.setAttribute('height',pitch);
  pattern.firstElementChild.setAttribute('cx',pitch/2);pattern.firstElementChild.setAttribute('cy',pitch/2);
  $('zoom').textContent=Math.round(zoom*100)+'%';
  queueBadges();
}
function fit(reset=false){
  if(reset){zoom=1;pan={x:0,y:0};box=bounds()}
  if(!svg.clientWidth)return;
  const w=svg.clientWidth,h=svg.clientHeight;
  scaleFit=clamp(Math.min((w-(w<520?6:30))/box.w,(h-(h<315?69:95))/box.h,1.55),.001,2);
  transform();
}
function worldPos(x,y,snap=false){
  const r=svg.getBoundingClientRect(),f=scaleFit*zoom;
  const pt={x:(x-r.left-origin.x)/f,y:(y-r.top-origin.y)/f};
  return snap?{x:grid(pt.x),y:grid(pt.y)}:pt;
}
function zoomBy(v,x,y){
  const f=scaleFit*zoom;
  zoom=clamp(v,.25,8);
  if(x!=null){const k=1/(scaleFit*zoom)-1/f;pan.x+=(x-svg.clientWidth/2)*k;pan.y+=(y-svg.clientHeight/2-12)*k}
  transform();
}
function route(a,b,via=[]){
  const result=[a];
  for(const next of [...via,b]){
    const p=result.at(-1);
    if(next.x!==p.x && next.y!==p.y){
      const h=p.axis==='h'||(!p.axis&&next.axis!=='h');
      if(p.axis && p.axis===next.axis){
        if(h){const mid=grid((p.x+next.x)/2);result.push({x:mid,y:p.y},{x:mid,y:next.y})}
        else {const mid=grid((p.y+next.y)/2);result.push({x:p.x,y:mid},{x:next.x,y:mid})}
      }else result.push(h?{x:next.x,y:p.y}:{x:p.x,y:next.y});
    }
    if(result.at(-1).x!==next.x||result.at(-1).y!==next.y)result.push(next);
  }
  return result;
}
const pathD=pts=>'M'+pts.map(p=>p.x+','+p.y).join(' L');
function drawPart(p,isSel=false){
  const {x,y,id,type,rot}=p,vertical=rot%180!==0;
  const special=one(p), ac=source(p), left=ac||type==='dc'||type==='current';
  const w=type==='junction'?18:type==='ground'?54:104;
  const h=special?w:(left||type==='lamp'||gauge(p)?70:54);
  let out='<g class="device'+(isSel?' chosen':'')+'" data-part="'+id+'" data-type="'+type+'" transform="translate('+x+' '+y+')">';
  if(Devices.get(p)&&pins(p).length>2&&type!=='pot')return out+DeviceArt.diagram(p,isSel)+'</g>';
  if(mos(p)){
    const n=type==='nmos',side=rot===0?56:rot===180?-56:0;
    const labelY=rot===90?57:rot===270?-65:-4;
    const pin=(txt,x,y)=>'<text class="pinLabel" transform="translate('+x+' '+y+') rotate('+(-rot)+')" y="4.5" text-anchor="middle" fill="currentColor" font-family="Consolas, monospace" font-size="14" font-weight="bold">'+txt+'</text>';
    out+='<g transform="rotate('+rot+')"><rect x="-49" y="-51" width="98" height="102" rx="8" fill="'+(isSel?'#51e1ba0d':'transparent')+'" stroke="'+(isSel?'#51e1baa8':'none')+'" stroke-width="1.4"/>'+
      '<g class="electronic">'+shape(type)+'</g>'+pin(n?'D':'S',-11,-40)+pin(n?'S':'D',-11,40)+pin('G',-38,-11)+'</g>';
    const anchor=side>0?'start':side<0?'end':'middle';
    return out+'<text class="label" x="'+side+'" y="'+labelY+'" style="text-anchor:'+anchor+'">'+id+'</text>'+
      '<text class="label caption" x="'+side+'" y="'+(labelY+22)+'" style="text-anchor:'+anchor+'">'+config[type].name+'</text></g>';
  }
  if(type==='led')out+='<circle class="ledHalo" r="33" fill="#ff644c" opacity="0" pointer-events="none"/>';
  out+='<g transform="rotate('+rot+')"><rect x="'+(-w/2)+'" y="'+(type==='ground'?-9:-h/2)+'" width="'+w+'" height="'+h+'" rx="7" fill="'+(isSel?'#51e1ba12':'transparent')+'" stroke="'+(isSel?'#51e1baa8':'none')+'" stroke-width="1.4"/>';
  out+='<g class="electronic">'+(Devices.get(p)?DeviceArt.symbol(p):shape(type,p.closed,rot)).replace('class="upright"','transform="rotate('+(-rot)+')"')+'</g></g>';
  if(!special){
    const val=gauge(p)?gaugeValue(p):type==='square'&&p.offset===p.value?'0–'+fmt(p.value*2,'V'):
      config[type].unit?fmt(p.value,config[type].unit):Devices.get(p)?({fuse:()=>fmt(p.hold,'A'),pptc:()=>'PTC '+fmt(p.hold,'A'),ntc:()=>p.temp+' °C',ldr:()=>p.lux+' lx',pot:()=>p.tap+'%',eload:()=>p.style===1?fmt(p.ohms,'Ω'):fmt(p.iset,'A'),tvs:()=>fmt(p.vz,'V'),zener:()=>fmt(p.vz,'V'),schottky:()=>fmt(p.vf,'V')})[type]?.()||'':type==='switch'?(p.closed?'闭合':'断开'):'';
    const anchor=vertical?(left?'end':'start'):'middle';
    const side=vertical?(left?-42:type==='led'&&rot===90?50:type==='lamp'||gauge(p)?41:32):0;
    const label=(txt,dy,sec=false)=>'<text '+(sec&&gauge(p)?'data-gauge="'+id+'" ':'')+'class="label'+(sec?' caption':'')+'" x="'+side+'" y="'+dy+'" style="text-anchor:'+anchor+'">'+esc(txt)+'</text>';
    out+=label(id,vertical?(ac?-17:val?-5:5):-(h/2+10));
    if(val)out+=label(val,vertical?(ac?5:17):type==='pot'?h/2+56:h/2+20,true);
    if(ac)out+=label(fmt(p.freq,'Hz')+(type==='square'?' · '+p.duty+'%':''),vertical?26:h/2+41,true);
    if(type==='sine'||type==='square'||gauge(p)){
      out+='<g transform="rotate('+rot+')" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M-40 -11h9m-4.5 -4.5v9"/><path transform="translate(36 -11) rotate('+(-rot)+')" d="M-4 0h8"/></g>';
    }
  }
  return out+'</g>';
}
/* Probe tags reserve space for symbols, pin labels, other channels and floating tools. */
let badgeFrame=0;
function queueBadges(){
 if(badgeFrame)return;
 badgeFrame=requestAnimationFrame(()=>{badgeFrame=0;positionBadges()});
}
function positionBadges(){
 if(!svg.clientWidth||!svg.clientHeight)return;
 const zoomFactor=scaleFit*zoom;
 const line=Math.min(29,Math.max(22,15/zoomFactor));
 for(const part of all('.device',svg)){
   const labels=all(':scope > text.label',part);
   if(labels.length<2||!labels[0].getAttribute('style')?.includes('text-anchor:')||labels[0].style.textAnchor==='middle')continue;
   if(!labels[0].hasAttribute('data-ly')){
     const mean=labels.reduce((sum,l)=>sum+Number(l.getAttribute('y')),0)/labels.length;
     labels[0].dataset.ly=mean;
   }
   const mean=Number(labels[0].dataset.ly);
   labels.forEach((el,j)=>el.setAttribute('y',mean+line*(j-(labels.length-1)/2)));
 }
 const probes=all('#pins .probe',svg);if(!probes.length)return;
 const boardBox=svg.getBoundingClientRect();
 const obstacles=all('#symbols .electronic,#symbols .label,#pins .core,#symbols .pinLabel',svg)
    .concat(all('#tools,#zoomBar,#displayBar,#notice,.floatBar',board))
    .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
 const wires=[];
 for(const path of paths)for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j];
   wires.push({left:origin.x+Math.min(a.x,b.x)*zoomFactor,right:origin.x+Math.max(a.x,b.x)*zoomFactor,
    top:origin.y+Math.min(a.y,b.y)*zoomFactor,bottom:origin.y+Math.max(a.y,b.y)*zoomFactor});
 }
 const intersect=(a,b,pad)=>Math.max(0,Math.min(a.right,b.right+pad)-Math.max(a.left,b.left-pad))*Math.max(0,Math.min(a.bottom,b.bottom+pad)-Math.max(a.top,b.top-pad));
 for(const probe of probes){
   const root=probe.firstElementChild,path=root.querySelector('path'),tag=root.querySelector('g');
   if(!tag||!path)continue;
   const matrix=root.getScreenCTM();if(!matrix)continue;
   const scale=Math.hypot(matrix.a,matrix.b),cx=matrix.e,cy=matrix.f;
   if(!scale)continue;
   const offsets=[[0,-34],[-48,0],[48,0],[0,34],[-42,-33],[42,-33],[-42,33],[42,33],[-68,0],[68,0],
     [-68,-25],[68,-25],[68,25],[-68,25],[0,-60],[0,60],[-34,-60],[34,-60],[-34,60],[34,60],[-87,0],[87,0],[-85,-46],[85,-46],[-85,46],[85,46]];
   let best=Infinity,pick;
   for(const [dx,dy] of offsets){
     const x=cx+dx*scale,y=cy+dy*scale;
     const rect={left:x-25*scale,right:x+25*scale,top:y-12*scale,bottom:y+12*scale};
     let score=Math.hypot(dx,dy)+Math.abs(dx)*.12+(dy>0?4:0);
     if(rect.top<boardBox.top+3||rect.bottom>boardBox.bottom-3||rect.left<boardBox.left+3||rect.right>boardBox.right-3)score+=1e6;
     for(const b of obstacles)score+=intersect(rect,b,4)*4;
     for(const b of wires)score+=intersect(rect,b,1.5)*.3;
     if(score<best){best=score;pick={dx,dy,rect}}
   }
   if(!pick)continue;
   const {dx,dy,rect}=pick;tag.setAttribute('transform','translate('+dx+' '+dy+')');
   path.setAttribute('d','M0 0L'+dx+' '+dy);obstacles.push(rect);
 }
}
function probe(p,idx,both){
  const gate=doc.channels[idx].mode==='vgs',c=colors[idx],ref=p.id+(gate?':2':':0'),start=endpoint(ref),vert=start.axis==='v';
  if(mos(p)){
    const samePin=both&&gate===(doc.channels[1-idx].mode==='vgs');
    const k=p.rot/90,cos=[1,0,-1,0][k],sin=[0,1,0,-1][k];
    const dx=gate?-24:60,dy=samePin?(idx?29:-29):gate?(p.type==='pmos'?33:-33):0;
    const tx=dx*cos-dy*sin,ty=dx*sin+dy*cos;
    return '<g class="probe" transform="translate('+start.x+' '+start.y+')" color="'+c+'"><g>'+
      '<path d="M0 0L'+tx+' '+ty+'" stroke="currentColor" stroke-width="2"/><circle r="6.2" fill="currentColor" stroke="#10151b" stroke-width="1.5"/>'+
      '<g transform="translate('+tx+' '+ty+')"><rect x="-25" y="-12" width="50" height="24" rx="6" stroke="currentColor" stroke-opacity=".5" fill="'+(idx?'#382d20':'#153831')+'"/><text text-anchor="middle" y="5" font-family="Consolas,monospace" font-size="14.5" font-weight="bold" fill="currentColor">CH'+(idx+1)+'</text></g></g></g>';
  }
  const n=doc.wires.findIndex(w=>w.from===ref||w.to===ref);
  let at=start;
  if(n>=0&&vert&&!host){
    const line=paths[n],next=doc.wires[n].from===ref?line[1]:line.at(-2);
    if(next&&next.x===start.x && (next.y-start.y)*(start.y-p.y)>0&&Math.abs(next.y-start.y)<=100)at=next;
  }
  const d=vert&&start.y>p.y?1:-1;
  const pos=both?(idx===0?-31:31):0;
  return '<g class="probe" transform="translate('+at.x+' '+at.y+')" color="'+c+'"><g><path d="M0 0L'+pos+' '+(d*21)+'" stroke="currentColor" stroke-width="2"/><circle r="6.2" fill="currentColor" stroke="#10151b" stroke-width="1.5"/><g transform="translate('+pos+' '+(d*33)+')"><rect x="-25" y="-12" width="50" height="24" rx="6" stroke="currentColor" stroke-opacity=".5" fill="'+(idx?'#382d20':'#153831')+'"/><text text-anchor="middle" y="5" font-family="Consolas,monospace" font-size="14.5" font-weight="bold" fill="currentColor">CH'+(idx+1)+'</text></g></g></g>';
}
function render(){
  paths=doc.wires.map(w=>route(endpoint(w.from),endpoint(w.to),w.via));
  $('lines').innerHTML=paths.map((pts,i)=>'<g data-wire="'+i+'" class="conductor'+(selWire===i?' chosen':'')+'" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+pathD(pts)+'" stroke="transparent" stroke-width="17"/><path d="'+pathD(pts)+'" stroke="currentColor" stroke-width="3"/></g>').join('');
  $('symbols').innerHTML=doc.parts.map(p=>drawPart(p,picked(p.id))).join('');
  const used=new Map();
  for(const {from,to} of doc.wires)for(const pin of [from,to])used.set(pin,(used.get(pin)||0)+1);
  $('pins').innerHTML=refs().map(ref=>{
    const pt=endpoint(ref),p=getPart(idOf(ref));
    return '<g data-pin="'+ref+'" transform="translate('+pt.x+' '+pt.y+')" class="terminal'+(!used.has(ref)?' open':'')+(picked(p.id)?' chosen':'')+'">'+
      '<title>'+ref+(Devices.get(p)?' '+Devices.get(p).ports[+split(ref)[1]].label:one(p)?'':mos(p)?[' D 漏极',' S 源极',' G 栅极'][+split(ref)[1]]:ref.endsWith(':0')?' 正参考端':' 负参考端')+'</title>'+
      ((p.type==='ground'&&used.has(ref))||used.get(ref)>1?'<circle r="5.2" fill="#c3d2e4"/>':'')+
      '<circle class="hit" r="13"/><circle class="core" r="5.2"/></g>';
  }).join('')+doc.channels.map((c,i)=>c.show&&getPart(c.id)?probe(getPart(c.id),i,c.id===doc.channels[1-i].id&&doc.channels[1-i].show):'').join('');
  flowPaths();animateFlow(0);queueBadges();
}
// Recover wire currents using KCL on a spanning tree of each electrical net.
function flowPaths(){
  const links=new Map(),seen=new Set();
  const add=(a,b,i)=>{if(!links.has(a))links.set(a,[]);links.get(a).push([b,i])};
  doc.wires.forEach(({from,to},i)=>{add(from,to,i);add(to,from,i)});
  const next=paths.map((pts,i)=>({phase:flows[i]?.phase||0,coeff:[],pts}));
  function branch(a){
    seen.add(a);
    const coeff=[[idOf(a),1,+split(a)[1]]];
    for(const [b,i] of links.get(a)||[]){
      if(seen.has(b))continue;
      const sub=branch(b);
      next[i].coeff=sub.map(([id,s,k])=>[id,s*(a===doc.wires[i].from?1:-1),k]);
      coeff.push(...sub);
    }
    return coeff;
  }
  const keys=[...links.keys()].sort((a,b)=>Number(getPart(idOf(b)).type==='ground')-Number(getPart(idOf(a)).type==='ground'));
  keys.forEach(a=>{if(!seen.has(a))branch(a)});
  flows=next;
  $('flow').innerHTML=paths.map(pts=>'<path stroke="#56e6bc" stroke-width="5.1" stroke-linecap="round" fill="none" stroke-dasharray=".3 42" d="'+pathD(pts)+'"/>').join('');
  flows.forEach((f,i)=>f.el=$('flow').children[i]);
}
function animateFlow(ms){
  const data=samples.at(-1)?.readings;
  $('flow').style.display=data&&flowOn?'':'none';
  if(data&&flowOn)for(const f of flows){
    const a=f.coeff.reduce((v,[id,s,k])=>v+(data[id]?.currents?.[k]??(data[id]?.i||0)*(k===0?1:k===1?-1:0))*s,0);
    if(Math.abs(a)<1e-10){f.el.style.opacity=0;continue}
    f.phase=(f.phase-ms*Math.sign(a)*Math.min(.145,.023+Math.log1p(Math.abs(a)*1200)*.045))%42.3;
    f.el.style.opacity=.95;f.el.setAttribute('stroke-dashoffset',f.phase);
  }
  for(const el of all('#symbols .device[data-type=nmos],#symbols .device[data-type=pmos]')){
    const op=data?.[el.dataset.part],state=op?.mode||'';
    if(el.dataset.state!==state)el.dataset.state=state;
  }
  for(const el of all('#symbols .device[data-type=led],#symbols .device[data-type=lamp]')){
    const ident=el.dataset.part,mean=ledMeans.get(ident),amps=mean??Math.abs(data?.[ident]?.i||0),lit=amps>1e-5;
    if(el.dataset.type==='led'){
      const light=lit?Math.min(1,Math.sqrt(amps/.015)):0;
      el.style.setProperty('--ledLight',light.toFixed(3));
    }
    if(el.classList.contains('hot')!==lit)el.classList.toggle('hot',lit);
    if(ident===selected&&$('portrait')&&$('portrait').dataset.lit!==String(lit)){
      $('portrait').dataset.lit=String(lit);$('portrait').innerHTML=partPortrait({...part(),lit});
    }
  }
}
function refresh(needFit=false,rebuild=true){
  document.title=doc.name+' · PulseLab 电路仿真实验室';
  $('projectTitle').textContent=doc.name;
  $('stats').textContent=doc.parts.filter(p=>p.type!=='junction').length+' 个元件　'+doc.wires.length+' 条导线';
  if(needFit)fit(true);
  if(!getPart(selected))selected='';
  props();channels();render();toolState();
  if(rebuild)restart();else {readMeter();Scope.draw(doc,samples);state()}
}
function toolState(){
  svg.dataset.tool=adding?'add':drawing?'wire':tool;
  const active={cursor:svg.dataset.tool==='cursor',hand:tool==='hand',wire:svg.dataset.tool==='wire',grid:gridOn,flow:flowOn};
  const solo=!multi.size&&(!part()||part().type==='junction');
  const disabled={undo:!timeline.length&&!drawing?.via.length,redo:!future.length,rotate:!adding&&solo,copy:solo,trash:!part()&&selWire<0};
  all('.float [data-act]').forEach(b=>{
    const a=b.dataset.act;
    if(a in active){b.classList.toggle('active',active[a]);b.setAttribute('aria-pressed',active[a])}
    if(a in disabled)b.disabled=disabled[a];
  });
  all('.tile').forEach(b=>b.classList.toggle('active',adding===b.dataset.tile));
  $('dots').style.display=gridOn?'':'none';updateNotice();
}
function flip(p){
  p.closed=!p.closed;
  const previous=samples.at(-1);
  if(!sim||!previous){change();return}
  try{
    sim=CircuitEngine.create(doc,previous);
    advance(1);meterFrom=samples.at(-1).time;
    change(false,false);
  }catch{change()}
}
function cancel(){
  if(drag?.kind==='move')drag.group.restore();
  all('.terminal.near').forEach(t=>t.classList.remove('near'));
  tool='cursor';drawing=null;drag=null;adding='';hover=null;svg.classList.remove('dragging');$('preview').innerHTML='';
  menu.hidden=true;toolState();
}
function place(type,pt,original=null,angle=defaultAngle(type)){
  if(doc.parts.length>=120){notify('已达到 120 个元件的上限');return}
  if(doc.parts.some(p=>same(p,pt))){notify('此处已有元件，请换个位置');return}
  const id=newId(type);
  const p=original?{...original,id,...pt}:make(type,id,pt.x,pt.y,angle);
  doc.parts.push(p);multi.clear();selected=id;selWire=-1;
  wireOnDrop(p);
  if(!one(p)){
    const free=doc.channels.find(c=>!c.id);
    if(free){free.id=id;free.show=true;free.mode=type==='ammeter'?'i':'v'}
  }
  if(innerWidth>940){showInfo=true;panels()}
  change();
}
function rotate(){
  if(multi.size)return rotateGroup();
  const p=part();if(!p||p.type==='junction')return;
  p.rot=(p.rot+90)%360;change(false,false);
}
function duplicate(){
  if(multi.size)return duplicateGroup();
  const p=part();if(!p||p.type==='junction')return;
  let pt={x:p.x+40,y:p.y+100};
  while(doc.parts.some(a=>a.x===pt.x&&a.y===pt.y))pt.x+=40;
  place(p.type,pt,p);
}
function remove(){
  if(part()){
    const ids=pickedIds();
    doc.parts=doc.parts.filter(p=>!ids.has(p.id));
    doc.wires=doc.wires.filter(w=>!ids.has(idOf(w.from))&&!ids.has(idOf(w.to)));
    doc.channels.forEach(c=>{if(ids.has(c.id)){c.id='';c.mode='v'}});
  }else if(selWire>=0)doc.wires.splice(selWire,1);else return;
  multi.clear();selected='';selWire=-1;change();
}
function renamePart(p){
  promptText('修改元件编号',p.id,name=>{
    if(!validId(name)||getPart(name)&&p.id!==name)return '请使用字母开头的唯一编号，最长 12 位，可用数字、_ 或 -';
    const old=p.id;
    for(const w of doc.wires)for(const k of ['from','to'])if(idOf(w[k])===old)w[k]=name+':'+split(w[k])[1];
    doc.channels.forEach(c=>{if(c.id===old)c.id=name});selected=p.id=name;change();
  });
}

// Connections are staged until both ends have been confirmed. Cancelling a wire
// from the middle of another wire never leaves a stray junction in the project.
const xy=p=>({x:p.x,y:p.y}), same=(a,b)=>a.x===b.x&&a.y===b.y;
const insideCanvas=(x,y)=>{
  const r=svg.getBoundingClientRect();
  return x>=r.left&&y>=r.top&&x<r.right&&y<r.bottom;
};
const snapPt=p=>({x:clamp(grid(p.x),-100000,100000),y:clamp(grid(p.y),-100000,100000)});
function findAnchor(pt,allowWire=true,touch=false){
  const f=zoom*scaleFit;
  let nearest, distance=Math.max(12,(touch?21:10)/f);
  for(const ref of refs()){
    const q=endpoint(ref),d=Math.hypot(q.x-pt.x,q.y-pt.y);
    if(d<=distance){distance=d;nearest={ref,point:q}}
  }
  if(nearest||!allowWire)return nearest;
  distance=Math.max(7,(touch?14:7)/f);
  paths.forEach((pts,line)=>{
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i];
      const project=v=>({x:clamp(v.x,Math.min(a.x,b.x),Math.max(a.x,b.x)),y:clamp(v.y,Math.min(a.y,b.y),Math.max(a.y,b.y))});
      const q=project(pt),d=Math.hypot(q.x-pt.x,q.y-pt.y);
      if(d>distance)continue;
      distance=d;
      const point=project(snapPt(pt)),w=doc.wires[line];
      const ref=same(point,pts[0])?w.from:same(point,pts.at(-1))?w.to:'';
      nearest=ref?{ref,point:endpoint(ref)}:{line,point,segment:i};
    }
  });
  return nearest;
}
function attach(target){
  if(target.ref)return target.ref;
  const {line,point,segment}=target,w=doc.wires[line],pts=paths[line];
  const id=newId('junction'),ref=id+':0';
  doc.parts.push(make('junction',id,point.x,point.y));
  const a=pts.slice(1,segment).filter(p=>!same(p,point)).map(xy);
  const b=pts.slice(segment,-1).filter(p=>!same(p,point)).map(xy);
  doc.wires[line]=wire(w.from,ref,a);
  doc.wires.push(wire(ref,w.to,b));
  return ref;
}
function connected(a,b){
  if(a===b)return true;
  const net=new Set([a]);
  let initial;
  do{
    initial=net.size;
    for(const w of doc.wires){
      if(net.has(w.from))net.add(w.to);
      else if(net.has(w.to))net.add(w.from);
    }
  }while(initial!==net.size);
  return net.has(b);
}
function finishWire(end){
  const {start,via}=drawing,from=start.ref||doc.wires[start.line].from,to=end.ref||doc.wires[end.line].from;
  if(connected(from,to)){notify('两点已经相连');resetWire();return}
  const n=Number(!start.ref)+Number(!end.ref);
  if(doc.wires.length+n>=360||doc.parts.length+n>120){notify('已达到工程容量上限');resetWire();return}
  if([start,end].some(a=>!a.ref&&paths[a.line].length>80)){notify('此导线转折过多，请先自动布线');resetWire();return}
  const a=attach(start),b=attach(end);
  doc.wires.push(wire(a,b,via));
  resetWire();multi.clear();selected='';selWire=-1;
  change();
}
function resetWire(){
  drag=null;drawing=null;hover=null;$('preview').innerHTML='';
  all('.terminal.near').forEach(t=>t.classList.remove('near'));
  toolState();
}
function startWire(start,e){
  drawing={start,via:[]};drag={kind:'link',sx:e.clientX,sy:e.clientY};
  toolState();drawGhost(e);
}
function moreWire(e){
  const pt=worldPos(e.clientX,e.clientY),anchor=findAnchor(pt,true,e.pointerType==='touch');
  if(anchor){finishWire(anchor);return}
  const last=drawing.via.at(-1)||drawing.start.point;
  const point=snapPt(pt);
  if(!same(last,point)){
    if(drawing.via.length>=36){notify('请连接终点，或按退格键删除转折');return}
    drawing.via.push(point);
  }
  drawGhost(e);
}
const defaultAngle=type=>['dc','sine','square','current','lamp','led','voltmeter','generator','dmm','eload','ntc','ldr'].includes(type)?90:0;
let addAngle=0;
function drawGhost(e){
  const pt=worldPos(e.clientX,e.clientY),point=snapPt(pt),touch=e.pointerType==='touch';
  let html='';
  if(drawing||tool==='wire'){
    const a=findAnchor(pt,true,touch);
    if(hover!==a?.ref){
      all('.terminal.near').forEach(t=>t.classList.remove('near'));
      hover=a?.ref;
      if(hover)$('pins').querySelector('[data-pin="'+hover+'"]')?.classList.add('near');
    }
    const target=a?.point||point;
    if(drawing){
      const pts=route(drawing.start.point,target,drawing.via);
      html='<path d="'+pathD(pts)+'" fill="none" stroke="#51e1ba" stroke-width="2.7" stroke-linejoin="round" stroke-dasharray="8 4"/>'+
        [drawing.start.point,...drawing.via].map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#51e1ba"/>').join('');
    }
    if(a||drawing)html+='<circle cx="'+target.x+'" cy="'+target.y+'" r="7" fill="#51e1ba35" stroke="#51e1ba" stroke-width="2"/>';
  }else{
    const type=drag?.kind==='palette'?drag.type:adding;
    if(type){
      const p=make(type,newId(type),point.x,point.y,adding?addAngle:defaultAngle(type));
      html='<g opacity=".74">'+drawPart(p,true)+'</g>';
    }
  }
  $('preview').innerHTML=html;
}
function segmentUnder(points,exclude=''){
  const on=(a,b,p)=>(p.x-a.x)*(p.x-b.x)<=0&&(p.y-a.y)*(p.y-b.y)<=0;
  for(let line=doc.wires.length-1;line>=0;line--){
    const w=doc.wires[line];
    if(idOf(w.from)===exclude||idOf(w.to)===exclude)continue;
    const pts=route(endpoint(w.from),endpoint(w.to),w.via);
    if(pts.length>80)continue;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i];
      if(same(a,b)||!points.every(pt=>on(a,b,pt)))continue;
      return {line,w,a,b,before:pts.slice(1,i).map(xy),after:pts.slice(i,-1).map(xy)};
    }
  }
}
function wireOnDrop(p){
  let joined=0,inserted=false;
  const others=refs().filter(ref=>idOf(ref)!==p.id);
  const linked=n=>doc.wires.some(w=>w.from===p.id+':'+n||w.to===p.id+':'+n);
  // Insert a device into a straight run, without a wire bypassing the new part.
  if(!one(p)&&!['voltmeter','dmm','eload'].includes(p.type)&&(!Devices.get(p)||pins(p).length===2)&&!linked(0)&&!linked(1)&&doc.wires.length<360){
    const a=port(p,0),b=port(p,1),hit=segmentUnder([a,b],p.id);
    if(hit){
      const {line,w,before,after}=hit;
      const first=Math.hypot(a.x-hit.a.x,a.y-hit.a.y)<Math.hypot(b.x-hit.a.x,b.y-hit.a.y)?0:1;
      doc.wires[line]=wire(w.from,p.id+':'+first,before);
      doc.wires.push(wire(p.id+':'+(1-first),w.to,after));
      joined=2;inserted=true;
    }
  }
  for(const n of pins(p)){
    const ref=p.id+':'+n, a=port(p,n);
    if(linked(n)||doc.wires.length>=360)continue;
    const match=others.find(r=>same(endpoint(r),a));
    if(match&&!connected(ref,match)){doc.wires.push(wire(ref,match));joined++;continue}
    const hit=segmentUnder([a],p.id);
    if(hit){
      const {line,w,before,after}=hit;
      doc.wires[line]=wire(w.from,ref,before);
      doc.wires.push(wire(ref,w.to,after));
      joined++;
    }
  }
  if(joined)notify(inserted?'已将 '+p.id+' 串入导线':p.id+' 已吸附接线');
  return joined;
}
function unselectDrawers(){
  if(innerWidth<=940&&showInfo){showInfo=false;panels()}
  if(innerWidth<=760&&showLib){showLib=false;panels()}
}
const fingers=new Map();
let pinch=null;
function gesture(){
  const [a,b]=fingers.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
}
function fingerDown(e){
  if(e.pointerType!=='touch')return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(fingers.size===2){
    if(drag?.kind==='move')drag.group.restore();
    if(drag?.kind==='link')resetWire();
    drag=null;svg.classList.remove('dragging');render();
    const {x,y,d}=gesture();
    pinch={d,zoom,at:worldPos(x,y)};
  }
}
function fingerMove(e){
  if(!fingers.has(e.pointerId))return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!pinch||fingers.size<2)return;
  const {x,y,d}=gesture(),r=svg.getBoundingClientRect();
  zoom=clamp(pinch.zoom*d/pinch.d,.25,8);
  const f=zoom*scaleFit;
  pan={x:box.x-pinch.at.x+(x-r.x-r.width/2)/f,y:box.y-pinch.at.y+(y-r.y-r.height/2-12)/f};
  transform();
}
function fingerUp(e){
  fingers.delete(e.pointerId);
  if(fingers.size===0)pinch=null;
}
function pointerStart(e){
  if(e.button>1||!e.isPrimary||drag||pinch)return;
  if(!menu.hidden){menu.hidden=true;return}
  const x=e.clientX,y=e.clientY,pt=worldPos(x,y);
  unselectDrawers();svg.focus({preventScroll:true});
  const move={sx:x,sy:y};
  if(e.button===1||tool==='hand'){
    drag={kind:'pan',...move,old:{...pan}};svg.classList.add('dragging');e.preventDefault();return;
  }
  if(adding){
    const type=adding,angle=addAngle;cancel();place(type,snapPt(pt),null,angle);return;
  }
  if(drawing){moreWire(e);return}
  const touch=e.pointerType==='touch',direct=e.target.closest('[data-pin]')?.dataset.pin;
  const partId=e.target.closest('[data-part]')?.dataset.part||(direct&&idOf(direct));
  if((e.ctrlKey||e.metaKey||e.shiftKey)&&tool==='cursor'){
    const ids=pickedIds();
    if(partId){
      if(ids.has(partId))ids.delete(partId);else ids.add(partId);
      chooseGroup(ids);
    }else drag={kind:'box',...move,pt,ids:e.shiftKey?new Set():ids};
    return;
  }
  // Touching a symbol in cursor mode should not snap to a nearby pin.
  // Direct hits on terminals and the explicit wire tool still take priority.
  const snap=!(touch&&tool==='cursor'&&partId);
  const pin=direct?{ref:direct,point:endpoint(direct)}:snap?findAnchor(pt,tool==='wire',touch):null;
  if(pin && !(e.altKey&&pin.ref)){
    startWire(pin,e);return;
  }
  if(tool==='wire'){notify('请从元件端点或已有导线起笔');return}
  if(partId){
    const ids=multi.has(partId)?pickedIds():new Set([partId]);
    drag={kind:'move',...move,id:partId,group:capturePositions(ids),ids};
    return;
  }
  const w=e.target.closest('[data-wire]');
  if(w){choose('',+w.dataset.wire);return}
  drag={kind:'pan',...move,old:{...pan},deselect:true};
}
function pointerMove(e){
  if(!e.isPrimary||pinch)return;
  const x=e.clientX,y=e.clientY;
  if(!drag){
    if(drawing||adding||tool==='wire'){
      if(insideCanvas(x,y))drawGhost(e);else $('preview').innerHTML='';
    }
    return;
  }
  const dx=x-drag.sx,dy=y-drag.sy,f=scaleFit*zoom;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  lastTap=null;
  drag.moved=true;
  if(drag.kind==='move'){
    svg.classList.add('dragging');
    const tx=grid(dx/f),ty=grid(dy/f);
    if(tx!==drag.tx||ty!==drag.ty){
      drag.tx=tx;drag.ty=ty;drag.group.translate(tx,ty);
      selected=drag.id;selWire=-1;multi=drag.ids.size>1?drag.ids:new Set();render();
    }
  }else if(drag.kind==='box'){
    const a=drag.pt,b=worldPos(x,y);
    const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y);
    drag.inBox=doc.parts.filter(p=>p.x>=x0&&p.y>=y0&&p.x<=x1&&p.y<=y1).map(p=>p.id);
    $('preview').innerHTML='<rect x="'+x0+'" y="'+y0+'" width="'+(x1-x0)+'" height="'+(y1-y0)+'" fill="#51e1ba18" stroke="#51e1ba" stroke-width="1.4" stroke-dasharray="7 4"/>';
  }else if(drag.kind==='pan'){
    svg.classList.add('dragging');
    pan={x:drag.old.x+dx/f,y:drag.old.y+dy/f};transform();
  }else if(drag.kind==='palette'||drag.kind==='link'){
    if(insideCanvas(x,y))drawGhost(e);else $('preview').innerHTML='';
  }
}
let lastTap=null;
function pointerEnd(e){
  if(!drag||!e.isPrimary)return;
  const d=drag;drag=null;svg.classList.remove('dragging');
  const {clientX:x,clientY:y}=e;
  if(d.kind==='link'){
    if(d.moved&&drawing){
      if(insideCanvas(x,y))moreWire(e);else resetWire();
    }
  }else if(d.kind==='box'){
    $('preview').innerHTML='';
    chooseGroup(new Set([...d.ids,...d.inBox||[]]));
  }else if(d.kind==='move'){
    const p=getPart(d.id);
    if(!p)return;
    if(!d.moved){
      if(p.type==='switch'){multi.clear();selected=d.id;selWire=-1;flip(p)}
      else{
        const double=lastTap?.id===d.id&&e.timeStamp-lastTap.time<480&&Math.hypot(lastTap.x-x,lastTap.y-y)<8;
        choose(d.id);
        lastTap=double?null:{id:d.id,time:e.timeStamp,x,y};
        if(double)editSelected();
      }
    }else{
      const joined=d.group.check()&&!multi.size&&wireOnDrop(p);
      selected=p.id;selWire=-1;change(false,!!joined);
    }
  }else if(d.kind==='pan'){
    if(!d.moved&&d.deselect)choose('',-1,false);
  }else if(d.kind==='palette'){
    $('preview').innerHTML='';
    if(!d.moved)startAdd(d.type);
    else if(insideCanvas(x,y)&&!e.target.closest('.float')){
      unselectDrawers();place(d.type,snapPt(worldPos(x,y)));
    }
  }
}
function editSelected(){
  if(!part())return;
  showInfo=true;panels();
  const input=$('properties').querySelector('input');
  if(input){input.focus();input.select()}
}
function contextMenu(e){
  e.preventDefault();
  if(adding||drawing){cancel();return}
  const direct=e.target.closest('[data-pin]')?.dataset.pin;
  const id=e.target.closest('[data-part]')?.dataset.part||(direct&&idOf(direct));
  const line=e.target.closest('[data-wire]')?.dataset.wire;
  const list=[];
  if(id&&multi.has(id)){
    list.push({name:'已选 '+multi.size+' 项',heading:true},{name:'旋转 90°',icon:'rotate',run:rotate},{name:'复制',icon:'copy',run:duplicate},{name:'删除',icon:'trash',run:remove});
  }else if(id){
    choose(id,-1,false);
    const p=part();
    list.push({name:config[p.type].name+' '+p.id,heading:true},{name:'编辑属性',icon:'sliders',run:editSelected});
    if(direct&&doc.wires.some(w=>w.from===direct||w.to===direct)){
      list.push({name:'断开此端接线',icon:'wire',run:()=>{
        doc.wires=doc.wires.filter(w=>w.from!==direct&&w.to!==direct);change();
      }});
    }
    if(p.type==='switch')list.push({name:p.closed?'断开开关':'闭合开关',icon:'bolt',run:()=>flip(p)});
    if(!one(p))for(const i of [0,1]){
      const pinMode=mos(p)&&direct?(direct.endsWith(':2')?'vgs':'v'):'';
      const mode=pinMode||(gauge(p)?p.type==='ammeter'?'i':'v':doc.channels[i].mode);
      list.push({name:(pinMode?pinMode.toUpperCase()+' ':'')+'接入 CH'+(i+1),icon:'scope',run:()=>setChannel(i,{id,show:true,mode})});
    }
    if(p.type!=='junction')list.push('-', {name:'旋转 90°',icon:'rotate',run:rotate},{name:'复制',icon:'copy',run:duplicate});
    list.push({name:'删除',icon:'trash',run:remove});
  }else if(line!==undefined){
    const i=+line;choose('',i,false);
    const anchor=findAnchor(worldPos(e.clientX,e.clientY));
    if(anchor&&!anchor.ref&&anchor.line===i)list.push({name:'从此处分支',icon:'wire',run:()=>{drawing={start:anchor,via:[]};toolState();drawGhost(e)}});
    list.push({name:'自动布线',icon:'wire',run:()=>act('straight')},{name:'删除导线',icon:'trash',run:remove});
  }else{
    list.push({name:'适应画布',icon:'fit',run:()=>fit(true)},{name:'示例电路',icon:'layers',run:openExamples},{name:'使用帮助',icon:'help',run:help});
  }
  popup({x:e.clientX,y:e.clientY},list);
}


// Project, examples, context menus and local file operations.
function popup(anchor,items,align='start'){
  const rect=anchor.getBoundingClientRect?.()||{left:anchor.x,right:anchor.x,top:anchor.y,bottom:anchor.y};
  menu.innerHTML=items.map((item,i)=>item==='-'?'<hr>':item.heading?'<span class="heading">'+esc(item.name)+'</span>':
    '<button data-item="'+i+'" class="'+(item.active?'selected':'')+'" '+(item.disabled?'disabled':'')+'>'+
    (item.icon?ico(item.icon,17):'')+'<span>'+esc(item.name)+'</span>'+(item.key?'<div class="spacer"></div><small>'+esc(item.key)+'</small>':'')+(item.active?'<div class="spacer"></div>'+ico('check',15):'')+'</button>').join('');
  menu.hidden=false;
  menu.style.left='0px';menu.style.top='0px';
  const w=menu.offsetWidth,h=menu.offsetHeight;
  const left=align==='end'?rect.right-w:rect.left;
  const top=rect.bottom+6+h<innerHeight-6?rect.bottom+6:rect.top-6-h;
  menu.style.left=clamp(left,6,innerWidth-w-6)+'px';
  menu.style.top=clamp(top,6,innerHeight-h-6)+'px';
  all('[data-item]',menu).forEach(b=>b.onclick=()=>{
    menu.hidden=true;
    items[+b.dataset.item].run();
  });
  menu.querySelector('.selected')?.scrollIntoView({block:'nearest'});
}
function dialog(title,html,wide=false){
  menu.hidden=true;
  if(modal.open)modal.close();
  modal.classList.toggle('wide',wide);
  modal.innerHTML='<div class="row"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="icon" aria-label="关闭" data-close>'+ico('close')+'</button></div>'+html;
  modal.setAttribute('aria-labelledby','dialogTitle');
  all('[data-close]',modal).forEach(b=>b.onclick=()=>modal.close());
  modal.showModal();
}
function promptText(title,initial,accept,max=48){
  dialog(title,'<form><input maxlength="'+max+'" required aria-label="'+esc(title)+'" autocomplete="off" value="'+esc(initial)+'"><p role="alert" class="invalid"></p><div class="row"><button type="button" data-close>取消</button><button type="submit" class="primary">确定</button></div></form>');
  const input=modal.querySelector('input');input.focus();input.select();
  modal.querySelector('form').onsubmit=e=>{
    e.preventDefault();const value=input.value.trim();
    const message=value?accept(value):'内容不能为空';
    if(message){modal.querySelector('p').textContent=message;return}
    modal.close();
  };
}
function openExamples(onlyMOS=false){
  if(host&&!onlyMOS){host.showExamples();return}
  const ids=onlyMOS?mosExamples:[...mosExamples,...examples.map((_,i)=>i).filter(i=>!mosExamples.includes(i))];
  dialog(onlyMOS?'MOS 实验':'示例电路','<div class="exampleList">'+ids.map(i=>
    '<button data-example="'+i+'"><span>'+tile(exampleIcons[i])+'</span><div><strong>'+examples[i][0]+'</strong><small>'+examples[i][1]+'</small></div>'+ico('right',16)+'</button>').join('')+'</div><p class="hint">打开示例后，可按 Ctrl + Z 回到当前电路。</p>',true);
  all('[data-example]',modal).forEach(b=>b.onclick=()=>{
    modal.close();loadDoc(example(+b.dataset.example));
  });
}
function openRecent(){
  const list=recent();
  dialog('最近电路','<div class="exampleList recentList">'+list.map(({data,date},i)=>
    '<button data-restore="'+i+'"><span>'+ico('file',21)+'</span><div><strong>'+esc(data.name)+'</strong><small>'+
    new Date(date).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+
    '　'+data.parts.filter(p=>p.type!=='junction').length+' 个元件 · '+data.wires.length+' 条导线</small></div>'+ico('right',16)+'</button>').join('')+
    '</div><p class="hint">切换电路时自动保留最近 8 份记录，存放在当前浏览器。要在其他设备使用，请导出 JSON 文件。</p>');
  all('[data-restore]',modal).forEach(b=>b.onclick=()=>{
    modal.close();loadDoc(list[+b.dataset.restore].data);
  });
}
function help(){
  const shortcuts=[['选择 / 平移 / 连线','V　H　W'],['加选或取消 / 框选','Ctrl+点击　Shift+拖动'],['全选 / 微调位置','Ctrl+A　方向键'],['运行或暂停 / 单步','空格　.'],['旋转 / 复制 / 删除','R　Ctrl+D　Del'],['撤销 / 重做','Ctrl+Z　Ctrl+Y'],['适应画布 / 搜索元件','F　/'],['保存工程 / 导入工程','Ctrl+S　Ctrl+O'],['取消连线 / 回退转折','Esc　退格'],['显示帮助','?']];
  dialog('PulseLab 使用帮助','<div class="instructions"><p><strong>搭建电路</strong>　从元件库拖入元件，或点选元件再点击画布。拖动元件可移动，双击可编辑，单击开关可切换通断。滚轮缩放，拖动空白区域可平移。</p>'+
    '<p><strong>连接导线</strong>　点击或拖动两个端点完成连接。途中点击空白处设置转折。选择连线工具，可从已有导线接出分支。交叉处有实心节点才导通。请将接地元件接入电路。</p>'+
    '<p><strong>MOS 管</strong>　在半导体栏打开「MOS 实验」。端点 D、S、G 分别为漏极、源极、栅极。NMOS 的 VGS 高于正阈值、PMOS 的 VGS 低于负阈值时，正向沟道开启。电流以 D → S 为正，橙色二极管表示体二极管正在导电。悬空栅极按 VGS = 0 V 计算。</p>'+
    '<p><strong>PWM 调光</strong>　选中方波电源，拖动占空比滑块，观察当前时间窗内 LED 的平均正向电流。亮度只是示意。MOS 采用简化的增强型模型，未考虑栅电荷、开关损耗和温度。</p>'+
    '<p><strong>读数与波形</strong>　电压表并联，电流表串联。通道设置可直接测量元件两端电压或支路电流。悬停查看波形读数。横轴满屏后以最新采样为 0，负数表示之前的时间。有效值和平均功率按当前时间窗计算。端点 0 是正参考端，电流从 0 流向 1 为正，功率为负表示供电。</p>'+
    '<p><strong>瞬态分析</strong>　1× 每秒播放两格。切换开关会保留储能和历史波形，测量值重新累计。改动参数、接线或时基后从零储能重新计算。点击复位可查看启动过程。</p>'+
    '<p><strong>频率响应</strong>　在线性电路中选择输入电压源和输出元件，点击图表读出增益和相位。点击半功率点后可以将对应频率应用到信号源。</p></div>'+
    shortcuts.map(([name,k])=>'<div class="shortcut">'+name+'<kbd>'+k+'</kbd></div>').join(''),true);
}
function projectMenu(){
  popup($('project'),[
    {name:'新建电路',icon:'plus',run:()=>promptText('新建电路','未命名电路',name=>{const d=example(-1);d.name=name;loadDoc(d)})},
    {name:'重命名',icon:'edit',run:()=>promptText('重命名工程',doc.name,name=>{doc.name=name;change(false,false)})},
    {name:'示例电路',icon:'layers',run:openExamples},{name:'频率响应',icon:'bode',run:openFrequency},
    {name:'最近电路',icon:'timer',run:openRecent,disabled:!recent().length},'-',
    {name:'导入工程',icon:'upload',key:'Ctrl+O',run:()=>$('file').click()},
    {name:'保存工程',icon:'download',key:'Ctrl+S',run:exportProject},'-',
    {name:'使用帮助',icon:'help',key:'?',run:help}
  ]);
}
function openFrequency(){
  cancel();
  Frequency.open(doc,{dialog,download,option,apply:(id,freq)=>{
    const p=getPart(id);
    if(source(p)){
      p.freq=freq;
      doc.base=.5/activeFrequency();
      change();notify('已将 '+id+' 频率设为 '+fmt(freq,'Hz'));
    }
  }});
}
function download(data,ext,type='text/plain;charset=utf-8'){
  const blob=data instanceof Blob?data:new Blob([data],{type});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=doc.name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_')+ext;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function exportProject(){download(JSON.stringify(doc,null,2),'.json','application/json;charset=utf-8')}
function exportCSV(){
  if(!samples.length)return notify('当前没有仿真数据');
  const visible=doc.channels.map((c,i)=>({...c,index:i+1})).filter(c=>c.show&&c.id&&!floating.includes(c.id));
  if(!visible.length)return notify('请先打开一个示波器通道');
  const rows=[['时间 (s)',...visible.map(c=>'CH'+c.index+' '+(mos(getPart(c.id))?channelLabel(c)+(c.mode==='i'?' (A)':' (V)'):c.id+(c.mode==='v'?' 电压 (V)':' 电流 (A)')))]];
  for(const {time,readings} of samples)rows.push([time,...visible.map(c=>readings[c.id][c.mode])]);
  download('\ufeff'+rows.map(r=>r.join(',')).join('\r\n'),' - 波形.csv','text/csv;charset=utf-8');
}
function exportSVG(){
  const g=$('world').cloneNode(true);
  g.removeAttribute('transform');
  g.querySelector('#testOverlay')?.remove();g.querySelector('#preview').remove();g.querySelector('#flow').remove();
  g.querySelector('#symbols').innerHTML=doc.parts.map(p=>drawPart(p)).join('');
  all('.terminal .hit,.terminal .core,.device > g > rect:first-child,.conductor path[stroke="transparent"]',g).forEach(el=>el.remove());
  const b=bounds(),x=b.x-b.w/2,y=b.y-b.h/2-18,w=b.w,h=b.h+36;
  const style='<style>svg{font-family:"Segoe UI","Microsoft YaHei",sans-serif;color:#cedbe7;--surface:#10151b}.conductor{color:#9bb0c6}.electronic{stroke:currentColor;stroke-width:3.3;fill:none;stroke-linejoin:round;stroke-linecap:round}.label{font-size:16px;text-anchor:middle;fill:#edf3fc;font-weight:600;stroke:#10151b;stroke-width:4;paint-order:stroke}.caption{font-size:15px;font-weight:400;fill:#b0bfd1}</style>';
  const image='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+[x,y,w,h].join(' ')+'" width="'+(w*2)+'" height="'+(h*2)+'"><title>'+esc(doc.name)+'</title>'+style+'<rect x="'+x+'" y="'+y+'" width="100%" height="100%" fill="#10151b"/>'+new XMLSerializer().serializeToString(g)+'</svg>';
  download(image,' - 原理图.svg','image/svg+xml;charset=utf-8');
}
function exportScope(){
  if(!samples.length||!doc.channels.some(c=>c.show&&c.id&&!floating.includes(c.id)))return notify('请先打开有数据的示波器通道');
  const chart=$('chart'),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const dpr=devicePixelRatio||1,old=$('editor').className;
  if(old==='small')$('editor').className='';
  const w=chart.clientWidth,h=chart.clientHeight;
  Scope.draw(doc,samples);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round((h+70)*dpr);
  ctx.scale(dpr,dpr);ctx.fillStyle='#14191f';ctx.fillRect(0,0,w,h+70);
  ctx.fillStyle='#e8edf3';ctx.font='600 15px "Segoe UI","Microsoft YaHei",sans-serif';
  ctx.fillText(doc.name+'  /  示波器',15,23,w-30);
  ctx.font='13px Consolas,monospace';
  doc.channels.forEach((c,i)=>{
    if(!c.show||!c.id||floating.includes(c.id))return;
    ctx.fillStyle=colors[i];
    ctx.fillText('CH'+(i+1)+'   '+channelLabel(c),15+i*Math.min(190,w/2),45,w/2-20);
  });
  ctx.drawImage(chart,0,57,w,h);
  $('editor').className=old;
  canvas.toBlob(b=>b?download(b,' - 示波器.png'):notify('无法导出图片'));
}
function exportMenu(){
  popup($('export'),[
    {name:'工程文件 · JSON',icon:'file',run:exportProject},
    {name:'电路原理图 · SVG',icon:'image',run:exportSVG},
    {name:'示波器图片 · PNG',icon:'scope',run:exportScope,disabled:!samples.length},
    {name:'波形数据 · CSV',icon:'activity',run:exportCSV,disabled:!samples.length}
  ],'end');
}
async function importFile(file){
  if(!file)return;
  if(file.size>2e6){notify('工程文件过大，最大 2 MB');$('file').value='';return}
  try{
    const input=JSON.parse(await file.text());
    if(loadDoc(validate(input))!==false)notify('已导入 '+doc.name);
  }catch(e){notify(e instanceof SyntaxError||e instanceof TypeError?'无法读取工程，请选择 PulseLab 导出的 JSON 文件':e.message)}
  finally{$('file').value=''}
}
function speedMenu(){
  popup($('speed'),[.25,.5,1,2,4,8].map(v=>({name:v+'×',active:speed===v,run:()=>{speed=v;$('speed').firstElementChild.textContent=v+'×'}})),'end');
}
function timeMenu(){
  const hz=activeFrequency();
  const options=[];
  for(let n=-10;n<=0;n++)for(const k of [1,2,5]){
    const v=k*10**n;
    if(v<=1&&hz*v<=5.0001)options.push(+v.toPrecision(10));
  }
  if(!options.some(v=>Math.abs(v-doc.base)<1e-8*v))options.push(doc.base);
  options.sort((a,b)=>a-b);
  popup($('timebase'),[{name:'每格时长',heading:true},
    {name:'自动匹配信号源',icon:'fit',run:()=>setBase(hz ? .5/hz : .0005)},'-',
    ...options.map(v=>({name:formatTime(v),active:Math.abs(v-doc.base)<1e-8*v,run:()=>setBase(v)}))],'end');
}


function scopeSize(size){
  const editor=$('editor');editor.className=editor.className===size?'':size;
  $('expand').innerHTML=ico(editor.className==='large'?'shrink':'expand');
  $('expand').title=editor.className==='large'?'还原示波器':'放大示波器';
}
function act(action){
  if(action==='library'||action==='inspector'){
    if(action==='library'){showLib=!showLib;if(showLib&&innerWidth<=760)showInfo=false}
    else {showInfo=!showInfo;if(showInfo&&innerWidth<=760)showLib=false}
    panels();return;
  }
  if(action==='plus'||action==='minus')return zoomBy(zoom*(action==='plus'?1.2:1/1.2));
  if(action==='actual')return zoomBy(1);
  if(action==='fit')return fit(true);
  if(action==='grid'){gridOn=!gridOn;toolState();return}
  if(action==='flow'){flowOn=!flowOn;animateFlow(0);toolState();return}
  if(action==='rotate'&&adding){addAngle=(addAngle+90)%360;return}
  if(action==='undo'&&drawing?.via.length){drawing.via.pop();$('preview').innerHTML='';return}
  cancel();
  if(['cursor','hand','wire'].includes(action)){tool=action;toolState();return}
  if(action==='undo'||action==='redo')historyStep(action==='redo');
  if(action==='rotate')rotate();
  if(action==='copy')duplicate();
  if(action==='trash')remove();
  if(action==='examples')openExamples();
  if(action==='straight'&&doc.wires[selWire]){doc.wires[selWire].via=[];change(false,false)}
}
function keyboard(e){
  lastTap=null;
  if(e.isComposing||modal.open||e.target.closest?.('.qaDock'))return;
  if(host&&e.key==='Escape'&&host.dismiss())return;
  const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
  if(e.key==='Escape'){
    if(e.target===$('search')){$('search').value='';library();$('search').blur();return}
    if(!menu.hidden){menu.hidden=true;return}
    if(drawing||drag||adding||tool!=='cursor'){cancel();render();return}
    if($('editor').className==='large'){scopeSize('large');return}
    unselectDrawers();return;
  }
  if(e.target.matches('input,select,textarea,[contenteditable=true]'))return;
  if(ctrl){
    if(k==='a'){cancel();chooseGroup(new Set(doc.parts.map(p=>p.id)))}
    else if(k==='s')exportProject();
    else if(k==='o')$('file').click();
    else if(k==='d')act('copy');
    else if(k==='z'||k==='y')act(k==='y'||e.shiftKey?'redo':'undo');
    else return;
    e.preventDefault();return;
  }
  if(e.altKey)return;
  if(selected&&['arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
    const delta={arrowleft:[-20,0],arrowright:[20,0],arrowup:[0,-20],arrowdown:[0,20]}[k];
    nudge(...delta);
  }else if(k===' '){
    if(e.repeat)return e.preventDefault();
    runToggle();
  }else if(k==='.')single();
  else if(k==='/'){showLib=true;if(innerWidth<=760)showInfo=false;panels();$('search').focus();$('search').select()}
  else if(k==='?')help();
  else if(k==='backspace'&&drawing){
    if(drawing.via.length){drawing.via.pop();$('preview').innerHTML=''}
    else resetWire();
  }else{
    const action={v:'cursor',w:'wire',h:'hand',r:'rotate',f:'fit','=':'plus','+':'plus','-':'minus',delete:'trash',backspace:'trash'}[k];
    if(!action)return;
    act(action);
  }
  e.preventDefault();
}
function initialize(){
  all('[data-icon]').forEach(el=>el.outerHTML=ico(el.dataset.icon));
  all('button[title]').forEach(b=>b.setAttribute('aria-label',b.title));
  $('tools').innerHTML=[
    ['cursor','cursor','选择 (V)'],['hand','hand','平移 (H)'],['wire','wire','连线 (W)'],null,
    ['undo','undo','撤销 (Ctrl+Z)'],['redo','redo','重做 (Ctrl+Y)'],null,
    ['rotate','rotate','旋转 90° (R)'],['copy','copy','复制 (Ctrl+D)'],['trash','trash','删除 (Del)']
  ].map(args=>args?actBtn(...args):sep).join('');
  $('help').onclick=$('keys').onclick=help;
  $('floating').onclick=()=>{cancel();chooseGroup(new Set(floating));fit(true)};
  $('project').onclick=projectMenu;$('export').onclick=exportMenu;
  $('frequency').onclick=openFrequency;
  $('play').onclick=runToggle;$('next').onclick=single;$('restart').onclick=()=>restart(false);
  $('speed').onclick=speedMenu;$('timebase').onclick=timeMenu;
  $('toggleScope').onclick=$('collapse').onclick=()=>scopeSize('small');
  $('expand').onclick=()=>scopeSize('large');
  $('search').oninput=library;
  $('file').onchange=e=>importFile(e.target.files[0]);
  modal.onclick=e=>{
    if(e.target===modal){
      const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
    }
  };
  document.addEventListener('pointerdown',e=>{
    if(e.button||e.ctrlKey||e.shiftKey||e.metaKey||lastTap?.id!==e.target.closest('[data-part]')?.dataset.part)lastTap=null;
    if(!menu.contains(e.target))menu.hidden=true;
  },true);
  document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)act(b.dataset.act)});
  document.addEventListener('keydown',keyboard);
  svg.addEventListener('pointerdown',fingerDown);
  svg.addEventListener('pointerdown',pointerStart);
  svg.addEventListener('wheel',e=>{
    e.preventDefault();
    const r=svg.getBoundingClientRect();
    zoomBy(zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-180,180)*.0016),e.clientX-r.left,e.clientY-r.top);
  },{passive:false});
  document.addEventListener('pointermove',fingerMove);
  document.addEventListener('pointermove',pointerMove);
  document.addEventListener('pointerup',fingerUp);
  document.addEventListener('pointercancel',fingerUp);
  document.addEventListener('pointerup',pointerEnd);
  document.addEventListener('pointercancel',()=>{if(drag){cancel();render()}});
  window.addEventListener('blur',()=>{pinch=null;fingers.clear();if(drag){cancel();render()}});
  svg.addEventListener('contextmenu',contextMenu);
  document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
  document.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();importFile(e.dataTransfer.files[0])}});
  window.addEventListener('resize',()=>{menu.hidden=true});
  matchMedia('(max-width:940px)').onchange=e=>{showInfo=!e.matches;panels()};
  matchMedia('(max-width:760px)').onchange=e=>{showLib=!e.matches;panels()};
  panels();library();save();refresh(true);
  new ResizeObserver(()=>fit()).observe(board);
  const selectPart=id=>{
    if(!getPart(id))return;
    cancel();choose(id);$('inspector').scrollTop=0;
  };
  const readGuide=()=>({doc,selected,live:samples.at(-1),error,open:showInfo,choose:selectPart});
  if(host){
    body.classList.add('inClass');
    if(innerHeight<375)scopeSize('small');
    const boardAPI={
      schematic:p=>drawPart({...p,x:0,y:0,rot:0}),
      current:()=>JSON.parse(snapshot()),latest:()=>samples.at(-1),
      instant:()=>({running,error,flowOn,doc,sample:samples.at(-1),scale:scaleFit*zoom}),
      resetTool:()=>{cancel();tool='cursor';toolState()},
      setRun:on=>{if(sim&&running!==on)runToggle()},
      flows:on=>{flowOn=on;toolState();animateFlow(0)},
      inspect:()=>({selected,error,dt,substeps,t:samples.at(-1)?.time,r:samples.at(-1)?.readings?.[selected]}),
      select:selectPart,
      open:d=>{
        if(modal.open)modal.close();
        $('search').value='';library();loadDoc(validate(d),true);
      },
      replace:d=>{
        const nextDoc=validate(d);
        cancel();multi.clear();doc=nextDoc;selected=initialPart(doc);selWire=-1;
        running=true;change(true);
      },
      flash:refs=>{
        cancel();render();fit(true);const set=new Set(refs);
        for(const el of all('#pins [data-pin]'))if(set.has(el.dataset.pin)){
          el.classList.add('guidePoint');
        }
      },
      fit:()=>fit(true),pause:()=>{running=false;state()},
      message:notify,download:exportProject,examples:()=>openExamples(false),
      reveal:p=>{cancel();choose(p);fit(true)},restart:()=>restart(false)
    };
    globalThis.PulseWorkbench=boardAPI;
    if(host.partGuide){
      partGuide=host.partGuide($('inspection'),readGuide);
      boardAPI.askPart=()=>{showInfo=true;if(innerWidth<=760)showLib=false;panels();partGuide.open()};
    }
    host.ready(boardAPI);
  }else{
    partGuide=PartGuide.dock($('inspection'),readGuide);
    $('openInfo').title='属性、元件助手与通道设置';
    /* standalone */
    if (practice) {
      practice.connect({
        open(draft, focus) {
          if (modal.open) modal.close();
          loadDoc(validate(draft));
          if (focus) choose(focus, -1, false);
        },
        current: () => doc,
        ask() {
          showInfo=true;
          if (innerWidth<=760) showLib=false;
          panels();
          partGuide.open();
        },
        pause() { running=false; state() },
        resume() { if (sim) { running=true; state() } },
        running: () => running
      });
    }
    /* /standalone */
  }
  requestAnimationFrame(frame);
}
initialize();
})();
