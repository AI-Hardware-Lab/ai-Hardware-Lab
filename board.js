/* Practice boards use reduced footprints and explicit acceptance budgets.
   The exercise rule values below are not package or safety specifications. */
(()=>{
'use strict';
const B=LabLayout,C=LabCopper,P=LabPath,F=LabDrills.fmt;
const sources=["https://www.analog.com/en/resources/analog-dialogue/articles/optimize-high-current-sensing-accuracy.html","https://www.ti.com/lit/ug/snvu573/snvu573.pdf","https://www.analog.com/media/en/training-seminars/tutorials/MT-101.pdf","https://www.ti.com/lit/an/slla272d/slla272d.pdf","https://www.ti.com/lit/an/slva959b/slva959b.pdf","https://www.ti.com/lit/an/slva680a/slva680a.pdf","https://www.ti.com/lit/ds/symlink/lmr33630.pdf"];
const source=(i,page,label)=>[label,sources[i-1]+(page?'#page='+page:'')];
const list=[];
function part(id,label,kind,x,y,w,h,pins,r=0,lock=false){
 return {id,label,kind,x,y,w,h,r,lock,pins:pins.map(([id,net,x,y,w=1.6,h=1.5,drill=0])=>({id:String(id),net,x,y,w,h,drill}))};
}
function pair(id,label,kind,x,y,a,b,r=0,pitch=4,wide=1.65,height=2){
 return part(id,label,kind,x,y,pitch+wide+.25,height+.5,[[1,a,-pitch/2,0,wide,height],[2,b,pitch/2,0,wide,height]],r);
}
function terminal(id,label,x,y,names,spacing=4,t=2.35){
 return part(id,label,'connector',x,y,t+1.1,t+1+spacing*(names.length-1),names.map((v,i)=>[i+1,v,0,(i-(names.length-1)/2)*spacing,t,t,1]),0,true);
}
function via(s,net,x,y){
 s.vias.push({net,p:[x,y]});return [x,y];
}
function wire(d,s,net,width,...ps){
 const layer=typeof ps[0]==='number'?ps.shift():0;
 const pts=C.path(ps.map(p=>{
   if(typeof p!=='string')return p;
   if(d.pins[p]?.net!==net)throw Error('网络不匹配 '+p+' '+net);
   return B.pin(d,s,p);
 }));
 if(pts.length>1)s.lines.push({net,width,layer,pts});
}
const set=(s,id,x,y,r)=>Object.assign(s.parts[id],{x,y},r==null?{}:{r});
function add(d,prep,router){
 B.register(d);
 d.make=(style='start')=>{
    const s=B.fresh(d);
    if(style!=='good'&&style!=='practice')prep(s,style);
    if(style!=='blank'&&style!=='practice')router(s,(net,width,...ps)=>wire(d,s,net,width,...ps),style==='good',style==='start');
    if(style==='good')s.slot=false;
    return s;
 };
 d.id=list.length+1;list.push(d);return d;
}
add({
 title:'开尔文取样',lesson:72,product:6,w:50,h:32,subtitle:'10 mΩ 分流器 · 4 A 直流',
 aim:'端子已经通电，电流读数却偏高。将采样支路接回分流器焊盘，看看哪些铜阻还计入读数。',
 lessonText:'4 A 经过 10 mΩ，理想压降只有 40 mV。采样放大器近似不取电流，采样支路自身压降很小。如果它与大电流共用一段铜，那段压降就会被一起放大。',
 exercise:'两条功率路径各用至少 1.2 mm 线宽。将 U1 的 P、N 引脚分别连到分流器两侧。目标是把共享铜阻误差压到 0.5 mV 以内，两条取样路径长度差控制在 2 mm 内。',
 tip:'先选 SNS+，从 U1.P 向 RSH.1 布一条独立支路，负侧同理。把要测的电压边界放在分流器两端。',
 limits:'本题用同一焊盘上的理想等电位点近似四线取样，忽略焊锡与电阻本体的电流分布。真实分流器还需按手册选焊盘与引出位置。',
 refs:[source(1,0,'ADI · 低阻分流器的五种取样焊盘')],
 widths:{'SNS+':1.2,'SNS-':1.2,GND:.6},
 parts:[terminal('J1','电流输入',4,10,['SNS+']),terminal('J2','电流输出',46,10,['SNS-']),
 pair('RSH','10 mΩ','shunt',25,10,'SNS+','SNS-',0,6,2.4,3.4),
 part('U1','差分采样','ic',25,24,9,8,[['P','SNS+',-3,-3.5],['N','SNS-',3,-3.5],['G','GND',0,3.5]]),
 terminal('J3','采样参考地',43,26,['GND'])]
},s=>{set(s,'U1',23,24)},(s,w,good,start)=>{
 w('SNS+',1.2,'J1.1','RSH.1');w('SNS-',1.2,'RSH.2','J2.1');
 w('GND',.6,'U1.G',via(s,'GND',s.parts.U1.x,29.5));
 if(start)return;
 if(good){w('SNS+',.25,'U1.P','RSH.1');w('SNS-',.25,'U1.N','RSH.2')}
 else{w('SNS+',.25,'U1.P',[10,20.5],[10,10]);w('SNS-',.25,'U1.N',[39,20.5],[39,10])}
});
add({
 title:'Buck 功率回路',lesson:18,product:2,w:58,h:38,subtitle:'24 V → 5 V · 同步降压',
 aim:'先缩小输入陶瓷电容与芯片组成的开关回路，再缩短 SW，最后把反馈取样从输出电容接回来。',
 lessonText:'高侧和低侧交替导通，变化最快的电流集中在输入电容、VIN、内部开关和 PGND 之间。把输入电容摆近后，还要看两根实际走线是否绕了远路。FB 上承载的是微弱的误差信号，应远离 SW。',
 exercise:'输入回路投影面积 ≤ 26 mm²。SW 到电感的路径 ≤ 7 mm。FB 总长 ≤ 13 mm，与 SW 的投影间距 ≥ 2 mm。CIN 去回总长 ≤ 14 mm。输入、输出功率干线与 SW 至少 1.2 mm 宽。',
 tip:'让 CIN 横跨 VIN 和 PGND，两个焊盘与芯片对应引脚并排。L1 的开关端朝向 SW，R1、R2 的公共点靠近 FB。',
 limits:'参考 LMR33630 评估板与手册的局部布局，重排为双层练习。U1 只展开功率和反馈引脚，省略自举、使能、热焊盘等。示例的尺寸和铜厚均为本题假设。',
 refs:[source(2,8,'TI LMR33630EVM · 第 8～12 页布局与铜层'),source(7,33,'TI LMR33630 · 第 33 页布局建议')],
 widths:{VIN:1.2,SW:1.2,VOUT:1.2,GND:.8,FB:.25},wide:'SW',
 parts:[terminal('J1','输入',4,14,['VIN','GND']),terminal('J2','输出',54,14,['VOUT','GND']),
 pair('CIN','输入陶瓷','cap',17,14,'VIN','GND',1),
 part('U1','同步 Buck','ic',26,15,9.5,11.5,[['IN','VIN',-4,-3,1.7,2],['PG','GND',-4,1,1.7,2],['SW','SW',4,-3,1.7,2],['FB','FB',4,3],['AG','GND',0,5]]),
 pair('L1','8.2 μH','ind',38,12,'SW','VOUT',0,6,2.25,4.4),
 pair('CO','输出电容','cap',46,14,'VOUT','GND',1),
 pair('R1','80.4 kΩ','res',39.5,25,'FB','VOUT'),pair('R2','20 kΩ','res',31.5,25,'GND','FB')]
},s=>{set(s,'CIN',9,14);set(s,'R1',43,29);set(s,'R2',31,29)},(s,w,good,start)=>{
 w('VIN',1.2,'J1.1','CIN.1');w('GND',1.2,'J1.2','CIN.2');
 w('VOUT',1.2,'L1.2','CO.1','J2.1');w('GND',.8,'CO.2','J2.2');
 w('GND',.6,'U1.AG',via(s,'GND',26,22.5));
 if(start)return;
 w('VIN',1.2,'CIN.1','U1.IN');w('GND',1.2,'CIN.2','U1.PG');
 w('SW',1.2,'U1.SW','L1.1');w('FB',.25,'R2.2','R1.1');
 w('GND',.4,'R2.1',via(s,'GND',s.parts.R2.x-2,s.parts.R2.y+2));
 if(good){
    w('FB',.25,'U1.FB',[33.5,21.5],'R2.2');
    w('VOUT',.4,'L1.2',[41,22],[41.5,22.5],'R1.2');
 }else{
    w('FB',.25,'U1.FB',[33,18],'R2.2');
    w('VOUT',.4,'L1.2',[41,22],[45,26],'R1.2');
 }
});
add({
 title:'去耦与参考平面',lesson:35,product:1,w:50,h:32,slot:[33,5,37,24],subtitle:'3.3 V 数字电源 · 时钟回流',
 aim:'给 MCU 的供电脚就近去耦，检查时钟线下方的底层参考铜有没有被割断。',
 lessonText:'去耦要同时看电源和地的连接。快速电流需要一条短的闭合路径。时钟跨过参考面的缺口时，回流可能被迫绕行，即使信号本身测起来导通。',
 exercise:'C1 到电源脚和地脚的顶层回路合计 ≤ 11 mm，投影面积 ≤ 23 mm²。时钟线至少 97% 的长度要有连通的底层参考铜。可以补铜，也可以改变路线。',
 tip:'先把 C1 的两个焊盘与 U1 的 V、G 对齐，分别接回对应脚。底层视图中检查缺口，必要时用「补上参考铜」。',
 limits:'时钟指标按投影采样覆盖率判断，未模拟频率相关回流密度、辐射或封装电感。参考缺口是铜层禁布区，不是板材开槽。',
 refs:[source(3,6,'ADI MT-101 · 第 6 页去耦示意')],
 widths:{VDD:.8,GND:.8,CLK:.25},
 parts:[terminal('J1','3.3 V',4,13,['VDD','GND']),
 pair('C1','100 nF','cap',15.5,13,'VDD','GND',1),
 part('U1','MCU','ic',24,13,9.6,9,[['V','VDD',-4,-2],['G','GND',-4,2],['CK','CLK',4,1]]),
 part('U2','时钟输入','ic',44,16,7,9,[['CK','CLK',-3,-2],['G','GND',-3,2]])]
},s=>set(s,'C1',9,13),(s,w,good,start)=>{
 w('GND',.8,'U2.G',via(s,'GND',41,21));
 w('CLK',.25,'U1.CK','U2.CK');
 if(start)return;
 w('VDD',.8,'J1.1','C1.1','U1.V');w('GND',.8,'J1.2','C1.2','U1.G');
 w('GND',.6,'U1.G',via(s,'GND',18.5,17.5));
});

add({
 title:'RS-485 总线末端',lesson:42,product:4,w:52,h:32,subtitle:'半双工 · 末端 120 Ω',
 aim:'同样并了 120 Ω，接在一根长支路尽头和跨在总线末端会有什么区别？把终端移回接口，比较两线的路径。',
 lessonText:'这块板设定在总线的物理末端。把 A、B 从接口成对送到收发器，终端跨在主路径上。如果电阻通过长支路接到主干，信号沿支路传播再返回，瞬间的端接效果会受影响。中间节点不要照搬两端的终端。',
 exercise:'A、B 各 ≤ 38 mm，长度差 ≤ 1 mm。至少 85% 路径有底层参考铜，至少 85% 成对邻行。末端电阻两脚分别离 J1 对应脚 ≤ 6 mm，支路 ≤ 1.5 mm。',
 tip:'旋转 RT，让 1 脚对 A、2 脚对 B，放到 J1 左侧。让两条主线直接经过 RT 两个焊盘。试着只把其中一条绕出长弯，再检查差值。',
 limits:'成对邻行按两条中心线相距 2～4 mm 且局部平行计算，来自本题接口的 3 mm 脚距。这里不求差分阻抗、时延或眼图。120 Ω 是本例匹配负载，不能用间距反推阻抗。',
 refs:[source(4,3,'TI · RS-485 设计指南，拓扑与端接')],
 widths:{A:.4,B:.4,GND:.6},
 parts:[part('U1','总线收发器','ic',10,16,9.8,9,[['A','A',4,-1.5],['B','B',4,1.5],['G','GND',-4,0]]),
 pair('RT','120 Ω','res',43,16,'A','B',1,3),terminal('J1','总线末端',48,17.5,['A','B','GND'],3)]
},s=>set(s,'RT',30,16),(s,w,good,start)=>{
 w('GND',.6,'U1.G',via(s,'GND',3.5,16));
 if(start)return;
 if(good){w('A',.4,'U1.A','J1.1');w('B',.4,'U1.B','J1.2')}
 else{
   w('A',.4,'U1.A',[19,14.5],[25,8.5],[38,8.5],[44,14.5],'J1.1');
   w('B',.4,'U1.B',[21,17.5],[23.5,20],[40,20],[42.5,17.5],'J1.2');
   w('A',.4,'RT.1',[30,8.5]);w('B',.4,'RT.2',[30,20]);
 }
});
add({
 title:'电机续流与栅极',lesson:16,product:5,w:54,h:36,subtitle:'有刷电机 · 低侧 NMOS',
 aim:'分清电机运行与 MOS 关断后的两条电流路径。摆放续流二极管，再把串阻与下拉接到真正的栅极附近。',
 lessonText:'Q1 导通时，电流从电源经过电机、漏极和源极回到地。关断后，电机电流保持原方向，经 D1 从 SW 回到 VM。外部引线和器件寄生没有画出，本板只考察接口到二极管的那一段，以及门极驱动的最后一段。',
 exercise:'接口到续流管的两段顶层铜线合计 ≤ 15 mm，回路投影面积 ≤ 45 mm²。包括源极回到输入负端的显式功率路径至少 1.2 mm。栅极串阻至 G ≤ 5 mm，下拉至 G ≤ 7 mm。',
 tip:'先找 D1 的 K 端并连至 VM，A 端连至 SW。RG 串在驱动线上，RPD 从栅极拉到源极参考地。把近端器件排好后再连远端。',
 limits:'只有板上路径的几何估计。这里没有计算反向恢复、栅极电荷、瞬态电压或电机线束寄生。判断实际钳位效果仍需检查器件与波形。',
 refs:[source(5,16,'TI · 电机驱动布局，第 16 页栅极驱动布线')],
 widths:{VM:1.2,SW:1.2,GND:1.2,IO:.4,GATE:.6},wide:'SW',
 parts:[terminal('J1','电源',5,19,['VM','GND'],22),terminal('J2','电机',44,11,['VM','SW'],6),
 part('D1','续流管','diode',38,11,4,8,[['K','VM',0,-3,2.5,1.8],['A','SW',0,3,2.5,1.8]]),
 part('Q1','NMOS','mos',39,23,9.8,10,[['D','SW',0,-4,3,1.8],['S','GND',0,4,3,1.8],['G','GATE',-4,0]]),
 pair('RG','100 Ω','res',30,23,'IO','GATE'),pair('RPD','47 kΩ','res',32,27.75,'GATE','GND',1),
 terminal('J3','驱动输入',12,23,['IO'])]
},s=>{set(s,'D1',20,11);set(s,'RG',19,23);set(s,'RPD',23,27.75)},(s,w,good,start)=>{
 w('GND',1.2,'J1.2',[39,30],'Q1.S');
 if(start)return;
 w('VM',1.2,'J1.1','D1.K','J2.1');w('SW',1.2,'J2.2','D1.A');
 w('SW',1.2,[39,14],'Q1.D');
 w('IO',.4,'J3.1','RG.1');w('GATE',.6,'RG.2','Q1.G');
 w('GATE',.4,'RPD.1',[s.parts.RPD.x,23]);w('GND',.4,'RPD.2',[s.parts.RPD.x,30]);
});
add({
 title:'接口瞬态保护',lesson:108,product:8,w:48,h:28,subtitle:'单线信号 · TVS 近端泄放',
 aim:'让外来瞬态先经过保护焊盘，再到芯片。比较长分支与直接穿过焊盘的走法，并检查保护管地端。',
 lessonText:'TVS 的返回路径也属于钳位回路。长支线和远处才接地的过孔会引入额外寄生电感。即使直流网络相同，强瞬态下芯片端看到的电压也可能不同。',
 exercise:'信号主线直接穿过保护焊盘，入口到保护点 ≤ 7 mm 且此前不换层。地端至接地过孔或通孔地焊盘的顶层走线 ≤ 3 mm，至少 0.6 mm 宽，并接入主参考面。',
 tip:'把 D1.1 放在 J1.1 与 U1.IN 之间，靠近入口。D1.2 先在顶层引出一小段线，然后放地过孔。切到底层看它是否落在接地铜区里。',
 limits:'检查几何顺序与回流连接，不仿真 ESD 放电。测试规则只适用于本练习，不能用来声明产品通过抗扰度或安全认证。',
 refs:[source(6,4,'TI · ESD 保护器件的 PCB 布局，第 4 页起')],
 widths:{SIG:.4,GND:.8},
 parts:[terminal('J1','外部接口',5,13.5,['SIG','GND'],7),pair('D1','TVS','tvs',10,12,'SIG','GND',1),
 part('U1','逻辑输入','ic',39,12,10,10,[['IN','SIG',-4,-2],['G','GND',-4,2]])]
},s=>set(s,'D1',24,17),(s,w,good,start)=>{
 w('GND',.8,'U1.G',via(s,'GND',35,16));
 if(start)return;
 w('SIG',.4,'J1.1','U1.IN');
 if(!good)w('SIG',.4,'D1.1',[24,10]);
 w('GND',.8,'D1.2',good?via(s,'GND',10,16):via(s,'GND',15,19));
});
globalThis.LabBoard={list,source,part,pair,terminal,wire,via,set};
})();
