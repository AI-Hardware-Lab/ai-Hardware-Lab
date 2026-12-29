/* A temporary lab, scoped to #40. Never bind inputs to p, s or book.slots. */
(()=>{
'use strict';
const P=LabPair,H=PulseHub,by=x=>document.getElementById(x);
const e=x=>String(x??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]));
const supplied=JSON.parse(by('sirius40').textContent);
const mock=JSON.parse(by('platform40').textContent);
const spec=(id,label,rK,count,cPf,tolPct=0,retest=false)=>({id,label,rK,count,cPf,tolPct,retest,limitNs:300,vddV:3.3,volV:.4,maxMa:3});
const testPack=P.validate({...mock,id:'rc40',title:'I²C 上拉与释放沿',intro:'总线提速后偶发无应答。先判断并联上拉的影响，再看接收器能否及时读到高电平。',
 cases:[spec('A','单只上拉',4.7,1,150),spec('B','两只并联',4.7,2,150),spec('C','引入公差',4.7,2,150,5),spec('D','替换阻值',3.3,2,150,5),
 spec('E','再次换阻',1.5,2,150),spec('F','换负载',3.3,2,220,5,true),spec('G','换负载',3.3,2,180,5,true),spec('H','换阻值',2.2,2,180,5,true)]});
const pack=supplied||testPack,source=supplied?'sirius':'polaris';
const actions=(name,label,cls='',extra='')=>`<button type="button" data-p40="${name}" class="${cls}" ${extra}>${e(label)}</button>`;
const start=document.createElement('button');
start.id='pair40Start';start.textContent='SDA 测量实训';start.hidden=true;
by('syncCircuit').before(start);
const dialog=document.createElement('dialog');
dialog.id='pair40';dialog.setAttribute('aria-labelledby','p40Title');document.body.append(dialog);
const stages=['predict','probe','read','answer','result'],labels=['预测','选测点','读波形','核算','复盘'];
const credits={independent:'独立首答通过',assisted:'提示后通过',retry:'纠错后通过'};
const same=(x,y)=>x&&y&&Object.keys(P.condition(x)).every(k=>x[k]===y[k]);
const belongs=r=>r?.source===source&&r.id===pack.id;
const item=r=>pack.cases.find(i=>i.id===r.caseId&&same(i,r.c));
const isTest=r=>item(r)?.retest||r.caseId==='swap';
const classroom=()=>P.classroom({...p});
let state,row,ui,wave,notice='',chosenField='rK';
const currentStep=()=>stages.indexOf(row.stage);
function refresh(){
 start.hidden=id!==39;
 if(dialog.open)dialog.close();
}
function store(){
 const ok=H.persist(),out=by('p40Save');
 if(out)out.textContent=ok?'专项自动保存 · 原课成绩不变':H.storageError()||'当前浏览器无法保存，请导出备份。';
}
function activate(caseId,c){
 // A preset and its identical classroom/one-change copy must share hint and pass history.
 const known=pack.cases.find(it=>same(it,c));
 const saved=Object.values(state.rows).find(r=>belongs(r)&&same(r.c,c));
 row=P.enter(state,source,pack,known?.id||saved?.caseId||caseId,c);
 ui={drive:'release',pin:0,tab:'io',view:'scope'};
 wave=null;notice='';chosenField='rK';
 draw(true);store();
}
start.onclick=()=>{
 if(id!==39)return;
 state=H.growth().pair40??=P.blank();
 const r=state.rows[state.active];
 if(belongs(r))activate(r.caseId,r.c);
 else activate('lesson',classroom());
 dialog.showModal();dialog.scrollTop=0;
};
function go(stage){
 row.stage=stage;notice='';
 if(stage==='answer'||stage==='result')ui.view='scope';
 draw(true);store();
}
function chooseTest(){
 const tests=pack.cases.filter(x=>x.retest);
 const pool=tests.filter(c=>!same(c,row.c));
 const next=pool.find(c=>!Object.values(state.rows).some(r=>belongs(r)&&r.caseId===c.id&&same(r.c,c)));
 if(next)return activate(next.id,next);
 // Always offer a new, single-factor problem after the supplied retests.
 for(const cPf of [220,180,270,125,200,235,100,250,160,320,140,80,300,50,400]){
   const c={...row.c,cPf};
   if(cPf!==row.c.cPf&&!Object.values(state.rows).some(r=>belongs(r)&&same(r.c,c)))return activate('swap',c);
 }
 const c=pool[0]||{...row.c,cPf:row.c.cPf===220?180:220};
 activate(c.id||'swap',c);
}
const config=x=>`${x.rK} kΩ × ${x.count}　${x.cPf} pF　${x.tolPct?'±'+x.tolPct+'%':'标称'}`;
function menu(){
 const options=[['lesson','带入当前课堂'],...pack.cases.map((it,j)=>['case'+j,it.id+' · '+it.label+(it.retest?' · 复测':'')])];
 let sel=item(row)?'case'+pack.cases.indexOf(item(row)):row.caseId==='lesson'&&same(row.c,classroom())?'lesson':'mine';
 if(sel==='mine')options.push(['mine',isTest(row)?'独立复测':row.caseId==='lesson'?'上次课堂副本':'单项改动']);
 const recent=Object.entries(state.rows).filter(([k,r])=>belongs(r)&&k!==state.active&&!item(r)&&!(r.caseId==='lesson'&&same(r.c,classroom()))).reverse();
 for(const [k,r] of recent)options.push([k,'接续 · '+config(r.c)+' · '+r.c.limitNs+' ns']);
 return `<label>工况<select id="p40Case">${options.map(([v,t])=>`<option value="${e(v)}" ${sel===v?'selected':''}>${e(t)}</option>`).join('')}</select></label>`;
}
function head(){
 const c=row.c;
 return `<div class="p40head"><div><small>第 40 课　/　${supplied?'天狼专项':'平台试练'}　·　仿真，未实测</small><h2 id="p40Title">${e(pack.title)}</h2></div>${actions('close','返回课堂')}</div>
 <div class="p40bar">${menu()}<div class="p40params"><strong>${c.rK} kΩ × ${c.count}</strong><span>${c.cPf} pF</span><span>${c.tolPct?'电阻 ±'+c.tolPct+'%':'标称'}</span><span>≤ ${c.limitNs} ns</span><span>≤ ${c.maxMa} mA</span></div>${actions('new','独立换题','p40plain')}</div>`;
}
function capture(){
 if(wave)return;
 try{wave=PairEdge.sample(P.link(row.c).doc,{fine:row.fine,limitNs:row.c.limitNs})}
 catch(err){wave={error:err.message,uncertain:true}}
}
function scope(){
 const w=wave,added=row.c.cPf>350?-50:50,load=row.c.cPf+added;
 if(w.error)return `<p class="p40alert">${e(w.error)}</p>${actions('fine','重新测量')}`;
 return `<div class="p40legend"><b>SDA / 接收端 GND</b><span>Δt = ${w.dtNs.toFixed(4)} ns</span></div>
 ${PairPlots.trace(w,ui.overlay)}
 <div class="p40readings"><div><span>30% · 0.99 V</span><b>${w.t30.toFixed(2)} ns</b></div><div><span>70% · 2.31 V</span><b>${w.t70.toFixed(2)} ns</b></div><div><span>旧复测 · 0 → 70%</span><b>${w.legacyNs.toFixed(2)} ns</b></div></div>
 <p class="p40minor">两处交点用固定门限线性插值。旧复测取本窗峰值的 70% 首个达标采样点，保留原时基。${row.c.tolPct?'当前波形取所有上拉同时 +5% 的慢沿。':''}</p>
  <div class="p40aux">
 ${actions('load',ui.overlay?'隐藏负载对照':'叠加 '+load+' pF 对照','','aria-pressed="'+!!ui.overlay+'"')}
 ${!w.uncertain&&!row.fine&&row.stage==='read'?actions('fine','精测交点','p40plain'):''}</div>
 ${ui.overlay?`<p class="p40loadText">紫色虚线仅将总负载改为 ${load} pF。上拉不变，电容${added>0?'增大，两个门限之间的时间更长':'减小，两个门限之间的时间更短'}。读数和判题仍取绿色实线。</p>`:''}
 ${w.uncertain?`<div class="p40alert">采样间隔过大或读数太接近限值。${row.fine?'请在工作台缩短时基复核，当前工况暂不判分。':actions('fine','缩短采样间隔并复测','primary')}</div>`:''}`;
}
function left(){
 if(currentStep()<2)return `<div class="p40legend"><b>共用一根 SDA</b><span>开漏输出 · 3.3 V</span></div>${PairPlots.setup(row.c)}<p>${e(pack.intro)}</p><p class="p40minor">本图把并联上拉逐只画出。电容取整根总线的合计值。选好测点后再显示波形。</p>`;
 return `<div class="p40switch">${actions('scope','释放沿','','aria-pressed="'+(ui.view==='scope')+'"')}${actions('views','器件与 PCB','','aria-pressed="'+(ui.view==='views')+'"')}${actions('bench','临时工作台 ↗','p40plain')}</div>
 ${ui.view==='scope'?scope():PairViews.html(row.c,ui)}`;
}
function quiz(k,compact=false){
 const q=pack[k],a=row.a[k];
 if(compact)return pick(k,q.prompt,q.choices.map((v,i)=>[i,v]));
 return `<fieldset class="p40quiz"><legend>${e(q.prompt)}</legend>${q.choices.map((v,i)=>`<label><input type="radio" name="${k}" data-p40field="${k}" value="${i}" ${a===String(i)?'checked':''}><span>${e(v)}</span></label>`).join('')}</fieldset>`;
}
const pick=(k,t,list)=>`<label class="p40field">${e(t)}<select data-p40field="${k}"><option value="">请选择</option>${list.map(([v,label])=>`<option value="${e(v)}" ${row.a[k]===String(v)?'selected':''}>${e(label)}</option>`).join('')}</select></label>`;
const number=(k,t,placeholder)=>`<label class="p40field">${t}<input type="text" inputmode="decimal" autocomplete="off" maxlength="20" data-p40field="${k}" value="${e(row.a[k])}" placeholder="${placeholder}"></label>`;
function calc(k,name,u,units,precision){
 return `<div class="p40calc">${number(k,name,precision)}${pick(u+'Unit','单位',units.map(x=>[x,x]))}${pick(u+'OK','判断',[['true','满足'],['false','超限']])}</div>`;
}
function exercise(){
 const c=row.c;
 switch(row.stage){
 case 'predict':return `<h3>${isTest(row)?'独立复测':'先预测，再看波形'}</h3>${quiz('prediction')}`;
 case 'probe':return `<h3>选信号和参考地</h3>${quiz('probe')}`;
 case 'read':return `<h3>标记同一次释放的交点</h3><p class="p40minor">以释放为 0 ns，填入插值交点，保留两位小数。</p>
 <div class="p40two">${number('t30','30% 时刻 / ns','填时间') + number('t70','70% 时刻 / ns','填时间')}</div>${quiz('definition')}`;
 case 'answer':return `<h3>两项约束能否同时满足？</h3>
 <p class="p40minor">VDD = 3.3 V，按 VOL = 0.4 V 验算。${c.tolPct?'分别核算最慢上升和最大电流，取不同的电阻角点。':'按本题标称值核算。'}用公式算时间和电流，分别保留两位和三位小数。</p>
 ${calc('rise','30% → 70%','time',['µs','ns','ms'],'两位小数')}
 ${calc('current','低态灌电流','current',['A','µA','mA'],'三位小数')}
 ${quiz('evidence')}`;
 case 'result':return result();
 }
}

const factors={rK:['每只上拉',[1,1.5,2.2,3.3,4.7,6.8,10],' kΩ'],count:['并联数',[1,2,3],' 只'],cPf:['总电容',[50,100,150,180,200,220,270,330,400],' pF'],tolPct:['电阻公差',[0,5],'%']};
function compare(){
 const r=state.rows[state.previous],c=row.c;
 if(!belongs(r)||!r.attempts||r.c.limitNs!==c.limitNs)return '';
 const delta=Object.keys(factors).filter(k=>r.c[k]!==c[k]);
 if(delta.length!==1)return '';
 const k=delta[0],[label,,unit]=factors[k],old=P.model(r.c),now=P.model(c);
 return `<div class="p40compare"><strong>只改${label} · ${r.c[k]} → ${c[k]}${unit}</strong>
 <p>上升 ${old.riseNs.toFixed(2)} → ${now.riseNs.toFixed(2)} ns<br>灌电流 ${old.currentMa.toFixed(3)} → ${now.currentMa.toFixed(3)} mA</p></div>`;
}
function swap(){
 const [,values,unit]=factors[chosenField];
 return `<div class="p40swap"><b>只改一项再测</b><div class="p40calc"><select id="p40Factor" aria-label="改变的条件">${Object.keys(factors).map(k=>`<option value="${k}" ${chosenField===k?'selected':''}>${factors[k][0]}</option>`).join('')}</select>
 <select id="p40Value" aria-label="新数值">${values.filter(v=>row.c[chosenField]!==v).map(v=>`<option value="${v}">${v}${unit}</option>`).join('')}</select>${actions('swap','换值复测','primary')}</div></div>`;
}
const margin=(m,n,u)=>`<span class="${m>=0?'p40ok':'p40bad'}">${m>=0?'余量':'超限'} ${Math.abs(m).toFixed(n)} ${u}</span>`;
function result(){
 const {pass,errors,model:m}=P.grade(row,pack,wave),w=wave,c=row.c;
 const why={t30:'重读 0.99 V 交点。',t70:'重读 2.31 V 交点，留意原复测的采样口径。',rise:'核对等效电阻和总电容，计算两个门限之间的时间。',current:'核对低态压差和最小等效电阻。',timeOK:'时间要与本题上限比较。',currentOK:'灌电流要单独与 3 mA 比较。',timeUnit:'时间请换算成 ns。',currentUnit:'电流请换算成 mA。'};
 return `<h3 class="${pass?'p40ok':'p40bad'}">${pass?(row.attempts>1&&row.credit==='independent'?(row.hints?'本次提示后通过':'重复通过，保留首答记录'):credits[row.credit]):'还有 '+errors.length+' 项需要修正'}</h3>
 ${errors.length?'<ul class="p40errors">'+errors.map(k=>'<li>'+e(why[k]||pack[k]?.feedback)+'</li>').join('')+'</ul>':''}
 <div class="p40result"><div><b>${m.riseNs.toFixed(2)} ns</b>${margin(m.timeMargin,2,'ns')}</div><div><b>${m.currentMa.toFixed(3)} mA</b>${margin(m.currentMargin,3,'mA')}</div></div>
 <p>${m.timeOK&&m.currentOK?'两项都满足，尚不能定位无应答原因。':'本工况'+(!m.timeOK?'上升超时':'')+(!m.timeOK&&!m.currentOK?'，':'')+(!m.currentOK?'低态灌电流超限':'')+'，还需验证与故障帧的关系。'}同步观察 SCL、SDA 上的地址和 ACK，再核对地址配置与速率。</p>
 ${compare()}
 <details class="p40proof" open><summary>交点、公式和判断依据</summary>
 <p>同一沿的插值差为 ${w.riseNs.toFixed(3)} ns，较解析值偏差 ${(w.riseNs-m.riseNs).toFixed(5)} ns。限值使用未舍入解析值。</p>
 <p>R等 = ${c.rK} / ${c.count} = ${+m.reqK.toFixed(5)} kΩ。${c.tolPct?'上升取所有上拉同时 +5% 的工况，电流取同时 −5% 的另一工况。':''}</p>
 <p>t = ln(7/3) × ${+m.slowK.toFixed(5)} kΩ × ${c.cPf} pF<br>I = (3.3 − 0.4) V / ${+m.strongK.toFixed(5)} kΩ</p><p>${e(pack.solution)}</p>
 <p>保持总电容不变再并一只上拉，等效阻值更小，充电更快，拉低需要更大的电流。</p></details>${swap()}`;
}
function right(){
 const j=currentStep(),hints=pack.hints.slice(0,row.hints);
 return `<div class="p40steps">${labels.map((v,i)=>`<span ${j===i?'aria-current="step"':''}>${i+1} ${v}</span>`).join('')}</div>
 ${exercise()}
 <div id="p40Notice" role="status" ${!notice?'hidden':''}>${e(notice)}</div>
 <div class="p40actions">${j>0&&j<4?actions('prev','上一步'):''}${j<4?actions('next',['选择测点','观察波形','去核算','提交判定'][j],'primary'):actions('retry','重新作答')+actions('new','独立复测','primary')}
 ${j<4?actions('hint','提示 '+row.hints+'/'+pack.hints.length,'p40plain',row.hints>=pack.hints.length?'disabled':''):''}</div>
 ${hints.length?`<ol class="p40hints">${hints.map(h=>'<li>'+e(h)+'</li>').join('')}</ol>`:''}
 <p class="p40minor">${row.credit?'首次通过记录 · '+credits[row.credit]:row.hints?'已查看提示，正确后计辅助完成。':row.attempts||row.probeMiss?'本次为纠错练习。':'首次独立答对计入专项记录。'}${isTest(row)?' 独立复测。':''}</p>`;
}
function draw(reset=false){
 if(currentStep()>=2)capture();
 const stats=Object.values(state.rows).filter(belongs),count=k=>stats.filter(r=>r.credit===k).length;
 const pos=reset?0:dialog.scrollTop;
 dialog.innerHTML=head()+`<div class="p40main"><section id="p40left">${left()}</section><section id="p40right">${right()}</section></div>
 <div class="p40foot"><span id="p40Save">${e(H.storageError()||'专项自动保存 · 原课成绩不变')}</span><span>独立 ${count('independent')}　辅助 ${count('assisted')}　纠错 ${count('retry')}　·　${supplied?'已接入内容模块':'天狼正式内容待联验'}</span></div>`;
 dialog.scrollTop=pos;
}
function warn(msg){notice=msg;const out=by('p40Notice');out.hidden=false;out.textContent=msg;out.scrollIntoView({block:'nearest'})}
function next(){
 const j=currentStep();
 const required=[['prediction'],['probe'],['t30','t70','definition'],['rise','current','timeUnit','currentUnit','timeOK','currentOK','evidence']][j];
 if(j>=2&&wave.uncertain){ui.view='scope';draw();warn('请先精测有效上升沿，再完成核算。');return}
 if(required.some(k=>!row.a[k]?.trim()))return warn('请填完这一步的选择和读数。');
 if(j===1&&row.a.probe!==String(pack.probe.correct)){
   row.probeMiss=true;store();return warn(pack.probe.feedback);
 }
 if(j===3)P.submit(row,pack,wave);
 go(stages[j+1]);
}
function bench(){
 const link=P.link(row.c),cond=row.c;
 dialog.close();
 const onReturn=()=>{if(id===39){draw();dialog.showModal()}};
 H.launch('mirror',link.doc,{...link,pair40:cond,hideDelta:isTest(row)&&!row.attempts,backText:'返回专项',onReturn,onGrade:onReturn,
   info:'第 40 课临时副本。观察 C1 两端，S1 闭合拉低，断开后复测释放沿。'+(cond.tolPct?'电阻已按 +5% 设置。':'')+'试改不写回课堂和专项。',onGuide:()=>{if(row.stage!=='result')P.hint(row,pack)}});
}
function remember(ev){
 const t=ev.target,k=t.dataset.p40field;
 if(!k||!t.matches('input,select'))return;
 row.a[k]=t.value;store();
}
dialog.addEventListener('input',ev=>{if(ev.target.type==='text')remember(ev)});
dialog.addEventListener('change',ev=>{
 const t=ev.target;
 if(t.dataset.p40field){if(t.type!=='text')remember(ev);return}
 if(t.id==='p40Case'){
   if(t.value==='lesson')return activate('lesson',classroom());
   if(t.value.startsWith('case')){const c=pack.cases[+t.value.slice(4)];return activate(c.id,c)}
   const r=state.rows[t.value];if(belongs(r))activate(r.caseId,r.c);
 }else if(t.id==='p40Factor'){chosenField=t.value;draw()}
});
dialog.addEventListener('click',ev=>{
 const point=ev.target.closest('[data-pp^="inPart:"],[data-region],[data-pv]');
 if(point){
   const {pv,value,pp,region}=point.dataset;
   if(pv==='tab'){ui.tab=value;ui.pin=0}
   else if(pv==='drive')ui.drive=value;
   else ui.pin=Number(value??region??pp?.split(':')[1]);
   by('p40left').innerHTML=left();return;
 }
 const b=ev.target.closest('[data-p40]');if(!b)return;
 switch(b.dataset.p40){
 case 'close':P.back(()=>dialog.close());break;
 case 'hint':P.hint(row,pack);draw();store();break;
 case 'next':next();break;
 case 'prev':go(stages[currentStep()-1]);break;
 case 'new':chooseTest();break;
 case 'retry':row.a={};go('predict');break;
 case 'swap':{
   const c={...row.c,[chosenField]:Number(by('p40Value').value)};
   const preset=pack.cases.find(it=>same(it,c));
   activate(preset?.id||'adjust',c);break;
 }
 case 'views':case 'scope':ui.view=b.dataset.p40;by('p40left').innerHTML=left();break;
 case 'bench':bench();break;
 case 'load':{
   const c={...row.c,cPf:row.c.cPf+(row.c.cPf>350?-50:50)};
   ui.overlay=ui.overlay?null:PairEdge.sample(P.link(c).doc,{fine:row.fine,limitNs:c.limitNs});
   by('p40left').innerHTML=left();break;
 }
 case 'fine':
   wave=null;ui.overlay=null;row.fine=true;delete row.a.t30;delete row.a.t70;notice='请按精测后的交点重新读数。';draw();store();break;
 }
});
window.PairStudy={refresh};refresh();
})();
