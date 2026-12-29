/* Performance-based design from an empty canvas. */
(()=>{
'use strict';
const X=PulsePlus,{body,btn,html,msg,e,select,draw,g,save}=X,A=LabOpen,C=CircuitDoc;
const letters=['A','B'];
let o;
function chooseProject(id){
 return select('opProject','选设计任务 · 跳到对应课程',A.list.map(a=>[a.id,a.id+'　'+a.title]),id);
}
function enter(n,params){
 if(A.item(n).id===8){
   o={n,fan:true};LabFanUI.enter(n,params);return;
 }
 const s=A.state(g(),n),q=A.question(n,s);
 o={s,q,n,hint:0,fan:false,message:'',confirm:'',destination:params?.grade?'#opResults':'',rows:[]};
 if(params?.grade)o.rows[s.side]=A.submit(g(),n);
 update();save();
}
function update(){
 const {s,q,rows}=o;
 for(const [j,a] of s.work.entries())if(!rows[j]&&a.results&&a.doc)rows[j]=A.evaluate(q,a.doc,a.port);
}
function step(label,num,text){
 return `<div class="opStep"><span>${num}</span><div><b>${e(label)}</b><p>${e(text)}</p></div></div>`;
}
function ports(doc,q,a){
 const b=A.bindings(q,doc,a.port);
 const ids=parts=>parts.map(p=>[p.id,p.id+' · '+C.config[p.type].name+(p.type==='dc'?' '+A.fmt(p.value,'V'):'')]);
 const field=(key,title,xs,v)=>select('op-'+key,title,[['','请选择'],...xs],v);
 return `<div class="ppStack opBindings">
  <h4>指定验收端口</h4>
  <div class="ppTwo break">
  ${field('rail','主电源 '+q.rail+' V',ids(b.sources),b.rail)}
  ${q.control?field('ctrl',(q.id===6?'信号源 ':'控制源 ')+q.control+' V',ids(b.sources),b.ctrl):''}
  ${q.chip?field('chip','考察元件',ids(b.device),b.chip):''}
  ${q.port?field('out',q.port+' · 对地',b.opts,b.out):''}
  ${b.loads.length?select('op-load','测试负载', [['-','夹具另接负载'],...b.loads.map(p=>[p.id,'替换 '+p.id+' · '+C.fmt(p.value,'Ω')])],b.load):''}
  </div>
  ${q.port?`<small>${e(b.opts.find(([id])=>id===b.out)?.[1]||'若没有识别到输出，请选择器件引脚所在的网络。')}。${b.loads.length?'指定替换后，这只电阻只作为临时负载，验收时按工况更换。未指定则保留原元件。':''}</small>`:''}
 </div>`;
}
function brief(){
 const {q,s}=o,art=A.example(q),j=s.variant;
 const names=q.allowed.map(t=>C.config[t].name).join('、');
 return `<section class="ppCard ppStack opSpec">
 <div class="ppSplit"><div class="ppOver">任务指标　${j+1} / 3</div><div class="ppRow">${[0,1,2].map(i=>btn('opVariant:'+i,'第 '+(i+1)+' 组'+(s.passed&(1<<i)?' ✓':''),'','aria-pressed="'+(i===j)+'"')).join('')}</div></div>
 <div class="opNumbers">${q.limits.map((t,i)=>`<div><b>${i+1}</b><span>${e(t)}</span></div>`).join('')}</div>
 <small>${s.helped&(1<<j)?'本组看过提示或示范。':'本组尚未使用辅助。'} 更换指标会保留两份电路，请按新条件调参后重新验收。</small>
 <details class="opAbout"><summary>夹具与可用器件</summary>
 <p>${e(names)}。</p>
 <p>标好地与电源。夹具在临时副本上测量，按题意改变源、负载和器件模型，原稿保持原样。电压表正端可用于标记输出，也可以回到本页指定。</p>
 ${q.model?'<p>'+e(q.model)+'</p>':''}
 <p>最多 42 个器件、110 条线。数值来自教学模型，未计入封装、热耦合和 PCB 寄生。</p>
 </details>
 <div class="ppRow">${btn('opHint','给我一点提示','',o.hint>=2?'disabled':'')}${btn('opExample',o.hint===3?'收起示范':'查看示范 · 计辅助')}</div>
 ${o.hint?msg(q.hints.slice(0,Math.min(o.hint,2)).join(' ')):''}
 ${o.hint===3?`<div class="ppStack"><b>一种可行方案</b>${X.board(art.doc)}<p>${e(art.explanation)}</p>${btn('opUse','把示范放入当前方案')}</div>`:''}
 </section>`;
}
function compare(){
 const {s,rows}=o;
 return `<div class="ppTwo opPlans">${s.work.map(({doc,example},i)=>{
   const a=rows[i],summary=!doc?.parts.length?'空白画布':a?a.ok?'已通过':a.error?'检查端口':'待调参数':'待验收';
   return html('opSide:'+i,`<span class="ppSplit"><strong>方案 ${letters[i]}</strong><span>${example?'示范 · ':''}${summary}</span></span><span>${a?.metric?e(a.metric.join('　')):doc?.parts.length?doc.parts.length+' 件 · '+doc.wires.length+' 条线':'从零开始'}</span>`,'','aria-pressed="'+(s.side===i)+'"');
 }).join('')}</div>`;
}
function bench(){
 const {q,s}=o,work=s.work[s.side],d=work.doc,ready=!!d?.parts.length;
 const show=ready?X.board(d):`<div class="opEmpty">
 ${step('画布上从零放件','01','电源负端接公共地。可用元件见任务指标。')}
 ${step('定义接口','02',q.port?'可把电压表正端接到测点，负端接地。返回后可改选输出网络。':'接入要检查的 LED。可在画布选电流通道看读数。')}
 ${step('提交验收','03','夹具自动换工况，逐项列出读数与目标。可以保留两个方案进行比较。')}
 </div>`;
 const copyName=letters[1-s.side];
 const replace=o.confirm;
 return `<section class="ppCard ppStack opBench">
 ${compare()}
 <div class="ppSplit">
 <div class="ppRow">${btn('opBuild',ready?'继续画电路 ↗':'打开空白画布 ↗','primary')}
 ${btn('opGrade','验收方案 '+letters[s.side],'',ready?'':'disabled')}</div>
 ${ready?btn('opCopy','复制到 '+copyName):''}
 </div>
 ${replace?msg('将替换方案 '+(replace==='copy'?copyName:letters[s.side])+' 当前的电路。其他方案、笔记和通过记录保持不变。','bad')+'<div class="ppRow">'+btn('opReplace','确认替换','primary')+btn('opCancel','取消')+'</div>':''}
 ${o.message?msg(o.message):''}
 ${show}
 ${ready?ports(d,q,work):''}
 ${ready?`<div class="ppSplit"><small>任务会按上面选择的端口验收，自动识别的端口也请核对。</small>${btn('opGradeBottom','按这些端口验收','primary')}</div>`:''}
 </section>`;
}
function synced(z){return z?.series&&z.traces.length===4}
function sampleAt(z){
 const i=Math.min(z.traces[0].points.length-1,z.index??15);
 const [[us,gate],[,volts],[,amps],[,ac]]=z.traces.map(t=>t.points[i]);
 const on=o.q.id===10?gate< -2:gate>2;
 const el=body.querySelector('.opSample');
 if(!el)return;
 el.innerHTML=`<b>${A.fmt(us,'μs')} · ${on?'开通段':'关断段'}</b><span>VGS　${A.fmt(gate,'V')}</span><span>电感　${A.fmt(volts,'V')} / ${A.fmt(amps,'A')}</span><span>输出相对平均值　${A.fmt(ac,'mV')}</span>`;
 body.querySelectorAll('.opPlot svg').forEach(svg=>{
    const index=svg.querySelector('.opFlag'),{x,y}=svg.querySelector('.opCurve').points[i];
    index.setAttribute('transform','translate('+x+' 0)');
    index.querySelector('circle').setAttribute('cy',String(y));
 });
}
function tie(z){
 if(!synced(z))return '';
 return `<div class="opScope"><label><b>同步游标</b><input type="range" min="0" max="${z.traces[0].points.length-1}" step="1" value="${z.index??15}" data-field="opIndex"></label>
 <div class="opSample" aria-live="polite"></div><small>拖动滑块或点下方任一波形，同时查看四个量。比较开通与关断时电感电压的符号和电流变化方向。</small></div>`;
}
function seek(t,ev){
 const svg=t.closest?.('.opPlot svg'),z=o.rows?.[o.s.side];
 if(!svg||!synced(z))return;
 const x=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
 const points=svg.querySelector('.opCurve').points;
 let i=0;for(let j=1;j<points.length;j++)if(Math.abs(points[j].x-x)<Math.abs(points[i].x-x))i=j;
 z.index=i;body.querySelector('[data-field=opIndex]').value=i;sampleAt(z);
}
function plot({title,unit,points}){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),lo=Math.min(...xs),hi=Math.max(...xs),bot=Math.min(0,...ys),top=Math.max(bot===0?1e-12:0,...ys);
 const x=v=>55+324*(v-lo)/(hi-lo||1),y=v=>161-131*(v-bot)/(top-bot);
 const t=(x,y,s,dir='middle')=>`<text x="${x}" y="${y}" text-anchor="${dir}" fill="#4b6568" font-size="12">${e(s)}</text>`;
 return `<div class="opPlot"><b>${e(title)}</b><small>${e(unit)}</small><svg viewBox="0 0 412 189" role="img" aria-label="${e(title+'，'+unit)}">
 ${[0,.5,1].map(k=>`<path d="M55 ${161-131*k}H379" stroke="#d0e0dc"/>`+t(48,165-131*k,LabDrills.fmt(bot+k*(top-bot),3),'end')+t(55+324*k,181,LabDrills.fmt(lo+k*(hi-lo),3))).join('')}
 <path d="M55 30V161H379" fill="none" stroke="#8faba8"/>
 <polyline class="opCurve" points="${points.map(p=>x(p[0])+','+y(p[1])).join(' ')}" fill="none" stroke="#08786c" stroke-width="2.8"/>
 ${points.length===129?'<g class="opFlag"><path d="M0 30V161" stroke="#ba5414" stroke-width="1.4" stroke-dasharray="4 3"/><circle r="4" fill="#d26b24" stroke="white" stroke-width="1.5"/></g>':''}
 ${points.length>12?'':points.map(p=>`<circle cx="${x(p[0])}" cy="${y(p[1])}" r="4" fill="#097668"><title>${e(p.map(v=>A.fmt(v)).join(' / '))}</title></circle>`).join('')}
 </svg></div>`;
}
function report(){
 const {s,rows}=o,z=rows[s.side];if(!z)return '';
 const total=z.rows.reduce((a,r)=>a+r.checks.length,0),pass=z.rows.reduce((a,r)=>a+r.checks.filter(t=>t.ok).length,0);
 const first=z.rows.flatMap(r=>r.checks).find(a=>!a.ok);
 const d=z.error?z.error:z.ok?'所有规定工况均满足要求。试着保留这份设计，改一项参数做第二方案。':'先看偏离目标的那一项。'+(first?.help||'');
 const tip=z.error?'请检查器件、地与端口定义。':'测试节点　'+z.tag;
 return `<section class="ppCard ppStack" id="opResults">
 <div class="ppSplit"><h3>方案 ${letters[s.side]}　${z.ok?'通过':z.wired?'需要调整':'检查电路'}</h3><span class="ppPill">${pass} / ${total} 项 · 累计提交 ${s.tries} 次</span></div>
 ${msg(d,z.ok?'ok':'bad')}
 <small>${e(tip)}　${s.helped&(1<<s.variant)?'本组已使用辅助。':'只有独立首答通过才计入独立表现。'}</small>
 ${z.summary?.map(s=>'<p class="ppFine">'+e(s)+'</p>').join('')||''}
 ${tie(z)}
 ${z.traces.length?`<div class="ppTwo break">${z.traces.map(plot).join('')}</div>`:''}
 ${z.rows.map((r,j)=>`<details class="opRow" ${!r.ok||!j?'open':''}><summary><span class="${r.ok?'good':'bad'}">${r.ok?'通过':'待查'}</span>${e(r.caption)}</summary>
 <div class="opCheck opHead"><span>检查项</span><span>仿真读数</span><span>目标</span></div>
 ${r.checks.map(c=>`<div class="opCheck ${c.ok?'':'miss'}"><b>${c.ok?'✓':'×'} ${e(c.label)}</b><span>${e(c.value)}</span><span>${e(c.target)}</span>${c.ok?'':'<small>'+e(c.help)+'</small>'}</div>`).join('')}</details>`).join('')}
 <div class="ppRow">${btn('opBuild','回到电路','primary')}${btn('opJump','回到指标')}${btn('opDump','导出验收记录')}</div>
 </section>`;
}
function show(){
 if(o.fan)return LabFanUI.show(chooseProject(8));
 const {n,s,q}=o;
 return `<div class="ppStack opRoom">
 <div class="ppSplit" id="opHead">${chooseProject(q.id)}<div class="ppRow">${btn('tab:deep','本课推导')}${btn('tab:inside','器件机理')}${btn('tab:product','对应产品')}</div></div>
 <div class="ppSplit"><div><h3>${e(q.title)}</h3><p>${e(q.goal)}</p></div>${o.rows[s.side]?btn('opShow','看上次结果 ↓'):''}</div>
 <div class="ppCols">${bench()}${brief()}</div>
 ${report()}
 <div class="ppCard ppStack"><label class="ppField">第 ${n} 课 · 设计记录<textarea data-field="opText" rows="4" maxlength="1600" placeholder="记录你的取值依据、最坏工况和下一次修改。">${e(s.notes)}</textarea></label></div>
 </div>`;
}

function editor(){
 const {n,s,q}=o,a=s.work[s.side],doc=a.doc||A.blank(q),key=letters[s.side];
 const info='方案 '+key+'　'+q.title+'。'+q.limits[0];
 const brief=q.limits.slice(1).join(' ')+' 复测用于查看当前电路，点验收设计会切回指标页并自动变化工况。';
 X.rig(doc,'',info,null,{openDesk:true,title:q.title,brief,resetDoc:A.blank(q),backText:'回到方案 '+key,
   pickProbe(current){
     const z=A.bindings(q,current,a.port),vm=current.parts.find(p=>p.type==='voltmeter');
     if(!current.parts.length)throw Error('还是空画布，请先画电路。');
     if(q.id===2&&z.chip)return z.chip+'.i';
     if(vm)return vm.id+'.v';
     if(z.chip)return z.chip+'.v';
     if(z.rail)return z.rail+'.i';
     throw Error('放入电压表，再复测当前读数。');
   },
   onGuide(){A.assist(g(),n,1)},
   onSave(current){A.put(g(),n,current,s.side)},
   onGrade(){X.open('open',n,{grade:true})}
 });
}
function resultText(){
 const {s,q,n,rows}=o,side=s.side,a=s.work[side],z=rows[side],p=A.bindings(q,a.doc,a.port);
 const report=['PulseLab　从零设计','第 '+n+' 课 · '+q.title+' · 第 '+(q.variant+1)+' 组 · 方案 '+letters[side],...q.limits,'','电源 '+p.rail+'　输入 '+(p.ctrl||'—')+'　输出 '+(z.tag||'—')+'　测试负载 '+(p.load==='-'?'另接':p.load),
   z.ok?'本组验收通过':'需要复查',(s.helped&(1<<s.variant))?'使用过提示或示范':'未使用内置提示或示范',z.error||'',...(z.summary||[])];
 for(const r of z.rows){
    report.push('','【'+r.caption+'】');
    for(const c of r.checks)report.push((c.ok?'✓ ':'× ')+c.label+'　'+c.value+'　目标 '+c.target+(c.ok?'':'　'+c.help));
 }
 report.push('','元件与端口');
 for(const p of a.doc.parts)report.push(p.id+'　'+C.config[p.type].name+'　'+Object.entries(p).filter(([k])=>!['id','type','rot','x','y'].includes(k)).map(([k,v])=>k+'='+v).join('　'));
 for(const r of LabEngineering.nets(a.doc))report.push((r.ground?'地':'节点')+'　'+r.refs.join('　'));
 report.push('','数值按教学模型计算，元件清单使用基本单位。','设计记录',s.notes);
 return report.join('\n');
}
function move(key){
 const target=body.querySelector(key);
 if(target)body.scrollTop+=target.getBoundingClientRect().top-body.getBoundingClientRect().top-18;
}
function action(k,args,b){
 if(o.fan)return LabFanUI.action(k,args,b);
 const {q,n,s,rows}=o,j=+args[0],i=s.side;
 let section='';
 o.message='';
 if(k==='opBuild'){editor();return}
 if(k==='opSide'){s.side=j}
 else if(k==='opVariant'){
   if(j===s.variant)return;
   s.variant=j;o.q=A.question(n,s);o.hint=0;o.rows=[];
   s.work.forEach(a=>a.results=false);
   o.message='已切换指标。两份电路都还在。';
 }
 else if(k==='opGrade'||k==='opGradeBottom'){
    o.rows[i]=A.submit(g(),n);section='#opResults';
 }
 else if(k==='opHint'){o.hint=Math.min(o.hint+1,2);A.assist(g(),n,o.hint)}
 else if(k==='opExample'){
    o.hint=o.hint===3?2:3;A.assist(g(),n,3);
 }
 else if(k==='opShow'||k==='opJump'){move(k==='opShow'?'#opResults':'#opHead');return}
 else if(k==='opCopy'||k==='opUse'||k==='opReplace'){
    const how=k==='opReplace'?o.confirm:k==='opUse'?'example':'copy';
    const dest=how==='copy'?1-i:i;
    if(!how)return;
    if(k!=='opReplace'&&s.work[dest].doc?.parts.length){o.confirm=how;draw();move('.opBench');return}
    if(how==='copy'){
       s.work[dest]=structuredClone(s.work[i]);s.work[dest].results=false;
       o.message='副本已就绪。改动不影响原方案。';
    }else{
       A.assist(g(),n,3);
       A.put(g(),n,A.example(q).doc,dest,true);o.message='已放入示范，尝试改成另一套也能满足指标的取值。';
    }
    s.side=dest;rows[dest]=null;section='.opBench';
 }
 else if(k==='opDump'){
    const url=URL.createObjectURL(new Blob(['\ufeff',resultText()],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.download='PulseLab-'+n+'-'+q.title+'-'+letters[i]+'.txt';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);return;
 }
 else if(k!=='opCancel')return;
 o.confirm='';save();draw();if(section)move(section);
}
function input(t,k,ev){
 if(o.fan)return LabFanUI.input?.(t,k,ev);
 if(k==='opIndex'){const z=o.rows[o.s.side];if(synced(z)){z.index=+t.value;sampleAt(z)}return}
 if(k==='opText'){o.s.notes=t.value;save()}
}
function change(t,k,ev){
 if(k==='opProject'){X.open('open',A.list[+t.value-1].lesson);return}
 if(o.fan)return LabFanUI.change?.(t,k,ev);
 if(!k?.startsWith('op-'))return;
 const {s,rows}=o,key=k.slice(3),a=s.work[s.side],ids=a.doc.parts.filter(p=>p.type==='dc').map(p=>p.id);
 a.port[key]=t.value;
 if(key==='out')a.port.load='';
 if(['rail','ctrl'].includes(key)&&ids.length===2)a.port[key==='rail'?'ctrl':'rail']=ids.find(id=>id!==t.value)||'';
 a.results=false;rows[s.side]=null;o.confirm='';o.message='端口已更新，请重新验收。';
 save();draw();
}
X.register('open',{label:'从零设计',enter,show,action,input,change,
 mount(){if(o.fan)return LabFanUI.mount?.();const z=o.rows[o.s.side];if(synced(z))sampleAt(z);if(o.destination){const dest=o.destination;o.destination='';queueMicrotask(()=>{if(X.active()==='open')move(dest)})}},
 exit(){if(o?.fan)LabFanUI.exit?.()},
 pointerdown(t,k,ev){if(o?.fan)LabFanUI.pointerdown?.(t,k,ev);else seek(t,ev)},
 keydown(t,k,ev){if(o?.fan)LabFanUI.keydown?.(t,k,ev)}
});
})();
