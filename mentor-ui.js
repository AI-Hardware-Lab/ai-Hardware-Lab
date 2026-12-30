/* One renderer for the lesson, product sheet and the editable workbench.
   Everything stays local, including the netlist and any text entered here. */
(()=>{
'use strict';
const M=LabMentor,E=LabEngineering,C=CircuitDoc;
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const classroom=window.PulseHub;
const session={attempts:0,correct:0,saved:[]};
const glyph='<svg class="qaIcon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M5 11h3l2-4 3 8 2-4h4"/></svg>';
const b=(key,s,cl='')=>'<button type="button" class="'+cl+'" data-qact="'+h(key)+'">'+h(s)+'</button>';
const group=(id,tip,list,selected)=>'<select data-qa="'+id+'" aria-label="'+tip+'">'+list.map(([v,t])=>'<option value="'+h(v)+'" '+(v===selected?'selected':'')+'>'+h(t)+'</option>').join('')+'</select>';
const fmt=(r)=>r.mode==='断开'?'失去有效通路':E.format(r.before,r.u)+' → '+E.format(r.next,r.u);
const heading={role:'它的作用',remove:'去掉会怎样',measure:'怎样验证',value:'参数与读数',pin:'端子与连接',change:'改变参数',why:'为什么'};
const more=(title,s)=>s?'<details><summary>'+h(title)+'</summary><p>'+h(s)+'</p></details>':'';
function prompt(data,text,type){
 const {doc,selected,product,live,lesson}=data;
 if(!product||type)return M.answer({doc,selected,question:text,type,lesson,live});
 const terms=text.match(/[a-zA-Z][\w]{0,30}/g)||[];
 const key=terms.map(w=>product.ids.find(id=>id.toLowerCase()===w.toLowerCase())).find(Boolean);
 if(!key&&terms.some(t=>/^[rclvuqd]\d+$/i.test(t)))return {error:'这张产品图里找不到该位号。可在上方选择图中实际元件。'};
 if(!key&&text&&/电阻|电容|mos|二极管|三极管|差分放大|运放|IGBT|spwm|svpwm/i.test(text)&&!text.includes('这个'))return M.answer({question:text});
 const id=key||selected,p=product.sheet.parts.find(p=>p.id===id),c=product.cards[id];
 const cmd=M.intent(text),line=({remove:c.absent,pin:c.measure,measure:c.measure,why:c.role,value:c.value,change:c.value})[cmd]||c.role;
 return {role:'产品图纸 · '+product.title,id,cmd,title:p.value||p.kind,line,more:line===c.role?c.value:c.role,measure:c.measure,remove:c.absent,detail:c.value,pins:p.pins.map(r=>({pin:r.name,to:r.net}))};
}
function links(m,doc,canTest){
 const list=m.id&&doc?LabMotion.fields(doc,m.id):[];
 if(!canTest||!doc||!m.id||C.one(m.p))return '';
 return '<div class="qaCompare"><div class="qaTiny">只在副本上试验，保留你的接线</div>'+
 (list.length?'<div class="qaEdit">'+group('param','对照参数',list.map(f=>[f.key,f.name.replace(m.id+' · ','')+' '+f.unit]),list[0].key)+'<input inputmode="decimal" data-qa="test" maxlength="26" placeholder="新数值" aria-label="副本参数"></div>':'')+
 '<div class="qaActions">'+(list.length?b('try','试改数值'):'')+b('remove','试拆 '+m.id)+'</div><div class="qaResult" aria-live="polite"></div></div>';
}
const stages=['role','predict','measure','review'];
const stageTitles={role:'作用',predict:'预测',measure:'测量',review:'复盘'};
function lessonStep(m,z){
 if(!z.reference||!m.id||m.cmd!=='role'||z.lesson===59||z.lesson===60)return;
 return window.LabLearningSteps?.examples.find(x=>x.lesson===z.lesson&&x.part===m.id);
}
function guidedAnswer(m,z,example,stage){
 const index=stages.indexOf(stage);
 const focus=globalThis.LabRoles?.[z.lesson-1];
 const role=focus?.id===m.id?focus.role:m.line.split(/(?<=。)/)[0];
 const tabs=stages.map((key,i)=>
   '<button type="button" data-qa-step="'+key+'" aria-pressed="'+(key===stage)+'">'+
   '<span>'+(i+1)+'</span>'+stageTitles[key]+'</button>').join('');
 const next=stages[index+1];
 return '<div class="qaSteps" role="group" aria-label="分步学习">'+tabs+'</div>'+
   '<div class="qaMain qaStepText">'+h(stage==='role'?role:example[stage])+'</div>'+
   '<div class="qaWalk">'+(index?b('previous','上一步'):'')+
   (next?b('advance','下一步 · '+stageTitles[next],'qaSend'):b('restart','回看作用'))+'</div>'+
   (stage==='measure'||stage==='review'?links(m,z.doc,true):'');
}
function article(m,z,mini,stage='role'){
 if(m.error)return '<div class="qaWarning">'+h(m.error)+'</div>';
 const attr=m.id?m.id+' · '+m.title:m.title;
 let body='<div class="qaHeading"><b>'+h(attr)+'</b><span>'+h(m.value||'')+'</span></div>'+
 '<div class="qaKind">'+h(m.role)+'　/　'+h(heading[m.cmd])+'</div>';
 if(m.note)body+='<div class="qaWarning">'+h(m.note)+'</div>';
 const example=lessonStep(m,z);
 if(example)return body+guidedAnswer(m,z,example,stage);
 body+='<div class="qaMain">'+h(m.line)+'</div>';
 for(const s of new Set([m.more,m.additional,m.exactly].filter(v=>v&&v!==m.line)))body+='<p>'+h(s)+'</p>';
 if(z.error&&m.id)body+='<div class="qaWarning">求解器提示　'+h(z.error)+'</div>';
 if(m.readout&&m.cmd!=='value'&&!m.incomplete)body+='<div class="qaSample"><small>本次快照 · 点击读数更新</small>'+h(m.readout)+'</div>';
 if(m.pins?.length)body+='<details class="qaPins" '+(m.note||m.cmd==='pin'||!mini?'open':'')+'><summary>当前连线 · '+m.pins.length+' 个端子</summary>'+m.pins.map(t=>'<div class="qaPin '+(t.empty?'qaMissing':'')+'"><b>'+h(t.pin)+'</b><span>'+h(t.to)+'</span></div>').join('')+'</details>';
 if(m.cmd!=='measure')body+=more('测哪里能证实',m.measure);
 if(m.cmd!=='remove')body+=more('如果拆掉',m.remove);
 if(m.detail&&![m.line,m.more].includes(m.detail))body+=more('器件模型与端子',m.detail);
 if(m.fields?.length)body+=more('当前参数',m.fields.join('，'));
 if(m.lesson&&window.LabConcepts&&!z.blind)body+='<div class="qaTiny">可继续学 · 第 '+m.lesson+' 课　'+h(LabConcepts.info(m.lesson).focus)+'</div>';
 return body+links(m,z.doc,!!m.p);
}
function create(root,get,watch){
 const mini=!!watch,doc=root.ownerDocument,$=q=>root.querySelector(q);
 let request='',type='',named='',lastId='',latest='',m=null,ctx=null,quiz=null;
 let stage='role';
 const progress=()=>classroom?M.shelf(classroom.growth()):session;
 function showQuiz(next=false,pick=-1){
    const data=progress();
    if(!quiz||next)quiz=M.quiz(m,get().doc,data.attempts);
    const q=quiz;
    if(!q){$('.qaSide').innerHTML='<p>请先选择一个元件。</p>';return}
    if(pick>=0&&q.picked==null){
       q.picked=pick;data.attempts++;if(pick===q.key)data.correct++;
       classroom?.persist();
    }
    const marked=q.picked!=null;
    $('.qaAnswer').hidden=true;
    $('.qaSide').innerHTML='<div class="qaTiny">元件自测 · 首答正确 '+data.correct+' / '+data.attempts+'　单独记录</div><strong>'+h(q.question)+'</strong>'+
      q.options.map((s,i)=>b('pick:'+i,'ABC'[i]+'　'+s,marked?(i===q.key?'qaYes':i===q.picked?'qaNo':''):'')).join('')+
      (marked?'<p class="qaMain">'+(q.picked===q.key?'答对了。':'正确选项为 '+'ABC'[q.key]+'。')+h(q.why)+'</p>':'')+
      '<div class="qaActions">'+(marked?b('nextQuiz','再练一题'):'')+b('restore','回讲解')+'</div>';
 }
 function favorites(save){
   const data=progress(),empty=!data.saved.length;
   if(save&&!m.error){
      const title=$('.qaSource').textContent+' '+(m.id||m.title||'');
      const step=$('.qaStepText');
      const entry={q:step?stageTitles[stage]:latest||heading[m.cmd]||'作用',answer:[m.note,step?.textContent||m.line,m.more,m.additional,$('.qaResult')?.innerText].filter(Boolean).join(' ').slice(0,1600),date:classroom?LabGrowth.key():new Date().toLocaleDateString(),title:title.slice(0,115)};
      data.saved=data.saved.filter(t=>t.q!==entry.q||t.title!==entry.title||t.answer!==entry.answer);
      data.saved.push(entry);data.saved=data.saved.slice(-30);classroom?.persist();
   }
   $('.qaAnswer').hidden=true;
   $('.qaSide').innerHTML='<strong>我的问答 · '+data.saved.length+' / 30</strong><small>'+(classroom?'收藏随完整备份导出。':'收藏和自测仅保留到本页关闭或刷新。')+'超出 30 条时移除最早一条。</small>'+
    (data.saved.length?[...data.saved].reverse().map((t,j)=>'<details '+(j?'':'open')+'><summary>'+h(t.q)+'</summary><small>'+h(t.date+' · '+t.title)+'</small><p>'+h(t.answer)+'</p></details>').join(''):'还没有收藏的问答。')+
    b('restore','回讲解');
 }
 root.innerHTML='<div class="qaHead"><span>'+glyph+' 元件助手</span>'+b('close',mini?'收起':'关闭 ×','qaClose')+'</div>'+
 '<div class="qaSource"></div><div class="qaPicker"></div><form class="qaAsk"><input type="text" class="qaQuery" data-qa="query" autocomplete="off" maxlength="180" aria-label="问一个元件问题" placeholder="问 R1 起什么作用？">'+
 '<button class="qaSend" type="submit">提问</button></form><div class="qaActions qaTopics">'+
 [['role','作用'],['pin','引脚'],['removeQ','去掉呢'],['measure','怎么测'],['value','读数'],['why','原理']].map(([k,s])=>b(k,s)).join('')+'</div>'+
 '<div class="qaActions qaTools">'+b('quiz','考考我')+b('keep','收藏')+b('saved','我的问答')+'</div><div class="qaSide" aria-live="polite"></div><div class="qaAnswer" aria-live="polite"></div><div class="qaFooter">离线讲解 · 按名称、位号、接法与问题关键词匹配。仅作教学参考。</div>';
 function renderAnswer(){
   $('.qaAnswer').innerHTML=(latest?'<div class="qaLast">'+h(latest)+'</div>':'')+article(m,ctx,mini,stage);
 }
 const explain=(restore=false)=>{
   if(!restore)stage='role';
   ctx=get();quiz=null;$('.qaSide').innerHTML='';$('.qaAnswer').hidden=false;
   const ps=ctx.doc?.parts||ctx.product?.sheet.parts||[],list=ps.map(p=>[p.id,p.id+'　'+(p.type?C.config[p.type].name:p.value||p.kind)]);
   const current=ctx.selected||(mini&&ps.some(p=>p.id===lastId)?lastId:'');
   if(lastId!==current){lastId=current;request='';named='';type='';latest=''}
   const selected=ps.find(p=>p.id===(named||current))?.id||'';
   const base={...ctx,selected};
   m=prompt(base,request,type);
   if(m.id)named=m.id;
   else if(!m.error&&m.type){type=m.type;named=''}
   const source=ctx.blind?'独立盲测 · 仅查器件原理':ctx.product?'产品原理图 · '+ctx.product.title:mini?'当前画布 · '+(ctx.doc.name||'未命名'):ctx.reference?'第 '+ctx.lesson+' 课 · 参考电路':'本次电路';
   $('.qaSource').textContent=source+(mini&&!ctx.selected&&selected?' · 沿用 '+selected:'');
   $('.qaQuery').placeholder=m.id?'问 '+m.id+' 起什么作用？':'输入元件名称或问题';
   $('.qaPicker').innerHTML=group('part','选择要了解的元件',[['','选择图中元件'],...list],m.id||'')+
     group('type','查询其他器件',[['','查全部器件'],...Object.values(M.cards).map(c=>[c.type,c.title])],type);
   renderAnswer();
   if(!m.id&&!request&&!type&&!selected){
     const hint=ctx.blind?'先独立完成盲测。这里可以按名称查询器件原理。':'点选画布中的元件，查看它连到了哪里。还没放元件时，也可以先问用途。';
     $('.qaAnswer').innerHTML='<div class="qaMain">'+hint+'</div><div class="qaActions">'+['电阻','电容','PMOS','三极管','IGBT','Buck'].map(x=>b('q:'+x,x)).join('')+'</div>';
   }
 };
 function ask(text,typed=false){
   const z=get();
   if(typed){
      type='';const guess=M.find(text,z.doc,named||z.selected);
      if(guess.id)named=guess.id;
      if(m?.type&&!m.id&&!guess.type&&!guess.error&&!/[a-z]+\d+/i.test(text)&&!/spwm|svpwm|dcdc/i.test(text))type=m.type;
   }
   request=text;latest=typed?text:'';explain();
   if(typed&&/考考我|出[道一]*题|考我|小测/.test(text)){request='';type='';explain();showQuiz();return}
   if(typed&&m.id&&m.p&&$('.qaResult')){
     const trial=M.changeRequest(text,m);
     if(trial?.error)$('.qaResult').innerHTML='<div class="qaWarning">'+h(trial.error)+'</div>';
     else if(trial&&$('[data-qa=param]')){
        $('[data-qa=param]').value=trial.key;$('[data-qa=test]').value=String(trial.value);tryIt(false);
     }
   }
 }
 function tryIt(remove){
   const out=$('.qaResult');if(!out||!m?.p)return;
   try{
     const q=$('[data-qa=param]'),k=q?.value,z=get();
     if(z.doc!==ctx.doc)throw Error('画布已改变，请重新选中元件。');
     const field=LabMotion.fields(z.doc,m.id).find(f=>f.key===k);
     const value=remove?0:LabMotion.readValue($('[data-qa=test]').value,field.unit);
     if(!remove&&k==='closed'&&![0,1].includes(value))throw Error('开关填 1 或 0。');
     const m2=M.compare(z.doc,m.id,remove?'remove':'edit',k,value);
     out.innerHTML='<b>'+h(remove?'拆去 '+m.id:field.name+' 改到 '+E.format(value,field.unit))+'</b>'+
       (m2.rows.length?m2.rows.map(r=>'<div><small>'+h(r.label)+'　'+h(r.mode)+'</small><strong>'+h(fmt(r))+'</strong></div>').join(''):'<p>这个时窗内未发现其他有效读数明显改变。</p>')+
       '<small>从相同零储能起点仿真 '+h(E.format(m2.seconds,'s'))+'，列出变化较大的通道。'+(m2.flags.length?'留意悬空控制端。':'')+'这是副本对照，不能代表带电拆除瞬态。</small>';
   }catch(err){out.innerHTML='<div class="qaWarning">'+h(err.message)+'</div>'}
 }
 root.oninput=ev=>{if(ev.target.dataset.qa==='test'&&$('.qaResult'))$('.qaResult').textContent=''};
 root.onchange=ev=>{
   const field=ev.target.dataset.qa,v=ev.target.value;
   if(field==='param'){$('[data-qa=test]').value='';$('.qaResult').textContent='';return}
   if(field!=='part'&&field!=='type')return;
   request='';latest='';named=field==='part'?v:'';type=field==='type'?v:'';
   if(field==='part'&&v)freshPick(v);
   explain();
 };
 function freshPick(v){if(!mini)return;get().choose?.(v);lastId=v}
 root.onsubmit=ev=>{ev.preventDefault();const t=$('.qaQuery');if(t.value.trim()){ask(t.value.trim(),true);t.value=''}};
 root.addEventListener('click',ev=>{
   const step=ev.target.closest('[data-qa-step]')?.dataset.qaStep;
   const action=ev.target.closest('[data-qact]')?.dataset.qact;
   if(step||['advance','previous','restart'].includes(action)){
     const index=stages.indexOf(stage);
     stage=step||(action==='restart'?'role':stages[index+(action==='advance'?1:-1)]);
     renderAnswer();
     $('[data-qa-step="'+stage+'"]').focus({preventScroll:true});
     return;
   }
   if(!action)return;
   ev.preventDefault();
   if(action==='quiz'||action==='nextQuiz'||action.startsWith('pick:')){showQuiz(action!=='quiz'&&!action.startsWith('pick:'),action.startsWith('pick:')?+action.slice(5):-1);return}
   if(action==='keep'||action==='saved'){favorites(action==='keep');return}
   if(action==='restore'){explain(true);return}
   if(action==='close'){if(mini)watch.hide();else doc.getElementById('partHelp').close();return}
   if(action==='remove'||action==='try'){tryIt(action==='remove');return}
   const words={role:'作用',pin:'引脚接到哪里',removeQ:'拆掉会怎样',measure:'怎么测',why:'工作原理',value:'当前读数'};
   if(action.startsWith('q:'))ask(action.slice(2),true);
   else if(words[action])ask(words[action]);
 });
 root.addEventListener('keydown',e=>{if(mini&&e.key==='Escape')watch.hide()});
 return {explain,clear(){type=named=lastId=request=latest='';$('.qaQuery').value=''}};
}
function dock(node,read,assisted){
 const doc=node.ownerDocument,el=doc.createElement('section'),t=doc.createElement('button');
 let pending=false,signature='',assistance=false;
 el.className='qaDock qaRoot';el.hidden=true;
 if(doc!==document){
   const css=doc.createElement('style');css.textContent=document.getElementById('mentorTheme').textContent;doc.head.append(css);
 }
 t.className='qaToggle';t.type='button';t.id='askSelected';t.setAttribute('aria-expanded','false');
 node.insertBefore(t,doc.getElementById('properties'));t.after(el);
 const hide=()=>{t.hidden=false;el.hidden=true;t.setAttribute('aria-expanded','false');t.focus({preventScroll:true})};
 const ui=create(el,read,{hide});
 const refresh=()=>{
    pending=false;
    const z=read(),p=z.doc.parts.find(a=>a.id===z.selected);
    const part=p?p.id+'':'元件';
    const sig=JSON.stringify([z.screen,z.selected,z.doc.name,z.doc.parts,z.doc.wires,z.error]);
    if(sig===signature)return;
    signature=sig;
    t.innerHTML=glyph+' <span>问'+(p?' '+h(part):'元件助手')+'<small>'+(z.assessed?'计提示':'离线')+'</small></span><b>›</b>';
    t.title='元件助手 · 查看当前接法、用途、引脚和拆除后果';
    if(!el.hidden)ui.explain();
 };
 const open=()=>{
   if(!assistance){assisted?.();assistance=true}
   t.setAttribute('aria-expanded','true');t.hidden=true;el.hidden=false;ui.explain();doc.getElementById('inspector').scrollTop=0;
 };
 t.onclick=open;
 const schedule=()=>{if(pending)return;pending=true;queueMicrotask(refresh)};
 refresh();
 return {schedule,open,reset(){signature='';assistance=false;ui.clear();t.hidden=false;el.hidden=true;t.setAttribute('aria-expanded','false');schedule()}};
}
function show(ctx){
 let modal=document.getElementById('partHelp');
 if(!modal){
   modal=document.createElement('dialog');modal.id='partHelp';modal.setAttribute('aria-label','元件助手');document.body.append(modal);
   modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
 }
 const root=document.createElement('section');root.className='qaRoot qaLesson';
 modal.replaceChildren(root);
 create(root,()=>ctx).explain();
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
const opener=document.getElementById('openGuide');
if(opener)opener.onclick=()=>{
 const n=id+1;
 if((n===59||n===60)&&!complete(id)){show({blind:true});return}
 const d=LabKits.get(n).doc;
 show({doc:d,selected:LabRoles[n-1]?.id||E.channels(d)[0]?.id||'',lesson:n,reference:true});
};
window.PartGuide={dock,show,prompt};
})();
