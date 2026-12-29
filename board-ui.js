/* Touch and mouse use the same editor. Every control also has a point-and-click
   alternative, including pin-to-pin connections through the net list. */
(()=>{
'use strict';
const X=PulsePlus,{e,html,btn,save,body,g,msg,opts}=X,B=LabLayout,T=LabBoard,C=LabCopper,R=LabRouter,Art=LabPCBArt;
let o;
const $=id=>body.querySelector('#bt'+id);
const fix=(n,j=2)=>Number(n.toFixed(j)),mm=(n,j=2)=>fix(n,j)+' mm',pair=p=>p.map(k=>fix(k)).join(' , ');
const pressed=v=>'aria-pressed="'+!!v+'"',dis=v=>v?'disabled':'';
const icons={wire:'M5 6h5l5 12h4 M2 4h4v4H2z M18 16h4v4h-4z',pick:'M4 3l16 10-7 1 4 7-3 1-4-7-4 5z',move:'M12 2v20M2 12h20 M9 5l3-3 3 3 M5 9l-3 3 3 3 M9 19l3 3 3-3 M19 9l3 3-3 3',meter:'M2 16L16 2l6 6L8 22z M6 12l3 3 M10 8l2 2 M14 4l3 3',via:'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6',undo:'M9 5l-6 6 6 6M4 11h10q7 0 7 8',redo:'M15 5l6 6-6 6 M20 11H10q-7 0-7 8',check:'M4 12l5 5L20 6',fit:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',turn:'M3 3v6h6 M4 8a9 9 0 1 1 1 10',plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M6 6l12 12M18 6L6 18'};
const icon=k=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const tool=(k,t,a,key,attr='',cl='')=>html(k,icon(a)+(t?'<span>'+e(t)+'</span>':''),'btTool '+cl,attr+' title="'+e(key)+'" aria-label="'+e(key)+'"');
const field=(k,t,v,current)=>`<select data-field="bt${k}" title="${t}" aria-label="${t}">${opts(v,current)}</select>`;
const pinName=sh=>sh.kind==='pad'?sh.ref:sh.kind==='via'?'过孔 '+(sh.via+1):'走线 '+(sh.line+1);
const label=k=>['顶层','底层'][k];
const sideKey=()=>o.q.m.code==='7'?'sample':o.q.m.side;
const showRef=n=>btn('to:product:'+LabProduct.list[n-1].lesson,'关联产品图 ↗');
function enter(n,params){
 const num=+params?.[0]||LabDepth.lesson(n).board;
 init(n,num);
}
function init(n,num,side='auto',m=T.resolve(g(),num,side)){
 const q=new R.Session(m);
 o={q,n,zoom:1,x:0,y:0,pane:0,confirm:'',guide:false,scroll:0,backup:q.row.base?T.evaluate(m.d,q.row.base):null,highlight:'',lastVer:0,help:false};
 save();
}
function show(){
 const {d,m}=o.q;
 return `<section class="btApp" aria-label="双层板布线工作区">
 <div class="btHead">
 <div class="btCase">${field('Case','选择布线案例',T.list.map(x=>[x.id,String(x.id).padStart(2,'0')+'　'+x.title]),d.id)}
 <span>${e(d.subtitle)}</span>
 ${d.id===7?field('Side','原理图来源',[['sample','练习网表'],[0,'方案 A'],[1,'方案 B']],sideKey()):''}</div>
 <div class="btGroup"><span id="btScore"></span>${btn('btHelp','操作说明')+tool('btCheck','提交验收','check','提交验收',dis(m.stale),'primary')}</div></div>
 ${d.id===7?`<div class="btAlert">${e(m.note||('布线来源 · '+m.label+'。端口编号从 1 开始，网络表可查看原理图对应引脚。'))}<div class="btGroup">${m.pending?btn('btSync',m.pending.previous?'切回本次网表':'切入新网表','subtle'):''}${btn('to:open:120','温控板原理图 ↗')}</div></div>`:''}
 <div id="btHelp" hidden></div>
 <div class="btMain">
 <div id="btDesk" class="btDesk">
   <div id="btTools"></div>
   <div id="btStage" tabindex="0" role="group" aria-label="布线画布。点焊盘起笔，按 Esc 取消。也可以在网络表选择引脚。"><div id="btScale"></div></div>
   <div id="btStrip"></div>
   <div id="btContext"></div>
 </div>
 <div class="btSide"><div id="btPanes"></div><div id="btPanel"></div></div>
 </div>
 <div id="btBanner" aria-live="polite"></div>
 <div class="btLearn">
 <div><h4>为什么这样布</h4><p>${e(d.lessonText)}</p></div>
 <div><h4>模型边界</h4><p>${e(d.limits)}</p></div>
 <div class="btCross"><div class="btLinks">${d.refs.map(([n,url])=>`<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(n)} ↗</a>`).join('')}</div>
 <div class="btGroup">${d.id===7?btn('to:open:120','整板设计 ↗'):showRef(d.product)}${btn('to:deep:'+o.n,'回本课推导')}</div></div></div>
 </section>`;
}
function buttons(){
 const {q}=o,t=q.draft;
 const kits=[['wire','布线','W'],['pick','选择','S'],['move','移动','M'],['meter','量距','D']];
 return `<div class="btBar">
 <div class="btGroup btModes">${kits.map(([k,n,h])=>tool('btTool:'+k,n,k,n+' ('+h+')',pressed(q.mode===k&&!q.viaNext))).join('')}
 ${tool('btVia','过孔','via','点击后放置过孔 (V)',pressed(q.viaNext))}</div>
 <div class="btGroup btHistory">${tool('btUndo','','undo','撤销 (Ctrl+Z)',dis(!q.undo.length&&!t))}${tool('btRedo','','redo','重做 (Ctrl+Y)',dis(!q.redo.length))}</div></div>
 <div class="btBar btSet"><div class="btGroup btLayers">${[0,1].map(j=>html('btLayer:'+j,'<i></i>'+label(j),'btL'+j,pressed(q.layer===j))).join('')}</div>
 <div class="btGroup btFields">${field('Width','新线宽度（mm）',[[0,'自动'+(q.net?' '+q.widthNow:'线宽')],...B.widths.map(a=>[a,a+' mm'])],q.width)}
 ${field('Bend','转角顺序 (X)',['直 → 斜','斜 → 直','横 → 竖','竖 → 横'],q.angle)}
 ${field('Pitch','吸附网格',[.1,.25,.5,1].map(k=>[k,'格 '+k]),q.grid)}</div>
 </div>`;
}
function strip(){
 const q=o.q;
 return `<div class="btBar btDim">
 <div class="btGroup"><b id="btPos">${q.d.w} × ${q.d.h} mm</b>${btn('btView:rats','飞线','',pressed(q.rats))}${btn('btView:labels','标号','',pressed(q.labels))}${btn('btView:pour','显铜','',pressed(q.pour))}</div>
 <div class="btGroup">${tool('btZoom:-1','','minus','缩小',dis(o.zoom<=1))}<b>${Math.round(o.zoom*100)}%</b>${tool('btZoom:1','','plus','放大',dis(o.zoom>=4))}${tool('btFit','','fit','适应板框')}</div></div>`;
}
function partOf(q){
 return q.place||(q.pick.startsWith('c.')?q.pick.slice(2):q.a.byKey.get(q.pick)?.[0]?.part);
}
function info(){
 const {q}=o,{d,a,draft:t}=q;
 const part=d.by[partOf(q)],sh=a.byKey.get(q.pick)?.[0],selected=part&&q.s.parts[part.id];
 const name=sh?pinName(sh)+' · '+sh.net:part?part.id+' · '+part.label:q.net;
 const back=btn('btCancel','取消');
 const notes=[];
 let fields='',head='';
 if(q.viaNext){
   head='放置过孔 · '+(q.net||'未指定网络');
   notes.push('在焊盘外点一个位置。接入地面会自动收线，其他网络从另一层继续。');fields=back;
 }else if(t){
   head='布 '+t.net+'　'+label(q.layer)+' · '+q.widthNow+' mm';
   fields=btn('btBack','退一折')+btn('btEnd','在此收线')+back;
 }else if(q.mode==='meter'){
   if(q.measure.length===2){
      const [x,y]=q.measure,dx=Math.abs(x[0]-y[0]),dy=Math.abs(x[1]-y[1]);
      head='两点距离 '+mm(C.dist(x,y))+'　水平 '+mm(dx)+'　垂直 '+mm(dy);
   }else head='量距 · '+(q.measure.length?'点第二点':'点第一点');
   fields=btn('btCancel','清除');
 }else if(part){
   head=name+'　'+(part.lock?'固定端子':selected.r*90+'°')+' · ('+pair([selected.x,selected.y])+')';
   if(!part.lock)fields=tool('btRotate','旋转','turn','顺时针旋转 (R)')+(q.place?back:btn('btMove','移动'));
   fields+=btn('btPins','看引脚');
   if(part.spec&&!q.place)notes.push(part.spec);
 }else if(sh){
   head=name;
   if(sh.kind==='line'){
      const l=q.s.lines[sh.line];
      head+='　'+label(l.layer)+' · '+mm(C.length(l.pts));
      fields=field('Resize','修改所选走线宽度',B.widths.map(w=>[w,w+' mm']),l.width);
   }else head+='　孔径 '+mm(sh.drill);
   fields+=btn('btDelete','删除','btTextWarn');
 }else if(q.overlay){
   head=q.overlay.name||q.overlay.title;fields=btn('btCancel','取消定位');
 }else if(q.net){head=q.net+' · 已高亮';fields=btn('btCancel','全部网络')}
 if(q.note)notes.unshift(q.note);
 else if(!head)notes.push(({move:'拖动器件，或先点元件再点目标位置。固定端子不能移动。',pick:'点击焊盘、器件或铜线查看详情。选中走线后可以调整线宽或删除。',wire:'点焊盘起笔，点空白处折弯，点同网络焊盘收线。虚线为待连接路径。'})[q.mode]);
 if(q.overlay)notes.push(q.overlay.why||q.overlay.detail);
 return `<div class="btStatus">${head||fields?`<div class="ppSplit"><b>${e(head)}</b><div class="btGroup">${fields}</div></div>`:''}
 <div class="btNote" role="status">${notes.map(s=>'<div>'+e(s)+'</div>').join('')}</div></div>`;
}

function tabs(){
 const q=o.q,n=q.a.issues.length;
 return ['任务','检查'+(n?' '+n:''),'网络','草稿'].map((k,i)=>btn('btPane:'+i,k,'',pressed(o.pane===i))).join('');
}
function overview(){
 const {q}=o,{m,d,s,row,a}=q;
 const go=btn('btPane:2','网络与引脚');
 const toggles=`<div class="btGroup">${btn('btCopper:plane',s.plane?'移除底层铺铜':'铺底层 GND')}${d.slot?btn('btCopper:slot',s.slot?'补上参考铜':'挖去参考铜','subtle',dis(!s.plane)):''}</div>`;
 const left=a.rats.length,done=a.ok&&q.z.ok;
 const quick=a.rats[0];
 const task=d.id===1?'在图上找 U1.P。先判断从这里接到端子与接到分流器，会分别读到多大电压。':d.id===3?'切到底层，找出时钟线和斜纹缺口相交的位置。':'先检查元件摆位。再沿虚线找需要相连的焊盘。';
 return `<div class="btStack">
 <div class="ppSplit"><span class="ppOver">${d.id===7?e(m.label):'练习 '+String(d.id).padStart(2,'0')+' / 07'}</span><small>验收计入第 ${d.lesson} 课</small></div>
 <h3>${e(d.title)}</h3><p>${e(d.aim)}</p>
 ${X.mode()===0?`<div class="btCall"><b>动手第一步</b><p>${e(task)}</p></div>`:''}
 <h4>本题要求</h4><p>${e(d.exercise)}</p>
 <div class="btGroup">${btn('btPane:1','看实时指标','subtle')+go}</div>
 <div class="btCall"><b>${done?'满足要求，可以提交':left?'还有 '+left+' 条飞线':'铜线已连完，请核对指标'}</b>
 ${quick?`<p>${e(quick.net)}　${e(quick.a.ref)} → ${e(quick.b.ref)}</p><div class="btGroup">${btn('btAir:0','定位两端')+btn('btPin:'+quick.a.ref,'从 '+quick.a.ref+' 起笔')}</div>`:''}
 </div>
 <h4>底层接地铜</h4>${toggles}
 <small>${s.plane?'过孔或接地通孔可接入底层。显示开关只影响画面。':'当前已移除底层铜，飞线会按实际连接更新。'}</small>
 <div class="btDivider"></div>
 ${row.hint?msg(d.tip):btn('btHint','查看布局提示 · 计辅助')}
 <div class="btGroup">${btn('btPane:3','对比与练习稿')+btn('btHelp','操作说明')}</div>
 </div>`;
}
function results(){
 const {q,backup:old}=o,{z,a,row}=q;
 const label=row.checked?'本次验收':'即时检查';
 const d=`<div class="btResult ${z.ok?'ok':''}"><b>${label} · ${z.ok?row.checked?'已通过':'可以提交':a.ok?'还需调整':'先修铜层'}</b><small>${a.issues.length?'铜层问题 '+a.issues.length+' 处':'铜层检查通过'}　工程要求 ${z.passed} / ${z.checks.length}</small></div>`;
 const issue=(x,j,flag='i')=>html('btLook:'+flag+':'+j,`<span class="btMark">!</span><span>${e(x.title)}${o.highlight===flag+j?'<small>'+e(x.detail)+'</small>':''}</span>`,'btIssue '+(o.highlight===flag+j?'on':''));
 const blocks=z.checks.map((x,j)=>{
    const was=old?.checks[j],active=o.highlight==='t'+j;
    return html('btLook:t:'+j,`<span class="btMark">${x.ok?'✓':'·'}</span><span><span class="btValue"><b>${e(x.name)}</b><strong>${e(x.value)}</strong></span>
     <small>要求 ${e(x.target)}${was?'　对照 '+e(was.value):''}</small>${active?'<small class="btHow">'+e(x.why)+'</small>':''}</span>`,'btIssue '+(x.ok?'ok ':'')+(active?'on':''));
 }).join('');
 const warn=a.warn.map((x,j)=>issue(x,j,'w')).join('');
 return `<div class="btStack">${d}
 <small>点一项，在板上定位。${a.ok?'':'存在短接或开路时，以下读数只作排查线索。'}</small>
 ${a.issues.length?'<h4>铜层与连接</h4><div class="btRows">'+a.issues.map((x,j)=>issue(x,j)).join('')+'</div>':''}
 ${warn?'<div class="btRows">'+warn+'</div>':''}
 <div class="ppSplit"><h4>工程指标</h4>${btn('btBase',old?'更新对照':'记为对照')}</div>
 <div class="btRows">${blocks}</div>
 ${z.notes.map(k=>'<p class="ppFine">'+e(k)+'</p>').join('')}
 ${a.plane?`<small>接地铜区 ${fix(a.plane.area)} mm² · 未接地孤岛 ${a.plane.isolated.length} 处</small>`:''}
 <small>练习规则为铜间距 ≥ ${B.clearance} mm、铜到板边 ≥ ${B.edge} mm、器件外形间距 ≥ ${B.margin} mm。底层按 0.25 mm 网格估算铺铜连通。以上为本题条件。</small>
 </div>`;
}
function netTable(){
 const {q}=o,{d,a,net,draft}=q;
 const p=d.by[partOf(q)];
 const active=net?a.nets[net]:null;
 const pin=m=>{
    const t=a.pads[m.key],part=d.by[t.part],pt=m.src?' · 原图 '+m.src.split(':')[0]+' 的第 '+(+m.src.split(':')[1]+1)+' 脚':'';
    const bad=draft&&t.net!==draft.net;
    return html('btPin:'+m.key,`<b>${e(m.key)}　${e(t.net)}</b><small>${e(part.label+pt+' · '+pair(t.a))}</small>`,'btNetPin',dis(bad));
 };
 const showPins=active?active.taps.map(t=>d.pins[t.ref]):p?p.pins:[];
 const opts=[['','全部器件'],...d.parts.map(p=>[p.id,p.id+'　'+p.label])];
 return `<div class="btStack">
 <div class="ppSplit"><h4>按网络追线</h4>${btn('btCancel','清除高亮','plain')}</div>
 <small>点网络看焊盘。先后点两个同网络引脚可以直接布线。${draft?'正在布 '+e(draft.net)+'。':''}</small>
 <div class="btNets">${d.names.map(k=>{
     const t=a.nets[k];
     return btn('btNet:'+k,k+' '+(t.connected?'✓':t.groups-1),'',pressed(net===k)+' title="'+e(t.connected?'已连通':'还要连接 '+(t.groups-1)+' 处')+'"');
 }).join('')}</div>
 ${field('Part','按器件查看焊盘',opts,net?'':p?.id||'')}
 ${p&&!active?'<small>'+e(p.spec||p.label)+'</small>':''}
 ${active?`<div class="btCall"><b>${e(net)} · ${active.connected?'已连通':active.groups+' 组未相连'}</b><p>总长 ${mm(active.len)}　过孔 ${active.vias.length} 个</p></div>`:''}
 ${showPins.length?`<div class="btRows">${showPins.map(pin).join('')}</div>`:''}
 ${active&&(active.seg.length||active.vias.length)?`<div class="btGroup">${q.s.lines.map((l,j)=>l.net===net?btn('btSelect:w:'+j,label(l.layer)+' '+(j+1)+' · '+mm(l.width)):'' ).join('')}
 ${a.vias.filter(t=>t.net===net).map(t=>btn('btSelect:v:'+t.via,'过孔 '+(t.via+1))).join('')}</div>${btn('btClear','撤掉该网络铜线与过孔','btTextWarn')}`:''}
 ${a.rats.length?'<h4>未连通的引脚</h4>':''}
 <div class="btRows">${a.rats.map((t,j)=>btn('btAir:'+j,t.net+'　'+t.a.ref+' → '+t.b.ref,'btNetPin')).join('')}</div>
 </div>`;
}
function compare(){
 const q=o.q,{d,row,m}=q;
 return `<div class="btStack">
 <h4>${e(d.title)} · 草稿</h4>
 <small>${row.last?'上次通过 '+e(row.last)+'。':''}已验收 ${row.attempts} 次。${row.hint?'已使用辅助，保留练习结果。':'当前未用布局提示。'}跨课使用同一块板，只计一次首答。</small>
 <div class="btCall"><b>保留一份对照</b><p>把当前布线存作对照，改一个变量，再到「检查」比较两组读数。</p>
 <div class="btGroup">${btn('btBase',row.base?'更新对照':'记为对照','subtle')+btn('btPreset:base','恢复对照','',dis(!row.base))}</div></div>
 <h4>切换起点</h4>
 <div class="btGroup">${btn('btPreset:start','起始板')+btn('btPreset:blank','只留器件')+btn('btPreset:bad','排查问题板')}</div>
 <small>问题板上的铜线已经连通。找出不满足工程要求的地方，修正后重新验收。</small>
 <div class="btGroup">${btn('btPreset:practice','示范摆位')+btn('btPreset:good',d.partial?'示范主要路径':'示范布线')}</div>
 <small>查看示范计为辅助。切换稿件前会确认，仍可用撤销返回。对照稿与笔记随进度一起备份。</small>
 <label class="ppField">记录现象与结论<textarea data-field="btMemo" maxlength="1400" rows="4" placeholder="我改动了哪段铜？读数为什么变化？">${e(row.memo)}</textarea></label>
 ${row.prior?btn('btPrev','查看上一份网表与布线'):''}
 <div class="btGroup">${btn('btReport','导出检查记录')+btn('backup','完整进度备份')}</div>
 ${m.stale?msg('旧网表用于比较。回到本次网表后再提交验收。'):''}
 </div>`;
}
function guide(){
 return `<div class="btStack"><div class="ppSplit"><h4>从一条线开始</h4>${btn('btHelp','收起 ×')}</div>
 <div class="btGuide">
 <p><b>01　看飞线</b>　浅色虚线表示缺少连接。实线橙色为顶层，蓝色为底层。点网络表可找到同网焊盘，选中会高亮。金色焊盘中心的黑孔表示通孔。</p>
 <p><b>02　摆元件</b>　选「移动」，点器件再点位置，也可以直接拖动。按 R 旋转。默认跟随接在焊盘中心的线端，穿过焊盘的线与中间分支仍需复核。</p>
 <p><b>03　走线</b>　点焊盘起笔，再点同网络焊盘收线。中途点空白加折点。用 X 改转角，V 后点空白加过孔。表贴焊盘只能从顶层接入。接到地面会自动结束这一笔。</p>
 <p><b>04　量一量</b>　选择量距后点两点。选中铜线可改宽度或删除。设计检查只在完成一笔后计入，红色预览表示有冲突。双指可在放大后平移，也可用滚动条。</p>
 </div><small>W 布线　S 选择　M 移动　D 量距　Esc 取消　Backspace 退一折　Ctrl+Z 撤销　Ctrl+Y 重做。切换课堂前记得收线，草稿自动保存已完成的铜线。</small>
 <div class="btGroup">${btn('btView:follow','移动时跟随线端','',pressed(o.q.follow))+btn('btHelp','回到画板','subtle')}</div></div>`;
}

function conf(text,act,args=[]){
 o.confirm={text,act,args};
}
function paint(changed=false,resetPanel=false){
 const {q,pane,confirm}=o,{a,z,row}=q;
 const scroll=resetPanel?0:$('Panel').scrollTop;
 if(changed||q.ver!==o.lastVer){o.lastVer=q.ver;save()}
 $('Score').innerHTML=`<b class="${z.ok?'isOK':''}">${a.rats.length?'未连 '+a.rats.length:!a.ok?'铜层待改':z.ok&&row.checked?'验收通过':'已连通'}</b>　指标 ${z.passed}/${z.checks.length}`;
 $('Help').hidden=!o.help;if(o.help)$('Help').innerHTML=guide();
 $('Tools').innerHTML=buttons();$('Strip').innerHTML=strip();$('Context').innerHTML=info();
 $('Panes').innerHTML=tabs();$('Panel').innerHTML=[overview,results,netTable,compare][pane]();
 $('Panel').scrollTop=scroll;
 $('Banner').hidden=!confirm;
 if(confirm)$('Banner').innerHTML=`<b>${e(confirm.text)}</b><div class="btGroup">${btn('btNo','取消')+btn('btYes','确认','primary')}</div>`;
 const f=$('Scale'),stage=$('Stage');
 stage.className='bt-'+q.mode;
 f.innerHTML=Art.draw(q);stage.style.setProperty('--btRatio',(q.d.w+3)/(q.d.h+2.7));
 f.style.width=f.style.height=(o.zoom*100)+'%';
 stage.scrollLeft=o.x;stage.scrollTop=o.y;
 if(!q.overlay)o.highlight='';
 readCursor();
}
function panTo(x,y){
 const f=$('Stage');
 if(!f)return;
 f.scrollLeft=x;f.scrollTop=y;o.x=f.scrollLeft;o.y=f.scrollTop;
}
function zoom(scale,x,y){
 const stage=$('Stage'),old=o.zoom,level=C.clamp(scale,1,4);
 if(level===old)return;
 x??=stage.clientWidth/2;y??=stage.clientHeight/2;
 const tx=(stage.scrollLeft+x)*level/old-x,ty=(stage.scrollTop+y)*level/old-y;
 o.zoom=level;
 $('Scale').style.width=$('Scale').style.height=(level*100)+'%';
 panTo(tx,ty);$('Strip').innerHTML=strip();readCursor();
}
function local(p){
 const el=$('Svg');if(!el)return;
 const x=new DOMPoint(...p).matrixTransform(el.getScreenCTM());
 const stage=$('Stage'),b=stage.getBoundingClientRect();
 return [x.x-b.left+stage.scrollLeft,x.y-b.top+stage.scrollTop];
}
function center(p){
 if(!p||o.zoom===1)return;
 const [x,y]=local(p),f=$('Stage');
 panTo(x-f.clientWidth/2,y-f.clientHeight/2);
}
function reveal(k){
 if(k==='Stage'&&body.clientWidth>860&&$('Desk').clientHeight<=body.clientHeight)k='Desk';
 const el=$(k);if(!el)return;
 const a=el.getBoundingClientRect(),b=body.getBoundingClientRect();
 if(a.top<b.top||a.bottom>b.bottom)body.scrollTop+=a.top-b.top-8;
}
function focusPanel(){
 const narrow=window.getComputedStyle(body.querySelector('.btMain')).gridTemplateColumns.split(' ').length===1;
 if(narrow)reveal('Panes');
}
function locate(item,k){
 const q=o.q;
 q.cancel(true);
 if(o.highlight===k){o.highlight='';return}
 o.highlight=k;q.overlay=item;
 const shape=q.a.byKey.get(item.keys?.[0])?.[0];
 const p=item.point||item.polygon?.[0]||shape?.a;
 if(p)center(p);
 if(shape?.layer===1)q.layer=1;
}
function score(){
 const {q}=o;
 if(q.draft||q.viaNext){q.note='请先收线或取消当前一笔，再提交验收。';return}
 if(q.m.stale)return;
 q.cancel(true);o.pane=1;
 q.z=T.submit(g(),q.m);q.a=q.z.a;
 q.note=!q.s.lines.length&&!q.s.vias.length?'先完成一段布线。空白板不会计入首答。':q.z.ok?'已通过 '+q.d.title+' 的铜层与工程验收。'+(q.row.hint?'本次使用过辅助。':'记录已保存。'):
    q.a.ok?'铜层已连通，继续看未通过的工程要求。':'先排除铜层问题。点检查项定位到板上。';
}
function exportReport(){
 const {q}=o,{m,z,d,a,s,row}=q;
 const labels=(x,t)=>[x.ok?'通过':'待改',x.name,x.value,x.target,t||'—',x.why].join('　');
 const text=['PulseLab　双层布线检查记录 · 教学模型',d.title+'　'+m.label+'　'+new Date().toLocaleString('zh-CN'),
    '板框 '+d.w+' × '+d.h+' mm　铜线 '+s.lines.length+' 根　过孔 '+s.vias.length+' 个',
    (row.checked?'已提交':'尚未提交')+'　'+(z.ok?'满足本题要求':'有项目待调整')+(row.hint?'　曾用辅助':''),
    d.exercise,'','铜层与连接',...a.issues.map(t=>t.title+'。'+t.detail),...a.warn.map(t=>'提示　'+t.title+'。'+t.detail),
    a.ok?'铜层检查通过':'', '', '结果　工程要求　测量　目标　对照　说明',...z.checks.map((t,j)=>labels(t,o.backup?.checks[j]?.value)),...z.notes,
    '', '网络　引脚　总长　过孔　连接',...d.names.map(n=>[n,d.nets[n].keys.join(' / '),mm(a.nets[n].len),a.nets[n].vias.length,a.nets[n].connected?'已连通':'待连接'].join('　')),
    '','笔记',row.memo,'',d.limits,'参考资料',...d.refs.map(t=>t.join('　'))].join('\r\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));
 link.download='PulseLab-双层板-'+d.title+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function action(k,args,_,yes=false){
 const {q}=o,{d,row,m}=q,a=args[0],j=+a;
 let changed=false,reset=false,see='',inspect=false;
 if(k==='btYes'){
   const c=o.confirm;
   if(c){o.confirm='';action(c.act,c.args,null,true)}
   return;
 }
 o.confirm='';
 if(k==='btNo'){paint();return}
 if(k==='btTool')q.tool(a);
 else if(k==='btLayer')q.setLayer(j);
 else if(k==='btView'){q[a]=!q[a]}
 else if(k==='btHelp'){o.help=!o.help;if(o.help)see='Help'}
 else if(k==='btZoom'){zoom(o.zoom+j*.5);return}
 else if(k==='btFit'){zoom(1);return}
 else if(k==='btVia'){
    if(!q.net&&!q.draft){o.pane=2;q.note='先从焊盘起笔，或在网络表指定一个网络。';inspect=true}
    else{
       if(q.mode!=='wire')q.tool('wire');
       q.viaNext=!q.viaNext;q.hover=null;q.note='';
    }
 }
 else if(k==='btUndo'){if(q.draft)q.stepBack();else q.history()}
 else if(k==='btRedo')q.history(false);
 else if(k==='btBack')q.stepBack();
 else if(k==='btMove'){q.mode='move';q.place=partOf(q);q.note='点击目标位置放置器件。'}
 else if(k==='btRotate'){const id=partOf(q);if(id)q.move(id,null,true)}
 else if(k==='btDelete')q.remove();
 else if(k==='btEnd')q.finish();
 else if(k==='btCancel')q.cancel(true);
 else if(k==='btPane'){o.pane=j;reset=true;inspect=true}
 else if(k==='btNet'){q.chooseNet(a);o.pane=2}
 else if(k==='btSelect'){
    q.tool('pick');q.choose(a+'.'+args[1]);center(q.a.byKey.get(q.pick)?.[0]?.a);see='Stage';
 }
 else if(k==='btPins'){q.net='';o.pane=2;inspect=true;reset=true}
 else if(k==='btPin'){
    const point=q.keyPoint('p.'+a);if(!point)return;
    if(!q.draft)q.begin(point.hit);else q.click(point);
    center(point.p);see='Stage';
 }
 else if(k==='btAir'){
    const fly=q.a.rats[j];
    if(fly){
       q.chooseNet(fly.net);q.mode='wire';q.overlay={name:fly.net,why:'虚线只是引导。点 '+fly.a.ref+'，然后点 '+fly.b.ref+'，中途可以加折点。',keys:[fly.a.key,fly.b.key],ok:true};
       center(C.at(fly.a.a,fly.b.a,.5));see='Stage';
    }
 }
 else if(k==='btLook'){
    const list=a==='i'?q.a.issues:a==='w'?q.a.warn:q.z.checks;
    const idx=+args[1];
    if(list[idx]){locate(list[idx],a+idx);see='Stage'}
 }
 else if(k==='btCheck'){score();changed=true;reset=true;inspect=o.pane===1}
 else if(k==='btCopper')q.setPour(a);
 else if(k==='btHint'){T.hint(g(),m,1);changed=true}
 else if(k==='btBase'){
    if(row.base&&!yes)conf('更新对照将替换上次保留的对照稿。',k,args);
    else{
       row.base=B.copy(q.s);o.backup=T.evaluate(d,row.base);q.note='已记为对照。修改后从「检查」比较读数。';changed=true;o.pane=1;see='Context';
    }
 }
 else if(k==='btReport'){exportReport();return}
 else if(k==='btClear'){
    if(!yes)conf('撤掉 '+q.net+' 的全部走线与过孔？可撤销。',k,args);else q.clearNet();
 }
 else if(k==='btPreset'){
    const name=({start:'起始板',good:'示范布线',bad:'问题板',blank:'只留器件',practice:'示范摆位',base:'对照稿'})[a];
    const assist=['practice','good'].includes(a);
    if(!name)return;
    if(!yes)conf('用「'+name+'」替换当前布线？本次可撤销。'+(assist?'会记录使用过辅助。':''),k,args);
    else{
       if(assist){T.hint(g(),m,4);changed=true}
       q.cancel(true);q.mode='wire';q.layer=0;
       const next=a==='base'?row.base:d.make(a);
       if(next)q.commit(next,'已载入'+name+'。'+(assist?'示范不计为独立通过。':''));
       o.pane=['bad','good','base'].includes(a)?1:0;reset=true;see='Stage';zoom(1);
    }
 }
 else if(k==='btSync'||k==='btPrev'){
    if(!yes)conf(k==='btPrev'?'切换到上一份网表？当前布线会保留。':m.pending?.previous?'切回已保存的对应网表？本稿将保留。':
       '切入新的原理图？当前稿将作为上一版保留。'+(row.prior?'更早那一版将被替换，可先备份。':''),k,args);
    else{
       if(k==='btPrev')T.swap(g(),m.code);
       init(o.n,7,m.side,k==='btSync'?T.sync(g(),m):T.resolve(g(),7,m.side));X.draw(false);return;
    }
 }
 else return;
 paint(changed,reset);
 if(o.confirm)reveal('Banner');
 else if(see)reveal(see);
 else if(inspect)focusPanel();
}
function change(t,k){
 if(!k?.startsWith('bt'))return;
 const v=t.value,i=+v,q=o.q;
 if(k==='btCase'){init(o.n,i);X.draw(false);return}
 if(k==='btSide'){init(o.n,7,v==='sample'?v:i);X.draw(false);return}
 if(k==='btWidth')q.width=i;
 else if(k==='btBend')q.angle=i;
 else if(k==='btPitch')q.grid=i;
 else if(k==='btPart'){q.tool('pick');q.choose(v?'c.'+v:'')}
 else if(k==='btResize')q.resize(i);
 else return;
 paint();
 const next=body.querySelector('[data-field="'+k+'"]');next?.focus({preventScroll:true});
}
function input(t,k){if(k==='btMemo'){o.q.row.memo=t.value;save()}}

function readCursor(){
 const {q}=o,pos=$('Pos'),p=q.hover?.p,where=q.hover?.hit?.shape;
 if(!pos)return;
 const names=q.hover?.problems;
 pos.textContent=p?pair(p)+(where?' · '+pinName(where)+' '+where.net:q.draft?' · '+mm(C.length(q.trace(p))):' mm')+(names?.length?' · 近 '+names.join('、'):''):q.d.w+' × '+q.d.h+' mm';
 pos.classList.toggle('btClash',!!names?.length);pos.title=pos.textContent;
}
function hover(h){
 const {q}=o;q.hover=h;
 const el=$('Cursor');if(!el)return;
 el.innerHTML=Art.cursor(q);readCursor();
}
function point(ev){
 const el=$('Svg');if(!el)return;
 const p=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(el.getScreenCTM().inverse()),{q}=o;
 const xy=[C.clamp(p.x,0,q.d.w),C.clamp(p.y,0,q.d.h)];
 const h=q.locate(xy,ev.pointerType==='touch',ev.altKey);
 if(o.pointer?.piece&&o.pointer.dragged){
    const [x,y]=o.pointer.offset;
    h.p=R.snapPoint(q.d,[xy[0]+x,xy[1]+y],q.grid);
 }
 return h;
}
function down(ev){
 if(ev.button>1||o.confirm)return;
 const q=o.q,s=$('Stage'),h=point(ev);
 if(!h||ev.clientX>s.getBoundingClientRect().left+s.clientWidth||ev.clientY>s.getBoundingClientRect().top+s.clientHeight)return;
 ev.preventDefault();s.focus({preventScroll:true});s.setPointerCapture(ev.pointerId);
 o.touches.set(ev.pointerId,[ev.clientX,ev.clientY]);
 if(o.touches.size>1){
    if(o.pointer?.piece)q.place='';
    const [a,b]=[...o.touches.values()];
    o.pointer=null;o.pinch={mid:C.at(a,b,.5),span:Math.max(C.dist(a,b),2),zoom:o.zoom,x:o.x,y:o.y};return;
 }
 const piece=q.mode==='move'&&!q.place&&h.key&&!q.d.by[h.key.slice(2)].lock?h.key.slice(2):'';
 const offset=piece?C.sub([q.s.parts[piece].x,q.s.parts[piece].y],h.raw):[0,0];
 o.pointer={id:ev.pointerId,piece,offset,pan:ev.button===1||o.space,x:ev.clientX,y:ev.clientY,sl:s.scrollLeft,st:s.scrollTop,dragged:false,h};
}
function motion(ev){
 const s=$('Stage'),q=o.q,p=o.pointer;
 if(!s)return;
 if(o.touches.has(ev.pointerId))o.touches.set(ev.pointerId,[ev.clientX,ev.clientY]);
 if(o.pinch){
    const [a,b]=[...o.touches.values()];if(!b)return;
    const t=o.pinch,mid=C.at(a,b,.5),rect=s.getBoundingClientRect();
    const scale=C.clamp(t.zoom*C.dist(a,b)/t.span,1,4);
    zoom(scale);
    panTo((t.x+t.mid[0]-rect.left)*scale/t.zoom-(mid[0]-rect.left),(t.y+t.mid[1]-rect.top)*scale/t.zoom-(mid[1]-rect.top));return;
 }
 if(p&&p.id===ev.pointerId){
    const dx=ev.clientX-p.x,dy=ev.clientY-p.y;
    if(Math.hypot(dx,dy)>(ev.pointerType==='touch'?7:4))p.dragged=true;
    if(p.dragged&&(p.pan||!p.piece&&!q.place&&o.zoom>1)){
       p.pan=true;panTo(p.sl-dx,p.st-dy);return;
    }
    if(p.dragged&&p.piece)q.place=p.piece;
 }
 hover(point(ev));
}
function up(ev){
 o.touches.delete(ev.pointerId);
 const p=o.pointer,q=o.q;
 if(o.pinch){if(!o.touches.size)o.pinch=null;return}
 if(!p||p.id!==ev.pointerId)return;
 const h=point(ev);o.pointer=null;
 if(p.pan||!h)return;
 if(ev.type==='pointercancel'){if(p.piece)q.place='';hover(null);return}
 if(p.dragged&&p.piece){q.move(p.piece,h.p)}
 else if(p.dragged&&!q.place)return;
 else q.click(p.dragged?h:p.h);
 paint();
}
function key(ev){
 if(X.active()!=='board'||ev.target.closest('input,select,textarea,[contenteditable]')||ev.altKey||ev.isComposing)return;
 const k=ev.key.toLowerCase(),q=o.q,mod=ev.ctrlKey||ev.metaKey;
 if(k==='escape'){
    if(!o.confirm&&!q.draft&&!q.viaNext&&!q.place&&!q.pick&&!q.measure.length&&!q.overlay&&!q.net)return;
    ev.preventDefault();action(o.confirm?'btNo':'btCancel',[]);return;
 }
 if(o.confirm)return;
 if(mod){
    if(k==='z'||k==='y'){ev.preventDefault();action(k==='y'||ev.shiftKey?'btRedo':'btUndo',[])}
    return;
 }
 if(ev.target.closest('button,a')&&['enter',' '].includes(k))return;
 if(k===' '){o.space=true;ev.preventDefault();return}
 const mode=({s:'pick',w:'wire',m:'move',d:'meter'})[k];
 if(mode){action('btTool',[mode]);ev.preventDefault();return}
 if(k==='x'){q.angle=(q.angle+1)%4;paint();ev.preventDefault();return}
 if(k==='v'&&q.draft&&q.hover?.p){
    ev.preventDefault();q.drill(R.snapPoint(q.d,q.hover.p,q.grid));paint();return;
 }
 const act=({r:'btRotate',v:'btVia',delete:'btDelete',enter:'btEnd',backspace:'btBack'})[k];
 if(!act||k==='backspace'&&!q.draft)return;
 ev.preventDefault();action(act,[]);
}
function mount(){
 o.abort=new AbortController();o.touches=new Map();o.pointer=null;o.pinch=null;o.space=false;
 const stage=$('Stage'),opt={signal:o.abort.signal};
 paint();
 stage.addEventListener('pointerdown',down,opt);
 stage.addEventListener('pointermove',motion,opt);
 for(const k of ['pointerup','pointercancel'])stage.addEventListener(k,up,opt);
 stage.addEventListener('pointerleave',()=>{if(!o.pointer)hover(null)},opt);
 stage.addEventListener('scroll',()=>{o.x=stage.scrollLeft;o.y=stage.scrollTop},opt);
 stage.addEventListener('contextmenu',ev=>{ev.preventDefault();action('btCancel',[])},opt);
 stage.addEventListener('wheel',ev=>{
    if(!ev.ctrlKey&&!ev.metaKey)return;
    ev.preventDefault();const b=stage.getBoundingClientRect();zoom(o.zoom+(ev.deltaY<0?.25:-.25),ev.clientX-b.left,ev.clientY-b.top);
 },{...opt,passive:false});
 window.addEventListener('keydown',key,opt);window.addEventListener('keyup',ev=>{if(ev.key===' ')o.space=false},opt);
 window.addEventListener('blur',()=>o.space=false,opt);
}
X.register('board',{label:'双层布线',enter,show,mount,action,input,change,exit(){o?.abort?.abort()}});
})();
