/* Keep the kit and stored raw readings intact. A measured fixture is a private copy. */
(()=>{
'use strict';
const F=LabField, D=LabDrills, P=LabPath,fmt=x=>D.fmt(x,6);
const present=s=>typeof s==='string'&&s.trim()!=='';
function fields(id,j){
 const t=F.get(id)?.tests[j];if(!t)return [];
 const out=[];
 for(const [type,k,,, ,arg] of t.rows){
   const spec=type==='resistor'?['Ω',1,.8,1.2]:type==='capacitor'?['nF',1e9,.5,1.5]:type==='dmm'?['MΩ',1e-6,.05,10]:null;
   if(!spec)continue;
   const [unit,scale,lo,hi]=spec,value=(type==='dmm'?arg.rin:arg)*scale;
   out.push({k,type,unit,value,scale,lo:lo*value,hi:hi*value});
 }
 return out;
}
function values(id,j,raw){
 const data={};for(const f of fields(id,j))if(present(raw?.[f.k]))data[f.k]=P.str(raw[f.k],24);
 return data;
}
function readInput(id,j,s={}){
 const v=present(s.supply)?D.number(s.supply):5,parts={},errors=[],changed=[];
 if(!(v>=4.5&&v<=5.25))errors.push('输入记录超出此模型的 4.5～5.25 V 比较范围。检查供电记录，勿据此调高电压。');
 if(present(s.supply))changed.push('输入 '+fmt(v)+' V');
 const temp=present(s.temp)?D.number(s.temp):NaN;
 if(id===12&&present(s.temp)&&!(temp>=10&&temp<=45))errors.push('环境温度限 10～45 ℃。');
 for(const f of fields(id,j)){
   const raw=s.parts?.[f.k];if(!present(raw))continue;
   const x=D.number(raw);
   if(!(x>=f.lo-1e-10&&x<=f.hi+1e-10)){
     errors.push(f.k+' 只比较 '+fmt(f.lo)+'～'+fmt(f.hi)+' '+f.unit+' 的读数。请确认单位、料号和记录。');continue;
   }
   parts[f.k]=x/f.scale;changed.push(f.k+' '+fmt(x)+' '+f.unit);
 }
 return {v,temp,parts,errors,changed};
}
function theory(id,j,V,d){
 const p=Object.fromEntries(d.parts.map(r=>[r.id,r])),v=k=>p[k].value,div=(a,b)=>V*b/(a+b);
 const one=(value,expr)=>[value,expr],rail=fmt(V);
 switch(id){
   case 1:case 2:case 3:{
     const b=1/(1/v('R2')+(p.R3?1/v('R3'):0)+(p.VM1?1/p.VM1.rin:0)),a=div(v('R1'),b);
     const node=one(a,'下臂等效 '+fmt(b)+' Ω，A = '+rail+' × '+fmt(b)+' / ('+fmt(v('R1'))+' + '+fmt(b)+')');
     return id===1?[node,one(V-a,'输入 − A')]:id===3?[node]:[one(1000*(V-a)/v('R1'),'(输入 − A) / R1 × 1000'),one(1000*a/v('R2'),'A / R2 × 1000'),one(1000*a/v('R3'),'A / R3 × 1000')];
   }
   case 4:return [one(1.8,'按红色 LED 的 1.8 V 近似，实际会随电流改变'),one(V-1.8,'输入 − 1.8 V')];
   case 5:case 6:{
     const tau=v('R1')*v('C1')*1e3;
     return [1,3].map(t=>one(V*(id===5?1-Math.exp(-t/tau):Math.exp(-t/tau)),'τ = '+fmt(tau)+' ms，'+rail+' × '+(id===5?'(1 − exp(−t/τ))':'exp(−t/τ)')+'，t = '+t+' ms'));
   }
   case 7:return [one(j?0:V,j?'闭合时近地':'释放时接近供电')];
   case 8:return [one(j?.7:0,'按导通时基极约 0.7 V、截止时近地估算'),one(j?.18:V,j?'假设已饱和，集电极约 0.18 V。若仿真偏高需检查基极电流':'集电极经 RC 上拉至输入')];
   case 9:case 10:return [one(j?(id===9?1:-1)*div(v('RG'),v('RP')):0,'VGS = VG − VS，按下时 |VGS| = 输入 × RP / (RG + RP)'),one((id===9?!j:j)?V:0,'导通时输出接近源极电位，截止时由负载拉向另一电源轨')];
   case 11:case 13:case 16:{
     const a=div(v('R1'),v('R2')),b=div(v('R3'),v('R4')),on=b>a;
     const z=[one(a,'A = 输入 × R2 / (R1 + R2)')];
     if(id===11)return [...z,one(b-a,'B − A = 输入 × R4 / (R3 + R4) − A')];
     z.push(one(b,'B = 输入 × R4 / (R3 + R4)'),one(on?V:0,'B > A 时开集电极释放，否则下拉。接近相等时注意失调'));
     if(id===16)z.push(one(on?0:V,'忽略导通压降，EN 为高时负载端被拉低'));
     return z;
   }
   case 12:{const r=F.therm(p.RT1.temp);return [one(div(v('R1'),r),'该温度估算 RT1 = '+fmt(r)+' Ω，A = 输入 × RT1 / (R1 + RT1)')]}
   case 14:case 15:return [one(3.3,'按稳压正常估算。这里的直流模型无法检验输出电容和环路稳定性'),one(3300/v('RL'),'3.3 × 1000 / RL，RL 按 Ω 计')];
   case 17:return [one(j?0:V-.7,j?'反接时近似截止':'输入 − 0.7 V')];
   case 18:{const u=div(v('RS'),v('RL'));return [one(V-u,'输入 × RS / (RS + RL)'),one(u,'输入 × RL / (RS + RL)')]}
   default:throw Error('该实验还没有独立的理论模型。');
 }
}
function fit(id,j,s={}){
 const q=readInput(id,j,s),base=F.build(id,j,q.temp);
 if(!q.changed.length||q.errors.length)return {...base,fit:q};
 const d=structuredClone(base.d);
 for(const p of d.parts){
   if(p.id==='V1'){
      if(p.type==='square'){p.offset=q.v/2;p.value=p.offset}else p.value=q.v;
   }
   if(q.parts[p.id])p[p.type==='dmm'?'rin':'value']=q.parts[p.id];
 }
 const th=theory(id,j,q.v,d);
 const readings=base.readings.map((r,i)=>{
   const [theory,formula]=th[i],sim=LabMeter.read(d,r.probe).value*r.scale;
   if(!Number.isFinite(theory+sim))throw Error('无法得到有限的校准值。');
   return {...r,theory,formula,sim,nominal:r.theory};
 });
 return {...base,d,readings,fit:q};
}
function diagnose(id,j,model,actual){
 const bad=actual.findIndex(r=>!r.good),i=actual.map(r=>r.v);
 const v=model.fit.v, text=[];
 if(id===1||id===4||id===18){
    const delta=i[0]+i[1]-v;
    text.push('两段压降合计 '+fmt(i[0]+i[1])+' V，和输入相差 '+fmt(delta)+' V。'+(Math.abs(delta)>.08?'先复核黑笔参考点，确认两次测量时电源和负载条件相同。':'总压基本对应，若分配不同，再单独核对负载与分压比。'));
 }
 if(id===2)text.push('节点电流差 I1 − I2 − I3 = '+fmt(i[0]-i[1]-i[2])+' mA。若偏大，核对各电流的正方向与支路阻值。');
 if(id===5||id===6){
    const t=i.map((x,k)=>{const f=id===5?1-x/v:x/v;return f>0&&f<1?-(k?3:1)/Math.log(f):NaN});
    if(t.every(Number.isFinite))text.push('由 1、3 ms 两点分别反算 τ ≈ '+t.map(x=>fmt(x)).join('、')+' ms。'+(Math.abs(t[1]-t[0])>t[0]*.2?'差值偏大，检查触发时刻、初值及边沿抖动。':'再与 R × C 核对，读数接近电源轨时反算误差更敏感。'));
    else text.push('反算需采样点在 0 V 与输入电压之间。核对初值、触发和量程。');
 }
 if(id===11)text.push('B 对地约 '+fmt(i[0]+i[1])+' V。若只有差值反号，优先检查表笔方向。');
 if([9,10].includes(id)&&j&&Math.sign(i[0])!==(id===10?-1:1))text.push('VGS 符号与本次驱动不符，确认测量的是 G 减 S。');
 if(bad>=0)text.push('先核对「'+model.readings[bad].label+'」。'+model.item.advice);
 return text.join(' ');
}
globalThis.LabBenchFit={fields,values,readInput,fit,theory,diagnose};
})();
