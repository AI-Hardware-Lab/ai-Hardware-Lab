/* Two-layer layout reviews. Enlarged local drawings, not fabrication files.
   Each lesson points to the closest board-level issue. */
(()=>{
'use strict';
const refs={
 mix:['ADI · 混合信号 PCB 布局','https://www.analog.com/en/resources/analog-dialogue/articles/what-are-the-basic-guidelines-for-layout-design-of-mixed-signal-pcbs.html'],
 loop:['ADI · 降压板布线示例','https://www.analog.com/media/en/technical-documentation/data-sheets/adp1828.pdf'],
 gate:['TI · 电机驱动布局','https://www.ti.com/lit/an/slva959b/slva959b.pdf'],
 esd:['TI · ESD 布局','https://www.ti.com/lit/an/slva680a/slva680a.pdf'],
 kelvin:['ADI · 大电流取样','https://www.analog.com/en/resources/analog-dialogue/articles/optimize-high-current-sensing-accuracy.html'],
 bus:['TI · RS-485 设计指南','https://www.ti.com/lit/an/slla272d/slla272d.pdf'],
 therm:['TI · 稳压器散热布局','https://www.ti.com/lit/ug/slvu416/slvu416.pdf']
};
const items=[];
const t=(x,y,s,col='#e6f6f2',size=16)=>`<text x="${x}" y="${y}" fill="${col}" font-size="${size}" text-anchor="middle">${s}</text>`;
const path=(shape,w=7,fill='#e9aa61',dash='')=>`<path d="${shape}" stroke="${fill}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
const alt=(shape,w=7)=>path(shape,w,'#5bcac3');
const copper=(x,y,w,h,c='#a87440')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${c}" stroke="#ffce80" stroke-opacity=".65"/>`;
const pad=(x,y,s=9)=>`<circle cx="${x}" cy="${y}" r="${s}" fill="#ffd185" stroke="#ffe7be" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="${s*.42}" fill="#103b39"/>`;
const edge=(x,y,name)=>pad(x,y,13)+t(x,y-26,name);
const chip=(x,y,s,w=108,h=78)=>`<g transform="translate(${x},${y})">
 ${[-1,1].map(m=>[-1,0,1].map(j=>copper(m*(w/2+6)-10,j*h*.3-5,20,10,'#b1afa0')).join('')).join('')}
 <rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="5" fill="#12282d" stroke="#518283" stroke-width="1.8"/>
 <circle cx="${10-w/2}" cy="${10-h/2}" r="3" fill="#a1c6c0"/>${t(0,6,s,'#eefffa',17)}</g>`;
const smd=(x,y,s,vertical=false)=>`<g transform="translate(${x},${y}) rotate(${vertical?90:0})">${copper(-30,-14,60,28,'#a2a89e')+copper(-16,-13,32,26,'#394341')}</g>`+t(x+(vertical?47:0),y-(vertical?-5:25),s);
const gnd=(x,y)=>pad(x,y,8)+t(x,y+23,'GND','#afdcd8',13);
const add=(title,request,points,good,b,c,why,review,src,paint)=>items.push({id:items.length+1,title,request,points,good,alts:[b,c],why,review,src,paint});
add('数字电源旁路','U1 边沿来临时，电源脚先跌落。哪处布局最值得调整？',
 [[192,220,'C1 与供电脚的距离'],[94,215,'电源入口焊盘'],[618,247,'芯片旁的地过孔']],
 '把 C1 移到 U1 供电脚旁，缩短两端连接','让 C1 更靠近板边，增加电容到芯片的距离','保留长支路，只增大接口的焊盘',
 '电容和芯片之间过长的连接会增加寄生电感。把去耦回路压小，同时缩短回地路径。',
 '对比 U1 电源脚与电容焊盘处的瞬态压降，探头采用相同的短接地方式。','mix',ok=>{
 const x=ok?451:192;
 return path('M95 168H512',11)+path('M'+x+' 168V196')+alt('M'+x+' 244V266')+smd(x,220,'C1',true)+gnd(x,266)+chip(575,168,'U1')+alt('M636 191V244')+gnd(636,244)+edge(95,168,'5V IN')+t(460,144,'VDD')+t(354,68,ok?'旁路紧靠电源端':'电源入口与数字负载');});
add('时钟与回流','下层蓝绿色区域为 GND。时钟边沿很快，检查信号正下方的回流条件。',
 [[143,217,'驱动端'],[382,142,'参考面开槽'],[607,95,'接收端']],
 '让高速线全程经过连续的参考面','将高速线沿长槽中心平行布置','把两端 GND 改成更细的长线',
 '沿槽绕行使回流面积增大。整改图把时钟移到参考面连续的区域。虚线只标可能的回流方向。',
 '同时检查参考面、换层点与邻近地过孔。观察接收端振铃和相邻线上的尖峰。','mix',ok=>
 copper(45,48,660,242,'#226a69')+'<rect x="350" y="43" width="66" height="183" rx="5" fill="#0b302e"/>'+
 path(ok?'M171 160L270 259H480L579 160':'M171 160H579')+
 path(ok?'M579 174L480 273H270L171 174':'M579 174H482L421 243H345L279 174H171',3,'#95eee0','10 7')+
 chip(110,160,'CLK')+chip(640,160,'RX')+t(383,74,'槽')+t(206,77,'底层 GND')+t(569,320,'虚线　回流示意'));
add('模拟输入与快边沿','低幅传感信号出现与时钟同步的尖峰。检查两路走线。',
 [[119,90,'传感接口'],[620,242,'时钟接收端'],[355,170,'两条线的平行区']],
 '拉开间距并缩短并行段，保留完整参考面','把模拟输入再贴近时钟以节省空间','将两条信号合并到同一个网络',
 '平行靠近会增大耦合。优先在布局阶段分开高阻模拟线与高摆幅快边沿。',
 '固定输入，用示波器同时看传感器输入和时钟边沿的对应关系。','mix',ok=>
 alt(ok?'M102 130H651':'M102 130H174L213 169H555L594 130H651')+
 path(ok?'M102 239H651':'M102 239H174L223 190H545L594 239H651')+
 edge(102,130,'SENSE')+edge(651,130,'ADC')+edge(102,239,'CLK')+edge(651,239,'DIN')+t(361,76,ok?'不同通道分开布线':'高阻模拟与数字时钟'));
add('分流器取样','铜色宽线载流，细线接差分放大器。找出读数多算压降的位置。',
 [[355,124,'取样线的分叉点'],[96,184,'电流输入焊盘'],[569,277,'放大器输出方向']],
 '在分流器的规定取样端分别引出两根独立细线','从最远的两个供电连接器直接取样','把取样线与主载流铜箔共用更长距离',
 '采样分叉在电阻以外时，部分铜阻也计入测量。按分流器手册在指定焊盘处取样。',
 '比较负载变化时的换算电流。核对分流器温漂，避免把铜箔误差当成放大器失调。','kelvin',ok=>{
 const x=ok?350:220,y=ok?410:532;
 return path('M92 115H668',25)+alt('M'+x+' 115V207L318 255',4)+alt('M'+y+' 115V207L442 255',4)+
 edge(92,115,'I IN')+edge(668,115,'I OUT')+smd(380,115,'RSH')+pad(x,115,6)+pad(y,115,6)+chip(380,255,'SENSE');});
add('电源支路瓶颈','负载工作时供电明显跌落。相同铜厚下，先看哪一段的直流电阻？',
 [[138,180,'入口焊盘'],[378,178,'中间缩颈段'],[622,188,'负载焊盘']],
 '在规则允许的范围内增宽缩颈，缩短路径','沿着原来的窄线继续绕行','只把负载输入脚的丝印加粗',
 '给定电阻率与铜厚，走线直流电阻随长度增加而增加，随有效宽度增加而减小。',
 '负载工作时直接比较两端压降。验证电流、温升、铜厚和制板能力，不能从示意图读取允许电流。','gate',ok=>
 path('M92 152H240 M520 152H668',30)+path('M240 152H520',ok?30:5)+alt('M92 266H668',26)+edge(92,152,'VIN')+edge(668,152,'LOAD')+edge(92,266,'GND')+edge(668,266,'GND')+t(380,85,ok?'连续载流铜箔':'供电路径'));
add('降压电源的反馈','反馈线从输出端回到芯片。检查它和高变化率 SW 节点的位置关系。',
 [[137,93,'输入正端'],[630,225,'稳压输出端'],[365,161,'反馈和 SW 的相邻区']],
 '从输出电容附近取样，反馈线远离 SW 铜箔','把反馈线贴着 SW 全程并行','把反馈取样点直接改接电感的开关端',
 'SW 是高变化率节点。反馈线路需避开它和电感的强干扰区域。供电高频回路也要紧凑。',
 '确认稳态负载下的输出，再看负载变化前后的过冲与恢复。反馈端测量需考虑探头引入的负载。','loop',ok=>
 path('M98 138H664',12)+copper(263,116,175,43)+alt(ok?'M570 138V256H303L257 211V161':'M570 138V180H296L275 161H257',4)+
 edge(98,138,'VIN')+chip(198,138,'BUCK')+smd(493,138,'L1')+edge(664,138,'VOUT')+
 t(350,103,'SW')+t(326,ok?282:213,'FB')+path('M617 138V187M617 245V266')+smd(617,216,'Cout',true)+gnd(617,266));
add('栅极驱动回路','驱动器和 MOS 管相距不远，开关沿却出现较强振铃。先检查哪段回路面积？',
 [[302,127,'栅极驱动与回流'],[628,102,'管子右侧焊盘'],[605,265,'源极测试点']],
 '把驱动和对应的源极回流靠拢，缩短回路','把源极回流继续绕板一周','把栅极串阻移出电路并让栅极悬空',
 '驱动电流需要经过源极参考返回。过大的环路面积会引入额外寄生电感。栅极串阻宜靠近控制端。',
 '核对栅源波形和开关瞬间的过冲，结合器件手册与驱动电流选择串阻。','gate',ok=>
 path('M180 152H533')+alt(ok?'M180 176H533':'M180 176H234V285H488V176H533')+
 chip(120,152,'DRV')+chip(594,152,'Q1')+smd(466,152,'RG')+
 t(342,119,'GATE')+t(341,ok?210:311,'SOURCE RETURN')+alt('M655 176H677V256')+edge(677,256,'TP'));
add('接口静电防护','从左端连接器追踪信号，检查瞬态电流最先遇到什么。',
 [[648,138,'接收芯片'],[400,143,'保护器件的分支'],[108,242,'安装孔外侧']],
 '让信号先经过靠近连接器的保护焊盘，缩短保护回路','让 TVS 留在远端，增加T形支线','先经过芯片引脚，再从芯片后引出长线到 TVS',
 '长支线增加保护路径的寄生电感。使保护器件接近入口，并沿规划的短路径回到参考面。',
 '检查接插件至保护件再到内部线路的顺序。这里只做图面检查，不进行实物放电。','esd',ok=>{
 const x=ok?158:400,y=ok?160:243;
 return path('M84 129H587')+path('M'+x+' 129V'+(y-26))+alt('M'+x+' '+(y+24)+'V'+(y+48))+gnd(x,y+48)+smd(x,y,'TVS',true)+
 edge(84,129,'J1')+chip(646,129,'IO')+t(335,74,'DATA');});
add('差分总线分支','两根线同向传输差分信号。节点接入位置会不会形成长支线？',
 [[130,156,'总线入口'],[636,156,'总线出口'],[384,222,'收发器与主干的距离']],
 '靠近主干放置收发器，缩短两根分支','让分支延伸到板边后再折返','把任意中间节点都改成固定的终端负载',
 '较长的支线会带来反射和波形畸变。允许的支线长度与边沿、传播速度及拓扑有关。',
 '检查终端所在位置，核对线缆与收发器的手册，观察远近两端的差分波形。','bus',ok=>{
 const y=ok?192:282;
 return path('M82 90H673M308 90V'+y+'H319')+alt('M82 119H673M452 119V'+y+'H441')+
 pad(82,90)+pad(82,119)+pad(673,90)+pad(673,119)+t(82,60,'A / B')+t(673,60,'A / B')+
 chip(380,y,'节点');});
add('线性稳压散热','同样的输入、负载和环境下，稳压器温升太高。图中散热焊盘按手册接地。',
 [[379,171,'散热焊盘附近的有效铜面积'],[96,123,'输入焊孔'],[669,120,'输出焊孔']],
 '按封装手册扩展同网散热铜面，评估散热过孔','用热隔离槽把芯片与大块散热铜彻底隔开','缩窄供电与地到极限，利用铜线降压散热',
 '热量通过封装与 PCB 传播。仅对手册允许的焊盘和网络铺铜，散热过孔还要配合焊接工艺。',
 '先核算损耗和结温裕量。PCB 铜面积、层数与环境都会改变温升。','therm',ok=>
 copper(ok?194:346,ok?202:197,ok?374:68,ok?99:53,'#347c75')+
 path('M99 158H316M444 158H655',12)+alt('M380 180V220',20)+chip(380,158,'LDO')+
 edge(99,158,'VIN')+edge(655,158,'OUT')+
 (ok?[240,310,380,450,520].map(x=>pad(x,234,7)+pad(x,273,7)).join(''):pad(380,230,7))+
 t(380,79,'GND 散热焊盘'));
add('环境温度测量','传感器想测空气温度，读数却随功耗上升。先查看热源与测量点的位置。',
 [[100,128,'板边接口'],[420,176,'传感器与发热区'],[633,271,'安装孔']],
 '让传感器远离发热部件并评估通风与热路径','把传感器贴到稳压器的散热铜皮上','把标定偏置固定为最大负载时的差值',
 '板上热源会使环境温度测量产生偏差。将敏感器件和热源分开，再考虑安装位置、铜箔和气流。',
 '固定环境温度，改变负载，记录上电后不同时间的偏差。','therm',ok=>{
 const x=ok?586:415;
 return '<circle cx="300" cy="163" r="131" fill="#dd8143" opacity=".19"/><circle cx="300" cy="163" r="104" fill="#dd8143" opacity=".22"/>'+
 path('M90 164H244',15)+edge(90,164,'VIN')+chip(303,164,'U1')+t(303,244,'发热区')+
 alt('M'+x+' 144V99H663')+alt('M'+x+' 192V230')+smd(x,168,'NTC',true)+gnd(x,230)+edge(663,99,'ADC');});
add('调试与复测','双层板装好后需要在输入脚附近反复确认电压。哪处最影响表笔接触和短地测量？',
 [[90,205,'端子安装区'],[327,105,'限流电阻封装'],[562,237,'信号和地测试点']],
 '在目标节点和附近参考地各留可接触焊盘','只留一个距离很远的地焊盘并延长接地引线','让测试点留在连接器塑壳正下方',
 '测量需要接触位置和清楚的参考端。目标节点与地应便于夹持，避免误触邻近引脚。',
 '出图前检查测试点间距、阻焊开窗、丝印和装配后的可达性。','mix',ok=>
 path('M86 147H570')+chip(628,147,'IN')+edge(86,147,'J1')+smd(315,147,'R1')+
 (ok?path('M461 147V226',5)+edge(461,226,'TP S')+gnd(533,226):gnd(94,260))+
 t(379,301,ok?'可就近接表':'仅有远端地焊盘'));
const map='12 4 3 1 3 12 3 5 1 3 5 7 7 7 7 7 10 6 6 2 3 2 4 11 3 12 4 4 3 1 1 1 10 1 1 3 2 3 8 2 8 9 5 5 8 7 1 7 9 3 5 3 1 5 1 2 2 12 4 11 3 4 3 3 3 3 1 1 3 3 3 4 5 5 5 10 1 1 10 1 6 1 6 5 2 2 2 2 2 2 2 2 3 9 9 9 4 4 3 3 3 4 10 7 7 7 8 8 5 4 1 2 8 3 12 12 10 5 1 11'.split(' ').map(Number);
function draw(item,ok=false,selected=-1,show=false){
 const points=item.points.map(([x,y,label],i)=>{
    const dx=x>580?-31:35,dy=y<125?38:-45,focus=i===selected;
    return `<g data-region="${i}" style="cursor:pointer"><title>${'ABC'[i]}　${label}</title>
    <circle cx="${x}" cy="${y}" r="34" fill="${focus?'#fff3aa19':'transparent'}" stroke="${focus?'#ffe581':'#d6fffa99'}" stroke-width="2.5" stroke-dasharray="5 5"/>
    <path stroke="white" stroke-width="1.8" d="M${x+dx*.6} ${y+dy*.6}L${x+dx} ${y+dy}"/>
    <circle cx="${x+dx}" cy="${y+dy}" r="17" fill="${focus?'#ffe19a':'white'}"/>${t(x+dx,y+dy+6,'ABC'[i],'#153e40',18)}</g>`;
 }).join('');
 return `<svg class="pcbArtwork" viewBox="0 0 760 356" role="img" aria-label="${item.title} · ${ok?'修订图':'审查图'}"><rect x="1" y="1" width="758" height="354" rx="22" fill="#114e45"/>
 <rect x="14" y="14" width="732" height="328" rx="14" fill="none" stroke="#88beb0" stroke-opacity=".42"/>
 ${[[37,37],[723,37],[37,319],[723,319]].map(([x,y])=>pad(x,y,12)).join('')}
 ${item.paint(ok)}${ok?'':points}</svg>`;
}
globalThis.LabPCB={items,map,refs,draw};
})();
