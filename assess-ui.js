/* A single schematic with no visible course name, a logbook for symptomatic
   tests and a separate trial board with an independent acceptance report. */
(()=>{
'use strict';
const X=PulsePlus,{C,E,M,P,H,K,$,e,btn,html,opts,select,title,msg,board,fmt,part,byPart,draw,rig,save,record,assist,g}=X;
const A=LabAssess,F=LabChallenge,B=LabMission,D=LabDesign;
const note=(id,text,value,limit=500)=>`<label class="ppField">${e(text)}<textarea rows="3" data-field="${id}" maxlength="${limit}">${e(value)}</textarea></label>`;
const prompt=(state,n,k,l,text)=>{
 const used=g().path?.course[n]?.tasks[k];
 const shown=used?.token===String(state.seed)&&(used.help&1<<(l-1));
 return shown?msg(text):btn('hint:'+k+':'+l,'提示 '+l,'plain');
};
const roll=(which,t)=>btn('fresh:'+which,t,'plain');
const hasHint=(n,key,seed)=>{const t=g().path?.course[n]?.tasks[key];return t?.token===String(seed)&&t.help};
const confirm=(k,callback)=>{
 const box=$('trialConfirm');if(!box)return;
 box.innerHTML=`<div class="ppMsg bad">更换当前任务会替换本轮作答${k==='exam'?'和考核草稿':''}。累计成绩保留。
 <div class="ppRow">${btn('confirm','确认换题','primary')}${btn('keep','保留当前题')}</div></div>`;
 box.onclick=ev=>{const b=ev.target.closest('[data-pp]');if(b){box.replaceChildren();if(b.dataset.pp==='confirm')callback()}};
 box.scrollIntoView({block:'nearest'});
};
let r;
function loadRead(n,params){
 const state=A.get(g(),n,'read',params?.renew||false,params?.blind||false),k=K.get(n);
 r={state,n,k,...A.assemble(k,state.seed)};
 save();
}
function viewRead(){
 const {state:s,n,k,qs,d,name,sense,pins}=r;
 const ok=s.passed,checked=s.checked,blocked=checked;
 const sheet=board(d,[name,sense]).replace(/<title>.*?<\/title>/g,'');
 const step=(item,i)=>{
   const acted=checked||ok,right=+s.answer[i]===item.solution&&s.answer[i]!=='';
   return `<section class="ppCard ppStack"><h4>${e(item.ask)}</h4>
    <div class="rqOptions">${item.options.map((text,j)=>`<label class="rqOption ${acted&&s.answer[i]===String(j)?right?'pass':'fail':''}">
      <input type="radio" name="rr${i}" data-field="rr${i}" ${s.answer[i]===String(j)?'checked':''} ${blocked?'disabled':''} value="${j}"><span>${e(text)}</span></label>`).join('')}</div>
     ${acted?msg(right?'✓ '+item.note:(i===0?'核对器件符号及端子标记。':i===1?'先看该元件接到哪两个节点，它承担哪些支路的电流？':'先沿着电表正端找一个等电位引脚，再去找负端。'),right?'ok':'bad'):''}
   </section>`;
 };
 const t=ok?'第 '+n+' 课 · '+course[n-1].name:s.blind?'匿名抽图 · 跨课练习':'第 '+n+' 课 · 换图练习';
 return `<div class="ppSplit">${title(t,'先认符号，再顺着连线找作用','看右侧或下方的三个问题。位号、排布和表笔位置会随题目变化。')}
 <div class="ppRow">${roll('again','同课换图')+roll('mix','跨课盲抽 ↗')}</div></div>
 <div id="trialConfirm"></div>
 <div class="ppCols readLayout">
  <div class="ppStack ppStay">
   <div class="ppCard ppStack">
    <div class="ppSplit"><b>任务板　${s.seed.toString(36).toUpperCase()}</b><small>点击一个符号查看它的端子</small></div>
    <div class="ppCanvas">${sheet}</div>
    <div class="ppRow"><span class="ppPill" style="color:#1c56a9;background:#e7f1ff">蓝色 · ${e(name)}</span><span class="ppPill">绿色 · ${e(sense)} 电压表</span><small>本题按理想电表判断</small></div>
    <div id="rPins" class="ppFine">${e(name)}　${e(pins)}</div>
   </div>
   ${ok?`<div class="ppCard ppStack"><h4>✓ 三项均已通过</h4><p>${e(r.role.role)}。</p><div class="ppRow">${btn('readRig','实测这张图 ↗','primary')+btn('to:fault','去排查故障')+btn('course:'+n,'重看第 '+n+' 课')}</div></div>`:
   X.mode()===2?'':`<div class="ppCard ppStack"><h4>观察建议</h4>${prompt(s,n,'read',1,'同一点上可接多只元件。电压表正端到负端的读数必须写明参考方向。')}${prompt(s,n,'read',2,'本课主要考查'+LabConcepts.info(n).focus+'。'+LabConcepts.info(n).guide)}</div>`}
  </div>
  <div class="ppStack">${qs.map(step).join('')}
   <div id="readError" role="status"></div>
   <div class="ppRow">
    ${ok?roll('mix','下一张陌生图 →'):checked?btn('rRetry','重新判断','primary')+btn('rReveal','查看逐题分析'):btn('rGrade','提交三项判断','primary')}
    ${ok?btn('readRig','测量验证'):''}
   </div>
  </div>
 </div>`;
}
function blind(v){
 $('plus').classList.toggle('isBlind',v);$('plusLesson').disabled=v;
 if(v)document.title='匿名识图 | PulseLab';
 else document.title=(id+1)+' · '+active.name+' | PulseLab 硬件学习';
}
X.register('read',{label:'陌生识图',enter:loadRead,show:viewRead,
 mount(){blind(r.state.blind&&!r.state.passed)},
 exit(){blind(false)},
 hit(ev){
    const t=ev.target.closest('[data-device],[data-label-for]');if(!t)return;
    const id=t.dataset.device||t.dataset.labelFor,p=E.at(r.d,id);
    $('rPins').textContent=id+'　'+C.pins(p).map(i=>E.describePin(p,i)).join('、');
    for(const y of X.body.querySelectorAll('[data-device]'))y.classList.toggle('ppOn',y.dataset.device===id);
 },
 change(t,k){if(/^rr\d$/.test(k)){r.state.answer[+k[2]]=t.value;save()}},
 action(key,[x,l]){
   const {state:s,n,k,qs,d,sense}=r;
   if(key==='fresh'){
      const next=()=>{
        let j=n;
        if(x==='mix')j=(n-1+1+Math.floor(Math.random()*(course.length-1)))%course.length+1;
        if(j!==n){
          const prior=A.shelf(g()).read[j];
          if(prior&&!prior.passed&&prior.answer.some(a=>a!=='')){prior.blind=true;X.open('read',j);return}
        }
        X.open('read',j,{renew:true,blind:x==='mix'});
      };
      if(s.passed||!s.answer.some(a=>a!==''))next();else confirm('read',next);
   }
   if(key==='rGrade'){
      if(s.answer.some((a,i)=>!qs[i].options[a])){$('readError').innerHTML=msg('三个问题都要作答。','bad');return}
      const ok=qs.map((a,i)=>a.solution===Number(s.answer[i]));
      s.checked=true;s.passed=ok.every(Boolean);
      record('identify',s.seed,ok[0],{type:'symbol',label:'识别器件符号'});
      record('read',s.seed,ok[1]&&ok[2],{type:!ok[1]?'role':'connect',label:!ok[1]?'元件在电路中的作用':'等电位与端子'});
      draw(false);
   }
   if(key==='rRetry'){s.checked=false;save();draw(false)}
   if(key==='rReveal'){
      assist('read',s.seed,3);assist('identify',s.seed,3,n,false);
      $('readError').innerHTML=msg(qs.map(({options,solution,note},j)=>(j+1)+'　'+options[solution]+'。'+note).join('　'));
   }
   if(key==='hint'){assist('read',s.seed,+l);assist('identify',s.seed,+l,n,false);draw()}
   if(key==='readRig')rig(d,sense+'.v','用表笔复核 '+sense+' 的正负端，再比较输入和输出。');
 }
});
let f;
function loadFault(n,args){
 const s=A.get(g(),n,'faults',args?.renew||false),model=A.entryFault(n,s);
 const pins=E.pins(model.d).filter(k=>E.at(model.d,k.split(':')[0]).type!=='ground');
 const log=s.log.filter(x=>model.usable(x));
 f={n,s,pins,...model,expr:log.at(-1),red:pins[0],black:'GND',pos:0,current:'',show:false};
 save();
}
const actions={set:'按原理图标称值换料或恢复设置',open:'补焊断开的端子',joint:'清理接触面并重做低阻连接',reverse:'按正确方向重装'};
const diagComment=()=>{
 const {s,n,measure,usable,t,detail}=f;
 return s.log.length?`<div class="trialLog">${s.log.slice().reverse().map((key,index)=>{
    if(!usable(key)){
      const id=key.split('.')[1],fault=t[0]===id;
      return `<div><b>离线核查 · ${e(id)}</b>${fault?msg(detail(),'bad'):'　与标称参数、引脚和接触情况相符。'}</div>`;
    }
    const r=measure(key),peak=fmt(r.dtPeak,r.unit,5);
    return html('log:'+String(s.log.length-1-index),`<b>${e(F.display(f.d,key))}</b><span class="${r.changed?'ppWarn':''}">最大偏差 ${e(peak)}　${r.changed?'异常':'接近'}</span>`,'logBtn');
 }).join('')}</div>`:msg('先测两个不同位置，至少一处应显示异常。图中元件参数为正常设计值。');
};
function faultChart(){
 const {expr,d,measure,s}=f;
 if(!expr)return '';
 const r=measure(expr),j=f.pos,now=f.pos=Math.min(r.lines[0].length-1,Math.max(0,j)),a=r.lines[0][now],b=r.lines[1][now],m=fmt(r.dtPeak,r.unit,5);
 return `<div class="ppStack"><div class="ppSplit"><h4>${e(F.display(d,expr))}</h4><span class="ppPill">${r.changed?'检出偏差':'接近参考'}</span></div>
 <div class="ppTwo"><div><small style="color:#145aba">╌╌ 正常板</small><div class="ppMetric" id="tmGood">${e(fmt(a,r.unit,5))}</div></div><div><small style="color:#008972">━ 故障板</small><div class="ppMetric" id="tmBad">${e(fmt(b,r.unit,5))}</div></div></div>
 ${X.chart(r.lines,r.dt,r.unit,'tCursor','正常板与故障板对比')}
 <div class="ppRow trialSlider"><input type="range" data-field="tTime" min="0" max="959" value="${now}" aria-label="对照波形的采样时刻"><b id="tmAt"></b>${btn('peak','最大偏差')}</div>
 <div class="ppFine">在 ${e(fmt((r.index+1)*r.dt,'s',5))} 处差值最大，为 ${e(m)}。以参考峰值的 0.5% 或测量下限中较大者为判据。</div>
 </div>`;
}
function updateCursor(){
 if(!f.expr||!$('tCursor'))return;
 const r=f.measure(f.expr),j=f.pos,a=r.lines[0][j],b=r.lines[1][j],c=$('tCursor');
 $('tmGood').textContent=fmt(a,r.unit,5);$('tmBad').textContent=fmt(b,r.unit,5);
 $('tmAt').textContent=fmt((j+1)*r.dt,'s',5);
 c.setAttribute('transform','translate('+(105+602*j/959)+',0)');
 const lo=+c.dataset.low,hi=+c.dataset.high;
 c.querySelector('circle').setAttribute('cy',17+114*(hi-b)/(hi-lo));
 X.body.querySelector('[data-field=tTime]').value=j;
}
function viewFault(){
 const {n,s,k,d,t,witness,pins,red,black,expr,evidence,usable,measure}=f;
 const pic=board(d,[]),ok=evidence(),u=s.passed;
 const prime=E.channels(d).map(p=>[p.id+'.i',p.id+' · 流入'+E.describePin(p,0)]);
 const terminal=pins.map(key=>[key,E.pinName(d,key)]);
 const label=u?'✓ 已修复并复测':s.diagnosed?'已定位，待修复':s.log.length?'分析测量记录':'先测量';
 const help=X.mode()===2||u?'':`<div class="ppCard ppStack"><h4>需要一点方向？</h4>
   ${prompt(s,n,'random',1,'先从供电和参考地开始，再逐段向负载移动。电压相等的两个点，电流不一定相等。')}
   ${prompt(s,n,'random',2,'有信息量的测量为 '+F.display(d,witness)+'。若是电压，把红、黑笔分别接到两端。')}
   ${hasHint(n,'random',s.seed)&2?btn('witness','按建议测一次','subtle'):''}
   ${prompt(s,n,'random',3,'沿异常路径重点核查 '+t[0]+'。用下方离线检查确认原因。')}
 </div>`;
 const take=`<div class="ppCard ppStack">
   <div class="ppSplit"><h3>1　选测点</h3><small>示波器与电流探头</small></div>
   <div class="ppTwo break">${select('red','红笔 +',terminal,red)}${select('black','黑笔 −',[['GND','GND · 公共地'],...terminal],black)}</div>
   ${btn('voltage','测两点电压','primary')}
   <div class="ppRow trialCurrent">${select('current','或测支路电流',prime,f.current)}${btn('current','测电流','subtle')}</div>
   <div id="tErrors" role="alert"></div><small>换测点自动记录。点击图中的元件，可把表笔放在它的前两个引脚。</small>
 </div>`;
 const report=`<div class="ppCard ppStack">
   <div class="ppSplit"><h4>2　比较证据</h4><span class="ppPill">${s.log.filter(usable).length} 个测点</span></div>
   ${diagComment()}
   <small>同一对表笔交换方向仅算一次。可在有两处读数后进行离线核查，模拟断电、隔离并检查所选元件和焊盘。</small>
   ${note('why','我的排查依据',s.why,300)}
 </div>`;
 const diagnosis=`<div class="ppCard ppStack">
  <h3>3　定位并修复</h3>
  ${!s.diagnosed?`
   ${select('suspect','怀疑的元件',[['','先选元件'],...byPart(d)],s.part)}
   ${btn('inspect','离线核查选中元件','subtle')}
   ${select('kind','故障性质',[['','先选故障性质'],...Object.entries(F.typeText)],s.kind)}
   ${btn('diagnose','提交诊断','primary')}${s.checked?msg('诊断和当前故障不符。对照异常节点，再做一次针对性的核查。','bad'):''}`:
   `${msg('定位正确。'+f.detail(),'ok')}
    ${s.restored?msg('已按设计恢复元件和端子。下一步用同样的探头复测。'):select('repair','修复方案',[['','选择处理方法'],...Object.entries(actions)],s.repair)}
    ${s.restored?btn('retest','执行修复后复测','primary'):btn('repair','应用修复','primary')}`}
  <div id="diagError" role="status"></div>
 </div>`;
 const test=u?fixedView():'';
 return `<div class="ppSplit">${title('第 '+n+' 课　/　'+label,'单一故障 · 随机盲测','只给出正常设计图。实际板上有一处装配、接触或参数异常，先测量再选处理方法。')}
 ${roll('fault','再抽一个故障')}</div><div id="trialConfirm"></div>
 <div class="ppCols"><div class="ppStack">
   ${test}
   <div class="ppCard ppStack"><h4>设计图　<span class="ppFine">${e(course[n-1].name)} · 非故障现场图</span></h4>
   <div class="ppCanvas">${pic}</div>
   <details><summary>查看标称配置和端子</summary>${partsTable(d)}</details></div>
   <div id="pairedChart" class="ppCard ppStack" ${expr?'':'hidden'}>${faultChart()}</div>
   ${report}
 </div><div class="ppStack">
   ${!u?take+diagnosis+help:msg('已保留本次排查记录和修复前的对照波形。')+btn('to:exam','进入独立设计','primary')}
 </div></div>`;
}
function partsTable(d,mutable=[]){
 return `<div class="trialParts">${E.channels(d).map(p=>{
 const info=Object.keys(p).filter(k=>!['id','type','rot','x','y'].includes(k)&&!(k==='byte'&&p.wave<5)&&!(k==='duty'&&p.type==='generator'&&p.wave!==1)).map(k=>mutable.includes(p.id+'.'+k)?'自选'+LabGrade.fieldInfo(p,k)[0]:LabGrade.describe(p,k));
 return `<div><b>${e(part(p))}</b><span>${e(info.join(' · ')||C.pins(p).map(i=>E.describePin(p,i)).join(' / '))}</span></div>`;
 }).join('')}</div>`;
}
function fixedView(){
 const {detail,witness,n,restored,d}=f,{before,fixed}=restored(),j=before.index;
 const cell=a=>fmt(a,before.unit,5);
 return `<div class="ppCard ppStack"><h3>✓ 复测通过</h3>${msg(detail()+' 已恢复标称连接和参数。','ok')}
 <b>${e(F.display(d,witness))} · ${fmt((j+1)*before.dt,'s',5)}</b>
 <div class="ppTwo">
  <div><small>修复前</small><div class="ppMetric">${cell(before.lines[1][j])}</div></div>
  <div><small>修复后 / 目标 ${e(cell(before.lines[0][j]))}</small><div class="ppMetric">${cell(fixed.lines[1][j])}</div></div>
 </div>
 ${X.chart([before.lines[1],fixed.lines[1]],fixed.dt,before.unit,'','维修前与维修后')}
 <small>蓝色虚线为故障状态，绿色为修复后。修复后与正常板全窗最大差值为 ${cell(fixed.dtPeak)}。</small>
 ${msg('回到板上　'+LabCards.list[n-1].pcb)}
 </div>`;
}
function grab(key,initial=false){
 const {s,usable,measure}=f;
 if(key.endsWith('.v')){const a=key.split('.')[0];key=a+':0|'+a+':1'}
 if(!usable(key)){if($('tErrors'))$('tErrors').innerHTML=msg('测点无效。','bad');return}
 if(key.includes('|')&&key.split('|')[0]===key.split('|')[1]){$('tErrors').innerHTML=msg('红黑笔在同一个引脚。换一个参考端再测。','bad');return}
 const rev=key.split('|').reverse().join('|');
 const list=s.log.filter(k=>k!==key&&k!==rev).slice(-19);
 f.expr=key;
 f.pos=measure(key).index;
 s.log=[...list,key];
 save('测量已记入本轮排查');draw();$('pairedChart')?.scrollIntoView({block:'nearest'});
}
function notice(text,where='diagError'){
 const b=$(where);if(b){b.innerHTML=msg(text,'bad');b.scrollIntoView({block:'nearest'})}
}
X.register('fault',{label:'随机排错',enter:loadFault,show:viewFault,mount:updateCursor,
 hit(ev){
   const b=ev.target.closest('[data-device],[data-label-for]');if(!b||f.s.passed)return;
   const id=b.dataset.device||b.dataset.labelFor;
   f.red=id+':0';f.black=id+':1';f.current=id+'.i';f.s.part=id;save();draw();
   X.body.querySelector('[data-field=red]')?.focus({preventScroll:true});
   X.body.querySelector('[data-field=red]')?.scrollIntoView({block:'nearest'});
 },
 change(t,k){
   if(k==='red'||k==='black'||k==='current')f[k]=t.value;
   if(k==='suspect'||k==='kind'||k==='repair'){f.s[k==='suspect'?'part':k]=t.value;save()}
 },
 input(t,k){
   if(k==='tTime'){f.pos=+t.value;updateCursor()}
   if(k==='why'){f.s.why=t.value;save()}
 },
 action(key,[x,l]){
   const {s,n,t,measure,usable,d}=f;
   if(key==='fresh'){if(!s.log.length||s.passed)X.open('fault',n,{renew:true});else confirm('fault',()=>X.open('fault',n,{renew:true}))}
   if(key==='current')grab(f.current||X.body.querySelector('[data-field=current]').value);
   if(key==='voltage')grab(f.red+'|'+f.black);
   if(key==='witness')grab(f.witness);
   if(key==='hint'){assist('random',s.seed,+l);draw()}
   if(key==='peak'){f.pos=measure(f.expr).index;updateCursor()}
   if(key==='log'){f.expr=s.log[+x];f.pos=measure(f.expr).index;draw();$('pairedChart').scrollIntoView({block:'nearest'})}
   if(key==='inspect'){
      if(s.log.filter(usable).length<2)return notice('请先在这块板上测两处，再切换至离线核查。');
      if(!s.part)return notice('请先选要检查的元件。');
      const k='inspect.'+s.part;
      s.log=[...s.log.filter(a=>a!==k).slice(-19),k];
      save();draw();X.body.querySelector('.trialLog')?.scrollIntoView({block:'nearest'});
   }
   if(key==='diagnose'){
      if(!f.evidence())return notice('请先记录至少两处不同的测量，其中至少一处能观察到故障。');
      if(!s.part||!s.kind)return notice('请选择元件和故障性质。');
      s.checked=true;s.diagnosed=s.part===t[0]&&s.kind===t[1];
      record('random',s.seed,s.diagnosed,{type:'locate',label:'根据测量证据定位故障'});draw();
   }
   if(key==='repair'&&s.diagnosed){
     if(!s.repair)return notice('请先选择一项修复方案。');
     if(s.repair!==t[1]){
       record('repair',s.seed,false,{type:'repair',label:'修复措施与故障不匹配'});
       return notice('处理方法无法消除已确认的故障，请重新选择。');
     }
     s.restored=true;save();draw();
   }
   if(key==='retest'&&s.diagnosed&&s.restored){
     const res=f.restored();
     if(res.fixed.changed)return notice('复测仍有偏差，暂未通过。');
     s.passed=true;record('repair',s.seed,true);draw(false);
   }
 }
});
let z;
const labName=t=>t.label+'　'+D.interval(t);
function loadExam(n,args){
 const state=A.get(g(),n,'exams',args?.renew||false),k=K.get(n),extra=B.cases(k,state.seed),target=B.goal(k,extra);
 z={n,k,state,extra,...target,grade:null,reason:''};
 if(args?.grade)gradeExam(false);
 else if(state.pass&&state.doc)try{z.grade=B.verify(k,state.doc,extra)}catch{}
 save();
}
function gradeExam(render=true){
 const {state:s,k,n,extra}=z;
 if(!s.doc?.wires.length){
   z.reason='请先在独立画布上完成接线，再提交。';if(render)draw(false);return;
 }
 z.grade=null;z.reason='';
 s.attempts++;
 try{z.grade=B.verify(k,s.doc,extra)}
 catch(err){z.reason=err.message}
 record('blank',s.seed,!!z.grade,{type:'connect',label:'电路接线或固定端条件'});
 record('design',s.seed,!!z.grade?.ok,{type:'limits',label:'设计指标与变化工况'});
 s.pass=!!z.grade?.ok;save();
 if(render)draw(false);
}
function openCanvas(){
 const {n,k,state:s,extra,rows,spec,paths}=z;
 const doc=s.doc||B.blank(k);
 const info='独立考核　'+spec.goal+'　可调整 '+paths.join('、')+'。';
 const brief=rows.map((r,j)=>(j+1)+'）'+(r.why||'')+' '+labName(r)).join('　');
 rig(doc,k.probe,info,null,{
   backText:'回到考核',brief,resetDoc:B.blank(k),
   onSave(current){s.doc=current},
   onGrade(){X.open('exam',n,{grade:true})}
 });
}
function viewExam(){
 const {n,state:s,rows,spec,k,paths,extra,grade,reason}=z,wire=s.doc?.wires.length||0;
 const hint=s.hint||0;
 const limits=rows.map((item,i)=>{
    const r=grade?.rows?.[i],ok=r?.ok;
    return `<div class="examGoal"><div class="ppSplit"><h4>${i+1}　${e(item.label)}</h4>${r?'<b class="'+(ok?'':'ppWarn')+'">'+(ok?'✓ 达标':r.value<item.low?'偏低':'偏高')+'</b>':''}</div>
    <p class="ppFine">${e(item.why||(item.overrides?Object.entries(item.overrides).map(([p,v])=>p+' = '+v).join('，'):'标称条件'))}</p>
    <b>${e(D.interval(item))}</b>${r?`<div><span class="ppFine">你的读数　</span><strong class="ppMetric">${e(fmt(r.value,r.unit,6))}</strong></div>`:''}</div>`;
 }).join('');
 return `<div class="ppSplit">${title('第 '+n+' 课　/　独立设计　·　任务 '+s.seed.toString(36).toUpperCase(),'从未接线的器件到多工况验收','自动保存独立草稿，不覆盖原有实搭、电路故障或自主设计草稿。')}
 ${roll('exam','更换工况')}</div>
 <div id="trialConfirm"></div>
 ${reason?msg('本次未通过。'+reason,'bad'):grade?msg(grade.ok?'✓ 本次考核通过。标称和变化工况均达标。':'本次通过 '+grade.rows.filter(t=>t.ok).length+' / '+rows.length+' 项。按偏高或偏低的读数继续调整。',grade.ok?'ok':'bad'):''}
 <div class="ppCols examCols">
  <div class="ppStack">
   <div class="ppCard ppStack">
    <div class="ppSplit"><h3>需求</h3><span class="ppPill">${hint?'使用过辅助':'独立作答'} · 提交 ${s.attempts} 次</span></div>
    <p>${e(spec.goal)}</p>${msg('允许调整 '+paths.join('、')+'。'+(spec.extra?'还可添加至多六只'+spec.extra.map(t=>C.config[t].name).join('、')+'。':'测试夹具和其他元件的参数固定。')+' 可增加理想电表。')}
    <div class="ppRow">${btn('buildExam',wire?'继续考核画布 ↗':'在空板上接线 ↗','primary')+btn('gradeExam','提交考核','subtle')+btn('clearTrial','清空本轮接线','plain')}</div>
    <small>当前 ${wire} 段导线。按给定接口和器件位号验收。先分析供电、地、输入和负载，再连接其余器件。初始可调值未必正确。</small>
    <div class="ppCanvas">${board(s.doc||B.blank(k),[])}</div>
    <details><summary>器件与固定参数</summary>${partsTable(k.doc,spec.adjustable)}</details>
    <details open><summary>固定测试接口</summary>
     <p class="ppFine">同一编号代表同一网络。这里只列出激励、仪表与相连的芯片端子，内部连接需自行设计。</p>
     <div class="trialParts">${B.boardPlan(k).map(([tag,p])=>`<div><b>${e(tag)}</b><span>${e(p.join('　'))}</span></div>`).join('')}</div>
    </details>
   </div>
   <div class="ppCard ppStack">${note('examMemo','记录选值依据、最差工况和调整理由',s.memo,800)}
   <small>按测量和接口判分，记录用来自查。达到限制条件的设计可以有不同参数。</small></div>
  </div>
  <div class="ppStack">
   <div class="ppCard ppStack"><h3>验收指标</h3>${limits}
    <small>各项按规定时基从零储能独立计算，最后一项临时改变条件，随后恢复。判定使用未取整结果。</small>
   </div>
   <div class="ppCard ppStack"><h4>分步求助</h4>
     <p class="ppFine">展开提示会记为使用辅助。独立练习模式可切换为入门讲解再看提示。</p>
     ${hint>=1?msg(LabConcepts.info(n).guide):''}
     ${hint>=2?`<div class="trialParts">${LabGrade.netTable(k.doc).map((r,j)=>`<div><b>${r.ground?'地':'参考结点 '+(j+1)}</b><span>${e(r.refs.map(t=>t.label).join('　'))}</span></div>`).join('')}</div>`:''}
     ${hint>=3?`<div class="ppCanvas">${board(k.doc,k.watch)}</div>${partsTable(k.doc)}`:''}
     ${hint<3&&X.mode()!==2?btn('examHint',['提示 1 · 思考方向','提示 2 · 接线表','提示 3 · 一种参考设计'][hint]):''}
     ${grade?.ok?btn('to:path','查看能力路线'):''}
   </div>
  </div>
 </div>`;
}
X.register('exam',{label:'独立设计',enter:loadExam,show:viewExam,
 input(t,k){if(k==='examMemo'){z.state.memo=t.value;save()}},
 action(key){
   const s=z.state;
   if(key==='fresh')confirm('exam',()=>X.open('exam',z.n,{renew:true}));
   if(key==='clearTrial'){
     const area=$('trialConfirm');area.innerHTML=msg('将清空本次独立设计板上的连线并恢复起始参数。通过记录和笔记保留。','bad')+btn('eraseTrial','确认重置')+btn('keepTrial','取消');
     area.scrollIntoView({block:'nearest'});
   }
   if(key==='eraseTrial'){delete s.doc;z.grade=null;z.reason='';save();draw(false)}
   if(key==='keepTrial')$('trialConfirm').replaceChildren();
   if(key==='examHint'&&s.hint<3){s.hint++;assist('blank',s.seed,s.hint);assist('design',s.seed,s.hint,z.n,false);save();draw()}
   if(key==='buildExam')openCanvas();
   if(key==='gradeExam')gradeExam();
 }
});
})();
