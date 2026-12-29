/* Course evidence is read from the original ledger and the version 4 samples.
   No old success is retrospectively labelled as independent. */
(()=>{
'use strict';
const G=LabGrowth,P=LabPath,C=LabConcepts,D=LabDrills;
const levels=[
 ['认识','能认出元件、符号或合适的器件规格。'],
 ['理解','能根据连接说明元件的作用，预判方向。'],
 ['计算','能算出电压、电流或设计参数。'],
 ['仿真','能亲自接线并通过仿真检查。'],
 ['设计','能按要求选参数并满足验收条件。'],
 ['调试','能定位问题、修复并通过复测。']
];
const numeric=/^(?:classic1|(?:var|exam|recap)[0-2]|extra[0-2][01]|basics[45])$/;
const clean=x=>{
 const out={};
 for(let n=1;n<=120;n++){
   const old=x?.[n];
   if(!P.int(old?.seed,4294967295))continue;
   out[n]={seed:old.seed,j:P.int(old.j,2),a:P.str(old.a,42),checked:!!old.checked,pass:!!old.pass,help:P.int(old.help,3),
     stage:P.int(old.stage,6),due:P.date(old.due),date:P.date(old.date),base:P.date(old.base),miss:!!old.miss,firstDay:P.date(old.firstDay)};
 }
 return out;
};
P.register('recaps',clean);
const later=(x,y)=>x>y?x:y;
const history=(g,n)=>Object.entries(g.path?.course?.[n]?.tasks||{}).filter(([key,t])=>numeric.test(key)&&t.last).reduce((d,[,t])=>later(d,t.last),'');
function where(task,n){
 if(n===1&&(!task||task==='classic0'||task==='basics3'))return 1;
 if(/^classic[12]$/.test(task||''))return +task.at(-1)-1;
 if(task==='basics4'||task==='basics5')return 2;
 const j=/(?:recap|exam|var|extra)([012])/.exec(task)?.[1];
 return j==null?0:+j;
}
function nextDate(g,n){
 const r=g.path?.recaps?.[n];
 if(r?.due)return r.due;
 const day=history(g,n);
 return day?G.shift(day,1):'';
}
function open(g,n,j=null,day=G.key(),fresh=false){
 const path=g.path??=P.empty(),all=path.recaps??={},a=all[n];
 if(a&&!a.pass&&(a.a||a.checked||a.help||!fresh))return a;
 if(a?.pass&&!fresh&&a.due>day)return a;
 const seed=g.lessons[n]?.drill?.seed;
 const pick=Number.isInteger(j)&&j>=0&&j<3?j:a?.j??where('',n);
 let z=G.roll(),sets=new Set([seed,a?.seed].filter(Boolean).map(v=>D.make(n,v).caseText));
 for(let i=0;i<90&&(sets.has(D.make(n,z).caseText)||P.lookup(g,n,'recap'+pick,z)?.first);i++)z=(Math.imul(z,1664525)+1013904223)>>>0||1;
 return all[n]={seed:z,j:pick,a:'',checked:false,pass:false,help:0,stage:a?.stage||0,due:nextDate(g,n),date:a?.date||'',base:history(g,n),miss:false,firstDay:''};
}
function grade(g,n,day=G.key()){
 const a=g.path?.recaps?.[n];if(!a||a.checked||!Number.isFinite(D.number(a.a)))return;
 const set=D.make(n,a.seed),q=set.items[a.j],ok=D.grade(q,a.a),key='recap'+a.j;
 const t=P.task(P.lesson(g,n),key,a.seed);
 if(a.base&&!t.last)t.last=a.base;
 const diag=ok?null:C.diagnose(n,a.j,set,q,a.a);
 P.record(g,n,key,a.seed,ok,diag,day);a.checked=true;a.pass=ok;
 a.firstDay||=day;
 if(!ok){a.stage=0;a.due=day;a.miss=true}
 else{
   // Same-day voluntary repeats cannot leapfrog an interval.
   if(a.miss||t.help)a.stage=1;
   else if(!a.stage||!a.due||a.due<=day&&a.date!==day)a.stage=Math.min(6,a.stage+1);
   a.due=G.shift(day,G.intervals[Math.max(0,a.stage-1)]);a.date=day;
 }
 return {ok,diag};
}
function evidence(g,n,old={},desk={},day=G.key()){
 const r=g.lessons[n]||{},t=g.path?.course?.[n]?.tasks||{},a=old.exercises||[];
 const keys=Object.keys(t),passed=re=>keys.some(k=>re.test(k)&&t[k].ever);
 const solo=re=>keys.some(k=>re.test(k)&&t[k].alone);
 const classic=!!a[1]?.ok;
 const seen=Number.isInteger(desk.guess)&&desk.guess===LabKits.list[n-1]?.correct;
 const sheet=LabClinic.sheets.some((x,i)=>x.n===n&&g.sheets[i+1]?.passed);
 const active=[
  [/^(identify|sheet|bom|var3|exam3|basics0)$/,sheet?'手册选型':r.done&8?'变式工程判断':'','器件辨识或选型','to:read:','看图识元件'],
  [/^(read|motion|classic[02]|guess|replace|basics[12])$/,seen?'预测正确':(a[0]?.ok||a[2]?.ok)?'原理题通过':'','原理或因果判断','to:motion:','观察并判断'],
  [numeric,classic?'原课计算通过':r.done&7?'变式计算通过':'','定量计算','pathTest:','换参数算一题'],
  [/^(blank|build)$/,desk.build?'实搭验收通过':'','接线仿真通过','desk:build:','实搭验收'],
  [/^(spec|design|system)$/,desk.design?'设计验收通过':'','设计指标通过','to:exam:','独立设计'],
  [/^(repair|fault|project)$/,desk.fault?'故障复测通过':'','修复与复测通过','to:fault:','测量与排错']
 ];
 const recorded=active.map(([re,prior,reason,op,text],j)=>{
    const done=!!prior||passed(re),independent=solo(re);
    return {j:j+1,label:levels[j][0],detail:levels[j][1],done,independent,why:passed(re)?reason:prior,cmd:op+n,text};
 });
 const info=LabMastery.refine(g,n,old,desk,recorded,day),steps=info.steps;
 const depth=steps.findIndex(x=>!x.done||x.gap.length);
 return {n,...info,depth:depth<0?6:depth,count:steps.filter(x=>x.done).length,standalone:steps.filter(x=>x.independent).length};
}
const command={
 reason:'to:deep',transfer:'to:deep',inside:'to:inside',symbol:'to:inside',schematic:'to:product',probe:'to:product',trace:'to:board',layoutplan:'to:board',wireup:'to:open',openboard:'to:open',planboard:'to:open',service:'to:product',
 identify:'to:read',read:'to:read',guess:'pathGuess',motion:'to:motion',replace:'to:swap',blank:'to:exam',
 random:'to:fault',repair:'to:fault',spec:'desk:design',design:'to:exam',build:'desk:build',fault:'desk:fault',
 check:'to:audit',system:'to:project',project:'to:project',bom:'to:bom',optimize:'to:bom',sheet:'pathSheet',layout:'pathLayout'
};
function operation(n,task){
 if(/^test[0-3]$/.test(task))return 'to:cert:'+n;
 if(task==='pcb')return 'to:audit:'+n+':pcb';
 if(task.startsWith('basics'))return 'pathStart:1';
 if(task.startsWith('classic'))return 'pathClassic:'+n+':'+task.at(-1);
 if(/^(?:var|exam)[0-3]$/.test(task))return 'pathDrill:'+n+':'+task.at(-1);
 if(/^(extra|recap)/.test(task))return 'pathTest:'+n+':'+where(task,n);
 return (command[task]||'to:motion')+':'+n;
}
function issues(g,old={},desk={}){
 const groups=new Map();
 const add=(n,task,label,day,count=1,type='prior',fixed='')=>{
    let id=n+'|'+operation(n,task),z=groups.get(id);
    const data={n,task,day,count,type,label,cmd:operation(n,task),fixed,j:where(task,n),num:numeric.test(task)||n===1&&task==='classic0'};
    if(!z||(!fixed&&z.fixed)||(!fixed===!z.fixed&&z.type==='prior'))groups.set(id,data);
    if(z&&type!=='prior'&&z.type!=='prior'){
       const a=groups.get(id);a.count+=a===z?count:z.count;
    }
 };
 for(const e of P.errorRows(g))add(e.n,e.task,e.label,e.day,e.count,e.key,e.fixed);
 for(const [id,r] of Object.entries(g.path?.proficiency||{})){
    for(const [k,v] of Object.entries(r.pending))if(!groups.has(id+'|'+operation(+id,k))||groups.get(id+'|'+operation(+id,k)).fixed)add(+id,k,v.label,v.date,1,'active');
 }
 for(let n=1;n<=120;n++){
   const r=g.lessons[n]||{},w=old[n-1]||{},t=desk[n]||{},d=r.last||'';
   for(let j=0;j<4;j++){
      if(w.exercises?.[j]?.wrong)add(n,'classic'+j,['原理判断','课后计算','课后分析','解释与自评'][j],d);
      if((r.miss|r.examMiss)&(1<<j))add(n,'var'+j,j===3?'工程判断':'第 '+(j+1)+' 个计算环节',d);
   }
   if(t.guessWrong)add(n,'guess','现象预测',d);
   if(t.buildWrong)add(n,'build','搭建与测量',d);
   if(t.designWrong)add(n,'spec','设计与验收',d);
   if(t.diagnosisWrong)add(n,'fault','定位和修复',d);
 }
 return [...groups.values()].sort((a,b)=>Number(!!a.fixed)-Number(!!b.fixed)||b.count-a.count||b.day.localeCompare(a.day)||a.n-b.n);
}
const lessonName=n=>C.info(n).focus;
function data(g,old={},desk={},n=1,day=G.key()){
 const mode=g.path?.mode||0;
 const all=Array.from({length:120},(_,i)=>evidence(g,i+1,old[i],desk[i+1],day));
 const totals=levels.map((_,j)=>all.filter(q=>q.steps[j].done).length);
 const list=issues(g,old,desk),weak=list.filter(x=>!x.fixed);
 const due=G.due(g,day).map(x=>x.n),review=all.map(q=>({n:q.n,due:nextDate(g,q.n)}))
  .filter(x=>x.due).sort((a,b)=>a.due.localeCompare(b.due)||a.n-b.n);
 const now=review.filter(x=>x.due<=day),pick=all[n-1];
 const available=Math.ceil(Math.max(0,g.goal*60-(g.days[day]?.sec||0))/60);
 const opts=[],seen=new Set();
 const push=(prio,i,cmd,label,why,min)=>{
   if(!seen.has(cmd)){opts.push({prio,n:i,cmd,label,why,min});seen.add(cmd)}
 };
 const p=C.info(n),need=p.pre.filter(j=>all[j-1].depth<2).at(-1);
 const pack=g.path?.proficiency?.[n]?.paper;
 if(pack&&!pack.solved&&(pack.checked||pack.a.some(Boolean)))push(126,n,'to:cert:'+n,'继续掌握测验','保留答题草稿，四问一起验收。',8);
 const pending=all.filter(q=>q.late).sort((a,b)=>a.due.localeCompare(b.due));
 for(const q of pending)push(95,q.n,'to:cert:'+q.n,'复测 · '+lessonName(q.n),'整组复习日 '+q.due+'。这次换参数，检验计算和判断。',8);
 if(pick.rank>=2&&pick.rank<4&&!pick.gap)push(79,n,'to:cert:'+n,'验证本课掌握度','连续通过 '+pick.streak+' / 3 组。请独立完成四问。',8);
 if(pick.rank===5&&!pick.transfer)push(79,n,'to:exam:'+n,'用到不同的设计要求','继续完成独立设计与随机故障复测。',12);
 const item=g.path?.recaps?.[n];
 if(item&&!item.pass&&(item.a||item.checked||item.help))push(125,n,'pathTest:'+n,'继续未完成的小测','保留了你刚才的输入。',4);
 for(const x of weak){
   const eng=/^(build|spec|design|check|bom|pcb|random|fault|repair|project|system)/.test(x.task);
   push((x.n===n?112:92)+Math.min(x.count,6)+(eng&&mode===1?6:0),x.n,x.cmd,x.label,
    (x.count>1?'同类首答失误 '+x.count+' 次。':'有一道待订正的题。')+'回到「'+lessonName(x.n)+'」。',eng?8:4);
 }
 now.forEach(x=>push(89,x.n,'pathTest:'+x.n,'隔日换数小测','计划复习日 '+x.due+'。用一道新题检查是否记得方法。',4));
 for(const i of due)push(77,i,'pathDue:'+i,'完成四题复习','来自原有变式复习计划。未完成的题组会继续保留。',8);
 if(n===1&&mode===0&&!g.path?.course?.[1]?.tasks.basics5?.ever&&(pick.count<3||g.path?.intro?.some(a=>a.ok))){
   push(91,1,'pathStart:1','从一个分压点开始','用一张电路图看懂下臂并联、上段压降和中点电压。',5);
 }
 if(need&&mode===0&&pick.depth<3)push(80,need,'to:motion:'+need,'先补前置知识','学习「'+p.focus+'」会用到 '+lessonName(need)+'。',5);
 const order=[[1,0,2,3,4,5],[4,5,3,2,0,1],[0,2,1,3,4,5]][mode];
 const mins=[5,4,4,8,12,9];
 for(const [rank,j] of order.entries()){
    const x=pick.steps[j];if(x.done)continue;
    const op=mode===2&&j===3?'to:exam:'+n:x.cmd;
    push(74-rank,n,op,mode===2&&j===3?'从空白接线开始':x.text,'L'+x.j+' '+x.label+'　'+x.detail,mins[j]);
 }
 if(mode===1){
   if(!g.path?.reviews?.schematic?.[n]?.ever)push(72,n,'to:audit:'+n,'审查这张原理图','找断点与错值，修订后复测。',6);
   if(!g.path?.stock?.[n]?.items?.[LabStock.map[n-1]]?.ever)push(71,n,'to:bom:'+n,'做一次选型与成本核算','在规格、公差与成本间选择。',6);
   if(!g.path?.systems?.[LabSystem.map[n-1]]?.signed)push(70,n,'to:project:'+n,'完成一块板的联调','用两档工况检查设计，排查样板故障。',15);
 }
 if(pick.count===6&&!pick.steps[2].independent)push(73,n,'to:cert:'+n,'独立复算一次','已有计算通过记录，再用一道新题检查独立性。',4);
 const next=all.find(x=>x.n>n&&x.count<6)||all.find(x=>x.n!==n&&x.count<6);
 if(next)push(54,next.n,'course:'+next.n,'接着学下一课',lessonName(next.n),10);
 push(40,n,'to:project:'+n,'练习整板验收','从需求走到仿真、故障和验收记录。',15);
 push(39,n,'lc:exam:'+n,'阶段考试','换题检查是否能综合应用。',20);
 opts.sort((a,b)=>b.prio-a.prio);
 const queue=[];let rest=available||g.goal;
 for(const x of opts){
   if(queue.length&&x.min>rest)continue;
   if(queue.length===4)break;
   queue.push(x);rest-=x.min;
 }
 return {day,n,mode,pick,all,totals,weak,list,review,now,due,pending,queue,available,stats:P.summary(g),here:P.summary(g,n)};
}
const basics=[
 {ask:'把 R3 接入后，R2 和 R3 属于什么关系？',choices:['串联','并联','不能判断'],answer:1,unit:'',tol:0,
  hint:'用铅笔分别圈出 A 和地。两只电阻的首端、末端各接到哪里？',type:'series',label:'识别并联支路',why:'两只电阻都跨在 A 与地之间，它们的端电压相同。'},
 {ask:'下臂原来是 10 kΩ，接入 R3 后的等效阻值是多少？',choices:['20 kΩ','仍是 10 kΩ','5 kΩ'],answer:2,unit:'',tol:0,
  hint:'增加了一条回地路径，等效阻值应比原来更小。',type:'series',label:'下臂等效电阻',why:'相同的 10 kΩ 并联，等效为 5 kΩ。'},
 {ask:'上臂 R1 保持不变，接入 R3 后，P 到 A 的压降会怎么变？',choices:['增大','不变','减小'],answer:0,unit:'',tol:0,
  hint:'总电阻变小。先判断电源电流，再判断它流过固定 R1 产生的压降。',type:'drop',label:'上臂压降变化',why:'电源电流由 0.25 mA 增至约 0.333 mA，所以 R1 压降从 2.5 V 增至约 3.33 V。'},
 {ask:'保持黑笔接地，红笔接 A。接入 R3 后，表上的电压会怎么变？',choices:['升高','降低','保持不变'],answer:1,unit:'',tol:0,
  hint:'下臂并联后阻值变小，上臂分得更多，这两步都对。现在看表笔跨的是哪一段。两段电压之和仍是 5 V。',type:'reference',label:'把上臂压降当成 A 对地',why:'上臂压降增大，从固定的 5 V 里扣除更多，剩下的 A 对地电压就降低。'},
 {ask:'已知 P 对地 5 V，P 到 A 的压降约为 3.33 V。A 对地是多少？',answer:5/3,tol:.012,unit:'V',
  hint:'P 减 A 是上段的读数。把等式写成 5 − VA = 3.33。',type:'reference',label:'电位与参考点',why:'A 对地约为 5 − 3.33 = 1.67 V。取精确值为 5/3 V。'},
 {ask:'接入 R3 后，R2 和 R3 各自流过多少电流？填一条支路。',answer:1/6,tol:.002,unit:'mA',
  hint:'两只电阻两端都是 A 对地电压。V 除以 kΩ，结果为 mA。',type:'branch',label:'单支路电流与总电流',why:'每条支路约 0.167 mA，合计约 0.333 mA，恰好等于上臂电流。'}
];
function startData(raw){
 return basics.map((q,j)=>{
   const v=P.str(raw?.[j]?.a,38),seen=!!raw?.[j]?.checked&&Number.isFinite(D.number(v));
   return {a:v,checked:seen,ok:seen&&checkStart(j,v),help:!!raw?.[j]?.help};
 });
}
function checkStart(j,value){const q=basics[j];return q.choices?String(q.answer)===value:D.grade(q,value)}
const start=g=>(g.path??=P.empty()).intro??=startData([]);
function evaluateStart(g,j,day=G.key()){
 const s=start(g)[j],q=basics[j];if(!s||s.checked||!Number.isFinite(D.number(s.a)))return;
 s.ok=checkStart(j,s.a);s.checked=true;
 const diag=!s.ok&&j>=4?C.diagnose(1,j,null,q,s.a):null;
 P.record(g,1,'basics'+j,1,s.ok,diag&&['scale','polarity'].includes(diag.type)?diag:q,day);return s.ok;
}
P.register('intro',startData);
globalThis.LabRoute={basics,start,evaluateStart,levels,clean,evidence,operation,issues,data,where,nextDate,open,grade,history};
})();
