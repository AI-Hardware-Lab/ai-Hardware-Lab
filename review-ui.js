/* Select a revision, inspect it, then compare the drawing and retest. */
(()=>{
'use strict';
const X=PulsePlus,{C,E,M,P,H,K,$,e,btn,html,opts,select,title,msg,board,fmt,part,byPart,draw,rig,save,record,assist,g}=X;
const R=LabReview,B=LabPCB;
let o;
const methods=[['schematic','原理图审查'],['pcb','PCB 审查']];
function enter(n,params){
 const method=methods.some(([key])=>key===params?.[0])?params[0]:params?.resume&&o?.n===n?o.method:'schematic';
 let state=R.record(g(),method,n,B.map[n-1]);
 const boardId=+params?.[1];
 if(method==='pcb'&&B.items[boardId-1]&&boardId!==state.variant)state=R.record(g(),method,n,boardId,true);
 o={n,method,state,after:state.pass,model:method==='schematic'?R.setup(n,state.seed):method==='pcb'?B.items[(state.variant||B.map[n-1])-1]:null};
 if(!o.model&&method==='pcb')o.model=B.items[B.map[n-1]-1];
 save();
}
function swapPage(key){enter(o.n,[key]);draw(false)}
function choose(i,options){
 const s=o.state;
 return `<div class="rqOptions">${options.map(([id,label])=>`<label class="rqOption"><input type="radio" name="rev${i}" data-field="rev${i}" value="${e(id)}" ${s.selected[i]===String(id)?'checked':''} ${s.pass?'disabled':''}><span>${e(label)}</span></label>`).join('')}</div>`;
}
const comment=()=>`<label class="ppField">记录问题和复测计划<textarea rows="3" maxlength="500" data-field="revMemo">${e(o.state.memo)}</textarea></label>`;
function showScheme(){
 const {state:s,model:m,n,after}=o,orig=m.original,copy=after?orig:m.faulty;
 const val=m.check(s.selected[0],s.selected[1]);
 const req=LabGrade.getTarget(m.k);
 return `<div class="ppCols">
 <div class="ppStack">
  <div class="ppCard ppStack">
   <div class="ppSplit"><h3>${after?'修订后原理图':'原理图送审稿'}</h3>${s.pass?btn('toggleRev',after?'看原稿':'看修订图','subtle'):'<span class="ppPill">两处需改动</span>'}</div>
   <p>图中有一条漏接线、另一处配置与定版清单不符。审查后先补线，再恢复参数，按本课指标复测。</p>
   <div class="ppCanvas">${board(copy,[m.lead.split(':')[0]])}</div>
   ${msg('应满足 '+req.label+' 约为 '+LabMeter.format(req)+'。'+(s.pass?'实测 '+LabMeter.format(val.result.actual)+'。'+m.reason+'另已修复断点。':'下方表格列出全部元件配置。'),s.pass?'ok':'')}
   ${s.pass?btn('checkDesk','打开修订稿复测 ↗'):''}
  </div>
  <div class="ppCard ppStack">
   <h4>送审稿 · 元件设置</h4>
   <div class="trialParts">${m.cards.map(([id,type,desc,normal])=>`<div><b>${e(id)} · ${e(type)}</b><span class="${s.pass&&id===m.part?'ppWarn':''}">${e(desc)}${s.pass&&id===m.part?' → '+e(normal):''}</span></div>`).join('')}</div>
   <details><summary>打开定版清单，核对标称值</summary>
    <div class="trialParts">${m.cards.map(([id,type,desc,normal])=>`<div><b>${e(id)}</b><span>${e(normal)}</span></div>`).join('')}</div></details>
  </div>
 </div>
 <div class="ppStack">
  <div class="ppCard ppStack">
    <h3>1　检查断点</h3><p>${e(R.tag(orig,m.lead))} 所在的网络还应接到哪里？</p>
    ${choose(0,m.options.map(key=>[key,R.tag(orig,key)]))}
    ${s.checked?msg(val.net?'连线判断正确。':'再沿着供电或信号路径，找出缺少返回通路的端子。',val.net?'ok':'bad'):''}
    <h3>2　核对配置</h3><p>与定版清单相比，哪个元件需要改回原参数？</p>
    ${select('rev1','选择位号',[['','点击选择'],...m.choices.map(id=>[id,id+' · '+C.config[E.at(orig,id).type].name])],s.selected[1],s.pass?'disabled':'')}
    ${s.checked?msg(val.component?'配置判断正确。':'还有一项参数不符，比较设置和定版清单。',val.component?'ok':'bad'):''}
    <div role="status" id="revErr"></div>
    ${s.pass?msg('✓ 通过接线和实测检查。','ok')+btn('revPage:pcb','进入 PCB 审查','primary'):btn('approve','应用修订并复测','primary')}
    ${X.mode()===2||s.pass?'':btn('rHint','查看接线提示','plain')}
    ${g().path?.course?.[n]?.tasks?.check?.token===String(s.seed)&&g().path.course[n].tasks.check.help?msg(m.k.hint):''}
  </div>
  <div class="ppCard ppStack">${comment()}${btn('revNew','重新审查')}</div>
 </div></div>`;
}
function showPcb(){
 const {state:s,model:m,n,after}=o,{mix}=LabAssess.rng(s.seed);
 const labels=m.points.map(t=>t[2]),candidates=mix([m.good,...m.alts]);
 const [spot,act]=s.selected;
 const target=(m.id-1)%3,fix=candidates.indexOf(m.good),source=B.refs[m.src];
 const ok=spot!==''&&+spot===target,solve=act!==''&&+act===fix;
 o.answers={ok,solve};
 const tips=LabCards.list[n-1];
 return `<div class="ppCols">
  <div class="ppStack">
   <div class="ppCard ppStack">
    <div class="ppSplit"><h3>${e(m.title)}</h3>${s.pass?btn('toggleRev',after?'看送审图':'看改后图','subtle'):'<span class="ppPill">双层板 · 局部放大</span>'}</div>
    <p>${e(m.request)}</p>
    ${B.draw(m,after,spot===''?-1:+spot)}
    <div class="ppSplit"><small>${after?'建议修订图':'点击 A、B、C 圈选审查区域'} · 路径用不同颜色区分</small><small>局部示意，省略无关连线，不按比例</small></div>
    ${s.pass?msg(m.why,'ok')+msg('复测　'+m.review):''}
    ${select('revBoard','选择审查案例',B.items.map(t=>[t.id,t.id+' · '+t.title+((t.id===m.id?s.ever:s.other?.[t.id]?.ever)?' ✓':'')]),m.id)}
    ${m.id!==B.map[n-1]?btn('revDefault','回本课推荐图','plain'):''}
   </div>
   <details class="ppCard"><summary>回到本课两层板 · ${e(X.name(n))}</summary><p>${e(tips.pcb)}</p><div class="ppLinks"><a href="${e(source[1])}" target="_blank" rel="noopener noreferrer">${e(source[0])} ↗</a></div></details>
  </div>
  <div class="ppStack">
   <div class="ppCard ppStack">
    <h4>1　先定位最相关的区域</h4>${choose(0,labels.map((text,j)=>[j,'ABC'[j]+' · '+text]))}
    <h4>2　选择整改方案</h4>${choose(1,candidates.map((v,i)=>[i,v]))}
    <div id="revErr"></div>
    ${s.pass?msg('✓ 可以对照修改前和修改后的布局。','ok')+btn('revNext','下一张 PCB','primary'):btn('approve','检查审图结论','primary')}
    ${s.checked&&!s.pass?msg((ok?'区域判断正确。':'再检查问题指向哪部分或哪条路径。')+(solve?'改法可行。':'当前改法未解决主要风险。'),'bad'):''}
   </div>
   <div class="ppCard ppStack">${comment()}${btn('revNew','重做这张图')}</div>
  </div>
 </div>`;
}
function show(){
 const {n,method}=o;
 return `<div class="ppSplit">${title(X.name(n),'工程审查')}<div class="ppRow">
 ${methods.map(([v,k])=>btn('revPage:'+v,k,'','aria-pressed="'+(method===v)+'"')).join('')+btn('to:bom','选型与 BOM')}</div></div>`+
 (method==='pcb'?showPcb():showScheme());
}
function newSheet(variant){
 R.record(g(),o.method,o.n,variant,true);save();swapPage(o.method);
}
function selectAnswer(i,v){
 if(o.state.pass)return;
 o.state.selected[i]=String(v);o.state.checked=false;save();draw();
}
X.register('audit',{label:'工程审查',enter,show,
 input(t,k){if(k==='revMemo'){o.state.memo=t.value;save()}},
 change(t,k){if(/^rev[01]$/.test(k))selectAnswer(+k[3],t.value);else if(k==='revBoard')newSheet(+t.value)},
 hit(ev){const b=ev.target.closest('[data-region]');if(b&&o.method==='pcb')selectAnswer(0,b.dataset.region)},
 action(key,[a]){
   const {method,state:s,n,model:m}=o;
   if(key==='revPage')swapPage(a);
   if(key==='revDefault')newSheet(B.map[n-1]);
   if(key==='revNext')newSheet(m.id%B.items.length+1);
   if(key==='revNew')newSheet(m.id||B.map[n-1]);
   if(key==='toggleRev'){o.after=!o.after;draw()}
   if(key==='checkDesk')rig(m.original,m.k.probe,'原理图改正后，重新测量工作点。');
   if(key==='rHint'){assist('check',s.seed,1);draw()}
   if(key==='approve'){
      if(!s.selected[0]||!s.selected[1]){$('revErr').innerHTML=msg('请完成两项审查再提交。','bad');return}
      const pcb=method==='pcb',ok=pcb?o.answers.ok&&o.answers.solve:m.check(...s.selected).ok;
      o.after=s.pass=ok;s.ever||=ok;s.checked=true;
      record(pcb?'pcb':'check',s.seed,ok,pcb?{type:'layout',label:'PCB 布局与回流'}:{type:'drawing',label:'原理图连接和配置'});
      draw(ok?false:true);
   }
 }
});
})();
