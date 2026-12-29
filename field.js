/* Low-voltage benches. Wiring, purchase list, theoretical calculation and
   simulation share each fixture. Measurements are never prefilled as real. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,P=LabPath,K=LabKits;
const list=[],docs=new Map();
const V=(x=-420)=>['dc','V1','P 0',x,0,5,90];
const vertical=(type,id,nets,x,y=0,val=null)=>[type,id,nets,x,y,val,90];
const R=(id,nets,value,x=0,y=0,h=false)=>['resistor',id,nets,x,y,value,h?0:90];
const cap=(id,signal,value,x,y=0)=>vertical('capacitor',id,signal+' 0',x,y,value);
const tap=(id,signals,x,val=null)=>vertical('voltmeter',id,signals,x,0,val);
const rail=(id,nets,x,y,c)=>vertical('switch',id,nets,x,y,{closed:c});
const split=(r1,r2,extra=[],x=-420)=>[V(x),R('R1','P A',r1,-180,-100,true),R('R2','A 0',r2,40),...extra];
const stage=(title,rows,readings,steps,setup,notes='')=>({title,rows,readings,steps,setup,notes});
const obs=(label,probe,theory,tol,formula,unit='V',scale=1)=>({label,probe,theory,tol,formula,unit,scale});
const add=(group,name,lessons,goal,advice,layout,refs,tests,opts={})=>{
 const id=list.length+1;
 list.push({id,group,name,lessons:lessons.split(' ').map(Number),goal,advice,layout,refs:refs.split(' ').filter(Boolean),tests,...opts});
};
const aVolt=(v,t,formula)=>obs('A 对 GND','R2.v',v,t,formula);
const base='探头 ×10，通道也设为 ×10。直流耦合，1 V/格、1 ms/格，自动触发。地夹只接 GND，尖端接 A。';
const eq='两只 10 kΩ 等值分压，5 × 10 ÷ (10 + 10)';
add(1,'分压点与负载','1 3 25 52','验证同一处节点电压只有一个，上段压降和节点电压可向相反方向变化。',
 '先核对黑笔所接网络。拆下负载，若仍明显偏低，断电后核对两只分压电阻和接线。',
 '电源、A 点和地分别留测试孔。把 A 点与后级输入放近，避免数字时钟平行经过。','bread dmm',[
 stage('空载',split(10000,10000),[aVolt(2.5,.09,eq),obs('P 减 A','R1.v',2.5,.09,'5 − VA')],
 '只装 R1、R2。黑笔接 GND，红笔测 A。再用万用表红笔接 P、黑笔接 A，比较两次读数。',base),
 stage('接上 10 kΩ',split(10000,10000,[R('R3','A 0',10000,280)]),[aVolt(5/3,.08,'下臂 10 ∥ 10 = 5 kΩ，5 × 5 ÷ 15'),obs('P 减 A','R1.v',10/3,.12,'5 − VA')],
 '断电，把 R3 并在 A 与 GND 之间。先预测，再按相同顺序测量。把两次电压加起来核对供电。',base,'若上段得到约 3.33 V，A 点只剩供电的另一部分。')
]);
add(1,'不用电流档验证分流','2 27 59 109 110 115','用各电阻两端的电压换算电流，检查节点电流是否守恒。',
 'R2、R3 的电压应相同。换算时 V 除以 kΩ 得到 mA，注意别把上段的阻值放在下段。','把分叉点单独标成 A，在电阻焊盘处采样，不把大电流公共回程计入。','dmm',[
 stage('支路相等',split(10000,10000,[R('R3','A 0',10000,280)]),[
 obs('R1 电流','R1.i',1/3,.015,'万用表测 P 减 A，再除以 10 kΩ。理论 5 ÷ 15','mA',1000),
 obs('R2 电流','R2.i',1/6,.009,'测 A 对地后除以 10 kΩ，即总电流的一半','mA',1000),
 obs('R3 电流','R3.i',1/6,.009,'与 R2 同电压、同阻值','mA',1000)],
 '万用表保持直流电压档。依次量三只电阻的压降。用 V ÷ kΩ，把换算出的 mA 填到表里。',base),
 stage('支路不等',split(10000,10000,[R('R3','A 0',22000,280)]),[
 obs('R1 电流','R1.i',5/16.875,.015,'5 ÷ (10 + 6.875)','mA',1000),
 obs('R2 电流','R2.i',5*6.875/16.875/10,.01,'VA ÷ 10','mA',1000),
 obs('R3 电流','R3.i',5*6.875/16.875/22,.005,'VA ÷ 22','mA',1000)],
 '断电后 R3 换成 22 kΩ。分别换算电流，比较总电流与两支路之和。',base)
]);
add(1,'表内阻改变了分压','25 26 30 58','用相同比例、不同阻抗的分压器体会输入阻抗造成的偏差。',
 '核查万用表直流电压档实际输入电阻。若不是 10 MΩ，用自己的值在工作台改表内阻重算。','高阻节点走线短，焊接后保持绝缘表面洁净，考虑电表、探头和后级输入的总负载。','dmm',[
 ...[10000,1000000].map(v=>stage('单臂 '+E.format(v,'Ω'),split(v,v,[vertical('dmm','VM1','A 0',280,0,{rin:1e7})]),
 [obs('万用表读数','VM1.v',5/(2+v/1e7),.07,'表内阻按 10 MΩ 考虑，5 ÷ (2 + 单臂阻值 ÷ 10 MΩ)')],
 '检查表的输入阻抗和所用档位。VM1 代表手上的表，只接这一只电表到 A 与 GND。', '先不要接示波器。后续可单独用 ×10 探头测量，记录探头的实际输入阻抗。','假定完全不接表时，中点都是 2.5 V。'))
]);
add(1,'红色指示灯限流','8 11 79','测量正向压降，通过串联电阻估算发光电流。',
 '灯不亮先断电核对极性和阻值。不同批次 LED 的压降会有差异，以你的器件资料为准。','丝印标清 K 端，限流电阻与灯串联，给两端留测量空间。','dmm',[
 ...[1000,2200].map(v=>stage('串联 '+E.format(v,'Ω'),[V(-240),R('R1','P A',v,0,-100,true),vertical('led','LED1','A 0',220)],
 [obs('LED 正向压降','LED1.v',1.8,.45,'红灯按 1.8 V 作估计，仿真另含斜率电阻'),obs('限流电阻压降','R1.v',3.2,.45,'5 − 1.8')],
 '确认 LED 的 A 为阳极、K 为阴极。必须串入 R1。先量灯的压降，再量 R1 压降。用压降除以实测阻值算灯电流。',base,'更换电阻只在断电并确认无残压后进行。'))
]);
const src=['square','V1','P 0',-260,0,{value:2.5,offset:2.5,freq:50,duty:50},90];
const stepBoard=(rf=10000)=>[src,R('R1','P A',rf,0,-100,true),cap('C1','A',1e-7,260)];
const sweep='CH1 测开关公共端 P，CH2 测 A。两支探头使用 ×10、DC、1 V/格、0.5 ms/格，两地夹都只接 GND。CH1 以 2.5 V 单次触发。';
add(1,'RC 充电与时间常数','4 5 6 30 35 37 38 40 90 116 119','只需切换开关和示波器，观察从低到高的阶跃响应。',
 '确认时间原点是开关边沿。若有抖动，选取一个干净边沿重采。先检查电容单位、探头倍率和源电压。','电阻与电容放近，A 点走线短。把测试地放在电容负端附近。','scope probe',[
 stage('10 kΩ 与 100 nF',stepBoard(),[obs('上升后 1 ms 的 A','C1.v.at1m',5*(1-Math.exp(-1)),.28,'τ = 1 ms，5 × (1 − e⁻¹)'),obs('上升后 3 ms 的 A','C1.v.at3m',5*(1-Math.exp(-3)),.25,'5 × (1 − e⁻³)')],
 '开关先置低，等 0.1 s。准备单次触发，切到高。用游标从 CH1 上升沿量到指定时刻，读取 CH2。',sweep+' 选上升沿。','模拟源每 10 ms 切换，实际只需一次干净的切换。'),
 stage('改为 22 kΩ',stepBoard(22000),[obs('上升后 1 ms 的 A','C1.v.at1m',5*(1-Math.exp(-1/2.2)),.24,'τ = 2.2 ms，5 × (1 − e^(−1/2.2))'),obs('上升后 3 ms 的 A','C1.v.at3m',5*(1-Math.exp(-3/2.2)),.30,'5 × (1 − e^(−3/2.2))')],
 '断电换 R1，放完电再准备单次捕获。比较同一采样时刻的电压差。',sweep+' 选上升沿。')
],{step:true});
add(1,'RC 放电与低通','4 5 35 37 38 91 92 93','从相同的初始电压出发，观察电容的放电曲线。',
 '先确认切换前 A 点确实接近 5 V。若时间偏长，检查 100 nF 是否误装成 1 μF。','放电电流应有明确的回路，不能让放电端悬空。','scope probe',[
 stage('下降沿',stepBoard(),[obs('下降后 1 ms 的 A','C1.v.at11m',5*Math.exp(-1),.25,'5 × e⁻¹'),obs('下降后 3 ms 的 A','C1.v.at13m',5*Math.exp(-3),.12,'5 × e⁻³')],
 '开关先置高，等 0.1 s。准备单次触发，切到低。用 CH1 的下降沿作为零点，测量 CH2。',sweep+' 选下降沿。','仿真的首个下降沿在 10 ms 左右。实测时间相对你的开关边沿。')
],{step:true});
add(1,'按键与默认电平','6 20 22 40 43 55 56 57 58 85 87 88 89 93 96','用常开按键把输入拉低，观察松开后的默认电平和触点抖动。',
 '松开仍为低时，断电查开关是否选了内部常通的一对脚。不要把按键直接跨在电源上。','按键输入留测试点。长线进板后先考虑保护和滤波，再进入数字输入。','dmm scope',[
 ...[false,true].map(on=>stage(on?'按下':'松开',[V(-320),R('R1','P A',10000,-60,-100,true),rail('S1','A 0',240,0,on)],
 [obs('A 对地','S1.v',on?0:5,.16,on?'闭合后 A 近似接地':'释放时由 R1 拉到 P')],
 '断电核实开关端子。通电后在指定状态下读取 A，随后捕捉按下或松开的瞬间。',base+' 改单次触发，2.5 V '+(on?'下降沿。':'上升沿。'),'模型开关不会抖动。实测短时间的多次翻转可记在观察栏。'))
]);
const driveText='把控制开关接在指定两点，先松开，再按下。两次都先测控制节点对地电位，再测输出 O 对地电位。';
const driveScope='CH1 接控制节点，CH2 接 O，均用 ×10、DC、1 V/格、2 ms/格。地夹只接 GND。单次触发观察两条波形的先后。';
add(2,'NPN 低边开关','12 15 39 103 104 107','把基极驱动和集电极压降分开，确认导通时输出被拉低。',
 '测到基极电压上升但集电极没有拉低，断电后核对 C、E 方向，以及 RB 是否错装。','基极电阻靠近管子，基极下拉回到发射极附近。把负载回流与控制输入分开布置。','bjt dmm',[
 ...[false,true].map(on=>stage(on?'给基极电流':'撤去驱动',[
 V(-560),rail('S1','P T',-360,0,on),R('RB','T B',10000,-140,0,true),R('RD','B 0',10000,40,180),['npn','Q1','O 0 B',260,80],R('RC','P O',1000,260,-140)],
 [obs('基极 B 对地','RD.v',on?.7:0,on?.18:.08,on?'正向导通按 0.7 V 估算':'基极经下拉回到地'),
 obs('集电极 O 对地','Q1.v',on?.18:5,on?.20:.2,on?'饱和压降暂估 0.18 V':'RC 将集电极上拉至 5 V')],
 driveText,driveScope+' CH1 接 B，触发电平约 0.35 V。','使用已明确 C、B、E 的 2N3904。三只电阻中 RC 为 1 kΩ，RB 与 RD 均为 10 kΩ。'))
]);
for(const pm of [false,true]){
 const kind=pm?'PMOS':'NMOS',type=pm?'pmos':'nmos',control=pm?'0 T':'P T';
 add(2,kind+(pm?' 高边供电':' 低边驱动'),pm?'13 41 44 74 75 85':'14 15 16 19 41 46 48 75 102 103 105 106',
 pm?'给栅极一个低电平，观察源极在正电源时负的 VGS 如何打开高边开关。':'在小电流纯电阻负载下，验证正的栅源电压与漏极对地电位的变化。',
 'G 变化而 O 不符合预期时，断电核对源漏和 G、S、D 转接标记，再确认栅极偏置电阻。阈值不能单独用来确定导通电阻。',
 'RG 放在栅极旁，默认偏置电阻回到源极。在开关与负载间留电压测试点。',pm?'pmos scope':'nmos scope',[
 ...[false,true].map(on=>stage(on?'按下控制键':'松开控制键',[
 V(-580),rail('S1',control,-380,0,on),R('RG','T G',1000,-140,0,true),R('RP',pm?'P G':'G 0',100000,40,pm?-180:180),
 [type,'M1',pm?'O P G':'O 0 G',260,0,null,pm?180:0],R('RL',pm?'O 0':'P O',500,0)],
 [obs('栅源电压 G 减 S','M1.vgs',on?(pm?-5:5)/1.01:0,.16,on?'栅极支路分压，VGS ≈ '+(pm?'−':'')+'5 × 100 ÷ 101':'偏置使栅极回到源极电位'),
 obs('O 对地',pm?'RL.v':'M1.v',on===pm?5:0,.2,on?'忽略很小的导通压降，O 接近源极电位':'截止后 O 经负载回到另一根电源轨')],
 driveText+' 另用万用表红笔接 G、黑笔接 S 测 VGS。',driveScope+' CH1 接 G，以 2.5 V 触发。'+(pm?'读出栅压后减去实测源极电位，不可把示波器地夹接到 S。':'本图 S 已接地，栅极电压可直接读成 VGS。'),
 '采用 '+(pm?'AO3401A':'AO3400A')+' 且标有 G/S/D 的转接板。仿真用通用开关模型，比较电位与方向，不用来提取真实导通电阻。'))
 ]);
}
add(3,'电桥与差分电压','7 23 28 42 49 61 62 63 64 71 72 94 95 97 98 99 101 112','从两个相对地约 2.5 V 的节点，读出接近零的差分量。',
 '差分量符号相反时对照红黑笔。桥臂误差会在平衡点出现小的残余电压。','两条取样线一起走，远离开关节点。就近连接桥臂底端，避免混入负载回流。','dmm scope',[
 ...[10000,12000].map(r=>stage(r===10000?'等臂平衡':'增大右下臂',[
 V(),R('R1','P A',10000,-180,-100),R('R2','A 0',10000,-180,100),R('R3','P B',10000,60,-100),R('R4','B 0',r,60,100),tap('VM1','B A',320)],
 [obs('A 对地','R2.v',2.5,.09,eq),obs('B 减 A','VM1.v',5*r/(1e4+r)-2.5,.08,'5 × 右下臂 ÷ (10 kΩ + 右下臂) − 2.5')],
 '先测 A 和 B 对地。VM1 用手头的万用表，红笔 B，黑笔 A。测量实际差分电压。','CH1 尖端 B、CH2 尖端 A，两地夹接同一 GND。×10、DC、1 V/格、1 ms/格，数学通道 CH1 − CH2 或手算。'))
]);
const therm=(t)=>10000*Math.exp(3950*(1/(t+273.15)-1/298.15));
const tempCase=t=>{
 const rt=therm(t);return stage(t+' ℃ 模型',[V(),R('R1','P A',10000,-120,-100,true),vertical('ntc','RT1','A 0',180,0,{r25:10000,beta:3950,temp:t})],
 [obs('感温节点 A','RT1.v',5*rt/(1e4+rt),.16,'R = 10 kΩ × exp[3950 × (1/T − 1/298.15)]，T 用 K。再列 5 × R ÷ (10 kΩ + R)')],
 '感温头与周围环境充分平衡。输入温度计读数后再测 A；没有独立温度计就只观察趋势，记录在备注。勿用火源、热风或液体加热。',base,
 '仅对 R25 为 10 kΩ、B 近似 3950 K 的样品使用。自热、空气流动和 B 值误差会改变读数。');
};
add(3,'NTC 与传感器采样','21 24 28 30 60 61 62 67 68 69 73 97 98 99 100 101 116 120','把温度引起的阻值变化变成电压，留意下臂 NTC 变热时的方向。',
 '量错上下臂会使温度趋势反向。先核对 R25 和实际温度，不用电阻档测带电传感器。','感温头远离稳压器和发热电阻。高阻取样线不靠近开关节点，必要时在 ADC 端滤波。','ntc dmm',[tempCase(25),tempCase(35)],{temperature:true});
function alarm(main){
 return [10000,6800].map(v=>{
   const hot=v<8200;
   const rows=[V(-820),cap('C1','P',1e-7,-640),R('R1','P A',10000,-440,-100),R('R2','A 0',v,-440,100),
   R('R3','P B',10000,-240,-100),R('R4','B 0',8200,-240,100),
   ['comparator','U1','EN 0 B A P',0,0,{style:1}],R('RP','P EN',10000,220,-100)];
   if(main)rows.push(R('RG','EN G',1000,420,0,true),['nmos','M1','O 0 G',660,60],R('RL','P O',1000,660,-160));
   const readings=[obs('传感器替代点 A','R2.v',5*v/(10000+v),.10,'5 × R2 ÷ (10 kΩ + R2)'),
   obs('参考点 B','R4.v',5*8.2/18.2,.1,'5 × 8.2 ÷ (10 + 8.2)'),
   obs('开集电极输出 EN','U1.v',hot?5:0,.28,hot?'B 高于 A，输出释放，RP 把 EN 拉到 P':'A 高于 B，输出下拉到近地')];
   if(main)readings.push(obs('负载开关 O','M1.v',hot?0:5,.22,hot?'EN 为高，低边管导通，负载得到供电':'EN 为低，开关截止，RL 把 O 拉到 P'));
   return stage(hot?'模拟热态':'模拟常温',rows,readings,
   '用 '+E.format(v,'Ω')+' 的 R2 模拟感温电阻。断电核对 LM393P 顶视图，C1 紧靠 8、4 脚。先测 A、B，再看 EN。'+(main?'最后检查 O 的电平，计算负载电流 (5 − O) ÷ 1 kΩ。':'不要省略 RP。'),
   'CH1 测 A，CH2 测 EN。×10、DC、1 V/格、1 ms/格。保持同一地夹位置，单次只观察一组。换阻值先断电。',
   '双比较器用同一对分压输入，第二路输出脚 7 悬空。仿真只计算第一路，忽略另一路输入偏置。这是两种固定工况的验证，实际慢变温控还需考虑滞回。');
 });
}
add(3,'比较器与开集电极','7 10 20 24 35 37 55 60 65 66 70 77 83 87 93 119','先用固定电阻模拟两种温度，准确判断比较器何时把输出拉低。',
 'EN 始终低时，检查 RP 是否漏装、芯片方向、A 和 B 是否接反。限用表中两组阻值，避免超出输入共模范围。',
 '100 nF 紧贴电源脚，分压输入和输出避免长距离并行，参考端单独引回安静地。','comp dmm',alarm(false),{dual:true});
for(const sw of [false,true]){
 const title=sw?'DC-DC 降压模块':'LDO 线性稳压';
 const levels=[330,150].map(load=>{
   const rows=[V(-440)];
   if(!sw)rows.push(cap('C1','P',2.2e-6,-240),cap('C2','O',2.2e-6,240));
   rows.push([sw?'buck':'ldo','U1','O 0 P',0,0,sw?{set:3.3,dmax:90,eta:80}:{set:3.3,drop:.3,iq:2e-6}],R('RL','O 0',load,440));
   return stage(load===330?'约 10 mA 负载':'约 22 mA 负载',rows,[
     obs('输出 O 对地','RL.v',3.3,.17,'稳压正常且输入有余量时，目标为 3.3 V'),
     obs('负载电流','RL.i',3300/load,2,'测得的 O 电压 × 1000 ÷ RL 阻值（Ω）','mA',1000)],
     (sw?'用原厂 Pololu D24V5F3 固定 3.3 V 成品板，SHDN 保持未连接。核对 VIN、GND、VOUT 丝印。':'用 MCP1700-3302E/TO，按原厂 TO-92 引脚号接。输入、输出各有一只近端陶瓷电容，工作电压下实际容量均至少 1 μF。')+'先断开 RL，确认输出约 3.3 V 后断电，接上 '+load+' Ω 负载再测。由电压与阻值推算电流。',
     '先用 ×10、DC、1 V/格看 O，再按仪器带宽和底噪选 AC 耦合。可从 20 mV/格、10 μs/格、20 MHz 带宽限制起步，短地弹簧接输出端地。把纹波峰峰值和设置一起记下。',
     sw?'DC-DC 用平均值模型，80% 是输入电流估算假设。它没有模拟真实模块的开关尖峰、轻载跳脉冲或纹波。':'忽略静态电流时，本档芯片耗散约 '+(1.7*3300/load).toFixed(1)+' mW。宏模型没有复现特定芯片的稳定性、上电浪涌和保护。');
 });
 add(4,title,sw?'16 18 19 31 32 34 47 48 53 75 80 81 82 83 84 91 94 109 111 117 118':'9 17 31 32 33 34 51 53 73 74 76 77 78 79 82 109 111 117 118',
 '在相同的 5 V 输入和两档阻性负载下验证稳压，比较供电方式。先做直流检查，再决定是否观察纹波。',
 '若电源持续限流、输出反常或器件发热，立即断电。先核对引脚、输入方向和负载，不能通过上调限流来排除故障。',
 sw?'从完整模块开始，输入回路与输出回路都要短。自行设计降压板时按芯片手册审查开关热回路和反馈取样。':'输入、输出电容分别紧靠相关管脚和返回地，短线连接并检查有效容量与稳定性要求。',
 sw?'buck ripple probe':'ldo ripple probe',levels,{limit:sw?70:40});
}
add(5,'温控输出整板联调','10 12 14 21 24 41 60 65 75 77 93 103 106 107 108 119 120',
 '分压检测、门限判断、NMOS 和负载串起来验收。先用电阻代替传感器和电机，分段确认后才看整机。',
 '先拆下 RG 右侧驱动级并保持电源关闭，按比较器实验单独核对前级。重新接线前断电，核实 EN、G、O 的先后关系。只用电阻负载。',
 '传感分压靠近比较器。功率开关与负载形成短回路，传感参考地不串在负载回流路径上。','comp nmos scope',alarm(true),{dual:true});
add(2,'二极管方向与压降','8 11 16 39 44 45 64 74 78 104 113 117','对比串联二极管正向导通和反向截止时的电阻压降。',
 '核对色环标记和 A、K。若两次读数相同，确认换向位置以及面包板连通关系。','在阴极一端做清晰的丝印标记，给正反向测试保留两端焊盘。','diode dmm',[
 ...[true,false].map(on=>stage(on?'正接':'反接',[V(-260),['diode','D1',on?'P A':'A P',0,-100,null,on?0:180],R('R1','A 0',1000,240)],
 [obs('A 对地','R1.v',on?4.3:0,on?.27:.05,on?'硅二极管按 0.7 V 压降，5 − 0.7':'截止时电阻电流近零')],
 '采用 1N4148。'+(on?'阳极接 P，色环端 K 接 A。':'先断电调换方向，色环端 K 接 P，阳极接 A。')+'R1 保持串联。',base))
]);
add(4,'供电线损与负载','9 17 23 27 31 32 33 34 51 54 73 76 82 109 110 111 112 114 115 118','用一只已知电阻模拟接线电阻，区分电源端电压与负载端电压。',
 '若负载电压跌得更多，检查接触、限流状态和电阻读数。实际铜箔阻值比本实验的模拟值小得多。','留出供电端与受电端两对测点，核对去程和回程全路径。','dmm',[
 ...[1000,330].map(load=>stage('负载 '+load+' Ω',[V(-260),R('RS','P O',100,0,-100,true),R('RL','O 0',load,240)],
 [obs('供电线损 P 减 O','RS.v',5*100/(load+100),.08,'5 × 100 ÷ (100 + RL)'),obs('受电端 O 对地','RL.v',5*load/(100+load),.16,'5 − 供电线损')],
 '接好 100 Ω 与负载。先测供电端，再测 O，最后用万用表直接跨 RS 测两端压降。','两通道均对 GND。CH1 测 P，CH2 测 O，×10、DC、1 V/格、1 ms/格。数学通道设 CH1 − CH2。'))
]);
const refs={
 bread:['面包板孔组 · SparkFun','https://learn.sparkfun.com/tutorials/how-to-use-a-breadboard/all'],
 dmm:['电压档与断电检查 · Fluke','https://assets.fluke.com/manuals/15b17b__umeng0300.pdf'],
 scope:['示波器接地与探头 · Tektronix','https://www.tek.com/en/documents/whitepaper/abcs-of-probes-primer'],
 probe:['无源探头补偿 · Tektronix','https://download.tek.com/manual/TBS1000-Oscilloscope-Installation-and-Safety-Manual-01_071309901.pdf'],
 bjt:['2N3904 · onsemi','https://www.onsemi.com/download/data-sheet/pdf/2n3904-d.pdf'],
 pmos:['AO3401A · AOS','https://www.aosmd.com/sites/default/files/res/datasheets/AO3401A.pdf'],
 nmos:['AO3400A · AOS','https://www.aosmd.com/res/datasheets/AO3400A.pdf'],
 ntc:['温阻特性 · Murata','https://www.murata.com/en-us/products/thermistor/ntc/overview/basic/characteristic'],
 comp:['LM393P · TI','https://www.ti.com/lit/ds/symlink/lm393.pdf'],
 ldo:['MCP1700 · Microchip','https://www.microchip.com/content/dam/mchp/documents/APID/ProductDocuments/DataSheets/MCP1700-Data-Sheet-20001826F.pdf'],
 buck:['D24V5F3 模块 · Pololu','https://www.pololu.com/product/2842'],
 ripple:['输出纹波测量 · ADI','https://www.analog.com/en/resources/analog-dialogue/articles/lab-skills-for-switch-mode-power-supply-eval-part-1.html'],
 diode:['1N4148 · Vishay','https://www.vishay.com/docs/81857/1n4148.pdf'],
 power:['台式电源与限流 · Keysight','https://www.keysight.com/content/dam/keysight/en/doc/gate/white-papers/How-to-Choose-a-Benchtop-Power-Supply.pdf']
};
const groups=['','分压与测量','开关与保护','传感器采集','低压电源','综合控制'];
const get=id=>list[id-1];
const test=(id,j,temp)=>get(id).temperature&&Number.isFinite(temp)&&temp>=10&&temp<=45?tempCase(temp):get(id).tests[j];
function build(id,j,temp){
 const item=get(id),t=test(id,j,temp),key=id+'/'+j+'/'+(item.temperature?t.title:'');
 if(docs.has(key))return docs.get(key);
 const channels=t.readings.map(x=>x.probe.split('.')[0]+(x.probe.includes('.i')?'.i':x.probe.includes('.vgs')?'.vgs':''));
 const watch=[...new Set(channels.concat(['V1','V1.i']))].slice(0,2);
 const d=CourseLayout('实物 #'+id+' '+item.name,t.rows,item.step?.0025:.001,watch);
 const readings=t.readings.map(v=>{
    const r=LabMeter.read(d,v.probe);
    return {...v,sim:r.value*v.scale};
 });
 const out={item,t,d,readings,watch};
 if(docs.size>60)docs.clear();docs.set(key,out);return out;
}
const actualTypes={
 dc:['可限流的 5 V 稳压实验电源',['+','−']],
 dmm:['万用表直流电压档',['红','黑']],
 voltmeter:['万用表直流电压档',['红','黑']],
 led:['普通红色 LED，约 2～4 mA 使用',['A','K']],
 diode:['1N4148，色环在 K 端',['A','K']],
 npn:['2N3904，核对厂商 C/B/E 图',['C','E','B']],
 switch:['常开按键或两脚开关',['1','2']],
 nmos:['AO3400A，带标记转接板',['D','S','G']],
 pmos:['AO3401A，带标记转接板',['D','S','G']],
 ntc:['NTC 10 kΩ，B = 3950 K',['1','2']],
 ldo:['MCP1700-3302E/TO，TO-92',['3','1','2']],
 buck:['Pololu D24V5F3 固定 3.3 V 模块',['OUT','GND','IN']],
 comparator:['LM393P，PDIP-8，编号转接座',['1','4','3','2','8']]
};
function pinPlan(id,j,temp){
 const {t,d,item}=build(id,j,temp);
 const parts=[],links=[];
 const add=(tag,info,pins,nets,extra='')=>{
    parts.push({tag,info,extra,pins:pins.map((pin,i)=>({pin,net:nets[i],key:tag+'.'+pin}))});
 };
 for(const [type,tag,signals] of t.rows){
   const p=E.at(d,tag),nets=signals.split(' ');
   if(type==='square'){
     add('PS','可限流的 5 V 稳压实验电源',['+','−'],['V5','0']);
     add('S1','先断后通型单刀双掷开关',['COM','H','L'],['P','V5','0'],'高低触点不可同时闭合，COM 接 P。');
   }else if(type==='resistor')add(tag,E.format(p.value,'Ω')+'，1%，1/4 W',['1','2'],nets);
   else if(type==='capacitor')add(tag,E.format(p.value,'F')+'，≥ 16 V，非极性陶瓷或薄膜',['1','2'],nets,
     type==='capacitor'&&id===14?'考虑直流偏压后需满足有效容量要求。':'');
   else{
     const [info,pins]=actualTypes[type];
     const notes={ldo:'1 接地，2 输入，3 输出。按该型号 TO-92 引脚编号，先查封装视图。',buck:'IN、OUT 对应 VIN、VOUT。SHDN 在本实验不接。',comparator:'1 输出，2/6 反相，3/5 同相，4 接地，8 供电。7 不接。',npn:'按实物型号辨认端子，不能根据图上左右次序接线。'};
     if(type==='comparator')add(tag,info,[...pins,'5','6'],[...nets,nets[2],nets[3]],notes[type]);
     else add(tag,info,pins,nets,notes[type]);
   }
 }
 const signals=Array.from(new Set(parts.flatMap(p=>p.pins.map(x=>x.net))));
 signals.sort((a,b)=>{
   const pos=k=>k===(item.step?'V5':'P')?-1:k==='0'?99:0;return pos(a)-pos(b);
 });
 const rows=[],order='ABCDE';
 for(const net of signals){
    const remaining=parts.flatMap(p=>p.pins).filter(t=>t.net===net);
    let prev='';
    while(remaining.length){
      const no=rows.length*3+1,holes=[];
      const place=entry=>{entry.hole=order[holes.length]+no;holes.push(entry);return entry.hole};
      if(prev){
        const lead='J'+(links.length+1),to=place({key:lead+'.2',net});
        links.push({tag:lead,a:prev,b:to,net});
      }
      const more=remaining.length+holes.length>5;
      while(remaining.length&&holes.length<(more?4:5))place(remaining.shift());
      prev=more?place({key:'J'+(links.length+1)+'.1',net}):'';
      rows.push({net,no,holes});
    }
 }
 return {rows,parts,links};
}
function inventory(items){
 const max=new Map();
 for(const id of items)for(const [j,t] of get(id).tests.entries()){
    const {parts,links}=pinPlan(id,j);
    const qty=new Map();
    for(const p of parts)qty.set(p.info,1+(qty.get(p.info)||0));
    qty.set('面包板与合适的连接线',1);
    if(get(id).temperature)qty.set('独立温度计（做温度对照时）',1);
    for(const [k,v] of qty)max.set(k,Math.max(v,max.get(k)||0));
 }
 return [...max];
}
const map='1 2 1 5 5 7 11 4 18 13 17 8 10 9 9 9 14 15 15 7 12 7 18 12 3 3 2 11 5 5 15 14 14 15 5 5 5 5 8 7 10 11 7 10 17 9 5 9 18 5 18 1 15 18 7 7 7 3 2 13 11 11 11 17 13 13 5 6 5 5 9 2 18 10 9 18 13 14 4 15 15 15 13 18 7 7 7 7 7 5 6 6 7 11 11 7 11 11 11 12 11 2 8 8 8 9 8 11 18 2 15 18 17 6 2 5 14 18 5 16'.split(' ').map(Number);
function clean(raw){
 const out={};
 for(const a of list){
   const b=raw?.[a.id];if(!b||typeof b!=='object')continue;
   out[a.id]=a.tests.map((t,j)=>{
      const state=b[j]||{};
      const parts=globalThis.LabBenchFit?.values(a.id,j,state.parts)||{};
     return {...(Object.keys(parts).length?{parts}:{}),log:P.str(state.log,1000),data:t.readings.map((_,i)=>P.str(state.data?.[i],34)),
       temp:P.str(state.temp,12),run:!!state.run,day:P.date(state.day),supply:P.str(state.supply,16),done:!!state.done};
   });
 }
 return out;
}
function shelf(g){return (g.path??=P.empty()).benches??={}}
function state(g,id,j){
 const a=shelf(g);if(!a[id])a[id]=clean({[id]:[]})[id];return a[id][j];
}
function reading(item,raw){
 const v=LabDrills.number(raw);if(!Number.isFinite(v))return null;
 const d=v-item.theory,pc=item.theory===0?null:100*d/Math.abs(item.theory);
 return {v,d,pc,ds:v-item.sim,good:Math.abs(d)<=item.tol+1e-9};
}
P.register('benches',clean);
globalThis.LabField={list,groups,map,refs,inventory,get,test,build,pinPlan,therm,state,shelf,clean,reading};
})();
