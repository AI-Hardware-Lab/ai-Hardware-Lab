/* First attempts, held-out cases, and spaced evidence. Existing successes
   remain visible; a single answer cannot stand in for a complete calculation. */
(()=>{
'use strict';
const P=LabPath,D=LabDrills,G=LabGrowth;
const stages=['还没开始','初步接触','基本理解','初步掌握','熟练掌握','稳定掌握','工程应用'];
const skills=[
 /^(identify|sheet|bom|var3|exam3|basics0|test3|symbol)$/,
 /^(read|motion|classic[02]|guess|replace|basics[123]|reason|inside|schematic)$/,
 /^(classic1|(?:var|exam|recap|test)[0-2]|extra[0-2][01]|basics[45]|transfer)$/,
 /^(blank|build|probe|wireup)$/,
 /^(spec|design|system|openboard|planboard|layoutplan|optimize)$/,
 /^(repair|fault|random|project|check|pcb|trace|service)$/
];
const skill=k=>skills.findIndex(re=>re.test(k));
const steps=['先观察原理并做一次预测','用自己的判断解释一次变化','一组新数据，三个计算与一道判断全部首答通过','连续独立通过三组不同数据','到期后换数，隔天、再隔三天各独立通过一组','独立完成设计与故障复测，验证能把知识用到陌生场景','继续按复习日期复核，保持迁移能力'];
const mask=x=>P.int(x,15);
const texts=(x,count,len)=>Array.from({length:count},(_,i)=>P.str(x?.[i],len));
const keys=x=>Array.isArray(x)?[...new Set(x.filter(a=>typeof a==='string'&&/^[0-9a-z-]{1,32}$/i.test(a)))].slice(-3):[];
const stamp=(s='')=>{let v=0;for(const ch of s)v=(Math.imul(v,131)+ch.codePointAt(0))>>>0;return v.toString(36)};
const fingerprint=set=>stamp(set.caseText+'|'+set.inputs.map(x=>x.value).join('/'));
const sample=seed=>({seed,a:['','','',''],checked:false,result:0,help:0,solved:false});
function parse(x){
 const y=P.object(x),p=P.object(y.paper),pending=P.object(y.pending);
 const data={wins:keys(y.wins),delay:P.int(y.delay,6),due:P.date(y.due),date:P.date(y.date),
   total:P.int(y.total),clean:P.int(y.clean),last:P.str(y.last,25),best:P.int(y.best,6),
   recent:Array.isArray(y.recent)?y.recent.slice(-10).map(t=>[P.date(t?.[0]),P.str(t?.[1],12),P.str(t?.[2],26),mask(t?.[3])]):[],
   pending:{},skills:{},paper:null,drill:null};
 if(P.int(y.drill?.seed,4294967295))data.drill={seed:y.drill.seed,first:mask(y.drill.first),right:mask(y.drill.right),help:mask(y.drill.help),logged:!!y.drill.logged};
 if(P.int(p.seed,4294967295))data.paper={seed:p.seed,a:texts(p.a,4,52),checked:!!p.checked,result:mask(p.result),help:mask(p.help),solved:!!p.solved};
 for(const [k,v] of Object.entries(pending)){
    if(skill(k)<0)continue;
    data.pending[k]={date:P.date(v?.date),label:P.str(v?.label,45)};
 }
 for(let i=0;i<6;i++){
    const t=y.skills?.[i];if(!t)continue;
    data.skills[i]={won:keys(t.won),day:P.date(t.day),passes:P.int(t.passes),missteps:P.int(t.missteps)};
 }
 return data;
}
function clean(raw){
 const out={};for(let n=1;n<=120;n++)if(raw?.[n]){
    const a=out[n]=parse(raw[n]),p=a.paper;
    if(p?.checked){
       const set=D.make(n,p.seed);
       p.result=marks(set,p.a);p.solved=p.result===15;
    }
 }
 return out;
}
function entry(g,n){
 const a=g.path??=P.empty(),z=a.proficiency??={};
 return z[n]??=parse();
}
const detect=(key,token,n)=>{
 if(/^(test|var|extra|recap)[0-2]/.test(key))return fingerprint(D.make(n,Number(token)));
 if(key.startsWith('basics'))return 'intro';
 if(key==='random'||key==='repair')return 'repair-'+token;
 if(key==='read'||key==='identify')return 'read-'+token;
 return stamp(key+'-'+token);
};
function pause(a,day,label){
 if(a.wins.length||a.delay||a.due){a.due=day}
 a.wins=[];a.delay=0;a.last=label;
}
function closeGap(g,n,k){
 const t=g.path?.proficiency?.[n];
 if(t)delete t.pending[k];
}
function group(a,set,source,result,help,day){
 const fingerprintId=fingerprint(set),good=result===15&&!help;
 a.total++;
 let reason;
 if(!good){
   reason=result!==15?'有题未过，订正后换组再试':'用过辅助，未计连续独立';
   pause(a,day,reason);a.due=day;
 }else if(a.wins.includes(fingerprintId)){
   reason='这组数据已验证，连续数不变';
 }else{
   a.clean++;a.wins.push(fingerprintId);a.wins=a.wins.slice(-3);
   const delayed=a.due&&a.due<=day&&a.date&&day>a.date;
   if(a.wins.length<3){
     reason='独立通过第 '+a.wins.length+' 组';a.due=G.shift(day,1);
   }else if(!a.delay){
     a.delay=1;a.due=G.shift(day,1);reason='已连续三组，明天再测';
   }else if(delayed){
     a.delay=Math.min(6,a.delay+1);a.due=G.shift(day,G.intervals[a.delay-1]);
     reason='跨日复测通过，间隔 '+G.intervals[a.delay-1]+' 天';
   }else reason='额外练习通过，原复习日不变';
   a.date=day;
 }
 a.last=reason;a.recent.push([day,source,reason,result]);a.recent=a.recent.slice(-10);
 return reason;
}
function remember(g,n,key,token,ok,diag,day,first,help){
 const index=skill(key);
 if(index<0)return;
 const a=entry(g,n),z=a.skills[index]??={won:[],day:'',passes:0,missteps:0};
 if(ok)delete a.pending[key];
 if(!first)return;
 if(ok&&!help){
    const id=detect(key,token,n);
    if(!z.won.includes(id)){
       z.won.push(id);z.won=z.won.slice(-3);z.passes++;
    }
    z.day=day;
 }else{
    if(!ok){a.pending[key]={label:P.str(diag?.label||'有一项待订正',45),date:day};z.missteps++}
    z.won=[];
    if(index===2||/^(var|test)[0-3]$/.test(key))pause(a,day,ok?'本次用过辅助':'有计算或判断待订正');
 }
 if(/^var[0-3]$/.test(key)){
   const j=Number(key[3]),seed=Number(token),bit=1<<j;
   if(a.drill?.seed!==seed)a.drill={seed,first:0,right:0,help:0,logged:false};
   const d=a.drill;
   d.first|=bit;if(ok)d.right|=bit;if(help)d.help|=bit;
   if(d.first===15&&!d.logged){d.logged=true;group(a,D.make(n,seed),'变式训练',d.right,d.help,day)}
 }
}
function blocked(g,n,old={},desk={}){
 const p=g.path?.proficiency?.[n],r=g.lessons[n]||{},q=g.path?.course?.[n]?.tasks||{};
 const blocks=new Set(Object.keys(p?.pending||{}));
 for(const [key,t] of Object.entries(q)){
   if(t.first&&!t.pass&&skill(key)>=0&&(!p||!t.seen||!Object.keys(t.seen).length)){
     // Old records carry only the last question of each type.
     if(!/^exam[0-3]$/.test(key)||r.examMiss&(1<<Number(key[4])))blocks.add(key);
   }
 }
 for(let j=0;j<4;j++){
   if(j<3&&old.exercises?.[j]?.wrong)blocks.add('classic'+j);
   if((r.miss|r.examMiss)&(1<<j))blocks.add('var'+j);
 }
 for(const [key,flag] of [['guess',desk.guessWrong],['build',desk.buildWrong],['spec',desk.designWrong],['fault',desk.diagnosisWrong]])if(flag)blocks.add(key);
 return [...blocks];
}
function refine(g,n,old,desk,steps0,day=G.key()){
 const a=g.path?.proficiency?.[n],t=g.path?.course?.[n]?.tasks||{},all=blocked(g,n,old,desk);
 const streak=a?.wins.length||0,due=a?.due||'',late=!!due&&due<=day;
 const rev=a?.delay||0;
 const levels=steps0.map((s,i)=>{
    const matches=Object.keys(t).filter(k=>skills[i].test(k));
    const won=matches.some(k=>t[k].ever);
    const gap=all.filter(k=>skill(k)===i);
    const own=i===2?streak:a?.skills?.[i]?.won?.length||0;
    const done=s.done||won,independent=done&&own>0&&!gap.length;
    const names=['识别及规格','机理或因果审查','定量任务','仿真测量','设计验收','调试与修复'];
    return {...s,done,independent,gap,own,why:s.why||(done?names[i]:''),verified:independent&&own>=3&&!late};
 });
 const transfer=['openboard','design','planboard','layoutplan'].some(k=>t[k]?.alone)&&['repair','service','project'].some(k=>t[k]?.alone);
 const begun=!!(old?.done||a||g.lessons[n]?.sec||levels.some(q=>q.done));
 const gap=all.some(k=>[0,1,2].includes(skill(k)));
 let rank=begun?1:0;
 if((levels[1].done||streak>0)&&!levels[1].gap.length)rank=2;
 if(streak>0&&!gap)rank=3;
 if(streak>=3&&!gap)rank=4;
 if(rank===4&&rev>=3&&!late)rank=5;
 if(rank===5&&transfer&&!all.length)rank=6;
 const tip=all.length?'先补'+all.length+'个待订正项，历史通过记录仍然保留。':late?'已到复习日，用新条件检查记忆。':steps[rank];
 return {steps:levels,rank,title:stages[rank],streak,late,due,rev,transfer,gap,all,tip};
}
function marks(set,a){
 return set.items.reduce((m,q,i)=>m|(D.grade(q,a[i])?1<<i:0),0);
}
function open(g,n,fresh=false){
 const a=entry(g,n);
 if(a.paper&&(!fresh||!a.paper.solved))return a.paper;
 const avoid=new Set(a.wins);
 const seedUsed=new Set([a.paper?.seed,g.lessons[n]?.drill?.seed,g.path?.recaps?.[n]?.seed].filter(Boolean));
 const prior=a.paper&&fingerprint(D.make(n,a.paper.seed));
 let seed=G.roll(),backup=0;
 for(let j=0;j<384;j++){
   const id=fingerprint(D.make(n,seed));
   if(!seedUsed.has(seed)&&!P.lookup(g,n,'test0',seed)?.first&&id!==prior&&!avoid.has(id)){
     backup=seed;break;
   }
   seed=(Math.imul(seed,1664525)+1013904223)>>>0||1;
 }
 if(!backup)throw Error('本轮未能抽到新条件，请重新进入。');
 return a.paper=sample(backup);
}
function grade(g,n,day=G.key()){
 const a=entry(g,n),s=a.paper;
 if(!s||s.checked)return;
 const j=s.a.findIndex((v,i)=>!Number.isFinite(D.number(v))||i===3&&!/^[012]$/.test(v));
 if(j>=0)return {invalid:j};
 const set=D.make(n,s.seed),first=!P.lookup(g,n,'test0',s.seed)?.first;
 s.checked=true;s.result=marks(set,s.a);s.solved=s.result===15;
 set.items.forEach((q,i)=>{
    const ok=!!(s.result&(1<<i));
    P.record(g,n,'test'+i,s.seed,ok,ok?null:LabConcepts.diagnose(n,i,set,q,s.a[i]),day);
 });
 if(first)group(a,set,'掌握测验',s.result,s.help,day);
 else if(s.solved)a.last='已订正，换一组数据再独立验证';
 return {ok:s.solved,first};
}
function retry(s){
 if(!s.checked||s.solved)return;
 s.checked=false;s.a=s.a.map((v,j)=>s.result&(1<<j)?v:'');
}
function help(g,n,i,level){
 const s=entry(g,n).paper;if(!s||s.checked)return;
 s.help|=1<<i;P.help(g,n,'test'+i,s.seed,level);
}
P.register('proficiency',clean);
globalThis.LabMastery={stages,steps,skill,entry,remember,closeGap,group,blocked,refine,clean,fingerprint,open,marks,grade,retry,help};
})();
