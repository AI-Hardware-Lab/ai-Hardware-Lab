/* Recalculate from zero on a fixed time base so edit history cannot change a grade. */
(()=>{
'use strict';
const modeNames={stop:'停止位右余量',setup:'建立余量',gap:'有效空档',steady:'稳态末周期峰峰值',end:'末值',max:'最大值',min:'最小值',pp:'后半窗峰峰值',full:'全窗峰峰值',peak:'峰值绝对值',amp:'后半窗幅值',mean:'后半窗平均值',rms:'后半窗有效值',freq:'上升沿频率',t70:'上升至 70%',t90:'上升至 90%'};
function read(doc,probe,base=doc.base,polarity=1){
 const [id,field='v',...t]=probe.split('.');
 const fn=t.join('.')||'end';
 const sim=CircuitEngine.create(doc);
 if(!sim.activeIds.has(id))throw Error('请先把 '+id+' 接进有参考地的电路');
 const dt=base/120, freq=Math.max(0,...doc.parts.filter(CircuitDoc.source).map(p=>p.freq));
 const substeps=Math.max(1,Math.ceil(base*freq-1e-7));
 if(substeps>6)throw Error('请还原本课频率后再检查。');
 const n=960*substeps,h=dt/substeps,a=[];
 const other=[];
 const timed=/^at([\d.]+)([mnu])$/.exec(fn);
 if(fn==='steady')for(let j=0;j<Math.round(.01/h);j++)sim.step(h);
 for(let j=0;j<n;j++){
   const frame=sim.step(h).readings,r=frame[id];
   if(['gap','stop','setup'].includes(fn))other.push(frame[doc.parts.find(p=>p.type==='generator'&&p.id!==id).id].v);
   const z=field==='p'?r.i*r.v:r[field]*polarity;
   if(!Number.isFinite(z))throw Error('测点没有有效读数');
   a.push(z);
 }
 const tail=a.slice(n/2),hi=Math.max(...tail),lo=Math.min(...tail),mx=Math.max(...a),mn=Math.min(...a);
 const mean=xs=>xs.reduce((x,y)=>x+y,0)/xs.length;
 let value=a.at(-1),unit=field==='p'?'W':field==='i'||field==='input'||field==='drive'?'A':'V',what=modeNames[fn];
 switch(fn){
 case 'stop':case 'setup':{
   const rises=a.flatMap((v,j)=>j&&v>=1.65&&a[j-1]<1.65?[(j+1)*h]:[]);
   const edges=other.flatMap((v,j)=>j&&(v>=1.65)!==(other[j-1]>=1.65)?[(j+1)*h]:[]);
   if(fn==='stop'){
      if(!rises[9]||!edges[9])throw Error('时窗不足以包含首帧停止位，请检查位速率');
      value=edges[9]-rises[9];
   }else{
      if(!rises[0]||!edges[0])throw Error('请检查数据和时钟是否翻转');
      value=rises[0]-edges[0]-8e-9;
   }
   unit='s';break;
 }
 case 'gap':{
   const off=other.findIndex((v,j)=>j>0&&v<2.5&&other[j-1]>=2.5);
   const on=a.findIndex((v,j)=>j>0&&v>=2.5&&a[j-1]<2.5);
   if(off<0||on<0)throw Error('缺少一侧切换边沿');
   value=(on-off)*h;unit='s';break;
 }
 case 'steady':{const final=a.slice(-Math.round(1/(freq*h)));value=Math.max(...final)-Math.min(...final);break}
 case 'end':break;
 case 'mean':value=mean(tail);break;
 case 'max':value=mx;break;
 case 'min':value=mn;break;
 case 'peak':value=Math.max(Math.abs(mx),Math.abs(mn));break;
 case 'pp':value=hi-lo;break;
 case 'full':value=mx-mn;break;
 case 'amp':value=(hi-lo)/2;break;
 case 'rms':value=Math.sqrt(mean(tail.map(a=>a*a)));break;
 case 't70':case 't90':{
   const thresh=(fn==='t70'?.7:.9)*mx;
   value=mx<=1e-9?0:(a.findIndex(v=>v>=thresh)+1)*h;unit='s';break;
 }
 case 'freq':{
   if(mx-mn<=1e-8*Math.max(1,Math.abs(mx),Math.abs(mn))){value=0;unit='Hz';break}
   const edges=[];
   for(let j=1;j<n;j++)if(a[j-1]<(mx+mn)/2&&a[j]>=(mx+mn)/2)edges.push(j);
   value=edges.length<2?0:(edges.length-1)/((edges.at(-1)-edges[0])*h);unit='Hz';break;
 }
 default:{
   if(!timed)throw Error('未知测量算子 '+fn);
   const sec=Number(timed[1])*({n:1e-9,u:1e-6,m:1e-3})[timed[2]];
   value=a[Math.max(0,Math.round(sec/h)-1)];
   what=timed[1]+(timed[2]==='u'?' μ':' '+timed[2])+'s 处';
 }
 }
 if(!Number.isFinite(value))throw Error('请检查观察时窗和探头位置');
 const kind=({i:'电流',p:'功率',drive:'输入电流',input:'供电电流',control:'控制电压',vgs:'栅源电压',v:'电压'})[field]||'';
 return {value,unit,what,id,kind,label:id+' '+kind+' · '+what};
}
function format({value,unit}){
 const map={V:[[1,'V'],[1e-3,'mV'],[1e-6,'μV']],A:[[1,'A'],[1e-3,'mA'],[1e-6,'μA'],[1e-9,'nA']],W:[[1,'W'],[1e-3,'mW'],[1e-6,'μW']],s:[[1,'s'],[1e-3,'ms'],[1e-6,'μs'],[1e-9,'ns']],Hz:[[1e6,'MHz'],[1e3,'kHz'],[1,'Hz']]};
 const list=map[unit]||[[1,unit]];
 if(Math.abs(value)<(unit==='V'?1e-8:1e-10))return '0 '+unit;
 const [factor,suffix]=list.find(([f])=>Math.abs(value)>=f*.9999)||list.at(-1);
 return Number((value/factor).toPrecision(5))+' '+suffix;
}
globalThis.LabMeter={read,format};
})();
