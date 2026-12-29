/* LEARN-P1 · zero initial charge, V(SDA) relative to the receiver's local ground.
   Times exchanged with the lesson are ns. The engine itself works in SI units. */
(()=>{
'use strict';
const low=.99,high=2.31;

// Uniform samples starting at t=0. A reversal cancels an unfinished edge.
// Do not normalize thresholds to the maximum of a truncated acquisition.
function crossings(volts,dtNs,limitNs=300){
 if(!Number.isFinite(dtNs)||dtNs<=0||!Number.isFinite(limitNs)||limitNs<=0)
   throw Error('时基或上限无效，请检查单位后重新测量。');
 if(!volts||volts.length<2||!Number.isFinite(volts[0]))
   throw Error('采样点不足，请重新测量。');
 let t30=null;
 for(let i=1;i<volts.length;i++){
   const a=volts[i-1],b=volts[i];
   if(!Number.isFinite(b))throw Error('SDA 电压无效，请检查测点后重新测量。');
   if(b<a){t30=null;continue}
   if(b===a)continue;
   const at=v=>(i-1+(v-a)/(b-a))*dtNs;
   if(a<low&&b>=low)t30=at(low);
   if(t30!==null&&a<high&&b>=high){
     const t70=at(high),riseNs=t70-t30;
     // Guard a one-sample margin around the limit. Short edges also need
     // enough acquired samples before a rounded answer can be compared.
     const uncertain=Math.abs(riseNs-limitNs)<=dtNs||riseNs<32*dtNs;
     return {t30,t70,riseNs,dtNs,uncertain};
   }
 }
 throw Error('时窗内未在同一上升沿依次越过 0.99 V 和 2.31 V。请检查上拉与释放状态，扩大时窗后重新测量。');
}

function sample(doc,{fine=false,limitNs=300}={}){
 const cap=doc.parts.find(p=>p.id==='C1'),supply=doc.parts.find(p=>p.id==='V1');
 if(cap?.type!=='capacitor')throw Error('未找到总线电容 C1，请还原接收端测点后重新测量。');
 if(supply?.type!=='dc'||supply.value!==3.3)
   throw Error('本课的 0.99 V 和 2.31 V 门限对应 3.3 V，请还原 V1 后重新测量。');
 const graph=LabGrade.graph(doc);
 if(graph.find('C1:1')!=='#'||graph.find('V1:1')!=='#'||graph.find('C1:0')==='#'
    ||graph.sets.get(graph.find('C1:0'))?.length<2)
   throw Error('请把 C1 接在接收端 SDA 与本地参考地之间，确认电源共地后重新测量。');
 const sim=CircuitEngine.create(doc);
 if(!sim.activeIds.has('C1'))throw Error('C1 已断开，请检查 SDA 连线后重新测量。');
 const scale=fine?8:1,step=doc.base/120/scale,dtNs=step*1e9;
 const volts=new Float64Array(960*scale+1); // v[0] = 0 V; keep the full eight-division window.
 for(let i=1;i<volts.length;i++)volts[i]=sim.step(step).readings.C1.v;
 const edge=crossings(volts,dtNs,limitNs);
 // Leave the original workbench sampler (including its own trigger) untouched.
 const legacyNs=LabMeter.read(doc,'C1.v.t70').value*1e9;
 // Decimate only for drawing. Keep both samples bracketing each threshold.
 const last=Math.min(volts.length-1,Math.ceil(2.5*edge.t70/dtNs));
 const keep=new Set([0,last]);
 for(let i=0;i<last;i+=Math.ceil(last/350))keep.add(i);
 for(const t of [edge.t30,edge.t70]){
   const i=Math.floor(t/dtNs);keep.add(i);keep.add(Math.min(i+1,last));
 }
 const points=Array.from(keep).sort((a,b)=>a-b).map(i=>[i*dtNs,volts[i]]);
 return {...edge,legacyNs,points};
}
globalThis.PairEdge={crossings,sample};
})();
