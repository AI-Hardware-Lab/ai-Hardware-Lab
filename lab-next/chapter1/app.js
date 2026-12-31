'use strict';
(()=>{
const $=id=>document.getElementById(id);
const main=$('main'), bank=Bench.modes, {fmt}=Bench;
const extras=window.chapterExtras || {};
// Only the file tree has sibling pages. Inline packs use their embedded labs instead.
const directoryMode=!!document.currentScript?.src;
const practices={
  0:['../index.html#loop','1.1 限流与接线','先点下一步接线，再进入工作台。'],
  1:['../teaching/capacitor.html','1.2 充放电','进入工作台，比较两种容量。'],
  2:['../diode/index.html','1.3 二极管专项','再做整流、续流和 TVS 钳位。'],
  6:['../index.html#night','2.6 自动夜灯','试试光敏分压如何控制夜灯。']
};
function related(i){
  if(!directoryMode)return '';
  const target=practices[i];
  return '<nav class="related" aria-label="关联实验"><a id="catalog" href="../directory/index.html#ch1">← 六章目录</a>'+
    (target?'<a id="practiceLink" href="'+target[0]+'" target="_blank" rel="noopener">'+target[1]+' ↗</a><span>'+target[2]+' 在新标签页打开。</span>':'')+'</nav>';
}
const key='PulseLab.chapter1.v1';
let page, lesson, state, control, view, frame, stopped=matchMedia('(prefers-reduced-motion: reduce)').matches;
const inputs=Lessons.map(()=>({m:0}));
function choice(n,len){return Number.isInteger(n)&&n>=0&&n<len?n:null}
function read(){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  return Lessons.map((_,i)=>{
    const s=saved?.[i]||{};
    return {guess:choice(s.guess,2),marks:[0,1].map(j=>s.marks?.[j]===true&&choice(s.guess,2)!==null),
      pick:choice(s.pick,3),test:choice(s.test,3)};
  });
}
const progress=read();
function complete(i){return progress[i].marks.every(Boolean)&&progress[i].pick===Lessons[i].pick[2]}
function score(){return progress.filter((s,i)=>s.test===Lessons[i].test[2]).length}
function save(){
  try{localStorage.setItem(key,JSON.stringify(progress));$('saved').textContent='已保存到本机'}
  catch{$('saved').textContent='仅本次有效，请导出记录'}
  $('count').textContent=($('progress').value=Lessons.filter((_,i)=>complete(i)).length)+' / 7 节';
  for(let i=0;i<=7;i++){
    const button=$('link'+i);
    button.setAttribute('aria-current',page===i?'page':'false');
    const done=i===7?score()===7&&progress.every((_,j)=>complete(j)):complete(i);
    button.querySelector('b').textContent=done?'✓':'';
    button.setAttribute('aria-label',(i<7?'1.'+(i+1)+' '+Lessons[i].name:'章末验收')+(done?'，已完成':''));
  }
  if($('status'))$('status').textContent=complete(page)?'✓ 本节完成，已记入选型表':'记录两组读数并通过选型题即可完成本节';
}
function nav(i){
  if(location.hash!=='#'+(i+1))location.hash=i+1;
  else open();
}
$('menu').innerHTML=Lessons.map((l,i)=>`<button id="link${i}">${Art.pack(i)}<span><small>1.${i+1}</small>${l.name}</span><b></b></button>`).join('')+
  '<button id="link7"><span class="book">▤</span><span><small>CHECK</small>章末验收</span><b></b></button>';
for(let i=0;i<=7;i++)$('link'+i).onclick=()=>nav(i);
function onePoint(i,tuple){
  const [m,x,y]=tuple, v=bank[i][m];
  return {caption:v.name+' · '+v.x.label+' '+x+' '+v.x.unit+(v.y?' · '+v.y.label+' '+y+' '+v.y.unit:''),
    readings:v.calc(x,y).traces.map(([name,u,,value])=>name+' '+fmt(value)+' '+u).join('，')};
}
function csv(){
  const rows=[['第一章 · 教学仿真','预测','工况 A','测量 A','工况 B','测量 B','选型任务','我的选择','选型结果','依据','章末复测']];
  Lessons.forEach((l,i)=>{
    const r=progress[i],ok=r.pick===l.pick[2];
    const points=r.marks.flatMap((hit,j)=>{const a=onePoint(i,l.task[j+4]);return [a.caption,hit?a.readings:'未记录']});
    rows.push(['1.'+(i+1)+' '+l.name,r.guess===null?'未预测':l.task[r.guess+1],...points,l.pick[0],
      l.pick[1][r.pick]||'未选择',ok?'通过':'待完成',ok?l.pick[3]:'待复核',r.test===l.test[2]?'通过':'待复测']);
  });
  const s=rows.map(row=>row.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF',s],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='PulseLab-第一章-选型与测量.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
$('export').onclick=csv;
function chart(a){
  const {min,max,label,unit}=view.x;
  const n=page===6&&control.m===0?200:120, span=max-min, left=38,w=434;
  const px=t=>left+w*(t-min)/span;
  let traces=['',''],svg='';
  for(let j=0;j<=4;j++){
    const x=left+j*w/4;
    svg+=Art.line('M'+x+' 6V88','#36555c',1)+Art.line('M38 '+(6+j*20.5)+'H472','#36555c',1);
  }
  const colors=['#69ecc4','#ffbc76'];
  for(let k=0;k<=n;k++){
    const t=min+span*k/n, data=view.calc(t,control.y);
    for(let j=0;j<2;j++){
      const [, ,full,val]=data.traces[j], x=px(t), y=88-82*val/full;
      traces[j]+=(!k?'M'+x+' ':page===6&&control.m===0?'H'+x+'V':'L'+x+' ')+y;
    }
  }
  const mid=px(control.x);
  svg+=Art.line('M'+mid+' 4V88','#dae6e6',1.4);
  for(let j=0;j<2;j++){
    const [,,full,val]=a.traces[j];
    svg+=Art.line(traces[j],colors[j],2.5)+Art.dot(mid,88-82*val/full,4.1,colors[j]);
    svg+=Art.label(j?491:18,14,full,colors[j],12)+Art.label(j?491:18,90,0,colors[j],12);
  }
  svg+=Art.label(42,109,min,'#bdd6d4',13)+Art.label(468,109,max,'#bdd6d4',13)+Art.label(255,109,label+' / '+unit,'#bdd6d4',13);
  $('chart').innerHTML=`<svg viewBox="0 0 510 116" aria-hidden="true">${svg}</svg>`;
}
function update(){
  const {m,x,y}=control, a=view.calc(x,y);
  $('state').textContent=a.state;
  $('tip').textContent=a.tip;
  $('scene').innerHTML=(control.wires?wiring:Art.scene)(page,m,a,x,y);
  if(frame&&!stopped)for(const el of $('scene').querySelectorAll('.flow'))el.style.animationDelay='-'+(performance.now()/1000)+'s';
  $('view').textContent=control.wires?'看内部':'看接线';
  $('view').setAttribute('aria-pressed',!!control.wires);
  $('metrics').innerHTML=a.traces.map(([name,u,,v])=>`<div class="meter">${name}<b>${fmt(v)} ${u}</b></div>`).join('');
  $('legend').innerHTML=a.traces.slice(0,2).map(([name,u],j)=>`<span>● ${name} / ${u} · ${j?'右':'左'}轴</span>`).join('')+'<span>竖线为当前值</span>';
  for(const k of ['x','y']) if(view[k]){
    $(k).value=control[k];$('out'+k).textContent=control[k]+' '+view[k].unit;
    $(k).setAttribute('aria-valuetext',control[k]+' '+view[k].unit);
  }
  chart(a);
  const match=which();
  $('record').textContent=state.guess===null?'先预测 ↓':match<0?'记录读数':'记下 '+('AB'[match])+' 组';
  $('matched').textContent=state.guess===null?'先做预测，再按两组条件测量。':match<0?'可自由探索，按下方 A、B 条件复测。':'当前符合 '+('AB'[match])+' 组条件';
}
function which(){
  return lesson.task.slice(4,6).findIndex(([m,x,y])=>control.m===m&&control.x===x&&control.y===y);
}
function stop(){
  cancelAnimationFrame(frame);frame=0;
  if($('run'))$('run').textContent='▷　慢放';
}
function play(){
  if(frame){stop();return}
  const {min,max,step}=view.x;
  const begin=control.x>=max?min:control.x;
  const start=performance.now();
  $('run').textContent='Ⅱ　暂停';
  let last=-100;
  function tick(now){
    const value=Math.min(max,begin+(now-start)*(max-min)/8000);
    if(now-last>42||value===max){
      last=now;control.x=+Math.min(max,min+Math.round((value-min)/step)*step).toFixed(4);
      update();
    }
    if(value>=max){stop();return}
    frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
}
function setMode(m,x,y){
  stop();view=bank[page][m];Object.assign(control,{m,x:x??view.x.start,y:y??view.y?.start});
  $('condition').textContent=view.explain;
  $('modes').hidden=bank[page].length===1;
  $('modes').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',m===j));
  $('knobs').innerHTML=['x','y'].map(k=>view[k]?`<label class="knob" for="${k}"><span class="row">${view[k].label}<output id="out${k}" for="${k}"></output></span>
    <input type="range" id="${k}" min="${view[k].min}" max="${view[k].max}" step="${view[k].step}" aria-label="${view[k].label}"></label>`:'').join('');
  for(const k of ['x','y'])if(view[k])$(k).oninput=e=>{stop();control[k]=+e.target.value;update()};
  update();
}
function comparison(){
  const t=lesson.task;
  $('guess').innerHTML=t.slice(1,3).map((q,j)=>`<button aria-pressed="${state.guess===j}">${q}</button>`).join('');
  $('guess').querySelectorAll('button').forEach((b,j)=>{
    if(state.marks.some(Boolean))b.disabled=true;
    b.onclick=()=>{state.guess=j;comparison();update();save();$('set0').focus()};
  });
  $('compare').hidden=state.guess===null;
  $('steps').innerHTML=t.slice(4,6).map((v,j)=>{
    const a=onePoint(page,v);
    return `<article class="${state.marks[j]?'done':''}"><strong>${'AB'[j]} 组${state.marks[j]?'　✓ 已记录':''}</strong>
      <p>${a.caption}</p>${state.marks[j]?'<p>'+a.readings+'</p>':''}<button id="set${j}">调到 ${'AB'[j]} 组 ↑</button></article>`;
  }).join('');
  for(let j=0;j<2;j++)$('set'+j).onclick=()=>{
    setMode(...t[j+4]);$('bench').scrollIntoView({block:'center'});$('record').focus({preventScroll:true});
  };
  const both=state.marks.every(Boolean);
  $('conclusion').hidden=!both;
  $('conclusion').textContent=both?(state.guess===t[3]?'预测吻合。':'结果和预测不同。')+t[6]:'';
}
function record(){
  stop();
  const j=which();
  if(state.guess===null){$('task').scrollIntoView({block:'center'});$('guess').firstChild.focus({preventScroll:true});return}
  if(j<0){$('matched').textContent='当前条件与两组都不符。用下方按钮调到目标工况。';$('steps').scrollIntoView({block:'center'});return}
  state.marks[j]=true;comparison();save();$('task').scrollIntoView({block:'center'});
  if(!state.marks[1-j])$('set'+(1-j)).focus({preventScroll:true});
  else $('pick').querySelector('button').focus({preventScroll:true});
}
function quiz(i,type,target){
  const [q,answers,correct,reason]=Lessons[i][type],s=progress[i];
  const part=type==='test'?'1.'+(i+1)+'　'+Lessons[i].name:'03　选型挑战';
  target.innerHTML=`<div class="kicker">${part}</div><h2>${q}</h2><div class="options">${answers.map(v=>'<button>'+v+'</button>').join('')}</div><p role="status" class="feedback"></p>`;
  const options=target.querySelectorAll('button'), feedback=target.querySelector('p');
  function refresh(){
    const ok=s[type]===correct;
    options.forEach((b,j)=>b.setAttribute('aria-pressed',s[type]===j));
    feedback.hidden=s[type]===null;
    feedback.classList.toggle('bad',!ok);
    feedback.textContent=ok?'✓ 选择正确。'+reason:'再核对一下。'+reason;
  }
  options.forEach((b,j)=>b.onclick=()=>{s[type]=j;refresh();save();if(type==='test')summary()});
  refresh();
}
function summary(){
  const done=progress.filter((_,i)=>complete(i)).length;
  $('result').textContent=`小节完成 ${done} / 7　·　章末复测 ${score()} / 7`+
    (done===7&&score()===7?'　✓ 第一章通过。导出选型表，就可以准备画第一张原理图了。':'　点击下方小节补做，答错可以复测。');
  $('bottomResult').textContent=$('result').textContent.split('　点击')[0];
  $('roster').innerHTML=Lessons.map((l,i)=>`<button>1.${i+1}　${l.name}<span>读数 ${progress[i].marks.filter(Boolean).length}/2　选型 ${progress[i].pick===l.pick[2]?'✓':'待完成'}　复测 ${progress[i].test===l.test[2]?'✓':'待完成'}　›</span></button>`).join('');
  $('roster').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>nav(i));
}
function exam(){
  main.innerHTML=related(page)+`<div class="over">CHAPTER 01　/　CHECK</div><h1>把七种器件用到下一张图里</h1>
    <p>回看自己的对照读数，再换一组条件检验判断。所有结果都来自教学模型。</p>
    <section class="pane"><h2>我的选型表</h2><p class="help" id="result" role="status"></p><div id="roster"></div></section>
    ${Lessons.map((l,i)=>'<section class="pane quiz" id="test'+i+'"></section>').join('')}
    <p class="help" id="bottomResult" role="status"></p>
    <div class="row footer"><button id="back">← 回到 1.7</button><button class="primary" id="download">导出选型表与复测结果 ↓</button></div>`;
  summary();
  Lessons.forEach((l,i)=>quiz(i,'test',$('test'+i)));
  $('back').onclick=()=>nav(6);$('download').onclick=csv;
}
function openExtra(){
  const id='extra'+page;
  if(!$(id)){
    const f=document.createElement('iframe');f.id=id;f.title=lesson.extra;
    f.setAttribute('sandbox','allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox');
    f.srcdoc=extras[page]+'<script>document.addEventListener("keydown",e=>{if(e.key==="Escape")parent.postMessage("chapter1.close","*")});<\/script>';
    $('frames').appendChild(f);
  }
  for(const f of $('frames').children)f.hidden=f.id!==id;
  $('extraTitle').textContent=lesson.extra;
  stop();$('extra').showModal();
}
$('close').onclick=()=>$('extra').close();
window.addEventListener('message',e=>{
  if(e.data==='chapter1.close'&&$('extra').open&&e.source===$('extra'+page)?.contentWindow)$('extra').close();
});
function lab(){
  const l=lesson;
  main.innerHTML=related(page)+`<div class="headline row"><div><div class="over">1.${page+1}　/　${l.name}</div><h1>${l.title}</h1><p>${l.intro}</p></div>
    ${extras[page]?'<button class="lite" id="enter">＋ '+l.extra+'</button>':''}</div>
    <div class="pane" id="bench">
    <div class="lab"><div class="monitor">
      <div class="row"><span class="state" id="state"></span><div class="row"><button id="view"></button><button id="motion"></button></div></div>
      <div id="scene"></div><div id="legend"></div><div id="chart"></div>
    </div><div class="controls">
      <div id="modes" class="switches">${bank[page].map(m=>'<button>'+m.name+'</button>').join('')}</div>
      <p class="small" id="condition"></p>
      <div id="knobs"></div><div id="metrics"></div>
      <div class="actions"><button id="run">▷　慢放</button><button id="reset">复位</button><button id="record" class="primary">记录读数</button></div>
      <p class="small" id="matched" role="status"></p>
    </div></div><p id="tip"></p></div>
    <details class="pane guide"><summary>第一次做实验？看接线、读数和单位</summary>
      <p>电压是两点间的电势差，单位是伏（V）。选一个节点当作 0 V，图里用地符号表示。说“C 对 E”就是红表笔接 C、黑表笔接 E。交换表笔，读数变号。</p>
      <p>电流是单位时间流过截面的电荷量，单位是安（A）。看接线时，沿约定电流从电源正端出发，经负载找回负端。内部视图标为电子的光点与约定电流反向。地符号相同的点在本章相连。</p>
      <p>阻值用欧姆（Ω），功率用瓦（W）。1 kΩ = 1000 Ω，1 A = 1000 mA，1 mA = 1000 µA。电容的 µF 是微法，电感的 mH 是毫亨。</p>
      <p>拖动第一个滑块移动竖线，或点慢放扫描横轴。绿色读左轴，橙色读右轴，不同刻度的交点不表示两个数相等。两组数据都记录后，再用选型题检验结论。扩展实验单独练习，关闭文件前请另存需要的结果。</p>
    </details>
    <section class="pane task" id="task"><div class="kicker">01　先猜，再测</div><h2>${l.task[0]}</h2>
      <div class="options" id="guess"></div><div id="compare" hidden>
      <p class="help">点「调到」加载一组参数，观察上方读数，再点「记下」。两组都记下后，比较你的预测和结果。</p>
      <div id="steps" class="steps"></div><p role="status" class="feedback" id="conclusion" hidden></p>
      <div class="options"><button id="redo">重新预测和记录</button></div></div>
    </section>
    <section class="pane"><div class="kicker">02　器件手册</div><h2>${l.name}怎么用，怎么选？</h2>
      <div class="handbook"><div><div class="package">${Art.pack(page)}</div><h3>拿到手先看什么</h3><p>${l.identify}</p></div>
      <div><h3>里面发生了什么</h3><p>${l.principle}</p></div>
      ${l.uses.map(([title,p])=>`<div class="usage"><h3>${title}</h3><p>${p}</p></div>`).join('')}
      <div class="warning full"><h3>容易选错的地方</h3><p>${l.pit}</p></div>
      <p class="full">延伸阅读（联网）　<a target="_blank" rel="noopener noreferrer" href="${l.source[1]}">${l.source[0]} ↗</a></p></div>
    </section>
    <section class="pane quiz" id="pick"></section>
    <div class="row footer"><button id="prev">← 上一节</button><span id="status" role="status"></span>
      <button class="primary" id="next">${page===6?'章末验收':'1.'+(page+2)+'　'+Lessons[page+1].name}　→</button></div>
    <p class="small footer">本章为虚拟低压实验。图中外形、场和载流子均为示意，曲线按各自纵轴读数。进度保存在当前浏览器可用的本地存储中，换文件或清除数据前请导出。</p>`;
  if($('enter'))$('enter').onclick=openExtra;
  if($('practiceLink'))$('practiceLink').addEventListener('click',stop);
  $('prev').hidden=page===0;$('prev').onclick=()=>nav(page-1);$('next').onclick=()=>nav(page+1);
  $('reset').onclick=()=>setMode(control.m);
  $('view').onclick=()=>{control.wires=!control.wires;update()};
  $('run').onclick=play;
  $('record').onclick=record;
  $('redo').onclick=()=>{state.guess=null;state.marks=[false,false];comparison();update();save();$('guess').firstChild.focus()};
  const motion=()=>{
    $('motion').textContent=stopped?'播放动画':'暂停动画';
    $('scene').classList.toggle('still',stopped);
  };
  $('motion').onclick=()=>{stopped=!stopped;if(stopped)stop();motion()};motion();
  $('modes').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>setMode(i));
  setMode(control.m,control.x,control.y);comparison();quiz(page,'pick',$('pick'));
}
function open(){
  stop();$('extra').close();
  page=/^#[1-8]$/.test(location.hash)?Number(location.hash[1])-1:0;
  lesson=Lessons[page];state=progress[page];control=inputs[page];
  document.title='PulseLab · '+(lesson?'1.'+(page+1)+' '+lesson.name:'第一章验收');
  if(page===7)exam();else lab();
  save();window.scrollTo(0,0);main.focus({preventScroll:true});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('hashchange',open);
open();
})();
