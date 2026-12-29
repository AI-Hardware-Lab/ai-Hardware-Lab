(()=>{
'use strict';
const E=LabEngineering,I=LabInstruments,C=CircuitDoc,H=PulseHub;
const by=id=>document.getElementById(id),all=(q,root=document)=>[...root.querySelectorAll(q)];
const panel=by('instPanel'),modal=by('toolsDesk'),nav=by('instTabs');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(id,min=-Infinity,max=Infinity)=>{
 const x=Number(by(id).value);if(!by(id).value.trim()||!Number.isFinite(x)||x<min||x>max)throw Error((by(id).parentElement.querySelector('span')?.textContent||'参数')+' 超出范围');return x;
};
const val=k=>by(k).value,checked=k=>by(k).checked;
const put=(key,v)=>{by(key).textContent=v};
const f=E.format,precision=x=>+x.toPrecision(5);
const color=['#64ebc1','#ffbd68','#81baff','#df9eff'];
const options=(items,current)=>items.map(o=>{
 const [k,s]=Array.isArray(o)?o:[o,o];return `<option value="${esc(k)}"${String(k)===String(current)?' selected':''}>${esc(s)}</option>`;
}).join('');
const select=(id,s,items,v)=>`<label><span>${s}</span><select id="${id}">${options(items,v)}</select></label>`;
const input=(id,s,v,type='number')=>`<label><span>${s}</span><input id="${id}" type="${type}" step="any" value="${esc(v)}" autocomplete="off"></label>`;
const table=(heads,rows)=>`<div class="scrollTable"><table><thead><tr>${heads.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const row=(values,cls='')=>`<tr class="${cls}">${values.map(v=>'<td>'+v+'</td>').join('')}</tr>`;
const stats=items=>`<div class="stats">${items.map(([name,v])=>'<div><small>'+name+'</small><b>'+v+'</b></div>').join('')}</div>`;
let api,doc,owner,current='meter',epoch=0,timer=null,lastSettings={},wireChoices=[];
const tabs=[['meter','表笔与节点'],['scope','四通道示波器'],['logic','逻辑分析'],['scan','参数扫描'],['spread','容差分析'],['fault','故障注入'],['limits','额定值检查'],['package','引脚与封装']];
function alert(text='',fail=false){
 clearTimeout(timer);const el=by('instAlert');el.hidden=!text;
 el.className=fail?'issue':'';el.textContent=text;
 if(!fail&&text)timer=setTimeout(()=>{el.hidden=true},3600);
}
function run(fn){return async e=>{
 const version=epoch;
 try{alert();await fn(e)}catch(err){if(epoch===version)alert(err.message,true)}
}}
const click=(id,fn)=>by(id).onclick=run(fn);
const change=(id,fn)=>by(id).onchange=run(fn);
function csv(name,lines){
 const pack=v=>'"'+String(v).replaceAll('"','""')+'"';
 downloadText('\uFEFF'+lines.map(r=>r.map(pack).join(',')).join('\r\n'),name+'.csv');
}
function log(t){
 H.note('【'+tabs.find(s=>s[0]===current)[1]+'】'+doc.name+'　'+t);
 alert('已保存到本课笔记。');
}
function channels(){
 const pairs=E.labels(doc);
 return pairs.concat(E.pins(doc).map(k=>[k,E.pinName(doc,k)+' 对地']));
}
const initial=()=>{
 const picks=doc.channels.filter(q=>q.id).map(q=>q.id+'.'+q.mode);
 for(const p of E.channels(doc))if(!picks.includes(p.id+'.v'))picks.push(p.id+'.v');
 for(const p of E.channels(doc))if(!picks.includes(p.id+'.i'))picks.push(p.id+'.i');
 return picks;
};
const modeSummary={end:'末值',mean:'后半窗均值',rms:'后半窗有效值',pp:'后半窗峰峰值',peak:'全窗峰值绝对值',lo:'后半窗最小值',hi:'后半窗最大值'};
const scaleOptions=[[.025,'× 0.025'],[.1,'× 0.1'],[.25,'× 0.25'],[.5,'× 0.5'],[1,'× 1'],[2,'× 2'],[5,'× 5'],[10,'× 10'],[20,'× 20'],[50,'× 50']];
function ensureActive(data,keys){
 for(const k of keys){
   if(!k||k==='GND')continue;
   const p=E.at(doc,k.split(/[.:]/)[0]);
   if(p&&!C.one(p)&&!data.active.has(p.id))throw Error(p.id+' 未接入有效回路，换个测点或检查接线');
 }
}
function remember(){
 if(!current||!panel.childElementCount)return;
 lastSettings[current]=Object.fromEntries(all('input[id],select[id]',panel).map(el=>[el.id,el.type==='checkbox'?el.checked:el.value]));
}
function restore(){
 for(const [k,v] of Object.entries(lastSettings[current]||{})){
   const el=by(k);if(!el||!panel.contains(el))continue;
   if(el.type==='checkbox')el.checked=v;
   else if(el.tagName!=='SELECT'||[...el.options].some(q=>q.value===v))el.value=v;
 }
}
function show(mode){
 epoch++;alert();remember();current=mode;
 for(const b of all('button',nav))b.setAttribute('aria-current',String(mode===b.dataset.tooltab));
 panel.innerHTML='';panel.scrollTop=0;
 if(!E.channels(doc).length){panel.innerHTML='<div class="frame"><h3>先放置元件</h3><p>返回电路后，拖入元件并接好参考地，也可以直接打开示例。</p></div>';return}
 try{
   ({meter,scope:()=>scope(false),logic:()=>scope(true),scan:()=>sweep(false),spread:()=>sweep(true),fault,limits,package:packages})[mode]();
 }catch(err){alert(err.message,true)}
}
function open(which='meter'){
 api=H.editor();if(!api)return;
 H.showDrawer(false);
 const key=api.current();
 const token=key.name+'#'+key.parts.map(p=>p.id+p.type).join(',');
 if(owner!==token){lastSettings={};panel.innerHTML='';owner=token}
 doc=key;wireChoices=channels();
 put('instName',doc.name+' · '+f(doc.base,'s')+'/格');
 if(!modal.open)modal.showModal();show(which);
}
by('toolsBtn').onclick=()=>open();
by('instClose').onclick=()=>modal.close();
modal.onclose=()=>{epoch++;remember();panel.innerHTML='';alert()};
nav.innerHTML=tabs.map(([k,v])=>'<button data-tooltab="'+k+'">'+v+'</button>').join('');
nav.onclick=e=>{const b=e.target.closest('[data-tooltab]');if(b){b.scrollIntoView({block:'nearest',inline:'nearest'});show(b.dataset.tooltab)}};
function meter(){
 const choices=[['GND','参考地 GND'],...E.pins(doc).map(p=>[p,E.pinName(doc,p)])];
 const p=E.at(doc,api.inspect().selected)||E.channels(doc)[0],n=E.nets(doc),present=PulseProbes.current;
 const init=present||[p.id+':0',C.one(p)?'GND':p.id+':1'];
 panel.innerHTML=`<div class="columns"><section class="frame">
  <h3>理想电压表</h3><p>电压等于红笔电位减黑笔电位。这里采用打开仪器时的瞬时值，红黑表笔不会改变负载。</p>
  <output class="read" id="iReading">—</output>
  <div class="two">${select('iRed','<b style="color:#ff9789">红表笔 V+</b>',choices,init[0])}${select('iBlack','黑表笔 COM',choices,init[1])}</div>
  <div class="inRow mt"><button id="iSwap">交换表笔</button><button id="iGnd">黑笔接地</button><button id="iLog">记笔记</button></div>
  <p id="iTime"></p><div class="inRow mt"><button class="exe" id="iLive">在画布上点表笔</button><button id="iNodes">标注节点值</button></div>
  <p>也可以直接点导线。点击红笔选测点后，会自动切换到黑笔。要体验仪表对高阻电路的影响，换用元件库的「万用表 · 可调内阻」。</p>
  <div class="inRow mt"><button id="iFlow"></button><small>亮点沿约定正电流方向移动</small></div>
  </section><section class="frame"><h3>等电位节点</h3><p>每行是一组由导线或参考地连接的端点。点击一行的表笔按钮就能测量。</p><div id="netlist"></div><p>同一节点在理想导线上的压降为零。对暂时悬空的端点不报告电压。</p></section></div>`;
 restore();
 const sample=api.latest(),r=sample?.readings;
 const measure=q=>{if(!r)throw Error(api.inspect().error||'没有读数，请检查供电、接地和负载');return I.pin(r,q)};
 const read=()=>{
   try{
     const result=f(measure(val('iRed'))-measure(val('iBlack')));
     put('iReading',result);put('iTime','t = '+f(sample.time,'s'));by('iLog').disabled=false;
   }catch(err){put('iReading','—');put('iTime',err.message);by('iLog').disabled=true}
 };
 by('netlist').innerHTML=table(['节点','电位','连接的端点','测量'],n.map((net,j)=>{
   const points=net.refs.filter(k=>E.at(doc,k.split(':')[0])?.type!=='junction');
   const k=net.ground?'GND':points.find(k=>r?.[k.split(':')[0]])||points[0];if(!k)return '';
   let voltage;try{voltage=f(measure(k))}catch{voltage='—'}
   const names=points.map(k=>E.pinName(doc,k));
   return row([net.ground?'GND':'N'+(j+1),voltage,'<div style="white-space:normal;min-width:118px">'+names.map(esc).join('　')+'</div>',`<button data-netpin="${k}" data-lead="iRed" style="color:#ff9789">红</button> <button data-netpin="${k}" data-lead="iBlack">黑</button>`]);
 }));
 by('netlist').onclick=e=>{const b=e.target.closest('[data-netpin]');if(b){by(b.dataset.lead).value=b.dataset.netpin;read()}};
 change('iRed',read);change('iBlack',read);read();
 click('iSwap',()=>{[by('iRed').value,by('iBlack').value]=[val('iBlack'),val('iRed')];read()});
 click('iGnd',()=>{by('iBlack').value='GND';read()});
 click('iLive',()=>{modal.close();PulseProbes.start()});
 click('iNodes',()=>{const arr=[val('iRed'),val('iBlack')];modal.close();PulseProbes.start(arr,true)});
 click('iLog',()=>log(E.pinName(doc,val('iRed'))+' − '+E.pinName(doc,val('iBlack'))+' = '+by('iReading').textContent+'　'+by('iTime').textContent));
 const flow=()=>put('iFlow',api.instant().flowOn?'隐藏电流方向':'显示电流方向');
 click('iFlow',()=>{api.flows(!api.instant().flowOn);flow()});flow();
}

// Four independently scaled traces on a common clock. Data and cursors use the same index.
const X0=112,DX=866;
function lines(w,h,n,top=0){
 let html='';
 for(let j=0;j<=8;j++)html+=`<path d="M${X0+j*DX/8} ${top}v${h-top}" stroke="#243746" stroke-width="1"/>`;
 for(let j=0;j<=n;j++)html+=`<path d="M${X0} ${top+(h-top)*j/n}h${DX}" stroke="#243746"/>`;
 return html;
}
function timeGraph(record,{logic=false,level=0,start=0,stop=record.count,trigger=-1}={}){
 const {data,keys,indices}=record;
 const size=stop-start,n=keys.length,h=logic?69:n===1?210:n===2?154:n===3?120:103,bottom=h*n+10;
 let html=lines(1000,bottom,n,10);
 const label=(x,y,q,c)=>`<text x="${x}" y="${y}" text-anchor="end" style="fill:${c}">${esc(q)}</text>`;
 for(let j=0;j<keys.length;j++){
   const arr=data.traces[j],k=keys[j],s=I.stats(arr,start,stop),col=color[indices[j]];
   let lo=logic?0:s.lo,hi=logic?1:s.hi;
   if(Math.abs(lo)<1e-9&&hi>1e-4)lo=0;
   if(hi-lo<1e-10){const pad=Math.max(.001,.08*Math.abs(hi));lo-=pad;hi+=pad}
   const y0=10+h*j+15,dy=h-28,yy=v=>+(y0+dy*(hi-v)/(hi-lo)).toFixed(2);
   html+=`<path d="M${X0} ${y0+dy/2}h${DX}" stroke="#263746" stroke-dasharray="4 5"/>`;
   html+=label(99,y0+2,logic?'1':f(hi,E.unit(k),3),'#93abba')+label(99,y0+dy+4,logic?'0':f(lo,E.unit(k),3),'#93abba')+label(99,y0+dy/2+5,(logic?'D':'CH')+(indices[j]+(logic?0:1))+' '+k.split(/[.:]/)[0],col);
   let path='',prior;
   for(let i=start;i<stop;i++){
     const v=logic?+(arr[i]>=level):arr[i],x=+(X0+DX*(i-start)/(size-1)).toFixed(1);
     if(prior===v&&i!==stop-1&&i+1<stop&&(logic?+(arr[i+1]>=level):arr[i+1])===v)continue;
     const y=yy(v);
     path+=!path?'M'+x+' '+y:logic?'H'+x+'V'+y:'L'+x+' '+y;
     prior=v;
   }
   html+=`<path d="${path}" stroke="${col}" class="trace"/>`;
 }
 for(let j=0;j<=8;j++){
   const t=data.times[Math.round(start+(size-1)*j/8)];
   html+=`<text x="${X0+j*DX/8}" y="${bottom+20}" text-anchor="${j===8?'end':'middle'}">${f(t,'s',4)}</text>`;
 }
 if(trigger>=start&&trigger<stop){
   const x=X0+DX*(trigger-start)/(size-1);
   html+=`<path stroke="#ffd288" stroke-dasharray="4 3" d="M${x} 8V${bottom}"/><path d="M${x-6} 2h12l-6 10Z" fill="#ffd288"/>`;
 }
 html+=['A','B'].map((k,j)=>`<g id="vCursor${k}"><path stroke="${j?'#ff98bb':'#b3dbff'}" stroke-width="1.4" stroke-dasharray="6 3" d="M0 10V${bottom}"/><rect x="-8" y="9" width="16" height="18" rx="3" fill="${j?'#ff98bb':'#b3dbff'}"/><text text-anchor="middle" y="22" style="fill:#0a1a2b">${k}</text></g>`).join('');
 return `<svg id="captureGraph" viewBox="0 0 1000 ${bottom+33}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="同一时轴上的信号波形"><rect width="100%" height="100%" fill="#0b151f"/>${html}</svg>`;
}
function cursors(rec,logic,level){
 const {data,keys,indices,start,stop}=rec;
 const read=()=>{
   const [a,b]=['A','B'].map(k=>{
     const i=+val('cursor'+k);
     by('vCursor'+k).setAttribute('transform','translate('+(X0+DX*(i-start)/(stop-start-1))+' 0)');
     put('time'+k,f(data.times[i],'s',4));return i;
   });
   const delta=data.times[b]-data.times[a];
   put('deltaTime','Δt '+f(delta,'s')+(delta?'　1/|Δt| '+f(1/Math.abs(delta),'Hz',4):''));
   by('scopeValues').innerHTML=table(['通道','A','B','B − A','峰峰值','有效值','平均值','沿频率'],keys.map((k,j)=>{
     const arr=data.traces[j],unit=E.unit(k),v=x=>f(x,unit,4),s=I.stats(arr,start,stop);
     const hz=I.frequency(arr.subarray(start,stop),data.dt,logic?level:undefined);
     return row([`<b class="signal" style="--tint:${color[indices[j]]}">${logic?'D'+indices[j]:'CH'+(indices[j]+1)} · ${k}</b>`,v(arr[a]),v(arr[b]),v(arr[b]-arr[a]),v(s.pp),v(s.rms),v(s.mean),hz?f(hz,'Hz',4):'—']);
   }));
 };
 const slider=k=>`<label>游标 ${k}　<span id="time${k}"></span><input aria-label="游标 ${k}" type="range" step="1" min="${start}" max="${stop-1}" id="cursor${k}" value="${Math.round(start+(stop-start-1)*(k==='A'?.25:.75))}"></label>`;
 by('scopeCursors').innerHTML=slider('A')+slider('B')+'<span id="deltaTime"></span>';
 by('cursorA').oninput=by('cursorB').oninput=read;
 const graph=by('captureGraph');
 let k='';
 const drag=e=>{
   if(!k)return;
   const r=graph.getBoundingClientRect(),u=((e.clientX-r.left)*1000/r.width-X0)/DX;
   by('cursor'+k).value=Math.round(start+u*(stop-start-1));read();
 };
 graph.onpointerdown=e=>{
   const r=graph.getBoundingClientRect(),x=start+(stop-start-1)*((e.clientX-r.left)*1000/r.width-X0)/DX;
   k=Math.abs(+val('cursorA')-x)<=Math.abs(+val('cursorB')-x)?'A':'B';
   graph.setPointerCapture(e.pointerId);drag(e);
 };
 graph.onpointermove=drag;graph.onlostpointercapture=()=>{k=''};read();
}

function scope(logic){
 const presets=initial(),fg=doc.parts.find(p=>p.type==='generator'&&p.wave>=5);
 if(logic&&fg){
   const clk=doc.parts.find(p=>['generator','square'].includes(p.type)&&p!==fg);
   presets.unshift(fg.id+'.v',clk?clk.id+'.v':'');
 }
 const picks=[['','关闭'],...wireChoices.filter(([k])=>!logic||E.unit(k)==='V')];
 const signals=Array.from({length:4},(_,j)=>{
   let q=presets[j];
   if(logic&&j>=2)q='';
   return select('osc'+j,'<b class="signal" style="--tint:'+color[j]+'">'+(logic?'D'+j+(j===0?' · 数据':j===1?' · 时钟':''):'CH'+(j+1))+'</b>',picks,q);
 }).join('');
 panel.innerHTML=`<div class="inRow"><h3>${logic?'数字波形与字节解码':'四通道采集'}</h3><span class="fill"></span><small>从零初态采集，调整设置后重新采样</small></div>
 <div class="formGrid">${signals}</div>
 <div class="formGrid">
 ${select('spanRatio','时基 · '+f(doc.base,'s')+'/格',scaleOptions,1)}
 ${logic?
   select('protocol','解码规则',[['uart','UART · 8N1'],['i2c','I²C · 字节 + ACK'],['spi','SPI · 8 位 MSB'],['bits','只看逻辑电平']],fg?['uart','i2c','spi'][fg.wave-5]:'bits')+
   input('logicRate','UART 波特率',fg?.freq||9600)+select('clockEdge','SPI 有效沿',[['rise','上升沿'],['fall','下降沿']])+input('bitOffset','解码前跳过采样点数',0)
   :select('triggerChannel','触发源',[['-1','自由采集'],...[1,2,3,4].map((k,j)=>[j,'CH'+k])],-1)+select('clockEdge','触发边沿',[['rise','上升沿'],['fall','下降沿']])}
 ${input('edgeLevel',logic?'逻辑门限 · V':'触发电平 · V / A / W',logic?1.65:0)}
 <button id="captureRun" class="exe">重新采集</button></div>
 <div id="oscOut" hidden><div class="chart" id="scopeImage"></div>
 <div class="readFlex" id="scopeCursors"></div>
 <div id="decoder"></div><div id="scopeValues"></div>
 <div class="inRow"><button id="csvTraces">导出采样 CSV</button><button id="noteTraces">记录游标</button><small id="sampleText"></small></div></div>
 <p class="mt">${logic?'选择 D0 数据、D1 时钟。UART 采用 8N1 帧，第一点若为低电平则尝试当作起始位。I²C 在 SCL 上升沿按 8 + 1 解码，SPI 从选定采样点按 8 位分组，不判断片选。使用仿真示例中的串口或总线字节可直接练习。':'四路独立纵轴，横轴共用。选择触发后按第一条符合条件的边沿对齐。沿频率根据当前窗口内的上升沿间隔估算。点击或拖动最靠近的游标，表中可比较同一时刻的信号。'}</p>`;
 restore();
 const capture=()=>{
   by('oscOut').hidden=true;
   const indices=[0,1,2,3].filter(i=>val('osc'+i)),keys=indices.map(j=>val('osc'+j));
   if(!keys.length)throw Error('请至少打开一个通道');
   const count=1920,level=num('edgeLevel'),dt=doc.base*8*Number(val('spanRatio'))/count;
   const selectIndex=logic?-1:Number(val('triggerChannel')),step=selectIndex===-1?count:count*2;
   if(selectIndex!==-1&&!indices.includes(selectIndex))throw Error('请先打开所选的触发通道');
   const data=I.capture(doc,keys,{count:step,span:dt*step});
   ensureActive(data,keys);
   let start=0,trigger=-1,tip='';
   if(selectIndex>=0){
     const found=I.edges(data.traces[indices.indexOf(selectIndex)],level,val('clockEdge'));
     trigger=found.find(i=>i>=count/4&&i<count*1.25)??found[0]??-1;
     if(trigger<0)tip='未找到触发沿，显示起始时窗。请检查触发电平。';
     else start=Math.min(step-count,Math.max(0,trigger-count/4));
   }
   const stop=start+count,rec={data,indices,keys,start,stop,count};
   by('scopeImage').innerHTML=timeGraph(rec,{logic,level,start,stop,trigger});
   by('oscOut').hidden=false;by('decoder').innerHTML='';cursors(rec,logic,level);
   put('sampleText','每格 '+f(dt*count/8,'s')+'　采样间隔 '+f(dt,'s')+'　'+count+' 点'+(trigger>=0?'　触发 '+f(data.times[trigger],'s'):''));
   click('csvTraces',()=>csv('PulseLab-采样',[
     ['t (s)',...keys.map((k,j)=>'CH'+(indices[j]+1)+' '+k+' ('+E.unit(k)+')')],
     ...Array.from({length:count},(_,j)=>[data.times[start+j],...data.traces.map(t=>t[start+j])])
   ]));
   click('noteTraces',()=>log(by('deltaTime').textContent+'　'+keys.map((k,j)=>k+' '+['A','B'].map(ab=>f(data.traces[j][+val('cursor'+ab)],E.unit(k))).join(' → ')).join('，')));
   if(doc.parts.some(p=>C.source(p)&&dt*p.freq>.125))tip='每周期可见采样点较少，建议缩短时基以减少混叠。';
   if(logic&&val('protocol')!=='bits'){
     const mode=val('protocol'),offset=num('bitOffset',0,count-1);
     if(!Number.isInteger(offset))throw Error('采样点数应为整数');
     if(!indices.includes(0)||mode!=='uart'&&!indices.includes(1))throw Error('D0 接数据。同步总线还需要 D1 接时钟。');
     const words=I.decode({signal:data.traces[indices.indexOf(0)],clock:data.traces[indices.indexOf(1)],dt,threshold:level,mode,offset,edge:val('clockEdge'),rate:mode==='uart'?num('logicRate',1):1});
     by('decoder').innerHTML=words.length?table(['时间','十六进制','二进制 · 高位在左','十进制','状态'],words.map(w=>row([f(data.times[w.i],'s'),'0x'+w.value.toString(16).toUpperCase().padStart(2,'0'),w.value.toString(2).padStart(8,'0'),w.value,w.flag],w.flag.includes('异常')?'alarm':''))):'<p class="mt warn">当前窗口没有完整字节。检查信号类型、采样门限与时间跨度。</p>';
   }
   if(tip)alert(tip,true);
 };
 for(const el of all('.formGrid select,.formGrid input',panel))el.oninput=()=>{by('oscOut').hidden=true;alert('设置已更改，点「重新采集」获取新波形。')};
 click('captureRun',capture);capture();
}

function plotSweep(points,qty,ux,uy,kind){
 const rows=points.filter(r=>Number.isFinite(r.y)),list=rows.map(p=>p.y),high=Math.max(...list),low=Math.min(...list),size=high===low?Math.abs(high)*.05||1:(high-low)*.1;
 const top=high+size,bottom=low-size,w=DX;
 const sy=y=>+(270-240*(y-bottom)/(top-bottom)).toFixed(2);
 const sx=i=>X0+w*(i/(points.length-1));
 let tags=lines(1000,270,4,30),d='';
 for(let i=0;i<5;i++){
   const y=bottom+(top-bottom)*i/4;
   tags+=`<text x="98" y="${sy(y)+4}" text-anchor="end">${f(y,uy,4)}</text>`;
 }
 for(const i of new Set([0,.25,.5,.75,1].map(c=>Math.round((points.length-1)*c)))){
   tags+=`<text x="${sx(i)}" y="296" text-anchor="${i===points.length-1?'end':'middle'}">${f(points[i].x,ux,4)}</text>`;
 }
 let gap=true;
 for(let i=0;i<points.length;i++){
   const {x,y}=points[i];
   if(!Number.isFinite(y)){gap=true;continue}
   if(kind==='lin'||kind==='log')d+=(gap?'M':'L')+sx(i)+' '+sy(y);gap=false;
   tags+=`<circle data-dot="${i}" r="4.2" cx="${sx(i)}" cy="${sy(y)}" fill="${color[0]}" stroke="#071922"><title>${f(x,ux)} → ${f(y,uy)}</title></circle>`;
 }
 return `<div class="chart"><svg viewBox="0 0 1000 328" role="img" aria-label="扫描结果"><text x="112" y="17">${esc(qty)} (${uy})</text>${tags}<path class="trace" d="${d}" stroke="${color[0]}"/><text x="545" y="319" text-anchor="middle">${ux?'参数值'+(kind==='log'?' · 对数刻度':''):'样本编号'}</text></svg></div>`;
}
function sweep(spread){
 const fields=E.fields(doc);
 if(!fields.length){panel.innerHTML='<div class="frame">当前电路没有可连续调节的参数。试试电阻分压器或 RC 滤波器。</div>';return}
 const list=fields.map(o=>[o.path,o.name+' · '+f(o.v,o.unit)]);
 const choose=fields.find(o=>o.id===api.inspect().selected&&o.v>0)||fields.find(o=>o.v>0)||fields[0];
 const first=initial().filter(p=>E.at(doc,p.split('.')[0])?.type!=='dc')[0];
 const ks=spread?[['corners','上下限全部组合'],['random','均匀随机抽样']]:[['lin','线性扫描'],['log','对数扫描']];
 panel.innerHTML=`<div class="columns"><section class="frame"><h3>${spread?'元件容差':'改变一个参数'}</h3>
 <div class="formGrid">${select('scanParam','主参数',list,choose.path)}</div>
 <div class="two">${select('scanKind','方法',ks,ks[0][0])}${input('scanCount',spread?'随机样本数':'取点数',spread?32:13)}</div>
 ${spread?`<div class="two mt">${input('spreadPercent','相对容差 ± %',5)}${input('spreadSeed','随机种子',237)}</div>
 <details open id="spreadExtra"><summary>一起变化的参数</summary><div class="marks" id="spreadChecks"></div></details>`:
 `<div class="two mt">${input('scanFrom','起点','', 'text')}${input('scanTo','终点','','text')}</div>`}
 <div class="formGrid">${select('scanRead','观察量',wireChoices,first)}${select('scanType','统计方式',Object.entries(modeSummary),'end')}</div>
 <div class="inRow"><button class="exe" id="goSweep">开始计算</button><button id="stopSweep" disabled>停止</button><small id="scanProgress"></small></div>
 <p>${spread?'主参数一定参加。端点法最多 6 个参数，随机法最多 8 个，可重复同一组随机数。抽样与端点只能描述已测试的组合。':'支持工程单位，如 1kΩ 和 47uF。每点均从零储能开始，使用当前电路的 8 格时窗。'}</p></section>
 <section class="frame" id="scanResults"><h3>结果对照</h3><p>选定观察量后点开始计算。可以点击结果表中的编号临时试用这组元件值。</p></section></div>`;
 const param=()=>fields.find(o=>o.path===val('scanParam'));
 const reset=()=>{
   const a=param(),unit=a.unit;
   if(spread){
     by('spreadChecks').innerHTML=fields.filter(b=>b!==a&&b.v!==0).map(b=>`<label title="${esc(b.name)}"><input type="checkbox" data-plus="${b.path}">${b.path.endsWith('.value')?b.id:esc(b.name)}</label>`).join('')||'<small>仅主参数</small>';
   }else{
     const range=a.v>0?[a.v*.5,a.v*1.5]:a.v===0?[0,1]:[a.v*1.5,a.v*.5];
     for(const [j,k] of ['scanFrom','scanTo'].entries()){
       putLabel(k,(j?'终点':'起点')+' · '+unit);by(k).value=+range[j].toPrecision(7);
     }
   }
 };
 const putLabel=(k,v)=>{by(k).parentElement.querySelector('span').textContent=v};
 const fieldValue=(k,u)=>C.units[u]?C.parseValue(val(k),u,1)?.value:num(k);
 restore();reset();
 const kind=()=>{by('scanCount').disabled=val('scanKind')==='corners';if(spread)by('spreadSeed').disabled=by('scanCount').disabled};
 kind();
 const stop=()=>{epoch++;by('goSweep').disabled=false;by('stopSweep').disabled=true};
 const invalidate=()=>{stop();put('scanProgress','');put('scanResults','参数已调整，重新计算可查看最新结果。')};
 for(const el of all('input,select',panel))el.onchange=()=>{invalidate();if(el.id==='scanParam')reset();if(el.id==='scanKind')kind()};
 if(spread)by('spreadChecks').onchange=invalidate;
 click('stopSweep',()=>{stop();put('scanProgress','已停止')});
 click('goSweep',async()=>{
   const field=param(),k=val('scanRead'),uy=E.unit(k),ux=spread?'':field.unit,fn=val('scanType'),method=val('scanKind');
   const plans=E.plans(doc,field.path,{kind:method,n:method==='corners'?2:num('scanCount',2,121),...spread?{
     tol:num('spreadPercent',.00001,99.99)/100,seed:num('spreadSeed',0,4294967295),group:all('[data-plus]:checked').map(b=>b.dataset.plus)
   }:{from:fieldValue('scanFrom',ux),to:fieldValue('scanTo',ux)}});
   const me=epoch;
   by('goSweep').disabled=true;by('stopSweep').disabled=false;
   const out=by('scanResults');out.innerHTML='<h3>正在逐点复测…</h3><progress class="full" id="scanBar" max="'+plans.length+'"></progress>';
   let last=performance.now();
   for(let j=0;j<plans.length;j++){
     if(me!==epoch||!modal.open)return;
     const q=plans[j];
     try{q.y=E.evaluate(E.apply(doc,q.changes),k,fn)}catch(e){q.error=e.message}
     by('scanBar').value=j+1;put('scanProgress',(j+1)+' / '+plans.length);
     if(performance.now()-last>=26){await new Promise(resolve=>setTimeout(resolve,1));last=performance.now()}
   }
   if(me!==epoch)return;
   by('goSweep').disabled=false;by('stopSweep').disabled=true;
   const ok=plans.filter(q=>Number.isFinite(q.y)),ys=ok.map(q=>q.y);
   if(!ok.length){out.innerHTML='<h3>所有点都没有有效读数</h3><p>'+esc(plans[0].error||'检查测点和元件参数')+'</p>';return}
   const z=I.stats(ys),brief='最小 '+f(z.lo,uy)+'　最大 '+f(z.hi,uy)+'　均值 '+f(z.mean,uy);
   const items=plans.map((q,i)=>row([q.error?i+1:`<button data-evalrow="${i}">${i+1} ↗</button>`,
     q.changes.map(([path,v])=>{const o=fields.find(a=>a.path===path);return esc(o.name+' '+f(v,o.unit))}).join('<br>'),q.error?esc(q.error):f(q.y,uy)],q.error?'alarm':''));
   out.innerHTML=`<div class="inRow"><h3>${k} · ${modeSummary[fn]}</h3><span class="fill"></span><small>有效 ${ok.length} / ${plans.length}</small></div>
    ${stats([['最小',f(z.lo,uy)],['最大',f(z.hi,uy)],['均值',f(z.mean,uy)],['标准差',f(z.ac,uy)]])}
    ${plotSweep(plans,k,ux,uy,method)}
    <div class="inRow mt"><button id="scanExport">导出 CSV</button><button id="scanLog">记笔记</button></div>
    <p>下表点击编号即可试用参数。试用副本不会覆盖原电路。</p>${table(['序号','参数',k+' · '+uy],items)}`;
   click('scanExport',()=>csv('PulseLab-参数分析',[['编号',...plans[0].changes.map(([q])=>q+' ('+fields.find(o=>o.path===q).unit+')'),k+' ('+uy+')','备注'],...plans.map((q,j)=>[j+1,...q.changes.map(a=>a[1]),q.y??'',q.error||''])]));
   click('scanLog',()=>log(field.name+' · '+k+' '+modeSummary[fn]+'　'+brief));
   out.onclick=e=>{
     const b=e.target.closest('[data-evalrow],[data-dot]');if(!b)return;
     const q=plans[+(b.dataset.evalrow??b.dataset.dot)];if(!q||q.error)return;
     testCopy(E.apply(doc,q.changes),'参数试用 · '+q.changes.map(([path,v])=>path+' = '+precision(v)).join('，'),false);
   };
 });
}
function testCopy(d,desc,isFault=true){
 if(H.mode()==='inject'){alert('请先返回画布并结束上次试用。',true);return}
 modal.close();H.inject(d,desc,isFault);
}

const pickPart=(id,title,items=E.channels(doc))=>select(id,title,items.map(p=>[p.id,p.id+' · '+C.config[p.type].name]),api.inspect().selected);
function fault(){
 const faults=[['open','引脚开路'],['joint','虚焊 · 串联接触电阻'],['short','引脚间短接'],['gnd','对地短接'],['flip','交换引脚 0 与 1'],['drift','参数漂移']];
 const tips={
   open:'断开选定引脚，保留原节点的其余连线。若电路失去回路，测点可能悬空。',
   joint:'在引脚和原节点之间串联一个电阻，模拟焊点接触不良。可修改阻值，比较压降。',
   short:'所选引脚经过小电阻接到引脚 0。若选中引脚 0，就接到 1。小电阻为短路通路的等效阻抗。',
   gnd:'从当前引脚经小电阻接到参考地，观察供电电流和节点电压变化。',
   flip:'模拟装配方向错误，交换引脚 0、1。电阻这类对称元件反接通常只影响读数方向。',
   drift:'把目标参数乘以指定倍数，模拟用错规格或老化后的偏差。'
 };
 panel.innerHTML=`<div class="columns"><div class="frame"><h3>建立故障副本</h3><p>原工程、课程成绩和接线保持不变。</p>
  <div class="formGrid">${pickPart('faultPart','目标元件')}${select('faultKind','故障方式',faults)}</div>
  <div id="faultOpts"></div>
  <div class="formGrid">${select('faultRead','观察量',wireChoices,initial()[1]||initial()[0])}${select('faultStat','比较方式',Object.entries(modeSummary),'end')}</div>
  <button class="exe full" id="faultCompare">对比正常与故障</button><p id="faultTip" class="mt"></p></div>
  <div class="frame"><h3>用测量找依据</h3><p>先猜一猜哪个测点会变化，再进行对比。把故障注入工作台后，可以用红黑表笔继续定位。</p><div id="faultTable"></div></div></div>`;
 restore();
 function refresh(){
   const q=E.at(doc,val('faultPart')),kind=val('faultKind'),isR=['joint','short','gnd'].includes(kind);
   const params=E.fields(doc).filter(o=>o.id===q.id);
   by('faultOpts').innerHTML=`<div class="formGrid">${kind==='flip'?'':kind==='drift'?select('faultPath','漂移参数',params.map(o=>[o.path,o.name]))+input('faultFactor','变化倍数',2):select('faultPin','选中引脚',C.pins(q).map(i=>[i,i+' · '+E.describePin(q,i)]))}${isR?input('faultOhms','等效阻值 · Ω',kind==='joint'?100:.05):''}</div>`;
   put('faultTip',tips[kind]);
   put('faultTable','');
 }
 refresh();change('faultPart',refresh);change('faultKind',refresh);
 panel.oninput=()=>{if(current==='fault')put('faultTable','')};
 click('faultCompare',()=>{
   const target=val('faultPart'),kind=val('faultKind'),pin=by('faultPin')?+val('faultPin'):0;
   const opt=kind==='drift'?{path:val('faultPath'),factor:num('faultFactor',.0001,1e5)}:by('faultOhms')?{ohms:num('faultOhms',.001,1e8)}:{};
   const d=E.inject(doc,target,kind,pin,opt),qty=val('faultRead'),fn=val('faultStat');
   const title=target+' · '+faults.find(s=>s[0]===kind)[1]+(opt.factor?' · '+opt.path+' × '+opt.factor:kind==='flip'?'':' · '+E.describePin(E.at(doc,target),pin)+(opt.ohms?' · '+f(opt.ohms,'Ω'):''));
   const calc=document=>{
     try{const q=E.evaluate(document,qty,fn);return {q,s:f(q,E.unit(qty))}}catch(e){return {s:e.message}}
   };
   const a=calc(doc),b=calc(d);
   const change=Number.isFinite(a.q+b.q)?f(b.q-a.q,E.unit(qty)):'无法比较';
   const report=title+'　'+qty+' '+modeSummary[fn]+'　'+a.s+' → '+b.s;
   by('faultTable').innerHTML=`<hr><strong>${esc(title)}</strong><p>${qty} · ${modeSummary[fn]}</p>
    ${stats([['原电路',esc(a.s)],['故障副本',esc(b.s)],['变化量',change]])}
    <div class="inRow"><button class="exe" id="boardFault">注入画布</button><button id="faultNote">记入笔记</button></div><p>临时改动独立于课程的「故障排查」。上板后点「撤销故障」回到原电路。</p>`;
   click('boardFault',()=>testCopy(d,title));click('faultNote',()=>log(report));
 });
}
const availableLimits=new Map();
function limits(){
 const limits=availableLimits.get(owner)||Object.create(null);
 availableLimits.set(owner,limits);
 const unit=['V','A','W'];
 const items=E.channels(doc);
 panel.innerHTML=`<div class="columns">
  <div class="frame"><h3>设定练习额定值</h3><p>预填值是课堂假设。用手册数据练习时请改成与该工况相符的实际额定值。未填写的项跳过。</p>
   <div class="formGrid">${pickPart('ratingPart','元件',items)}</div><div id="limitFields"></div>
   <div class="inRow"><button class="exe" id="checkLimits">应用并检查</button><button id="resetLimits">本件恢复默认</button></div>
   <p class="mt">自定义额定值仅在本次页面中使用。黄字表示接近练习额定值，超过 100% 时提示可能损坏。</p></div>
  <div class="frame"><h3>应力与余量</h3><p>比较开机起 8 格内的 0、1 端电压峰值、端口 0 电流峰值和正的平均吸收功率。多端口元件合计各端口功率，列出的数值按教学模型计算。</p>
   <div id="ratingList"></div>
   <p>本检查不含环境温升、脉冲耐量、安全工作区和所有控制脚限制。容性感性元件在启动阶段会储能，平均输入功率可能包含这部分能量。没有预设值的器件可自行填写。</p>
  </div></div>`;
 restore();
 const fields=()=>{
   const p=E.at(doc,val('ratingPart')),v=Object.hasOwn(limits,p.id)?limits[p.id]:E.ratings[p.type]||[];
   by('limitFields').innerHTML=`<div class="formGrid">${['端电压 · V','端电流 · A','平均功率 · W'].map((s,j)=>input('rating'+j,s,v[j]??'')).join('')}</div>`;
 };
 fields();
 const mark=(v,n,j)=>n>0?f(v,unit[j],4)+' / '+f(n,unit[j],4):'—';
 const scan=()=>{
   const result=by('ratingList');
   result.innerHTML='';
   const rows=E.stress(doc,{limits}).filter(r=>r.max.some(x=>x>0));
   const failed=rows.filter(r=>r.ratio>1+1e-7),near=rows.filter(r=>r.ratio>=.8&&r.ratio<=1+1e-7);
   result.innerHTML=stats([['参与检查',rows.length],['达到 80% 至 100%',near.length],['超出额定值',failed.length]])+
    `<p class="${failed.length?'warn':''}">${failed.length?'存在损坏风险 · '+failed.map(r=>r.id+' '+['电压','电流','功率'][r.fractions.indexOf(r.ratio)]+'超限').join('，'):rows.length?'所检查的端口均在练习范围内。':'没有可检查的已连接元件，请先接线或设置额定值。'}</p>`+
    table(['元件','最高占用','电压 / 限值','电流 / 限值','功率 / 限值'],rows.map(r=>row([`<button data-rate="${r.id}">${r.id}</button>`,+(100*r.ratio).toFixed(2)+'%',...r.value.map((v,j)=>mark(v,r.max[j],j))],r.ratio>1+1e-7?'alarm':r.ratio>=.8?'caution':'')))+
    '<div class="inRow"><button id="noteLimits">记入笔记</button><button id="showRated">回画布定位选中元件</button></div>';
   result.onclick=e=>{const b=e.target.closest('[data-rate]');if(b){by('ratingPart').value=b.dataset.rate;fields();by('ratingPart').scrollIntoView({block:'nearest'})}};
   click('showRated',()=>{const k=val('ratingPart');modal.close();api.reveal(k)});
   click('noteLimits',()=>log(rows.map(r=>r.id+' '+precision(100*r.ratio)+'%').join('，')||'没有已设置的额定值'));
 };
 change('ratingPart',fields);
 click('checkLimits',()=>{
   const id=val('ratingPart');limits[id]=unit.map((_,j)=>val('rating'+j)===''?null:num('rating'+j,1e-15,1e12));scan();
 });
 click('resetLimits',()=>{delete limits[val('ratingPart')];fields();scan()});
 scan();
}

function packages(){
 panel.innerHTML=`<div class="inRow"><h3>符号、外观与焊盘</h3><span class="fill"></span>${pickPart('packPart','画布元件')}${select('packType','封装示例',[])}</div>
 <div class="mt" id="packView"></div>
 <div class="inRow mt"><button id="pinCheck" class="exe">练习找引脚</button><button id="highlightLead">在画布上定位此脚</button><span id="pinPrompt"></span></div>
 <div id="leadTable"></div>
 <small>没有指定实际型号时，图中脚序仅用于这张练习卡。外形和焊盘是辨认示意，未经尺寸校验。制板前请按手册核对顶视图、底视图、散热焊盘和推荐封装。</small>`;
 restore();
 let part,choices,curr=0,quiz=-1,active;
 const draw=()=>{
   active=choices[+val('packType')||0];
   const selected=quiz===-1?curr:-2;
   const n=Devices.get(part)?.ports.length||C.pins(part).length;
   const sx=n>3?320:228,sy=n>3?222:190;
   const symbol=api.schematic(part).replaceAll('fill="#182630"','fill="#192631"');
   by('packView').innerHTML=`<div class="pkgViews">
     <figure><figcaption>01 · 原理图符号</figcaption>
       <svg viewBox="${-sx/2} ${-sy/2} ${sx} ${sy}" aria-label="原理图符号"><g fill="none" stroke-linejoin="round" stroke-linecap="round">${symbol}</g>
       ${C.pins(part).map(i=>{const {x,y}=C.port({...part,x:0,y:0,rot:0},i);return `<circle data-pad="${i}" cx="${x}" cy="${y}" r="6" fill="${i===selected?'#78ffcf':'#12202b'}" stroke="${i===selected?'#5dffbf':'#e1e9e8'}" stroke-width="2"/>`}).join('')}</svg>
     </figure>
     <figure><figcaption>02 · 外观示意</figcaption>${LabPackages.draw(part,active,selected)}</figure>
     <figure><figcaption>03 · PCB 顶视图</figcaption>${LabPackages.draw(part,active,selected,true)}</figure></div>
     <div class="frame mt"><strong>${esc(C.config[part.type].name)} · ${esc(active.label)}</strong><p>${active.tip}</p></div>`;
   const nets=E.nets(doc);
   by('leadTable').innerHTML=quiz>=0?'':table(['仿真端口','功能或参考方向','示例焊盘','同节点端点'],C.pins(part).map(k=>{
     const key=part.id+':'+k,net=nets.find(row=>row.refs.includes(key)),others=net?.refs.filter(p=>p!==key&&E.at(doc,p.split(':')[0]).type!=='junction')||[];
     return row([`<button data-pad="${k}">${esc(key)}</button>`,esc(E.describePin(part,k)),active.order.indexOf(k)+1,others.map(q=>esc(E.pinName(doc,q))).join('　')||'—'],k===curr?'bright':'');
   }));
   by('highlightLead').hidden=quiz>=0;
   put('pinCheck',quiz>=0?'查看答案':'练习找引脚');
 };
 function choose(){
   part=E.at(doc,val('packPart'));choices=LabPackages.choices(part);
   by('packType').innerHTML=options(choices.map((o,j)=>[j,o.label]),0);
   curr=0;quiz=-1;put('pinPrompt','点击端点或焊盘，对照下表。');draw();
 }
 by('packView').onclick=by('leadTable').onclick=e=>{
   const b=e.target.closest('[data-pad]');if(!b)return;
   const i=+b.dataset.pad;
   if(quiz>=0){
     if(!b.closest('figure:last-child')){put('pinPrompt','请在右侧 PCB 顶视图上选焊盘。');return}
     if(quiz!==i){put('pinPrompt','你点到的是 '+E.describePin(part,i)+'。再找一找 '+E.describePin(part,quiz)+'。');return}
     put('pinPrompt','正确，'+E.describePin(part,i)+' 对应焊盘 '+(active.order.indexOf(i)+1)+'。');
     quiz=-1;
   }else put('pinPrompt',E.describePin(part,i)+' ↔ 焊盘 '+(active.order.indexOf(i)+1));
   curr=i;draw();
 };
 choose();change('packPart',choose);change('packType',()=>{quiz=-1;curr=0;put('pinPrompt','请重新核对脚序。');draw()});
 click('pinCheck',()=>{
   if(quiz>=0){curr=quiz;quiz=-1;put('pinPrompt',E.describePin(part,curr)+' 对应示例焊盘 '+(active.order.indexOf(curr)+1))}
   else{quiz=(curr+1+Math.floor(Math.random()*(C.pins(part).length-1)))%C.pins(part).length;put('pinPrompt','请在 PCB 顶视图点出 '+E.describePin(part,quiz)+'。')}
   draw();
 });
 click('highlightLead',()=>{modal.close();api.flash([part.id+':'+curr])});
}
globalThis.PulseTools={open};
})();
