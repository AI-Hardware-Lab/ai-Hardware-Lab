(()=>{
'use strict';
const A=LabFan,X=PulsePlus,{e,body,save,msg,html,btn,draw,g,select}=X,F=LabOpen.fmt;
let o;
const active=()=>o.s.work[o.s.side];
const names=['A','B'],faults=['温度采样','探头断线','探头短接','堵转近似'];
const ma=i=>F(Math.abs(i)<1e-8?0:i*1e3,'mA');
function enter(n,params){
 const s=A.state(g());o={s,n,confirm:'',demo:false,note:'',temp:42,fail:0};
 if(params?.grade){o.z=A.submit(g());s.page=2}
 else restore();
 save();
}
function restore(){
 const a=active();o.z=a.checked?A.evaluate(a.doc):null;
}
function edit(){
 const {s,n}=o,side=s.side,doc=active().doc||A.blank();
 X.rig(doc,'','12 V 温控风扇 · 45 ℃ 开、40 ℃ 关。检查启动电流、反接和温度探头故障。',null,{
   backText:'回到温控板',openDesk:true,title:'温控整板 · '+names[side],resetDoc:A.blank(),
   brief:A.brief.join(' ')+' 在传感与执行中找温控 MCU。把电机、NTC 和驱动都接进同一张电路。复测显示当前稿的电机电流。',
   pickProbe(raw){
     const p=A.components(raw);if(!p.motor)throw Error('接入有刷直流电机后可复测它的电流。');
     return p.motor.id+'.i';
   },
   onGuide(){A.assist(g(),1)},
   onSave(raw){A.put(g(),raw,side)},
   onGrade(){X.open('open',n,{grade:true})}
 });
}
function overview(){
 const {s}=o,a=active(),ready=a.doc?.parts.length;
 const schedule=`<div class="ppStack ppCard opSpec">
  <div class="ppOver">设计任务 · 12 V 风扇板</div>
  <div class="opNumbers">${A.brief.map((t,j)=>`<div><b>${j+1}</b><span>${e(t)}</span></div>`).join('')}</div>
  <details class="opAbout" open><summary>器件与验收条件</summary>
  <p>电源、保护与传感器各用一组。电源入口与受保护母线之间串接保险丝或 PPTC，再串单向器件。顺序可以互换。受保护母线对地电容 ≥ 4.7 μF，3.3 V 轨对地 ≥ 0.1 μF。</p>
  <p>IO 到栅极串 47～1000 Ω，栅源间 10～200 kΩ。运行灯 0.5～5 mA。IO 持续电流上限 6 mA。启动压降不超过 0.35 V，稳压器损耗不超过 150 mW。</p>
  <p>保险保持电流至少为高压运行电流的 1.25 倍，启动 12 ms 内保持导通，异常预计不超过 150 ms 动作。数值是本题要求。</p>
  <p>${e(A.scope)}</p></details>
  <details class="opAbout"><summary>可放置元件</summary><p>${e(A.options.map(k=>X.C.config[k].name).join('、'))}。</p></details>
  <div class="ppRow">${btn('fanHint','下一条提示','',s.hint>=3?'disabled':'')}${btn('fanDemo',o.demo?'收起示范':'查看示范 · 计辅助')}</div>
  ${s.hint?A.hints.slice(0,s.hint).map(t=>msg(t)).join(''):''}
 </div>`;
 const start=`<section class="ppCard ppStack opBench">
  <div class="ppTwo opPlans">${s.work.map((w,j)=>html('fanSide:'+j,`<span class="ppSplit"><b>方案 ${names[j]}</b>${w.assisted?'示范稿':w.checked?'有验收记录':'自拟方案'}</span><span>${w.doc?.parts.length?A.bom(w.doc).length+' 个器件 · '+w.doc.wires.length+' 条线':'空白画布'}</span>`,'','aria-pressed="'+(j===s.side)+'"')).join('')}</div>
  <div class="ppRow">${btn('fanBuild',ready?'继续接线 ↗':'从空白画布开始 ↗','primary')}${ready?btn('fanGrade','验收整板')+btn('fanCopy','复制到 '+names[1-s.side]):''}</div>
  ${o.confirm?msg('将替换方案 '+names[o.confirm==='copy'?1-s.side:s.side]+' 的电路和采样记录。历史成绩与笔记保留。','bad')+'<div class="ppRow">'+btn('fanAccept','确认替换','primary')+btn('fanNo','取消')+'</div>':''}
  ${ready?`${X.board(a.doc)}
  <div class="ppRow">${btn('fanView:1','手动试温度')}${btn('fanFile','导出这张电路')}${btn('fanBom','导出清单')}</div>
  <details class="opAbout"><summary>展开用料清单 · 仿真模型</summary>${A.bom(a.doc).map(([id,t,v])=>`<p><b>${e(id)}　${e(t)}</b><br>${e(v)}</p>`).join('')}</details>`:`<div class="opEmpty"><b>建议从三条路径分别画起</b><p>电源入口 → 保护 → 供电分支</p><p>NTC 分压 → ADC → 启停判断</p><p>IO → 状态灯与开关管 → 电机</p><small>在「传感与执行」找到温控 MCU、NTC 和有刷直流电机。输入电源用直流电源，其他模块由你选择。把地接到各支路。</small></div>`}
  ${o.demo?`<div class="ppStack"><h4>两种接法都可验证</h4><small>示范会记作辅助。可以打开另一种方案，比较 ADC 码的变化方向和稳压损耗。</small>${X.board(A.example())}
  <div class="ppRow">${btn('fanApply:0','放入下臂 NTC · Buck')}${btn('fanApply:1','放入上臂 NTC · LDO')}</div></div>`:''}
 </section>`;
 return `<div class="ppCols">${start}${schedule}</div>`;
}
function table(lines){
 return `<div class="fanTable" role="region" tabindex="0" aria-label="温度和电流采样记录"><table><thead><tr>${['状态','温度','ADC 码','ADC 引脚','供电','电机电流','命令'].map(t=>'<th>'+e(t)+'</th>').join('')}</tr></thead><tbody>
 ${lines.map(([temp,on,code,vdd,adc,im,f,ideal])=>`<tr class="${ideal!==undefined&&ideal!==!!on?'miss':''}"><th>${e(faults[f])}</th><td>${temp} ℃</td><td>${code}</td><td>${F(adc,'V')}</td><td>${F(vdd,'V')}</td><td>${ma(im)}</td><td>${on?'运行':'停止'}${ideal!==undefined&&ideal!==!!on?' ×':''}</td></tr>`).join('')}
 </tbody></table></div>`;
}
function experiment(){
 const {temp,fail}=o,lines=active().log,v=lines.at(-1);
 return `<section class="ppCard ppStack">
 <div class="ppSplit"><h3>带着上一次的状态进入下一次采样</h3>${btn('fanClear','冷启动并清空本组采样','',lines.length?'':'disabled')}</div>
 ${msg('先从冷机采一次 42 ℃。升至 45 ℃ 后回到 42 ℃，再降到 40 ℃。比较两次 42 ℃ 的 ADC 码和风扇命令。')}
 <div class="ppRow">
 <label class="ppField">温度 / ℃<input type="number" data-field="fanTemp" min="-10" max="85" step="0.1" value="${temp}"></label>
 ${select('fanFault','工况',faults,fail)}${btn('fanRead','采样一次','primary')}
 </div>
 <div class="ppRow">${[25,40,42,45,48].map(t=>btn('fanSet:'+t,t+' ℃')).join('')}</div>
 ${o.note?msg(o.note,'bad'):''}
 ${v?`<div class="pdStats">${[['最近温度',v[0]+' ℃'],['ADC',v[2]+' 码'],['控制端',v[1]?'运行':'停止'],['电机电流',ma(v[5])]].map(([k,value])=>'<div><small>'+e(k)+'</small><b>'+e(value)+'</b></div>').join('')}</div>${table(lines.slice().reverse())}`:''}
 <small>按最近一次命令预设电机转速为 0 或 3000 rpm，保留最近 24 次采样。每个电气窗口重新计算，堵转只读保护动作前的估计电流。修改电路后将重新采样。</small>
 <div class="ppRow">${btn('fanBuild','回到电路')}${btn('fanGrade','正式验收')}</div>
 </section>`;
}
function result(){
 const {z,s}=o;
 if(!z)return `<div class="ppCard ppStack"><p>本稿还没有验收结果，先在编辑器里接好电路。</p><div class="ppRow">${btn('fanBuild','打开电路','primary')}${btn('fanGrade','验收整板')}</div></div>`;
 const ready=z.ok&&window.LabBoard;
 return `<div class="ppStack"><section class="ppCard ppStack"><div class="ppSplit"><h3>${z.ok?'整板电路通过':'还有项目需要检查'}</h3><span class="ppPill">${z.rows.filter(t=>t.ok).length} / 15 项 · 累计 ${s.attempts} 次提交</span></div>
 <div class="ppRow">${btn('fanBuild','返回电路')}${btn('fanGrade','重新验收')}${ready?btn('to:board:120:7','为此方案布局布线 ↗','primary'):''}</div>
 ${z.errors.map(t=>msg(t,'bad')).join('')}${z.warnings.map(t=>msg(t)).join('')}
 ${z.tag?msg(z.tag):''}
 ${z.history.length?table(z.history.map(t=>[t.temp,t.on,t.code,t.vdd,t.adc,t.im,0,t.want])):''}
 </section>
 ${z.rows.length?`<section class="ppCard"><h4>检查明细 · 方案 ${names[s.side]}</h4>
 <div class="opCheck opHead"><b>指标</b><b>结果</b><b>条件</b></div>
 ${z.rows.map(t=>`<div class="opCheck ${t.ok?'':'miss'}"><b>${t.ok?'✓':'×'} ${e(t.title)}</b><span>${e(t.actual)}</span><span>${e(t.target)}</span>${t.ok?'':'<small>'+e(t.reason)+'</small>'}</div>`).join('')}</section>`:''}
 ${z.jam?msg('异常绕组按 8 Ω、零转速模拟，冷态总电流约 '+ma(z.jam.amps)+'。按冷态恒流估计动作时间 t = −τ ln[1 − (I保持/I异常)²]，τ = '+F(z.jam.rc*1e3,'ms')+'。只有超过保持电流才计算该值。实际选型应核对厂家时间电流曲线。'):''}
 <small>${e(A.scope)}</small>
 </div>`;
}
function show(picker){
 const {s,n}=o;
 return `<div class="ppStack opRoom">
 <div class="ppSplit">${picker}<div class="ppRow">${['整板设计','试温度','验收清单'].map((a,j)=>btn('fanView:'+j,a,'','aria-pressed="'+(s.page===j)+'"')).join('')}</div></div>
 <div class="ppSplit"><div><h3>12 V 温控风扇 · 方案 ${names[s.side]}</h3><small>各课共用两份整板稿，验收计入第 120 课。${s.approved?'上次通过于 '+e(s.approved)+'。':''}${s.hint?'本项目已用过辅助。':''}</small></div>${btn('to:deep:'+n,'回本课推导')}</div>
 ${s.page===0?overview():s.page===1?experiment():result()}
 <label class="ppCard ppField">整板记录 · 电路选择、异常现象和复测结论<textarea rows="3" maxlength="1800" data-field="fanMemo" placeholder="两次进入 42 ℃，哪些读数相同，哪些不同？">${e(s.memo)}</textarea></label>
 </div>`;
}

function action(k,args){
 const i=+args[0],{s}=o,a=active();
 let top=true;o.note='';
 if(k==='fanBuild'){edit();return}
 if(k==='fanView')s.page=i;
 else if(k==='fanGrade'){o.z=A.submit(g());s.page=2}
 else if(k==='fanSide'){s.side=i;restore()}
 else if(k==='fanHint'){A.assist(g(),Math.min(s.hint+1,3));top=false}
 else if(k==='fanDemo'){
   A.assist(g(),4);o.demo=!o.demo;
 }
 else if(['fanApply','fanCopy','fanAccept'].includes(k)){
   const cmd=k==='fanAccept'?o.confirm:k==='fanCopy'?'copy':i?'upper':'lower';
   if(!cmd)return;
   const j=cmd==='copy'?1-s.side:s.side;
   if(k!=='fanAccept'&&s.work[j].doc?.parts.length){o.confirm=cmd;draw(false);return}
   if(cmd==='copy')s.work[j]=structuredClone(a);
   else{A.assist(g(),4);A.put(g(),A.example(cmd==='upper',cmd==='upper'?'ldo':'buck'),j,true);s.work[j].checked=false;s.work[j].log=[]}
   s.side=j;o.demo=false;restore();
 }
 else if(k==='fanNo')o.confirm='';
 else if(k==='fanSet'){o.temp=i;top=false}
 else if(k==='fanClear'){a.log=[];top=false}
 else if(k==='fanRead'){
   top=false;
   const raw=body.querySelector('[data-field=fanTemp]').value;
   if(!raw||!Number.isFinite(+raw)||+raw< -10||+raw>85)o.note='输入 −10 到 85 ℃ 之间的温度。';
   else{
     o.temp=+raw;
     try{A.observe(g(),o.temp,['','open','short','jam'][o.fail])}catch(err){o.note=err.message}
   }
 }
 else if((k==='fanFile'||k==='fanBom')&&a.doc){
   const link=document.createElement('a'),doc=k==='fanFile';
   const data=doc?JSON.stringify(a.doc,null,2):'\ufeff'+['温控风扇用料记录　仅列仿真参数，采购前需选型','位号\t元件\t参数',...A.bom(a.doc).map(row=>row.join('\t'))].join('\n');
   link.href=URL.createObjectURL(new Blob([data],{type:doc?'application/json':'text/plain;charset=utf-8'}));
   link.download='PulseLab-温控板-'+names[s.side]+(doc?'.json':'-用料.txt');link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);return;
 }
 else return;
 o.confirm='';save();draw(!top);
}
function input(t,k){
 if(k==='fanMemo'){o.s.memo=t.value;save()}
 if(k==='fanTemp'&&t.value&&Number.isFinite(+t.value))o.temp=+t.value;
}
function change(t,k){if(k==='fanFault')o.fail=+t.value}
globalThis.LabFanUI={enter,show,action,input,change};
})();
