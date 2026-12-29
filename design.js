/* Performance specifications, SI units. Every mission has an intentionally failing start.
   A goal is an interval for a measured signal or a controlled engineering parameter. */
(()=>{
'use strict';
const E=LabEngineering,C=CircuitDoc;
const specs=[];
function add(n,low,high,paths,goal,more=[],opts={}){
 if(n!==specs.length+1)throw Error('设计题顺序 '+n);
 const adjustable=paths.split(' ').filter(Boolean).map(s=>s.includes('.')?s:s+'.value');
 specs.push({n,low,high,adjustable,goal,more,...opts});
}
const R={extra:['resistor']},RC={extra:['resistor','capacitor']};
const test=(probe,low,high,overrides=null,why='')=>({probe,low,high,overrides,why});
const vars=(...entries)=>Object.fromEntries(entries);
const u=1e-6,m=1e-3,n=1e-9;
add(1,1.6,1.8,'R1 R2','5 V 输入，R3 为固定的 10 kΩ 负载。用分压网络供电，既要满足负载电压，又要控制总电流。',[test('V1.i',-.5*m,-.17*m,null,'供电电流流出正极，所以读数为负')],{...R,probe:'R3.v',start:{'R1.value':18000}});
add(2,90*u,110*u,'R3 R2','为采样支路分配电流，R2 的电流必须同时满足要求。',[test('R2.i',190*u,210*u)]);
add(3,2.44,2.50,'R1 R2','高阻负载常接在分压点。兼顾精度、空载到带载的变化及静态耗电。',[test('V1.i',-1.6*m,-.4*m),test('R2.v',2.3,2.5,{'R3.value':20000},'换成 20 kΩ 负载')]);
add(4,4.9,5.01,'R1 C1','设计方波充电网络。在高电平结束前充得足够满，同时控制起始充电速度。',[test('C1.v.at1m',2.6,3.7)],RC);
add(5,.18,.26,'R1 C1','让滤波器衰减 1 kHz 干扰，并保留低频信号。',[test('C1.v.amp',.86,1.01,{'V1.freq':100},'转到 100 Hz，同步加长采样窗口')],{...RC,scenarioBase:{1:.002}});
add(6,2.31,3.31,'R1','设计 200 pF 总线的上拉。释放时要及时达到高电平，开关闭合时不能让灌电流过大。',[test('R1.i',0,.001,{'S1.closed':true},'开关闭合')]);
add(7,4.08,4.32,'RF RG','用负反馈把偏置信号放大。正峰和负峰都要保留线性余量。',[test('U1.v.min',.5,.72)],R);
add(8,.005,.0065,'R1','给指示灯选限流电阻。以 5 V 供电，分别检查正常和偏高的输入电压。',[test('LED1.i',0,.0075,{'V1.value':5.25},'供电上浮 5%')],R);
add(9,.012,.045,'C1 RS','为脉动负载配置储能与供电路径，使输出纹波受控且负载端不过低。',[test('RL.v.max',4.75,5.01)]);
add(10,.0025,.0031,'R2 R1 C1','设计报警灯亮度和滤波延时。除了平均亮度，还需确认真的能关灯。',[test('LED1.i.min',-1e-7,1e-6)]);
add(11,.15,.34,'C1','为桥式整流器选储能电容。平衡纹波和电容用量，测量输出的后半窗平均值。',[test('RL.v.mean',2.7,4),test('@C1.value',47*u,220*u)]);
add(12,.0048,.0057,'RB RC','以有限的驱动电流点亮指示灯，同时检查三极管压降和基极驱动。',[test('RB.i',.00022,.0006),test('Q1.v',0,.35)],R);
add(13,-2.3,-1.8,'R1 C1','把 PMOS 栅源电压拉回零附近，让上电后的导通窗口符合要求。',[test('M1.vgs.at4m',-1.1,-.4)]);
add(14,.235,.255,'V2.duty M1.rOn','保持频率和负载不变，调节占空比并选择合适导通电阻。',[test('M1.p.mean',0,.025)]);
add(15,.12,.17,'RG','用串联电阻控制 IGBT 栅极回路的初始充电峰值。在半周内完成驱动。',[test('CG.v.max',14.5,15.1)]);
add(16,5.2,5.95,'D1.vf D1.rs','挑选续流支路的正向压降和等效电阻，限制开关管端电压。',[test('D1.i.max',.12,.6)]);
add(17,3.25,3.31,'V1.offset U1.drop','选择前级电压和稳压器的压差，让输入谷底仍能维持输出。适当减小前级电压，降低发热。',[test('V1.v.max',3.65,4.01)]);
add(18,.25,.5,'L1 C1','给等效开关节点选 LC。检查电感纹波，并在规定负载下验证输出。',[test('RL.v.mean',5.7,6.3)]);
add(19,9.45,10.25,'V2.duty L1 C1','用分立升压网络给负载提供接近 10 V 的电压，留意输入端电流。',[test('L1.i.mean',.7,1.45)]);
add(20,1.55,1.75,'V1','给异或门选择供电电平。要求能驱动 3.3 V 逻辑接口并保留高低交替。',[test('U1.v.max',3.1,3.48),test('U1.v.min',-.001,.05)]);
add(21,1.26,1.4,'V3.freq U1.bits','为输入波形选采样时钟与分辨率，控制指定时刻的重建电压。',[test('@V3.freq',4900,5100),test('@U1.bits',8,14)]);
add(22,1.18,1.29,'FG1.freq FG1.delay','对齐数据发生器与 400 kHz 时钟。本题检查字节速率和后半窗高电平占比。',[test('@FG1.freq',396000,404000)]);
add(23,.005,.055,'RG','压低回流路径的电压误差。用较大电流再检验一次。',[test('RG.v',0,.085,{'EL1.iset':.8},'负载增至 800 mA')],R);
add(24,.93,1.07,'R1 V2','让温控器在 45 ℃ 动作，回到 25 ℃ 时解除报警。',[test('U1.v',3.15,3.31),test('U1.v',-.05,.1,{'RT1.temp':25},'室温复核')],{start:{'R1.value':2200}});
add(25,2.37,2.501,'VM1.rin','为高阻分压点选输入阻抗，使表计对 2.5 V 空载值的扰动低于本题限值。');
add(26,.48,.52,'CP','调探头的补偿电容，在快沿后和较晚时刻都得到接近十比一的衰减。',[test('R2.v.at20u',.475,.525)]);
add(27,.09,.11,'RS','给 2 A 回路选择分流电阻，平衡差分电压和功耗。',[test('RS.p',0,.225)]);
add(28,.007,.0095,'R1 R2 R3','保留传感臂 R4 的 1% 变化。用参考支路调平衡，并检查传感器回到标称值时的残差。',[test('VM1.v',-.0008,.0008,{'R4.value':10000},'R4 恢复为 10 kΩ')],{start:{'R2.value':10100}});
add(29,.98,1.01,'CP RP RF RG','选定增益与等效带宽，保留本课正弦幅值并避免单纯拉高直流增益。',[test('@RF.value',85000,95000)]);
add(30,2.999,3.001,'R1','把 20 pF 采样电容接到合适的源阻抗，在 10 μs 内建立到指定精度。',[test('@R1.value',20000,90000)]);
add(31,.004,.021,'C1 RE','选择输出电容与 ESR，抑制三角电流造成的电压起伏。',[test('@C1.value',22*u,220*u)]);
add(32,.18,.27,'C1','为斜坡上电的板卡选择储能电容，不让平均充电电流越过目标，同时保证储能。',[test('@C1.value',160*u,250*u)]);
add(33,.45,.513,'EL1.iset V1','通过调整负载预算与前级电源给线性稳压器留出发热余量。',[test('U1.v',3.24,3.31),test('U1.loss',0,.88,null,'输入功率扣除输出功率')]);
add(34,.004,.035,'C1 L1','兼顾有效电容与布线电感，把芯片端纹波压低，限制容量预算。',[test('@C1.value',22*n,220*n)]);
add(35,.0018,.0023,'R1 C1','设计上电复位延时，达到释放门限的时间要落在窗口内。',[test('C1.v',3.05,3.31)]);
add(36,74*u,82*u,'C1 C2','通过交流电流反推有效负载。在杂散固定的情况下，调整晶体两侧的电容。',[test('@C1.value',14e-12,22e-12),test('@C2.value',14e-12,22e-12)]);
add(37,.001,.0015,'R1 C1','让短脉冲先被 RC 平滑，限制施密特输出的首次响应时间，同时保留稳定按压。',[test('U1.v.max',3.1,3.31)]);
add(38,.015,.05,'R1 C1','给 PWM 选低通参数。在稳定周期内减小纹波并控制响应时间。',[test('C1.v.at1m',.65,1.45)]);
add(39,.16,.31,'R1 R2','按低 CTR 设计光耦两侧电阻。输出要能拉低，输入 LED 电流也要受限。',[test('R1.i',.0028,.005)]);
add(40,300*n,470*n,'R1 R2','两块模块分别接有上拉。控制总线上升时间，并验证主动拉低时的总灌电流。',[test('S1.i',.0007,.002,{'S1.closed':true},'总线被拉低')],R);
add(41,.0012,.0019,'R1 R2','给双向电平转换器选择两侧上拉。高压侧拉低时限制电流，并验证两端都低。',[test('M1.v',-.08,.08)]);
add(42,.22,.3,'R1 R4','保持两端终端并联，配置空闲差分偏置和静态功耗。',[test('R1.i',.0035,.0053)]);
add(43,.38,.46,'R2 R1','给连接器两种方向的 CC 引脚分别选下拉。两种方向都需满足相同判定窗口。',[test('R1.v',.38,.46,{'S1.closed':true,'S2.closed':false},'翻转插头')]);
add(44,4.9,5.001,'M1.rOn','为输入保护级选导通电阻。正接压降要小，电源反接时还要切断负载。',[test('RL.v',-.02,.02,{'V1.value':-5},'反接')]);
add(45,6.1,6.9,'RS TVS1.rz','通过源阻抗和 TVS 动态电阻限制瞬态尖峰，同时验证脉冲外的正常电压。',[test('RL.v.min',4.85,5.05)]);
add(46,.41,.52,'RG','结合驱动器输出电阻选择外部栅阻，让峰值在指定区间内。',[test('CG.v.max',9,10.1)]);
add(47,3.3,3.58,'R1','给带寄生 LC 的回路加入串阻，在限制过冲的同时避免严重拖慢沿速。',[test('C1.v',3.25,3.35)]);
add(48,25*n,55*n,'FG2.delay FG1.duty','用两路定时信号安排非重叠区。除空档外检查与门是否检测到同时导通。',[test('U1.v.max',-.01,.1)]);
add(49,1.57,1.75,'RS','根据驱动器内阻选择串联电阻。以最初入射电压判断源端匹配。');
add(50,.05,.35,'CM C1','降低两条线的等效耦合，限制相邻输入的尖峰，避免一味增加输入电容。',[test('@C1.value',6e-12,15e-12)]);
add(51,4.89,4.98,'R1 R2','分配正负两条铜箔的电阻预算。检查负载端实际得到的电压，并限制每一段发热。',[test('R1.p',0,.15),test('R2.p',0,.15)]);
add(52,3.17,3.23,'R1 R2','以高输入和电阻极限值作为设计点，换到低输入再校验量程利用率。',[test('R2.v',2.85,2.94,{'V1.value':11.4},'输入降至 11.4 V')]);
add(53,.31,.42,'C1 RE LS','通过等效串联 RLC 的电流判断目标频点阻抗。保持交流激励不变。',[test('@RE.value',.01,.04)]);
add(54,-95*u,-81*u,'EL3.iset EL4.iset','为休眠外围分配静态电流。电源输出电流按流入电源正端为正，注意负号。',[test('@EL4.iset',0,10*u)]);
add(55,940,1060,'RA RB C1','为定时器选择一组 RC，输出频率接近 1 kHz，并确保电容充放电确实跨过门限。',[test('C1.v.max',3.25,3.5)]);
add(56,1.6*u,3.6*u,'FG2.freq FG2.delay','调整接收时钟和采样相位，确保第一帧在停止位右侧仍有余量。',[test('@FG2.freq',110000,118000)]);
add(57,2*n,5*n,'FG1.delay FG2.delay','为数据路径和采样沿分配延时。保证建立余量，同时把采样沿保持在位中段。',[test('@FG2.delay',45,55)]);
add(58,.28,.9,'RB','在内部上拉存在时把 BOOT 可靠拉低。考虑内部上拉增强后的电平。',[test('VM1.v',0,.99,{'RI.value':30000},'内部上拉为 30 kΩ')]);
add(59,.003,.006,'R2','用铜箔压降做分支追踪。给第二段铜线设定适合毫伏测量的电阻，同时限制自身功耗。',[test('R2.p',0,.00065)]);
add(60,.00265,.0035,'R3 V2','给温度报警器设门限和 LED 限流。高温时要亮灯，回到室温后应熄灭。',[test('LED1.i',-.000001,.00001,{'R2.value':10000},'回到室温')],{start:{'R3.value':220}});
function get(kit){
 const a=specs[kit.id-1];if(!a)throw Error('找不到本课设计条件');
 const tests=[test(a.probe||kit.probe,a.low,a.high),...a.more];
 return {...a,tests};
}
function starter(kit){
 const d=structuredClone(kit.doc),spec=get(kit);
 const edits=spec.start||{[kit.adjust.id+'.'+kit.adjust.key]:kit.adjust.value};
 d.name='设计 · '+kit.doc.name.slice(0,38);
 for(const [path,value] of Object.entries(edits)){
   if(!spec.adjustable.includes(path))throw Error('起点含锁定参数 '+path);
   const [id,key]=path.split('.');E.at(d,id)[key]=value;
 }
 return C.validate(d);
}
function partition(k,d){
 const spec=get(k),original=k.doc,allowed=new Set(spec.adjustable);
 const a=LabGrade.graph(original),b=LabGrade.graph(d);
 const required=original.parts.filter(p=>!C.one(p));
 if(!d.parts.some(p=>p.type==='ground'))throw Error('请保留公共参考地。');
 for(const p of required){
   const q=E.at(d,p.id);
   if(!q||q.type!==p.type)throw Error('请保留评测用的 '+p.id+' · '+C.config[p.type].name+'，注意编号。');
   for(const key of Object.keys(p))if(!['x','y','rot','type','id'].includes(key)&&!allowed.has(p.id+'.'+key)&&p[key]!==q[key]){
      throw Error('请还原固定条件 '+p.id+' 的'+LabGrade.describe(p,key)+'，再调整题目允许的参数。');
   }
 }
 const extras=d.parts.filter(p=>!C.one(p)&&!['voltmeter','ammeter'].includes(p.type)&&!required.some(q=>q.id===p.id));
 if(extras.length>6||extras.some(p=>!spec.extra?.includes(p.type)))throw Error(spec.extra?'额外元件限 6 个，类型为'+spec.extra.map(t=>C.config[t].name).join('、')+'。':'请保留任务板的元件。可增加理想电表。');
 // Preserve fixture port identity. In open tasks internal passive chains are free.
 const forward=new Map([['#','#']]),back=new Map([['#','#']]);
 const mutable=new Set(spec.adjustable.map(k=>k.split('.')[0]));
 for(const p of required){
   if(spec.extra&&mutable.has(p.id)&&spec.extra.includes(p.type))continue;
   for(const j of C.pins(p)){
     const ref=p.id+':'+j,old=a.find(ref),now=b.find(ref);
     if((forward.has(old)&&forward.get(old)!==now)||(back.has(now)&&back.get(now)!==old)){
       if(!spec.extra&&LabGrade.topology(original,d).parts)continue;
       throw Error('固定接口 '+E.pinName(d,ref)+' 的连接发生变化。请核对任务卡的接线。');
     }
     forward.set(old,now);back.set(now,old);
   }
 }
 if(spec.extra)for(const p of [...required.filter(q=>mutable.has(q.id)),...extras]){
   for(const j of C.pins(p))if((b.sets.get(b.find(p.id+':'+j))?.length||0)<2&&b.find(p.id+':'+j)!=='#')throw Error(p.id+' 的端点没有连到网络。');
 }
 return spec;
}
function measure(kit,source,spec,item,i){
 const d=structuredClone(source),expr=item.probe;
 for(const [path,v] of Object.entries(item.overrides||{})){
   const [id,key]=path.split('.');E.at(d,id)[key]=v;
 }
 const base=spec.scenarioBase?.[i]??kit.base;
 if(expr.startsWith('@')){
   const [id,key]=expr.slice(1).split('.'),p=E.at(d,id),[name,unit]=LabGrade.fieldInfo(p,key);
   return {id,unit,value:p[key],label:id+' '+name};
 }
 if(expr.endsWith('.loss')){
   const id=expr.split('.')[0];
   const q=LabInstruments.capture(d,[r=>r[id].vin*r[id].input+r[id].v*r[id].i],{count:480,span:base*8});
   return {id,unit:'W',value:LabInstruments.stats(q.traces[0],240).mean,label:id+' 估计损耗'};
 }
 return LabMeter.read(C.validate(d),expr,base);
}
function verify(kit,doc){
 const d=C.validate(doc),spec=partition(kit,d);
 const rows=spec.tests.map((item,j)=>{
   const rd=measure(kit,d,spec,item,j);
   const margin=Math.max(Math.abs(item.low),Math.abs(item.high))*1e-6;
   return {...item,...rd,ok:rd.value+margin>=item.low&&rd.value-margin<=item.high};
 });
 return {ok:rows.every(r=>r.ok),rows};
}
function describe(kit){
 if(kit.designGoals)return kit.designGoals;
 const spec=get(kit);
 kit.designGoals=spec.tests.map((item,j)=>{
   const {label,unit}=measure(kit,kit.doc,spec,item,j);return {...item,label,unit};
 });
 return kit.designGoals;
}
function interval(item){return E.format(item.low,item.unit)+' ～ '+E.format(item.high,item.unit)}
globalThis.LabDesign={specs,add,test,get,starter,partition,verify,describe,interval};
})();
