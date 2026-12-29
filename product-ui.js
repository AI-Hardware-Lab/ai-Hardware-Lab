(()=>{
'use strict';
const X=PulsePlus,{e,btn,html,select,msg,body,save,g}=X,A=LabProduct,S=LabSheet;
let o;
function enter(n){
 const d=A.item(n),s=A.current(g(),n);o={n,d,s,flash:'',zoom:0,x:0,y:0};save();
}
const volts=x=>x===null?'—':A.fmt(x)+' V';
const partAt=id=>o.d.sheet.parts.find(p=>p.id===id);
const active=()=>o.s.view===0?o.s.part:o.s.view===1?o.s.guess:o.s.picked;
const operating=()=>o.d.modes[o.s.view===2?0:o.s.mode];
const values=()=>o.s.view===2&&!o.s.fixed?A.defect(o.d,o.s).v:operating().v;
const label=p=>p.id+'  '+S.value(p,operating());
function draw(scroll){
 const prev=body.querySelector('.pdWindow');if(prev){o.x=prev.scrollLeft;o.y=prev.scrollTop}
 X.draw();
 if(scroll&&body.querySelector(scroll))body.querySelector(scroll).scrollIntoView({behavior:'instant',block:'nearest'});
}
function selected(){
 const {d,s}=o;
 return select('pdPick',['元件','我的判断','待查位号'][s.view],[...(s.view?[[ '', '在图上选或从此处选择' ]]:[]),...d.sheet.parts.map(p=>[p.id,label(p)])],active(),s.view===1&&s.found||s.view===2&&s.fixed?'disabled':'');
}
function pinButtons(p){
 const {d,s}=o;
 return `<div class="ppRow pdPins">${p.pins.map(pin=>{
   const id=pin.net,lab=(p.kind==='IC'?pin.name+' → ':pin.name==='a'?'① ':'② ')+id;
   return btn('pdNet:'+id,lab,s.net===id?'pdSel':'','title="点选网络 '+e(id)+'"');
 }).join('')}</div>`;
}
function details(){
 const {d,s}=o,p=partAt(s.part),c=d.cards[p.id],next=d.ids.find(id=>id!==p.id&&!s.seen.includes(id))||d.ids[(p.index+1)%d.ids.length];
 return `<section id="pdInfo" class="ppCard ppStack">
  <div class="ppSplit"><div class="ppOver">${p.index+1} / ${d.ids.length}　已读 ${s.seen.length} 件</div>${btn('pdNext:'+next,s.seen.includes(p.id)?'下一件 →':'读完 · 下一件 →')}</div>
  ${selected()}${pinButtons(p)}<div class="ppRow">${btn('pdAsk','问 '+p.id+' 的作用')}</div>
  <div class="pdNotes">${[['它做什么',c.role],['型号与取值',c.value],['去掉会怎样',c.absent],['怎样验证',c.measure]].map(([a,b])=>`<div><b>${e(a)}</b><p>${e(b)}</p></div>`).join('')}</div>
  <div class="ppRow">${btn('pdSeen',s.seen.includes(p.id)?'✓ 已读':'标为已读','',s.seen.includes(p.id)?'disabled':'')}${btn('pdView:1','试一道识图题','primary')}</div>
 </section>`;
}
function quiz(){
 const {d,s}=o,[target,ask]=A.question(d,s),p=partAt(target);
 const cue=p.nets.filter(x=>!/GND|VSS/.test(x))[0]??p.nets[0];
 return `<section id="pdInfo" class="ppCard ppStack">
 <div class="ppOver">识图练习　${(s.seed+s.drill)%d.find.length+1} / ${d.find.length}</div>
 <h3>${e(ask)}</h3>${selected()}
 ${s.guess?pinButtons(partAt(s.guess)):''}
 ${s.found?msg('找到 '+target+'。'+d.cards[target].role+' '+d.cards[target].value,'ok'):s.asked?msg('这个位号未满足题意。先沿电流路径或信号流向判断，再选一次。','bad'):''}
 ${s.clue&&!s.found?msg('先追踪 '+cue+' 相连的引脚。提示后的判断记作辅助练习。'):''}
 <div class="ppRow">${s.found?btn('pdAgain','下一题','primary')+btn('pdView:2','开始检修'):btn('pdCheck','检查判断','primary',s.guess?'':'disabled')+btn('pdHint','提示','',s.clue?'disabled':'')}</div>
 </section>`;
}
function meter(){
 const {d,s}=o,v=A.meter(d,values(),s.red,s.black),z=s.view===2,links=d.meter.map(key=>[key,key]);
 const sets=d.domain&&d.domain.map(str=>str.split(' '));
 const cross=sets&&!sets.some(a=>a.includes(s.red)&&a.includes(s.black));
 const booked=z&&(s.fixed?s.recheck:s.readings).includes(s.red+'/'+s.black);
 const match=z&&A.defect(d,s).marks.some(([a,b])=>a===s.red&&b===s.black);
 return `<section class="ppCard ppStack pdVolts" id="pdMeter">
 <div class="ppSplit"><b>直流电压　红 − 黑</b>${btn('pdFlip','交换表笔 ⇄')}</div>
 <output class="pdDisplay" aria-live="polite"><span>${e(s.red)} − ${e(s.black)}</span><strong>${volts(v)}</strong></output>
 <div class="ppTwo">${[['red','红表笔'],['black','黑表笔']].map(([k,t],i)=>`<div class="ppStack">${btn('pdLead:'+i,s.active===i?'● 点图接'+t:'○ 选择'+t,'pdLead '+k,'aria-pressed="'+(s.active===i)+'"')}${select('pd'+k,t,links,s[k])}</div>`).join('')}</div>
 ${v===null?msg(cross?'两侧没有给定共同参考，不能把两个局部电位直接相减。请将两支表笔接在同一电气域。':'这个点在当前状态悬空、动态变化或未建模，不提供确定直流值。','bad'):''}
 ${z&&!s.signed?btn('pdRead',booked?'✓ 已记下这组':match?(s.fixed?'记录复测':'记录故障读数'):'按表中极性选择测点','primary',booked||!match||v===null?'disabled':''):''}
 ${o.flash?msg(o.flash):''}
 </section>`;
}
function repair(){
 const {d,s}=o,f=A.defect(d,s),marks=f.marks,got=s.readings.length===marks.length;
 const id=A.faultIndex(d,s);
 const rows=marks.map(([a,b],i)=>{
   const key=a+'/'+b,seen=s.readings.includes(key),after=s.recheck.includes(key);
   return `<div class="pdMeasureRow"><span>${e(a+' − '+b)}</span><b>${seen?volts(A.meter(d,f.v,a,b)):'—'}</b><b>${after?volts(A.meter(d,d.modes[0].v,a,b)):'—'}</b>${(s.fixed?after:seen)?'<em>✓</em>':btn('pdSet:'+i,'接表','','aria-label="接表 '+e(a+' 减 '+b)+'"')}</div>`;
 }).join('');
 const estimation=got?`<div class="ppStack pdExpect">
 <b>${e(f.test.join(' − '))}　正常应是多少伏？</b>
 ${s.predicted?msg('基准通过，约 '+volts(f.target)+'。请结合偏差定位。','ok'):`<div class="ppRow"><input type="text" aria-label="预计正常电压，单位伏" data-field="pdVal" value="${e(s.estimate)}" maxlength="32" placeholder="基准值 / V">${btn('pdPredict','核对基准','primary')}</div><small>填数字，误差取 5% 或 0.03 V 中的较大值。</small>${s.tried?msg('这个值不在正常范围内，请注意表笔方向和基准工况。','bad'):''}`}
 </div>`:'';
 return `<section id="pdInfo" class="ppCard ppStack">
 <div class="ppSplit"><div class="ppOver">检修工单　${id+1} / ${d.faults.length}</div><span class="ppPill">已复测 ${d.faults.filter((_,i)=>s.passed&(1<<i)).length} 份</span></div>
 <h4>${e(f.symptom)}</h4>
 <div class="ppFine">故障前基准为「${e(d.modes[0].name)}」。图纸显示设计接法，实际读数来自这份故障工单。</div>
 <div class="pdMeasure" aria-label="检修记录"><div class="pdMeasureRow"><small>红 − 黑</small><small>故障</small><small>复测</small></div>${rows}</div>
 ${got?'':'<small>逐行接表后，用电压表记录。红黑顺序与表格相同才归入对应行。</small>'}
 ${estimation}
 ${s.fixed?`${msg('修复 '+f.part+'。'+f.reason+' '+f.repair,'ok')}${s.signed?msg('本单已于 '+s.signed+' 完成复测。','ok')+btn('pdAdvance','下一份工单 →','primary'):msg('已切回基准板。按同样的极性逐点复测，读数全部记录后结单。')}`:`
 ${s.predicted?selected()+btn('pdFix','提交定位并修复','primary',s.picked?'':'disabled'):''}
 ${s.called?msg('这个元件不能解释全部现象。保留当前测量，再检查异常点前后的器件。','bad'):''}
 ${s.assist?msg('正常板的 '+f.test.join(' − ')+' 约为 '+volts(f.target)+'。'+d.cards[f.part].measure+' 本单使用了提示。'):btn('pdHint','看测量提示 · 计辅助练习')}
 `}
 </section>`;
}
function graphic(){
 const {d,s,zoom}=o,m=operating(),probe=s.view!==1,showPart=active();
 const svg=S.paint(d.sheet,{selected:showPart,seen:!s.view?s.seen:[],net:s.net,red:probe?s.red:'',black:probe?s.black:'',
   switches:m.switches,tags:m.tags,repaired:s.view===2&&s.fixed?s.picked:''});
 const net=d.sheet.nets[s.net];
 return `<div class="ppCard ppStack pdGraph">
 <div class="ppSplit"><strong>${e(d.subtitle)}</strong><div class="ppRow">${btn('pdZoom',zoom?'适应':'放大','', 'aria-pressed="'+!!zoom+'"')}${btn('pdWide',zoom===2?'缩回':'展开全图','', 'aria-pressed="'+(zoom===2)+'"')}</div></div>
 <div class="pdWindow${zoom?' large':''}" tabindex="0" style="--pdW:${d.sheet.width}px" role="region" aria-label="原理图，可放大后滚动">${svg}</div>
 <small>点元件看位号，点走线或端点追踪同名网络。实心圆表示连接，交叉处无圆点表示跨过。${probe?'点线接入当前表笔。':''}</small>
 <div class="pdNetInfo">${select('pdWire','追线',d.nets.map(a=>[a,a]),s.net)}<div><b>${e(net.net)}　·　${net.pins.length} 脚</b><div class="ppFine">${net.pins.map(pin=>e(pin.key)).join('　')}</div></div></div>
 </div>`;
}
function condition(){
 const {d,s}=o,m=operating();
 return `<section class="ppCard ppStack">
  <div class="ppRow">${d.modes.map((q,i)=>btn('pdMode:'+i,q.name,'','aria-pressed="'+(s.mode===i)+'"')).join('')}</div>
  ${m.stats?.length?`<div class="pdStats">${m.stats.map(([k,v])=>`<div><small>${e(k)}</small><b>${e(v)}</b></div>`).join('')}</div>`:''}
  <p>${e(m.why)}</p>
 </section>`;
}
function show(){
 const {d,s,n}=o;
 const top=`<div class="ppSplit">
 ${select('pdBoard','产品图纸 · 切换到对应课程',A.list.map(a=>[a.id,a.id+'　'+a.title]),d.id)}
 <div class="ppRow">${['逐件读图','识图练习','检修工单'].map((v,j)=>btn('pdView:'+j,v,'','aria-pressed="'+(s.view===j)+'"')).join('')}</div></div>`;
 const foot=`<section class="ppCard ppStack">
 <div class="ppSplit"><h4>读图笔记 · 第 ${n} 课</h4><div class="ppRow">${btn('tab:deep','回到本课推导')}${window.LabBoard?btn('to:board:'+n+':'+d.pcb,'转到 PCB 练习'):''}</div></div>
 <label class="ppField">电流从哪来、经过哪些位号、测什么能证实判断<textarea data-field="pdText" rows="3" maxlength="1300" placeholder="写下测点和预期值，以及还不能排除的原因">${e(s.notes)}</textarea></label>
 <p class="ppFine">${e(d.scope)} 图为按公开资料绘制的功能节选，仪表使用预设工况或简化计算，未运行整机仿真。查厂商原图需联网。</p>
 <div class="ppRow">${d.source.map(([label,url])=>`<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)} ↗</a>`).join('')}</div>
 </section>`;
 return `<div class="ppStack pdDesk">${top}
 ${s.view===0?msg(d.focus):''}
 <div class="ppCols${o.zoom===2?' pdLarge':''}">
 <div class="ppStack">${graphic()}${!s.view?condition():''}${s.view!==1?meter():''}</div>
 ${!s.view?details():s.view===1?quiz():repair()}
 </div>${foot}</div>`;
}
function mount(){
 const a=body.querySelector('.pdWindow');
 a.scrollLeft=o.zoom?o.x:0;a.scrollTop=o.zoom?o.y:0;
}
function pick(id){
 const {s,d}=o;if(!d.ids.includes(id))return;
 if(s.view===0)s.part=id;
 else if(s.view===1&&!s.found){s.guess=id;s.asked=false}
 else if(s.view===2&&!s.fixed){s.picked=id;s.called=false}
 const p=partAt(id);
 if(p&&s.view!==2)s.net=p.nets[0];
}
function setWire(val,lead){
 const {s,d}=o;
 if(!d.nets.includes(val))return;
 s.net=val;
 if(lead&&s.view!==1){
   if(!d.meter.includes(val)){o.flash=val+' 为动态节点或未建模，已高亮网络，表笔未改变。';return}
   s[s.active?'black':'red']=val;
 }
}
function action(k,args){
 const {n,d,s}=o,a=args[0],i=+a,f=A.defect(d,s);
 o.flash='';let target='';
 if(k==='pdAsk'){PartGuide.show({product:d,selected:s.part,lesson:n});return}
 if(k==='pdView'){s.view=i;o.zoom=o.x=o.y=0}
 else if(k==='pdZoom'||k==='pdWide'){
   o.zoom=k==='pdZoom'?(o.zoom?0:1):(o.zoom===2?0:2);draw();return;
 }
 else if(k==='pdMode')s.mode=i;
 else if(k==='pdSeen'||k==='pdNext'){
   if(!s.seen.includes(s.part))s.seen.push(s.part);
   if(k==='pdNext')pick(a);
 }
 else if(k==='pdPart'){pick(a);target=s.view===2&&!s.predicted?'':'#pdInfo'}
 else if(k==='pdNet')setWire(a,true);
 else if(k==='pdLead'){s.active=i;s.net=s[i?'black':'red']}
 else if(k==='pdFlip'){[s.red,s.black]=[s.black,s.red];s.net=s[s.active?'black':'red']}
 else if(k==='pdSet'){
   [s.red,s.black]=f.marks[i];s.active=0;s.net=s.red;target='#pdMeter';
 }
 else if(k==='pdRead'){
   const v=A.measure(g(),n,s.red,s.black);
   if(v===null)return;
   o.flash=s.red+' − '+s.black+' 已记录为 '+volts(v)+'。';target='#pdInfo';
 }
 else if(k==='pdCheck')A.find(g(),n);
 else if(k==='pdAgain'&&s.found){Object.assign(s,{drill:s.drill+1,found:false,guess:'',asked:false,clue:false})}
 else if(k==='pdHint')A.assist(g(),n,s.view===1);
 else if(k==='pdPredict'){
   if(!Number.isFinite(LabDrills.number(s.estimate))){body.querySelector('[data-field=pdVal]')?.focus();X.status('先输入以伏为单位的数值。');return}
   A.predict(g(),n);
 }
 else if(k==='pdFix'){A.repair(g(),n);target='#pdInfo'}
 else if(k==='pdAdvance'){A.advance(g(),n);target='#pdInfo'}
 else return;
 save();draw(target);
}
function input(t,k){
 if(k==='pdText'){o.s.notes=t.value;save()}
 if(k==='pdVal'){o.s.estimate=t.value;o.s.tried=false;save()}
}
function change(t,k){
 const v=t.value,{s,d,n}=o;
 o.flash='';
 if(k==='pdBoard'){X.open('product',A.list[+v-1].lesson);return}
 if(k==='pdPick')pick(v);
 else if(k==='pdWire')setWire(v,false);
 else if(k==='pdred'||k==='pdblack'){s[k.slice(2)]=v;s.net=v;s.active=+(k==='pdblack')}
 else return;
 save();draw();
}
X.register('product',{label:'产品拆解',enter,show,action,input,change,mount,keydown(t,k,ev){
 if(k==='pdVal'&&ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();action('pdPredict',[])}
}});
})();
