/* Measurement routines shared by editable projects, instruments and performance challenges.
 * Voltages on device ports are reconstructed relative to the simulated reference node.
 * Measurements never mutate the workbench or its stepping history. */
(()=>{
'use strict';
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const finite=(x,text='测点不可用，请确认引脚已经接入电路')=>{if(!Number.isFinite(x))throw Error(text);return x};
function pin(readings,ref){
 if(ref==='GND'||ref==='0')return 0;
 const [name,n]=ref.split(':'),r=readings[name];
 if(!r)throw Error('测点 '+name+' 已不存在，请重新选择');
 const k=Number(n);
 return finite(k===0?r.a:k===1?r.b:r.ports?r.ports[k]+r.b:k===2?r.gate:NaN);
}
function probe(r,expr){
 if(typeof expr==='function')return finite(expr(r));
 if(expr.includes(':')||expr.includes('|')){
   const [red,black='GND']=expr.split('|');
   return pin(r,red)-pin(r,black);
 }
 const [name,field='v']=expr.split('.'),p=r[name];
 if(!p)throw Error('未找到测点 '+name);
 return finite(field==='p'?p.v*p.i:p[field]);
}
function stats(x,start=0,end=x.length){
 let total=0,squares=0,lo=Infinity,hi=-Infinity;
 for(let i=start;i<end;i++){const v=finite(x[i]);total+=v;squares+=v*v;lo=Math.min(lo,v);hi=Math.max(hi,v)}
 const n=end-start;if(n<1)throw Error('请选择有效采样窗口');
 const mean=total/n,ms=squares/n;
 return {mean,lo,hi,pp:hi-lo,peak:Math.max(Math.abs(hi),Math.abs(lo)),rms:Math.sqrt(ms),ac:Math.sqrt(Math.max(0,ms-mean*mean)),end:x[end-1]};
}
function capture(doc,expressions,{count=960,span=doc.base*8,skip=0,initial=null,maxSteps=60000}={}){
 if(!(Number.isInteger(count)&&count>=1&&span>0&&skip>=0&&Number.isFinite(skip+span)))throw Error('请检查时基和采样点数');
 const sim=CircuitEngine.create(doc,initial),dt=span/count;
 const freq=Math.max(0,...doc.parts.filter(CircuitDoc.source).map(p=>p.freq));
 const sub=Math.max(1,Math.ceil(120*freq*dt-1e-7)),h=dt/sub;
 if(count*sub+Math.round(skip/h)>maxSteps)throw Error('观察时间过长，请减小时基或降低信号频率');
 const traces=expressions.map(()=>new Float64Array(count)),times=new Float64Array(count);
 let last;
 for(let i=0;i<Math.round(skip/h);i++)last=sim.step(h);
 for(let j=0;j<count;j++){
   for(let s=0;s<sub;s++)last=sim.step(h);
   times[j]=last.time;
   for(let i=0;i<traces.length;i++)traces[i][j]=probe(last.readings,expressions[i]);
 }
 return {dt,times,traces,last,sub,active:sim.activeIds};
}
function edges(data,threshold,dir='rise'){
 const out=[];
 for(let j=1;j<data.length;j++){
   const rise=data[j-1]<threshold&&data[j]>=threshold,fall=data[j-1]>=threshold&&data[j]<threshold;
   if((rise&&dir!=='fall')||(fall&&dir!=='rise'))out.push(j);
 }
 return out;
}
function frequency(data,dt,level){
 if(level===undefined){const s=stats(data);level=(s.lo+s.hi)/2}
 const e=edges(data,level);return e.length<2?null:(e.length-1)/((e.at(-1)-e[0])*dt);
}
function decode({mode,signal,clock,dt,threshold=1.65,rate=9600,edge='rise',offset=0}){
 const bit=(x,j)=>Number(x[j]>=threshold);
 const words=[];
 if(mode==='uart'){
   const step=1/(rate*dt);
   if(!(step>=4&&Number.isFinite(step)))throw Error('每位至少需要 4 次采样，请缩短时基或核对波特率');
   for(let i=Math.max(0,offset);i+9.5*step<=signal.length-1;i++){
     if(bit(signal,i)||(i>offset&&!bit(signal,i-1))||bit(signal,Math.round(i+.5*step)))continue;
     let value=0;
     for(let j=0;j<8;j++)value+=bit(signal,Math.round(i+(j+1.5)*step))<<j;
     words.push({i,value,flag:bit(signal,Math.round(i+9.5*step))?'停止位正常':'停止位异常'});
     i+=Math.floor(9.5*step);
   }
 }else{
   if(!clock||clock.length!==signal.length)throw Error('数据和时钟通道的长度不一致');
   const i2c=mode==='i2c',width=i2c?9:8;
   let j=0,value=0,begin;
   for(let k=Math.max(1,offset);k<clock.length;k++){
     const old=bit(clock,k-1),now=bit(clock,k);
     if(i2c&&old&&now&&bit(signal,k-1)!==bit(signal,k)){j=0;value=0;continue}
     if(now===old||now!==Number(i2c||edge==='rise'))continue;
     if(!j)begin=k;
     if(j<8)value=(value<<1)|bit(signal,k);
     if(++j===width){
       words.push({i:begin,value,flag:i2c?(bit(signal,k)?'NACK':'ACK'):(edge==='rise'?'上升沿':'下降沿')});
       j=0;value=0;
     }
   }
 }
 return words;
}
globalThis.LabInstruments={pin,probe,stats,capture,edges,frequency,decode};
})();
