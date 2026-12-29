/* Simulation and physical observations have separate status and storage. */
(()=>{
'use strict';
const X=PulsePlus,{C,E,M,P,H,K,$,e,btn,html,opts,select,title,msg,board,fmt,part,byPart,draw,rig,save,record,assist,g}=X;
const F=LabField,A=LabBenchFit;
let b;
const short=(v,num=5)=>Number.isFinite(v)?String(Number(v.toPrecision(num))):'—';
const plus=v=>(v>0?'+':'')+short(v,4);
const label=k=>k==='0'?'GND':k;
const idText=id=>'实物 '+String(id).padStart(2,'0')+' · '+F.get(id).name;
const supply=l=>l.limit||20;
function selectBench(n,id,j=0){
 const item=F.get(id),state=F.state(g(),id,j),temperature=LabDrills.number(state.temp);
 const model=A.fit(id,j,state),pins=F.pinPlan(id,j,temperature);
 b={n,id,j,s:state,model,item,pins,highlight:'',wide:false};
}
function enter(n,params){
 if(params?.resume&&b&&b.n===n)return;
 const id=+params?.[0];
 selectBench(n,F.get(id)?id:F.map[n-1],+params?.[1]||0);
}
function lead(c){return c.startsWith('V')||c==='P'?'#ad4a28':c==='0'?'#2c518e':'#006f60'}
function physical(pins,active=''){
 const {rows,links,parts}=pins,x=i=>171+109*i,y=j=>77+65*j;
 const h=y(rows.length-1)+40,hot=i=>active&&i.key.split('.')[0]===active;
 return `<div class="fieldWiring">
 <svg viewBox="0 0 684 ${h}" role="img" aria-label="面包板 A 至 E 孔位接线图">
 <rect x="1" y="1" width="682" height="${h-2}" rx="13" fill="#f2f6f5" stroke="#cddedb"/>
 <g text-anchor="middle" fill="#4f6a70" font-size="15" font-weight="600">
 <text x="61" y="28">网络 / 行</text>${Array.from('ABCDE',(l,i)=>`<text x="${x(i)}" y="28">${l}</text>`).join('')}
 ${rows.map(({net,no,holes},j)=>{
   const c=lead(net),a=y(j);
   return `<g><rect x="8" y="${a-30}" width="668" height="59" fill="white" rx="9"/>
    <rect x="16" y="${a-16}" width="62" height="32" rx="8" fill="${c}"/>
    <text x="47" y="${a+5}" fill="white">${e(label(net))}</text>
    <text x="96" y="${a+5}" font-size="18">${no}</text>
    <path d="M${x(0)} ${a+10}H${x(4)}" stroke="${c}" stroke-width="3.5" opacity=".38"/>
    ${Array.from({length:5},(_,i)=>{
      const l=holes[i],c0=l?c:'#a3b6b5';
      return `<g ${l?'data-lead="'+e(l.key.split('.')[0])+'"':''}>
       ${l?`<rect x="${x(i)-51}" y="${a-26}" width="102" height="50" rx="8" fill="${hot(l)?'#ffe1a0':'transparent'}"/>
       <text x="${x(i)}" y="${a-5}" font-size="16" fill="${c}">${e(l.key)}</text>`:''}
       <circle cx="${x(i)}" cy="${a+10}" r="7.5" fill="${l?c0:'#e4edeb'}" stroke="${c0}" stroke-width="2"/>
       ${l?`<circle cx="${x(i)}" cy="${a+10}" r="2.4" fill="white"/>`:''}
       </g>`;
    }).join('')}</g>`;
 }).join('')}</g></svg></div>`;
}
function mapping(){
 const {id,j,pins:{parts,links},highlight}=b;
 return `<div class="ppStack" id="fieldMap">
  <div class="ppSplit"><h4>面包板实物接线</h4><div class="ppRow">${btn('fieldZoom',b.wide?'适应':'放大','plain')+btn('mark:','取消高亮','plain')}</div></div>
  <p class="ppFine">以每排 A～E 五孔内部连通的面包板为例，按实际数字行号接，未画出的空行跳过。同排彩线表示板内连接。元件标号后的“点”分隔引脚名。点击器件或表格行高亮端点。</p>
  <div id="fieldBoard" class="${b.wide?'wide':''}">${physical(b.pins,highlight)}</div>
  ${links.length?msg('跨排短跳线　'+links.map(a=>a.tag+' 接 '+a.a+' 与 '+a.b+'（'+label(a.net)+'）').join('，')):''}
  <div class="fieldTable">${parts.map(p=>html('mark:'+p.tag,`<span>${e(p.tag)}</span><span>${e(p.info)}${p.extra?'<small>'+e(p.extra)+'</small>':''}</span>
  <span>${p.pins.map(pt=>`<em>${e(pt.pin)} → <b>${e(pt.hole)}</b> · ${e(label(pt.net))}</em>`).join('')}</span>`,'','aria-pressed="'+(p.tag===highlight)+'"')).join('')}</div>
  <small>这是按电气连接整理的孔位表。器件请按标记认脚，转接板用短线引出，不按符号外形猜封装。先断电用通断档核对孔组。若板型不符，按网络名逐点对应，去耦器件优先紧贴芯片。</small>
 </div>`;
}
function bill(){
 const {item,id}=b;
 const content=(ids)=>`<div class="trialParts">${F.inventory(ids).map(([name,c])=>`<div><b>× ${c}</b><span>${e(name)}</span></div>`).join('')}</div>`;
 return `<details><summary>本实验合并备料</summary>${content([id])}
 <small>万用表、示波器和 ×10 探头为通用仪器。按顺序分组使用，元件不重复采购。</small></details>
 <details><summary>汇总采购 · 全部 18 个低压实验</summary>${content(F.list.map(a=>a.id))}
 <p class="ppFine">清单按每轮搭完后可拆下复用估算。每种物料取单次最大数量。另备若干短跳线、测量夹和对应的标记转接座。</p>${btn('buyText','导出采购单 TXT','subtle')}</details>`;
}
function references(keys){
 return [...new Set([...keys,'bread','dmm','scope','power'])].map(k=>{
    const [label,url]=F.refs[k];return `<a target="_blank" rel="noopener noreferrer" href="${e(url)}">${e(label)} ↗</a>`;
 }).join('');
}
const precautions='本区只接限流、隔离且允许负端接地的 5 V 直流实验电源，先断电布线。示波器地夹只接公共 GND，切勿把它夹到高边或断开仪器保护地。';
function safety(){
 const {item}=b;
 return `<div class="benchSafety"><div><b>5 V</b><span>限流 ${supply(item)} mA</span></div>
 <div><p>${e(precautions)}</p><details><summary>通电前逐项核对</summary>
 <ol><li>不用市电电路、裸电芯、电机或外接功率级。先在输出关闭时设稳压与限流，确认供电极性和公共地。若不具备指定条件，保留在仿真练习即可。</li>
 <li>换线、换件、测阻或查通断前，关闭输出并断开电源。按器件说明释放储能，用电压档确认无残压。开关只按实验指定方式切换。</li>
 <li>测电压用直流电压档，黑表笔插 COM，红表笔插 V/Ω。通用台式示波器地端通常与保护地相通，各通道地夹接同一 GND。测两点差优先用独立万用表，或对地采两路再相减。</li>
 <li>核对探头衰减、补偿、额定值和输入设置。若持续限流、读数异常或器件发热，立即断电检查。</li></ol>
 <p class="ppFine">这些限流值是本组小功率练习的起点。请以你实际仪器和器件的说明书为准。</p></details></div></div>`;
}
const valText=(v,row)=>short(v)+' '+row.unit;
function errorOf(m,text){
 const r=F.reading(m,text);
 if(!text.trim())return '<small>待实测</small>';
 if(!r)return '<span class="ppWarn">填入有效数值</span>';
 return `<div class="${r.good?'fit':'ppWarn'}">${r.good?'在练习范围内':'需要复核'}　较理论 ${plus(r.d)} ${e(m.unit)}${r.pc===null?'（零目标看绝对偏差）':' / '+plus(r.pc)+'%'}<br>较仿真 ${plus(r.ds)} ${e(m.unit)}</div>`;
}
function readingHtml(r,i){
 const {s}=b,text=s.data[i]||'';
 return `<div class="fieldReading">
  <div class="ppSplit"><h4>${i+1}　${e(r.label)}</h4><small>练习偏差　±${e(valText(r.tol,r))}</small></div>
  <p>${e(r.formula)}</p>${r.nominal==null?'':'<small>标称理论 '+e(valText(r.nominal,r))+'　→　以下按实测条件计算</small>'}
  <div class="fieldValues"><div><small>理论 / 预计</small><b>${e(valText(r.theory,r))}</b></div><div><small>模型仿真</small><b>${s.run?e(valText(r.sim,r)):'待运行'}</b></div>
   <label class="ppField">实测（${e(r.unit)}）<input type="text" data-field="actual${i}" autocomplete="off" value="${e(text)}" placeholder="自己测量后填" maxlength="34"></label></div>
  <div class="fieldDelta" id="delta${i}">${b.model.fit.errors.length?'请先核对校正条件':text.trim()&&!s.run?'运行仿真后比较':errorOf(r,text)}</div>
 </div>`;
}
function params(){
 const {s,id,j}=b;
 return '<details class="ppStack" id="fitValues"><summary>按实测元件值重算 · 可选</summary><small>只填手头的实测数值，单位见框上方。空白时用备料表标称值。这里校正对照模型，仍按原实验选料、接线和供电。</small><div class="ppRow">'+
 A.fields(id,j).map(f=>'<label class="ppField">'+e(f.k+(f.type==='dmm'?' 表内阻':'')+' · '+f.unit)+'<input data-field="fit_'+f.k+'" inputmode="decimal" value="'+e(s.parts?.[f.k]||'')+'" placeholder="'+short(f.value)+'" maxlength="24"></label>').join('')+'</div>'+
 btn('fitNom','清空元件校正值')+'</details>';
}
function fitText(){
 const {model:m,s}=b;
 if(m.fit.errors.length)return msg(m.fit.errors.join(' ')+' 下方仅列标称对照，暂不评价读数。','bad');
 const labels=m.fit.changed;
 let text=labels.length?'本次计算使用 '+labels.join('，')+'。原标称理论值保留在下方。':'当前使用 5 V 和标称元件值。';
 return msg(text+(s.run?' 已按当前条件计算。':''));
}
function summary(){
 const {model:m,s,id,j}=b;
 if(!s.run||m.fit.errors.length)return '';
 const a=m.readings.map((r,i)=>F.reading(r,s.data[i]));if(!a.every(Boolean))return '';
 const reason=A.diagnose(id,j,m,a);
 return reason?msg(reason,a.every(x=>x.good)?'ok':''):'';
}
function refreshModel(){
 const {s,id,j}=b;
 const m=b.model=A.fit(id,j,s);
 $('fitResult').innerHTML=fitText();
 $('fitReadings').innerHTML=m.readings.map(readingHtml).join('');
 $('fitSummary').innerHTML=summary();
 $('fitBoard').innerHTML=id===1&&!m.fit.changed.length?X.divider(m.d,m.watch):board(m.d,m.watch);
}
function view(){
 const {item,id,j,n,s,model:{d,watch,readings,t}}=b;
 const all=F.list.map(a=>[a.id,idText(a.id)]),current=F.map[n-1];
 return `<div class="ppSplit fieldTop">${title('实物 '+id+' / '+F.list.length+'　·　'+F.groups[item.group],item.name,item.goal)}
 ${select('lab','选择实物实验',all,id)}</div>
 <div class="ppStack">${safety()}
  <div class="ppSplit">
   <div class="ppRow">${item.tests.map((u,i)=>btn('case:'+i,(i+1)+'　'+u.title+(F.state(g(),id,i).done?' ✓':''),'','aria-pressed="'+(i===j)+'"')).join('')}</div>
   <div class="ppRow">${current!==id?btn('bench:'+current,'回到本课推荐','plain'):''}${btn('runBench',s.run?'重新仿真':'先运行仿真','primary')}${btn('realDesk','电路工作台 ↗')}</div>
  </div>
  <div class="ppCols fieldCols">
   <div class="ppStack">
    <div class="ppCard ppStack">
      <div class="ppSplit"><h3>1　核对原理</h3><span class="ppPill">${e(t.title)}</span></div>
      <div class="ppCanvas" id="fitBoard">${id===1&&!b.model.fit.changed.length?X.divider(d,watch):board(d,watch)}</div>
      ${id===8?msg('本版将仿真与清单中的 RC 统一为讲解所用的 1 kΩ。若旧记录使用 260 Ω，请保留备注并另行核对。'):''}
      ${t.notes?msg(t.notes):''}
      ${bill()}
    </div>
    <div class="ppCard ppStack">${mapping()}</div>
    <div class="ppCard ppStack">
     <h4>换成 PCB</h4><p>${e(item.layout)}</p>
     <details><summary>原厂资料与仪器指南 · 点击需联网</summary><div class="ppLinks">${references(item.refs)}</div></details>
     <div class="ppRow">${btn('to:audit','练习审图')+btn('to:project:'+LabSystem.list[item.group-1].home+':'+item.group,'整板项目')}</div>
    </div>
   </div>
   <div class="ppStack">
    <div class="ppCard ppStack">
      <h3>2　动手验证</h3><p>${e(t.steps)}</p>
      <h4>示波器起始设置</h4><p>${e(t.setup)}</p>
      <details><summary>读数偏离时先检查</summary><p>${e(item.advice)}</p></details>
    </div>
    <div class="ppCard ppStack">
     <div class="ppSplit"><h3>3　理论、仿真和实测</h3>${s.run?'<span class="ppPill">仿真已运行</span>':btn('runBench','运行本组','primary')}</div>
     ${item.temperature?`<div class="ppRow fieldTemp"><label class="ppField">实际环境温度（10～45 ℃）<input type="text" data-field="temp" value="${e(s.temp)}" placeholder="按标签温度估算" maxlength="12"></label>${btn('setTemp','按实温重算')}</div><div id="tempError" role="alert"></div>`:''}
     <label class="ppField">实测直流输入（V，可选）<input type="text" data-field="supply" value="${e(s.supply)}" maxlength="16" placeholder="供电端实测值"></label>
     ${params()}<div id="fitResult" role="status">${fitText()}</div><div class="ppStack" id="fitReadings">${readings.map(readingHtml).join('')}</div><div id="fitSummary">${summary()}</div>
     <small>实测由你填写，不从仪器自动采集。输入框填入本次读数后按实际条件重算。偏差为实测减参考，百分比按参考绝对值换算。练习范围用于查错，不代表元件规格或出厂标准。</small>
     <label class="ppField">记录现象、探头设置与复查结果<textarea rows="3" data-field="fieldLog" maxlength="1000" placeholder="例如换用短地线后，尖峰明显变小。">${e(s.log)}</textarea></label>
     <div id="fieldNotice" role="status">${s.done?msg(s.day+'　已记录一组实际测量。','ok'):''}</div>
     <div class="ppRow">${btn('logReal','确认实测记录','primary')+btn('fieldExport','导出实验记录 TXT')}</div>
    </div>
    <div class="ppCard ppStack"><h4>关联课程</h4><div class="ppRow">
    ${item.lessons.slice(0,8).map(lesson=>btn('course:'+lesson,X.name(lesson))).join('')}</div>
    <small>第 ${n} 课关联的是相同原理的低压练习。实物用料仅限本页列出的型号与工况。</small></div>
   </div>
  </div>
 </div>`;
}
function report(growth=g()){
 const text=['PulseLab　低压实验记录　'+LabGrowth.key(),'标称 5 V，实测内容由学习者填写。已提供的输入和元件读数用于理论与仿真校正。'];
 const shelf=F.shelf(growth);
 for(const a of F.list){
  if(!shelf[a.id])continue;
  for(let j=0;j<a.tests.length;j++){
   const s=shelf[a.id][j];
   if(!s.run&&!s.data.some(Boolean)&&!s.log&&!s.supply&&!Object.keys(s.parts||{}).length)continue;
   const m=A.fit(a.id,j,s),{t,readings,fit}=m;
   text.push('',idText(a.id)+'　'+t.title+'　'+(s.done?s.day+' 已确认':'未确认'),'输入实测 '+(s.supply?s.supply+' V':'未填写'));
   if(fit.changed.length)text.push('对照参数 '+fit.changed.join('，'));
   if(fit.errors.length)text.push('条件待核对，暂列标称模型。'+fit.errors.join(' '));
   for(const [i,r] of readings.entries()){
     const data=F.reading(r,s.data[i]);
     text.push(r.label+'　理论 '+valText(r.theory,r)+'　仿真 '+(s.run?valText(r.sim,r):'未运行')+'　实测 '+(data?valText(data.v,r)+'　较理论 '+plus(data.d)+' '+r.unit+'　'+(fit.errors.length?'校正条件无效':data.good?'范围内':'待复核'):'未填写'));
   }
   const complete=readings.map((r,i)=>F.reading(r,s.data[i]));if(!fit.errors.length&&complete.every(Boolean))text.push(A.diagnose(a.id,j,m,complete));
   text.push('操作 '+t.steps,'示波器 '+t.setup,'备注 '+(s.log||'—'));
  }
 }
 return text.join('\r\n');
}
function recordLog(){
 const {s,item,model}=b;
 const notes=$('fieldNotice');
 const err=text=>{notes.innerHTML=msg(text,'bad')};
 if(model.fit.errors.length)return err(model.fit.errors.join(' '));
  if(!s.run)return err('先运行本组仿真，再保存实测对照。');
 if(s.supply.trim()&&!Number.isFinite(LabDrills.number(s.supply)))return err('输入电压请只填数值。');
 if(item.temperature&&!s.temp.trim())return err('请填写独立温度计的读数并按实温重算，或者只记录趋势。');
 const data=model.readings.map((r,i)=>F.reading(r,s.data[i]));
 if(data.some(x=>!x))return err('请把当前工况的实测栏填完整。只做仿真时可以让实测栏留空，已自动保存。');
 s.done=true;s.day=LabGrowth.key();save();draw();
 const pass=data.every(x=>x.good);
 $('fieldNotice').innerHTML=msg('实测已记录。'+(pass?'各项在本练习偏差内。':'有读数待复核。'+item.advice),pass?'ok':'bad');
}
function mark(id){b.highlight=b.highlight===id?'':id;$('fieldMap').outerHTML=mapping()}
function setTemperature(){
 const {s,n,id,j}=b,v=X.body.querySelector('[data-field=temp]').value.trim();
 if(v&&!(LabDrills.number(v)>=10&&LabDrills.number(v)<=45)){$('tempError').innerHTML=msg('使用 10 到 45 ℃ 之内的温度。','bad');return false}
 if(v!==s.temp){s.done=false;s.temp=v;s.run=false;selectBench(n,id,j);save()}
 return true;
}
X.register('bench',{label:'实物实验',enter,show:view,
 hit(ev){const u=ev.target.closest('[data-lead]');if(u)mark(u.dataset.lead)},
 action(key,[arg]){
   const {n,id,j,s,model,item}=b;
   if(key==='case'||key==='bench'){selectBench(n,key==='case'?id:+arg,key==='case'?+arg:0);draw(false)}
   if(key==='mark')mark(arg);
   if(key==='fitNom'){s.parts={};s.done=false;b.model=A.fit(id,j,s);save();draw()}
   if(key==='fieldZoom'){b.wide=!b.wide;$('fieldMap').outerHTML=mapping()}
   if(key==='buyText')downloadText('PulseLab 备料单　按实验分次搭建，可复用\r\n'+F.inventory(F.list.map(a=>a.id)).map(([name,q])=>q+' × '+name).join('\r\n')+'\r\n另需万用表、示波器、×10 探头、短线与对应转接座。','PulseLab-实物备料清单.txt');
   if(['runBench','setTemp','realDesk'].includes(key)){
      if(item.temperature&&!setTemperature())return;
      if(b.model.fit.errors.length){$('fitResult').innerHTML=fitText();$('fitResult').scrollIntoView({block:'center'});return}
       s.run=true;save('已保存本组仿真进度');
      if(key==='realDesk'){
        const d=b.model;
        rig(d.d,d.readings[0].probe,d.item.name+' · '+d.t.title+'。工作台为临时仿真副本，不改实测数据。');
      }else {draw();X.body.querySelector('.fieldReading')?.scrollIntoView({block:'nearest'})}
   }
   if(key==='logReal'){
      if(item.temperature&&!setTemperature())return;
      recordLog();
   }
   if(key==='fieldExport')downloadText(report(),'PulseLab-低压实验-'+LabGrowth.key()+'.txt');
 },
 input(t,k){
   const {s,model}=b;
   if(!k)return;
   if(k==='fieldLog')s.log=t.value;
   else if(k==='supply'||k.startsWith('fit_')){if(k==='supply')s.supply=t.value;else (s.parts??={})[k.slice(4)]=t.value;s.done=false;refreshModel()}
   else if(k.startsWith('actual')){
      const i=+k.slice(6);s.data[i]=t.value;s.done=false;
      $('delta'+i).innerHTML=model.fit.errors.length?'请先核对校正条件':s.run?errorOf(model.readings[i],t.value):'运行仿真后比较';$('fitSummary').innerHTML=summary();
   }else return;
   if(!s.done)$('fieldNotice').textContent='';save();
 },
 change(t,k){if(k==='lab'){selectBench(b.n,+t.value);draw(false)}}
});
X.fieldReport=report;
})();
