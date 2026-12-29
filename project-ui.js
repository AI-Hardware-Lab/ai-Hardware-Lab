/* Board design, instrument evidence and engineering sign-off. */
(()=>{
'use strict';
const X=PulsePlus,S=LabSystem,F=LabField,{e,btn,select,title,msg,draw,save,record,assist,g,board,rig}=X;
const val=x=>Math.abs(x)<1e-7?'≈0':String(+x.toPrecision(5));
const unit=(x,u)=>val(x)+' '+u;
const bounds=t=>(t.lo===-Infinity?'≤ '+val(t.hi):t.hi===Infinity?'≥ '+val(t.lo):val(t.lo)+'～'+val(t.hi))+' '+t.unit;
let o;
function enter(n,args){
 if(args?.resume&&o?.n===n)return;
 const id=S.list[+args?.[0]-1]?+args[0]:S.map[n-1],{p,s}=S.get(g(),id);
 o={n,p,s,j:0,page:s.checked&&S.run(p,s.a).ok?(s.repair?2:1):0};
 save();
}
function linkBar(){
 const {p,s}=o,f=F.get(p.field),path=g().path;
 const b=path.stock?.[p.home]?.items?.[p.stock]?.ever,review=path.reviews?.pcb?.[p.home];
 const layout=(review?.variant===p.pcb?review:review?.other?.[p.pcb])?.ever;
 const sessions=path.benches?.[p.field]||[];
 return `<div class="ppCard ppStack">
  <div class="ppSplit"><h4>从仿真走到实物</h4><span class="ppPill">选做 · 独立记录</span></div>
  <div class="ppRow">
   ${btn('to:bom:'+p.home+':'+p.stock,(b?'✓ ':'')+LabStock.list[p.stock-1].name)}
   ${btn('to:audit:'+p.home+':pcb:'+p.pcb,(layout?'✓ ':'')+'审查 · '+LabPCB.items[p.pcb-1].title)}
   ${btn('to:bench:'+p.home+':'+p.field,'实物 · '+f.name+' '+sessions.filter(x=>x.done).length+'/'+f.tests.length)}
  </div>
  <small>关联训练各有工况。实物请用对应实验的固定低压方案，不能照搬本页的仿真选值。${e(f.layout)}</small>
 </div>
 <details class="ppCard"><summary>配套课程与原有 12 个综合项目</summary>
  <div class="ppStack">
    <div class="ppRow">${p.study.map(n=>btn('course:'+n,X.name(n))).join('')}</div>
    <div class="ppRow">${p.more.map(j=>btn('lc:project:'+j,(g().projects[j]?.finished?'✓ ':'')+LabProjects.list[j-1].name,'subtle')).join('')+btn('lc:projects','全部综合项目')}</div>
  </div>
 </details>`;
}
function table(p,z,title,ref=null){
 return `<div class="ppStack sysTable">
   <h4>${e(title)}</h4>
   <div class="stTests">
    <div class="stRow"><small>测点 / 单位</small>${p.labels.map(v=>'<b>'+e(v)+'</b>').join('')}</div>
    ${p.watch.map((w,i)=>`<div class="stRow">
      <div><b>${e(w.name)}</b><small>${e(w.probe)} · ${e(w.unit)}</small></div>
      ${z.states.map((st,k)=>{
         const x=st.nums[i],y=ref?.states[k].nums[i];
         return `<div><b class="${ref&&Math.abs(y-x)>Math.max(.0001,Math.abs(y)*.02)?'ppWarn':''}">${val(x)}</b>${ref?'<small>预期 '+val(y)+'</small>':''}</div>`;
      }).join('')}
    </div>`).join('')}
   </div>
 </div>`;
}
function result(z){
 return `<div class="ppStack">
   <h4>验收指标 · ${z.checks.filter(t=>t.ok).length} / ${z.checks.length}</h4>
   <div class="stTests">${z.checks.map(t=>`<div class="stRow">
    <div><b>${e(t.name)}</b>${!t.ok||X.mode()===0?'<small>'+e(t.note)+'</small>':''}</div>
    <span>${bounds(t)}</span><strong class="${t.ok?'stOk':'ppWarn'}">${t.ok?'✓ ':'× '}${unit(t.x,t.unit)}</strong>
   </div>`).join('')}</div>
 </div>`;
}
function design(){
 const {p,s,j,z}=o,state=z.states[j];
 return `<div class="ppCols">
 <div class="ppStack">
  <div class="ppCard ppStack">
   <h4>任务书</h4><p>${e(p.goal)}</p>
   <div class="ppSplit"><div class="ppRow">${p.labels.map((name,i)=>btn('sysState:'+i,name,'','aria-pressed="'+(i===j)+'"')).join('')}</div>
    ${btn('sysView','打开仿真测量 ↗','plain')}</div>
   <div class="ppCanvas">${p.id===1?X.divider(state.doc):board(state.doc,p.watch.map(w=>w.probe.split('.')[0]))}</div>
   ${p.id===3?'<small>图中为模拟前端。ADC 位数和满量程用于后级计算，不增加模拟输入电流。</small>':''}
   ${X.mode()===0||s.tip||s.checked?msg(p.guide):btn('sysHint','显示计算提示')}
  </div>
  ${s.checked?'<div class="ppCard ppStack" id="sysValues">'+table(p,z,'仿真读数 · 两档对照')+result(z)+'</div>':''}
 </div>
 <div class="ppStack">
  <div class="ppCard ppStack">
   <div class="ppSplit"><h3>1　选参数</h3><small>累计验证 ${s.attempt} 次</small></div>
   ${p.parts.map((part,i)=>select('sysPart'+i,part.id+' · '+part.title,part.opts.map(t=>t[0]),s.a[i])).join('')}
   ${btn('sysRun','提交并仿真两档','primary')}
   ${s.checked?(z.ok?msg('全部通过。现在用异常样板和设计值对照。','ok')+btn('sysPage:1','下一步 · 排查样板','subtle'):msg('先查「'+z.checks.find(t=>!t.ok).name+'」。'+z.checks.find(t=>!t.ok).note,'bad')):'<small>修改参数会刷新原理图。提交后重新计算两种工况。</small>'}
   ${s.signed&&!s.day?btn('sysRestore','恢复已验收方案 · '+s.signed.day,'plain'):''}
  </div>
  ${linkBar()}
 </div>
 </div>`;
}
function diagnose(){
 const {p,s,z}=o,k=S.defect(p,s),bad=S.run(p,s.a,k);
 const options=X.seeded(p.faults.map(([name],i)=>[i+1,name]),s.seed^0xbad);
 return `<div class="ppCols">
  <div class="ppCard ppStack">
   <p>试制样板有一处与设计不符。结合两档测点读数和小字中的预期值，先判断错误在哪一级。</p>
   ${table(p,bad,'异常样板 · 仿真测量',z)}
   <small>橙色标出偏差超过 2% 且绝对差超过 0.0001 个本栏单位的读数，近似零已简化显示。</small>
   <details><summary>对照已提交的设计图</summary>${z.states.map(st=>'<h4>'+e(st.label)+'</h4><div class="ppCanvas">'+board(st.doc)+'</div>').join('')}</details>
  </div>
  <div class="ppStack">
   <div class="ppCard ppStack">
    <h3>2　定位并修复</h3><div class="rqOptions">
     ${options.map(([v,name])=>`<label class="rqOption"><input type="radio" name="sysFix" data-field="sysFix" value="${v}" ${s.pick===v?'checked':''} ${s.repair?'disabled':''}><span>${e(name)}</span></label>`).join('')}
    </div>
    ${s.seen?msg(s.repair?'已恢复设计值，验收指标全部复测通过。'+p.faults[k][3]:'修订后仍不符合原设计。按电源、输入、输出依次核对，比较哪项从第一档就开始异常。',s.repair?'ok':'bad'):''}
    ${s.repair?btn('sysPage:2','到验收记录','primary'):btn('sysFixNow','改回设计值并复测','primary',s.pick?'':'disabled')}
    ${s.repair?btn('sysNew','换一种样板故障','plain'):''}
   </div>
   ${linkBar()}
  </div>
 </div>`;
}
function designLine(p,s){return p.parts.map((t,i)=>t.id+' = '+t.opts[s.a[i]][0]).join('　')}
function handoff(){
 const {p,s,z}=o;
 return `<div class="ppCols"><div class="ppStack">
  <div class="ppCard ppStack">
   <div class="ppSplit"><h3>3　项目验收</h3><span class="ppPill">仿真已复测</span></div>
   <p>${e(designLine(p,s))}</p>
   ${msg('故障原因　'+p.faults[S.defect(p,s)][0]+'。'+p.faults[S.defect(p,s)][3])}
   ${table(p,z,'恢复设计值后的读数')}
   <label class="ppField">${e(p.review)}
    <textarea data-field="sysMemo" rows="4" maxlength="2000" placeholder="至少 10 个字，系统只检查是否填写，内容由你自己复核。">${e(s.memo)}</textarea>
   </label>
   <div id="sysNotice">${s.day?msg('✓ 已在 '+s.day+' 留存本次验收方案。','ok'):''}</div>
   <div class="ppRow">${btn('sysSign','保存验收方案','primary')+btn('sysReport','导出项目报告 TXT')+btn('sysNew','再排一个故障','plain')}</div>
   <small>保留最近一次确认的方案，同时保存当前草稿。再次验收会更新这个方案。整板考核只需仿真和复核记录。</small>
  </div>
  <details class="ppCard"><summary>核对所有指标</summary>${result(z)}</details>
 </div>
 <div class="ppStack">
  ${linkBar()}
  <div class="ppCard ppStack">
   <h4>接下来</h4>${p.id<S.list.length?btn('sysPick:'+(p.id+1),'下一块 · '+S.list[p.id].name,'subtle'):btn('lc:project:12','智能温控系统 · 综合验收','subtle')}
   ${btn('to:path:'+p.home,'查看能力路线')}
  </div>
 </div></div>`;
}
function report(){
 const {p,s,z}=o,def=S.defect(p,s);
 const logs=g().path.benches?.[p.field]||[];
 const lines=['PulseLab · 整板项目 · 仅作仿真练习',p.name+'　'+(s.day?'已确认 '+s.day:'当前草稿'),p.goal,p.guide,'',designLine(p,s),''];
 const meter=(title,r)=>{
   lines.push(title,'测点　'+p.labels.join('　'));
   p.watch.forEach((w,i)=>lines.push(w.name+'　'+r.states.map(t=>unit(t.nums[i],w.unit)).join('　')));
 };
 meter('异常样板',S.run(p,s.a,def));
 lines.push('检查到 '+p.faults[def][0],p.faults[def][3],'');
 meter('修订后',z);
 lines.push('',...z.checks.map(t=>[t.name,unit(t.x,t.unit),bounds(t),t.ok?'合格':'复查'].join('　')),'','复测记录',s.memo,'',
  '关联的实物练习（独立方案，不作为本页实测）',F.get(p.field).name+'　'+logs.filter(t=>t.done).length+' 组已记录',F.get(p.field).layout);
 downloadText(lines.join('\r\n'),'PulseLab-整板'+p.id+'-'+p.name+'-'+LabGrowth.key()+'.txt');
}
function show(){
 const {p,s,page}=o;
 const z=o.z=S.run(p,s.a);
 const all=g().path.systems;
 return `<div class="ppSplit">
   ${title('整板项目 '+p.id+' / 5　·　能力计入第 '+p.home+' 课',p.name,p.chain.join(' → '))}
   ${select('sysPick','选择项目',S.list.map(m=>[m.id,m.id+' · '+m.name+(all[m.id]?.signed?' ✓':'')]),p.id)}
  </div>
  <div class="ppRow sysSteps">${['选择参数','定位故障','验收记录'].map((txt,i)=>btn('sysPage:'+i,(i+1)+'　'+txt+([s.checked&&z.ok,s.repair,s.day][i]?' ✓':''),'','aria-pressed="'+(i===page)+'" '+(i===1&&!(s.checked&&z.ok)||i===2&&!(s.checked&&z.ok&&s.repair)?'disabled':''))).join('')}</div>
  ${[design,diagnose,handoff][page]()}`;
}
function pick(id){
 const p=S.list[id-1];if(!p)return;
 X.open('project',p.home,[p.id]);
}
function go(i){o.page=i;draw(false)}
X.register('project',{label:'整板项目',enter,show,
 input(t,k){if(k==='sysMemo'){o.s.memo=t.value;o.s.day='';X.$('sysNotice').innerHTML='';save('项目草稿已保存')}},
 change(t,k){
   if(k==='sysPick'){pick(+t.value);return}
   if(k==='sysFix'){o.s.pick=+t.value;o.s.seen=false}
   else if(/^sysPart\d+$/.test(k))S.choose(o.s,+k.slice(7),+t.value);
   else return;
   save();draw();
 },
 action(k,[v]){
   const {s,p,z}=o,def=S.defect(p,s);
   if(k==='sysPage'){go(+v);return}
   if(k==='sysPick'){pick(+v);return}
   if(k==='sysState'){o.j=+v;draw();return}
   if(k==='sysHint'){s.tip=true;assist('system',p.id,2,p.home);save();draw();return}
   if(k==='sysView'){
     if(!s.checked)assist('system',p.id,1,p.home);
     rig(z.states[o.j].doc,p.watch[0].probe,p.name+' · '+p.labels[o.j]+'。工作台使用副本，项目参数在整板页修改。');return;
   }
   if(k==='sysRun'){
     s.checked=true;s.ever||=z.ok;s.attempt++;
     record('system',p.id,z.ok,{type:'system',label:p.name+' · '+(z.checks.find(t=>!t.ok)?.name||'指标')},p.home);
     draw();X.$('sysValues')?.scrollIntoView({block:'nearest'});return;
   }
   if(k==='sysRestore'){S.restore(p,s);save();go(2);return}
   if(k==='sysFixNow'&&s.pick){
     const test=S.run(p,s.a,def===s.pick-1?-1:def);
     s.seen=true;s.repair=def===s.pick-1&&test.ok;s.debugged||=s.repair;
     record('project',p.id+'-'+def,s.repair,{type:'board',label:p.name+' · 异常测点'},p.home);
     draw();return;
   }
   if(k==='sysNew'){
     s.seed=s.seed===4294967295?1:s.seed+1;
     s.repair=false;s.pick=0;s.seen=false;s.day='';save();go(1);return;
   }
   if(k==='sysSign'){
     if(!S.sign(p,s)){X.$('sysNotice').innerHTML=msg('请先完成复测，并补足 10 个字的记录。','bad');return}
     save('整板验收方案已保留');draw();return;
   }
   if(k==='sysReport')report();
 }
});
})();
