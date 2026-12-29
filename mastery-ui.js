/* Offline assessment. The paper stays independent from unfinished drills. */
(()=>{
'use strict';
const X=PulsePlus,{btn,html,e,save,draw,select,opts,assist,g,H,$,msg,title}=X;
const R=LabRoute,M=LabMastery,D=LabDrills,C=LabConcepts,G=LabGrowth;
let o;
function load(n,args){
 if(args?.resume&&o?.n===n)return;
 const a=M.entry(g(),n),p=M.open(g(),n,!!(a.paper?.solved&&a.due&&a.due<=G.key()));
 o={n,a,p,s:D.make(n,p.seed)};save();
}
function sense(n){return R.evidence(g(),n,states[n-1],H.records()[n])}
function ribbon(item,wide=true){
 const {rank,streak,n}=item;
 const rows=M.stages.slice(1).map((t,i)=>`<span class="${i<rank?'mdReached':''}" title="${e(M.steps[i])}"><i>${i+1}</i>${e(t)}</span>`).join('');
 return `<div class="ppCard ppStack mdScale">
  <div class="ppSplit"><div><small>本课掌握度　/　${e(C.info(n).focus)}</small><h3>${e(item.title)} ${item.all.length?'<em>有待补项</em>':item.late?'<em>今天复测</em>':''}</h3></div>
  <span class="ppPill">连续独立 ${streak} / 3 组</span></div>
  <div class="mdSteps">${rows}</div>
  <p>${e(item.tip)}</p>
  <div class="ppSplit"><small>${item.due?'整组复习　'+e(item.due):'独立完成整组后，安排换数复测。'}</small>
   ${wide?btn('to:cert:'+n,'整组测验','subtle'):btn('to:path:'+n+':weak','去订正与复习','plain')}</div>
 </div>`;
}
function criteria(){
 return `<details class="ppCard mdRules"><summary>如何达到六个阶段？</summary>
  <ol>${M.stages.slice(1).map((t,i)=>'<li><b>'+t+'</b>　'+[
    '已经开始实际练习或积累学习时间。','通过原理判断或因果分析。','一组数据中的三道计算和一道判断均无辅助首答正确。','连续独立通过三组不同参数。同一组换序或重复按检查不增加组数。',
    '完成三组后，按复习日隔 1 天和 3 天再各通过一组。后续按 7、14、30、60 天安排复核。到期会提示复测。',
    '在稳定掌握的基础上，独立通过设计类考核和故障复测。关联的待补项要先订正。'
  ][i]+'</li>').join('')}</ol>
  <p class="ppFine">旧版通过证据照常保留，无法追溯的连续组数从此版起记录。常规变式四项的首答也能计整组。同一天多做不会把下一次复习推迟。整组有错误或使用提示会重计连续组数；订正后需用不同条件复验。</p>
 </details>`;
}
function question(q,i){
 const {n,s,p}=o;
 const locked=!!(p.result&(1<<i)),off=p.checked||locked,diag=!locked&&p.checked?C.diagnose(n,i,s,q,p.a[i]):null;
 const tip=!!(p.help&(1<<i));
 const input=i===3?`<div class="rqOptions">${q.options.map((text,j)=>`<label class="rqOption"><input type="radio" name="mdPick" data-field="md3" value="${j}" ${p.a[3]===String(j)?'checked':''} ${off?'disabled':''}><span>${e(text)}</span></label>`).join('')}</div>`:
 `<label class="mdNumber"><input autocomplete="off" type="text" data-field="md${i}" maxlength="52" aria-label="第 ${i+1} 题，${e(q.unit)}" value="${e(p.a[i])}" ${off?'disabled':''} placeholder="填写数值"><span>${e(q.unit)}</span></label>`;
 const detail=(p.checked||tip)?(i<3?e(C.solution(n,s,i,false)):e(C.info(n).guide)):'';
 return `<div class="mdQuestion ppStack" id="mdQ${i}">
   <h4>${i+1}　${e(q.ask)}</h4>
   <div class="ppSplit">${input}${off?'<b class="'+(locked?'stOk':'ppWarn')+'">'+(locked?'✓ 已通过':'请复核')+'</b>':(X.mode()!==2&&!tip?btn('mdHint:'+i,'给个方向','plain'):'')}</div>
   ${diag?LabCoach.why(diag):''}
   ${tip&&!off?msg((i<3?q.method+'　':'')+detail):''}
   ${p.checked?`<details ${locked?'':'class="mdWrong"'}><summary>查看计算依据与答案</summary>
     <p>${e(q.method)}</p>${i<3?'<div class="coachEq">'+detail+'</div><div class="coachEq numeric">'+e(C.solution(n,s,i))+' ≈ '+e(D.fmt(q.answer,7))+' '+e(q.unit)+'</div>':'<p>'+e(q.options[q.answer])+'</p>'}
   </details>`:''}
  </div>`;
}
function show(){
 const {a,n,p,s}=o,item=sense(n),fresh=!p.checked&&!p.result,count=G.count(p.result);
 return `<div class="ppSplit">
   ${title('单元 '+Math.ceil(n/12)+'　·　第 '+n+' 课','独立测验 · '+C.info(n).focus,'先做三个计算，再判断一个工程现象。题组草稿和原有变式分开保存。')}
   <div class="ppRow">${btn('to:path:'+n,'能力图与路线')+btn('to:deep:'+n,'回到本课推导')}</div>
  </div>
  <div class="ppCols">
   <div class="ppStack">
    <div class="ppCard ppStack">
     <div class="ppSplit"><h3>本次工况</h3><span class="ppPill">${p.solved?'4 / 4 通过':p.checked?count+' / 4 通过':p.help?'已用辅助':fresh?'未提交':'订正中'}</span></div>
     ${msg(s.caseText)}
     ${s.items.map(question).join('')}
     <div id="mdIssue" role="status"></div>
     <div class="ppRow">${p.checked?(p.solved?btn('mdNext','换一组参数','primary'):btn('mdRetry','只重做错题','primary')):btn('mdSubmit','提交四题','primary')}
     ${btn('to:path:'+n+':weak','看待补项')+btn('course:'+n,'读本课讲解')}</div>
     <small>三道计算共用题设。判断题有自己的场景。先核对单位和正负号。使用答前提示后，本组作为辅助练习。</small>
    </div>
    ${p.checked?`<div class="ppCard ppStack">
     <h4>用本题参数核对读数</h4><div class="ppRow">${[0,1,2].map(i=>btn('mdRig:'+i,'验证第 '+(i+1)+' 问 ↗')).join('')}</div>
     <small>工作台打开题目电路或局部等效，使用临时副本。按任务卡注明的模型范围读数。</small>
    </div>`:''}
   </div>
   <div class="ppStack ppStay">
     ${p.checked?msg(a.last,p.solved?'ok':'bad'):''}
     ${ribbon(item,false)}
     ${criteria()}
     ${a.recent.length?`<div class="ppCard ppStack"><div class="ppSplit"><h4>最近整组结果</h4><small>累计 ${a.total} 组</small></div>
       ${a.recent.slice(-3).reverse().map(([day,from,reason,mask])=>`<div class="mdResult"><b>${G.count(mask)} / 4</b><div>${e(reason)}<small>${e(day)} · ${e(from)}</small></div></div>`).join('')}
      </div>`:''}
   </div>
  </div>`;
}
function typed(t,k){
 if(!/^md[0123]$/.test(k)||o.p.checked)return;
 o.p.a[+k[2]]=t.value;$('mdIssue').textContent='';save();
}
function submit(){
 const {n}=o,r=M.grade(g(),n);
 if(!r)return;
 if(r.invalid!=null){
    $('mdIssue').innerHTML=msg('第 '+(r.invalid+1)+' 题还没有有效答案，请先完成。','bad');
    X.body.querySelector('[data-field="md'+r.invalid+'"]').focus();return;
 }
 save();draw(false);
 if(!r.ok)X.body.querySelector('.mdWrong')?.closest('.mdQuestion').scrollIntoView({block:'nearest'});
}
X.register('cert',{label:'掌握测验',enter:load,show,input:typed,
 action(key,[i]){
  const {n,s,p}=o;
  if(key==='mdHint'){M.help(g(),n,+i,1);save();draw()}
  if(key==='mdSubmit')submit();
  if(key==='mdRetry'){M.retry(p);save();draw();X.body.querySelector('.mdQuestion input:not(:disabled)')?.focus()}
  if(key==='mdNext'){M.open(g(),n,true);load(n);draw(false)}
  if(key==='mdRig'){
    const r=LabBridge.rig(n,s,+i);X.rig(r.doc,r.probe,r.info,null,r);
  }
 }
});
window.MasterView={ribbon,criteria,sense};
})();
