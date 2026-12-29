/* A single view of the original records and the new first-attempt evidence. */
(()=>{
'use strict';
const X=PulsePlus,{H,P,G,g,board,title,btn,html,e,msg,$,save,draw,select,assist}=X;
const R=LabRoute,C=LabConcepts,D=LabDrills;
const pages=[['day','今日建议'],['weak','薄弱点与复习'],['map','120 课能力图']];
const modes=['入门讲解','工程挑战','独立练习'];
const note=['先看过程和提示，再带着问题测量。','先给需求和指标，优先做设计、排错和审查。','收起答题提示，优先用陌生电路和新数据自测。'];
const fmt=(a,b)=>b?Math.round(100*a/b)+'%':'—';
const score=(a,b)=>fmt(a,b)+'　'+a+'/'+b;
const label=n=>'第 '+n+' 课 · '+C.info(n).focus;
const where=(n,page)=>'to:path:'+n+':'+page;
const lead=(s,caption,cls='')=>btn(s,caption+' →',cls);
let o;
function enter(n,params){
 if(params?.resume&&o?.n===n)return;
 const raw=params?.[0]||'day';
 const page=['test','pair',...pages.map(([k])=>k)].includes(raw)||n===1&&raw==='start'?raw:'day';
 o={n,page,group:Math.floor((n-1)/12),view:'open',limit:6,j:params?.[1]!==undefined?+params[1]:undefined,loaded:true,requested:''};
 if(page==='start'){
    const a=R.start(g());
    o.step=a.findIndex(t=>!t.ok);if(o.step===-1)o.step=5;
    save();
 }
 if(page==='test'){R.open(g(),n,o.j);save()}
}
const stage=(txt,n)=>'<span class="prIndex">'+n+'</span>'+txt;
function terms(s){
 return [
   ['首次正确率',fmt(s.correct,s.first),s.correct+' / '+s.first+' 道'],
   ['独立完成率',fmt(s.independent,s.first),'首答无辅助答对 '+s.independent+' 道'],
   ['提示使用',s.hints+' 次','答前有辅助 '+s.assisted+' 道'],
   ['隔日复习正确率',fmt(s.recall,s.delayed),s.recall+' / '+s.delayed+' 道']
 ];
}
function overview(s){
 return `<div class="prMetrics">${terms(s).map(([t,v,b])=>`<div><small>${e(t)}</small><b>${e(v)}</b><small>${e(b)}</small></div>`).join('')}</div>`;
}
function scoring(s){
 return `<details class="prExplain"><summary>怎样计算？旧记录如何处理？</summary>
 <p>旧版已通过的题、仿真和设计继续显示。四项统计从新记录开始，只取可客观判定的题或验收项，不推测旧题用过哪些提示。空白表示暂无样本。</p>
 <p>同一题同一组数据只取第一次评判，订正增加通过记录，不改第一次成绩。独立完成指首次就通过，且答前未使用所记录的提示、答案或辅助仿真。主动展开同一层提示只计一次，自动指出接线点也记为有辅助。</p>
 <p>同类题分日再做新数据时，每日首份计入复习。隔日无辅助答对 ${s.retained} / ${s.delayed} 道，换算 ${fmt(s.retained,s.delayed)}。深绿代表本版有独立通过证据且这一项无待订正问题。计算项需整组无辅助通过，单题正确仍保留在首答统计里。</p>
 <p>自动判定点共 ${s.first} 项，含订正已通过 ${s.solved} 项。多步骤任务会分项记录。原有学习记录的雷达图仍按判定次数累计，包含重试和自评。</p>
 </details>`;
}
function pre(n){
 const a=C.info(n).pre;
 return a.length?`<div class="ppStack"><h4>前置知识</h4><div class="ppRow">${a.map(j=>btn(where(j,'day'),label(j))).join('')}</div></div>`:
   msg('第一步从两端电压和表笔位置开始。')+btn('pathStart:1','带载分压 · 六步推导','subtle');
}
function levels(d){
 return `<div class="ppCard ppStack">
   <div class="ppSplit"><h3>本课能力</h3><span class="ppPill">${d.pick.count} / 6 项有通过记录</span></div>
   <p class="ppFine">${d.pick.depth?'对应练习有通过记录至 L'+d.pick.depth+' · '+R.levels[d.pick.depth-1][0]+'。':'还没有连续通过的起点。'}每项都能直接练，已通过的高阶项目独立保留。</p>
   <div class="prLevels">${d.pick.steps.map(a=>`<div class="prSkill ${a.gap.length?'mdBlocked':a.done?'won':''}">
     <span class="prLevel">L${a.j}</span><div><b>${a.label}　${a.gap.length?'<em>待巩固</em>':a.done?'<em>'+(a.independent?'✓ 独立':'有通过记录')+'</em>':''}</b><p>${e(a.detail)}</p>
     ${a.done?'<small>依据　'+e(a.why)+'</small>':''}</div>${a.gap.length?btn(R.operation(d.n,a.gap[0]),'去订正'):a.j===3?btn('to:cert:'+d.n,'整组测验'):btn(a.cmd,a.text)}
   </div>`).join('')}</div>
   <details><summary>本课首答与复习记录</summary>${overview(d.here)}</details>
  </div>`;
}
function day(d){
 const {n,pick,queue:q,mode:m,available,stats:s}=d,z=q[0];
 const complete=g().days[d.day]?.sec||0,goal=g().goal||20;
 return `<div class="ppCols">
  <div class="ppStack">
   <div class="prHero ppStack">
    <small>${available?'建议先做':'今日时长已达标 · 选做'}　/　第 ${z.n} 课　·　约 ${z.min} 分钟</small>
    <h3>${e(z.label)}</h3><p>${e(z.why)}</p>
    <div class="ppRow">${lead(z.cmd,'现在开始','primary')}${btn('course:'+z.n,'回到讲解')}</div>
   </div>
   ${q.length>1?`<div class="ppCard ppStack"><div class="ppSplit"><h4>接下来可以练</h4><small>按学习模式和剩余时间安排</small></div>
    ${q.slice(1).map((v,i)=>`<div class="prTask"><span>0${i+2}</span><div><b>${e(v.label)}</b><small>第 ${v.n} 课 · 约 ${v.min} 分钟　${e(v.why)}</small></div>${btn(v.cmd,'去练习')}</div>`).join('')}
    </div>`:''}
   ${MasterView.ribbon(pick)}${levels(d)}
  </div>
  <div class="ppStack">
   <div class="ppCard ppStack">
    <div class="ppSplit"><h4>今日目标</h4>${select('prGoal','学习时长',[...new Set([5,10,15,20,30,45,60,90,120,goal])].sort((a,b)=>a-b).map(v=>[v,v+' 分钟']),goal)}</div>
    <div class="ppSplit"><b class="ppMetric">${Math.floor(complete/60)} / ${goal} 分</b><small>${d.day}</small></div>
    <progress aria-label="今日学习分钟" max="${goal*60}" value="${Math.min(goal*60,complete)}"></progress>
    <div class="ppRow">${btn('prPage:weak','待补 '+d.weak.length+' 项 · 到期小测 '+d.now.length,'subtle')+btn('lc:review','原复习计划 '+d.due.length)}</div>
   </div>
   <div class="ppCard ppStack"><div class="ppSplit"><h4>全部课程表现</h4>${btn('prReport','导出报告','plain')}</div>
    ${overview(s)}${scoring(s)}
   </div>
   <div class="ppCard ppStack">
    <h4>${e(C.info(n).focus)}</h4>
    ${m===2?'<small>可先独立尝试，再补前置知识。</small>':'<p>'+e(C.info(n).guide)+'</p>'}
    ${pre(n)}
    <div class="ppRow">${btn('lc:dashboard','学习记录')+btn('backup','备份进度')+btn('to:project','整板项目')}</div>
   </div>
  </div>
 </div>`;
}
function weak(d){
 const items=d.list.filter(a=>o.view==='fixed'?a.fixed:!a.fixed);
 const group=new Map();
 for(const w of d.weak){
   const unit=C.info(w.n).unit;
   group.set(unit,(group.get(unit)||0)+1);
 }
 const order=[...group.entries()].sort((a,b)=>b[1]-a[1]);
 const rows=(items,action)=>items.map(x=>`<div class="prRow">
    <div><b>${e(label(x.n))}</b><small>${x.due} ${x.due<=d.day?'· 已到期':''}</small></div>${btn(action+':'+x.n,'去复习')}
   </div>`).join('');
 return `<div class="ppCols">
  <div class="ppStack">
   <div class="ppSplit"><h3>按知识点补习</h3><div class="ppRow">${[['open','待补习 '+d.weak.length],['fixed','已订正 '+(d.list.length-d.weak.length)]].map(([k,t])=>btn('prView:'+k,t,'','aria-pressed="'+(o.view===k)+'"')).join('')}</div></div>
   ${items.length?'':msg(o.view==='fixed'?'还没有订正记录。':'目前没有待补项。做一次换数小测，检验能否独立复现。','ok')+btn('pathTest:'+d.n,'来一道新题')}
   ${items.slice(0,o.limit).map(x=>{
      const t=C.info(x.n);
      return `<div class="ppCard ppStack">
        <div class="ppSplit"><span class="ppOver">${e(label(x.n))}</span><small>${e(x.fixed?'订正于 '+x.fixed:x.day||'历史记录')}</small></div>
        <div class="ppSplit"><h4>${e(x.label)}</h4><small>${x.type==='prior'?'原有待练项':x.count+' 次首答未过'}</small></div>
        <p>${e(t.guide)}</p>
        <div class="ppRow">${btn(x.cmd,x.fixed?'回到练习':'去订正','primary')}
         ${x.num?btn('prPair:'+(x.task==='basics5'?'2:0':x.n+':'+x.j),'针对这一项练两道','subtle'):btn('to:motion:'+x.n,'观察工作过程')}
         ${x.n===1?btn('pathStart:1','分压六步'):''}
        </div>
        ${t.pre.length?'<details><summary>先看相关的基础课</summary>'+pre(x.n)+'</details>':''}
      </div>`;
   }).join('')}
   ${items.length>o.limit?btn('prMore','再显示 6 项'):''}
  </div>
  <div class="ppStack">
   <div class="ppCard ppStack">
    <h4>待复测题组 · ${d.pending.length}</h4>
    ${d.pending.slice(0,6).map(q=>'<div class="ppSplit"><span>'+e(label(q.n))+'</span>'+btn('to:cert:'+q.n,q.due+' 复测')+'</div>').join('')||'<small>暂无到期整组。可从本课掌握度开始测验。</small>'}
    ${d.pending.length>6?'<details><summary>余下 '+(d.pending.length-6)+' 组</summary><div class="ppRow">'+d.pending.slice(6).map(q=>btn('to:cert:'+q.n,label(q.n))).join('')+'</div></details>':''}
    <h4>需要复习的方向</h4>
    ${order.length?order.map(([k,v])=>`<div class="prBar"><b>${e(k)}</b><progress aria-label="${e(k)}" value="${v}" max="${order[0][1]}"></progress><span>${v} 项</span></div>`).join(''):'<small>出现错题后按课程方向归类。</small>'}
    <small>根据首答、题型和输入值推测原因，可回到原题验证。相同入口的记录合并显示，反复提交不会重复增加首答次数。</small>
   </div>
   <div class="ppCard ppStack">
    <div class="ppSplit"><h4>隔日换数小测</h4><span class="ppPill">${d.now.length} 到期</span></div>
    <p class="ppFine">完成定量练习后，按 1、3、7、14、30、60 天逐步拉开间隔。答错或用过提示，订正后次日再练。小测与原有四题训练分开保存。</p>
    ${d.review.length?rows(d.review.slice(0,6),'pathTest'):'<small>还没有小测安排。</small>'}
    ${d.review.length>6?'<details><summary>全部 '+d.review.length+' 条计划</summary>'+rows(d.review.slice(6),'pathTest')+'</details>':''}
    <div class="ppRow">${btn('pathTest:'+d.n,'本课小测')+btn('lc:review','原复习计划 · '+d.due.length)}</div>
   </div>
  </div>
 </div>`;
}
function map(d){
 const idx=o.group,sections=C.units,cut=d.all.slice(idx*12,idx*12+12);
 return `<div class="ppStack">
  <div class="prTotals">${d.totals.map((v,j)=>`<div class="ppCard">
    <h4>L${j+1} · ${R.levels[j][0]}</h4><b class="ppMetric">${v}</b><small> / 120 课</small>
    <progress aria-label="${R.levels[j][0]}" max="120" value="${v}"></progress>
  </div>`).join('')}</div>
  <div class="ppCard ppStack">
   <div class="ppSplit">
    ${select('prStage','选择学习单元',sections.map((v,i)=>[i,'单元 '+(i+1)+' · '+v+'　'+(12*i+1)+'～'+(12*i+12)]),idx)}
    <div class="ppRow">${btn('prStage:-1','前一单元','',idx?'':'disabled')+btn('prStage:1','后一单元','',idx<9?'':'disabled')+btn('prReport','导出全部报告')}</div>
   </div>
   <p class="ppFine">点课名查看本课路线，点等级直接练习。深绿表示此版有独立通过证据，计算需整组通过。浅绿表示曾经通过，橙色表示待巩固，空白表示尚未验证。各项可以跳着学。</p>
   <div class="prGrid">
    <div class="prLine prLegend"><b>课序 / 知识点</b>${R.levels.map(([s])=>'<b>'+s+'</b>').join('')}</div>
    ${cut.map(q=>`<div class="prLine ${q.n===d.n?'selected':''}">
      ${html(where(q.n,'day'),'<b>'+q.n+'</b>　'+e(C.info(q.n).focus)+'<small>'+q.title+(q.late?' · 到期':'')+'</small>','prLesson')}
      ${q.steps.map(a=>html(a.gap.length?R.operation(q.n,a.gap[0]):a.j===3?'to:cert:'+q.n:a.cmd,'L'+a.j+(a.gap.length?' ↻':a.done?' ✓':''),a.gap.length?'mdBlocked':a.independent?'solo':a.done?'passed':'','title="'+e(label(q.n)+' · '+a.text)+'" aria-label="第'+q.n+'课 '+a.label+' '+(a.gap.length?'待巩固':a.independent?'有独立通过':a.done?'有记录':'待练')+'"')).join('')}
    </div>`).join('')}
   </div>
  </div>
  <div class="ppCard ppStack">${overview(d.stats)+scoring(d.stats)}</div>
 </div>`;
}
function numberInput(k,s,q){
 return `<label class="ppField">你的答案（${e(q.unit)}）<input type="text" autocomplete="off" data-field="${k}" maxlength="38" placeholder="按括号内单位填数值" value="${e(s.a)}" ${s.checked?'disabled':''}></label><div id="prErr" role="alert"></div>`;
}
function formMessage(t){
 $('prErr').innerHTML=msg(t,'bad');
 X.body.querySelector('[data-field=prNum],[data-field=prValue]')?.focus();
}
function testPage(n){
 const s=g().path.recaps[n],set=D.make(n,s.seed),j=s.j,q=set.items[j];
 const dx=s.checked&&!s.pass?C.diagnose(n,j,set,q,s.a):null;
 const first=s.pass&&s.firstDay&&s.firstDay===s.date&&!s.miss;
 return `<div class="ppCols">
  <div class="ppStack ppCard">
   <div class="ppSplit"><h3>换数小测</h3><span class="ppPill">${s.pass?'已通过':s.due&&s.due<=G.key()?'已到复习日':'换数练习'}</span></div>
   ${msg(set.caseText)}
   <h4>${e(q.ask)}</h4>
   ${numberInput('prNum',s,q)}
   ${s.checked?s.pass?msg('✓ '+(first?'首答正确。':'已订正。')+'下次复习 '+s.due+'。','ok'):LabCoach.why(dx):''}
   <div class="ppRow">
     ${s.checked?s.pass?btn('prFresh','换一组数据','subtle')+btn('prPage:day','回到路线','primary'):btn('prRetry','再答一次','primary'):btn('prCheck','提交答案','primary')}
     ${s.pass||s.help===3||(!s.checked&&X.mode()===2)?'':btn('prTip',s.checked?'查看完整计算过程':s.help?'提示 2 · 如何列式':'提示 1 · 思路','plain',!s.checked&&s.help>=2?'disabled':'')}
     ${btn('prRig','用本题数据仿真 ↗')}
   </div>
   ${s.help&&!s.pass?msg(C.info(n).guide):''}
   ${s.help>=2||s.pass?'<div class="coachEq">'+e(C.solution(n,set,j,false))+'</div><p>'+e(q.method)+'</p>':''}
   ${s.help===3||s.pass?'<div class="coachEq numeric">'+e(C.solution(n,set,j))+' ≈ '+e(D.fmt(q.answer,6))+' '+e(q.unit)+'</div>':''}
   ${dx?LabCoach.pair(n,j,s.seed):''}
  </div>
  <div class="ppCard ppStack"><h4>保留原来的练习</h4>
   <p>这道小测单独保存，不会覆盖四题变式和工程草稿。未提交前使用提示或仿真会记录为辅助。</p>
   ${pre(n)}
   <div class="ppRow">${btn('lc:drill:'+n,'原变式训练')+btn('prPage:weak','查看待补项')}</div>
  </div>
 </div>`;
}
function pairPage(n){
 const j=o.j||0,base=g().lessons[n]?.drill?.seed||1;
 return `<div class="ppCols"><div class="ppStack ppCard">
   <h3>同一知识点，换两个条件</h3><p>${e(C.info(n).guide)}</p>
   ${LabCoach.pair(n,j,base).replace('<details ','<details open ')}
   <div class="ppRow">${btn('prPage:weak','回到待补项')+btn('pathTest:'+n+':'+j,'再做小测')}</div>
 </div>
 <div class="ppCard ppStack">${pre(n)}${btn('to:motion:'+n,'回看原理')}</div></div>`;
}
function startPage(){
 const a=R.start(g()),j=o.step,s=a[j],q=R.basics[j],r=LabField.build(1,+o.loaded);
 const prior=a.filter(t=>t.ok).length;
 const hint=s.help||s.checked&&!s.ok;
 const choices=q.choices?q.choices.map((v,i)=>btn('prChoose:'+i,v,'','aria-pressed="'+(s.a===String(i))+'" '+(s.checked?'disabled':''))).join(''):'';
 return `<div class="ppCols">
  <div class="ppStack">
   <div class="ppCard ppStack">
    <div class="ppSplit"><h3>同一个 A 点，两种读法</h3><span class="ppPill">${prior} / 6 通过</span></div>
    <p>P 为 5 V，地为 0 V。三只电阻都是 10 kΩ。先看空载，再并入 R3。上段压降用红笔接 P、黑笔接 A，A 对地用红笔接 A、黑笔接地。</p>
    <div class="ppRow">${[0,1].map(i=>btn('prLoad:'+i,i?'并入 R3':'空载','','aria-pressed="'+(!!i===o.loaded)+'"')).join('')}</div>
    <div class="ppCanvas">${X.divider(r.d)}</div>
    ${a[4].ok?`<div class="ppTwo"><div><small>上段 P − A</small><b class="ppMetric">${r.readings[1].sim.toFixed(3)} V</b></div>
     <div><small>中点 A − 地</small><b class="ppMetric">${r.readings[0].sim.toFixed(3)} V</b></div></div>`:''}
    <div class="ppRow">${btn('prStartDesk','用表笔验证 ↗')+btn('to:project:1:1','做成分压板')}</div>
    <small>题目均以接入 R3 后为准。切换原理图只改变观察对象，答题前打开测量工作台会标记辅助。</small>
   </div>
  </div>
  <div class="ppStack">
   <div class="ppCard ppStack">
    <div class="ppRow prDots">${a.map((t,i)=>btn('prStep:'+i,i+1+(t.ok?' ✓':''),'','aria-pressed="'+(i===j)+'" '+(i&&!a[i-1].ok?'disabled':''))).join('')}</div>
    <small>第 ${j+1} 步 / 6　·　${['识图','求等效','判断上段','换参考端','算中点','算支路'][j]}</small>
    <h3>${e(q.ask)}</h3>
    ${choices?'<div class="ppStack">'+choices+'</div><div id="prErr" role="alert"></div>':numberInput('prValue',s,q)}
    ${s.ok?msg('✓ '+q.why,'ok'):hint?msg((s.checked?'再想一步。':'')+q.hint,s.checked?'bad':''):''}
    <div class="ppRow">${s.ok?(j<5?btn('prStep:'+(j+1),'下一步','primary'):btn('pathTest:1:1','换一组数据独立算','primary')):s.checked?btn('prAgain','再试一次','primary'):btn('prAnswer','检查','primary')+(s.help||X.mode()===2?'':btn('prGuide','给一点提示'))}</div>
    ${j===3&&s.checked&&!s.ok||j>=4&&s.checked?LabCoach.pair(j===5?2:1,j===5?0:1,1):''}
   </div>
   ${j!==0?'<div class="ppCard ppStack"><h4>你已经确认</h4>'+a.slice(0,j).map((v,k)=>v.ok?'<div class="ppFine">✓ '+e(R.basics[k].why)+'</div>':'').join('')+'</div>':''}
  </div>
 </div>`;
}
function reportData(d){
 const rows=['PulseLab · 能力记录　'+d.day,'模式　'+modes[d.mode],'新样本首答正确　'+score(d.stats.correct,d.stats.first),
   '无辅助首答通过　'+score(d.stats.independent,d.stats.first),'主动提示　'+d.stats.hints+' 次','隔日复习正确　'+score(d.stats.recall,d.stats.delayed),
   '四项统计从新版开始。能力通过记录保留旧版证据。','',
   '今日建议',...d.queue.map(q=>label(q.n)+'　'+q.label+'　'+q.why),'','待补知识点',
   ...d.weak.map(q=>label(q.n)+'　'+q.label+'　'+(q.type==='prior'?'旧记录待练':q.count+' 次')+'　'+C.info(q.n).guide),'',
   '小测安排',...d.review.map(q=>q.due+'　'+label(q.n)),'','课程能力',
   ['课序与名称','掌握度','连续整组','整组复测日',...R.levels.map(([k])=>k),'首答','独立','提示次数','隔日复习'].join('\t'),
   ...d.all.map(x=>{
      const v=P.summary(g(),x.n);
      return [X.name(x.n),x.title,x.streak,x.due,...x.steps.map(s=>s.gap.length?'待巩固':s.independent?'独立通过':s.done?'通过':'待练'),score(v.correct,v.first),score(v.independent,v.first),v.hints,score(v.recall,v.delayed)].join('\t');
   }),'','整板验收',...LabSystem.list.map(p=>p.name+'　'+(g().path?.systems?.[p.id]?.signed?.day||'待验收')),
   '此报告用于阅读，换设备请使用进度备份中的 JSON。'];
 downloadText(rows.join('\r\n'),'PulseLab-能力记录-'+d.day+'.txt');
}
function show(n){
 const m=X.mode(),key=o.page;
 const d=o.d=R.data(g(),states,H.records(),n);
 const top=`<div class="ppSplit prHead">
    ${title('第 '+n+' 课　·　'+C.info(n).unit,C.info(n).focus,modes[m]+'　'+note[m])}
    <div class="ppRow">${pages.map(([a,b])=>btn('prPage:'+a,b,'','aria-pressed="'+(key===a)+'"')).join('')}</div>
  </div>`;
 return top+(key==='day'?day(d):key==='weak'?weak(d):key==='map'?map(d):key==='test'?testPage(n):key==='pair'?pairPage(n):startPage());
}
function pathJump(k,a,b){
 const n=+a||o.n,j=+b||0;
 if(k==='pathClassic'){X.close();H.jumpTo(n);changeQuestion(j);return}
 if(k==='pathGuess'){X.close();H.jumpTo(n);H.launch('build');$('prediction').open=true;H.showDrawer();return}
 if(k==='pathSheet'||k==='pathLayout'){
   const sheet=k==='pathSheet',t=sheet?'sheet':'layout',id=(sheet?LabClinic.sheets:LabClinic.layouts).findIndex(x=>x.n===n)+1;
   X.close();if(!id){Learning.open('library');return}
   LabClinic.open(t,id);Learning.open(t);return;
 }
 if(k==='pathDrill'||k==='pathDue'){
   const d=g().lessons[n]?.drill,passed=d&&(d.checked&(1<<j))&&D.grade(D.make(n,d.seed).items[j],d.a[j]);
   X.close();
   if(k==='pathDue')Learning.open('drill',n,{due:true});
   else if(d?.credited&&passed)Learning.open('drill',n,{fresh:true,index:j});
   else Learning.open('drill',n,{index:j});
   return;
 }
 if(k==='pathTest'){X.open('path',n,['test',b]);return}
 if(k==='pathStart'){X.open('path',1,['start']);return}
}
function checkTest(){
 const {n}=o,a=R.grade(g(),n);
 if(!a){formMessage('请按题目单位输入有效数字。');return}
 save();draw();
}
function checkStart(){
 const x=R.evaluateStart(g(),o.step);
 if(x===undefined){formMessage('请先完成作答。');return}
 save();draw();
}
function act(k,[a,b]){
 const {n,d,step}=o;
 if(k.startsWith('path')){pathJump(k,a,b);return}
 if(k==='prPage'){X.open('path',n,[a]);return}
 if(k==='prPair'){X.open('path',+a,['pair',b]);return}
 if(k==='prReport'){reportData(d);return}
 if(k==='prView'){o.view=a;o.limit=6;draw();return}
 if(k==='prMore'){o.limit+=6;draw();return}
 if(k==='prStage'){o.group+=+a;draw();return}
 if(o.page==='test'){
   const s=g().path.recaps[n],key='recap'+s.j;
   if(k==='prCheck'){checkTest();return}
   if(k==='prRetry'){s.a='';s.checked=false;save();draw();return}
   if(k==='prFresh'){R.open(g(),n,s.j,G.key(),true);save();draw(false);return}
   if(k==='prTip'){s.help=s.checked?3:Math.min(2,s.help+1);assist(key,s.seed,s.help);save();draw();return}
   if(k==='prRig'){
     const r=LabBridge.rig(n,D.make(n,s.seed),s.j);
     if(!s.checked)assist(key,s.seed,4);
     X.rig(r.doc,r.probe,r.info,null,r);return;
   }
 }
 if(o.page==='start'){
   const q=R.start(g()),s=q[step];
   if(k==='prStep'){
      o.step=+a;draw(false);
      if(matchMedia('(max-width:930px)').matches)X.body.querySelector('.prDots')?.scrollIntoView({block:'start'});
      return;
   }
   if(k==='prLoad'){o.loaded=!!+a;draw();return}
   if(k==='prAnswer'){checkStart();return}
   if(k==='prChoose'){s.a=a;save();draw();return}
   if(k==='prGuide'){s.help=true;assist('basics'+step,1,1);save();draw();return}
   if(k==='prAgain'){s.a='';s.checked=false;save();draw();return}
   if(k==='prStartDesk'){
     let once=true;
     q.forEach((z,i)=>{if(!z.checked&&P.help(g(),1,'basics'+i,1,4,once))once=false});
     save();X.rig(LabField.build(1,+o.loaded).d,'R2.v','先量 A 对地，再量 P 到 A。两个读数之和应为 5 V。');return;
   }
 }
}
X.register('path',{label:'能力路线',enter,show,action:act,
 input(t,k){
  if(k==='prNum')g().path.recaps[o.n].a=t.value;
  else if(k==='prValue')R.start(g())[o.step].a=t.value;
  else return;
  $('prErr').textContent='';save();
 },
 keydown(t,k,ev){
   if(ev.key!=='Enter'||ev.isComposing||!['prNum','prValue'].includes(k))return;
   ev.preventDefault();k==='prNum'?checkTest():checkStart();
 },
 change(t,k){
   if(k==='prStage'){o.group=+t.value;draw()}
   if(k==='prGoal'){g().goal=+t.value;save();draw()}
 }
});
})();
