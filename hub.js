/* Study hub. One offline document owns the course, isolated editor and lesson-specific drafts. */
(()=>{
'use strict';
const by=x=>document.getElementById(x),all=(sel,root=document)=>[...root.querySelectorAll(sel)];
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 book:'M12 6C9 3 5 3 2 4V19C5 18 9 18 12 21C15 18 19 18 22 19V4C19 3 15 3 12 6ZM12 6V21',
 probe:'M3 21L8 16M6 14L10 18L20 8L16 4ZM15 3L21 9M3 5H8M5.5 2.5V7.5M16 19H22',
 tool:'M2 7H8V4H16V10H8V7M16 7H22M2 17H11M11 12V22M15 12V22M15 17H22',
 list:'M9 6H21M9 12H21M9 18H21M3 6H4M3 12H4M3 18H4',
 lamp:'M8 16C8 13 5 12 5 8.5A7 7 0 0 1 19 8.5C19 12 16 13 16 16ZM9 20H15M11 23H13',
 back:'M20 12H4M11 5L4 12L11 19',plus:'M12 4V20M4 12H20',close:'M6 6L18 18M18 6L6 18'
};
for(const b of all('[data-symbol]'))b.innerHTML='<svg aria-hidden="true" class="railIcon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[b.dataset.symbol]+'"/></svg>';
const storeKey=LabLocal.work,bench=by('studio'),frame=by('workbench');
const copy=x=>JSON.parse(JSON.stringify(x)),blank=()=>({slots:{},progress:{}});
let book=blank(),available=true,storageMessage='',toastTimer,api=null,screen='build',kit,linked=null,startDoc,canRecord=false,pendingPack;
let reading=null,locate=null,resultID='',lastResult='',highlight=[],resolveChoice;
let trialIndex=0,testBoard=null;
const sandboxMode=()=>screen==='sample'||screen==='inject';
const temporary=()=>screen==='mirror'||sandboxMode();
const names={design:'自主设计',inject:'故障注入',sample:'示例试搭',reference:'完整电路',build:'实搭挑战',fault:'故障排查',free:'自由搭建',mirror:'讲解联动'};
const primary=()=>screen==='build'||screen==='fault'||screen==='design';
const slot=()=>screen==='free'?'free':kit.id+'.'+screen;
const progress=(index=id+1)=>book.progress[index]??={};
const totals=key=>Object.values(book.progress).filter(v=>!!v[key]).length;
const guesses=()=>Object.entries(book.progress).filter(([j,x])=>x.guessWrong||x.diagnosisWrong||x.buildWrong||x.designWrong);
const open=()=>!bench.hidden;
const setText=(key,txt)=>{by(key).textContent=txt};
const showPart=(key,yes=true)=>{by(key).hidden=!yes};
const button=(name,fn)=>by(name).onclick=fn;
book=LabLocal.takeBook()||blank();storageMessage=LabLocal.message();available=!storageMessage;
function toast(msg){
 setText('benchToast',msg);showPart('benchToast');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>showPart('benchToast',false),3500);
}
function persist(){
 available=LabLocal.write(storeKey,book);storageMessage=LabLocal.message();
 setText('saveHint',available?(screen==='mirror'&&linked?.onSave?'考核草稿已单独保存。':temporary()?'这是临时副本，保留改动可复制到自由搭建。':'本模式的草稿已保存在当前浏览器。'):storageMessage);
 return available;
}
function activeKit(){return LabKits.get(id+1,(id+1)+' · '+course[id].name)}
function refreshCounts(){
 setText('designStar',book.progress[id+1]?.design?'✓':'');
 setText('buildStar',book.progress[id+1]?.build?'✓':'');
 setText('faultStar',book.progress[id+1]?.fault?'✓':'');
 by('kitCounts').innerHTML='<span>实搭 <b>'+totals('build')+'/'+course.length+'</b></span><span>排错 <b>'+totals('fault')+'/'+course.length+'</b></span><span>设计 <b>'+totals('design')+'/'+course.length+'</b></span>';
 for(const el of all('#menu [data-id]')){
   const x=book.progress[+el.dataset.id+1];
   const count=Number(!!x?.build)+Number(!!x?.fault);
   if(count){el.dataset.solder=count;el.title=[x.build?'实搭已通过':'',x.fault?'排错已通过':''].filter(Boolean).join('，')}
   else{delete el.dataset.solder;el.removeAttribute('title')}
 }
 window.Learning?.sync();window.PulsePlus?.refresh();updateReview();
}
function updateReview(){
 const n=wrongQuestions().length+guesses().length+(window.Learning?.missed()||0);
 setText('wrong','错题本'+(n?' ('+n+')':''));
}
function appendReview(){
 const holder=by('wrongList'),qs=guesses();
 if(qs.length&&!wrongQuestions().length)holder.replaceChildren();
 for(const [j,state] of qs){
   const b=document.createElement('button');
   const mode=state.diagnosisWrong?'fault':state.designWrong?'design':'build';
   b.innerHTML='<small>第 '+j+' 课 · '+esc(course[j-1].name)+' · '+(state.guessWrong?'实验预测':names[mode])+'</small><span>'+esc(state.guessWrong?LabKits.list[j-1].question:state.diagnosisWrong?'回到故障电路，核对判断并完成复测。':state.designWrong?'对照未达标的指标，换一组参数复测。':'回到实搭电路，按上一次的检查提示修正。')+'</span>';
   b.onclick=()=>{by('review').close();jumpTo(j);launch(mode);if(state.guessWrong){by('prediction').open=true;showDrawer(true)}};
   holder.append(b);
 }
 window.Learning?.review(holder);
}
function refresh(){
 if(open())closeDesk(false);
 refreshCounts();
 setText('boardGoal',id>=60?LabTrack.list[id-60].doc.task:LabKits.list[id].job);
 setText('boardTag','动手搭建');
 showPart('syncCircuit',id<58||id>=60);window.Learning?.visit();
 window.PairStudy?.refresh();
}
function jumpTo(j){
 const index=Number(j)-1;if(!Number.isInteger(index)||!course[index])return;
 if(index!==id){history.pushState(null,'','#'+(index+1));id=index;show()}
}
function saveCopy(){
 if(!api||!open())return;
 if(screen==='mirror'&&linked?.onSave){linked.onSave(api.current());persist();return}
 if(temporary())return;
 book.slots[slot()]=api.current();persist();
}
function closeDesk(focus=true){
 if(!open())return;
 saveCopy();window.PulseProbes?.off();canRecord=false;api=null;bench.hidden=true;
 by('brief').hidden=true;by('openBrief').setAttribute('aria-expanded','false');
 document.body.classList.remove('inStudio');
 document.querySelector('.shell').inert=false;
 frame.removeAttribute('srcdoc');showPart('benchToast',false);
 refreshCounts();document.title=(id+1)+' · '+course[id].name+' | PulseLab 硬件学习';
 if(focus&&screen==='mirror'&&linked?.onReturn){const fn=linked.onReturn;linked=null;fn();return}
 if(focus)by(screen==='design'?'openDesign':primary()?screen==='build'?'openBuild':'openFault':'previewCircuit').focus({preventScroll:true});
}
function chooseDoc(mode){
 if(mode==='free')return book.slots.free?copy(book.slots.free):CircuitDoc.example(-1);
 if(mode==='mirror'){
   linked=LabSync.mirror(kit,p,course[id].name);
   return copy(linked.doc);
 }
 const old=book.slots[slot()];
 return old?copy(old):mode==='design'?LabDesign.starter(kit):LabKits.draft(kit,mode);
}
function launch(mode,doc,restoreLink=null){
 try{
   if(open())saveCopy();
   if(open()&&mode===screen&&!doc&&mode!=='mirror'){showDrawer(false);return}
   window.PulseProbes?.off();
   kit=activeKit();screen=mode;linked=restoreLink;canRecord=false;
   by('backHome').querySelector('span:last-child').textContent=linked?.onReturn?(linked.backText||'回到变式'):'课程';
   showPart('cancelFault',mode==='inject');
   if(mode==='inject')setText('cancelFault',testBoard.isFault?'撤销故障':'结束试用');
   startDoc=CircuitDoc.validate(doc||chooseDoc(mode));
   document.body.classList.add('inStudio');bench.hidden=false;document.querySelector('.shell').inert=true;
   by('deskJump').value=String(id+1);document.title=names[mode]+' · '+active.name+' | PulseLab';
   clearResult();makeBrief();showDrawer(false);showPart('benchToast',false);
   canRecord=true;
   if(api){
     api.open(startDoc);autoHint();
     if(mode==='free'&&!doc&&!startDoc.parts.length)openSamples();
     if(mode==='design')showDrawer();
   }else{
     showPart('loadingBoard');
     frame.srcdoc=JSON.parse(by('workbenchSource').textContent);
   }
 }catch(e){
   if(!open()){bench.hidden=false;document.body.classList.add('inStudio')}
   showPart('loadingBoard');setText('loadingBoard','没有成功载入电路。'+e.message+'　请返回课程后重试。');
 }
}
function proof(key,ok,type,label){
 LabPath.record(book.growth??=LabGrowth.blank(),id+1,key,1,ok,{type,label});
}
function usedClue(level,manual=true){
 if(!open()||!primary())return;
 if(LabPath.help(book.growth??=LabGrowth.blank(),id+1,screen==='design'?'spec':screen,1,level,manual))persist();
}
for(const [k,l] of [['instructions',1],['wiring',2]])by(k).addEventListener('toggle',()=>{if(by(k).open)usedClue(l)});
function autoHint(){
 if(!api)return;
 if(screen==='build'&&(book.growth?.path?.mode||0)===0&&!progress().build&&api.current().wires.length===kit.doc.wires.length-1){
   const miss=kit.doc.wires.find(w=>w.from===kit.detach||w.to===kit.detach);
   const draft=api.current();
   if(miss&&!draft.wires.some(w=>w.from===miss.from&&w.to===miss.to)){usedClue(4,false);api.flash([miss.from,miss.to])}
 }
 if(!available)toast(storageMessage);
}
function giveLesson(){
 closeDesk(false);focusPractice();by('openPractice').focus({preventScroll:true});
}
function showDrawer(yes=true){
 showPart('brief',yes);by('openBrief').setAttribute('aria-expanded',String(yes));
 if(yes)by('briefScroll').scrollTop=0;
}
function confirmAction(title,msg,fn){
 setText('choiceTitle',title);setText('choiceText',msg);resolveChoice=fn;by('choiceBox').showModal();
}
button('acceptChoice',()=>{by('choiceBox').close();const fn=resolveChoice;resolveChoice=null;fn?.()});
for(const b of all('[data-close]'))b.onclick=()=>by(b.dataset.close).close();
by('deskJump').innerHTML=course.map((l,i)=>'<option value="'+(i+1)+'">'+(i+1)+' · '+esc(l.name)+'</option>').join('');
by('deskJump').onchange=e=>{
 if(screen==='mirror'&&linked?.openDesk){const j=+e.target.value;closeDesk(false);PulsePlus.open('open',j);return}
 const j=e.target.value,mode=screen==='free'||sandboxMode()?'reference':screen==='mirror'&&+j>58&&+j<=60?'reference':screen;
 closeDesk(false);jumpTo(j);launch(mode);
};
for(const b of all('[data-enter]'))b.onclick=()=>launch(b.dataset.enter);
for(const b of all('[data-work]'))b.onclick=()=>launch(b.dataset.work);
button('learnHere',()=>document.querySelector('.bench').scrollIntoView({block:'start',behavior:'smooth'}));
button('deskQuiz',giveLesson);button('doneQuiz',giveLesson);button('backHome',()=>closeDesk());
button('openBrief',()=>showDrawer(by('brief').hidden));button('deskMessage',()=>showDrawer());button('closeBrief',()=>showDrawer(false));
window.PulseClassroom={
 partGuide(node,read){
   return window.PartGuide.dock(node,()=>({...read(),lesson:screen==='reference'&&id!==58&&id!==59?id+1:0,assessed:primary()||!!linked?.onGuide,screen}),
    ()=>{if(screen==='mirror'&&linked?.onGuide){linked.onGuide();persist()}else usedClue(2)});
 },
 start:()=>copy(startDoc),
 record(raw){
   if(!canRecord||!open())return;
   if(lastResult&&lastResult!==raw)clearResult();
   if(screen==='mirror'&&linked?.onSave){linked.onSave(JSON.parse(raw));return persist()?'stored':'failed'}
   if(temporary())return 'temporary';
   book.slots[slot()]=JSON.parse(raw);
   if(!persist()){toast(storageMessage);return 'failed'}
   return 'stored';
 },
 showExamples:()=>screen==='mirror'&&linked?.pair40?toast('请先返回课堂，再打开其他示例。'):openSamples(),
 external(doc){
   if(screen==='mirror'&&linked?.pair40){toast('请先返回课堂，再导入其他电路。');return false}
   if(screen==='free')return true;
   const apply=()=>{launch('free',doc);toast('已在自由搭建中打开 '+doc.name+'，课程草稿保留。')};
   if(book.slots.free?.parts.length)confirmAction('在自由搭建中打开？','将替换已有自由草稿。需要保留它时请取消，先在自由搭建中导出工程。课程草稿不受影响。',apply);
   else apply();
   return false;
 },
 ready(editor){
   if(!open())return;
   api=editor;showPart('loadingBoard',false);autoHint();
   if(screen==='free'&&!api.current().parts.length)openSamples();
   if(innerWidth<=720&&primary()||screen==='design')showDrawer();
 },
 live:()=>open()&&!document.querySelector('dialog[open]'),
 dismiss(){if(by('brief').hidden)return false;showDrawer(false);return true}
};

function makeBrief(){
 const pair=screen==='mirror'&&!!linked?.pair40;
 const rec=pair?{}:progress(),fault=screen==='fault',trial=sandboxMode(),free=screen==='free'||trial,training=primary(),mir=screen==='mirror';
 bench.classList.toggle('pairBench',pair);
 for(const b of all('[data-work]'))b.setAttribute('aria-pressed',String(b.dataset.work===screen));
 setText('briefName',free?'使用指南':'任务卡');
 setText('briefTag',free?'PULSELAB　/　自由搭建':'第 '+(id+1)+' 课　/　'+names[screen]+(training&&rec[screen]?' · 已通过':''));
 setText('briefTitle',free?'我的电路':active.name);
 const message=free?'拖放元件，自由接线。可从示例开始，或按 Ctrl+O 导入工程。':mir?linked.info:fault?
  '这块板有一项设置与目标不同。先测量，再判断故障元件，修正后复测。':screen==='build'?
  kit.job:'完整电路可改线、调参、换探头。'+kit.job;
 setText('deskMessage',message);setText('job',free?message:mir?linked.info:fault?'排查目标为 '+LabGrade.getTarget(kit).label+'，正常应为 '+LabMeter.format(LabGrade.getTarget(kit))+'。'+message:kit.job);
 setText('jobHint',mir?linked.info:kit.hint);
 showPart('designSpec',screen==='design');showPart('faultExam',fault);showPart('instructions',!free);showPart('wiring',!free&&!mir);
 showPart('pointWire',screen==='build');showPart('prediction',!free);
 showPart('deskHint',screen==='build');showPart('deskPredict',!free);
 showPart('gradeAgain',training);showPart('measureAgain',!free);
 showPart('labActions',!free);
 showPart('tryBlank',screen==='build');showPart('allBlank',screen==='build');
 showPart('unpack',!free);showPart('resetBoard',!free);
 setText('resetBoard',mir?'重新带入':'恢复本题');
 setText('benchGrade',free?'示例电路':mir||screen==='reference'?'开始实搭':fault?(rec.diagnosed?'修复复测':'去诊断'):'检查实搭');
 setText('benchMeasure',free?'导出工程':'复测');
 setText('gradeAgain',fault?'核对修复':'检查实搭');
 setText('deskPredict',Number.isInteger(rec.guess)?rec.guessWrong?'预测重试':'预测 ✓':'先预测');
 setText('saveHint',!available?storageMessage:mir?'参数联动使用临时副本，要保留改动请复制到自由搭建。':'各模式分别保存。改动已存至当前浏览器。');
 for(const d of all('#brief details'))d.open=false;
 if(free){
   if(trial){
     const faultTrial=screen==='inject'&&testBoard.isFault;
     const ex=screen==='inject'?testBoard:LabSamples[trialIndex];
     setText('briefName',faultTrial?'故障说明':'示例说明');setText('briefTitle',ex.name);
     setText('briefTag','临时试搭 · 关联第 '+(id+1)+' 课');
     setText('job',ex.about);setText('deskMessage',(faultTrial?'临时故障 · ':'示例试搭 · ')+ex.about);
     setText('benchGrade','复制到自由搭建');
     setText('saveHint','关闭后试搭改动不保存。要保留请导出工程或复制到自由搭建。');
     showPart('resetBoard');setText('resetBoard',faultTrial?'重放故障':'还原示例');
   }
   by('howto').open=true;return;
 }
 if(screen==='design'){
   const task=LabDesign.get(kit);
   setText('job',task.goal);setText('deskMessage',task.goal);
   setText('benchGrade','验收设计');setText('gradeAgain','验收设计');
   setText('jobHint','先手算一个起点，再用「仪器」逐点扫描允许调整的参数。多工况测试会临时替换条件，并按本课时基从零储能计算。');
   showPart('tryBlank');showPart('allBlank');drawDesign();
 }
 if(pair){
   showPart('prediction',false);showPart('deskPredict',false);showPart('unpack',false);showPart('instructions',false);
   setText('briefTag','第 40 课　/　SDA 临时电路');
   setText('benchGrade','返回专项');setText('saveHint','此处的试改只在本窗口生效。返回后按题给工况继续，原草稿不变。');
   return;
 }
 if(mir&&linked?.onSave){
   if(linked.openDesk){
     setText('briefTag','第 '+(id+1)+' 课　/　从零设计');
     setText('briefTitle',linked.title);
     setText('benchGrade','验收设计');setText('resetBoard','清空本方案');
     setText('jobHint',linked.brief);setText('job',linked.info);
     setText('saveHint',available?'这份电路保存到当前课程的独立设计方案。':storageMessage);
     by('instructions').open=true;
     showPart('prediction',false);showPart('deskPredict',false);
     return;
   }
   setText('briefTag','第 '+(id+1)+' 课　/　独立设计考核');
   setText('benchGrade','提交考核');setText('resetBoard','重置考核板');
   setText('saveHint',available?'考核草稿单独保存。提交后按各项指标验收。':storageMessage);
   setText('jobHint',linked.brief||linked.info);
   setText('job',linked.info);by('instructions').open=true;
   showPart('prediction',false);showPart('deskPredict',false);
   return;
 }
 if(fault)faultPanel();
 drawGuess();
 const doc=kit.doc;
 by('wireBody').innerHTML='<small>同一行的端点直接相连。点一行可在画布定位。</small>'+
  LabGrade.netTable(doc).map((row,j)=>'<div><button data-net="'+j+'">'+(row.ground?'地':'节点 '+(j+1))+'</button><span>'+row.refs.map(o=>esc(o.label)).join('　')+'</span></div>').join('')+
  '<small>每个编号对应的目标元件，点编号可定位。</small>'+doc.parts.filter(o=>!CircuitDoc.one(o)).map(part=>{
    const info=Object.keys(part).filter(k=>!['id','type','rot','x','y'].includes(k)&&!(k==='byte'&&part.wave<5)&&!(k==='duty'&&part.type==='generator'&&part.wave!==1)).map(k=>screen==='design'&&LabDesign.get(kit).adjustable.includes(part.id+'.'+k)?'自选'+LabGrade.fieldInfo(part,k)[0]:LabGrade.describe(part,k));
    return '<div><button data-jump="'+part.id+'">'+part.id+'</button><span>'+esc(CircuitDoc.config[part.type].name)+'　'+esc(info.join(' · '))+'</span></div>';
  }).join('');
}
by('wireBody').onclick=e=>{
 const el=e.target.closest('button');if(!el||!api)return;
 if(el.dataset.jump){api.reveal(el.dataset.jump);showDrawer(false)}
 if(el.dataset.net!=null){const pts=LabGrade.netTable(kit.doc)[+el.dataset.net];if(!pts)return;api.flash(pts.refs.map(r=>r.ref));showDrawer(false);toast(pts.refs.map(r=>r.label).join('　'))}
};
function drawGuess(){
 const rec=progress(),guessed=Number.isInteger(rec.guess);
 setText('predictQ',kit.question);
 setText('predictLabel',guessed?(rec.guess===kit.correct?'预测正确 ✓':'预测待复习'):'先预测，再验证');
 by('predictOptions').innerHTML=kit.options.map((q,i)=>'<button data-guess="'+i+'" class="'+(guessed?(i===kit.correct?'correct':i===rec.guess?'missed':''):'')+'" '+(guessed?'disabled':'')+'>'+('ABC'[i])+'　'+esc(q)+'</button>').join('');
 setText('logicWhy',guessed?(rec.guess===kit.correct?'判断正确。':'已加入错题本。')+kit.reason:'');
 showPart('retryGuess',guessed);
 setText('deskPredict',guessed?rec.guessWrong?'预测重试':'预测 ✓':'先预测');
}
by('predictOptions').onclick=e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const rec=progress();rec.guess=+b.dataset.guess;rec.guessWrong=rec.guess!==kit.correct;
 proof('guess',!rec.guessWrong,'predict','现象与变化方向');window.Learning?.record(0,!rec.guessWrong);persist();drawGuess();updateReview();
};
button('retryGuess',()=>{delete progress().guess;drawGuess();persist()});
button('deskPredict',()=>{
 showDrawer();by('prediction').open=true;by('prediction').scrollIntoView({block:'nearest'});
});
function faultPanel(){
 const rec=progress(),has=rec.evidence,part=kit.doc.parts.find(q=>q.id===kit.fault.id);
 let label='先记下初始故障波形中的关键读数，再排查接线和参数。';
 if(has){
   const actual=LabMeter.read(LabKits.draft(kit,'fault'),kit.probe);
   label='修复前　'+actual.label+'　'+LabMeter.format(actual);
 }
 setText('faultBefore',label);showPart('snapshotFault',!has);
 const choices=kit.doc.parts.filter(p=>!CircuitDoc.one(p)&&p.type!=='voltmeter');
 by('suspect').innerHTML='<option value="">选择元件编号</option>'+choices.map(p=>'<option value="'+p.id+'">'+p.id+' · '+esc(CircuitDoc.config[p.type].name)+'</option>').join('');
 by('suspect').value=rec.suspect||'';by('suspect').disabled=!has||!!rec.diagnosed;
 by('judgeFault').disabled=!has||!!rec.diagnosed;setText('judgeFault',rec.diagnosed?'已定位':'核对诊断');
 by('diagnosis').className=rec.diagnosed?'good':rec.diagnosisWrong?'fail':'';
 setText('diagnosis',rec.diagnosed?'定位正确。将 '+part.id+' 的'+LabGrade.describe(part,kit.fault.key)+' 恢复到位，再核对修复。':rec.diagnosisWrong?'暂未定位。对照接线表和目标值，检查各支路的设置。':'');
 setText('benchGrade',rec.diagnosed?'修复复测':'去诊断');
}
button('snapshotFault',()=>{progress().evidence=true;persist();faultPanel()});
button('judgeFault',()=>{
 const user=by('suspect').value,rec=progress();
 if(!user){setText('diagnosis','先选择你怀疑的元件。');return}
 rec.suspect=user;rec.diagnosed=user===kit.fault.id;rec.diagnosisWrong=!rec.diagnosed;
 if(!rec.diagnosed)proof('fault',false,'locate','器件定位与测量证据');window.Learning?.record(5,rec.diagnosed);persist();faultPanel();updateReview();
});
function clearResult(){
 if(screen==='design'&&kit)drawDesign();
 reading=null;locate=null;lastResult='';resultID='';highlight=[];
 showPart('outcome',false);setText('readPair','');setText('gradeMarks','');
 showPart('showPart',false);showPart('savePoint',false);showPart('doneQuiz',false);
 setText('savePoint','记入本课笔记');
}
function display(msg,actual,target,ok){
 setText('resultBox',msg);by('resultBox').className=ok===true?'good':ok===false?'fail':'';
 if(actual){
   const block=reading=>'<div><span>'+esc(reading.label)+'</span><b>'+esc(LabMeter.format(reading))+'</b></div>';
   by('readPair').innerHTML=block(actual)+(target?'<div><span>目标值</span><b>'+esc(LabMeter.format(target))+'</b></div>':'');
   reading=actual;resultID=actual.id;
 }
 showPart('outcome');showPart('savePoint',!!actual&&!(screen==='mirror'&&linked?.pair40));showPart('doneQuiz',ok===true);
 showPart('showPart',!!(locate||highlight.length));
 setText('showPart',highlight.length?'定位端点':'定位元件');
 showDrawer();
 if(screen==='fault'&&progress().diagnosed)by('outcome').scrollIntoView({block:'nearest'});
}
function drawDesign(rows){
 const task=LabDesign.get(kit),fixed=task.adjustable.map(key=>{
   const [name,k]=key.split('.'),p=kit.doc.parts.find(p=>p.id===name);
   return `<button data-adjust="${name}">${name} · ${esc(LabGrade.fieldInfo(p,k)[0])}</button>`;
 });
 by('designSpec').innerHTML='<h4>允许调节</h4><div class="briefRow">'+fixed.join('')+'</div><p>保留原编号及固定接口。'+(task.extra?'可在网络里增接最多 6 个'+task.extra.map(t=>CircuitDoc.config[t].name).join('、')+'。':'可自由选择允许范围内的元件参数。')+'按下列指标验收，允许多种答案。</p><h4>验收指标</h4>'+
   (rows||LabDesign.describe(kit)).map((r,j)=>`<div class="specRow"><span>${j+1}　${esc(r.label)}</span>
   <b>${esc(LabDesign.interval(r))}</b>${r.why?'<small>'+esc(r.why)+'</small>':''}
   ${rows?'<strong class="'+(r.ok?'good':'fail')+'">'+(r.ok?'✓ ':r.value<r.low?'偏低　':'偏高　')+LabEngineering.format(r.value,r.unit)+'</strong>':''}</div>`).join('');
}
by('designSpec').onclick=e=>{
 const b=e.target.closest('[data-adjust]');if(!api||!b)return;
 api.reveal(b.dataset.adjust);showDrawer(false);
};
function gradeDesign(){
 const rec=progress();clearResult();const d=api.current();lastResult=JSON.stringify(d);
 let ok=false;
 try{
   const res=LabDesign.verify(kit,d);ok=res.ok;
   drawDesign(res.rows);
   const wrong=res.rows.filter(r=>!r.ok);locate=wrong[0]?.id;
   const first=res.rows[0];
   display(ok?'设计通过。请把选值理由和修改前后的读数写进笔记。':'已有 '+(res.rows.length-wrong.length)+' / '+res.rows.length+' 项达标。请核对上方标为偏高、偏低的测量值。',first,null,ok);
   setText('briefTag','第 '+(id+1)+' 课　/　自主设计'+(ok?' · 已通过':''));
   if(ok)rec.design=true;
 }catch(err){display('暂未通过。'+err.message,null,null,false)}
 rec.designTries=(rec.designTries||0)+1;rec.designWrong=!ok;proof('spec',ok,'limits','设计参数与验收范围');window.Learning?.record(3,ok);persist();refreshCounts();
 if(!ok&&!reading)by('outcome').scrollIntoView({block:'nearest'});
}
function check(){
 if(!api)return;
 if(sandboxMode()){by('unpack').click();return}
 if(screen==='free'){openSamples();return}
 if(screen==='mirror'&&linked?.onGrade){const fn=linked.onGrade;closeDesk(false);fn();return}
 if(!primary()){launch('build');return}
 if(screen==='design')return gradeDesign();
 const rec=progress(),fault=screen==='fault';
 if(fault&&(!rec.evidence||!rec.diagnosed)){
    showDrawer();faultPanel();setText('diagnosis',rec.evidence?'选择怀疑的元件，点「核对诊断」后再复测。':'需要修复前的证据。点击「记录初始故障读数」可重放原故障。');return;
 }
 clearResult();const doc=api.current();lastResult=JSON.stringify(doc);
 const outcome=LabGrade.grade(kit,doc),ok=outcome.level===3;
 by('gradeMarks').innerHTML=['连线','参数','实测'].map((n,i)=>'<span class="'+(i<outcome.level?'verified':i===outcome.level?'fail':'')+'">'+(i<outcome.level?'✓ ':i===outcome.level?'! ':'')+n+'</span>').join('');
 const field=screen+'Tries';rec[field]=(rec[field]||0)+1;
 if(ok){rec[screen]=true;if(fault)rec.diagnosisWrong=false}
 if(fault)rec.diagnosisWrong=!ok;else rec.buildWrong=!ok;
 locate=outcome.selected;highlight=outcome.focus||[];
 proof(fault?'fault':'build',ok,(['connect','setting','meter'][outcome.level]||'connect'),['电路节点与回路','元件设置与规格','仿真测量与指标'][outcome.level]||'电路检查');
 window.Learning?.record(fault?5:2,ok);
 persist();refreshCounts();
 showPart('showPart',!ok);
 if(ok)setText('briefTag','第 '+(id+1)+' 课　/　'+names[screen]+' · 已通过');
 display((ok?(fault?'修复通过。':'实搭通过。'):'')+outcome.msg,outcome.actual,outcome.expected,ok);
 if(ok&&highlight.length===0)showPart('showPart',false);
}
function retest(){
 if(!api)return;
 if(screen==='free'||sandboxMode()){api.download();return}
 clearResult();
 const doc=api.current(),mirror=screen==='mirror';lastResult=JSON.stringify(doc);
 try{
   let probe=mirror?(linked.pickProbe?linked.pickProbe(doc):linked.probe):screen==='design'?LabDesign.get(kit).tests[0].probe:kit.probe;
   const key=probe.split('.')[0];
   let polarity=1;
   if(!mirror&&screen!=='design'){
     const match=LabGrade.topology(kit.doc,doc).parts?.get(key);
     if(match){
       probe=probe.replace(key+'.',match.p.id+'.');
       if(match.layout[0]===1)polarity=-1;
     }
   }
   const actual=LabMeter.read(doc,probe,mirror?linked.doc.base:kit.base,polarity);
   if(polarity<0)actual.label+=' · 按参考方向';
   locate=actual.id;
   if(id===39&&mirror&&probe==='C1.v.t70'&&globalThis.PairEdge){
     let msg='从零复测到 70%（原采样口径）。';
     try{
       const w=PairEdge.sample(doc,{fine:true,limitNs:linked.pair40?.limitNs??p.ns});
       msg+='同一释放沿按 3.3 V 的固定门限插值，0.99 V 在 '+w.t30.toFixed(2)+' ns，2.31 V 在 '+w.t70.toFixed(2)+' ns。'+(linked.hideDelta?'请独立计算 30% → 70% 时间差。':'30% → 70% 为 '+w.riseNs.toFixed(2)+' ns。')+'采样间隔 '+w.dtNs.toFixed(3)+' ns。';
       if(w.uncertain)msg+='分辨率不足，请缩短时基重新测量。';
     }catch(e){display('30% → 70% 无有效读数。'+e.message,null,null,false);return}
     actual.label='C1 · 0 → 70%（原口径）';display(msg,actual,null);return;
   }
   display('复测从零储能开始，按'+(mirror?'联动':'本课')+'时基取值。',actual,mirror||screen==='design'?null:LabGrade.getTarget(kit));
 }catch(e){display(e.message||'电路还没有有效读数。',null,null,false)}
}
function showWires(){
 if(!api)return;usedClue(3);
 const doc=api.current(),res=LabGrade.topology(kit.doc,doc);
 if(res.parts){
   const curr=res.parts.get(kit.adjust.id);
   if(curr)api.reveal(curr.p.id);
   toast('接线已匹配。'+(curr?'检查 '+curr.p.id+' 的'+LabGrade.fieldInfo(curr.p,kit.adjust.key)[0]+'。':''));
 }else{
   api.flash(res.focus||[]);toast(res.msg);
 }
 showDrawer(false);
}
button('showPart',()=>{if(!api)return;showDrawer(false);if(highlight.length)api.flash(highlight);else if(locate)api.reveal(locate)});
button('pointWire',showWires);button('deskHint',showWires);
button('benchGrade',check);button('gradeAgain',check);button('benchMeasure',retest);button('measureAgain',retest);
button('savePoint',()=>{
 if(!reading||screen==='mirror'&&linked?.pair40)return;
 const part=api.current().parts.find(x=>x.id===resultID);
 const notes=part?Object.keys(part).filter(k=>!['id','x','y','type','rot','byte','wave'].includes(k)).map(k=>LabGrade.describe(part,k)).join('，'):'';
 const row='【'+names[screen]+'】'+reading.label+'　'+LabMeter.format(reading)+(notes?'　'+notes:'');
 if(!s.note.split('\n').includes(row))s.note+=(s.note?'\n':'')+row;
 by('notes').value=s.note;save();setText('savePoint','已记入笔记 ✓');
});
function restartTask(mode){
 if(!api)return;
 confirmAction(mode==='reset'?'恢复这块电路？':mode==='empty'?'拆掉所有连线？':'从空白画布搭建？','只更新当前模式的电路，保留历史通过记录和笔记。返回画布后可撤销。',()=>{
   if(screen==='fault'){const rec=progress();delete rec.suspect;rec.evidence=false;rec.diagnosed=false}
   let doc=mode==='empty'?LabKits.draft(kit,'empty'):mode==='blank'?{...CircuitDoc.example(-1),base:kit.base,name:kit.doc.name+' · 自搭'}:screen==='inject'?testBoard.fault:screen==='sample'?LabSamples[trialIndex].make():screen==='mirror'?(linked.resetDoc||linked.doc):screen==='design'?LabDesign.starter(kit):LabKits.draft(kit,screen);
   if(screen==='design'&&mode==='empty'){const start=LabDesign.starter(kit);doc.parts=start.parts.filter(p=>p.type!=='junction')}
   clearResult();makeBrief();showDrawer(false);api.replace(doc);autoHint();persist();
 });
}
button('resetBoard',()=>restartTask('reset'));button('tryBlank',()=>restartTask('empty'));button('allBlank',()=>restartTask('blank'));
button('unpack',()=>{
 if(!api)return;
 const copyBoard=()=>launch('free',api.current());
 if(book.slots.free?.parts.length)confirmAction('用本板替换自由草稿？','原自由草稿会被替换。要保留它，请先回自由搭建导出工程。其他模式不受影响。',copyBoard);
 else copyBoard();
});

function openSamples(){
 if(by('allSamples').open)return;
 showDrawer(false);
 let group='',html='';
 LabSamples.forEach((sample,index)=>{
   if(sample.group!==group){
     html+=(group?'</section>':'')+'<h3>'+esc(sample.group)+'</h3><section>';group=sample.group;
   }
   html+='<button data-sample="'+index+'"><b>'+esc(sample.name)+'</b><small>'+esc(sample.about)+'</small></button>';
 });
 by('sampleList').innerHTML=html+'</section>';
 by('allSamples').showModal();by('allSamples').scrollTop=0;
}
function exampleOpen(doc){
 if(!api)return;
 by('allSamples').close();
 if(screen!=='free'){window.PulseClassroom.external(doc);return}
 api.replace(doc);toast(doc.parts.length?'已载入 '+doc.name+'，可继续编辑。':'空白画布已就绪。');
}
by('sampleList').onclick=e=>{const b=e.target.closest('[data-sample]');if(b)exampleOpen(LabSamples[+b.dataset.sample].make())};
button('blankDoc',()=>exampleOpen(CircuitDoc.example(-1)));
button('copyLesson',()=>exampleOpen(LabKits.draft(kit,'reference')));
button('extraExport',()=>api?.download());
function backupStatus(){
 const counts=[['讲解实验',course.filter((_,i)=>states[i]?.done).length,course.length],['课后练习',course.reduce((sum,_,j)=>sum+answeredCount(j),0),course.length*4],['实搭',totals('build'),course.length],['设计',totals('design'),course.length],['排错',totals('fault'),course.length],['预测',Object.values(book.progress).filter(x=>Number.isInteger(x.guess)&&!x.guessWrong).length,course.length]];
 counts.push(['变式训练',window.Learning?.total()||0,course.length*4]);
 if(book.growth?.path){
   const path=book.growth.path;
   for(const [key,name] of [['read','识图'],['repair','随机排错'],['design','独立设计']])counts.push([name,Object.values(path.course).filter(t=>t.tasks[key]?.ever).length,course.length]);
   counts.push(['整板项目',Object.values(path.systems||{}).filter(p=>p.signed).length,5]);
 }
 by('recordStats').innerHTML=counts.map(([k,v,n])=>'<b>'+k+' '+v+'/'+n+'</b>').join('');
 storageMessage=LabLocal.message();
 showPart('saveRaw',LabLocal.issue()==='invalid');
 by('saveReport').className=storageMessage||!available||!durable?'danger':'';
 setText('saveReport',storageMessage||(!durable?'课程数据仅本次有效，请立即导出。':'进度保存在当前浏览器。共 '+Object.keys(book.slots).length+' 份可编辑电路。请沿用同一浏览器、用户配置和原文件路径。移动、改名或清理数据前请先导出 JSON。'));
}
function reportImport(text,error=false){
 by('importState').className=error?'danger':'';setText('importState',text);
}
button('backupBtn',()=>{
 window.Learning?.tick(true);
 pendingPack=null;showPart('confirmPack',false);reportImport('');
 backupStatus();by('restoreDialog').showModal();
});
button('writePack',()=>{
 window.Learning?.tick(true);backupStatus();
 downloadText(LabPack.stringify(states,book),'PulseLab-学习备份-'+LabGrowth.key()+'.json');
});
button('saveRaw',()=>downloadText(LabLocal.raw(),'PulseLab-原始记录-'+LabGrowth.key()+'.json'));
button('onlyNotes',()=>by('export').click());
button('readPack',()=>by('packFile').click());
by('packFile').onchange=async()=>{
 const input=by('packFile'),file=input.files[0];input.value='';if(!file)return;
 pendingPack=null;showPart('confirmPack',false);
 try{
   if(file.size>32*1024*1024)throw Error('请使用 32 MB 以内的进度文件。');
   const data=LabPack.parse(await file.text(),course);
   if(data.entries){
     reportImport('找到 '+data.entries.length+' 节旧课记录，只追加笔记，不会改动现有答题和实搭状态。');
     setText('applyPack','追加笔记');
   }else{
     reportImport('备份内有 '+Object.keys(data.book.slots).length+' 份电路和 '+Object.values(data.lessons).filter(x=>x?.note).length+' 节笔记。确认后会替换本机整合版进度。建议先导出当前备份。');
     setText('applyPack','确认恢复');
   }
   if(LabLocal.issue()==='denied'){
     reportImport('存储受限，导入将更新本页记录，关闭前请重新导出完整备份。');
     setText('applyPack',data.entries?'仅在本页追加':'仅在本页恢复');
   }
   pendingPack=data;showPart('confirmPack');
 }catch(e){reportImport(e.message,true)}
};
button('keepPack',()=>{pendingPack=null;showPart('confirmPack',false);reportImport('已保留当前进度。')});
button('applyPack',()=>{
 if(!pendingPack)return;
 const priorLessons=states,priorBook=book,priorIndex=id;
 try{
   if(pendingPack.entries){
     states=copy(states);
     for(const {i,text} of pendingPack.entries){
       const st=getState(i);const line='【旧版记录】\n'+text;
       if(!st.note.includes(line))st.note+=(st.note?'\n':'')+line;
       states[i]=st;
     }
   }else{
     states=pendingPack.lessons;book=pendingPack.book;id=states.lastLesson;
   }
   course.forEach((_,i)=>{if(states[i])states[i]=getState(i)});
   available=LabLocal.restore(states,book,!!pendingPack.entries);
   storageMessage=LabLocal.message();history.replaceState(null,'','#'+(id+1));show();
   reportImport((pendingPack.entries?'旧记录已追加到对应课程笔记。':'已恢复课程和工作台进度。')+(available?'':'仅本页有效，关闭前请导出。'));pendingPack=null;
   showPart('confirmPack',false);backupStatus();
 }catch(e){states=priorLessons;book=priorBook;id=priorIndex;reportImport(e.message,true)}
});
window.addEventListener('keydown',e=>{
 if(!open()||e.key!=='Escape'||document.querySelector('dialog[open]'))return;
 if(!by('brief').hidden){e.preventDefault();showDrawer(false)}
});
window.addEventListener('pagehide',()=>saveCopy());
// Examples open in a temporary document. The linked lesson provides context and exercises.
partBook.push(
 ['逻辑门与 D 触发器','AND OR NOT NAND NOR XOR XNOR BUF 与门 或门 非门 异或与非或非同或 逻辑缓冲 DFF 时序','组合逻辑的输出由当前输入决定。D 触发器在指定边沿采样，在下一次有效边沿到来前保持。先对照真值表，再比较数据与时钟的先后。',[37,48,57]],
 ['数模转换 · DAC','8 位 DAC 数字码 模拟输出','n 位 DAC 有 2ⁿ 个码。本例满量程码比参考电压低一个量化步长。先比较理想输出，再看输出内阻与负载的分压。',[21,38,25]],
 ['信号发生器与电子负载','函数发生器 信号源 三角波 锯齿波 CC CR 恒流负载 恒阻负载','信号源的幅值按峰值填写，单极性方波要同时设置直流偏置。电子负载的恒阻档随电压改变电流，恒流档只在满足起调电压时维持设定电流。',[5,17,18,19,51]],
 ['电位器与光敏电阻','滑臂 可调电阻 光控 LDR 照度','电位器有两个固定端和一个滑动端，滑臂带载后分压也会变。光敏电阻随照度增加而减小，把它换到分压器另一侧会反转电压的变化方向。',[1,3,24]],
 ['可调稳压与反馈分压','反馈 FB 分压 基准 稳压器 调压','输出偏低时负反馈会尝试抬高输出，使 FB 回到基准。改变上臂后再看 FB 和输出。压差或占空比达到限制时，输出可能达不到设定值。',[1,17,18,19]]
);
// The same model notes and placement constraints stay available from the finder.
const synonyms={
 diffamp:'差分放大器 差动放大 共模 差模',instramp:'仪放 仪表放大器 微弱信号 差分桥 REF',adder:'加法器 混音 反相求和',precisionrect:'整流 绝对值',rmsdc:'有效值 RMS 真有效值',slewamp:'转换速率 压摆率 SR',odbuf:'开漏 OD 跨电压域 电平转换',tristate:'高阻 输出使能 OE',mux2:'选择器 多路复用器',majority:'投票 多数表决',parity:'奇偶校验 异或',tff:'T触发器 二分频',jkff:'JK触发器',dlatch:'锁存 LE',delaybuf:'毛刺 滤波 消抖',
 battery:'电芯 电压跌落 锂电池',loadsw:'负载开关 高侧 使能',efuse:'电子保险丝 过流保护 电子熔丝 限流',supervisor:'欠压锁定 复位 POR',shuntref:'基准电压 参考',leddriver:'LED驱动 灯珠 恒流',chargepump:'负压 反相器',buckboost:'Buck Boost DC-DC 升降压 电源',rtd:'Pt100 Pt1000 热电阻 温度计',thermocouple:'冷端补偿 热电势',strain:'惠斯通电桥 应变 微应变',vcsink:'4～20mA 4-20mA 电流环 变送器 顺从电压',canphy:'CAN 总线 CANH CANL CAN收发器 端接',darlington:'三极管 复合管',scr:'可控硅 SCR',triac:'双向可控硅 TRIAC',ssr:'光继电器 固态开关 SSR',difsense:'电流采样 高边检测 取样放大',motor:'直流电机 堵转 启动 反电动势 风扇',isolator:'数字隔离器 隔离电源 参考地',capESR:'ESR 纹波 电解电容',coilDCR:'DCR 铜耗 线圈'
};
for(const sample of LabSamples.filter(s=>s.device)){
 const d=Devices.get(sample.device),links=LabTrack.list.filter(a=>a.setup.rows.some(r=>r[0]===sample.device)).map(a=>a.n);
 const aliases=[sample.device,d.glyph,d.group,synonyms[sample.device]||'',...d.fields.map(f=>f[1])].join(' ');
 sample.keywords+=' '+aliases;
 partBook.push([d.name,aliases,d.help,[...new Set([sample.lesson,...links])].slice(0,5)]);
}
troubleshoot.push(
 ['放大后贴住电源轨','运放饱和 信号削顶 贴轨 失真 偏置','先算输入差值和共模，再算带偏置的目标输出。降低增益或缩小输入摆幅做对照，分开检查输入范围和输出驱动能力。',[61,62,66,70]],
 ['测量值慢慢下滑','保持下垂 采样 漏电 峰值','检查保持开关何时断开，记录刚断开和延时后的两点。估算下垂斜率，再看表内阻与泄漏。',[25,67,68]],
 ['主备切换时掉电','电池切换 重启 压差 倒灌','同时观察主备输入、输出和复位。将负载减半对比跌落，再分别检查内阻、导通压降和切换空档。',[73,74,75,77]],
 ['驱动器有电但灯变暗','LED不亮 恒流不足 低电量','比较灯压降和供电差值，再测串联电流。分辨驱动器的余量限制与上游限流。',[8,76,79]],
 ['升压后电池电流过大','电池耗电 DC-DC 升降压 发热','用实测输出功率除以效率和最低输入，得到输入电流基准。再核对变换倍率、线阻和元件温升。',[73,81,84]],
 ['总线电平卡在中间','三态冲突 争用 上拉 悬空','对照各驱动端的使能窗口，确认是否同时驱动。若都处于高阻，检查外部偏置与上升时间。',[6,85,93]],
 ['按键一次却计数多次','脉冲丢失 误触发 重复计数 毛刺','按时间顺序同时抓输入、确认器输出与计数时钟。确认毛刺已被挡住，再查展宽是否合并了相邻事件。',[37,88,91,92]],
 ['CAN 连线后通信偶发失败','CAN不通 显性 隐性 CANH CANL','检查物理端点和支线。同步比较两根线的对地波形、差分幅度与偏斜，然后再查位速率和采样点。',[94,95]],
 ['桥式传感器零点偏移','Pt100 电桥 引线 冷端温差 测温不准','先对比零输入和已知输入，再区分固定偏差与斜率误差。检查引线、桥臂、偏置和参考端温度。',[97,98,99,110]],
 ['电流环到不了满量程','20mA 电流偏低 高端压缩','量发送端的剩余工作电压，重新核算回路线阻和取样电阻。减小接收电阻，看看满量程能否恢复。',[76,102]],
 ['控制信号撤掉仍有电流','可控硅不关断 SCR 维持电流 固态继电器','确认器件类型，分清持续锁存和关断漏电。比较门极、主电流与负载电压，不靠空载高阻读数判断。',[104,105,107]],
 ['PWM 动作时传感器跳动','地弹 地线抖动 串扰 共地 噪声','分别测本地参考到远端地的压降和信号对本地地的电压。脉冲平台相关多查共享回流，边沿相关多查耦合。',[111,112,114]],
 ['同一块板在不同工位结果不一致','接触不良 探针 误报 测试夹具','对比夹具侧和焊盘侧读数，记录两端差值，再用已知合格件和错值件交叉试验。',[115,116,117]],
 ['风扇临界温度反复启停','温控风扇 风扇不转 温控板抖动','记录升温与降温时的感温点、参考、使能与电机电流。先分清采集误差和开关动作，再评估迟滞。',[24,106,112,120]]
);
const lessonsOfSamples=[18,19,17,17,45,3,24,12,7,10,37,37,37,37,37,37,37,37,1,12,15,19,21,24,39,45,55,57,5,5,1,4,11,8,47,4,2,14,13,14,44,37,16,59,59,21,37,56,40,57];
const tagsOfSamples={0:'DC-DC 电源 降压 电子负载',1:'DC-DC 电源 升压',2:'线性稳压 电源',3:'反馈 稳压器',4:'齐纳 二极管 Zener',5:'电阻 万用表 内阻',6:'LDR 传感器',7:'三极管 BJT',8:'运算放大器 OPAMP',9:'函数信号发生器',19:'三极管 BJT',21:'升压 DC-DC 电感 肖特基 NMOS',22:'模数转换',23:'热敏电阻',24:'光电耦合器 隔离',25:'ESD 过压',26:'定时器',27:'DFF',37:'MOS管',38:'MOS管',39:'MOS管',40:'MOS管',41:'MOS管',42:'SPDT 续流 线圈',43:'过流保护 熔断器',44:'自恢复保险丝 过流保护 PPTC',45:'数模转换 数字码',46:'迟滞 门限 触发器',47:'发生器 异步串口',48:'发生器 IIC',49:'发生器 时钟'};
const sampleLesson=j=>{const n=LabSamples[j]?.lesson||lessonsOfSamples[j];return n>0&&n<=course.length?n:1};
const exampleIndex=LabSamples.map((s,j)=>[s.name,s.group+' '+(s.keywords||tagsOfSamples[j]||''),s.about,[sampleLesson(j)]]);
function exampleRow(j){
 const e=LabSamples[j];
 return '<button class="findCourse tryExample" data-trial="'+j+'"><span class="findNum">↗</span><span><strong>'+esc(e.name)+'</strong><small>'+esc(e.about)+'</small></span><span class="small">试搭</span></button>';
}
function suggest(rows){
 by('findResults').insertAdjacentHTML('afterbegin','<section class="quickTrials"><h3>直接试搭 · 保留当前草稿</h3>'+rows.slice(0,2).map(x=>exampleRow(x.j)).join('')+'</section>');
}
by('findResults').addEventListener('click',e=>{
 const b=e.target.closest('[data-trial]');if(!b)return;
 trialIndex=+b.dataset.trial;by('finder').close();
 jumpTo(sampleLesson(trialIndex));launch('sample',LabSamples[trialIndex].make());
});
function track(){
 const panel=document.createElement('section');panel.id='track';
 const ok=(i,field)=>field==='guess'?book.progress[i+1]?.guess===LabKits.list[i].correct:!!book.progress[i+1]?.[field];
 const tracks=[['guess','先预测'],['build','实搭挑战'],['fault','故障排查'],['design','自主设计']];
 panel.innerHTML='<h3>每课怎么练</h3><p>先读讲解，在「实搭挑战」里做一次预测。连上亮起的端点，修改元件参数，点检查。接着找出故障、修好复测，最后回到本课做四道题。</p><div class="trackRow"></div><small>点上方任一进度可继续该项。实搭和排错单独记录，不影响原课成绩。错题本另有 '+guesses().length+' 课实验待复习。</small>';
 for(const [key,title] of tracks){
   const done=course.filter((_,i)=>ok(i,key)).length;
   const k=course.findIndex((_,i)=>!ok(i,key)),b=document.createElement('button');
   b.innerHTML='<b>'+title+'</b><span>'+done+' / '+course.length+'</span><progress max="'+course.length+'" value="'+done+'"></progress><small>'+(k<0?'已通过 · 重温本课':'继续第 '+(k+1)+' 课')+' ↗</small>';
   b.dataset.track=key;
   b.onclick=()=>{by('plan').close();if(k>=0)jumpTo(k+1);launch(key==='guess'?'build':key);
     if(key==='guess'){by('prediction').open=true;showDrawer()}};
   panel.querySelector('.trackRow').append(b);
 }
 const more=document.createElement('button');more.textContent='查看个性化建议与 120 课能力图 →';
 more.onclick=()=>{by('plan').close();PulsePlus.open('path',id+1)};panel.append(more);
 by('route').firstElementChild.after(panel);
}
function inject(fault,about,isFault=true){
 if(screen==='mirror'&&linked?.pair40){toast('专项临时电路中请直接修改参数并复测。');return}
 if(screen==='inject')throw Error('请先撤销当前故障，再注入下一项。');
 testBoard={name:isFault?'故障注入':'试用一组参数',isFault,original:api.current(),mode:screen,linked,fault,about};
 launch('inject',fault);
}
button('cancelFault',()=>{
 if(!testBoard)return;
 const snap=testBoard;
 launch(snap.mode,snap.original,snap.linked);
 testBoard=null;toast('已恢复进入临时副本前的电路。');
});
function note(line){
 if(open()&&screen==='mirror'&&linked?.pair40){toast('临时电路的读数不会写入课堂笔记。');return false}
 if(!s.note.split('\n').includes(line))s.note+=(s.note?'\n':'')+line;
 by('notes').value=s.note;save();if(open())toast('已记入本课笔记。');
}
window.PulseHub={refresh,refreshCounts,appendReview,updateReview,track,exampleIndex,exampleRow,suggest,
  editor:()=>api,mode:()=>screen,inject,note,launch,closeDesk,showDrawer,activeKit,jumpTo,toast,confirmAction,check,
  records:()=>book.progress,counts:totals,guesses,persist,growth:()=>book.growth??=LabGrowth.blank(),stored:()=>available&&durable&&!LabLocal.message(),storageError:()=>LabLocal.message()||storageMessage
};
refresh();
})();
