/* Courses 61 onward. Teaching views, probe measurements, workbench and exported JSON share one actual network. */
(()=>{
'use strict';
const C=CircuitDoc,I=LabInstruments,M=LabMeter,E=LabEngineering,S=SignalLab,K=LabKits;
const list=[],groups=[
 ['微弱信号与偏置','从差模量、参考端和加权求和出发，把传感器的微小变化平移到可测区间。'],
 ['整流、门限与限幅','区分绝对值、通过窗口和钳位上限，先判断输出会如何失真，再测量。'],
 ['采样、峰值与有效值','看懂模拟开关的保持区间，对照同一波形的峰值和有效值。'],
 ['驱动与检测前端','通过转换速率、开关电阻和分流检测，理解数据手册中理想增益以外的限制。'],
 ['电池与供电切换','学习内阻、电源择高及使能路径，解释为什么空载工作而带载重启。'],
 ['过流、欠压与基准','把电流限制、监控复位和分流稳压分别放到电源树中，分清各自的工作区。'],
 ['负压、升降压与恒流','从能量和功率两端算电源，再看负载、可用压差与转换倍率。'],
 ['储能器件与脉宽调制','通过串联损耗、比较器斜坡和实际负载，对照纹波、占空比与峰值。'],
 ['共享逻辑与锁存','检查总线高阻、选择信号、锁存使能和异步输入。'],
 ['时钟与计数','把翻转、复位和分频落实在每一个时钟边沿，练习按波形反算计数配置。'],
 ['脉冲与跨域接口','从短脉冲展宽、消除毛刺到收发电平，练习时序和门限的联合检查。'],
 ['差分总线与编码','分析 CAN 物理层、差分信号端接和奇偶校验，区分电气层与数字协议的职责。'],
 ['工业温度与微应变','用铂电阻、应变电桥和热电偶做三次由物理量到电信号的换算。'],
 ['光、磁与电流环','把光生电流、霍尔零点与电流环的顺从电压落到可选器件和测点上。'],
 ['功率执行与触发','观察复合管的驱动、晶闸管保持条件和低压双向导通。'],
 ['电机与隔离','比较直流电机的堵转与旋转状态，分清固态继电器、数字隔离器两侧的电气参考。'],
 ['双层板供电与回流','沿载流路径、采样回路和本地旁路，量化连接电阻与寄生参数造成的误差。'],
 ['接口布线与抗扰','用共享阻抗、保护路径和干扰耦合模型，比较改布局与改参数的实际作用。'],
 ['可测试性与生产','设计在线测试、装配防错、容差和物料替换的检查窗口。'],
 ['整机验收','核算休眠、唤醒与报警状态，串起感温、控制、执行与复测。']
];
const short=p=>p.includes('.')?p:p+'.value';
const get=(d,path)=>{const [id,k]=short(path).split('.');return E.at(d,id)[k]};
const set=(d,path,v)=>{const [id,k]=short(path).split('.');E.at(d,id)[k]=v};
const part=(type,id,nets,x,y,params,rot=0)=>[type,id,nets,x,y,params,rot];
const vr=(id,val,nets,x,y=0)=>part('resistor',id,nets,x,y,val,90);
const hr=(id,val,nets,x,y=-120)=>part('resistor',id,nets,x,y,val);
const dc=(id,val,nets,x,y=0)=>part('dc',id,nets,x,y,val,90);
const ac=(id,val,freq,offset,nets,x,y=0)=>part('sine',id,nets,x,y,{value:val,freq,offset},90);
const pwm=(id,high,freq,duty,nets,x,y=0)=>part('square',id,nets,x,y,{value:high/2,offset:high/2,freq,duty},90);
const cap=(id,val,nets,x,y=0)=>part('capacitor',id,nets,x,y,val,90);
const board=(rows,watch,base=.0005)=>({rows,watch,base});
const signal=(type,inputs,opt={},watch='V2 U1',base=.0005,r=10000,v=5,pull=0)=>board(S.rows(type,inputs,opt,pull,r,v),watch,base);
const model=(type,edits={},watch,base)=>{
 const obj=structuredClone(S.extra[type]);if(!obj)throw Error('未识别的任务板 '+type);
 for(const [path,val] of Object.entries(edits)){
   const [id,key]=short(path).split('.'),row=obj.rows.find(r=>r[1]===id);
   if(!row)throw Error(id+' 不在 '+type);
   if(typeof row[5]==='number'&&key==='value')row[5]=val;
   else row[5]={...(row[5]||{}),[key]:val};
 }
 return {...obj,watch:watch||obj.watch,base:base||obj.base};
};
const key=(path,name,...choices)=>({path:short(path),name,choices});
const goal=(probe,lo,hi,detach,guard,adjustable='',more=[])=>({probe,lo,hi,detach,guard,adjustable,more});
const test=(probe,lo,hi,changes,why)=>LabDesign.test(probe,lo,hi,changes&&Object.fromEntries(Object.entries(changes).map(([a,b])=>[short(a),b])),why);
const read=(label,expr)=>[label,expr];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function choices(n,text,offset=0){
 const [q,c,...others]=text.split('|'),i=(n*7+offset+Math.floor(n/3))%3;
 if(!q||!c||others.length!==2||new Set([c,...others]).size!==3)throw Error('选项缺失或重复 '+n+' '+text);
 others.splice(i,0,c);
 return {q,choices:others,index:i};
}
function component(row){
 const [type,id,nets,x,y,val,rot]=row;
 return Object.assign(C.make(type,id,x,y,rot||0),typeof val==='number'?{value:val}:val||{});
}
function add(n,name,title,related,setup,params,target,meters,doc){
 if(n!==list.length+61||!groups[Math.floor((n-61)/3)])throw Error('扩展课序号 '+n);
 const {watch,base,rows}=setup,{probe,lo,hi,detach,guard,adjustable,more}=target;
 const {concept,formula,example,choose,pcb,task,tip,predict,judge,calc,diag,explain,field}=doc;
 const item={n,name,title,related,setup,params,target,meters,doc};
 if(![concept,formula,example,choose,pcb,task,tip,predict?.[1],judge?.[1],calc?.[4],diag?.[1],explain?.[2],field?.[1]].every(Boolean))throw Error('缺少课件 '+n);
 const nominal={},initial={};
 for(const f of params){
   const [id,k]=f.path.split('.'),part=component(rows.find(row=>row[1]===id)),value=part[k];
   f.choices=f.choices.map(v=>Math.abs(v-value)<Math.abs(value)*1e-13?value:v);
   if(!Number.isFinite(value)||!f.choices.includes(value)||f.choices.length<2||new Set(f.choices).size!==f.choices.length)throw Error('选项需要包含工作点 '+n+' '+f.path+' '+value);
   const [label,u]=LabGrade.fieldInfo(part,k);
   f.unit=u;f.id=id;f.key=k;f.nominal=value;f.alt=f.choices.find(x=>x!==value);
   nominal[f.path]=value;initial[f.path]=f===params[0]?f.alt:value;
   f.fullName=id+' '+(f.name||label);
 }
 Object.assign(item,{nominal,initial});
 const tweak=f=>K.tweak(f.id,f.alt,f.key);
 const standard=params.map(a=>a.fullName+' '+value(a.nominal,a.unit)).join('，');
 const job=task+'　实搭目标为 '+standard+'。';
 K.add(n,rows,base,watch,probe,detach,tweak(params[0]),tweak(params[1]),job,tip,predict[0],predict[1]);
 const paths=adjustable||params[0].path;
 LabDesign.add(n,lo,hi,paths,task,[guard,...more]);
 const problem=choices(n,field[0],1);
 LabCards.list.push({n,concept,choose,pcb,symptom:problem.q,answer:problem.choices[problem.index],distract:problem.choices.filter((_,j)=>j!==problem.index),why:field[1]});
 const demo={...nominal,[params[1].path]:params[1].alt};
 if(params[2])demo[params[2].path]=params[2].alt;
 const label='边界实验 · '+name;
 LabSamples.push({group:'课堂延伸 · '+groups[Math.floor((n-61)/3)][0],name:label,lesson:n,keywords:params.map(f=>f.fullName).join(' '),about:'改变'+params.slice(1).map(f=>f.fullName).join('、')+'后，'+title,make:()=>recreate(item,demo,label)});
 list.push(item);
}
function recreate(a,p,name){
 const d=structuredClone(K.get(a.n).doc);d.name=name||a.name;
 for(const f of a.params)set(d,f.path,p[f.path]??f.nominal);
 return C.validate(d);
}
function mirror(k,p,title){
 const a=list[k.id-61],d=recreate(a,p,'联动 · '+title);
 return {doc:d,probe:k.probe,info:'已带入本课全部参数。工作台与讲解页使用相同的元件模型。复测会从初始条件重新计算。'};
}
function value(x,u){
 if((u==='V'&&Math.abs(x)<1e-8)||(u==='A'&&Math.abs(x)<1e-10))x=0;
 if(!u)return String(Number(x.toPrecision(5)));
 return C.units[u]?C.fmt(x,u):E.format(x,u);
}
function testOK(v,lo,hi){
 const e=1e-6*Math.max(Math.abs(lo),Math.abs(hi),1e-5);
 return v>=lo-e&&v<=hi+e;
}
const groupsOf=(a)=>groups[Math.floor((a.n-61)/3)];
function goals(a){
 const {lo,hi,probe}=a.target;
 const unit=unitOf(probe);
 const [symbol,scale]=C.units[unit]?C.scale(Math.max(Math.abs(hi),Math.abs(lo)),unit):[unit,1];
 return a.meters[0][0]+'在 '+Number((lo/scale).toPrecision(5))+' 至 '+Number((hi/scale).toPrecision(5))+' '+symbol+' 之间';
}
function unitOf(expr){
 if(expr.endsWith('.freq'))return 'Hz';
 if(/\.(t70|t90|gap|stop|setup)$/.test(expr))return 's';
 return ({i:'A',input:'A',drive:'A',p:'W',coil:'A',sense:'A',loss:'W'})[expr.split('.')[1]]||'V';
}
function sampleScope(d,kit){
 const ids=kit.watch.map(name=>name.includes('.')?name:name+'.v');
 const same=unitOf(ids[0])===unitOf(ids[1]);
 const span=d.base*8,info=I.capture(d,ids),series=info.traces;
 const unitT=span<.000001?[1e9,'ns']:span<.001?[1e6,'μs']:span<1?[1000,'ms']:[1,'s'];
 const plot=series.map((data,j)=>{
    const unit=unitOf(ids[j]),scale=unit==='A'?1000:1;
    let y=Float64Array.from(data,v=>v*scale),label=ids[j].split('.')[0]+' '+(unit==='A'?'电流':'电压');
    const lo=Math.min(...y),hi=Math.max(...y);
    if(!same){
      label+=' ('+(unit==='A'?'mA':'V')+')';
    }
    return {label,y,lo,hi,scale,unit:unit==='A'?'mA':'V'};
 });
 const tEnd=span*unitT[0];
 const traces=plot.map((x,j)=>({name:x.label,color:j?'#007666':'#2857bb',dash:!j,
    value:t=>x.y[Math.max(0,Math.min(x.y.length-1,Math.ceil(t/tEnd*x.y.length)-1))]}));
 const lo=Math.min(...plot.map(p=>p.lo)),hi=Math.max(...plot.map(p=>p.hi)),mar=Math.max(.08*(hi-lo),.025);
 const visible=s=>Math.abs(s.hi-s.lo)>1e-6*Math.max(1,Math.abs(s.hi),Math.abs(s.lo));
 return {showWave:same?plot.some(visible):visible(plot[0]),desc:kit.job.split('　')[0],span:tEnd,unit:unitT[1],min:lo-mar,max:hi+mar,traces,yUnit:same?plot[0].unit:'',mixed:!same};
}
function evaluate(a,p){
 const cache=a.cache??=new Map(),key=a.params.map(f=>p[f.path]).join('|');
 if(cache.has(key))return cache.get(key);
 const k=K.get(a.n),d=recreate(a,p),isDynamic=a.setup.rows.some(row=>['sine','square','generator','capacitor','capESR','coilDCR','inductor','motor'].includes(row[0]));
 const measures=a.meters.map(([label,path],j)=>{
   const expr=path||k.probe;
   if(expr.startsWith('@')){
     const [id,key]=expr.slice(1).split('.'),part=E.at(d,id);
     return {value:part[key],unit:LabGrade.fieldInfo(part,key)[1],label};
   }
   if(isDynamic||expr.split('.').length>2)return {...M.read(d,expr),label};
   const v=I.probe(CircuitEngine.create(d).step(d.base/120).readings,expr);
   return {value:v,unit:unitOf(expr),label};
 });
 const metrics=measures.map(m=>[m.label,value(m.value,m.unit)]),v=measures[0].value,{lo,hi}=a.target;
 const pass=testOK(v,lo,hi),state=pass?'已在目标范围内':v<lo?'低于目标':'高于目标';
 const caption=metrics[0][0]+'为 '+metrics[0][1]+'，'+state+'。'+(isDynamic?'可切换接线图和波形。':'图中标注使用当前参数。');
 const live='目标是'+goals(a)+'。'+(pass?'试着再动一个参数，观察余量。':'可先设为对照，再调整'+a.params[0].fullName+'。');
 const out={doc:d,measures,metrics,pass,caption,live,svg:renderBoard(d,k),scope:isDynamic?sampleScope(d,k):null};
 if(cache.size>=6)cache.delete(cache.keys().next().value);
 cache.set(key,out);return out;
}
function install({teach,deeper,sel,num,ask,diag,explain}){
 deeper.push(...groups.slice(0,Math.ceil(list.length/3)));
 for(const a of list){
   const {n,name,title,params,related,doc}=a;
   const {concept,example,formula,choose,pcb,task,tip,judge,calc,field}=doc;
   const qs=choices(n,judge[0],0),fault=choices(n,doc.diag[0],2);
   const [q,u,answer,hint,explanation,abs]=calc;
   const tag=groupsOf(a)[0];
   teach(n,{
     name,title,intro:concept,kind:'电路求解 · 连线可编辑',view:name,applied:true,
     fields:params.map((f,j)=>sel(f.path,f.fullName,f.choices.map(x=>[x,value(x,f.unit)]),a.initial[f.path],j===0)),
     run:p=>evaluate(a,p),
     diagram:p=>mini(a,p),
     goal:task+' 调整参数，让'+goals(a)+'，再点击检查。',hint:tip,
     check:(p,d)=>[d.pass,d.pass?'测量值满足本课目标。再进入自主设计，检查另一项工程约束。':'当前'+d.metrics[0].join('为')+'，请让'+goals(a)+'。'],
     why:'原理、计算与选型',
     learn:[concept+' '+choose,formula,example,pcb],
     purpose:[tag,tip,related],
     quiz:[qs.q,qs.choices,qs.index,judge[1],judge[2]||formula],
     practice:[num(q,u,answer,abs??Math.max(Math.abs(answer)*.01,1e-8),hint,explanation),diag(fault.q,fault.choices,fault.index,doc.diag[2]||tip,doc.diag[1]),ask(...doc.explain)],
     deck:p=>JSON.stringify(recreate(a,p,'第 '+n+' 课 · '+name),null,2),
     spiceNote:'本课导出的是 PulseLab 电路工程 JSON，可在「自由搭建」中按 Ctrl+O 打开。仅需复测时，直接点「带入讲解参数」。'
   });
 }
}

function basic(p){
 const rot=p.rot,shape=body=>'<path d="'+body+'"/>',source=['dc','sine','current','square','voltmeter','ammeter'].includes(p.type);
 const text=(x,y,t)=>`<text transform="translate(${x} ${y}) rotate(${-rot})" y="6" text-anchor="middle" stroke="none" fill="currentColor" font-weight="bold" font-size="19">${t}</text>`;
 if(Devices.get(p))return DeviceArt.symbol(p);
 if(source){
   const glyph={square:'M-15 7H-8V-8H7V7H15',current:'M-15 0H15L6 -8M15 0L6 8',sine:'M-17 0Q-8 -23 0 0T17 0'};
   const inner=glyph[p.type]?shape(glyph[p.type]):text(0,0,p.type==='dc'?'⎓':p.type==='voltmeter'?'V':'A');
   return shape('M-60 0H-25M25 0H60')+'<circle r="25" fill="white"/>'+inner+(p.type!=='current'?text(-39,12,'+')+text(39,13,'−'):'');
 }
 switch(p.type){
  case 'resistor':return shape('M-60 0H-28V-11H28V11H-28V0 M28 0H60');
  case 'capacitor':return shape('M-60 0H-7 M-7 -24V24M7 -24V24M7 0H60');
  case 'inductor':return shape('M-60 0H-36a9 9 0 0 1 18 0a9 9 0 0 1 18 0a9 9 0 0 1 18 0a9 9 0 0 1 18 0H60');
  case 'diode':case 'led':return shape('M-60 0H-15V-19L16 0L-15 19V0 M16 -19V19M16 0H60'+(p.type==='led'?'M-4 -18L13 -33H3M13 -33V-23 M10 -13L27 -28H17M27 -28V-18':''));
  case 'switch':return shape('M-60 0H-25L25 '+(p.closed?0:-24)+'M25 0H60');
  case 'nmos':case 'pmos':return shape('M0 -60V-21H-14V21H0V60 M-23 -25V25 M-60 0H-23')+(p.type==='pmos'?'<circle cx="-29" cy="0" r="5.5" fill="white"/>':'')+text(12,-36,'D')+text(12,36,'S')+text(-39,-16,'G');
  case 'ground':return shape('M0 0v8m-19 0h38m-31 8h24m-17 8h10');
  case 'junction':return '<circle r="4.7" fill="currentColor"/>';
  default:return shape('M-60 0H-24M24 0H60')+'<circle r="24" fill="#fff"/>'+text(0,0,'×');
 }
}
function renderBoard(d,k){
 const parts=Object.fromEntries(d.parts.map(p=>[p.id,p]));
 const pin=ref=>{const [id,n]=ref.split(':');return C.port(parts[id],+n)};
 const coords=p=>p.x+','+p.y,watch=k.watch.map(t=>t.split('.')[0]),palette=['#2859b7','#007968'];
 const lines=[],dots=[],labels=[],area=[];
 for(const w of d.wires){
   const pts=[pin(w.from),...w.via,pin(w.to)];
   lines.push(`<polyline ${k.interactive?'data-wire="'+lines.length+'" ':''}points="${pts.map(coords).join(' ')}" stroke="#456d73"/>`);
   for(let j=1;j<pts.length;j++){
      const a=pts[j-1],b=pts[j];
      area.push([Math.min(a.x,b.x)-2,Math.min(a.y,b.y)-2,Math.max(a.x,b.x)+2,Math.max(a.y,b.y)+2,'wire']);
   }
 }
 for(const p of d.parts){
    const block=Devices.get(p)&&DeviceArt.typeChip(Devices.get(p)),rot=p.rot%180;
    let w=block?82:(C.one(p)?18:rot?28:60),h=block?65:(C.one(p)?22:rot?60:27);
    if(block&&rot)[w,h]=[h,w];
    area.push([p.x-w,p.y-h,p.x+w,p.y+h,'body']);
 }
 for(const p of d.parts){
   const block=Devices.get(p)&&DeviceArt.typeChip(Devices.get(p)),rot=p.rot%180;
   const idx=watch.indexOf(p.id),color=palette[idx]||'#163b42';
   let art=basic(p);
   dots.push(`<g ${k.interactive&&!C.one(p)?'data-device="'+esc(p.id)+'" ':''}transform="translate(${p.x},${p.y})" color="${color}" stroke="currentColor" stroke-width="3"><title>${esc(p.id+' · '+C.config[p.type].name)}</title><g transform="rotate(${p.rot})">${art}</g>
    ${C.one(p)?'':C.pins(p).map(i=>{const pt=C.port(p,i);return `<circle cx="${pt.x-p.x}" cy="${pt.y-p.y}" r="3.6" stroke-width="2" fill="white"/>`}).join('')}</g>`);
   if(C.one(p)||block)continue;
   const units=C.config[p.type].unit,f=Devices.get(p)?.fields[0];
   const prop=k.mask?'':C.source(p)?value(p.freq,'Hz'):units?value(p.value,units):f?value(p[f[0]],f[2]):'';
   const w=Math.max(p.id.length*11,prop.length*9,31)+9,h=prop?44:23;
   const gap=rot?38:70,down=rot?88:51;
   const pos=[[gap+w/2,0],[-gap-w/2,0],[0,-down],[0,down],[gap+w/2,-24],[-gap-w/2,24],[0,-down-24],[0,down+24]];
   if(!rot)pos.unshift([0,-down],[0,down]);
   const candidates=pos.map(([x,y],i)=>{
      const u=x+p.x,v=y+p.y,box=[u-w/2,v-h/2,u+w/2,v+h/2,'label'];
      let score=i/10;
      for(const [a,b,c,e,kind] of area){
         const cross=Math.max(0,Math.min(box[2],c)-Math.max(box[0],a))*Math.max(0,Math.min(box[3],e)-Math.max(box[1],b));
         if(cross>0)score+=(kind==='wire'?12:200)+cross*.1;
      }
      return {u,v,score,box};
   });
   candidates.sort((a,b)=>a.score-b.score);const {u,v,box}=candidates[0];area.push(box);
   labels.push(`<g ${k.interactive?'data-label-for="'+esc(p.id)+'" ':''}text-anchor="middle" font-family="Segoe UI,Microsoft YaHei,sans-serif" stroke="white" paint-order="stroke" stroke-width="4"><text x="${u}" y="${v+(prop?-3:6)}" font-size="19" font-weight="700" fill="${color}">${esc(p.id)}</text>${prop?`<text x="${u}" y="${v+17}" font-size="17" fill="#31565d">${esc(prop)}</text>`:''}</g>`);
 }
 const b=[0,1].map(i=>Math.min(...area.map(v=>v[i]))-22),w=Math.max(...area.map(v=>v[2]))-b[0]+22,h=Math.max(...area.map(v=>v[3]))-b[1]+22;
 return `<div class="trackedBoard"><svg aria-label="${esc(k.doc.name)} · 当前电路" role="img" viewBox="${b.join(' ')} ${w} ${h}" style="min-width:${Math.min(750,Math.round(w*.75))}px"><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.8">${lines.join('')}${dots.join('')}</g>${labels.join('')}</svg></div>`;
}
function mini(a,p){
 const kit=K.get(a.n),lab=a.setup.watch.split(' ');
 return `<div class="watchList"><small>工作台测量通道</small>${lab.map((x,i)=>{
   const [id,mode]=x.split('.'),part=E.at(kit.doc,id),q=Devices.get(part);
   const ends=['左端','上端','右端','下端'],a=part.rot/90;
   const pair=q?q.ports.slice(0,2).map(z=>z.label).join(' 对 '):ends[a]+' 对 '+ends[(a+2)%4];
   return `<div><b>CH${i+1}</b> ${esc(id+'　'+C.config[part.type].name)}<small>${mode==='i'?'流入 '+esc(q?.ports[0]?.label||ends[a])+' 为正':esc(pair)+' 的电压'}</small></div>`;
 }).join('')}</div>`;
}
function plotSeries(info,choice){
 if(!info.mixed){
   if(choice===0)return info;
   choice--;
 }
 const t=info.traces[choice],vals=Array.from({length:961},(_,i)=>t.value(i/960*info.span));
 const lo=Math.min(...vals),hi=Math.max(...vals),pad=Math.max(.02,(hi-lo)*.08);
 return {...info,traces:[t],min:lo-pad,max:hi+pad,yUnit:info.mixed?(t.name.includes('mA')?'mA':'V'):info.yUnit};
}
let prior=0,current=0;
function show(a,output,mountScope,force=null){
 const dom=id=>document.getElementById(id),tabs=dom('advancedView');
 tabs.hidden=!a.applied;
 dom('externalTitle').textContent=a.applied?'进阶练习 · 保存本课可编辑工程':'进阶练习 · 用 ngspice 复现当前电路';
 dom('spiceCommand').hidden=!!a.applied;
 dom('download').textContent=a.applied?'下载当前工程 .json':'下载当前网表 .cir';
 if(!a.applied){
   if(output.svg)dom('figure').innerHTML=output.svg;else mountScope(output.scope);prior=0;return;
 }
 const choices=output.scope?(output.scope.mixed?['电路图','CH1 波形','CH2 波形']:['电路图','双通道波形','CH1','CH2']):['电路图'];
 if(prior!==a){current=output.scope?.showWave?1:0;prior=a}
 if(force!==null)current=force;
 tabs.innerHTML=choices.map((t,i)=>`<button data-display="${i}" aria-pressed="${current===i}">${t}</button>`).join('')+'<button data-overlay>打开可编辑电路 ↗</button>';
 tabs.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-overlay'))dom('syncCircuit').click();else show(a,output,mountScope,+b.dataset.display);
 };
 if(current&&output.scope)mountScope(plotSeries(output.scope,current-1));else dom('figure').innerHTML=output.svg;
}
globalThis.LabTrack={groups,list,add,key,board,signal,model,goal,test,read,part,dc,ac,pwm,vr,hr,cap,wave:S.wave,pulse:S.pulse,install,show,recreate,mirror,evaluate,renderBoard};
})();
