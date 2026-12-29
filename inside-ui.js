(()=>{
'use strict';
const X=PulsePlus,{e,g,btn,html,select,title,body,msg,$,draw,save}=X,I=LabInside,D=LabDrills;
const colors=['#006d63','#205a9b','#a54b16'];
let p,frame=0,running=false,start=0,last=0;
function enter(n,args){
 const id=LabDepth.lesson(n).inside;
 const s=I.state(g(),id);
 p={n,id,s,focus:false,d:I.list[id-1],m:I.run(id,s.values),base:s.pin?I.run(id,s.pin):null,speed:1};
 save();
}
const units=(m,x)=>I.f(x,5)+' '+m.unit;
const raw=(xs,d)=>d.fields.map((it,i)=>it.name+' '+I.f(xs[i],6)+' '+it.unit).join('　');
function chart(){
 const {m,base}=p,cur=I.traces(m,280),old=base?I.traces(base,280):[],span=Math.max(m.end,base?.end||0);
 p.span=span;
 const width=652,height=m.traces.length*72+29;
 const x=t=>78+560*t/span;
 p.cursor=x;
 const parts=m.traces.map(({title,unit},i)=>{
   const raw=[...cur,...old].map(row=>row.v[i]);
   let lo=Math.min(0,...raw),hi=Math.max(0,...raw);if(hi===lo)hi=lo+1;
   const bottom=66+i*72,scale=v=>bottom-50*(v-lo)/(hi-lo);
   const plot=(a,b)=>`<polyline points="${a.map(z=>x(z.t).toFixed(2)+','+scale(z.v[i]).toFixed(2)).join(' ')}" stroke="${b?'#93a1ae':colors[i]}" fill="none" stroke-width="${b?1.8:2.6}" stroke-linejoin="round" ${b?'stroke-dasharray="6 4"':''}/>`;
   return `<path d="M78 ${bottom-50}H638M78 ${bottom}H638" stroke="#d7e4e4" stroke-width="1"/>
    <path d="M78 ${scale(0)}H638" stroke="#a4bfbd" stroke-width="1" stroke-dasharray="4 5"/>
    <g fill="${colors[i]}" font-size="14" text-anchor="end"><text x="71" y="${bottom-42}">${I.f(hi,3)}</text><text x="71" y="${bottom-18}" font-size="13" font-weight="600">${e(unit)}</text><text x="71" y="${bottom}">${I.f(lo,3)}</text></g>
    ${base?plot(old,true):''}${plot(cur,false)}`;
 }).join('');
 return `<div class="inWave" id="inWave"><div class="inReadings">${m.traces.map((q,j)=>`<div style="--ch:${colors[j]}"><span>${e(q.title)}</span><strong id="inReading${j}"></strong></div>`).join('')}</div>
 <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="多轨波形，单击可定位时间">
 ${[0,.25,.5,.75,1].map(r=>`<path d="M${x(span*r)} 7V${height-26}" stroke="#e1ebeb"/>`).join('')}
 ${parts}
 <g font-size="14" fill="#526775"><text x="78" y="${height-4}">0</text><text x="358" y="${height-4}" text-anchor="middle">${units(m,span/2)}</text><text x="642" y="${height-4}" text-anchor="end">${units(m,span)}</text></g>
 <path id="inProbe" d="M0 6V${height-26}" stroke="#174842" stroke-width="1.8"/><circle id="inDot" cy="6" r="4" fill="#174842"/></svg>
 <small>${base?'灰虚线为保留的原波形，横轴时间与纵轴量程一致。短记录在末端结束。':'点波形或拖时间轴定位。各轨纵轴独立，横轴为实际时间。'}</small></div>`;
}
function pause(){
 cancelAnimationFrame(frame);frame=0;running=false;
 if($('inPlay'))$('inPlay').textContent='播放';
}
function paint(){
 const {m,s,id}=p,z=m.read(m.end*s.progress/1000),stage=m.bands[z.at];
 const a=$('inArt');if(!a)return;
 a.innerHTML=I.art(id,m,z,s.values,s.part);
 $('inClock').textContent=units(m,z.t);
 $('inScrub').value=s.progress;
 $('inScrub').setAttribute('aria-valuetext',units(m,z.t));
 $('inStory').textContent=stage[2];
 $('inStoryTitle').textContent=stage[1];
 for(const b of body.querySelectorAll('[data-segment]'))b.setAttribute('aria-pressed',String(+b.dataset.segment===z.at));
 $('inProbe').setAttribute('transform','translate('+p.cursor(z.t)+',0)');
 $('inDot').setAttribute('cx',p.cursor(z.t));
 m.traces.forEach((t,i)=>{$('inReading'+i).textContent=I.f(z.v[i],5)+' '+t.unit});
}
function step(now){
 if(!running)return;
 if(!last||now-last>=40){
    last=now;
    p.s.progress=I.sat(Math.round((now-start)*p.speed/14),0,1000);
    paint();if(p.s.progress>=1000){pause();save();return}
 }
 frame=requestAnimationFrame(step);
}
function play(){
 if(running){pause();save();return}
 if(p.s.progress===1000)p.s.progress=0;
 running=true;last=0;start=performance.now()-14*p.s.progress/p.speed;
 $('inPlay').textContent='暂停';frame=requestAnimationFrame(step);
}
function move(value,persist=true){
 pause();p.s.progress=I.sat(Math.round(value),0,1000);paint();if(persist)save();
}
function stages(){
 const {m,s}=p;
 return `<div class="inPlayBar">
 ${btn('inPlay','播放','primary','id="inPlay"')+btn('inStart','归零')}
 <input type="range" id="inScrub" data-field="inScrub" min="0" max="1000" step="1" value="${s.progress}" aria-label="拖动时间轴"><output id="inClock"></output>
 <select aria-label="演示速度" data-field="inSpeed">${X.opts([[.5,'0.5×'],[1,'1×'],[2,'2×']],p.speed)}</select></div>
 <div class="inPhases">${m.bands.map(([t,name],i)=>btn('inPhase:'+i,name,'','data-segment="'+i+'" title="'+e(units(m,t))+' 起"')).join('')}</div>
 <div class="inStory"><b id="inStoryTitle"></b><span id="inStory"></span></div>`;
}
function theory(){
 const {d,s,n,id,m}=p;
 return `<div class="ppCard ppStack">
 <h4 class="inExplain">点图中编号，追踪内部过程</h4><div class="ppRow">
 ${d.parts.map(([txt],i)=>btn('inPart:'+i,(i+1)+' · '+txt,'','aria-pressed="'+(s.part===i)+'"')).join('')}</div>
 <p>${e(d.parts[s.part][1])}</p>
 <h4>从结构读到波形</h4><p>${e(d.law)}</p>
 <div class="inLimits"><b>模型条件</b>　${e(d.conditions)}</div>
 <small>剖面、场强与载流子数量只表示趋势。亮色点线标出活动路径，器件内部的电荷运动按图中文字解释。动画放慢到约 14 秒一轮。</small>
 <div class="ppRow">${btn('to:deep:'+n,'回本课推导')+btn('to:motion:'+n,'看整条电路')+btn('to:product:'+n,'在产品中读图')}</div></div>
 ${LabRefs.view(id,true)}`;
}
function settings(){
 const {d,s,m,base}=p;
 return `<div class="ppCard ppStack inSetup"><div class="ppSplit"><h4>改变条件</h4><div class="ppRow">
 ${btn('inPin',base?'更新对照':'保留这组波形','subtle')+(base?btn('inClear','清除'):'')+btn('inDefault','参数复位','plain')}</div></div>
 <div class="inKnobs">${d.fields.map(({name,unit,values},i)=>select('inField'+i,name,values.map(v=>[v,v+' '+unit]),s.values[i])).join('')}</div>
 <div class="inFigures">${m.results.map(([k,v,u],i)=>`<div><small>${e(k)}</small><b>${I.f(v,6)} ${e(u)}</b>${base?'<small>原 '+I.f(base.results[i][1],5)+' '+e(u)+'</small>':''}</div>`).join('')}</div>
 ${base?msg('对照条件　'+raw(s.pin,d)):''}</div>`;
}
function checks(){
 const {d,id,s}=p,q=I.paper(id,s),ok=s.picked===s.aim+1;
 return `<div class="ppCard ppStack" id="inQuiz">
 <div class="ppSplit"><h4>结构辨认</h4><small>${d.title}</small></div>
 <p>${e(d.parts[s.aim][1])} 这段描述指图中哪一处？</p><div class="ppRow">
 ${d.parts.map(([t],i)=>btn('inPoint:'+i,i+1+' · '+t,'','aria-pressed="'+(s.picked===i+1)+'" '+(s.noted?'disabled':''))).join('')}</div>
 ${s.noted?msg(ok?'判断正确。可以点图对照其他区域。':'请看编号 '+(s.aim+1)+' 的 '+d.parts[s.aim][0]+'。'+d.parts[s.aim][1],ok?'ok':'bad'):''}
 <div class="ppRow">${s.noted?btn('inAgain',ok?'下一处':'重新辨认'):btn('inSymbol','检查位置','primary',s.picked?'':'disabled')}</div>
 <h4>换条件算一遍</h4>
 <div class="inLimits">本题单独给定参数，其他条件沿用模型。<br><b>${e(raw(q.values,d))}</b></div>
 <p>${e(q.ask)}</p>
 <div class="ppRow"><label class="mdNumber"><input data-field="inValue" type="text" aria-label="器件换算结果" placeholder="数值" maxlength="50" ${s.checked?'disabled':''} value="${e(s.typed)}"><span>${e(q.unit)}</span></label>
 ${s.checked?btn('inRetry',s.ok?'换一组参数':'重新计算'):btn('inAnswer','提交','primary')+(!s.cue&&X.mode()!==2?btn('inTip','思路','plain'):'')}</div>
 <div id="inIssue"></div>
 ${s.checked?msg((s.ok?'计算正确。':'请核对。')+q.method+'　参考值 '+I.f(q.answer,7)+' '+q.unit,s.ok?'ok':'bad'):s.cue?msg(q.method):''}
 ${s.checked?'<div>'+btn('inUse','把题目参数带到图里 ↗')+'</div>':''}</div>`;
}
function show(){
 const {id,d,n}=p;
 return `<div class="ppSplit inTitle">${title('第 '+n+' 课　/　器件内部',d.subject,d.guide)}
 ${select('inChoice','切换器件，进入对应课程',I.list.map(d=>[d.id,d.id+' · '+d.title]),id)}</div>
 <div class="ppStack"><section class="ppCard inConsole ${p.expanded?'inExpanded':''}">
 <div class="inScreen"><div id="inArt"></div>${chart()}</div>
 <div class="ppSplit inCaption"><small>${p.focus?'<b>'+e(d.parts[p.s.part][0])+'</b>　'+e(d.parts[p.s.part][1]):'点击图中编号可以查看对应区域的作用。'}</small>${btn('inSpread',p.expanded?'收起大图':'放大图与波形','plain','aria-pressed="'+!!p.expanded+'"')}</div>
 ${stages()}</section>
 ${settings()}
 <div class="ppTwo break"><div class="ppStack">${theory()}</div>${checks()}</div>
 </div>`;
}
function refresh(){
 const {id,s}=p;
 p.m=I.run(id,s.values);p.base=s.pin?I.run(id,s.pin):null;
 s.compared||=!!s.pin&&s.pin.some((v,i)=>v!==s.values[i]);
 save();draw();
}
function change(t,k=''){
 const {s,id}=p;
 if(k==='inScrub'){move(+t.value);return}
 if(k==='inSpeed'){const go=running;pause();p.speed=+t.value;if(go)play();return}
 if(k==='inChoice'){
    const j=+t.value;X.open('inside',({5:46,14:30,17:24,21:88,22:112})[j]||LabDepth.list.find(a=>a.inside===j).n);return;
 }
 if(k.startsWith('inField')){s.values[+k.at(-1)]=+t.value;refresh()}
}
function action(k,[v]){
 const {id,s,d,m,n}=p;
 if(k==='inPlay'){play();return}
 if(k==='inStart'){move(0);return}
 if(k==='inPhase'){
    const a=m.bands[+v][0],b=m.bands[+v+1]?.[0]??m.end;
    move(Math.ceil((a+.35*(b-a))*1000/m.end));return;
 }
 if(k==='inPin')s.pin=s.values.slice();
 else if(k==='inSpread'){p.expanded=!p.expanded;draw();return}
 else if(k==='inPart'){s.part=+v;p.focus=true}
 else if(k==='inClear')s.pin=null;
 else if(k==='inDefault')s.values=I.defaults(id);
 else if(k==='inPoint')s.picked=+v+1;
 else if(k==='inSymbol')I.grade(g(),n,id,'symbol');
 else if(k==='inAgain'){
   if(s.picked===s.aim+1)s.aim=(s.aim+1)%3;
   s.noted=false;s.picked=0;
 }else if(k==='inTip'){s.cue=true;X.assist('inside',I.paper(id,s).token)}
 else if(k==='inAnswer'){
   if(I.grade(g(),n,id,'inside')===undefined){$('inIssue').innerHTML=msg('请先填写有效数值。','bad');return}
 }else if(k==='inRetry'){if(s.ok)I.reset(id,s);else{s.checked=false;s.typed=''}}
 else if(k==='inUse'){s.values=I.paper(id,s).values;s.progress=0;refresh();body.scrollTop=0;return}
 else return;
 refresh();
 if(k==='inPart')body.querySelector('.inCaption')?.scrollIntoView({block:'nearest'});
}
X.register('inside',{label:'器件内部',enter,show,mount:paint,action,change,
 exit(){const was=running;pause();if(was)X.H.persist()},
 hit(ev){
   const svg=ev.target.closest('#inWave svg');if(!svg)return;
   const x=(ev.clientX-svg.getBoundingClientRect().left)/svg.getBoundingClientRect().width*652;
   move(1000*(x-78)/560*p.span/p.m.end);
 },
 input(t,k){if(k==='inScrub')move(+t.value,false);if(k==='inValue'){p.s.typed=t.value;save()}},
 keydown(t,k,ev){if(k==='inValue'&&ev.key==='Enter'){ev.preventDefault();action('inAnswer',[])}}
});
})();
