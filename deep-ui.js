(()=>{
'use strict';
const X=PulsePlus,{g,e,title,msg,btn,html,draw,save,body}=X,C=LabConcepts,D=LabDrills,L=LabDepth;
const val=(v,unit='')=>e(D.fmt(v,7)+' '+unit);
let o;
function enter(n){
 const s=L.get(g(),n),d=L.lesson(n),t=L.sel(n,s.seed,s.option);
 o={n,s,d,t,c:C.info(n)};save();
}
function line(t){return val(t.answer,t.unit)}
function equation(set,i){
 const q=set.items[i],n=o.n;
 return `<div class="dpEquation"><span>${e(q.method)}</span>
   <div>${e(C.solution(n,set,i,false))}</div>
   <strong>${e(C.solution(n,set,i))} ≈ ${line(q)}</strong></div>`;
}
function scene(){
 const {s,d,n}=o,right=s.choice===1;
 return `<section class="ppCard ppStack" id="dpCase"><div class="ppSplit"><h4>01　换个场景判断</h4><small>${s.judged&&right?'✓ 已订正或通过':'迁移题'}</small></div>
 <h3>${e(d.ask)}</h3>
 <div class="dpCases">${X.seeded([1,2,3],843710298+n*15183).map((v,i)=>html('dpPick:'+v,'<b>'+String.fromCharCode(65+i)+'</b><span>'+e(d.options[v-1])+'</span>',s.judged&&v===1?'dpRight':s.choice===v?(s.judged?'dpMiss':'dpChosen'):'','aria-pressed="'+(v===s.choice)+'" '+(s.judged?'disabled':''))).join('')}</div>
 ${s.judged?msg((right?'判断正确。':'还差一步。')+d.explain,right?'ok':'bad'):''}
 <div class="ppRow">${s.judged?(right?btn('dpGo:dpWork','看计算过程 ↓','primary'):btn('dpRetryCase','重新判断','primary')):btn('dpCheck','检查判断','primary',s.choice?'':'disabled')}</div>
 </section>`;
}
function demo(){
 const {n,t}=o,z=t.base;
 return `<section id="dpWork" class="ppCard ppStack"><div class="ppSplit"><h4>02　把条件变成读数</h4>${btn('dpRig:0:'+t.j,'用例题搭建 ↗')}</div>
 ${msg(z.caseText)}
 <div>${z.items.slice(0,3).map((q,i)=>`<details class="dpCalc" ${i===t.j&&X.mode()!==2?'open':''}><summary><b>${i+1}</b><span>${e(q.ask)}</span><em>${line(q)}</em></summary>
 ${equation(z,i)}<div class="ppRow">${btn('dpRig:0:'+i,'去看测量点 ↗','plain')}</div></details>`).join('')}</div>
 <small>数值按题目单位代入，途中保留精度。展开任一小问可查看推导，再用仿真核对。部分题使用局部等效电路。</small>
 <div>${btn('dpGo:dpLab','只改一个条件 ↓','subtle')}</div></section>`;
}
function feedback(){
 const {s,t,n}=o;
 if(!s.checked)return '';
 const pass=D.grade(t.q,s.v);
 const rows=t.set.items.slice(0,3).map((q,i)=>{
    const prev=t.base.items[i],delta=q.answer-prev.answer;
    return `<div class="dpCompare"><span>第 ${i+1} 问</span><span>${line(prev)}</span><b>${line(q)}</b><span class="${delta<0?'dpNeg':''}">${delta>0?'+':''}${val(delta,q.unit)}</span></div>`;
 });
 return `${msg((s.trend===t.trend?'方向正确。':'比较的是有符号的结果。')+(pass?'数值通过。':'数值需要再算一次。')+' '+t.field.name+'改变后，第 '+(t.j+1)+' 问的结果从 '+D.fmt(t.origin.answer,6)+' 变为 '+D.fmt(t.q.answer,6)+' '+t.q.unit+'。',s.correct?'ok':'bad')}
 ${pass?'':LabCoach.why(L.why(n,t,s.v))}
 <div><div class="dpCompare"><span>对比</span><span>改变前</span><span>改变后</span><span>差值</span></div>${rows.join('')}</div>
 ${equation(t.set,t.j)}
 <div class="ppRow">${btn('dpRig:0:'+t.j,'原条件 ↗')+btn('dpRig:1:'+t.j,'新条件 ↗')}
 ${s.correct?btn('dpFresh','换个参数再练习'):btn('dpRetry','订正本题','primary')}</div>`;
}
function lab(){
 const {s,t,n}=o,off=s.checked?'disabled':'';
 return `<section id="dpLab" class="ppCard ppStack">
 <div class="ppSplit"><h4>03　只改一个条件</h4><small>${s.correct?'✓ 已通过':'第 '+(t.j+1)+' 问 · 先预测再验证'}</small></div>
 <div class="dpDelta"><span>${e(t.field.name)}</span><span>${val(t.value,t.field.unit)} → <b>${val(t.alt,t.field.unit)}</b></span></div>
 <p>${e(t.set.caseText)}</p><h3>${e(t.q.ask)}</h3>
 <p class="ppFine">之前为 ${line(t.origin)}。请按数值大小比较，负值也带符号。</p>
 <div class="ppRow">${[1,2].map(i=>btn('dpTrend:'+i,i===1?'变大 ↑':'变小 ↓',s.trend===i?'primary':'','aria-pressed="'+(s.trend===i)+'" '+off)).join('')}
 <label class="mdNumber dpNumber"><input data-field="dpNumber" type="text" maxlength="52" value="${e(s.v)}" aria-label="改变后的数值" placeholder="改变后的数值" ${off}><span>${e(t.q.unit)}</span></label></div>
 ${!s.checked?`<div class="ppRow">${btn('dpSubmit','验证预测','primary')+(!s.hint&&X.mode()!==2?btn('dpHint','看列式提示','plain'):'')}</div><div id="dpReport" role="status"></div>
 ${s.hint?msg(C.solution(n,t.set,t.j,false)+'。'+t.q.method):''}`:feedback()}
 </section>`;
}
const rooms=[
 ['inside','器件内部',i=>window.LabInside?.list[i-1]?.title],
 ['product','产品读图',i=>window.LabProduct?.list[i-1]?.title],
 ['open','从零设计',i=>window.LabOpen?.list[i-1]?.title],
 ['board','两层布线',i=>window.LabBoard?.list[i-1]?.title]
];
function links(){
 const {n,d,c,s}=o;
 return `<div class="ppStack dpLinks">
  <div class="ppCard ppStack">
  <h4>在电路上验证</h4>
  <p>${e(d.measure)}</p>
  <div class="ppRow">${btn('to:motion:'+n,'看原理动画')+btn('to:swap:'+n,'试着拆换')+btn('to:read:'+n,'陌生识图')}</div>
  </div>
  <div class="ppCard ppStack">
   <h4>把本课用到实际设计里</h4>
   ${rooms.map(([k,h,f])=>html('to:'+k+':'+n+':'+d[k],'<small>'+e(h)+'</small><b>'+e(f(d[k])||'关联实验 '+d[k])+'</b><i>↗</i>','dpLink')).join('')}
   ${c.pre.length?'<small>可以回看</small><div class="ppRow">'+c.pre.map(j=>btn('to:deep:'+j,j+' · '+C.info(j).focus)).join('')+'</div>':''}
  </div>
  <div class="ppCard ppStack"><h4>用自己的话记下来</h4>
  <label class="ppField">${e(c.guide)}<textarea rows="4" data-field="dpNote" maxlength="1100" placeholder="我改变了…，观察到…，因为…">${e(s.note)}</textarea></label>
  <small>单独保存到本课，随 JSON 备份。</small></div>
  ${MasterView.ribbon(MasterView.sense(n))}${LabRefs.view(n)}
 </div>`;
}
function show(){
 const {s,n,d,c}=o;
 return `<div class="ppSplit">${title(c.unit+'　/　第 '+n+' 课',c.focus,'读懂原因，换一个条件，再用仿真检验。')}
 <div class="ppRow">${btn('course:'+n,'回讲解')+btn('to:cert:'+n,'掌握测验','subtle')}</div></div>
 <div class="ppCols"><div class="ppStack">
 <section class="dpTheory"><h4>为什么会这样？</h4><p>${e(d.why)}</p>
 <div class="ppRow">${btn('dpGo:dpCase','01 判断')+btn('dpGo:dpWork','02 推导')+btn('dpGo:dpLab','03 验证')+btn('dpGo:dpMore','关联实验')}</div></section>
 ${scene()}${demo()}${lab()}
 <div class="ppCard ppSplit"><div><h4>${s.passed&&s.judged&&s.choice===1?'两项都通过了':'继续验证本课'}</h4><small>整组测验将另出一组条件。</small></div>${btn('to:cert:'+n,'开始测验','primary')}</div></div>
 <div id="dpMore">${links()}</div>
 </div>`;
}
function go(k){body.querySelector('#'+k)?.scrollIntoView({block:'start'})}
function action(k,[v,j]){
 const {s,t,n}=o;
 if(k==='dpGo'){go(v);return}
 if(k==='dpRig'){
   const r=LabBridge.rig(n,+v?t.set:t.base,+j);
   const pos=body.scrollTop;
   X.rig(r.doc,r.probe,r.info,()=>requestAnimationFrame(()=>{body.scrollTop=pos}),r);return;
 }
 if(k==='dpSubmit'&&!s.checked&&(!s.trend||!Number.isFinite(D.number(s.v)))){
    X.$('dpReport').innerHTML=msg(s.trend?'请填写数值。':'先选变大或变小。','bad');return;
 }
 if(k==='dpPick'&&!s.judged)s.choice=+v;
 else if(k==='dpCheck')L.submit(g(),n,'reason');
 else if(k==='dpRetryCase'){s.choice=0;s.judged=false}
 else if(k==='dpTrend'&&!s.checked)s.trend=+v;
 else if(k==='dpHint'){s.hint=true;X.assist('transfer',L.token(n,s))}
 else if(k==='dpSubmit')L.submit(g(),n,'transfer');
 else if(k==='dpRetry'){s.checked=false;s.v='';s.trend=0}
 else if(k==='dpFresh'){L.revision(g(),n);enter(n)}
 else return;
 save();draw();
 if(['dpCheck','dpRetryCase'].includes(k))go('dpCase');
 if(['dpSubmit','dpRetry','dpFresh'].includes(k))go('dpLab');
}
X.register('deep',{label:'深入本课',enter,show,action,input(t,k){
 const {s}=o;
 if(k==='dpNote'){s.note=t.value;save()}
 if(k==='dpNumber'&&!s.checked){s.v=t.value;save()}
},keydown(t,k,e){if(e.key==='Enter'&&k==='dpNumber'){e.preventDefault();action('dpSubmit',[])}}});
})();
