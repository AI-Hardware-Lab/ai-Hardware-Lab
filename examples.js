/* 自由搭建区的独立示例。所有示例均可继续修改并导出 PulseLab 工程。 */
(()=>{
'use strict';
const items=[],add=(group,name,about,make)=>items.push({group,name,about,make});
const board=(tag,title,about,rows,watch,base=.001)=>add(tag,title,about,()=>CourseLayout(title,rows,base,watch.split(' ')));
const volts=(v,x=-300,y=0,net='v 0')=>['dc','V1',net,x,y,v,90];
const load=amp=>['eload','EL1','o 0',280,0,{iset:amp},90];
const R=(id,value,net,x,y,rot=0)=>['resistor',id,net,x,y,value,rot];
for(const [t,title,from,to,tip] of [
 ['buck','Buck · 恒流负载',12,5,'改变电流看输入功率，再减小最大占空比。'],
 ['boost','Boost · 效率与输入电流',5,12,'调整效率，对照输入电流与输出电流。'],
 ['ldo','LDO · 压差与发热',5,3.3,'保持 200 mA，逐步降低输入电源。']
]){
 board('稳压与反馈',title,tip,[volts(from),[t,'U1','o 0 v',0,0,{set:to}],load(.2)],'V1.i EL1');
}
board('稳压与反馈','可调稳压 · FB 分压','1.25 V 基准。改变上臂 R1，看负反馈如何调节输出。',
 [volts(9,-380),['fbreg','U1','o 0 v f',-120,-40],R('R1',3000,'o f',180,-80,90),R('R2',1000,'f 0',180,120,90),['eload','EL1','o 0',420,0,{iset:.1},90]],'R2 EL1');
board('稳压与反馈','稳压管 · 分流稳压','串联电阻与稳压管如何共同承担负载变化。',
 [volts(12),R('R1',330,'v o',-100,-120),['zener','ZD1','0 o',100,0,{vz:5.1},270],load(.005)],'ZD1.i EL1');
board('传感与模拟','电位器 · 滑臂带载','移动滑臂，对比空载与有限表内阻下的输出。',
 [volts(5),['pot','RP1','v 0 w',-40,-100,{ohms:10000,tap:50}],['dmm','VM1','w 0',240,60,{rin:10000},90]],'RP1 VM1');
board('传感与模拟','光控开关 · 光敏电阻','把照度从 1 lx 改到 100 lx，看比较器翻转。',
 [volts(5,-420),['ldr','RL1','v a',-220,-100,{lux:4},90],R('R1',10000,'a 0',-220,100,90),['dc','V2','ref 0',-40,160,2.5,90],['comparator','U1','o 0 a ref v',140,-20],R('R2',10000,'o 0',420,0,90)],'R1 U1');
board('传感与模拟','PNP · 高边开关','打开 S1，观察基极上拉和负集电极电流。',
 [volts(5,-360),['switch','S1','x 0',-160,160,{closed:true},90],R('RB',10000,'b x',20,80,180),R('RP',100000,'v b',-60,-100,90),['pnp','Q1','o v b',240,0,{},180],R('RL',1000,'o 0',240,200,90)],'Q1.i RL');
board('传感与模拟','运放 · 电压跟随器','用电压跟随器隔开高阻分压器和低阻负载。',
 [volts(5,-400),R('R1',100000,'v a',-200,-120,90),R('R2',100000,'a 0',-200,100,90),['opamp','U1','o 0 a o v',60,-20],R('RL',1000,'o 0',360,0,90)],'R2 RL');
board('传感与模拟','三角波 · 比较器 PWM','调节 V2，观察触发阈值如何改变输出占空比。',
 [volts(5,-400,-160),['generator','FG1','a 0',-360,40,{wave:2,value:2.5,offset:2.5},90],['dc','V2','ref 0',-160,180,1.25,90],['comparator','U1','o 0 a ref v',120,0],R('RL',1e4,'o 0',400,0,90)],'FG1 U1',.0005);
const gates=[['and','与门'],['or','或门'],['not','非门'],['nand','与非门'],['nor','或非门'],['xor','异或门'],['xnor','同或门'],['buf','缓冲器']];
for(const [t,name] of gates){
 const dual=!['not','buf'].includes(t);
 const rows=[volts(3.3,-360,-180),['square','V2','a 0',-360,40,{value:1.65,offset:1.65,freq:500},90],
 [t,'U1',dual?'y 0 a b v':'y 0 a v',80,0],R('RL',1e4,'y 0',340,0,90)];
 if(dual)rows.push(['square','V3','b 0',-160,180,{value:1.65,offset:1.65,freq:1000},90]);
 board('逻辑门真值表',name+' · '+t.toUpperCase(),dual?'500 Hz 和 1 kHz 两路输入覆盖四种组合。':'对照输入与输出的逻辑状态。',rows,'V2 U1',.0005);
}
for(const [i,name,h] of [[1,'带载分压','并联负载改变上下两段压降。'],[12,'NPN 低边驱动','调基极电阻比较放大与饱和。'],[15,'IGBT 充放电','查看栅极电流和负载联动。'],[19,'分立 Boost','观察开关节点和整流后的输出。'],[21,'ADC 采样','调整时钟和量化位数。'],[24,'NTC 测温','改变温度，看比较器翻转。'],[39,'光耦输出','更换上拉，比较 CTR 余量。'],[45,'TVS 钳位','测量瞬态峰值。'],[55,'555 振荡器','同时观察定时电容和输出。'],[57,'D 触发器','切换触发边沿。']]){
 add('常用器件实验',name,h,()=>({...structuredClone(LabKits.get(i).doc),name}));
}
CircuitDoc.examples.forEach(([name,help],i)=>add('PulseLab 原有电路',name,help,()=>CircuitDoc.example(i)));
board('开关与保护','继电器 · 常开与常闭','点击 S1 断开线圈。比较线圈电流、两个触点的输出和续流路径。',
 [volts(5,-420),['switch','S1','v a',-200,-160,{closed:true}],['schottky','D1','0 a',-160,60,undefined,270],
 ['relay','K1','no 0 a 0 nc',80,0],R('R1',1000,'v no',300,-80,90),R('R2',1000,'v nc',500,-80,90)],'R1 R2',.0005);
for(const [t,desc] of [['fuse','熔断后断开 S1，观察输出能否恢复。'],['pptc','断开 S1 等待冷却。观察保护器件恢复低阻的过程。']]){
 board('开关与保护',t==='fuse'?'保险丝 · 过载熔断':'PTC · 过载与恢复','闭合 S1 使 5 Ω 支路接入。'+desc,
   [volts(5,-340),[t,'F1','v o',-120,-160],R('RL',1000,'o 0',80,0,90),
    R('RF',5,'o b',300,-80,90),['switch','S1','b 0',300,120,{closed:false},90]],'F1.i RL',.005);
}
board('信号与接口','8 位 DAC · 数字码与输出','基准 3.3 V，先填 128，再试 255，比较输出与基准的差值。',
 [volts(3.3),['dac','U1','o 0 v',0,0],R('RL',10000,'o 0',280,0,90)],'V1 U1');
board('信号与接口','施密特 · 上下翻转门限','比较三角波上升和下降时的两个翻转点。调节门限后再看。',
 [volts(3.3,-320,-160),['generator','FG1','a 0',-300,60,{wave:2,value:1.65,offset:1.65,freq:1000},90],
 ['schmitt','U1','y 0 a v',0,0],R('RL',1e4,'y 0',260,0,90)],'FG1 U1',.00025);
for(const [wave,title,hint] of [[5,'UART · 8N1 帧','低位先发。CH2 是位中心采样参考线，并非 UART 时钟引脚。'],[6,'I²C · 8 位与 ACK','高位先发，第九位固定拉低。仅演示字节时序，省略起停与总线仲裁。'],[7,'SPI · 上升沿采样','高位先发，CH2 上升沿读数据。只演示单向传输，未接片选。']]){
 board('信号与接口',title,'重复发送十进制 165。'+hint,
  [['generator','FG1','a 0',-320,0,{wave,byte:165,value:1.65,offset:1.65,freq:1e5},90],R('R1',1e4,'a 0',-120,0,90),
   ['generator','FG2','b 0',120,0,{wave:1,value:1.65,offset:1.65,freq:1e5,delay:50},90],R('R2',1e4,'b 0',320,0,90)],'FG1 FG2',.00002);
}
// Importable signal labs. Sources have individual controls and a common return.
const pulse=(freq,duty=50,amp=5)=>({type:'square',value:amp/2,offset:amp/2,freq,duty});
const wave=(value,offset=0,freq=1000)=>({type:'sine',value,offset,freq});
function signalRows(type,inputs,params={},pull=0,ohms=1e4,supply=5){
 const names=inputs.map((_,i)=>'i'+i);
 if(Devices.get(type).ports.length!==inputs.length+3)throw Error('输入端数不符 '+type);
 const sources=inputs.map((v,i)=>{
   const {type:kind,...opt}=typeof v==='number'?{type:'dc'}:v;
   return [kind,'V'+(i+2),names[i]+' 0',-200-180*(inputs.length-i-1),0,kind==='dc'?v:opt,90];
 });
 return [
   ['dc','V1','v 0',380,0,supply,90],...sources,
   [type,'U1','o 0 '+names.join(' ')+' v',0,0,params],
   R('R1',ohms,pull?'v o':'o 0',200,pull?-20:20,90)
 ];
}
const blockExamples=[
 ['diffamp',[wave(.4,1.5),1],'相同干扰能抵消吗','给两个输入同时提高 0.3 V，比较输出是否改变。'],
 ['instramp',[1.02,1,1.65],'微弱电桥读数','改变 REF 和差模增益，先观察中点，再看放大后的差值。'],
 ['adder',[wave(.7,1.5),wave(.55,1.5,3000)],'双音混合','分别调整两路权重，比较相加与相减的波形。'],
 ['precisionrect',[wave(1.5),0],'负半周翻到上方','改参考点，让整流拐点离开 0 V。'],
 ['windowcmp',[wave(2,2.5),1.6,3.4],'合格区间检测','改变上下限，测每周期出现几段高电平。'],
 ['limiter',[wave(2,2)],'削顶与限幅','把输入摆幅减小一半，再量输出的两个平台。'],
 ['multiply',[wave(.9,1,500),wave(1.5,2.5,4000)],'载波包络','改变慢信号的偏置，观察高频载波包络。'],
 ['isobuffer',[wave(1.2)],'交流抬到 ADC 中点','给零均值的波形加直流偏置，试着避免触底。'],
 ['trackhold',[wave(1,2,500),pulse(3000,20)],'跟踪与保持','把 TRK 高电平缩短，观察斜坡变成台阶。',{droop:100}],
 ['peakdet',[wave(2),pulse(250,10)],'峰值和放电','调短释放时间，比较相邻正峰间的下垂。',{tau:.002}],
 ['rmsdc',[wave(2,0,2000)],'正弦的有效值','稳态时将输出与峰值除以根号二比较。',{tau:.0006}],
 ['slewamp',[pulse(1000)],'方波变斜坡','逐步提高变化率，直到一个半周内能到达目标。'],
 ['odbuf',[pulse(1000)],'谁建立了高电平','删除上拉电阻再看输出释放期间的电位。',{},1],
 ['tristate',[pulse(2000),pulse(500)],'总线让出控制权','禁用时观察下拉负载，再将负载移到电源端。'],
 ['mux2',[pulse(2000),pulse(1000),pulse(250)],'切换两路时钟','让 SEL 恒高，再换成恒低，判断频率来自哪一路。'],
 ['majority',[pulse(500),pulse(1000),5],'投票冗余','把 C 从 5 V 改到 0 V，观察另外两路从或逻辑变为与逻辑。'],
 ['parity',[pulse(2000),pulse(1000),pulse(500)],'奇数个高电平','观察 001、011 和 111 三个状态的 Y。'],
 ['srlatch',[pulse(1000,10),pulse(500,15)],'置位与复位','同时为高时优先复位，试着改变复位脉宽。'],
 ['dlatch',[pulse(2000),pulse(500,30)],'透明窗口','锁存使能变低后，改变输入是否还会影响输出？'],
 ['tff',[5,pulse(1000)],'每个边沿翻转','比较 CLK 和输出周期，再把 T 拉到地。'],
 ['jkff',[pulse(500),5,pulse(2000)],'在翻转和复位间切换','K 固定高，J 控制翻转或复位，比较相邻时钟上升沿。'],
 ['divider',[pulse(4000),0],'时钟链分频','半周计数从 2 改为 4，记录两次输出频率。'],
 ['monostable',[pulse(1000,10),0],'窄脉冲展宽','把定时改到大于触发周期，观察连续重触发。'],
 ['delaybuf',[pulse(1000,30)],'丢弃短毛刺','把确认时间从 200 µs 增到 400 µs，比较窄脉冲能否通过。']
];
for(const [type,inputs,title,hint,params,pull] of blockExamples){
 const d=Devices.get(type);
 board(d.group,d.glyph+' · '+title,hint,signalRows(type,inputs,params,pull),'V2 U1',.0005);
}
// Component reference circuits. Each row can be copied into a new editable board.
const linked=[61,62,63,64,65,66,68,63,67,68,69,70,85,85,86,86,96,87,87,88,89,90,91,92];
linked.forEach((n,i)=>{items[i+50].lesson=n;items[i+50].device=blockExamples[i][0];items[i+50].keywords=Devices.get(blockExamples[i][0]).name+' '+blockExamples[i][0]});
const extra={};
function demo(type,lesson,title,tip,rows,watch,base=.0005){
 const ref=Devices.get(type);
 board(ref.group,ref.glyph+' · '+title,tip,rows,watch,base);
 Object.assign(items.at(-1),{lesson,device:type,keywords:ref.name+' '+type});
 extra[type]={rows,watch,base};
}
const vert=(t,id,nets,x,val={},y=0)=>[t,id,nets,x,y,val,90];
const part=(t,nets,opt={},x=0,y=0)=>[t,'U1',nets,x,y,opt];
const high=(r,n='o 0',x=240)=>R('R1',r,n,x,0,90);
const input=(amount,x=-280)=>volts(amount,x);
const sqr=(id,nets,x,f=1000,duty=50,am=5)=>vert('square',id,nets,x,{value:am/2,offset:am/2,freq:f,duty});
const regRows=(type,vin,load,opts={})=>[input(vin),part(type,'o 0 v',opts),high(load)];
demo('battery',73,'内阻与电压跌落','逐步减小负载电阻，看端电压与损耗。',[vert('battery','U1','o 0',-140),high(3.7,'o 0',140)],'U1 R1.i');
demo('idealdiode',74,'两路电源择高','两条支路分别限向，降低 V1 到 4.5 V 后观察供电者交替。',
 [input(5,-400),vert('dc','V2','b 0',-200,4.8),part('idealdiode','v o',{rs:.08},0,-120),['idealdiode','U2','b o',0,60,{rs:.1}],high(10)],'U1.i U2.i');
demo('loadsw',75,'上电和断电控制','改变 EN 占空比，再把幅度调到门限以下。',
 [input(5,-440),sqr('V2','en 0',-220),part('loadsw','o 0 v en'),high(25)],'V2 U1');
demo('efuse',76,'从限压到限流','负载从 22 Ω 降至 5 Ω，记录电流平台及压降。',regRows('efuse',5,5),'R1 U1.i');
demo('supervisor',77,'电源合格延时','试把启动延时设成半周期以上，检查 OK 是否仍能建立。',
 [sqr('V1','v 0',-280,250,75,3.3),part('supervisor','o 0 v'),high(10000)],'V1 U1',.001);
demo('shuntref',78,'基准源工作电流','减小 R2，观察基准支路电流何时耗尽。',[input(5,-320),R('R1',1000,'v o',-100,-120),vert('shuntref','U1','o 0',100),R('R2',1e4,'o 0',300,0,90)],'U1 U1.i');
demo('leddriver',79,'恒流驱动的压差','调低 V1，找出 LED 电流开始明显下降的位置。',[input(5),part('leddriver','o 0 v'),vert('led','LED1','o 0',260)],'LED1 U1.i');
demo('chargepump',80,'从正电压得到负压','观察 R1 两端的负号，解释电阻消耗功率为什么仍为正。',regRows('chargepump',3.3,330),'V1 U1');
demo('buckboost',81,'跨过输入输出相等点','从 4.2 V 向下调至 1.4 V，判断什么条件下无法继续稳压。',regRows('buckboost',3.7,33),'V1 U1');
demo('pwmcmp',83,'控制量与锯齿波','调节 V2 直流电压，找脉宽随之增大的原因。',
 [input(5,-520),vert('dc','V2','d 0',-340,1.6),vert('generator','FG1','r 0',-160,{value:2,offset:2,freq:1000,wave:3}),part('pwmcmp','o 0 d r v'),high(1e4)],'FG1 U1');
demo('vcsink',102,'把电压变为电流','改变 CTL，看取样电阻压降。再增大电阻找出顺从电压限制。',
 [input(5,-400),vert('dc','V2','c 0',-220,1.2),part('vcsink','o 0 c'),high(150,'v o')],'R1 U1.i');
demo('rtd',97,'恒流激励的铂电阻','从 0 ℃ 扫到 100 ℃，记录电压灵敏度。',[vert('current','I1','0 o',-140,.001),vert('rtd','U1','o 0',140)],'U1 U1.i');
demo('strain',98,'四分之一桥','给应变片输入拉伸和压缩两种状态，比较差分输出符号。',
 [input(3.3,-480),R('R1',350,'v a',-240,-100,90),R('R2',350,'a 0',-240,100,90),R('R3',350,'v b',40,-100,90),vert('strain','U1','b 0',40,{},100),vert('dmm','VM1','b a',320,{rin:1e7})],'VM1 U1');
demo('thermocouple',99,'热端与冷端温差','保持温差不变并同时提高两端温度，比较两个读数。',[vert('thermocouple','U1','o 0',-120),vert('dmm','VM1','o 0',120,{rin:1e7})],'VM1 U1.i');
demo('photodiode',100,'照度变成电压','增大入射光功率，再增大负载电阻，比较光电流与负载压降。',[input(3.3),part('photodiode','o v'),high(1e5)],'R1 U1.i');
demo('hall',101,'有符号磁场','把磁场由正改负，观察输出在半电源上下变化。',regRows('hall',3.3,1e5),'V1 U1');
demo('pressure',101,'比例式传感器','把电源从 5 V 降到 3.3 V，比较输出与电源之比。',regRows('pressure',5,1e5),'V1 U1');
demo('motor',106,'堵转和反电动势','用速度设定量近似两种工作点，比较绕组电流与铜损。',
 [input(9,-160),vert('motor','U1','v 0',160)],'U1 U1.i');
demo('darlington',103,'复合管驱动','在两段不同的基极电流下看工作区与集电极电流。',
 [input(5,-400),vert('dc','V2','b 0',-220,3.3),R('RB',33000,'b g',0,0),['darlington','U1','o 0 g',200,0],R('RL',100,'v o',400,0,90)],'RB.i U1.i');
demo('scr',104,'短脉冲触发和锁存','门极信号撤去后主电流仍可持续。把供电调为 0 V，观察锁存消失。',
 [input(5,-400),sqr('V2','g 0',-180,500,10,3.3),['scr','U1','o 0 g',60,0],R('RL',100,'v o',300,0,90)],'V2 U1.i');
demo('triac',105,'交流过零与再触发','用低压正弦和两倍频率的触发脉冲，改变脉冲时刻观察导通范围。',
 [vert('sine','V1','v 0',-400,{value:6,freq:500,offset:0}),vert('generator','FG1','g 0',-180,{wave:1,value:1.5,offset:1.5,freq:1000,duty:12,delay:25}),['triac','U1','o 0 g',60,0],R('RL',100,'v o',300,0,90)],'FG1 U1.i');
demo('ssr',107,'光控开关门限','比较发光支路的电流和负载电压。把 R1 增大到 2.2 kΩ 再试。',
 [sqr('V1','s 0',-460),R('R1',470,'s g',-240,-100),part('ssr','v o g 0'),R('R2',330,'o 0',220,0,90),vert('dc','V2','v 0',420,9)],'R1.i R2');
demo('aswitch',71,'采样通道导通电阻','使能时对比两端电压。减小负载阻值，观察导通电阻的影响。',
 [sqr('V1','g 0',-260),part('aswitch','v o g 0'),R('R1',100,'o 0',220,0,90),vert('sine','V2','v 0',420,{value:1,offset:1.5,freq:2000})],'V2 R1');
demo('canphy',94,'显性与隐性','用 60 Ω 模拟两端终端并联。观察 TXD 为低时 H 减 L 的差分信号。',
 [input(5,-420),sqr('V2','tx 0',-220,1e5),part('canphy','h l tx 0 v'),high(60,'h l')],'V2 U1',5e-6);
demo('capESR',82,'瞬时台阶与缓慢下降','改变 ESR，分辨瞬时变化与充电斜率。',[sqr('V1','v 0',-280,1000),R('R1',10,'v o',-40,-120),vert('capESR','U1','o 0',200,{cap:47e-6,esr:1})],'U1 R1.i');
demo('coilDCR',84,'绕组铜损','改变绕组直流电阻，同时比较电流上升速度和最终值。',
 [input(5),part('coilDCR','v o',{ind:.002,dcr:1}),high(9)],'U1 R1.i');
demo('crystal',36,'机电串联谐振','用 1 MHz 附近的正弦激励。向下、向上略调频率，比较同一时间窗口内的动支路电流。',
 [vert('sine','V1','v 0',-260,{value:.1,freq:1e6,offset:0}),R('R1',1000,'v o',0,-120),vert('crystal','U1','o 0',260,{lm:.01,cm:2.533e-12})],'U1 R1.i',5e-6);
demo('difsense',72,'双向电流与中点偏置','检测端串在负载里。交换 IN+ 与 IN−，看输出相对 1.65 V 的变化。',
 [input(5,-440),R('R1',10,'l 0',-220,0,90),part('difsense','o 0 v l v'),R('R2',10000,'o 0',240,0,90)],'R1.i U1');
demo('isolator',108,'两个参考点','输入参考地通过 1 V 偏置源与输出参考地分开。调整偏置电压，检查逻辑状态是否受影响。',
 [sqr('V2','s g',-440,1000,50,3.3),vert('dc','V3','g 0',-220,1),part('isolator','o 0 s g v'),high(10000,'o 0',220),volts(5,420)],'V2 U1');
globalThis.SignalLab={rows:signalRows,examples:blockExamples,pulse,wave,extra};
globalThis.LabSamples=items;
})();
