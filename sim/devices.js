/* 教学扩展。端口编号固定，坐标随元件旋转，参数与工程文件统一使用 SI 单位。 */
(()=>{
'use strict';
const defs=Object.create(null);
function define(type,group,name,tag,ports,help,fields=[],glyph='',options=null){
  defs[type]={type,group,name,tag,ports:ports.map(([label,x,y,axis])=>({label,x,y,axis:axis||(x===0?'v':'h')})),fields,help,glyph,options};
}
const pair=[['+',-60,0],['−',60,0]],switchPins=[['C',0,-60],['E',0,60],['B',-60,0]],power=[['OUT',100,0],['GND',0,80],['IN',-100,0]];
const analog=[['OUT',100,0],['V−',0,80],['+',-100,-20],['−',-100,20],['V+',0,-80]];
const binary=[['Y',100,0],['GND',0,80],['A',-100,-20],['B',-100,20],['V+',0,-80]];
const unary=[['Y',100,0],['GND',0,80],['A',-100,0],['V+',0,-80]];
const reg=['set','设定输出','V',.1,100,3.3],vf=['vf','正向压降','V',.01,5,.35],ron=['rs','串联电阻','Ω',.001,100,.2];
const BASIC='传感与调节',SEMI='半导体',ANALOG='模拟与隔离',POWER='电源管理',LOGIC='数字逻辑',TOOLS='测量仪表';
for(const [t,tag] of [['npn','NPN'],['pnp','PNP']])define(t,SEMI,tag+' 三极管','Q',switchPins,
  'C 集电极，E 发射极，B 基极。基极串限流电阻。按基极电流 × β 估算集电极电流，再受饱和压降限制。PNP 的 C → E 读数通常为负。',
  [['beta','直流电流增益 β','倍',1,1000,100],['vbe','BE 启动压降','V',.1,2,.7],['vsat','饱和拐点','V',.01,1,.18]],tag);
define('igbt',SEMI,'IGBT 绝缘栅双极管','Q',[switchPins[0],switchPins[1],['G',-60,0]],
  'G 相对 E 超过阈值时允许 C → E 导通。开关模型按 VCE ≈ 拐点 + IC × r 估算。没有内置反向二极管或关断拖尾。',
  [['th','栅极阈值','V',.1,20,5],['knee','通态拐点','V',.05,4,1.5],['rs','通态斜率电阻','Ω',.001,10,.1]],'IGBT');
define('zener',SEMI,'稳压二极管','ZD',[['A',-60,0],['K',60,0]],'反向稳压时 K 接高电位，需限流。按分段线性模型计算。',[['vz','反向稳压值','V',.5,600,5.1],['rz','动态电阻','Ω',.01,1000,5]],'Z');
define('schottky',SEMI,'肖特基二极管','D',[['A',-60,0],['K',60,0]],'电流从 A 流向 K。适合观察续流和整流压降。',[vf,ron],'S');
define('tvs',SEMI,'单向 TVS','TVS',[['A',-60,0],['K',60,0]],'K 接受保护节点，A 接地。反向击穿后钳位电压随电流上升，不模拟脉冲能量极限。',[['vz','反向拐点','V',.1,600,6],['rz','动态电阻','Ω',.001,100,.4]],'TVS');
define('pot',BASIC,'电位器','RP',[['A',-60,0],['B',60,0],['W',0,60]],'滑臂 W 从 B 端向 A 端移动。0% 靠 B，100% 靠 A。两端各保留 1 mΩ 接触电阻。',[['ohms','总电阻','Ω',1,1e8,10000],['tap','滑臂位置','%',0,100,50]],'POT');
define('ntc',BASIC,'NTC 热敏电阻','RT',pair,'用温度和 B 常数计算阻值，忽略自热。温度升高时阻值下降。',[['temp','环境温度','°C',-55,180,25],['r25','25 °C 阻值','Ω',1,1e7,1e4],['beta','B 常数','K',100,8000,3950]],'NTC');
define('ldr',BASIC,'光敏电阻','RL',pair,'照度升高时阻值下降。以 10 lx 为基准的幂律近似。',[['lux','照度','lx',.01,1e5,10],['r10','10 lx 阻值','Ω',10,1e7,1e4],['gamma','指数','倍',.1,1.5,.7]],'LDR');
define('opamp',ANALOG,'运算放大器','U',analog,'电源接 V+、V−，+ 为同相端。接负反馈后看 OUT 相对 V− 的电压。输出受电源轨限制，忽略带宽和压摆率。',[['gain','开环增益','倍',1,1e6,100000],['ro','输出阻抗','Ω',.01,1e4,5]],'OP');
define('comparator',ANALOG,'电压比较器','U',analog,'同相端高于反相端加偏移时输出高。选开漏时须外接上拉。',[['vos','比较偏移','V',-2,2,0]],'CMP',['style','输出方式',['推挽','开漏']]);
define('opto',ANALOG,'光耦','U',[['C',100,-20],['E',100,20],['A',-100,-20],['K',-100,20]],'左侧 LED 的 A、K 输入需限流。右侧 C 接上拉，E 接参考地。CTR 估算可吸收电流，输出最低约 0.2 V。',[['ctr','有效 CTR','%',1,1000,50],['vf','输入 LED 压降','V',.1,3,1.2]],'OPTO');
define('ldo',POWER,'LDO 线性稳压','U',power,'线性稳压器。输入不足时受压差限制。输出电流由输入侧提供，静态电流单独计入。',[reg,['drop','最小压差','V',0,10,.3],['iq','静态电流','A',0,.1,.00005]],'LDO');
for(const [type,name,set] of [['buck','Buck 降压',5],['boost','Boost 升压',9]]){
 define(type,POWER,name,'U',power,'平均值稳压模型。反馈调节占空比并受上限约束，输入电流随负载及效率变化。看真实开关节点与纹波请用电感、开关管和续流二极管搭建。',[[...reg.slice(0,5),set],['eta','效率','%',10,100,90],['dmax','占空比上限','%',1,99,90]],type.toUpperCase());
}
define('fbreg',POWER,'反馈可调稳压器','U',[...power,['FB',60,80,'v']],'OUT 经分压接 FB，调节使 FB ≈ Vref。输出上限为 VIN − 压差。单向供电、有限直流增益的线性教学模型。',[['ref','反馈基准','V',.1,10,1.25],['drop','最小压差','V',0,10,.3]],'ADJ');
define('dmm',TOOLS,'万用表 · 可调内阻','VM',pair,'并联测量。输入电阻真实参与求解，适合查看高阻分压器的读数误差。电流档请串入电流表。',[['rin','电压档内阻','Ω',1,1e9,1e7]],'V');
define('eload',TOOLS,'可调电子负载','EL',pair,'正端接电源输出，负端接地。恒流模式低于起调电压时线性降额。恒阻模式用设定电阻。',[['iset','恒流设定','A',0,100,.05],['minv','恒流起调电压','V',.01,50,.5],['ohms','恒阻设定','Ω',.01,1e7,100]],'LOAD',['style','工作模式',['恒流 CC','恒阻 CR']]);
define('generator','电源','函数信号发生器','FG',pair,'电压为偏置加波形，幅值按峰值填写。延时以周期百分比输入。字节模式用十进制设置数据，频率为位速率，按位重复。I²C 额外送一位低电平 ACK，UART 为 8N1。',[['duty','方波占空比','%',0,100,50],['delay','波形延时','%',0,100,0],['byte','字节 · 十进制','码',0,255,53]],'GEN',['wave','波形',['正弦波','方波','三角波','上升锯齿','下降锯齿','UART 字节','I²C 数据 + ACK','SPI 字节']]);
for(const [t,g,name] of [['and','AND','与门'],['or','OR','或门'],['xor','XOR','异或门'],['nand','NAND','与非门'],['nor','NOR','或非门'],['xnor','XNOR','同或门'],['not','NOT','非门'],['buf','BUF','缓冲器']]){
 define(t,LOGIC,name,'U',t==='not'||t==='buf'?unary:binary,'V+ 接逻辑电源。输入相对 GND 达到半电源电压时判为 1，Y 输出逻辑结果。无传播延迟。',[],g);
}
define('schmitt',LOGIC,'施密特触发器','U',unary,'输入上升跨过高阈值置位，下降越过低阈值复位，中间区保持。阈值取电源电压的百分比。',[['low','下阈值','%',1,98,30],['high','上阈值','%',2,99,70]],'SCH',['invert','输出极性',['同相','反相']]);
define('timer555',LOGIC,'555 定时器','U',[['OUT',120,0],['GND',0,100],['VCC',0,-100],['TRIG',-120,0],['THR',-120,40],['DIS',-120,-40],['RST',-60,-100,'v'],['CV',60,100,'v']],
 'RST 接 VCC。TRIG 低于 CV/2 时置位，THR 达到 CV 时复位并拉低 DIS。CV 内置三段 5 kΩ 分压。状态按仿真步更新，减小时基可提高精度。',[],'555');
define('adc',ANALOG,'采样 ADC','U',[['OUT',100,0],['GND',0,80],['IN',-100,-20],['CLK',-100,20],['REF',0,-80]],
 'CLK 上升沿取样，输入限于 0 到 REF。OUT 是数字码折回的阶梯电压，便于比较波形。一个量化步长为 REF / 2ⁿ。理想瞬时采样，不含转换延迟。',[['bits','分辨率','位',1,16,8]],'ADC');
define('dff',LOGIC,'D 触发器','U',[['Q',100,0],['GND',0,80],['D',-100,-20],['CLK',-100,20],['V+',0,-80]],
 '在所选时钟边沿锁存 D，其他时刻保持输出。输入门限为 V+ 的一半。理想触发器不模拟亚稳态或建立与保持违例。',[],'DFF',['edge','采样边沿',['上升沿','下降沿']]);
const PROTECT='开关与保护';
define('relay',PROTECT,'继电器 · 单刀双掷','K',[['NO',100,-20],['COM',100,20],['A1',-100,-20],['A2',-100,20],['NC',0,80]],
 'A1、A2 是串联电阻和电感的线圈。线圈电阻上的压降达到吸合值，COM 从 NC 转到 NO。降到释放值再复位。通道读数以 NO 对 COM 为准。未模拟触点抖动、机械延迟或电弧。',
 [['ohms','线圈电阻','Ω',1,1e5,100],['ind','线圈电感','H',1e-6,10,.05],['pick','吸合电压','V',.1,220,3.5],['release','释放电压','V',.01,200,1.5],['rs','触点导通电阻','Ω',.001,10,.05]],'SPDT');
for(const [t,name,tag] of [['fuse','熔断保险丝','F'],['pptc','自恢复保险丝 · PTC','F']]){
 const reset=t==='pptc';
 const help='串在负载前。以 I²R 发热和一阶冷却估算热量，热量指示达到 100% 时'+(reset?'转为高阻，撤去过流并降至 20% 后恢复。':'熔断，重启仿真可更换保险丝。')+'保持电流表示本模型的连续平衡点。只演示趋势，不能据此选保护规格。';
 const params=[['hold','保持电流','A',.001,100,.5],['rcold','冷态电阻','Ω',.001,100,.1],['tau','热时间常数','s',1e-6,60,.012]];
 if(reset)params.push(['rhot','热态电阻','Ω',.01,1e6,100]);
 define(t,PROTECT,name,tag,pair,help,params,reset?'PTC':'FUSE');
}
define('dac',ANALOG,'8 位 DAC 数模转换','U',[['OUT',100,0],['GND',0,80],['REF',-100,0]],
 '手动输入 0 到 255 的十进制数字码。空载输出为 REF × 码值 / 256。调低负载电阻可观察输出内阻的影响。按理想比例源估算参考端功耗，忽略更新延迟。',[['code','数字码','码',0,255,128],['ro','输出电阻','Ω',.01,1e4,5]],'DAC');
// Powered signal blocks. Last port is the positive rail. Input voltages reference port 1.
const AFE='信号调理',SEQ='时序与组合';
const ro=['ro','等效输出电阻','Ω',.01,1e5,10],gain=['gain','电压增益','倍',.01,1e4,2],bias=['bias','零点电压','V',-25,25,1.65];
const drivePins=labels=>{
 const at=labels.length===1?[0]:labels.length===2?[-20,20]:[-40,0,40];
 return [['Y',100,0],['GND',0,80],...labels.map((label,i)=>[label,-100,at[i]]),['V+',0,-80]];
};
function block(type,name,glyph,labels,fields,help,family='linear'){
 define(type,family==='linear'?AFE:SEQ,name,'U',drivePins(labels.split(' ')),help+' 供电端为 V+ 与 GND，输出 Y 受电源轨限制。',[...fields,ro],glyph);
 defs[type].block=family;
}
block('diffamp','差分放大器','DIFF','+ −',[gain],'理想差模增益乘以两输入之差。可给两端同时增加相同电压，观察共模抑制。');
block('instramp','仪表放大器','INA','+ − REF',[['gain','仪表增益','倍',.01,1e4,20]],'Y 按 REF 加差模放大值计算。信号可在参考上下摆动，输入阻抗按 10 GΩ，不建模共模输入范围。');
block('adder','加权求和器','SUM','A B',[['ga','A 通道增益','倍',-20,20,.5],['gb','B 通道增益','倍',-20,20,.5]],'两个通道分别乘增益再相加。负权重可以模拟相减，输入可接不同波形。');
block('precisionrect','精密全波整流','ABS','IN REF',[gain],'以 REF 为中心，输出 |IN−REF| × 增益。忽略开环带宽、失调和换向延迟。');
block('windowcmp','窗口比较器','WIN','IN LO HI',[],'输入处于 LO 与 HI 之间时输出高电平，含两端。越界时拉低。无迟滞。');
block('limiter','有源限幅器','LIM','IN',[['low','下限','V',0,100,.5],['high','上限','V',.01,100,2.8]],'跟随输入，但把输出目标限定在设置的电压窗口内。另受供电限制。');
block('multiply','模拟乘法器','MUL','X Y2',[['scale','归一化电压','V',.01,100,5]],'输出为 X × Y2 / 归一化电压，适合观察模拟调制。忽略乘法器的带宽限制。');
block('isobuffer','电压跟随与偏置','BUF+','IN',[bias],'输出等于 IN 加固定偏置，适合将双极信号整体抬高后再采样。模型不含电气隔离。');
block('trackhold','跟踪保持器','T/H','IN TRK',[['droop','保持下垂速率','V/s',0,1e6,10]],'TRK 高于半电源时跟随 IN，低时按设定速率向地缓慢下垂。忽略开关注入。');
block('peakdet','有源峰值保持','PEAK','IN RST',[['tau','释放时间常数','s',1e-7,1e4,.01]],'捕获正峰值，随后按时间常数衰减。RST 高电平时清零。用实时仿真观察包络。');
block('rmsdc','有效值转直流','RMS','IN',[['tau','均方滤波时间','s',1e-7,1e4,.002]],'先对输入平方，再作指数平均并开方。包含直流分量，刚启动时需要等待建立。');
block('slewamp','转换速率受限缓冲器','SR','IN',[['slew','最大变化率','V/s',1,1e10,5000]],'跟随输入，限定每秒能变化的电压量。方波上升时间随摆幅和转换速率改变。');
const logicDefs=[
 ['odbuf','开漏缓冲器','OD','A','低输入使输出拉低，高输入时释放。需外接上拉。'],
 ['tristate','三态缓冲器','3ST','A OE','OE 高时传递 A，低时输出高阻。高阻时外部上下拉决定读数。'],
 ['mux2','二选一数据选择器','MUX','A B SEL','SEL 低选 A，高选 B。按半电源阈值重新生成逻辑输出。'],
 ['majority','三输入多数表决','VOTE','A B C','三个输入中至少两个高时才输出高。'],
 ['parity','三输入奇偶校验','PAR','A B C','高电平输入个数为奇数时输出高，等效连续异或。'],
 ['srlatch','SR 锁存器','SR','S R','高电平有效。S 置位，R 复位，两者都低保持。教学模型规定复位优先。'],
 ['dlatch','透明锁存器','LAT','D LE','LE 高时跟随 D，LE 低时保持刚才的电平。'],
 ['tff','T 触发器','TFF','T CLK','CLK 上升沿到来且 T 高时翻转，T 低时保持。'],
 ['jkff','JK 触发器','JK','J K CLK','上升沿采样，J、K 同高翻转。同低保持，单独高时分别置位或复位。'],
 ['divider','可编程偶数分频器','DIV','CLK RST','累计设定个数的上升沿后翻转一次。完整分频比为设定值的两倍。RST 高电平复位。',[['half','半周计数','次',1,2048,2]]],
 ['monostable','单稳态脉冲','MONO','TRG RST','上升沿启动定宽正脉冲。脉冲期间再次触发将重新计时。RST 高电平复位。',[['width','脉冲宽度','s',1e-8,1e3,.0003]]],
 ['delaybuf','延时消抖器','DLY','IN','输入连续稳定达到设定时间才更新输出。短于设定时间的毛刺被抑制。',[['delay','确认时间','s',1e-8,1e3,.0002]]]
];
for(const [type,name,glyph,labels,help,fields] of logicDefs)block(type,name,glyph,labels,fields||[],help+' 数字输入阈值按半电源。','logic');
// Sensor, switch, supply and finite-impedance models.
const SENSOR='传感与执行',SWITCH='可控开关',SUPPLY='电源与保护',REAL='非理想元件';
const phase=[['Y',100,0],['GND',0,80],['V+',-100,0]];
const vref=['ref','基准电压','V',.01,50,2.5],series=['rs','等效通态电阻','Ω',.0001,1e3,.08],resistance=['r0','基准阻值','Ω',.01,1e6,100];
const supplyOn=['th','使能门限','V',.01,50,1.2],headroom=['drop','最小压差','V',.001,10,.2];
const lowLimit=['limit','限流值','A',.00001,1e3,.5],eff=['eta','效率','%',10,100,90];
const neg=[['K',-60,0],['A',60,0]],di=[['A',-60,0],['K',60,0]];
define('battery',SUPPLY,'电池与内阻','BT',pair,'开路电压串联等效内阻。电流流出正极时为负。仅描述某一时刻的端电压，未模拟化学与充放电过程。',[['emf','开路电压','V',.1,100,3.7],['rs','内阻','Ω',.001,100,.15]],'BAT');
define('idealdiode',SUPPLY,'理想二极管控制器','ID',di,'从 A 向 K 单向通电。导通后仍有开关电阻。用于对比多路电源择高与普通二极管的压降，未模拟环路延时。',[series],'OR');
define('loadsw',SUPPLY,'使能负载开关','U',[...power,['EN',0,-80]],'EN 超过门限时 IN 和 OUT 通过通态电阻连接。关闭时阻断双向电流，未建模体二极管。',[series,supplyOn],'LOAD');
define('efuse',SUPPLY,'电子限流开关','U',power,'IN 到 OUT 单向导电，超过设定电流后进入恒流区。限流时负载端电压会下降。未建模过热关断。',[series,lowLimit],'ILIM');
define('supervisor',SUPPLY,'电源监控与复位','U',[['OK',100,0],['GND',0,80],['IN',-100,0]],'输入比释放门限高并持续足够久，OK 才变高。输入降到门限减迟滞以下会立即清零。',[['th','上升释放门限','V',.1,100,2.9],['hyst','迟滞电压','V',0,5,.1],['wait','释放延时','s',0,10,.001],ro],'POR');
define('shuntref',SUPPLY,'并联基准源','REF',neg,'K 为基准输出，A 为回流端。需外接限流电阻。仅在击穿拐点上方按动态电阻估算稳压特性。',[vref,['rz','动态电阻','Ω',.001,1e3,.5]],'VREF');
define('leddriver',SUPPLY,'恒流 LED 驱动','U',power,'由 IN 向 OUT 送出设定电流。压差不足时电流近似线性下降。忽略偏置电流和反向流动。',[['iset','LED 目标电流','A',1e-6,5,.01],headroom],'ILED');
define('chargepump',SUPPLY,'反相电荷泵','U',power,'平均模型输出 −VIN，负载电流经输出等效电阻产生压降。输入电流按一比一转移电荷及静态消耗估算，不模拟换相波形。',[['ro','等效输出电阻','Ω',.01,1e4,15],['iq','静态电流','A',0,.05,.0001]],'INV');
define('buckboost',SUPPLY,'同相升降压 DC-DC','U',power,'平均稳压模型。可在设定倍率窗口内升压或降压。最大倍率限制深度升压，轻载效率、环路和纹波需另行分析。',[reg,['maxRatio','最大升压倍率','倍',1,10,2],eff],'B+B');
define('pwmcmp',POWER,'PWM 调制器','U',[['PWM',100,0],['GND',0,80],['CTL',-100,-20],['RMP',-100,20],['V+',0,-80]],'把控制电压与外部斜坡 RMP 比较。CTL 高于斜坡时输出为高。改变控制量观察脉宽，不内置功率级。',[ro],'PWM');
define('vcsink',ANALOG,'压控电流下拉','U',[['I+',100,0],['GND',0,80],['CTL',-100,0]],'电流由 I+ 流入地，目标等于 CTL 对地电压乘跨导并受限流约束，低于最小顺从电压后电流减小。',[['gm','跨导','A/V',1e-6,1e2,.01],lowLimit,headroom],'V/I');
define('rtd',SENSOR,'铂电阻 RTD','RT',pair,'0 ℃ 附近采用线性等效 R = R₀(1+αT)，适合练习恒流激励与引线误差。未使用高精度温标多项式。',[resistance,['alpha','温度系数','1/℃',.001,.0045,.00385],['temp','温度','℃',-100,300,25]],'RTD');
define('strain',SENSOR,'电阻应变片','SG',pair,'桥臂相对变化为灵敏系数乘应变。正应变表示拉伸，输入单位为微应变。忽略横向效应与自热。',[['r0','零应变阻值','Ω',1,1e6,350],['gf','灵敏系数','倍',.1,20,2],['strain','应变','µε',-20000,20000,1000]],'SG');
define('thermocouple',SENSOR,'热电偶','TC',pair,'热端与参考端的温差乘灵敏度给出开路热电势。给定小范围线性近似，灵敏度按 µV/℃ 输入。',[['hot','热端温度','℃',-100,500,75],['cold','参考端温度','℃',-100,250,25],['slope','温差灵敏度','µV/℃',1,200,41],['rs','引线电阻','Ω',.01,1e4,5]],'TC');
define('photodiode',SENSOR,'光电二极管','PD',di,'光生电流从 K 流向 A，与 A 到 K 的正向二极管电流方向相反。光生电流 = 响应度 × 入射光功率。',[['light','入射光功率','W',0,.1,.00002],['resp','响应度','A/W',.01,2,.5],['dark','反向暗电流','A',0,1e-4,1e-9]],'PD');
define('hall',SENSOR,'线性霍尔传感器','U',phase,'零磁场输出为半电源。输出随有符号磁感应强度作线性偏移，超出电源轨则限幅。',[['field','磁感应强度','mT',-500,500,10],['sens','灵敏度','mV/mT',.01,500,20],ro],'HALL');
define('pressure',SENSOR,'比例式压力传感器','U',phase,'压力从 0 增大到满量程时，输出从电源的 10% 上升到 90%。超量程保持边界值。可用同一电源作 ADC 参考。',[['pressure','当前压力','kPa',0,1e4,60],['full','满量程','kPa',.01,1e4,100],ro],'P/V');
define('motor',SENSOR,'有刷直流电机','M',pair,'绕组为串联电阻、电感和反电动势。速度为外部设定量，反电动势等于转速常数乘转速。可以对比堵转与转动电流，未模拟机械加速。',[['ohms','绕组电阻','Ω',.001,1e4,8],['ind','绕组电感','H',1e-7,10,.002],['rpm','转速','rpm',-1e5,1e5,1500],['ke','反电动势系数','mV/rpm',.001,100,2]],'M');
define('darlington',SEMI,'达林顿复合管','Q',switchPins,'两级 NPN 复合，按等效电流增益、较高基极电压和饱和压降估算。比较普通 NPN 与复合管的基极驱动和通态损耗。',[['beta','等效电流增益','倍',10,1e5,1000],['vbe','基射压降','V',.1,3,1.3],['vsat','饱和拐点','V',.05,2,.8]],'DCTL');
const gate=[['vgt','触发端门限','V',.1,5,.8],['ih','维持电流','A',1e-6,20,.01],['knee','通态压降','V',.1,5,1],series];
define('scr',SWITCH,'单向晶闸管 SCR','Q',[['A',0,-60],['K',0,60],['G',-60,0]],'A 相对 K 正向且门极 G 触发后锁存。撤掉触发后需主电流降到维持电流以下才关断。按门极电压模拟，忽略反向恢复。',gate,'SCR');
define('triac',SWITCH,'双向晶闸管 TRIAC','Q',[['T2',0,-60],['T1',0,60],['G',-60,0]],'门极相对 T1 的电压幅度达到门限后允许双向导通，主电流过零解除锁存。仅用于低压教学波形。',gate,'TRIAC');
define('ssr',SWITCH,'光控固态继电器','K',[['NO',100,-20],['COM',100,20],['A',-100,-20],['K',-100,20]],'输入 A、K 是发光二极管。电流达到动作门限时 NO 与 COM 之间双向导通。输入需限流，输出按电阻近似。',[['imin','动作电流','A',.0001,.1,.003],['vf','发光管压降','V',.1,4,1.2],series],'SSR');
define('aswitch',SWITCH,'双向模拟开关','U',[['A',100,-20],['B',100,20],['EN',-100,-20],['GND',-100,20]],'EN 相对 GND 达到门限时，A 和 B 通过通态电阻导通。模拟信号不进行逻辑重整。忽略注入电荷和电源钳位。',[['rs','导通电阻','Ω',.01,500,8],supplyOn],'SW');
define('canphy',ANALOG,'CAN 差分发送器','U',[['H',100,-20],['L',100,20],['TXD',-100,0],['GND',0,80],['V+',0,-80]],'TXD 低时驱动显性差分电压，高时两端弱偏置到半电源。两路输出均有电阻，端接会影响压差。仅模拟单个发送端，不处理帧、仲裁或总线错误。',[['swing','空载差分摆幅','V',.2,5,2.4],['ro','单端输出电阻','Ω',.01,1e3,6]],'CAN');
define('capESR',REAL,'含 ESR 的电容','C',pair,'理想电容串联等效电阻。脉冲电流产生的即时台阶与电容充放电斜坡相加。未考虑 ESL 与偏压降容。',[['cap','电容量','F',1e-12,1,.0001],['esr','串联电阻','Ω',.0001,1e3,.05]],'C+R');
define('coilDCR',REAL,'含 DCR 的电感','L',pair,'理想电感与绕组直流电阻串联。可以比较稳态铜损和动态电流建立。忽略磁芯非线性。',[['ind','电感量','H',1e-10,100,.001],['dcr','绕组电阻','Ω',.0001,1e3,.2]],'L+R');
define('crystal',REAL,'石英晶体等效网络','Y',pair,'动支路 Rm、Lm、Cm 串联，整体与静电电容 C₀ 并联。可观察谐振，网络本身无增益，不能独立起振。',[['rm','动电阻','Ω',.01,1e6,25],['lm','动电感','H',1e-8,1e3,.01],['cm','动电容','F',1e-15,1e-6,2.5e-12],['c0','静电电容','F',1e-14,1e-6,4e-12]],'XTAL');
define('difsense',ANALOG,'电流检测放大器','U',[['OUT',100,0],['GND',0,80],['IN+',-100,-20],['IN−',-100,20],['V+',0,-80]],'分流器内置于 IN+ 与 IN− 之间，串入待测回路。检测放大器将压差乘增益后输出。标注的零点偏置决定反向测量范围。',[['shunt','分流器阻值','Ω',.0001,1,.05],['gain','增益','倍',1,1e3,20],bias,ro],'CSA');
define('isolator',ANALOG,'数字隔离器','U',[['OUT',100,0],['G2',0,80],['IN',-100,-20],['G1',-100,20],['V2',0,-80]],'IN 相对 G1 的电平决定 OUT 相对 G2 的状态。输入侧电源隐含，输出侧由 V2 供电。只用于理解参考点，不能评估绝缘。',[supplyOn,ro],'ISO');
// Pedagogical peripheral, separate from any specific MCU datasheet.
define('fanctl',SENSOR,'温控 MCU · 12 位 ADC','U',[['IO',100,0],['GND',0,80],['ADC',-100,0],['VDD',0,-80]],
 '以 VDD 为参考测 NTC 分压。设好上下臂、固定电阻和两个门限。室温标称 10 kΩ，B = 3950 K。达到高温门限后保持运行，降至低温门限停机。极端码按传感器故障处理并请求运行。IO 为推挽，外接驱动级。',
 [['ton','启动温度','°C',-10,95,50],['toff','停止温度','°C',-15,90,44],['bias','分压固定电阻标称值','Ω',100,2e5,1e4]],'MCU',['upper','热敏体位置',['NTC 在下臂','NTC 在上臂']]);
function thermostat(p,supply,v,held=false){
 const clamp=x=>Math.max(0,Math.min(4095,Math.round(x*4095)));
 const codeAt=t=>{
    const ntc=1e4*Math.exp(3950*(1/(273.15+t)-1/298.15));
    return clamp((p.upper?p.bias:ntc)/(p.bias+ntc));
 };
 const hi=codeAt(p.ton),lo=codeAt(p.toff);
 const code=supply>1e-4?clamp(v/supply):0,valid=supply>=2.8&&supply<=3.6;
 const fault=valid&&(code<=12||code>=4083);
 const on=valid&&(fault||((p.upper?code>=hi:code<=hi)?true:(p.upper?code<=lo:code>=lo)?false:!!held));
 const reason=!valid?'供电无效':fault?'传感器异常 · 请求运行':on?'运行':'停止';
 return {code,hi,lo,on,fault,valid,reason};
}
const get=p=>p&&defs[typeof p==='string'?p:p.type];
function init(p){
 const d=get(p); if(!d)return;
 for(const [k,,,,,fallback] of d.fields)p[k]=fallback;
 if(d.options)p[d.options[0]]=0;
}
function read(src,p,check){
 const d=get(p);if(!d)return;
 for(const [key,label,unit,min,max] of d.fields){
   const val=src[key];if(['bits','byte','code','half'].includes(key))check(Number.isInteger(val),p.id+' 的'+label+'应填整数');check(Number.isFinite(val)&&val>=min&&val<=max,p.id+' 的'+label+'超出范围');p[key]=val;
 }
 if(d.options){
   const [k,title,opts]=d.options;
   check(Number.isInteger(src[k])&&src[k]>=0&&src[k]<opts.length,p.id+' 的'+title+'无效');p[k]=src[k];
 }
 if(p.type==='relay')check(p.pick>p.release,'吸合电压必须高于释放电压');
 if(p.type==='pptc')check(p.rhot>p.rcold,'热态电阻必须高于冷态电阻');
 if(src.type==='supervisor')check(p.hyst<p.th,'迟滞必须小于门限');
 if(src.type==='fanctl')check(p.ton>p.toff,'启动温度应高于停止温度');
 if(src.type==='schmitt'||src.type==='limiter')check(p.low<p.high,'下限必须小于上限');
}
function port(p,n){
 const {x,y,axis}=get(p).ports[n],k=p.rot/90,c=[1,0,-1,0][k],s=[0,1,0,-1][k];
 return {x:p.x+c*x-s*y,y:p.y+s*x+c*y,axis:k%2?(axis==='h'?'v':'h'):axis};
}
globalThis.Devices={defs,get,init,read,port,thermostat};
})();
