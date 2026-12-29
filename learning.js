/* The classroom and editor share one local ledger, without user data in the distributed HTML. */
(()=>{
'use strict';
const H=PulseHub,G=LabGrowth,D=LabDrills,P=LabProjects;
const $=s=>document.getElementById(s);
const modal=$('learnCenter'),body=$('learnBody'),g=H.growth;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(cmd,txt,cls='',attrs='')=>`<button type="button" data-lc="${esc(cmd)}" class="${cls}" ${attrs}>${txt}</button>`;
const pad=n=>String(n).padStart(2,'0'),range=n=>Array.from({length:n},(_,i)=>i);
const lessonName=n=>`第 ${n} 课 · ${esc(course[n-1].name)}`;
const nameOf=n=>course[n-1].name;
const min=sec=>sec<60?Math.floor(sec)+' 秒':sec<3600?Math.floor(sec/60)+' 分':Math.floor(sec/3600)+' 小时 '+Math.floor(sec%3600/60)+' 分';
const pct=(a,b)=>b?Math.round(a*100/b)+'%':'待练习';
const status=()=>H.stored()?'记录已存入当前浏览器，分享 HTML 不附带个人进度。':(H.storageError()||'本次学习记录可能无法保存，请先导出备份。');
const tabs={dashboard:'学习记录',card:'工程卡',drill:'变式训练',review:'复习计划',exam:'阶段考试',projects:'综合项目',library:'手册与 PCB'};
const tabOf={paper:'exam',project:'projects',sheet:'library',layout:'library'};
const stages=['直流、滤波与低边开关','开关、电源与传感','仪表、测量与最小系统','总线、保护与栅极驱动','布线、公差与板级定位','模拟调理与信号链','电源拓扑与负载管理','数字时序与通信','传感、执行与隔离','PCB、生产与系统验证'];
const jobNames={design:'自主设计',build:'实搭挑战',fault:'故障排查',guess:'先预测',reference:'完整电路',classic:'课后练习',course:'讲解实验'};
let page='dashboard',n=1,stage=1,project=1,cal=G.key(),examConfirm=false,archive=false,pendingSeed=0;
let lastActivity=Date.now(),lastTick=lastActivity,unflushed=0,assigned=id+1;
function activity(){lastActivity=Date.now()}
function listen(target){
 for(const event of ['pointerdown','keydown','input','wheel','scroll','touchstart'])target.addEventListener(event,activity,{capture:true,passive:true});
}
listen(document);
$('workbench').addEventListener('load',()=>{if($('workbench').contentDocument)listen($('workbench').contentDocument)});
function tick(force=false,countHidden=false){
 const t=Date.now(),ds=t-lastTick;
 const activeMS=Math.max(0,Math.min(t,lastActivity+120000)-lastTick);lastTick=t;
 if((countHidden||!document.hidden)&&activeMS>0&&ds<=45000){
   unflushed+=activeMS;
   const sec=Math.floor(unflushed/1000);
   if(sec>0){G.visit(g(),assigned,G.key(),sec);unflushed-=sec*1000}
 }
 if(force||activeMS>=1000){H.persist();notice()}
}
function notice(){
 $('learnState').textContent=status();$('learnFoot').classList.toggle('warn',!H.stored());
 $('studyLog').classList.toggle('warn',!H.stored());$('studyLog').title=status();
 if(!H.stored())$('studyLog').textContent='请备份进度';
 else if($('studyLog').classList.contains('warn')||$('studyLog').textContent==='请备份进度')$('studyLog').textContent='学习记录';
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)tick(true,true);else{lastTick=Date.now();activity()}});
window.addEventListener('pagehide',()=>tick(true,true));
setInterval(()=>{if(!document.hidden)tick()},15000);
function save(){H.persist();notice()}
function record(level,ok,num=id+1){
 if(typeof ok!=='boolean')return;
 G.record(g(),num,level,ok);save();sync();
}
function visit(){
 tick();assigned=id+1;G.visit(g(),assigned);save();sync();
}
function openPage(target,j,options={}){
 const first=!modal.open;
 pendingSeed=0;
 if(first){tick(true);n=id+1;cal=G.key();archive=false}
 page=target;
 if(target==='project'){project=+j;g().resumeProject=project;save()}
 else if(target==='paper'){stage=+j;examConfirm=false}
 else if(j)n=+j;
 if(target==='drill'){
   const r=G.lesson(g(),n);
   if(!r.drill||options.fresh||options.due&&r.drill.credited)G.newSet(r);
   if(options.index!=null)r.drill.index=+options.index;
   G.visit(g(),n);save();
 }
 if(['card','drill'].includes(target)){tick();assigned=n}
 else{tick();assigned=id+1}
 draw(true);
 if(first)modal.showModal();
 $('learnTitle').focus({preventScroll:true});
}
function close(){modal.close()}
modal.addEventListener('close',()=>{if(!modal.open){tick(true);assigned=id+1;sync();H.updateReview()}});
$('learnExit').onclick=close;
$('studyLog').onclick=()=>openPage('dashboard');
$('engineeringHere').onclick=()=>openPage('card',id+1);
$('variantHere').onclick=()=>openPage('drill',id+1);
const rec=n=>H.records()[n]||{};
const flags=n=>{
 const x=rec(n),r=g().lessons[n]||{};
 return [x.guess===LabKits.list[n-1].correct,(r.done&7)===7,!!x.build,!!x.design,!!(r.done&8),!!x.fault];
};
function ladder(num){
 const v=flags(num);
 return `<div class="lcLevels">${['判断现象','定量计算','动手搭建','自主设计','选型与布局','故障诊断'].map((t,i)=>button(['run:guess:','drill:','run:build:','run:design:','field:','run:fault:'][i]+num,`<b>${String(i+1).padStart(2,'0')}${v[i]?' ✓':''}</b>${t}`,v[i]?'ok':'')).join('')}</div>`;
}
let signature='';
function sync(){
 const lesson=id+1,r=g().lessons[lesson],count=G.count(r?.done),a=g().resumeProject;
 $('variantHere').textContent='变式训练 '+count+'/4';
 const sig=[lesson,a,count,...flags(lesson),g().projects[a]?.finished].join('-');
 if(signature!==sig){
   signature=sig;
   $('mission').innerHTML=`<div class="lcRow"><h2>本课工程训练</h2><button data-lab="deep" data-course="${lesson}">推导与迁移</button><button data-lab="cert" data-course="${lesson}">掌握测验</button><button data-lab="path" data-course="${lesson}">查看能力与复习</button></div>${ladder(lesson)}
   <div class="lcBar">${button('card:'+lesson,'查看选型与布板建议')}${button('library','手册与 PCB')}${button('exam','阶段考试')}${button('projects','综合项目')}
   ${a?button('project:'+a,'继续项目 · '+esc(P.list[a-1].name),'primary'):''}</div>`;
 }
 if(H.stored())$('studyLog').textContent='学习记录'+(G.due(g()).length?' · '+G.due(g()).length+' 待复习':'');
 else notice();
}
function missed(){return G.stats(g()).nowrong}
function review(holder){
 $('fromMistakes')?.remove();
 const chosen=new Set([...wrongQuestions().map(w=>w.i+1),...H.guesses().map(x=>+x[0])]);
 if(!chosen.size&&missed())holder.replaceChildren();
 for(const r of Object.values(g().lessons)){
   const mask=r.miss|r.examMiss;
   for(let j=0;j<4;j++)if(mask&(1<<j)){
     const b=document.createElement('button');
     b.innerHTML=`<small>${lessonName(r.n)} · ${r.miss&(1<<j)?'变式':'考试'}错题</small><span>${j===3?'工程判断':'第 '+(j+1)+' 个计算环节'} · 换一组数据练习 ↗</span>`;
     b.onclick=()=>{$('review').close();fresh(r.n,j)};
     holder.append(b);
   }
 }
 if(chosen.size){
   const b=document.createElement('button');
   b.innerHTML=`<small>同类变式 · ${chosen.size} 节课</small><span>换一组数据检验理解，原题仍保留在错题本中 →</span>`;
   b.onclick=()=>{$('review').close();openPage('review')};b.id='fromMistakes';holder.before(b);
 }
}
function run(mode,num){
 tick();close();H.jumpTo(num);assigned=num;
 if(mode==='course'){$('title').scrollIntoView({block:'start'});return}
 if(mode==='classic'){focusPractice();return}
 H.launch(mode==='guess'?'build':mode);
 if(mode==='guess'){$('prediction').open=true;H.showDrawer()}
}
function card(){
 const item=LabCards.list[n-1],spec=LabDesign.specs[n-1],kit=LabKits.list[n-1];
 return `<div class="lcRow"><h3>${lessonName(n)}</h3>${button('run:course:'+n,'回到讲解实验 ↗')}</div>
 <div class="lcFeatures">${[['01','工作原理',item.concept],['02','如何选型',item.choose],['03','PCB 与测点',item.pcb]].map(([a,b,c])=>`<article><small>${a}</small><h3>${b}</h3><p>${esc(c)}</p></article>`).join('')}</div>
 <div class="lcBox"><h3>动手验证</h3><p>${esc(kit.job)}</p>
 <div class="lcBar">${button('run:reference:'+n,'观察完整电路 ↗')}${button('run:build:'+n,'实搭验证 ↗')}</div></div>
 <div class="lcBox"><h3>自主设计</h3><p>${esc(spec.goal)}</p><div class="lcBar">${button('run:design:'+n,'打开设计工作台 ↗','primary')}${button('library','查看手册与 PCB 专项')}</div></div>
 <div class="lcRow"><h3>从预测到排错</h3><small>完成后自动打勾</small></div>${ladder(n)}
 <div class="lcRow">${n>1?button('card:'+(n-1),'← 上一张'):'<span></span>'}${button('drill:'+n,'本课变式训练 →','primary')}${n<course.length?button('card:'+(n+1),'下一张 →'):'<span></span>'}</div>`;
}
function answerText(x,value){
 if(x.options)return x.options[value]!==undefined?esc(x.options[value]):'未作答';
 return value===''?'未作答':esc(value)+' '+esc(x.unit);
}
function inputField(x,value,locked){
 const disabled=locked?'disabled':'';
 return x.options?`<div class="lcOptions" role="group" aria-label="选项">${x.options.map((op,i)=>`<label><input type="radio" name="lcAnswer" value="${i}" ${String(i)===value?'checked':''} ${disabled}><span>${esc(op)}</span></label>`).join('')}</div>`:
 `<label class="lcNumber"><span>你的答案</span><input autocomplete="off" aria-label="填写数值" name="lcAnswer" maxlength="48" type="text" value="${esc(value)}" ${disabled}><strong>${esc(x.unit)}</strong></label>
 <small>按题目单位填数值，支持负号和科学计数法。${x.tol===0?'本题要求精确值。':'中途先不取整，结果建议保留 4 位有效数字。'}</small>`;
}
function feedback(x,a){
 const ok=D.grade(x,a);
 return `<div class="lcFeedback ${ok?'ok':'retry'}" role="status"><b>${ok?'判断正确':'还差一步'} · 参考答案为 ${answerText(x,x.options?String(x.answer):D.fmt(x.answer))}</b><p>${esc(x.method)}</p>${!ok?'<small>你的答案为 '+answerText(x,a)+'</small>':''}</div>`;
}
function drill(){
 const r=G.lesson(g(),n),d=r.drill,s=D.make(n,d.seed),i=d.index,q=s.items[i],checked=!!(d.checked&(1<<i)),ok=checked&&D.grade(q,d.a[i]);
 const next=[1,2,3].map(j=>(j+i)%4).find(k=>!(d.checked&(1<<k))||!D.grade(s.items[k],d.a[k]));
 return `<div class="lcRow"><h3>${lessonName(n)}</h3>${button('card:'+n,'工程卡 ↗')}</div>
 <div class="lcDots">${s.items.map((x,k)=>{const marked=d.checked&(1<<k),right=D.grade(x,d.a[k]);
 return button('di:'+k,(k===3?'工程判断':'计算 '+(k+1))+(marked?right?' ✓':' ↻':''),marked?(right?'ok':'retry'):'','aria-pressed="'+(k===i)+'"')}).join('')}</div>
 ${i<3?' <div class="lcCase">'+esc(s.caseText)+'</div>':''}
 <form id="lcDrill"><h3>${esc(q.ask)}</h3>${inputField(q,d.a[i],checked)}
 <div id="lcErr" role="alert"></div>
 ${LabCoach.drills(n,s,d,checked,ok)}
 <div class="lcBar">
 ${checked?(!ok?button('retry','再试一次','primary'):'')+(next!=null?button('di:'+next,'继续第 '+(next+1)+' 题 →',ok?'primary':''):''):'<button class="primary" type="submit">提交本题</button>'}
 ${button('reroll','换一组数据')}${LabCoach.buttons(n,i)}</div></form>
 ${pendingSeed?`<div class="lcCase">换题将替换当前这组作答，累计成绩和错题保留。<div class="lcBar">${button('rollNow','确认换题','primary')}${button('cancelRoll','继续原题')}</div></div>`:''}
 ${d.credited?`<div class="lcFeedback ok"><b>这组全部通过</b><p>已完成 ${r.revision} 组，下次建议复习日为 ${r.due}。</p>${button('review','查看计划')} ${n<course.length?button('drill:'+(n+1),'下一课训练 →'):''}</div>`:''}
 <p class="lcFine">三道计算共用题设，工程判断独立出题。提交后显示解析，判分按未取整结果。</p>${LabCoach.footer(n,i)}`;
}
function grade(){
 const d=g().lessons[n].drill,result=G.grade(g(),n,d.index);
 if(result===undefined){$('lcErr').textContent='先选择一项或输入有效数值。';return}
 LabCoach.attempt(n,d,result);save();sync();H.updateReview();draw();body.querySelector('.lcFeedback')?.scrollIntoView({block:'nearest'});
}

function radar(skill){
 const xy=(i,v)=>[145+v*Math.sin(i*Math.PI/3),109-v*Math.cos(i*Math.PI/3)];
 const pts=values=>values.map((v,i)=>xy(i,v).map(a=>a.toFixed(2)).join(',')).join(' ');
 return `<svg class="lcRadar" role="img" aria-label="六类能力答对率，详细数据见下方" viewBox="0 0 290 218">
 ${[1,.75,.5,.25].map((f,i)=>`<polygon points="${pts(Array(6).fill(79*f))}" stroke="#cce1dc" fill="${i?'none':'#f3faf8'}"/>`).join('')}
 ${skill.map((s,i)=>{const [x,y]=xy(i,79),[a,b]=xy(i,102);
 return `<path d="M145 109L${x} ${y}" stroke="#d5e7e3"/><text x="${a}" y="${b+5}" font-size="12" text-anchor="middle" fill="#395b5b">${s.name}</text>`}).join('')}
 <polygon points="${pts(skill.map(s=>(s.value||0)*.79))}" fill="#13a684" fill-opacity=".2" stroke="#008577" stroke-width="2"/>
 ${skill.map((s,i)=>{const [x,y]=xy(i,(s.value||0)*.79);return s.value==null?'':`<circle cx="${x}" cy="${y}" r="3.5" fill="#007366"><title>${s.name} ${s.value}%</title></circle>`}).join('')}</svg>
 <div class="lcSkills">${skill.map(s=>`<span>${s.name}　<b>${s.value==null?'—':s.value+'%'}</b><small>${s.hits} / ${s.tries} 次</small></span>`).join('')}</div>`;
}
function calendar(){
 const ym=cal.slice(0,7),first=ym+'-01',f=new Date(first+'T12:00:00');
 const num=new Date(f.getFullYear(),f.getMonth()+1,0).getDate(),day=g().days[cal],today=G.key();
 const monthKeys=Object.keys(g().days).filter(k=>k.startsWith(ym));
 return `<div class="lcRow"><h3>${ym}　学习日历</h3>
 <div>${button('month:-1','‹','','aria-label="上个月"')} ${button('today','今天')} ${button('month:1','›','',(ym>=today.slice(0,7)?'disabled ':'')+'aria-label="下个月"')}</div></div>
 <div class="lcMonth">${[...'一二三四五六日'].map(t=>'<small>'+t+'</small>').join('')}${'<i></i>'.repeat((f.getDay()+6)%7)}
 ${range(num).map(i=>{
    const d=ym+'-'+pad(i+1),v=g().days[d],a=v?(v.sec>=g().goal*60?3:v.a||v.sec>=60?2:1):0;
    return button('date:'+d,i+1,'day d'+a,'title="'+d+(v?' 学习 '+min(v.sec)+' · '+v.a+' 次作答':'')+'" aria-label="'+d+'" aria-pressed="'+(d===cal)+'" '+(d>today?'disabled':''))
 }).join('')}</div>
 <small>本月到访 ${monthKeys.length} 天 · 深绿色为达到目标的日期</small>
 <div class="lcDay"><b>${cal}</b>
 ${day?`<p>活跃 ${min(day.sec)} · 判定 ${day.a} 次 · 通过 ${day.k} 次</p>
 <div class="lcBar">${day.ids.map(j=>button('run:course:'+j,esc(j+' '+nameOf(j)))).join('')}</div>`:'<p>当天没有记录。</p>'}</div>`;
}
function history(){
 return Object.entries(g().exams).flatMap(([id,e])=>e.history.map(([date,hit,sec])=>({id,date,hit,sec}))).sort((a,b)=>a.date.localeCompare(b.date));
}
function trends(){
 const list=history().slice(-10),data=list.map((o,i)=>[list.length===1?230:28+i*406/(list.length-1),115-o.hit/24*89]);
 if(!list.length)return '<p class="lcFine">交一份阶段试卷，成绩曲线就会记录每次结果。</p>';
 return `<svg class="lcTrend" viewBox="0 0 464 147" role="img" aria-label="最近十次阶段考试的正确率">
 <rect x="10" y="17" width="444" height="98" rx="7" fill="#f4f9f8"/>
 <path d="M10 115H454M10 40.84H454" stroke="#aac8c0" stroke-dasharray="4 4"/>
 <polyline points="${data.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#07876b" stroke-width="2"/>
 ${data.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="3.6" fill="#008276"/><text fill="#0a5b50" x="${x}" y="${y-9}" font-size="12" text-anchor="middle">${pct(list[i].hit,24)}</text><text fill="#526765" x="${x}" y="136" font-size="11" text-anchor="middle">阶段${list[i].id}</text>`).join('')}</svg>
 <details><summary>查看本次与历史得分</summary>${history().reverse().map(e=>`<p>${e.date}　阶段 ${e.id}　${e.hit}/24　${min(e.sec)}</p>`).join('')}</details>`;
}
function courseStatus(j){
 const old=states[j-1],t=g().lessons[j],ok=flags(j).filter(Boolean).length;
 return `<div class="lcListRow"><div><b>${lessonName(j)}</b><p>${old?.done?'实验已通过':'待验证'} · 课后 ${answeredCount(j-1)}/4 · 变式 ${G.count(t?.done)}/4 · 工程 ${ok}/6</p><small>${t?.last?'最近 '+t.last+'　'+min(t.sec):'暂无计时记录'}${old?.note?' · 有笔记':''}</small></div><div>${button('run:course:'+j,'继续 ↗')} ${button('drill:'+j,'练题')}</div></div>`;
}
function dashboard(){
 const data=G.stats(g()),today=g().days[G.key()]||{sec:0,k:0,a:0},visits=Object.keys(g().days).length;
 const done=course.filter((_,i)=>complete(i)).length,questions=course.reduce((a,_,i)=>a+answeredCount(i),0);
 const ledger=g(),last=j=>ledger.lessons[j]?.last||'';
 const recent=j=>ledger.days[last(j)]?.ids.indexOf(j)??-1;
 const mine=course.map((_,i)=>i+1).filter(j=>ledger.lessons[j]||states[j-1]||H.records()[j])
   .sort((a,b)=>last(b).localeCompare(last(a))||recent(b)-recent(a));
 const due=G.due(g()).length,idx=g().resumeProject;
 const weak=data.skill.filter(q=>q.tries&&q.hits<q.tries).sort((a,b)=>a.value-b.value)[0];
 return `<div class="lcHero"><div><small>今天 · 目标 ${g().goal} 分钟</small><h3>${min(today.sec)}　<span>${today.k}/${today.a} 次通过</span></h3><progress max="${g().goal*60}" value="${Math.min(today.sec,g().goal*60)}"></progress></div>
 <div>${button('review',due?'复习 '+due+' 节课 →':'查看今日任务 →')} ${button('run:course:'+(id+1),'继续第 '+(id+1)+' 课')}</div></div>
 <div class="lcStats">${[['累计到访',visits+' 天'],['活跃时长',min(data.sec)],['实验及课后',done+' / '+course.length],['课后掌握',questions+' / '+course.length*4],['变式掌握',data.passes+' / '+course.length*4],['实搭通过',H.counts('build')+' / '+course.length]].map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>
 <div class="lcColumns"><div class="lcBox"><div class="lcRow"><h3>基础训练表现</h3><button data-lab="path" data-course="${id+1}">首答、薄弱点与能力图</button></div>${radar(data.skill)}
 <p class="lcFine">${weak?'建议先补「'+weak.name+'」。':'— 表示还没练习。'} 自评和重试也计入，圆心表示暂无通过记录。</p></div>
 <div class="lcBox" id="lcCal">${calendar()}</div></div>
 <div class="lcBox"><div class="lcRow"><h3>阶段成绩</h3>${button('exam','进入考试 →')}</div>${trends()}</div>
 <div class="lcBox"><div class="lcRow"><h3>课程记录 · ${mine.length} 课</h3>${mine.length>5?button('archive',archive?'只看最近':'展开全部'):''}</div>${mine.slice(0,archive?mine.length:5).map(courseStatus).join('')}
 ${idx?button('project:'+idx,'继续项目 · '+esc(P.list[idx-1].name)):''}</div>
 <div class="lcBox"><h3>管理我的记录</h3>
 <p>每天的学习时间按当前页面前台活动估算，停止操作 2 分钟后暂停。旧版的通过结果仍保留，升级前的日期和时长无法追溯。</p>
 <p>记录只保存在此浏览器的本地存储区。无痕窗口、换浏览器、移动文件或清理网站数据后，可能读不到原记录。请单独备份 JSON。</p>
 <div class="lcBar">${button('report','导出学习报告 TXT','primary')}${button('csv','导出课程明细 CSV')}${button('backup','备份或恢复记录')}</div></div>`;
}
function recommended(){
 const weak=G.stats(g()).skill.map((q,j)=>({...q,j})).filter(q=>q.tries&&q.hits<q.tries).sort((a,b)=>a.value-b.value)[0];
 if(!weak)return null;
 const k=weak.j*2;
 const r=Object.values(g().lessons).filter(r=>r.stats[k]>r.stats[k+1]).sort((a,b)=>a.stats[k+1]/a.stats[k]-b.stats[k+1]/b.stats[k])[0];
 if(!r)return null;
 return {n:r.n,reason:'薄弱环节 · '+weak.name,cmd:['run:guess:','drill:','run:build:','run:design:','field:','run:fault:'][weak.j]+r.n};
}
function planner(){
 const weak=recommended(),due=G.due(g()),next=course.findIndex((_,i)=>!complete(i));
 const todo=[...(due.length?[{n:due[0].n,reason:'先复习 · '+due[0].due,cmd:'due:'+due[0].n}]:[]),...(weak?[weak]:[]),
 {n:next<0?id+1:next+1,reason:next<0?'温故知新':'下一节未通过的课',cmd:'run:course:'+(next<0?id+1:next+1)},
 {n:id+1,reason:'本课独立训练',cmd:'drill:'+(id+1)}];
 const dueKeys=new Set(due.map(r=>r.n)),orig=new Set([...wrongQuestions().map(x=>x.i+1),...H.guesses().map(x=>+x[0])]);
 const future=Object.values(g().lessons).filter(r=>r.due&&!dueKeys.has(r.n)).sort((a,b)=>a.due.localeCompare(b.due));
 const row=r=>`<div class="lcListRow"><div><b>${lessonName(r.n)}</b><p>${r.due}　${r.miss|r.examMiss?'有未纠正的变式或考试题':'已通过 '+r.revision+' 组变式'}</p></div>${button('due:'+r.n,dueKeys.has(r.n)?'开始复习':'提前练习')}</div>`;
 return `<div class="lcRow"><h3>今日任务</h3><label>每天目标 <select id="lcGoal">${[...new Set([5,10,15,20,30,45,60,90,120,g().goal])].sort((a,b)=>a-b).map(k=>`<option ${g().goal===k?'selected':''} value="${k}">${k} 分钟</option>`).join('')}</select></label></div>
 <div class="lcTasks">${todo.slice(0,3).map(t=>button(t.cmd,'<small>'+t.reason+'</small><b>'+lessonName(t.n)+' →</b>')).join('')}</div>
 <div class="lcBox"><h3>现在复习 · ${due.length} 课</h3>
 <p class="lcFine">第一次答题后次日复习，答错会提前到今天。变式整组通过后，按 1、3、7、14、30、60 天安排复习。提前多练不会跳过下次复习。</p>
 ${due.length?due.map(row).join(''):'<p>今天没有到期的课程。</p>'}</div>
 <div class="lcBox"><div class="lcRow"><h3>从原题出发再练一组</h3>${button('wrong','打开错题本')}</div>
 <p>${orig.size?'变式训练会保留原错题。回到原题答对后，才从原错题本移除。':'暂时没有原课或实搭错题。'}</p>
 <div class="lcBar">${[...orig].map(j=>button('fresh:'+j,lessonName(j))).join('')}</div></div>
 <div class="lcBox"><h3>接下来复习 · ${future.length} 课</h3>${future.length?future.map(row).join(''):'<p>作答后会在这里排期。</p>'}</div>`;
}

function exam(){
 return `<div class="lcRow"><h3>每 12 课一场 · 每场 24 题</h3>${button('dashboard','查看成绩曲线')}</div>
 <p class="lcFine">每课抽一题计算和一题工程判断，重新排序。答对 20 题通过，可反复换卷。交卷前不显示解析，离开页面会保留答卷。计时从开卷起算，包含离开时间，不限时。</p>
 <div class="lcTiles">${range(Math.floor(course.length/12)).map(i=>{
  const e=g().exams[i+1],h=e?.history||[],p=e?.paper,passed=h.some(e=>e[1]>=20);
  return `<article class="lcBox"><small>阶段 ${pad(i+1)}　/　第 ${i*12+1}–${i*12+12} 课${passed?'　✓ 已通过':''}</small><h3>${stages[i]}</h3>
  <p>${h.length?'已交 '+h.length+' 次 · 最佳 '+Math.max(...h.map(x=>x[1]))+'/24':'还未交卷'}</p>
  <div class="lcBar">${p&&!p.end?button('paper:'+(i+1),'继续作答 '+p.a.filter(v=>v!=='').length+'/24','primary'):button('examStart:'+(i+1),p?'换卷再考':'开始考试','primary')}${p?.end?button('paper:'+(i+1),'回看试卷'):''}</div></article>`;
 }).join('')}</div>`;
}
function examClock(){
 const p=g().exams[stage]?.paper;
 return p?min(Math.max(0,Math.floor(((p.end||Date.now())-p.start)/1000))):'';
}
setInterval(()=>{if(modal.open&&page==='paper'&&$('lcClock'))$('lcClock').textContent=examClock()},1000);
function paper(){
 const e=g().exams[stage],p=e.paper,qs=G.paper(stage,p.seed),j=p.index,q=qs[j],graded=!!p.end;
 const answered=p.a.filter(x=>x.trim()).length,hits=qs.filter((x,i)=>D.grade(x,p.a[i])).length;
 const fail=qs.map((x,k)=>D.grade(x,p.a[k])?-1:k).filter(i=>i>=0);
 return `<div class="lcRow"><div><h3>阶段 ${stage}　${stages[stage-1]}</h3>
 <small>用时 <span id="lcClock">${examClock()}</span>　<span id="lcCount">${answered}</span> / 24 已作答</small></div>${button('exam','所有阶段')}</div>
 ${graded?`<div class="lcFeedback ${hits>=20?'ok':'retry'}"><b>${hits>=20?'已通过':'需继续练习'} · 答对 ${hits} / 24　${pct(hits,24)}</b><p>${fail.length?'点橙色题号回顾解析，未通过题目已进入错题本。':'整卷全对。'}</p></div>`:''}
 <div class="lcIndex">${qs.map((item,k)=>button('ei:'+k,k+1,(graded?(D.grade(item,p.a[k])?'ok':'retry'):p.a[k].trim()?'chosen':''),'aria-label="第 '+(k+1)+' 题" aria-pressed="'+(k===j)+'"')).join('')}</div>
 ${q.caseText?'<div class="lcCase">'+esc(q.caseText)+'</div>':''}
 <form id="lcPaper"><h3>${j+1}.　${esc(q.ask)}</h3>
 ${inputField(q,p.a[j],graded)}<div id="lcErr" role="alert"></div>
 ${graded?feedback(q,p.a[j])+'<div class="lcBar">'+button('card:'+q.n,lessonName(q.n))+button('examRev:'+j,'换题巩固 →')+'</div>':''}
 <div class="lcBar">${j?button('ei:'+(j-1),'← 上题'):''}${j<23?button('ei:'+(j+1),'下一题 →','primary'):''}
 ${graded?(fail.length?button('ei:'+(fail.find(x=>x>j)??fail[0]),'下一道错题'):button('exam','返回考试列表')):button('preGrade','检查并交卷',j===23?'primary':'')}</div></form>
 ${examConfirm?`<div class="lcFeedback" id="lcConfirm"><b>${24-answered?'还有 '+(24-answered)+' 道未答，空题按错误计。':'已填写全部题目。'}交卷后锁定本次作答。</b>
 <div class="lcBar">${button('finish','确认交卷','primary')}${button('ei:'+(p.a.findIndex(a=>!a.trim())<0?j:p.a.findIndex(a=>!a.trim())),'继续检查')}</div></div>`:''}`;
}
function examIssue(all=false){
 const p=g().exams[stage].paper;
 if(p.end)return false;
 const issue=p.a.findIndex((v,i)=>(all||i===p.index)&&v.trim()&&!Number.isFinite(D.number(v)));
 if(issue<0)return false;
 if(issue!==p.index){p.index=issue;draw()}
 $('lcErr').textContent='第 '+(issue+1)+' 题的数值格式无效，可修改或留空。';return true;
}
function projects(){
 return `<div class="lcRow"><h3>把单课知识用到整块板上</h3><button data-lab="project" data-course="${n}">5 个整板仿真项目</button>${g().resumeProject?button('project:'+g().resumeProject,'继续上次项目','primary'):''}</div>
 <p class="lcFine">先调系统参数，再分别搭建、设计、排查三个关联电路。系统预算与单课电路分别验收，最后写下你的评审结论。</p>
 <div class="lcTiles">${P.list.map(x=>{
   const check=x.jobs.filter(([num,k])=>rec(num)[k]).length,st=g().projects[x.id];
   return `<article class="lcBox"><small>项目 ${pad(x.id)}　/　${st?.finished?'✓ 已完成':'电路 '+check+'/3'}</small><h3>${esc(x.name)}</h3>
   <p>${esc(x.chain.join(' → '))}</p><div class="lcBar">${button('project:'+x.id,st?'继续项目 →':'开始项目 →')}</div></article>`;
 }).join('')}</div>`;
}
function projectStatus(){
 const x=P.list[project-1],s=g().projects[project]??={a:[],checked:0,memo:'',finished:''};
 const {v,rows,ok}=P.marks(project,s),ready=ok&&x.jobs.every(([num,k])=>rec(num)[k])&&s.memo.trim().length>=10;
 return {x,s,rows,v,ok,ready};
}
function projectPanel(){
 const {x,s,rows,v,ok,ready}=projectStatus();
 return `<div class="lcRow"><h3>项目 ${pad(project)}　${esc(x.name)}</h3>${button('projects','全部项目')}</div>
 <div class="lcChain">${x.chain.map((c,i)=>`<div><small>${pad(i+1)}</small><b>${esc(c)}</b></div>`).join('')}</div>
 <p>${esc(x.brief)}</p>
 <div class="lcBox"><h3>01　核算整机指标</h3>
 <div class="lcFields">${x.parts.map(([label,unit,a],k)=>`<label>${esc(label)}<select data-pfield="${k}">${a.map((z,i)=>`<option value="${i}" ${z===v[k]?'selected':''}>${z} ${esc(unit)}</option>`).join('')}</select></label>`).join('')}</div>
 <div id="pResults">${projectRows(rows,ok)}</div><p class="lcFine">${esc(x.why)}</p></div>
 <div class="lcBox"><h3>02　验证三个关联电路</h3><p class="lcFine">各子电路用对应课堂工况。通过记录可复用，返回课程后从「学习记录」或工程训练区继续项目。</p>
 ${x.jobs.map(([num,k,why])=>`<div class="lcListRow"><div><b>${rec(num)[k]?'✓ ':''}${lessonName(num)}</b><p>${esc(why)}</p></div>${button('job:'+num+':'+k,jobNames[k]+' ↗',rec(num)[k]?'ok':'')}</div>`).join('')}</div>
 <div class="lcBox"><h3>03　完成设计评审</h3><p>${esc(x.review)}</p>
 <textarea aria-label="设计评审" id="projectMemo" maxlength="6000" placeholder="写下关键参数、读数与复测思路，至少 10 个字。自动保存。">${esc(s.memo)}</textarea>
 <small>评审文字由你自查。系统核对四项指标、三个电路的历史通过记录和评审填写情况。</small>
 <div class="lcBar">${button('projectFinish','验收项目','primary')}${button('projectReport','导出项目报告')}</div>
 <p id="pMessage" role="status">${s.finished?'曾于 '+s.finished+' 通过验收。':ready?'已具备验收条件。':''}</p></div>`;
}
function projectRows(rows,ok){
 return `<div class="lcRow"><b>${rows.filter(r=>r.ok).length} / ${rows.length} 项达标</b><small>点指标看推导</small></div>${rows.map(r=>`<details class="lcMeter ${r.ok?'ok':'retry'}"><summary>${esc(r.label)}　<b>${D.fmt(r.value,5)} ${esc(r.unit)}　${r.ok?'✓':r.value>r.hi?'偏高':'偏低'}</b>
 <small>要求 ${r.lo} ～ ${r.hi} ${esc(r.unit)}</small></summary><p>${esc(r.tip)}</p></details>`).join('')}`;
}
function projectReport(){
 const {x,s,rows,v,ok,ready}=projectStatus();
 const out=['PulseLab / '+x.name,G.key(),x.brief,x.chain.join(' → '),'',...x.parts.map(([label,u],i)=>label+'　'+v[i]+' '+u),'',
 ...rows.map(r=>(r.ok?'通过':'待改')+'　'+r.label+'　'+D.fmt(r.value)+' '+r.unit+'　目标 '+r.lo+' ～ '+r.hi+' '+r.unit),x.why,'',
 ...x.jobs.map(([num,k,why])=>(rec(num)[k]?'✓':'○')+' 第 '+num+' 课 '+jobNames[k]+'　'+why),
 '',x.review,s.memo||'尚未填写评审',ready?'当前已满足验收条件':'尚有项目条件未满足',s.finished?'上次验收通过于 '+s.finished:'尚未验收'];
 downloadText('\uFEFF'+out.join('\n'),'PulseLab-项目'+pad(project)+'-'+G.key()+'.txt');
}

function report(csv=false){
 const data=G.stats(g()),out=[['课序','课程名称','实验通过','课后掌握题数','变式掌握题数','预测','实搭','设计','排错','活跃秒数','最近学习日','下次复习','变式通过组数','未纠正变式与考试题数','笔记字数','实搭尝试','设计尝试','故障复测尝试']];
 for(let j=1;j<=course.length;j++){
   const r=g().lessons[j],x=rec(j);
   out.push([j,nameOf(j),states[j-1]?.done?'是':'否',answeredCount(j-1),G.count(r?.done),...[0,2,3,5].map(k=>flags(j)[k]?'通过':'待练'),r?.sec||0,r?.last||'',r?.due||'',r?.revision||0,G.count((r?.miss||0)|(r?.examMiss||0)),states[j-1]?.note?.length||0,x.buildTries||0,x.designTries||0,x.faultTries||0]);
 }
 if(csv){
   const quote=v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replaceAll('"','""')+'"';
   downloadText('\uFEFF'+out.map(row=>row.map(quote).join(',')).join('\r\n'),'PulseLab-课程明细-'+G.key()+'.csv');return;
 }
 const lines=['PulseLab　个人学习报告　'+G.key(),'累计到访 '+Object.keys(g().days).length+' 天，活跃 '+min(data.sec)+'，累计判定 '+data.a+' 次，通过 '+data.k+' 次。',
 '讲解与课后全部通过 '+course.filter((_,i)=>complete(i)).length+' / '+course.length+' 课，变式掌握 '+data.passes+' / '+course.length*4+' 题。',
 '实搭 '+H.counts('build')+'，设计 '+H.counts('design')+'，排错 '+H.counts('fault')+'。','',
 '基础训练表现 · 含重试和自评',...data.skill.map(q=>q.name+'　'+q.hits+' / '+q.tries+'　'+pct(q.hits,q.tries)),'',
 '到期复习',...G.due(g()).map(r=>r.due+'　'+r.n+' '+nameOf(r.n)),'','考试记录',
 ...history().map(x=>x.date+'　阶段 '+x.id+'　'+x.hit+'/24　'+min(x.sec)),'','项目验收',
 ...P.list.map(q=>q.name+'　'+(g().projects[q.id]?.finished||'尚未验收')),'','活跃记录',
 ...Object.keys(g().days).sort().map(k=>{const d=g().days[k];return k+'　'+min(d.sec)+'　通过 '+d.k+'/'+d.a+' 次　课号 '+d.ids.join('、')}),
 '','逐课进度',...out.map(r=>r.join('\t')),'','计时从启用本版起累计。此报告用于阅读，换设备请导出完整备份 JSON。'];
 downloadText('\uFEFF'+lines.join('\r\n'),'PulseLab-学习报告-'+G.key()+'.txt');
}
function draw(reset=false){
 const current=tabOf[page]||page;
 $('learnTitle').textContent=tabs[current];
 $('learnTag').textContent=(['card','drill'].includes(page)?'第 '+n+' 课 · '+nameOf(n):'PulseLab　/　个人学习中心');
 $('learnNav').innerHTML=Object.entries(tabs).map(([k,t])=>button(k,t,'','aria-pressed="'+(current===k)+'"')).join('');
 const render={dashboard,card,drill,review:planner,exam,paper,projects,project:projectPanel};
 const top=body.scrollTop;
 body.innerHTML=render[page]?render[page]():LabClinic.render(page,{g:g(),esc,button,lessonName});
 body.scrollTop=reset?0:top;notice();
}
function fresh(num,index=0){
 const d=g().lessons[num]?.drill;
 if(d&&!d.credited&&d.a.some(a=>a!=='')&&!confirm('本课还有未完成的变式作答。换一组数据会清空本组输入，累计成绩和错题保留。要继续吗？'))return;
 openPage('drill',num,{fresh:true,index});
}
function action(e){
 const target=e.target.closest('button[data-lc]');if(!target||target.disabled)return;
 const [cmd,x,y]=target.dataset.lc.split(':'),j=Number(x),r=g().lessons[n],d=r?.drill;
 if(cmd!=='rollNow'&&cmd!=='reroll')pendingSeed=0;
 if(cmd==='run')return run(x,Number(y));
 if(cmd==='job'){g().resumeProject=project;save();return run(y,j)}
 if(cmd==='backup'){close();$('backupBtn').click();return}
 if(cmd==='wrong'){close();$('wrong').click();return}
 if(cmd==='report'||cmd==='csv')return report(cmd==='csv');
 if(cmd==='projectReport')return projectReport();
 if(cmd==='archive'){archive=!archive;draw();return}
 if(cmd==='date'||cmd==='month'||cmd==='today'){
   if(cmd==='date')cal=x;
   else if(cmd==='today')cal=G.key();
   else{const t=new Date(cal.slice(0,7)+'-01T12:00:00');t.setMonth(t.getMonth()+j);cal=G.key(t)}
   $('lcCal').innerHTML=calendar();return;
 }
 if(cmd==='field')return openPage('drill',j,{index:3});
 if(cmd==='fresh')return fresh(j);
 if(cmd==='due')return openPage('drill',j,{due:true});
 if(cmd==='di'){d.index=j;save();return draw(true)}
 if(cmd==='retry'){d.checked&=~(1<<d.index);d.a[d.index]='';save();return draw()}
 if(cmd==='reroll'||cmd==='rollNow'){
   if(cmd==='reroll'&&!d.credited&&d.a.some(Boolean)){
      pendingSeed=G.roll();draw();body.querySelector('.lcCase:last-of-type')?.scrollIntoView({block:'nearest'});return;
   }
   G.newSet(r,pendingSeed||G.roll());pendingSeed=0;save();return draw(true);
 }
 if(cmd==='cancelRoll')return draw();
 if(cmd==='examStart'){G.start(g(),j);save();return openPage('paper',j)}
 if(cmd==='ei'){
   if(examIssue())return;
   g().exams[stage].paper.index=j;examConfirm=false;save();draw(true);return;
 }
 if(cmd==='preGrade'){
   if(examIssue(true))return;
   examConfirm=true;draw();$('lcConfirm').scrollIntoView({block:'nearest'});return;
 }
 if(cmd==='finish'){
   if(!examConfirm||examIssue(true))return;
   G.finish(g(),stage);examConfirm=false;save();H.updateReview();sync();draw(true);return;
 }
 if(cmd==='examRev'){
   const q=G.paper(stage,g().exams[stage].paper.seed)[j];return fresh(q.n,q.j);
 }
 if(cmd==='projectFinish'){
   const {x,s,ready,ok}=projectStatus();
   if(ready){s.finished=G.key();save();sync()}
   $('pMessage').textContent=ready?'✓ 验收通过，结果已写入学习报告。':!ok?'先调整整机指标，使四项全部达标。':!x.jobs.every(([num,k])=>rec(num)[k])?'还需要通过上方的三个关联电路。':'再写下至少 10 个字的评审结论。';return;
 }
 if(cmd==='sheet'||cmd==='layout'||cmd==='library'){LabClinic.open(cmd,j);return openPage(cmd)}
 if(cmd.startsWith('cl'))return LabClinic.apply(cmd,j,{g:g(),record,save,draw});
 if(cmd in tabs||cmd in tabOf)openPage(cmd,j);
}
modal.addEventListener('click',action);$('mission').addEventListener('click',action);
body.addEventListener('submit',e=>{
 e.preventDefault();
 if(page==='drill')grade();
 else if(page==='paper'&&!examIssue()){
   const p=g().exams[stage].paper;
   if(!p.end){p.index=Math.min(p.index+1,23);save();draw(true)}
 }
});
body.addEventListener('input',e=>{
 const t=e.target;if(t.id==='clValue'){LabClinic.typeValue(g(),t.value);save();return}if(t.id==='projectMemo'){projectStatus().s.memo=t.value;save();return}
 if(t.name!=='lcAnswer')return;
 if(page==='drill'){
   const d=g().lessons[n].drill;
   if(!(d.checked&(1<<d.index)))d.a[d.index]=t.value;
 }else if(page==='paper'){
   const p=g().exams[stage].paper;if(p.end)return;
   p.a[p.index]=t.value;
   body.querySelectorAll('.lcIndex button')[p.index].classList.toggle('chosen',!!t.value.trim());
   $('lcCount').textContent=p.a.filter(x=>x.trim()).length;
   if(examConfirm){examConfirm=false;$('lcConfirm')?.remove()}
 }
 if($('lcErr'))$('lcErr').textContent='';save();
});
body.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='lcGoal'){g().goal=+t.value;save()}
 if(t.dataset.pfield!==undefined){
   const s=projectStatus().s;s.a[+t.dataset.pfield]=t.value;
   const {rows,ok}=projectStatus();$('pResults').innerHTML=projectRows(rows,ok);
   $('pMessage').textContent='参数已更新，可重新验收。';save();
 }
});
window.Learning={context:()=>n,open:openPage,sync,record,visit,missed,review,total:()=>G.stats(g()).passes,tick,report};
visit();H.updateReview();
})();
