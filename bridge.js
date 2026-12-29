/* Editable rigs for generated worksheets. The worksheet holds the analytical
   assumptions. Here we solve the indicated physical circuit or one explicitly
   named subcircuit. No learner draft or lesson preset is modified. */
(()=>{
'use strict';
const k=1e3,m=.001,u=1e-6,nf=1e-9,pf=1e-12,M=1e6,pi=Math.PI;
const R=(id,v,net,x,y=-100,angle=0)=>['resistor',id,net,x,y,v,angle];
const V=(id,v,net='v 0',x=-260,y=0)=>['dc',id,net,x,y,v,90];
const I=(id,v,net='0 v',x=-260,y=0)=>['current',id,net,x,y,v,90];
const el=(id,v,net,x,y=0)=>['eload',id,net,x,y,{iset:v,minv:.02},90];
const sq=(v,f,d=50,o=0)=>({value:(v-o)/2,freq:f,offset:(v+o)/2,duty:d});
const gen=(id,v,f,d,delay,net,x,y=0)=>['generator',id,net,x,y,{...sq(v,f,d),delay,wave:1},90];
const cap=(v,net,x=120,id='C1')=>['capacitor',id,net,x,0,v,90];
function rig(num,s,j=0){
 const lesson=LabKits.get(num),[a,b,c,d,e]=s.inputs.map(o=>o.value);
 let rows=structuredClone(lesson.rows),watch=lesson.watch.slice(),base=lesson.base,probe=lesson.probe,msg='',subset=false;
 const pick=id=>{const r=rows.find(r=>r[1]===id);if(!r)throw Error('未找到 '+num+' '+id);return r};
 const set=data=>{for(const [id,v] of Object.entries(data)){const w=pick(id);w[5]=typeof v==='object'?{...(typeof w[5]==='object'?w[5]:{}),...v}:v}};
 const type=(id,t,v)=>{const w=pick(id);w[0]=t;w[5]=v};
 const layout=(rs,chs,expr,time=.0005)=>{rows=rs;watch=chs.split(' ');probe=expr;base=time};
 const channels=(l,h,expr,time)=>{watch=[l,h];probe=expr;if(time)base=time};
 const branch=(v,top,down)=>layout([V('V1',v),R('R1',top,'v o',-40),R('R2',down,'o 0',180,0,90)],'R1 R2','R2.v');
 const rc=(v,r,c)=>layout([V('V1',v),R('R1',r,'v o',-40),cap(c,'o 0',180)],'R1 C1','C1.v',r*c);
 const partial=t=>{msg=t;subset=true};
 const pulseLoad=(i,r,c,t)=>{
   layout([I('I1',i),['capESR','C1','v 0',60,0,{cap:c,esr:r},90]],'I1.i C1','C1.v',t/8);
   partial('等效为零初值电容受恒流充电，正向电压表示跌落的大小。看首点附近的 ESR 台阶和右端的总变化。');
 };
 switch(num){
 case 1:
   set({V1:a,R1:b*k,R2:c*k,R3:d*k});
   if(j===2){rows.push(['voltmeter','VM1','a v',560,0,null,90]);channels('R2','VM1','VM1.v');msg='VM1 的正端在中点，负端在电源正端。读数应为负。'}
   else msg='R2 与 R3 并联。复测读 R2 两端电压，点 R1、R2 观察上下段压降。';
   break;
 case 2:
   layout([V('V1',a),R('R2',b*k,'v 0',0,0,90),R('R3',c*k,'v 0',240,0,90)],'R2.i R3.i',j===2?'R3.i':'R2.i');msg='节点由理想电源保持，R2 和 R3 电流相加即总电流。';break;
 case 3:set({V1:a,R1:b*k,R2:b*k,R3:c*k});probe=j===2?'R3.p':'R2.v';msg='复测带载值。断开 R3 再量中点，比较电压变化。';break;
 case 4:rc(a,b*k,c*u);probe='C1.v.t90';msg='时基每格一个时间常数。复测看 90% 建立时间，第二格读电容电压。';break;
 case 5:{
    const q=LabSync.mirror(lesson,{r:a,c:b,freq:c,bias:0,filter:j===2?'hp':'lp'},'当前变式');
    return {...q,exercise:true,watch:j===2?['V1','R1']:['V1','C1'],info:(j===2?'高通取 R1。':'低通取 C1。')+' 已带入本题参数，输入幅值 1 V。有限采样与理想稳态有差异。'};
 }
 case 6:set({V1:a,R1:b*k/(num===6&&j===2?2:1),C1:c*pf});if(num===6)set({S1:{closed:j===0}});
   channels('R1.i','C1',num===6&&j===0?'R1.i':'C1.v.t70',b*c*nf);msg=num===6&&j===2?'两只相同上拉用一只半阻值电阻等效。':'观察上拉支路和电容，复测按当前支路取电流或释放时间。';break;
 case 7:type('V2','dc',c);set({RF:b*k,RG:a*k});probe='U1.v';msg='复测闭环输出。题设允许的线性上限为 4.8 V，工作台电源轨为 5 V。';break;
 case 8:
   set({V1:a,R1:(a-b)*1000/c});type('LED1','schottky',{vf:b,rs:.001});probe=j===2?'R1.p':'R1.i';
   msg='按目标电流反算电阻。用固定拐点二极管近似题设的 LED，串联斜率电阻 1 mΩ。';break;
 case 9:pulseLoad(a,d*m,c*u,b*u);break;
 case 10:set({V1:a,V2:sq(a,50,d),R1:100,C1:nf,U1:{high:b,low:c},R2:(a-1.8)/.006});partial('输入用同占空比方波；门限已带入。串阻按 6 mA 估算，LED 本身和驱动都有阻抗。');break;
 case 11:set({V1:{value:a,freq:c},C1:d*u});for(let i=1;i<=4;i++)type('D'+i,'schottky',{vf:b,rs:.01});
   type('RL','eload',{iset:e*m,minv:.02});base=1/c;msg='恒流负载与四只二极管桥。实测有有限的补电时间和动态电阻，和整周期近似会有出入。';break;
 case 12:set({V2:c,RB:(c-.8)*1000*b/a,RC:(5-1.8-.2)*1000/a,Q1:{beta:b,vbe:.8,vsat:.2}});
   channels('RB.i','Q1.i','RB.i');partial('按强迫倍数配置基极支路。集电极侧取 5 V 与 LED 负载作对照，观察基极电流和饱和状态。');break;
 case 13:set({V1:a,R1:c*k,C1:d*nf});pick('C1')[2]='g init';rows.push(V('V2',b,'init 0',540,0));base=c*d*u;probe='M1.vgs';msg='电容初始压差为零，V2 提供初始栅极偏置。示波器第一格处检查 VGS，终值趋于零。';break;
 case 14:set({V1:a,V2:{duty:100*d},RL:b,M1:{rOn:c}});
   channels('RL.i','M1.i',j===1?'RL.i.rms':'RL.i.max',.001);msg='栅极按题目占空比驱动。比较导通峰值和有效值。';break;
 case 15:set({V2:sq(a,1e5,100*d),RG:b,Q1:{knee:e,rs:.001},RL:(24-e)/c});partial('栅极接题设电压，通路用 24 V 和等效负载建立工作电流。首个采样点不等于理想零时刻。');break;
 case 16:set({V1:d,L1:a*m,R1:d/b,D1:{vf:c,rs:.001},V2:{freq:Math.max(1,1/(20*a*m*b/c))}});base=1/pick('V2')[5].freq;
   partial('用足够长的导通时间建立接近初值的电流，关断后观察续流钳位。绕组支路含限流电阻，实际衰减更快。');break;
 case 17:set({V1:{value:b,offset:a},U1:{drop:c,iq:0},EL1:{iset:d*m}});channels('V1','U1',j===0?'V1.v.min':'U1.v.min',.001);msg='比较输入、输出谷底。若发生掉压，稳压条件下的功耗公式仅用于假设。';break;
 case 18:set({V1:sq(a,d*k,b/a*100),L1:c*u,RL:b/e});base=1/(d*k);probe='L1.i.steady';msg='开关节点用理想 PWM 驱动。复测先预热，再看电感峰峰值；有限输出电容和数值步长会引入误差。';break;
 case 19:
    layout([V('V1',a),['boost','U1','o 0 v',0,0,{set:b,eta:100*d,dmax:95}],R('RL',b/c,'o 0',240,0,90)],'V1.i RL.i','V1.i');
    msg='采用 Boost 平均模型。电源电流的负号表示向外供电，取幅值与输入电流比较。';break;
 case 20:
    layout([V('VH',a*b),V('VL',a*c,'l 0',-20),V('VD',d,'v t',180),['voltmeter','VM1','t 0',420,0,null,90]],'VH VM1','VM1.v');
    partial('以直流源 VD 等效规定的沿线损失。VH、VL 是发送端保证值，VM1 读高态到达值。门限在参数模型中比较。');break;
 case 21:set({V1:a,V2:{value:j===2?a*.45:0,freq:d*k*e,offset:j===2?a/2:a*c},V3:sq(a,d*k),U1:{bits:b}});
   channels('V2','U1','U1.v',1/(d*k));msg='ADC 输出为码值折回的阶梯电压。第三问改用题设频率的正弦，比较输入和采样。';break;
 case 22:set({V1:{freq:j===2?c*k:a},FG1:{wave:j===2?6:5,freq:j===2?c*k:a}});base=2/(j===2?c*k:a);partial('按所选问题重放重复字节。用逻辑分析仪检查一帧，连续字节数由时序公式折算。');break;
 case 23:set({EL1:{iset:a},RG:b*m,V2:c});probe=j===1?'VM1.v':'RG.v';msg='RG 两端是地差，VM1 读主控地参考的信号。';break;
 case 24:set({V1:a,R1:b*k,V2:d,RT1:{temp:25,r25:c*k}});msg='用 25 ℃ 的 R25 固定当前题设阻值。复测感温节点，再与参考比较。';break;
 case 25:set({V1:c,R1:a*M,R2:a*M,VM1:{rin:b*M}});msg='VM1 作为实际负载接在下臂，选万用表查看输入电阻。';break;
 case 26:set({V1:sq(d,1000),R1:a*M,R2:b*M,CP:b*c/a*pf,CI:c*pf});base=.001;probe='R2.v.max';msg='按两臂时间常数相同配置补偿值，改 CP 查看过补偿与欠补偿。';break;
 case 27:set({I1:a,RS:b*m,R1:c*m,R2:c*m});if(j===1)pick('VM1')[2]='a 0';msg=j===1?'VM1 覆盖整条通路，减去 RS 两端读数即为多读值。':'VM1 只取分流电阻两端，铜箔电阻在取样点外。';break;
 case 28:set({V1:a,R1:b*k,R2:b*k,R3:b*k,R4:b*(1+c)*k});msg='正表笔在右中点，负表笔在左中点。VM1 读有符号的差值。';break;
 case 29:set({V2:{freq:d*k,value:c/b,offset:2.5/b},RF:(b-1)*k,RG:k,CP:b/(2*pi*k*a*M)});base=1/(d*k);partial('以反馈网络和一阶输出极点近似闭环带宽，加入直流偏置。大信号压摆率请在第 70 课验证。');break;
 case 30:rc(3,a*k,b*pf);base=a*b*nf*2;msg='用 3 V 阶跃观察采样电容。标定门限为 3 × (1 − 1/2^'+(c+1)+') V。';break;
 case 31:set({FG1:{freq:b*k,value:a*50},RE:d*m,C1:c*u});base=1/(b*k);msg='用三角波和 100 Ω 源阻近似规定的电流纹波。RE 与 C1 可分开测，VM1 为二者叠加。';break;
 case 32:set({FG1:{freq:1/(c*m),value:b/2,offset:b/2},C1:a*u});type('R1','eload',{iset:d*m,minv:.01});
    base=c*m/8;probe='C1.i.max';partial('取一次线性上升段，复测充电电流。负载等效为电子负载，最初极低电压时会降额。');break;
 case 33:set({V1:a,U1:{iq:c*m},EL1:{iset:b*m}});partial('先量输入和输出电流。热阻只用于温升公式，电路不含热反馈。');break;
 case 34:set({V1:e,L1:a*nf,C1:d*nf,R2:e/c,FG1:{value:e/2,offset:e/2}});partial('近端电容与走线电感已带入，脉冲电阻近似负载。边沿为阶跃，非指定斜坡；尖峰按参数模型估算。');break;
 case 35:case 37:{
   const v=num===35?c:a,r=num===35?a:b,C=num===35?b:c;
   if(num===37)type('V2','dc',v);
   set({V1:v,R1:r*k,C1:C*nf,U1:{low:20,high:100*d}});base=r*C*u;msg='上拉从零开始充电，施密特翻转时刻对应门限。复测看输出的首次上升。';break;
 }
 case 36:set({C1:(j===2?2*(c-b):a)*pf,C2:(j===2?2*(c-b):a)*pf,CS:b*pf});partial('用交流源测等效容性负载，不含晶体起振。第三问使用调整后的容值。');break;
 case 38:set({V1:sq(a,c*k,100*b),R1:d*k,C1:e*nf});base=1/(c*k);partial('读取由零启动的前八周期。复测先预热再取末周期纹波，慢 RC 的稳态均值在参数模型中查看。');break;
 case 39:set({V1:5,R1:3800/a,R2:c*k,V2:d,U1:{ctr:b,vf:1.2}});msg='输入用 5 V 及 1.2 V 发光结近似题设电流，实测集电极对地电压。';break;
 case 40:rc(d,a*k,b*pf);partial('单只上拉和总线电容。用光标从 '+(d*.3).toFixed(2)+' V 量到 '+(d*.7).toFixed(2)+' V，'+c+' ns 是设计上限。');break;
 case 41:layout([V('V1',a,'p 0',-380),V('V2',b,'s 0',380),R('R1',c*k,'p o',-180),R('R2',d*k,'s o',180),V('VL',e,'o 0',0)],'R1.i R2.i','VL.i');
   msg='导通两端等电位，VL 保持实测低电平，吸收左右两支路电流。';break;
 case 42:layout([V('V1',a),R('R1',120,'v 0',-20,0,90),R('R2',120,'v 0',200,0,90)],'V1.i R1.i','V1.i');
   if(j===2)rows.push(R('R3',120,'v 0',420,0,90));msg='差分端接简化为并联负载，电源电流取幅值。第三问额外接入一只 120 Ω。';break;
 case 43:set({V1:b,RP:a*k,S2:{closed:j!==2}});channels('RP.i','R2',j===2?'RP.i':'R2.v');if(j===2){
    rows.push(['voltmeter','VM2','p 0',600,0,null,90]);channels('RP.i','VM2','VM2.v');
 }msg='第三问断开设备下拉，VM2 在源端测开路电压。只看直流网络。';break;
 case 44:pick('M1')[2]='o v g';set({V1:a,M1:{rOn:b*m}});type('RL','eload',{iset:c,minv:.02});
   channels('M1.vgs','RL',j?'M1.v':'M1.vgs');msg='本题是导通态等效方向，S 固定在输入、G 下拉。M1 的 VDS 为负，压降取幅值。';break;
 case 45:set({V1:sq(a+(b+1)*c,1/(10*d*u),10),RS:1,TVS1:{vz:a,rz:b},RL:1e8});base=10*d*u;msg='1 Ω 源阻配合脉冲幅度建立题设电流，复测脉冲平台电压。能量按矩形脉宽计算。';break;
 case 46:set({V1:sq(b,c*k),CG:a*nf/b,RD:.001,RG:d*b/a});base=1/(c*k);partial('等效电容 Q/V，栅阻取使时间常数约等于允许时间的值。区间平均充电要求不等同于 RC 峰值。');break;
 case 47:set({L1:a*nf,C1:b*pf,R1:j===2?2*Math.sqrt(1000*a/b):.1*Math.sqrt(1000*a/b)});base=2*pi*Math.sqrt(a*nf*b*pf);msg='前两问设为弱阻尼以便观察振铃。第三问按临界阻尼配置，阶跃转为单调响应。';break;
 case 48:set({FG1:{freq:e*k,duty:30+a*e/10000},FG2:{freq:e*k,delay:30+(d+b)*e/10000}});base=1/(e*k);msg='以周期 30% 为关断命令时刻。实际关断和开通延时已换算到两路边沿，复测看最小间隔。';break;
 case 49:branch(a,b,c);if(j===2)branch(2*a*c/(b+c),c,d);
    partial(j===2?'首次入射的戴维南等效，源电压为两倍入射波，源阻为特性阻抗。未模拟后续往返。':'只看首程发射时的等效负载。反射系数由参数模型计算。');break;
 case 50:layout([I('I1',a*b/c*m),R('R1',d,'v 0',100,0,90)],'I1.i R1','R1.v');partial('用 C × ΔV/Δt 的恒流等效边沿期间的注入电流，仅看斜坡内的电阻响应。');break;
 case 51:set({V1:d,R1:a*m,R2:b*m,EL1:{iset:c}});msg='沿去程 R1 和回程 R2 分别量压降，再看负载实际电压。';break;
 case 52:{const t=[0,c,-c,0][j];set({V1:d,R1:a*k*(1-t),R2:b*k*(1+t)});msg='第一问标称，第二问上臂减小与下臂增大，第三问方向相反。';break}
 case 53:{const f=1/(2*pi*Math.sqrt(a*b*nf*c*nf));type('V1','generator',{wave:0,freq:f,value:.01,offset:0});set({RE:d*m,LS:c*nf,C1:a*b*nf});base=1/f;msg='激励频率设为理论谐振点，容量包含偏压降额。时域起振和离散步长会影响靠近谷底的读数。';break}
 case 54:set({EL1:{iset:b*m*a/1000},EL2:{iset:c*u*(1-a/1000)},EL3:{iset:0},EL4:{iset:0}});partial('EL1 和 EL2 分别等效活动与休眠的周期平均分量。只算平均电流，不模拟电池电化学。');break;
 case 55:set({RA:a*k,RB:b*k,C1:c*nf});base=Math.log(2)*(a+2*b)*c*u;msg='按题设的 RA、RB、C 观察电容和 555 输出，复测取稳态上升沿间隔。';break;
 case 56:set({FG1:{freq:a},FG2:{freq:a*(1+b),delay:50}});base=2/a;msg='第一帧起点对齐。比较发送字节与接收时钟，复测读停止位右侧余量。';break;
 case 57:set({FG1:{freq:a*M,delay:a*b/10},FG2:{freq:a*M,delay:50}});base=1.2/(a*M);probe='FG2.v.freq';
    partial('按最坏推出延时生成 SPI 数据和时钟，示波器双游标测到达间隔。再扣除题设建立时间；保持校核用最短延时。');break;
 case 58:layout([j===2?V('V1',c):I('I1',b*u),R('RB',a*k,'v 0',100,0,90)],[(j===2?'V1':'I1'),'RB.i'].join(' '),j===2?'RB.i':'RB.v');
   msg='前两问用漏电流源，第三问改用外部电压源拉高。';break;
 case 59:layout([I('I1',b,'0 t',-380),R('R1',a*m,'t p',-180),R('R2',a*m,'p q',100),R('RL',1,'q 0',320,0,90),R('RB',(1+a*m)*c/(b-c),'p 0',-40,40,90)],'R1 R2','RB.i');
   partial('按压降反推前后电流，用等效负载复现该分流比例。这是变式专用网络，不揭示盲测板。');break;
 case 60:set({V1:a,V2:a*e,R1:b*k,R2:(j===0?c:j===1?d:e*b/(1-e))*k});channels('R2','V2','R2.v');msg='室温、热态、临界阻值随题号切换。分压与参考相等处的输出状态不作判据。';break;
 case 61:set({V2:a+b/1000,V3:a,U1:{gain:c,ro:10},R1:j===1?1e8:d});msg='第 2 问用 100 MΩ 模拟空载，其余带上题设负载。比较差模增益和负载衰减。';break;
 case 62:set({V2:1.5+(j===1?-b:b)*m,V3:1.5,V4:a,U1:{gain:c},R1:1e8});msg='基准接 REF。第 2 问使用负输入端点，其余使用正输入端点，两次输出相减得到总跨度。';break;
 case 63:set({V2:{value:a,offset:1.6},V3:b,U1:{ga:c,gb:d},R1:1e8});probe=['U1.v.mean','U1.v.pp','U1.v.max'][j]||'U1.v.mean';base=.001;msg='交流偏置和直流源均已带入，复测依题号读取均值、峰峰值或最大值。';break;
 case 64:set({V2:{value:a,freq:b*k},U1:{gain:c},R1:1e8});base=1/(b*k);probe=['U1.v.max','U1.v.mean','U1.v.freq'][j]||'U1.v.max';msg='精密整流器处理正负半周。第三问取复测频率的倒数。';break;
 case 65:type('V2','square',sq(a,k,d));set({V1:c,V3:a-b,V4:a+b,R1:1e8});base=.001;msg='用中心值和 0 V 交替模拟窗内、窗外状态，持续时间按题设占比。';break;
 case 66:set({V2:{value:Math.min(b-c,c-a),offset:c},U1:{low:a,high:b},R1:1e8});msg='V2 是增益 '+d+' 倍后的输入，幅值设在首个削顶点。继续增大，观察哪边先变平。';break;
 case 67:set({V2:d,V3:sq(5,1/(2*c*m),50),U1:{droop:a/b},R1:1e8});base=.25*c*m;probe='U1.v.min';msg='前半窗跟踪，后半窗保持。恒定下垂速率由漏流除以电容得到。复测为最低读数。';break;
 case 68:type('V2','square',sq(a,1/(2*d*m)));set({U1:{tau:b*c*m},R1:1e8});base=d*m/4;probe='U1.v.min';msg='方波先捕获峰值，下降后观察释放。复测为保持区间最低读数。';break;
 case 69:layout([['sine','V1','v 0',-160,0,{value:a,offset:j===0?0:b,freq:k},90],R('R1',c,'v 0',120,0,90)],'V1 R1.i',j===2?'R1.p.mean':'R1.v.rms',.001);msg='第一问去掉偏置，其余保留直流。第三问取电阻平均发热功率。';break;
 case 70:type('V2',j===2?'square':'sine',{value:a,offset:4,freq:b*k,...(j===2?{duty:50}:{})});set({V1:9,U1:{slew:c*M},R1:1e8});base=1/(b*k);msg='使用 4 V 偏置避免负电源轨削顶，幅值和斜率不变。第三问驱动改为方波。';break;
 case 71:layout([V('V1',a,'v 0',-460),R('RS',b,'v in',-220),R('RON',c,'in out',20),R('RL',d,'out 0',280,0,90)],'RON RL',j===1?'RON.v':'RL.i');msg='RON 表示已闭合的模拟开关通道，RS 单独保留。';break;
 case 72:set({U1:{shunt:b*m,gain:c,bias:d},R1:5/a-b*m,R2:1e8});msg='负载按目标主电流反算，IN+ 和 IN− 之间有内置分流电阻。';break;
 case 73:set({U1:{emf:a,rs:b},R1:c});probe=j===0?'R1.i':'R1.v';msg='开路电压与内阻均在 U1 中。串联损耗用电流平方乘内阻。';break;
 case 74:set({V1:a,V2:d,U1:{rs:b},R1:c});probe=j===0?'U1.i':'R1.v';msg='两路均保留。比较汇合点与备用端，查看 U2 电流是否接近零。';break;
 case 75:set({V1:a,V2:{duty:100*d},R1:b,U1:{rs:c*m}});base=.001;probe=j===0?'R1.i.max':'R1.v.mean';msg='用使能方波切换负载，比较导通电流与输出均值。';break;
 case 76:set({V1:c,U1:{limit:a},R1:b});msg='限流区复测负载端电压，用输入减去读数得到开关压差。';break;
 case 77:set({V1:sq(d,a,b*100),U1:{wait:c*m},R1:1e8});base=1/a;msg='关断会清空延时。用双游标比较每次输入、输出高电平时宽。';break;
 case 78:type('U1','dc',2.5);set({V1:a,R1:b*k,R2:c*k});msg='用 2.5 V 理想压降等效处于稳压区的并联基准。U1 电流为上游供电减去负载电流。';break;
 case 79:type('LED1','dc',2*b);set({V1:a,U1:{iset:d*m,drop:c}});msg='采用固定压降等效两只串联 LED。复测看实际电流，LED1 的正端电压为两灯之和。';break;
 case 80:set({V1:a,U1:{ro:b,iq:0},R1:c});msg='反相电荷泵按输出内阻加载，输出端相对地应为负电压。';break;
 case 81:set({V1:a,U1:{set:b,eta:d,maxRatio:3},R1:1000*b/c});probe='V1.i';msg='负载等效为目标电阻。平均模型含输出阻抗，输入电流取幅值。';break;
 case 82:pulseLoad(a,b*m,c*u,d*u);break;
 case 83:set({V2:a+b*c,FG1:{offset:a+b/2,value:b/2,freq:d},R1:1e8});base=1/d;msg='控制高于斜坡时输出为高。读输出均值或用双游标量高电平宽度。';break;
 case 84:set({V1:d,R1:a,U1:{ind:c*m,dcr:b}});base=2*c*m/(a+b);msg='U1 含绕组电阻，R1 为外接电阻。末端读数近似直流稳态。';break;
 case 85:set({V1:a,V3:sq(a,k,100*d),R1:b,U1:{ro:c}});base=.001;channels('R1.i','U1',j===1?'U1.v.min':j===2?'R1.i.mean':'R1.i.max');msg='OE 高时输出拉低，释放后由外部电阻上拉。';break;
 case 86:{
    const f=1e6/((b+c)*2**a);layout([gen('FG1',3.3,f*2**a,100*b/(b+c),100*c/(b+c),'r 0',-260),gen('FG2',3.3,f,100/2**a,0,'s 0',120),R('R1',1e4,'r 0',-60,0,90),R('R2',1e4,'s 0',320,0,90)],'FG1 FG2','FG2.v.freq',.3/f);
    partial('时序等效。FG1 是每路的读取窗口，FG2 是首路被选中的脉冲。不展开全部模拟通道。');break;
 }
 case 87:type('V2','generator',{...sq(5,1e9/a,100*(b*a+d+2)/a),wave:1});type('V3','generator',{...sq(5,1e9/a,100*b),wave:1});base=1.25*a*nf;probe='V3.v.freq';watch=['V2','V3'];
    partial('D 与 LE 周期相同，数据刻意留有保持余量。用游标量到 LE 的下降沿，建立与保持裕量在公式中核对。');break;
 case 88:{
    const f=a*k;set({V3:sq(5,f,100*b)});const out='U'+c;
    pick('R1')[2]='o'+c+' 0';pick('R1')[3]=c*300+60;
    for(let i=2;i<=c;i++)rows.push(['tff','U'+i,'o'+i+' 0 i0 o'+(i===2?'':(i-1))+' v',300*(i-1),0,{}]);
    channels('V3',out,out+'.v.freq',2.5*2**c/(8*f));msg='各级 T 均接高电平，复测末级 Q 的上升沿频率。';break;
 }
 case 89:{
    const total=a+b+c,F=d*k/total;
    type('V2','generator',{...sq(5,F,100*(a+b)/total),wave:1});type('V3','generator',{...sq(5,F,100*b/total),wave:1,delay:100*a/total});
    type('V4','generator',{...sq(5,d*k,40),wave:1,delay:25});base=1/(8*F);probe='U1.v';msg='前四分之一拍后给第一个时钟沿。横向一屏为一轮置位、翻转和保持。';break;
 }
 case 90:set({V2:{freq:a*k},U1:{half:b}});pick('R1')[2]='q 0';pick('R1')[3]=640;rows.push(['divider','U2','q 0 o i1 v',340,0,{half:c}]);
   channels('U1','U2','U1.v.freq',5/(a*k));partial('两级均设置半周期计数。复测第一级频率，默认 40 个输入周期，若末级尚未翻转可放大时基继续观察。');break;
 case 91:{
    const f=1e6/d;
    const group=[V('V1',5,'v 0',-600),gen('FG1',5,f,100*((c-1)*b+b/2)/d,0,'gate 0',-360,100),gen('FG2',5,1e6/b,20,0,'clk 0',-360,-100),['and','U2','trg 0 clk gate v',-100,0,{}],['monostable','U1','o 0 trg 0 v',220,0,{width:a*u}],R('R1',1e7,'o 0',460,0,90)];
    layout(group,'U2 U1','U1.v.mean',Math.min(d,c*b+a)*u/8);
    partial('用与门截取一组连续触发沿。窗口覆盖一组的触发和释放，比较最后一沿到输出回落的时间。跨组重复的平均值按题设公式。');probe='U1.v.max';break;
 }
 case 92:type('V2','generator',{...sq(5,k,(j===0?a:b)/10),wave:1,delay:d/10});set({U1:{delay:c*u},R1:1e8});
   base=.000125;probe=j===0?'U1.v.max':'U1.v.t70';msg='第一问只送短干扰，其余送有效高脉冲。一屏为 1 ms，量输出的两个边沿。';break;
 case 93:if(j===2){branch(a,b*k,.001);probe='R1.i';msg='用 1 mΩ 近似闭合开漏，复测拉低电流。'}else{rc(a,b*k,c*pf);probe='C1.v.t70';msg='释放后的上拉与总线电容，复测从零升至 70% 的时间。'}break;
 case 94:set({U1:{ro:a,swing:b}});probe=j===1?'R1.i.max':'R1.v.max';msg='两端各 120 Ω 等效为 60 Ω。观察 TXD 为低时的差分电平和终端电流。';break;
 case 95:type('FG1','dc',1.2+d/2);type('FG2','dc',1.2-d/2);type('VM1','voltmeter',null);set({R1:a,R2:b,R3:c});probe=j===0?'R3.i':'R3.v';msg='改用两端固定电位。正线读 VM1，负线可用正线减去 R3 两端差分。';break;
 case 96:layout([gen('CLK1',3.3,c,50,0,'c 0',-300),gen('EN1',3.3,c/(a+3),a*100/(a+3),100/(a+3),'e 0',100),R('R1',1e4,'c 0',-100,0,90),R('R2',1e4,'e 0',300,0,90)],'CLK1 EN1','EN1.v.freq',(a+3)/(4*c));partial('时序等效。CLK1 表示线路位时钟，EN1 表示每帧有效载荷的时间窗口，未生成校验位内容。');break;
 case 97:layout([I('I1',a*m,'0 p',-360),R('RA',c,'p h',-120),['rtd','U1','h l',120,0,{temp:b},90],R('RB',c,'l 0',-120,120),['voltmeter','VM1','p 0',380,0,null,90]],'U1 VM1','VM1.v');msg='两根引线分别建模。VM1 量仪器端，U1 量铂电阻本身。';break;
 case 98:set({V1:c,U1:{gf:a,strain:b},VM1:{rin:1e9}});partial('工作台解实际桥差，题设用小信号近似。将电桥读数乘 '+d+' 倍即可估计相对零点的增量。');break;
 case 99:set({U1:{cold:a,hot:a+b,slope:c}});partial('复测热电偶原始电压，乘以 '+d+' 得放大后电压。冷端测量偏差只在参数模型中加入。');break;
 case 100:set({U1:{light:j===1?0:c*u,resp:b,dark:d*nf},R1:a*k});msg='第二问消除光照，其余带入题设功率。比较基线和总读数。';break;
 case 101:set({V1:a*2,U1:{field:j===0?b:j===1?-b:d,sens:c},R1:1e8});msg='各问依次复现正向标定、反向标定和第三次测量。供电按实际零点的两倍设置。';break;
 case 102:{
   const cur=j===2?.02:a*m;layout([I('I1',cur),R('RW',c,'v h',0),R('R1',b,'h o',200,0,90),V('V1',d,'o 0',460)],'R1 I1',j===2?'I1.v':'R1.v');
   if(j===2){rows.push(['voltmeter','VM1','v 0',680,0,null,90]);channels('R1','VM1','VM1.v')}
   msg='定电流、线阻、接收电阻与发送端最低压差串联。第三问取 20 mA，VM1 读全回路电压。';break;
 }
 case 103:set({V1:c,V2:b,RB:a*k,RL:d});probe=j===0?'RB.i':'U1.i';msg='采用复合管近似。分别观察控制端电流和主回路电流，饱和压降取决于工况。';break;
 case 104:set({V1:a,RL:b,U1:{ih:c*m,knee:1,rs:.001}});msg='只观察低压教学波形。门极脉冲撤去后复测主回路电流。';break;
 case 105:set({V1:{freq:a},RL:c,FG1:{freq:a*2,delay:100*b}});base=1/a;partial('仅在虚拟电路中观察门极延时。电源峰值示例为 6 V，题设已给出的独立实测有效值只用于功率计算。');break;
 case 106:set({V1:a,U1:{ohms:b,ke:c,rpm:j===2?0:d}});base=.001;msg='第三问模拟零转速，其他题保持规定转速。速度是外部设定量。';break;
 case 107:type('V1','dc',a);set({R1:b,U1:{vf:c,imin:d*m}});probe='R1.i';msg='工作台输入结有动态电阻。复测比较电流与动作门槛，输出侧只作指示。';break;
 case 108:set({V3:a,V2:sq(b,k,100*d),V1:c,R1:1e8});rows.push(['voltmeter','VM1','s 0',600,0,null,90]);channels('VM1','U1',j===0?'VM1.v.max':j===1?'VM1.v.min':'U1.v.mean',.001);msg='VM1 以 G2 为参考量输入。对比 V2 相对 G1 的波形与隔离后的输出。';break;
 case 109:set({RF:c*.0005,RG:c*.0005,RA:a*m,RB:b*m,EL1:{iset:d}});probe=j===1?'RA.i':'EL1.v';msg='公共段平均分置去程和回程。供电 5 V 减负载电压为整条路径的压降。';break;
 case 110:set({I1:c,RF:.001,RT:Math.max(.001,b*m),RS:a*m});
   if(b<1){type('RT','idealdiode',{rs:b*m});partial('RT 用正向导通电阻 '+b+' mΩ 的理想二极管模型等效额外铜阻。比较内外侧读数。')}
   else msg='比较 VM1 与 VM2 的取样范围，确认是否包含 RT。';break;
 case 111:pulseLoad(a,d*m,c*u,b*u);break;
 case 112:set({V1:sq(3.3,k,100*d),RL:3.3/a-b*m,RG:b*m,V2:c});base=.001;probe=['VM1.v.pp','VM1.v.max','RG.v.mean'][j]||'VM1.v.pp';msg='通过开关负载电阻设置给定脉冲电流。比较 VM1 的远端读数与 RG 上的地差。';break;
 case 113:set({V1:sq(a,1e4,10),TVS1:{vz:b,rz:d},RS:c,RG:e,RL:1e8});base=.0001;probe=['RS.i.max','TVS1.v.min','RL.v.max'][j]||'RL.v.max';msg='TVS1 的端口方向为阳极到阴极，反向钳位时电压为负。比较其幅值与板内残压。';break;
 case 114:type('V1','dc',a);set({CM:b*pf,C1:c*pf,R1:d*k});base=d*(b+c)*nf;msg='从零储能开始，第一格为一个时间常数。首个采样点已经发生少量衰减。';break;
 case 115:set({V1:a,RS:b,RC:c,RX:d});type('VM1','voltmeter',null);type('VM2','voltmeter',null);probe=j===0?'RS.i':'VM2.v';msg='两只高阻表分别在接触电阻两边，VM2 只量样件，VM1 含夹具接触压降。';break;
 case 116:type('V1','dc',c);type('VM1','voltmeter',null);set({R1:a*k,C1:b*nf*(j===2?10:1)});base=a*b*u/8;probe='VM1.v';msg='一整屏固定为正确电容的一个时间常数。第三问用十倍容量，比较右端的读数。';break;
 case 117:set({V1:a,R1:b,RL:c});type('D1','dc',2.5);pick('D1')[2]='h 0';probe=['R1.i','RL.i','D1.p'][j]||'D1.i';msg='用 2.5 V 固定压降模拟处于稳压区的二极管。若支路电流不为正，应重新判断是否稳压。';break;
 case 118:set({BT1:{emf:a,rs:.001},R1:b*k/2,R2:b*k/2,EL1:{iset:c*u},EL2:{iset:0}});type('VM1','voltmeter',null);
   if(j===2){set({R1:b*k/(2*(1-e/1000)),R2:b*k/(2*(1-e/1000)),EL1:{iset:c*u*(1-e/1000)},EL2:{iset:d*e*u}})}
   probe=j===0?'R1.i':'BT1.i';partial('第三问用两段按时长加权的等效电流。其他题仅看休眠，电池输出电流取幅值。');break;
 case 119:set({RS:a,C1:b*u,U1:{th:3.3*c,wait:d*m}});base=(4*a*b*u+d*m)/8;msg='3.3 V 输入。CH1 是受监测电压，CH2 反映确认完成时刻。';break;
 case 120:set({R1:a*k,RT1:{temp:25,r25:b*k},R2:1e4*a/b,R3:1e4,M1:{ohms:c,rpm:0},U2:{rs:d}});
   if(j===2){pick('U2')[2]='o 0 v v';msg='负载验证时强制使能。比较门限相等时的判定与开关导通后的电机电流应分开。'}
   else{channels('RT1','R3','RT1.v');msg='以 25 ℃ 的 R25 复现目标阻值。感温与参考恰好相等，此时不以开关状态判分。'}break;
 default:throw Error('缺少变式电路 '+num);
 }
 const doc=CourseLayout('变式 '+num+' · '+LabConcepts.info(num).focus,rows,Math.min(1,Math.max(1e-10,base)),watch);
 return {exercise:true,doc,probe,watch,subset,info:(subset?'局部等效 · ':'题设联动 · ')+msg};
}
globalThis.LabBridge={rig};
})();
