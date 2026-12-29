/* Hints, mistake-specific prompts and the parameter-linked simulator. */
(()=>{
'use strict';
const C=LabConcepts,P=LabPath,D=LabDrills,H=PulseHub,g=H.growth;
const $=id=>document.getElementById(id);
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(act,txt,cls='')=>`<button type="button" class="${cls}" data-coach="${e(act)}">${e(txt)}</button>`;
const fmt=v=>D.fmt(v,6),mode=()=>g().path?.mode||0;
const write=()=>{H.persist();window.PulsePlus?.refresh()};
const help=(n,t,token,level)=>{if(P.help(g(),n,t,token,level))write()};
const prereq=n=>C.info(n).pre.length?`<div class="coachPre">前置知识 ${C.info(n).pre.map(i=>btn('pre:'+i,i+' · '+C.info(i).focus)).join('')}</div>`:'';
function why(diag){return `<div class="coachWhy"><b>排查方向 · ${e(diag.label)}</b><p>${e(diag.note)}</p>${diag.ask&&diag.ask!==diag.note?'<p>'+e(diag.ask)+'</p>':''}</div>`}
function step(n,set,j,level){
 const q=set.items[j];
 if(level===1)return e(C.info(n).guide);
 if(j===3)return level===2?e(LabCards.list[n-1].concept):e(q.method);
 return `<p>${e(q.method)}</p><div class="coachEq">${e(C.solution(n,set,j,false))}</div>${level===3?'<div class="coachEq numeric">'+e(C.solution(n,set,j))+' ≈ '+fmt(q.answer)+' '+e(q.unit)+'</div><small>按题目给出的单位代入，计算使用未取整值。</small>':''}`;
}
function hintRow(n,key,seed,level,title,body){
 return `<details class="coachHint" data-hint="${n},${key},${seed},${level}"><summary>${title}</summary><div>${body}</div></details>`;
}
// Two fresh examples of the same quantity, kept separate from the current set.
function twins(n,j,seed){
 const base=seed>>>0,mark=s=>s.caseText+'|'+s.items[j].answer;
 let u=base,z=0;const keys=new Set([mark(D.make(n,base))]);
 return [0,1].map(i=>{
   let set;
   do{u=(Math.imul(u,1664525)+1013904223)>>>0;set=D.make(n,u||1)}while(keys.has(mark(set))&&z++<100);
   keys.add(mark(set));return {key:'extra'+j+i,set,seed:u||1};
 });
}
function pair(n,j,seed=1){
 const specs=twins(n,j,seed);
 return `<details class="coachPair" data-pair="${n},${j},${seed}"><summary>再练两道 · ${e(C.info(n).focus)}</summary>${specs.map(({key,set,seed:t},i)=>{
    const q=set.items[j],r=P.lookup(g(),n,key,t),done=r?.pass;
    return `<section class="pairExample"><b>${i+1} / 2</b>　${e(set.caseText)}<p>${e(q.ask)}</p><label><input type="text" inputmode="text" autocomplete="off" aria-label="加练第 ${i+1} 题" maxlength="36" ${done?'disabled':''}> ${e(q.unit)}</label>
    ${done?'<b>✓ 已通过</b>':btn('extra:'+i,'检查')}<div role="status">${done?step(n,set,j,3):''}</div></section>`;
 }).join('')}<small>两道题单独记分，不影响原题和变式训练进度。</small></details>`;
}
function extra(b,i){
 const box=b.closest('.coachPair'),[n,j,base]=box.dataset.pair.split(',').map(Number);
 const {key,set,seed}=twins(n,j,base)[i],q=set.items[j];
 const row=b.closest('section'),entry=row.querySelector('input'),out=row.querySelector('[role=status]'),val=entry.value;
 if(!Number.isFinite(D.number(val))){out.textContent='请用标注的单位填数值。';entry.focus();return}
 const ok=D.grade(q,val),diag=ok?null:C.diagnose(n,j,set,q,val);
 out.innerHTML=ok?'<b>✓ 正确</b>'+step(n,set,j,3):why(diag)+hintRow(n,key,seed,3,'查看计算与答案',step(n,set,j,3));
 if(ok){entry.disabled=true;b.hidden=true}
 P.record(g(),n,key,seed,ok,diag);write();
}
document.addEventListener('keydown',ev=>{
 if(ev.key==='Enter'&&!ev.isComposing&&ev.target.matches('.coachPair input')){ev.preventDefault();ev.target.closest('section').querySelector('button')?.click()}
},true);
function classic(){
 const n=id+1,j=s.current,a=s.exercises[j],q=active.problems[j],name='classic'+j;
 $('coachClassic')?.remove();
 $('clue').textContent=j===1||j===2?C.info(n).guide:(q.h||C.info(n).guide);
 $('tip').hidden=a.checked||mode()===2;
 $('tip').querySelector('summary').textContent='提示 1 · 先想方向';
 if(j!==3)$('tip').dataset.hint=[n,name,1,1].join(',');else delete $('tip').dataset.hint;
 const box=document.createElement('div');box.id='coachClassic';
 if(!a.checked&&mode()!==2){
    const next=[j===1||j===2?q.h:'',LabCards.list[n-1].concept].filter(Boolean).join('　');
    box.innerHTML=hintRow(n,j===3?'':name,1,2,j===1?'提示 2 · 理解关系':'提示 2 · 对照原理',e(next))+prereq(n);
 }else if(a.checked&&a.ok===false&&j!==3){
    box.innerHTML=why(C.diagnose(n,j,null,q,a.value))+prereq(n);
 }
 $('tip').after(box);
 const full=$('solutionText');
 full.hidden=!!a.checked&&a.ok===false&&j!==3;
 if(full.hidden)$('coachClassic').insertAdjacentHTML('beforeend',hintRow(n,name,1,3,'查看完整解析与答案',e((q.choices?'正确选项 '+('ABC'[q.index])+'。':'')+q.a))+pair(n,n===1&&j===0?1:Math.max(0,j-1)));
}
function graded(){
 const j=s.current,v=s.exercises[j],q=active.problems[j];
 if(j===3||typeof v.ok!=='boolean')return;
 P.record(g(),id+1,'classic'+j,1,v.ok,v.ok?null:C.diagnose(id+1,j,null,q,v.value));write();
}
function attempt(n,d,ok){
 const j=d.index,set=D.make(n,d.seed);
 if(ok)P.resolved(g(),n,'exam'+j);
 P.record(g(),n,'var'+j,d.seed,ok,ok?null:C.diagnose(n,j,set,set.items[j],d.a[j]));
}
function drills(n,set,d,checked,ok){
 const j=d.index,q=set.items[j],name='var'+j;
 const hint=(l,t)=>hintRow(n,name,d.seed,l,t,step(n,set,j,l));
 let html='';
 if(!checked&&mode()!==2)html=hint(1,'提示 1 · 先想方向')+hint(2,j===3?'提示 2 · 结合原理':'提示 2 · 列公式');
 if(checked){
   const result=j===3?e(q.options[q.answer]):fmt(q.answer)+' '+e(q.unit);
   const solution=`<b>参考答案　${result}</b>${step(n,set,j,3)}`;
   html=`<div class="lcFeedback ${ok?'ok':'retry'}">${ok?'<b>回答正确</b>'+solution:why(C.diagnose(n,j,set,q,d.a[j]))+hintRow(n,name,d.seed,3,'查看完整解析与答案',solution)}</div>`;
 }
 return html+(checked&&!ok&&j<3?pair(n,j,d.seed):'')+prereq(n);
}
document.addEventListener('toggle',ev=>{
 const h=ev.target;if(!h.open||!h.dataset.hint)return;
 const [n,k,t,l]=h.dataset.hint.split(',');
 if(k)help(+n,k,t,+l);
},true);
function buttons(n,j){
 return (j<3?btn('rig:'+n,'带入本题参数 ↗')+btn('curve:'+n,'参数推演'):btn('ref:'+n,'打开本课电路'));
}
let variation=null;
function activeSheet(n,edits=[]){
 const d=g().lessons[n]?.drill;
 if(!d)return;
 return {set:D.make(n,d.seed,edits),d,j:Math.min(d.index,2)};
}
function mark(n,d){
 let logged=false;
 for(let j=0;j<3;j++){
   if(d.checked&(1<<j))continue;
   if(P.help(g(),n,'var'+j,d.seed,4,!logged))logged=true;
 }
 if(logged)write();
}
function linked(n,edits=[]){
 const state=activeSheet(n,edits);if(!state)return;
 const {set,d,j}=state;
 const r=LabBridge.rig(n,set,edits.length&&variation?variation.y:j);mark(n,d);
 $('learnCenter').close();H.jumpTo(n);r.onReturn=()=>Learning.open('drill',n);H.launch('mirror',r.doc,r);
}
function curve(n,edits=[],axis=-1,y=-1){
 const {set,d,j}=activeSheet(n,edits);mark(n,d);
 const spec=C.info(n),at=$('coachSim');if(!at)return;
 if(y<0)y=j;
 const values=set.inputs.map(v=>v.value);
 const range=i=>set.inputs[i].values.map((v,t)=>{
   const p=values.slice();p[i]=v;
   const alt=D.make(n,d.seed,p).items[y];
   return {v,z:alt.answer,unit:alt.unit,t};
 }).sort((a,b)=>a.v-b.v);
 if(axis<0){axis=set.inputs.findIndex((_,i)=>new Set(range(i).map(l=>l.z)).size>1);axis=Math.max(axis,0)}
 variation={n,values,axis,y};
 const rows=range(axis),f=spec.fields[axis],q=set.items[y],all=rows.map(p=>p.z);
 let lo=Math.min(...all),hi=Math.max(...all);
 const X=v=>30+480*(v-rows[0].v)/(rows.at(-1).v-rows[0].v||1),Y=z=>hi-lo<1e-12?81:133-100*(z-lo)/(hi-lo);
 const opts=(items,index)=>items.map((s,i)=>`<option value="${i}" ${index===i?'selected':''}>${e(s)}</option>`).join('');
 const picked=rows.find(t=>t.v===values[axis]),orig=D.make(n,d.seed).items[y].answer;
 at.hidden=false;
 at.innerHTML=`<div class="lcRow"><h3>参数推演 · 第 ${n} 课</h3>${btn('close','收起')}</div>
 <p class="lcFine">沿用本题的解析模型。改一个条件，观察下方量如何变化。不会改动原题、答案或草稿。</p>
 <div class="coachFields">${set.inputs.map(({value,values},i)=>`<label>${e(spec.fields[i].name)}<select data-curve="${i}">${opts(values.map(v=>fmt(v)+' '+spec.fields[i].unit),values.indexOf(value))}</select></label>`).join('')}</div>
 <p>${e(set.caseText)}</p>
 <div class="coachAxes"><label>横轴<select data-curve="axis">${opts(spec.fields.map(f=>f.name),axis)}</select></label><label>观察<select data-curve="output">${opts(set.items.slice(0,3).map(it=>it.ask),y)}</select></label></div>
 <div class="coachDiff">原题　${fmt(orig)} ${e(q.unit)}　→　当前　<b>${fmt(q.answer)} ${e(q.unit)}</b></div>
 <svg role="img" aria-label="${e(f.name)}与结果的关系" viewBox="0 0 540 169">
 <path d="M30 32H510M30 82H510M30 133H510" stroke="#c6d9d7" stroke-dasharray="4 4"/>
 <polyline points="${rows.map(r=>X(r.v)+','+Y(r.z)).join(' ')}" stroke="#158571" stroke-width="3" fill="none"/>
 ${rows.map(t=>`<g fill="${t===picked?'#135ba7':'#006754'}" font-size="14" text-anchor="middle"><circle r="${t===picked?7:4}" cx="${X(t.v)}" cy="${Y(t.z)}"/><text x="${X(t.v)}" y="${Y(t.z)-13}">${D.fmt(t.z,4)}</text><text x="${X(t.v)}" y="158">${D.fmt(t.v,4)}</text></g>`).join('')}</svg>
 <small>横轴 · ${e(f.name)} ${e(f.unit)}　纵轴 · 第 ${y+1} 问 ${e(q.unit)}。连线仅帮助比较离散点。</small>
 <div class="coachPoints">${rows.map(t=>btn('point:'+t.t,fmt(t.v)+' → '+fmt(t.z),t===picked?'primary':'')).join('')}</div>
 ${step(n,set,y,3)}
 <div class="lcBar">${btn('apply','用当前参数搭建 ↗','primary')}${btn('curve:'+n,'恢复原题')}</div>`;
}
function footer(n,j){
 if(j===3)return '<p class="lcFine">工程判断是独立问题，完整电路用于观察本课原理。</p>';
 const {d,set}=activeSheet(n);
 const extra=d.checked&(1<<j)?e(LabBridge.rig(n,set,j).info):'参数推演按题目假设列式，工作台复现相应电路或局部等效。';
 return `<p class="lcFine">${extra} 未答题时打开推演或电路会记为辅助，临时电路不覆盖草稿。</p><section id="coachSim" class="lcBox" hidden></section>`;
}
document.addEventListener('change',ev=>{
 if(!ev.target.matches('[data-curve]')||!variation)return;
 let {n,axis,values,y}=variation;
 const part=ev.target.dataset.curve,v=+ev.target.value;
 if(part==='axis')axis=v;
 else if(part==='output')y=v;
 else values[+part]=activeSheet(n).set.inputs[+part].values[v];
 curve(n,values,axis,y);$('coachSim').querySelector('[data-curve="'+part+'"]')?.focus({preventScroll:true});
});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-coach]');if(!b)return;
 const [cmd,x]=b.dataset.coach.split(':'),n=+x;
 if(cmd==='extra')extra(b,n);
 if(cmd==='rig')linked(n);
 if(cmd==='ref'){$('learnCenter').close();H.jumpTo(n);H.launch('reference')}
 if(cmd==='pre'){
   const inDrill=$('learnCenter').open;
   const from=inDrill?window.Learning?.context?.()||id+1:id+1;
   $('learnCenter').close();H.jumpTo(n);
   const ret=$('coachReturn')||document.createElement('div');ret.id='coachReturn';ret.dataset.drill=inDrill?'1':'';ret.innerHTML=btn('return:'+from,'← 返回第 '+from+' 课 · '+course[from-1].name);$('courseStrip').before(ret);
 }
 if(cmd==='return'){const back=$('coachReturn')?.dataset.drill;$('coachReturn')?.remove();H.jumpTo(n);if(back)Learning.open('drill',n)}
 if(cmd==='curve'){curve(n);$('coachSim').scrollIntoView({block:'start'})}
 if(cmd==='close'){$('coachSim').hidden=true;variation=null}
 if(cmd==='apply'&&variation)linked(variation.n,variation.values);
 if(cmd==='point'&&variation){
    const {n,axis,values,y}=variation;values[axis]=activeSheet(n).set.inputs[axis].values[+x];curve(n,values,axis,y);
 }
});
window.LabCoach={pair,twins,classic,graded,attempt,drills,buttons,footer,why,prereq,mode,help};
classic();
})();
