/* The board exercises share topology (not mutable documents) with the bench.
   The engine solves each state. ADC, response and budget checks are explicit
   secondary calculations from the DC readings. */
(()=>{
'use strict';
const P=LabPath,F=LabField,E=LabEngineering,I=LabInstruments,G=LabGrowth;
const list=[],add=p=>list.push({...p,id:list.length+1});
const r=(id,title,x)=>({id,title,opts:x.map(v=>[E.format(v,'Ω',5),v])});
const item=(id,title,opts)=>({id,title,opts});
const ratio=(name,x,unit,lo,hi,note)=>({name,x,unit,lo,hi,note,ok:x>=lo-1e-7&&x<=hi+1e-7});
const hi=(name,x,unit,b,note)=>ratio(name,x,unit,-Infinity,b,note);
const lo=(name,x,unit,b,note)=>ratio(name,x,unit,b,Infinity,note);
function source(rows,id,v){const p=rows.find(x=>x[1]===id);if(!p)throw Error('元件不存在 '+id);p[5]=v}
const read=(name,probe,unit='V',mult=1)=>({name,probe,unit,mult});
const supply=read('输入电流','V1.i','mA',-1000);
add({
 name:'带载分压板',home:1,field:1,stock:1,pcb:12,study:[1,2,3,25,52],more:[1,5],
 goal:'输入 5 V，A 点空载时为 2.45～2.55 V。接入 10 kΩ 后仍需保持 1.60～1.75 V，供电电流两档都不能超过 0.36 mA。',
 chain:['5 V','分压','A 点','10 kΩ 负载'],
 guide:'空载确定上下臂比例，带载决定阻值量级。先算下臂与外接电阻的并联值，再从 5 V 中减去上臂压降。',
 parts:[r('R1','上臂',[4700,8200,10000,15000,22000]),r('R2','下臂',[4700,8200,10000,15000,22000])],
 labels:['空载','接入 10 kΩ'],watch:[read('A 对地','R2.v'),read('上段压降','R1.v'),supply],
 set(rows,[a,b]){source(rows,'R1',a);source(rows,'R2',b)},
 check([[x,,ia],[y,,ib]]){return [
   ratio('空载 A',x,'V',2.45,2.55,'上下臂比例先确定空载点。'),
   ratio('带载 A',y,'V',1.6,1.75,'并入负载，重新计算等效下臂。'),
   hi('最大供电电流',Math.max(ia,ib),'mA',.36,'阻值过小会增加静态电流。')
 ]},
 faults:[
  ['R3 实装 4.7 kΩ','R3',4700,'只在带载时出现偏低，外接负载比要求更重。断电后单独核对 R3。'],
  ['R1 实装 22 kΩ','R1',22000,'两档 A 都偏低，电流还减小。上臂阻值偏大。'],
  ['R2 实装 22 kΩ','R2',22000,'两档 A 都偏高，外接负载会削弱下臂偏大的影响。']
 ],
 review:'记录空载、带载的 A 点电压，解释两次上段压降和供电电流的变化。'
});
add({
 name:'PMOS 高边驱动板',home:13,field:10,stock:4,pcb:7,study:[6,12,13,14,15,75],more:[2,11],
 goal:'5 V 供电，松开按键时输出 ≤ 0.1 V，按下时 VGS ≤ −4.5 V，负载获得 9～11 mA。栅极初始放电电流 ≤ 6 mA，松开后的恢复时间常数 ≤ 150 μs。',
 chain:['按键下拉','VGS','高边 PMOS','电阻负载'],
 guide:'S 接 5 V。先比较 G 与 S，再看 O。控制键为理想开关，栅极等效电容假设为 1 nF，初始放电电流约 5/RG，恢复时间常数约 RP × 1 nF。这里只校核低速直流状态和一阶估计。',
 parts:[r('RG','栅极串阻',[100,1000,4700]),r('RP','栅源上拉',[10000,100000,470000]),r('RL','负载',[330,500,820])],
 labels:['松开按键','按下按键'],watch:[read('G 减 S','M1.vgs'),read('O 对地','RL.v'),read('负载电流','RL.i','mA',1000),supply],
 set(rows,[a,b,c]){source(rows,'RG',a);source(rows,'RP',b);source(rows,'RL',c)},
 check([[,off],[gs,,i]],[rg,rp]){return [
   hi('松开时 O',off,'V',.1,'上拉应让栅源等电位。'),hi('按下时 VGS',gs,'V',-4.5,'RP 与 RG 决定按下时的分压。'),
   ratio('负载工作电流',i,'mA',9,11,'检查负载是否匹配。'),hi('初始放电电流',5000/rg,'mA',6,'5 V 除以 RG。'),
   hi('恢复时间常数',rp*.001,'μs',150,'栅极通过 RP 充电。')
 ]},
 faults:[
  ['RL 实装 2.2 kΩ','RL',2200,'O 近 5 V 且驱动正常，但负载电流偏小。用 O 除以电流可反算 RL。'],
  ['RG 实装 100 kΩ','RG',100000,'按下后 |VGS| 偏小，控制回路电流也小，查栅极串阻。'],
  ['RL 实装 220 Ω','RL',220,'负载电流过大，先断电核对 RL，不能用减小栅极驱动来代替限流。']
 ],
 review:'分别写出按下和松开时的 VGS 与输出电位，说明上拉电阻如何影响默认状态。'
});
add({
 name:'温度采集板',home:24,field:12,stock:14,pcb:11,study:[4,5,21,24,30,68,69],more:[3,7,10],
 goal:'激励 5 V ±2%，NTC 下接地。25 ℃ 和 35 ℃ 之间至少分出 600 个 ADC 码。输入距满量程至少 0.1 V，源电阻不超过 5.5 kΩ，分压电流不超过 0.35 mA。',
 chain:['NTC','A 点','理想 ADC','温度变化'],
 guide:'R25 = 10 kΩ，B = 3950 K。ADC 是电路后的理想单极性换算，无输入电流。码值取 floor(VA / VREF × 2ⁿ)，限制在 0 到 2ⁿ−1。源阻是激励短路后上、下臂的并联值。',
 parts:[r('R1','上臂',[4700,8200,10000,15000,22000]),item('ADC','换算位数',[['10 bit',10],['12 bit',12],['14 bit',14]]),item('REF','满量程',[['2.5 V',2.5],['3.3 V',3.3],['4.096 V',4.096]])],
 labels:['25 ℃','35 ℃'],watch:[read('A 对地','RT1.v'),read('上段压降','R1.v'),supply],
 set(rows,[a]){source(rows,'R1',a)},
 check([[x,upper,ia],[y,warm,ib]],[r,bits,ref]){
   const code=v=>Math.min(2**bits-1,Math.max(0,Math.floor(2**bits*v/ref)));
   return [
     hi('最大激励偏差',Math.max(Math.abs(x+upper-5),Math.abs(y+warm-5)),'V',.1,'上臂压降加 A 点电位就是激励。'),
     lo('码值变化量',code(x)-code(y),'码',600,'25 ℃ 为 '+code(x)+' 码，35 ℃ 为 '+code(y)+' 码。'),
     lo('满量程余量',ref-Math.max(x,y),'V',.1,'参考过低会饱和。'),
     hi('最大源阻',(upper/ia)*10/(upper/ia+10),'kΩ',5.5,'下臂在 25 ℃ 时较大。'),
     hi('最大分压电流',Math.max(ia,ib),'mA',.35,'热态总阻值更小。')
   ];
 },
 faults:[
  ['5 V 激励跌至 4 V','V1',4,'A 和上段压降之和就是实际激励，先查供电。'],
  ['R1 实装 33 kΩ','R1',33000,'激励正常，电流减小，A 也降低。用上段压降除以电流。'],
  ['R1 实装 3.3 kΩ','R1',3300,'上段阻值太小，A 和电流都上升。电压超量程时先检查分压。']
 ],
 review:'比较两个温度下的电位和码值，说明参考电压与分辨率的取舍。'
});
add({
 name:'DC-DC 降压电源板',home:18,field:15,stock:6,pcb:6,study:[17,18,31,34,82,83,84],more:[4,8],
 goal:'目标输出 3.3 V，允许 3.23～3.37 V。轻载输入 5.25 V、负载 330 Ω，重载输入 4.50 V、负载 150 Ω。输入电流 ≤ 19 mA，估算由负载阶跃造成的电容压降 ≤ 90 mV。',
 chain:['输入电源','Buck 模块','输出电容','阻性负载'],
 guide:'仿真采用平均模型，输出受最大占空比限制。估算阶跃时，假设额外输出电流由有效输出电容独立提供 30 μs，ΔV ≈ ΔI × Δt / C。未计 ESR、环路响应、开关纹波，不能据此判定真实模块稳定性。',
 parts:[item('U1','占空比上限 / 效率',[
  ['甲 · 70% / 92%',[70,92]],['乙 · 85% / 75%',[85,75]],['丙 · 90% / 90%',[90,90]]
 ]),item('SET','稳压设定',[['3.0 V',3],['3.3 V',3.3],['3.6 V',3.6]]),
 item('C1','有效输出容量',[['1 μF',1e-6],['4.7 μF',4.7e-6],['10 μF',10e-6]])],
 labels:['高输入 · 轻载','低输入 · 重载'],watch:[read('输入电压','V1.v'),read('输出电压','RL.v'),read('负载电流','RL.i','mA',1000),supply],
 set(rows,[[dmax,eta],set,c],j){
    source(rows,'U1',{set,eta,dmax});source(rows,'V1',j?4.5:5.25);
    rows.push(['capacitor','C1','O 0',220,0,c,90]);
 },
 check([[,a,x,ia],[,b,y,ib]],[,,c]){return [
    ratio('轻载输出',a,'V',3.23,3.37,'先确认设定值。'),
    ratio('重载输出',b,'V',3.23,3.37,'确认最低输入时的占空比余量。'),
    hi('最大输入电流',Math.max(ia,ib),'mA',19,'考虑转换效率和最低输入。'),
    hi('估算电容压降',Math.abs(y-x)*30e-6/c,'mV',90,'用两个稳态负载电流之差估算。')
 ]},
 faults:[
  ['装错为 3.0 V 模块','U1.set',3,'两档均接近 3.0 V 且输入正常，核对固定输出型号。'],
  ['最大占空比仅 65%','U1.dmax',65,'轻载正常，低压重载时输出约为输入的 65%。核对最大占空比和最低输入限定。'],
  ['重载 RL 错装为 75 Ω','RL',75,'重载电流约为预期两倍，输出仍然正常，核对假负载。']
 ],
 review:'写下两种工况的输入、输出功率，并解释压降预算与真实纹波测量的差异。'
});
add({
 name:'温控综合控制板',home:120,field:16,stock:12,pcb:3,study:[10,14,24,60,65,106,120],more:[3,9,12],
 goal:'5 V 供电，R2 用 10 kΩ 和 6.8 kΩ 代替两档传感器。常温关断，热态带载 4.5～5.5 mA。两档门限裕量均 ≥ 150 mV，比较器灌电流 ≤ 1 mA，释放后门极充电时间常数 ≤ 20 μs。',
 chain:['传感分压','比较器','开集电极上拉','NMOS','负载'],
 guide:'A 接反相端，B 接同相端。先使 B 落在两档 A 中间，再查 EN 与 O。栅极按 1 nF 估算充电时间常数 (RP + RG) × C。两档静态测试未覆盖输入噪声、滞回和临界抖动。',
 parts:[r('R4','门限下臂',[6800,8200,10000]),r('RP','输出上拉',[1000,10000,100000]),r('RL','负载',[470,1000,2200])],
 labels:['常温 · 10 kΩ','热态 · 6.8 kΩ'],watch:[read('感温 A','R2.v'),read('门限 B','R4.v'),read('输出 EN','U1.v'),read('漏极 O','M1.v'),read('负载电流','RL.i','mA',1000),read('上拉电流','RP.i','mA',1000)],
 set(rows,[ref,pull,load]){source(rows,'R4',ref);source(rows,'RP',pull);source(rows,'RL',load)},
 check([[a,b,en,,i,p],[x,y,hot,,on]],[,pull]){return [
   lo('常温裕量',(a-b)*1e3,'mV',150,'常温应有 A > B。'),
   lo('热态裕量',(y-x)*1e3,'mV',150,'热态应有 A < B。'),
   hi('常温 EN',en,'V',.25,'常温由比较器下拉。'),lo('热态 EN',hot,'V',4.5,'热态需要上拉给栅极充电。'),
   hi('常温负载电流',i,'mA',.05,'检查默认关断。'),ratio('热态负载电流',on,'mA',4.5,5.5,'验证负载与开关导通状态。'),
   hi('常温下拉电流',p,'mA',1,'上拉太强会增加灌电流。'),
   hi('门极充电时间常数',(pull+1000)*.001,'μs',20,'上拉太弱会拖慢边沿。')
 ]},
 faults:[
  ['R4 实装 4.7 kΩ','R4',4700,'B 始终低于 A，两档均下拉。先查参考网络。'],
  ['热态替代电阻仍为 10 kΩ','R2',10000,'两档 A 完全一样。先核对传感器模拟输入。'],
  ['负载错装 10 kΩ','RL',10000,'从 A、B 到 EN、O 均正常，负载电流很小。检查末级 RL。']
 ],
 review:'按 A → B → EN → O 写出常温和热态的因果关系，再补一条上板复测计划。'
});
const map=F.map.map(id=>F.get(id).group);
const bases=[1,13,24,18,120];bases.forEach((n,i)=>map[n-1]=i+1);
const values=(p,a)=>p.parts.map((part,i)=>part.opts[a[i]]?.[1]??part.opts[0][1]);
function layout(p,a,j,fault=-1){
 const rows=structuredClone(F.test(p.field,j).rows);
 p.set(rows,values(p,a),j);
 if(fault>=0){
    const [,key,val]=p.faults[fault], [tag,field]=key.split('.');
    const row=rows.find(t=>t[1]===tag);
    if(row&&(![4,5].includes(p.id)||!['RL','R2'].includes(tag)||p.id===5&&tag==='RL'||j===1)){
       if(field)row[5][field]=val;else source(rows,tag,val);
    }
 }
 return CourseLayout(p.name+' · '+p.labels[j],rows,.001,p.watch.map(t=>t.probe.replace(/\.v$/,'')).slice(0,2));
}
function run(p,a,fault=-1){
 const states=p.labels.map((label,j)=>{
    const doc=layout(p,a,j,fault);
    const run=I.capture(doc,p.watch.map(x=>x.probe),{count:24,span:.008});
    const nums=run.traces.map((tr,i)=>tr.at(-1)*p.watch[i].mult);
    if(!nums.every(Number.isFinite))throw Error('测点结果无效');
    return {doc,nums,label};
 });
 const checks=p.check(states.map(s=>s.nums),values(p,a));
 return {states,checks,ok:checks.every(t=>t.ok)};
}
function clean(raw){
 const out={};for(const p of list){
    const a=P.object(raw?.[p.id]);if(!P.int(a.seed,4294967295))continue;
    const fields=t=>p.parts.map((x,i)=>P.int(t?.[i],x.opts.length-1));
    out[p.id]={a:fields(a.a),seed:a.seed,checked:!!a.checked,ever:!!a.ever,debugged:!!a.debugged,
      memo:P.str(a.memo,2000),day:P.date(a.day),attempt:P.int(a.attempt),seen:!!a.seen,pick:P.int(a.pick,p.faults.length),
      tip:!!a.tip,repair:!!a.repair,signed:a.signed?{a:fields(a.signed.a),memo:P.str(a.signed.memo,2000),day:P.date(a.signed.day),case:P.int(a.signed.case,p.faults.length-1)}:null};
 }
 return out;
}
function get(g,id){
 const path=g.path??=P.empty(),all=path.systems??={},p=list[id-1];
 const state=all[id]??=clean({[id]:{seed:G.roll()}})[id];
 return {p,s:state};
}
function choose(s,i,v){
 if(s.a[i]===v)return;
 s.a[i]=v;s.checked=false;s.repair=false;s.pick=0;s.seen=false;s.day='';
}
const defect=(p,s)=>s.seed%p.faults.length;
function sign(p,s){
 if(!s.checked||!run(p,s.a).ok||!s.repair||s.pick!==defect(p,s)+1||s.memo.trim().length<10)return false;
 s.day=G.key();s.signed={a:s.a.slice(),memo:s.memo,day:s.day,case:defect(p,s)};return true;
}
function restore(p,s){
 const a=s.signed;if(!a)return;
 s.seed=(s.seed-s.seed%p.faults.length||p.faults.length)+a.case;
 if(s.seed>4294967295)s.seed-=p.faults.length;
 s.a=a.a.slice();s.memo=a.memo;s.day=a.day;s.pick=a.case+1;s.seen=s.checked=s.repair=s.ever=s.debugged=true;
}
P.register('systems',clean);
globalThis.LabSystem={list,map,run,layout,values,clean,get,choose,defect,sign,restore};
})();
