/* Compare a constrained BOM over real combinations of the teaching library. */
(()=>{
'use strict';
const X=PulsePlus,S=LabStock,{e,btn,select,title,msg,draw,save,record,assist,g}=X;
const cost=v=>'¥'+(v/100).toFixed(2);
const policies=['成本最低，同价少贴件','贴件最少，同数低成本'];
let o;
const number=x=>String(Number(x.toPrecision(6)));
const limit=t=>typeof t.x==='boolean'?'必须满足':(t.lo===-Infinity?'≤ '+number(t.hi):t.hi===Infinity?'≥ '+number(t.lo):number(t.lo)+'～'+number(t.hi))+' '+t.unit;
const val=t=>typeof t.x==='boolean'?(t.x?'是':'否'):number(t.x)+' '+t.unit;
const spec=(c,withPrice=true)=>c.code+'　'+c.label+(withPrice&&c.count?'　×'+c.count+'　'+cost(c.fen*c.count):'');
const key=s=>String(s.seed);
function enter(n,args){
 const id=Number(args?.[0])||0;
 o={n,...S.get(g(),n,id),all:false};
 save();
}
function costs(s,r){
 return `<div class="ppSplit"><h4>每板用量</h4><span class="ppPill">${r.count} 处贴装</span></div>
 ${r.pick.map(c=>`<div class="ppSplit stLine"><div><b>${e(c.code)}</b> <small>${c.count} × ${cost(c.fen)}</small></div><b>${cost(c.fen*c.count)}</b></div>`).join('')}
 <div class="ppSplit"><span>物料 + 贴装</span><b>${cost(r.materials)} + ${cost(r.count*s.fee)}</b></div>
 <div class="ppTwo"><div><small>一块板</small><b class="ppMetric">${cost(r.total)}</b></div>
 <div><small>${s.lot} 块合计</small><b class="ppMetric">${cost(s.lot*r.total)}</b></div></div>`;
}
function checks(s,r){
 const seen=s.checked||s.assisted;
 return `<div class="ppCard ppStack">
  <div class="ppSplit"><h4>逐项核对</h4><small>${seen?r.tests.filter(x=>x.ok).length+' / '+r.tests.length+' 项达标':'提交后显示这组器件的计算值'}</small></div>
  <div class="stTests">${r.tests.map(t=>`<div class="stRow">
    <div><b>${e(t.name)}</b>${seen||X.mode()===0?'<small>'+e(t.note)+'</small>':''}</div>
    <span>${e(limit(t))}</span>
    ${seen?'<strong class="'+(t.ok?'stOk':'ppWarn')+'">'+(t.ok?'✓ ':'× ')+e(val(t))+'</strong>':'<span class="ppFine">未校核</span>'}
  </div>`).join('')}</div>
 </div>`;
}
function compare(s,r,u){
 const a=u.first;
 if(!a)return msg('没有满足要求的组合，检查工况。','bad');
 const change=cost(Math.abs(a.total-r.total)*s.lot);
 const note=(a.total===r.total?'相同成本':(a.total<r.total?'可省 '+change:'需多付 '+change))+'，'+(r.count===a.count?'贴装数相同。':('每板'+(r.count>a.count?'减少':'增加')+Math.abs(r.count-a.count)+' 处贴装。'));
 return `<div class="ppCard ppStack stSuggestion">
   <h4>按当前目标比较 · ${u.viable.length} / ${u.all.length} 组合合格</h4>
   <p>${u.better(r)?'已达到最优。不同组合也可能并列。':'按 '+s.lot+' 块板算，与当前选择相比，推荐方案'+note}</p>
   ${a.pick.map(c=>'<div class="stLine">'+e(spec(c))+'</div>').join('')}
   <div class="ppSplit"><b>${a.count} 处 · ${cost(a.total)} / 板</b>${u.better(r)?'':btn('stApply','试用建议','subtle')}</div>
   <details><summary>查看合格组合排序</summary>
    ${u.viable.map(z=>`<div class="ppSplit stLine"><b>${e(z.pick.map(c=>c.code).join(' ＋ '))}</b><span>${z.count} 处 · ${cost(z.total)} / 板</span></div>`).join('')}
   </details>
 </div>`;
}
function report(){
 const {n,plan:p,s,r,u}=o;
 const rows=['PulseLab 选型清单 · 仅作教学，禁止当作采购报价','第 '+X.name(n)+' 课 · '+p.name,'工况 '+(s.scenario+1)+'　'+p.task(s.scenario),p.method,
  policies[s.policy]+'，每处贴装 '+cost(s.fee)+'，共 '+s.lot+' 块','',
  ...r.pick.map((c,i)=>[p.slots[i].title,spec(c,false),'单价 '+cost(c.fen),'每板 '+c.count+' 只','总计 '+(s.lot*c.count)+' 只'].join('　')),
  '单板物料 '+cost(r.materials)+'，贴装 '+cost(r.count*s.fee)+'，总价 '+cost(r.total)+' / 板，整批 '+cost(r.total*s.lot),'',
  ...r.tests.map(t=>[t.ok?'通过':'未过',t.name,limit(t),val(t),t.note].join('　')),
  !r.ok?'仍有指标超限':u.better(r)?'达到目标最优':'指标通过，仍可优化','记录　'+s.memo];
 downloadText(rows.join('\r\n'),'PulseLab-选型清单-'+p.id+'-'+LabGrowth.key()+'.txt');
}
function show(){
 const {n,plan:p,s}=o,r=o.r=S.calc(p,s.scenario,s.choices,s.fee),u=o.u=S.survey(p,s.scenario,s.fee,s.policy);
 const win=u.better(r),source=S.refs[p.link];
 const notice=s.checked?msg(r.ok?(win?'✓ 电气指标全部通过，已达到当前优化目标。':'✓ 指标通过。试试调整组合，争取更低成本或更少贴件。'):'先改进「'+r.tests.find(t=>!t.ok).name+'」。下方有逐项计算结果。',r.ok?'ok':'bad'):'';
 const items=g().path.stock[n].items;
 return `<div class="ppSplit">
  ${title('第 '+n+' 课 · 选型工况 '+(s.scenario+1)+' / 3',p.name,'先满足电气指标，再在合格组合中比较成本和贴装数。')}
  ${select('stPlan','训练主题',S.list.map(t=>[t.id,t.id+' · '+t.name+(t.id===S.map[n-1]?' （本课推荐）':'')+(items[t.id]?.best?' ★':items[t.id]?.ever?' ✓':'')]),p.id)}
 </div>
 <div class="ppCols">
  <div class="ppStack">
   <div class="ppCard ppStack">
    <div class="ppSplit"><h4>选型要求</h4>${btn('stNext','换工况','plain')}</div>
    <p>${e(p.task(s.scenario))}</p>
    <details ${X.mode()===0?'open':''}><summary>计算方法与假设</summary><p>${e(p.method)}</p>
    ${source?'<div class="ppLinks"><a target="_blank" rel="noopener noreferrer" href="'+e(source[1])+'">'+e(source[0])+' ↗</a>（联网选读）</div>':''}</details>
    ${p.slots.map((a,j)=>`<div class="stSelect">${select('stSlot'+j,a.id+'　'+a.title,a.choices.map((c,k)=>[k,spec(c)]),s.choices[j])}
      <small>${e(spec(r.pick[j]))}</small></div>`).join('')}
    <div class="ppRow">${btn('stSubmit','校核并提交','primary')+btn('stHint','比较优化方案','subtle')+btn('stCatalogue','查看全部规格','plain')}</div>
    ${notice}${s.assisted?'<small>本工况已展开建议，提交会保留通过记录。已记入的首次表现不变。</small>':''}
    ${o.all?p.slots.map(a=>'<h4>'+e(a.id+' · '+a.title)+'</h4>'+a.choices.map(c=>'<div class="stLine">'+e(spec(c))+'</div>').join('')).join(''):''}
   </div>
   ${checks(s,r)}
  </div>
  <div class="ppStack">
   <div class="ppCard ppStack">
    ${select('stPolicy','优化目标',policies,s.policy)}
    <div class="ppTwo break">${select('stLot','板数',[1,10,100,1000].map(q=>[q,q+' 块']),s.lot)+select('stFee','单处贴装费（分）',[0,1,3,5,10,20].map(q=>[q,q+' 分']),s.fee)}</div>
    ${costs(s,r)}
    <small>虚构的教学规格与单价。仅计本题列出的物料组，按封装计贴装费，未计 PCB、损耗与其他固定成本。</small>
   </div>
   ${s.assisted?compare(s,r,u):''}
   <div class="ppCard ppStack">
    <label class="ppField">为什么这样选？<textarea rows="2" data-field="stMemo" maxlength="500" placeholder="写下最关键的指标和舍弃的方案。">${e(s.memo)}</textarea></label>
    <div class="ppRow">${btn('stExport','导出选型清单 TXT','',s.checked?'':'disabled')+btn('to:audit:'+n+':pcb','审查布局')+btn('to:project','整板项目')}</div>
    ${s.checked?'':'<small>提交校核后可以导出当前清单。</small>'}
   </div>
  </div>
 </div>`;
}
function hint(){
 const {s}=o;if(!s.assisted){
    assist('bom',key(s),3);s.assisted=true;save();
 }
}
X.register('bom',{label:'选型与 BOM',enter,show,
 input(t,k){if(k==='stMemo'){o.s.memo=t.value;save()}},
 change(t,k){
   const {s,n}=o;
   if(k==='stPlan'){enter(n,[+t.value]);draw(false);return}
   if(/^stSlot\d$/.test(k)){s.choices[+k.slice(6)]=+t.value;s.checked=false}
   else if(k==='stPolicy'){s.policy=+t.value;s.checked=false}
   else if(k==='stFee'){s.fee=+t.value;s.checked=false}
   else if(k==='stLot')s.lot=+t.value;
   else return;
   save();draw();
 },
 action(k){
   const {plan,s,r,n,u}=o;
   if(k==='stNext'){S.get(g(),n,plan.id,true);enter(n,[plan.id]);draw(false);return}
   if(k==='stCatalogue')o.all=!o.all;
   if(k==='stSubmit'){
      const win=u.better(r);
      s.checked=true;s.ever||=r.ok;s.best||=win;
      const error={type:'rating',label:plan.name+' · '+(r.tests.find(t=>!t.ok)?.name||'器件约束')};
      record('bom',key(s),r.ok,error);
      if(r.ok){
        if(s.assisted)assist('optimize',key(s),3,n,false);
        record('optimize',key(s),win,{type:'cost',label:plan.name+' · 成本与数量'});
      }
   }
   if(k==='stHint')hint();
   if(k==='stApply'){
      hint();s.choices=u.first.indices.slice();s.checked=false;save();draw(false);return;
   }
   if(k==='stExport'){if(s.checked)report();return}
   draw();
   if(k==='stHint')X.body.querySelector('.stSuggestion')?.scrollIntoView({block:'nearest'});
 }
});
})();
