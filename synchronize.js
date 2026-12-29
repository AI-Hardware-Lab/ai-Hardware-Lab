/* 将原理页的选择翻译成实际元件或明确标注的局部等效电路。
   创建独立草稿，不反向改写原理页、任务目标或故障板。 */
(()=>{
'use strict';
function mirror(kit,p,title){
 if(kit.id>60)return LabTrack.mirror(kit,p,title);
 const rows=structuredClone(kit.rows);
 let base=kit.base,watch=kit.watch,probe=kit.probe,info='';
 const k=1e3,M=1e6,u=1e-6,n=1e-9,pf=1e-12;
 const row=id=>{const part=rows.find(q=>q[1]===id);if(!part)throw Error('未知元件 '+id);return part};
 const cut=id=>{rows.splice(rows.indexOf(row(id)),1)};
 const set=(id,v)=>{const a=row(id);a[5]=typeof v==='object'?Object.assign(typeof a[5]==='object'&&a[5]||{},v):v};
 const net=(id,nodes)=>row(id)[2]=nodes;
 const one=(id,type)=>row(id)[0]=type;
 const val=(dict)=>Object.entries(dict).forEach(([id,v])=>set(id,v));
 const square=(a,b,f,duty=50)=>({value:(b-a)/2,offset:(b+a)/2,freq:f,duty});
 switch(kit.id){
 case 1:case 2:case 3:{
   const up=p.where==='up',off=p.where==='off'||!p.r3;
   val({V1:p.v??5,R1:(p.pair??p.r1)*k,R2:(p.pair??p.r2)*k});
   if(off){cut('R3');if(kit.id===2){watch=['R1.i','R2.i'];probe='R2.i'}}
   else{set('R3',p.r3*k);if(up)net('R3','v a')}
   if(kit.id===1){
     const map={P:'v',A:'a',G:'0'};
     rows.push(['voltmeter','VM1',p.probe.split('').map(c=>map[c]).join(' '),500,0,null,90]);watch=['R2','VM1'];probe='VM1.v';
   }
   info='已带入电源、分压和负载接法。'+(kit.id===1?'VM1 沿用表笔顺序，负值请切到瞬时读数。':'电流方向按元件端口定义。');break;
 }
 case 4:
   val({R1:p.r*k,C1:p.c*n,V1:square(0,5,1/(.004*p.width),25)});
   if(p.shunt)rows.push(['resistor','R2','a 0',420,0,10000,90]);
   base=p.width*.0005;info='已带入 RC、并联负载和脉宽。用占空比 25% 的方波重放，复测看第一周期。';break;
 case 5:{
   const hz=p.freq||1/(2*Math.PI*p.r*k*p.c*n);val({R1:p.r*k,C1:p.c*n,V1:{freq:hz,offset:p.bias}});
   if(p.filter==='hp'){
     net('R1','a 0');net('C1','v a');
     row('R1').splice(3,2,200,0);row('R1')[6]=90;row('C1').splice(3,2,0,-100);row('C1')[6]=0;
     watch=['V1','R1'];probe='R1.v.amp';
   }
   base=1/hz;info='已按当前滤波类型接线，带入 R、C、偏置和频率。CH2 为输出。';break;
 }
 case 6:val({R1:p.r*k,C1:p.c*pf});info='已带入上拉和寄生电容，S1 初始释放。';break;
 case 7:val({RF:p.rf*k||.001,RG:p.rg*k,V2:{value:p.amp}});info='已带入增益和交流幅度。短接以 1 mΩ 近似，实搭输出可到电源轨，讲解另留 0.2 V 余量。';break;
 case 8:val({V1:p.v,R1:p.limit,S1:{closed:!!p.on}});info='已带入供电、开关和电阻。实搭采用 LED 自带的 1.8 V 加 3 Ω 模型。';break;
 case 9:val({V1:3.3,RS:p.rs,C1:p.c*u,RL:16.4,V2:{freq:1/(20*p.width*u)}});base=5*p.width*u;info='带入供电阻抗、储能电容与脉宽。用电阻和 MOS 管近似脉冲负载。';break;
 case 10:val({C1:Math.max(p.cap*n,pf),R2:p.limit,U1:{low:50-10*(p.band||.0001),high:50+10*(p.band||.0001)}});info='已带入电容、迟滞带宽和限流值。零迟滞用 0.1 mV、无电容用 1 pF 近似，输入用 0 至 5 V 方波。';break;
 case 11:
   set('RL',p.rl*k);if(!p.c)cut('C1');else set('C1',p.c*u);
   if(!p.bridge){cut('D2');cut('D3');cut('D4');net('V1','ac1 0')}
   info='已带入整流方式、负载和电容量。二极管含导通电阻。';break;
 case 12:
   val({Q1:{beta:p.beta},RC:p.limit,V2:2.5,RB:p.rb?(p.rb+5)*k:1e8});
   info='分压源换算为 2.5 V 和 5 kΩ，再串 RB。断开以 100 MΩ 近似。';break;
 case 13:val({V1:p.v,R1:p.r*k,C1:p.c*n});info='带入电源、上拉和栅极等效电容。保持按键断开并从零电荷启动。';break;
 case 14:val({V2:{duty:p.duty},RL:p.rl,M1:{rOn:p.ron}});info='带入占空比、负载和导通电阻。实搭栅极用 5 V 满驱动。';break;
 case 15:val({RG:p.rg,RL:p.rl,V1:12,V2:square(0,12,1e5,30),Q1:{th:6,knee:2}});info='带入 Rg 和负载。采用 12 V、3 μs 驱动和 6 V 阈值。';break;
 case 16:
   set('L1',p.l*.001);
   if(p.clamp>1){
     net('D1','d z');set('D1',{vf:.35});
     rows.push(['zener','ZD1','v z',520,-40,{vz:p.clamp-.35,rz:.05},90]);
     info='带入电感和钳位目标。D1 与反向稳压管串联，压降相加得到设定拐点。';
   }else{set('D1',{vf:p.clamp});info='带入电感与钳位压降。保留绕组串阻和有限器件压降。'}
   break;
 case 17:val({V1:{offset:p.vin,value:p.rip},EL1:{iset:p.ma*.001}});info='带入输入平均值、纹波与负载。输出含 50 mΩ 内阻。';break;
 case 18:case 19:set('L1',p.ind*u);set(kit.id===18?'V1':'V2',{duty:p.duty});info='带入电感和占空比。这里连续切换，讲解页可以冻结单个阶段。';break;
 case 20:one('U1',p.gate.toLowerCase());set('V1',p.high);info='已切换逻辑门并设置电源电压。两个输入连续遍历组合，接收裕量见讲解。';break;
 case 21:val({V2:{freq:p.fin},V3:{freq:p.fs},U1:{bits:p.bits}});base=Math.min(.0005,5/Math.max(p.fin,p.fs));info='带入输入频率、采样率、位数。OUT 显示码值对应的电压。';break;
 case 22:{
   const baud=p.bus==='UART'?p.rate*k:p.hz*k;
   val({FG1:{byte:p.value,wave:p.bus==='UART'?5:p.bus==='SPI'?7:6,freq:baud},V1:{freq:baud}});
   base=2/baud;info='已带入帧格式、字节和位速率。UART 中 CH1 仅作位宽参考，不是外接时钟。';break;
 }
 case 23:
   val({EL1:{iset:p.ma*.001},RG:Math.max(.001,p.mohm*.001)});if(p.layout)net('V2','sense 0');
   if(p.ref==='local')net('VM1','sense local');
   watch=['RG','VM1'];probe='VM1.v';info='带入电流、回流电阻和表笔参考点。分开回流时传感器直接以系统地为参考。';break;
 case 24:val({R1:p.r*k,V2:p.mid-p.band/2});info='带入上段电阻和升温开启门限。RT1 可在属性中逐点调温。';break;
 case 25:
   val({R1:p.r*k,R2:p.r*k});
   if(p.meter){set('VM1',{rin:p.meter*M})}else{one('VM1','voltmeter');row('VM1')[5]=null}
   info='带入分压阻值和仪表内阻。理想电压表不产生负载。';break;
 case 26:val({CP:p.cp*pf,CI:p.cin*pf});info='带入探头补偿和输入电容。实搭显示探头衰减之后的值。';break;
 case 27:
   val({I1:p.i,RS:p.rs*.001,R1:p.track*.001,R2:p.track*.001});if(!p.four)net('VM1','a 0');
   info='带入电流、毫欧阻值以及两线或四线取样位置。';break;
 case 28:set('R4',10000*(1+p.delta/100));info='带入传感臂变化率，VM1 测放大前的差分信号。';break;
 case 29:
   val({RF:Math.max(.001,(p.gain-1)*10000),V2:{freq:p.khz*k},CP:1/(2*Math.PI*p.gbw*M/p.gain*1000)});base=.5/(p.khz*k);
   info='带入增益和频率，按 GBW ÷ 增益换算单极点 RC。';break;
 case 30:val({R1:p.rs*k,C1:p.cs*pf});probe='C1.v.at'+p.us+'u';base=Math.max(.125*p.us*u,2*u);info='带入源内阻、采样电容与采样终点。';break;
 case 31:val({C1:p.c*u,RE:p.esr*.001,FG1:{freq:p.khz*k}});base=1/(p.khz*k);info='带入电容、ESR 和频率，采用三角波等效纹波电流。';break;
 case 32:set('C1',p.c*u);set('FG1',{freq:1000/p.ms});base=p.ms*.00012;info='第一段上升沿按启动时间和电容设置。只测第一个斜坡，不计回扫。';break;
 case 33:set('EL1',{iset:p.ma*.001});info='带入负载并测耗散。环境温度和热阻见讲解页。';break;
 case 34:val({L1:p.l*n,C1:p.c*n});info='带入回路电感与去耦容量，使用周期性负载。';break;
 case 35:set('C1',p.delay*.001/(10000*Math.log(2.5)));info='把目标释放延时换算成 RC。此处不重放欠压跌落。';break;
 case 36:val({C1:p.c1*pf,C2:p.c2*pf,CS:p.stray*pf});info='带入晶体端口等效网络的两个负载电容和杂散值。';break;
 case 37:val({R1:p.r*k,C1:p.c*n});info='带入消抖 RC。实搭用方波观察边沿延时。';break;
 case 38:
   val({V1:{freq:p.khz*k,duty:p.duty},C1:p.c*n});base=2/(p.khz*k);
   info='带入占空比、频率和电容。复测先充电 10 ms，再读末周期纹波。';break;
 case 39:val({R1:p.rin,R2:p.rp*k,U1:{ctr:p.ctr}});info='带入限流电阻、上拉和 CTR，输入 LED 含斜率电阻。';break;
 case 40:
   val({R1:p.r*k,R2:p.r*k,C1:p.c*pf});if(p.count===1)cut('R2');if(p.count===3)rows.push(['resistor','R3','v a',-100,140,p.r*k]);
   base=Math.max(2.5e-7,p.r*k*p.c*pf/p.count);
   info='带入并联上拉数量、阻值与总线电容。复测从 0% 计时到 70%。';break;
 case 41:val({R1:p.lo*k,R2:p.hi*k,S1:{closed:p.drive===1},S2:{closed:p.drive===2}});probe=p.drive===1?'S1.i':'S2.i';info='两侧上拉和当前拉低端已带入。开关均断开时回到各自电源电位。';break;
 case 42:
   val({R1:p.rb,R4:p.rb});if(p.count<2)cut('R3');if(p.count===3)rows.push(['resistor','R5','a b',640,0,120,90]);
   info='已带入终端数量和上下偏置，测空闲差分。';break;
 case 43:
   val({S1:{closed:!p.flip},S2:{closed:!!p.flip},R1:p.rd1?5100:1e8,R2:p.rd2?5100:1e8});probe=p.flip?'R2.v':'R1.v';info='已带入插头朝向与下拉配置。未装的下拉以 100 MΩ 近似。';break;
 case 44:
   val({V1:p.sign*5,RL:p.rl});if(p.method==='wrong')net('M1','o v g');
   if(p.method==='diode'){
     cut('RG');const index=rows.indexOf(row('M1'));
     rows[index]=['diode','D1','v o',0,0,null];watch=['D1','RL'];
   }
   info='已带入防反方式、电源极性和负载。二极管使用分段模型。';break;
 case 45:val({V1:square(5,p.vin,1000,10),RS:p.rs,TVS1:{rz:p.rd}});info='已带入脉冲电平、串联电阻和 TVS 动态电阻。';break;
 case 46:val({RG:p.r,CG:(p.q/5)*n,V1:{freq:p.f*k}});base=1/(p.f*k);info='带入栅阻、频率，并以 Q/5 V 换算等效电容，未模拟米勒平台。';break;
 case 47:val({R1:p.r,L1:p.l*n,C1:p.c*pf});info='已带入二阶回路的电阻、电感和电容量。';break;
 case 48:
   val({FG1:{duty:(100+p.off)/10},FG2:{delay:(100+p.dt+p.on)/10}});info='按两侧导通延时与死区换算实际开关边沿，读两侧间隔。';break;
 case 49:
   val({RS:p.ext||.001,RZ:p.z});info='带入线阻抗和串阻。零欧用 1 mΩ 近似，仅观察首程发射电压。';break;
 case 50:
   val({CM:p.cm*pf,R1:p.r*k});info='带入互电容与下拉，用理想阶跃比较耦合峰值。';break;
 case 51:{
   const ohms=.0175*p.len/(p.w*p.thick);val({R1:ohms,R2:ohms,EL1:{iset:p.load}});
   info='按单程长度、铜厚和宽度计算往返铜阻，并带入实际负载。';break;
 }
 case 52:
   val({V1:12*(1+p.corner*p.vtol/100),R1:30000*(1-p.corner*p.tol/100),R2:10000*(1+p.corner*p.tol/100)});
   info='带入所选公差组合的电源电压与实际电阻。';break;
 case 53:{
   const freq=p.freq*M;one('V1','generator');val({V1:{freq,wave:0},C1:p.nom*p.pct*.01*u,LS:p.l*n});base=1/freq;
   info='已按容量保留比例折算 C1，带入 ESL 和信号频率。';break;
 }
 case 54:val({EL1:{iset:.02998*.01/p.period},EL3:{iset:p.iq*u},EL4:{iset:p.led*.001}});info='按周期和占空比换算平均负载，另列静态电流与常亮指示灯。';break;
 case 55:
   val({RA:p.ra*k,RB:p.rb*k,C1:p.c*n});base=Math.log(2)*(p.ra+2*p.rb)*p.c*u;
   info='带入 RA、RB 与 C，时基按理想周期设置，观察实际振荡。';break;
 case 56:val({FG2:{freq:115200*(1+p.err/100),delay:50+6.25*p.lag*(1+p.err/100)}});info='按接收偏差和起始延时生成第一帧采样时钟。';break;
 case 57:
   val({FG1:{freq:p.f*M,delay:(p.f*p.delay/10)%100},FG2:{freq:p.f*M,delay:50+p.f*p.skew/10}});base=1.2/(p.f*M);
   info='按时钟、数据延时与偏斜生成周期波形。超过一个周期的相移会回绕，时序判定以讲解页为准。';break;
 case 58:
   val({RB:p.boot?1e8:10000,RI:100000});info='已带入 BOOT 偏置，用 100 kΩ 内部上拉和外部下拉建模。引脚连通请在讲解页检查。';break;
 default:throw Error('盲测请直接使用独立练习板。');
 }
 const doc=CourseLayout('联动 · '+title,rows,base,watch);
 return {doc,info,probe};
}
globalThis.LabSync={mirror};
})();
