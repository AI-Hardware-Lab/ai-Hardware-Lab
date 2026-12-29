/* Offline exercises with synthetic tables and schematic board zones. Only user-clicked readings open external documents. */
(()=>{
'use strict';
const sheets=[],layouts=[];
const sheet=(n,name,goal,head,rows,answer,ask,unit,value,reason)=>sheets.push({n,name,goal,head:head.split('|'),rows:rows.map(r=>r.split('|')),answer,ask,unit,value,reason});
const layout=(n,name,goal,blocks,part,where,routes,route,reason,book,url)=>layouts.push({n,name,goal,blocks:blocks.split('|'),part,where,routes,route,reason,book,url});
sheet(13,'PMOS 的栅压与导通电阻','实际 VGS = −2.5 V。需要查到该驱动下的保证值，且 2 A 连续电流的通道损耗不得超过 0.20 W。表中数据均在 25 ℃。','候选|VGS(th) 典型|测试 VGS|RDS(on) 最大',
 ['P1|−0.8 V|−4.5 V|20 mΩ','P2|−1.1 V|−2.5 V|42 mΩ','P3|−0.6 V|−2.5 V|75 mΩ'],1,'符合要求的候选，在给定电流下最大通道损耗是多少？','mW',168,
 'P1 的 20 mΩ 只在更强的驱动下保证。P2 在指定条件下保证 42 mΩ，2² × 42 = 168 mW。P3 会达到 300 mW。阈值只表示开始出现少量电流。');
sheet(17,'LDO 的压差与额定电流','输入最低 3.55 V，要求输出 3.3 V，满载 300 mA。选在规定全温条件下同时满足电流和压差的一款。','候选|额定电流|压差典型|压差最大',
 ['L1|500 mA|110 mV|280 mV @ 300 mA','L2|200 mA|90 mV|150 mV @ 200 mA','L3|500 mA|140 mV|210 mV @ 300 mA'],2,'刚好在最低输入时，扣掉保证压差后还有多少余量？','mV',40,
 '可用压差为 250 mV。L1 典型值看起来够，全温上限却超出预算。L2 电流不够。L3 还有 250−210 = 40 mV，仍要另核对瞬态与发热。');
sheet(18,'电感饱和与铜损','Buck 平均电感电流 1 A，三角纹波 0.4 A 峰峰值。要求饱和电流至少为峰值的 1.2 倍，额定温升电流至少 1.1 A。表中 Isat 使用相同的电感下降判据。','候选|Isat 最小|温升电流|DCR 最大',
 ['M1|1.6 A|1.2 A|85 mΩ','M2|1.3 A|1.4 A|40 mΩ','M3|2 A|0.8 A|120 mΩ'],0,'选中型号仅计 1 A 直流分量产生的铜损上界？','mW',85,
 '峰值是 1.2 A，乘 1.2 后要求 1.44 A。M2 饱和裕量不足，M3 温升额定偏小。M1 的 1² × 85 = 85 mW，完整核算还要计入纹波与磁芯损耗。');
sheet(29,'运放的输入与输出范围','3.3 V 单电源。输入共模区间 0.10～1.50 V。闭环增益 2，负载 10 kΩ，需要覆盖 0.20～3.00 V 输出。比较表中保证范围。','候选|输入共模|输出范围|GBW 典型',
 ['A1|0.3～3.2 V|0.05～3.2 V|5 MHz','A2|0～2.7 V|0.1～3.1 V|2 MHz','A3|0～3.3 V|0.07～2.9 V|8 MHz'],1,'按单极点模型，所选型号典型闭环带宽约为多少？','MHz',1,
 'A1 在低端可能离开共模范围。A3 输出无法保证 3.00 V。A2 在所给负载下两项都满足，典型带宽约为 2 MHz / 2，尚需核查转换速率。');
sheet(40,'开漏输出的低电平保证','3.3 V 总线，用 2.2 kΩ 上拉，要求 VOL ≤ 0.4 V。选出表中有充分保证的一款，按测试电流范围内电流越小 VOL 越低判断。','候选|灌电流|VOL 典型|VOL 最大',
 ['B1|1 mA|0.08 V|0.3 V','B2|3 mA|0.2 V|未给出','B3|2 mA|0.12 V|0.35 V'],2,'当总线为 0.4 V，电阻提供多少 mA？','mA',2.9/2.2,
 '需要 (3.3−0.4)/2.2 ≈ 1.318 mA。B1 的测试电流太小，B2 缺最大值。B3 在更大灌电流下仍保证不超过 0.35 V。还应另外检查上升时间。');
sheet(53,'MLCC 的偏压与容差','电源轨最高 5.25 V。按本项目要求，耐压至少 10 V。考虑表中最差直流偏置和负容差，容量至少为 5 µF，暂忽略其他影响。','候选|规格|偏置后保留|容差',
 ['C1|10 µF / 16 V|70%|±20%','C2|10 µF / 10 V|50%|±10%','C3|22 µF / 6.3 V|80%|±20%'],0,'所选型号按题意折算的最小容量？','µF',5.6,
 'C3 不满足项目耐压要求。C2 最小仅 4.5 µF。C1 按 10 × 0.70 × 0.80 得 5.6 µF。此例按题设相乘，实际需核对原曲线采用的基准。');
layout(34,'把旁路电容放在哪','U2 的 VDD 有快速脉动电流。给这组供电引脚放置高频旁路电容。','电源入口|稳压器|U2 VDD','Cdec',2,
 ['从主电源入口绕行后再接引脚','引脚与电容短接，回到邻近的完整地平面','电容只接信号地长支线'],1,
 '要缩短高频充放电回路。电源入口的大容量器件和芯片旁的高频旁路承担不同任务。','TI · SLVA959B 电机驱动布局','https://www.ti.com/lit/an/slva959b/slva959b.pdf');
layout(18,'缩小 Buck 换流回路','QH 与 QL 构成半桥。安排高频输入电容，并选择反馈线的走向。','输入端子|QH / QL|输出端','CIN',1,
 ['从输出电容端取样，避开 SW 铜区','从电感的 SW 侧直接取样','把反馈线与 SW 长距离并排'],0,
 '输入高频电容要靠近半桥，减少快速切换电流的回路面积。反馈在电感后取样，敏感走线与开关节点保持距离。','TI · SLUP432 降压变换器设计','https://www.ti.com/lit/ml/slup432/slup432.pdf');
layout(45,'接口防护的先后顺序','外部扰动从 J1 进入。选择信号线上的保护件位置，并为泄放电流规划回路。','J1 入口|中部过孔|接收器','TVS',0,
 ['绕到接收器旁，再接回入口','保护器件从主线拉出长支节','信号先经过保护焊盘，回流路径短且直接'],2,
 '保护件应靠近扰动入口，先把脉冲导向规划好的参考回路，再把受保护的线路带向芯片。长支线和长地线会引入额外电感。','TI · SLVA680A ESD 布局指南','https://www.ti.com/lit/an/slva680a/slva680a.pdf');
layout(27,'四线取样的起点','大电流从电源经分流电阻流向负载。选择独立检测线对的引出位置。','电源铜区|分流焊盘|负载连接器','SENSE',1,
 ['沿大电流铜箔任取两点','按焊盘定义独立、成对引出到差分输入','只引正端，负端任取远端地'],1,
 '取样点应符合分流器的焊盘与 Kelvin 引出定义。混入载流铜箔和焊点的一段电阻就可能使读数系统性偏大。','Analog Devices · 分流器焊盘与电流测量','https://www.analog.com/en/resources/analog-dialogue/articles/optimize-high-current-sensing-accuracy.html');
layout(36,'晶体和负载电容','给 MCU 的外部晶体时钟放置谐振器件，尽量降低杂散耦合。','OSC 引脚|时钟测试口|PWM 区','XTAL',0,
 ['晶体下方穿过快速 PWM','拉长晶体线以便绕到外接排针','尽量短接振荡引脚，并避开快速信号'],2,
 '晶体回路对寄生参数和干扰敏感。外部测试点会引入负载，实际按系列参考设计核对接地、防护和布局。','ST · AN2867 振荡器布局示例','https://www.st.com/resource/en/application_note/cd00221665.pdf');
layout(42,'RS-485 的终端位置','图示为线性主干从左向右延伸的末段。左侧仍连着其余总线，另一物理端已终端匹配。安排余下的一只终端。','上游节点|中间节点|末端节点','RT',2,
 ['跨在末端线对之间，各接收支线尽量短','每个中间节点再并一个相同终端','末端只接一根信号线到地'],0,
 '对这条双端匹配的线性总线，终端在两个物理末端，接收器用短支线接入。随意增加终端会加重驱动负载。','TI · SLLA272D RS-485 设计指南','https://www.ti.com/lit/an/slla272d/slla272d.pdf');

const opts=['A','B','C'];
let mode='library',index=1,checked=false;
function open(cmd,k){
 mode=cmd;index=k||1;checked=false;
}
function board(item,state){
 const selected=state.a[0]==null||state.a[0]===''?-1:Number(state.a[0]);
 return `<svg class="clBoard" viewBox="0 0 540 227" aria-label="三块候选区域，按钮可以改变元件位置" role="img">
 <rect x="1" y="1" width="538" height="225" rx="15" fill="#113e3a"/>
 <g fill="none" stroke="#689b83" stroke-width="2"><path d="M24 93H69L86 103H233L255 90H322L365 116H517"/><path d="M24 103H65L82 113H237L259 100H318L361 126H517"/></g>
 ${item.blocks.map((b,i)=>`<g transform="translate(${90+i*180} 0)">
 <rect x="-67" y="21" width="134" height="57" rx="6" fill="#132d2e" stroke="#89bfae"/>
 ${[-45,-27,-9,9,27,45].map(x=>`<path d="M${x} 14v8 M${x} 78v9" stroke="#caad7e" stroke-width="7"/>`).join('')}
 <text x="0" y="56" text-anchor="middle" fill="#effff8" font-size="17">${b}</text>
 <rect x="-57" y="137" width="114" height="47" rx="6" fill="${selected===i?'#235d52':'#113e3a'}" stroke="${selected===i?'#78f2ca':'#629b8d'}" stroke-width="1.5" stroke-dasharray="${selected===i?'none':'5 4'}"/>
 ${selected===i?`<path d="M-43 137V106L-27 88M43 137V108L27 88" fill="none" stroke="#86edbd" stroke-width="4"/><rect x="-46" y="145" width="92" height="30" rx="3" fill="#e4c18e"/><rect x="-32" y="142" width="64" height="36" rx="3" fill="#142a2e"/><text y="166" fill="white" text-anchor="middle" font-size="16">${item.part}</text>`:''}
 <text y="210" text-anchor="middle" fill="#cbebe1" font-size="17">区域 ${opts[i]}</text></g>`).join('')}
 </svg>`;
}
const type=()=>mode==='sheet'?'sheets':'layouts';
function recordOf(g){return g[type()][index]??={passed:false,tries:0,a:[]}}
function evaluate(item,state,isSheet){
 const first=state.a[0]!==''&&+state.a[0]===(isSheet?item.answer:item.where);
 const second=isSheet?LabDrills.grade({answer:item.value,tol:Math.abs(item.value)*.012},state.a[1]):state.a[1]!==''&&+state.a[1]===item.route;
 return {first,second,ok:first&&second};
}
function render(page,{g,esc,button,lessonName}){
 const link=(mode,list,key)=>list.map((x,i)=>button(mode+':'+(i+1),' <small>第 '+x.n+' 课'+(g[key][i+1]?.passed?'　✓ 已通过':'')+'</small><b>'+esc(x.name)+' ↗</b>')).join('');
 if(page==='library')return `<div class="lcBox"><h3>数据手册训练 · ${sheets.length} 组</h3><p>先从条件与保证值中选择合适的器件，再计算余量、损耗或等效参数。下表均为自编教学数据，不对应具体商品。</p><div class="lcTasks clTiles">${link('sheet',sheets,'sheets')}</div></div>
 <div class="lcBox"><h3>PCB 评审 · ${layouts.length} 张练习板</h3><p>先选放置区域，再选走线方式。图中表示功能区域，电气连接以题意为准。可在解析中查阅可选的原厂扩展资料。</p><div class="lcTasks clTiles">${link('layout',layouts,'layouts')}</div></div>`;
 const isSheet=page==='sheet',list=isSheet?sheets:layouts,x=list[index-1],s=recordOf(g);
 const {first,second,ok}=evaluate(x,s,isSheet);
 const choose=(list,k)=>`<div class="${k?'clRoutes':'lcTasks clTiles'}">${list.map((name,j)=>button('cl'+k+':'+j,esc(name),'','aria-pressed="'+(s.a[k]===String(j))+'" '+(checked?'disabled':''))).join('')}</div>`;
 return `<div class="lcRow"><h3>${esc(x.name)}</h3>${button('library','返回专项列表')}</div><div class="lcCase">${esc(x.goal)}</div>
 <div class="lcBox">${isSheet?`<small>教学数据 · 同一题只比较表中给出的条件</small>
 <table class="clTable"><thead><tr>${x.head.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>
 ${x.rows.map((a,j)=>`<tr class="${String(j)===s.a[0]?'high':''}">${a.map(t=>'<td>'+esc(t)+'</td>').join('')}</tr>`).join('')}</tbody></table>
 <h3>1　选择符合条件的器件</h3>${choose(x.rows.map(r=>r[0]),0)}
 <h3>2　${esc(x.ask)}</h3><label class="lcNumber"><input id="clValue" type="text" value="${esc(s.a[1]||'')}" maxlength="42" placeholder="按右侧单位填写" aria-label="计算值" ${checked?'disabled':''}> <b>${esc(x.unit)}</b></label>`:
 `<small>功能区示意 · 铜线仅标示相邻关系，实际引脚和布线不按比例</small>${board(x,s)}
 <h3>1　给 ${esc(x.part)} 选择合适的放置区域</h3>${choose(x.blocks.map((b,i)=>opts[i]+' · '+b),0)}
 <h3>2　选择配套的布线方式</h3>${choose(x.routes,1)}`}
 <p id="clError" role="alert"></p><div class="lcBar">${checked?button('clRetry','重新作答'):button('clSubmit','核对两项','primary')}${button('run:course:'+x.n,lessonName(x.n)+' ↗')}</div>
 ${checked?`<div class="lcFeedback ${ok?'ok':'retry'}"><b>第 1 项${first?' ✓':' 待纠正'}　 第 2 项${second?' ✓':' 待纠正'}</b><p>参考结论为 ${isSheet?esc(x.rows[x.answer][0])+'，'+LabDrills.fmt(x.value)+' '+esc(x.unit):opts[x.where]+' 区，'+esc(x.routes[x.route])}。</p><p>${esc(x.reason)}</p>
 ${!isSheet?`<a target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">扩展阅读 · ${esc(x.book)}（需联网）↗</a>`:''}</div>`:''}
 <div class="lcRow clBottom"><small>累计尝试 ${s.tries} 次　${s.passed?'曾通过 ✓':''}</small>${index<list.length?button(mode+':'+(index+1),'下一题 →'):button('library','完成，回到列表')}</div></div>`;
}
function apply(cmd,i,{g,record,save,draw}){
 const s=recordOf(g),isSheet=mode==='sheet',x=(isSheet?sheets:layouts)[index-1];
 if(cmd==='clRetry'){s.a=[];checked=false}
 if(!checked&&(cmd==='cl0'||cmd==='cl1'))s.a[+cmd.at(-1)]=String(i);
 if(cmd==='clSubmit'&&!checked){
   if(!s.a[0]||!s.a[1]||isSheet&&!Number.isFinite(LabDrills.number(s.a[1]))){document.getElementById('clError').textContent='两项都填好后再提交，计算题只填数字。';return}
   const {ok}=evaluate(x,s,isSheet);s.tries++;s.passed||=ok;checked=true;
   if(globalThis.LabPath)LabPath.record(g,x.n,isSheet?'sheet':'layout',x.id||index,ok,{type:isSheet?'datasheet':'layout',label:isSheet?'手册条件与规格':'PCB 位置与走线'});
   record(4,ok,x.n);
 }
 save();draw();
 if(checked)document.querySelector('#learnBody .lcFeedback')?.scrollIntoView({block:'nearest'});
}
function typeValue(g,text){recordOf(g).a[1]=text}
globalThis.LabClinic={sheets,layouts,sheet,layout,render,apply,open,typeValue,evaluate};
})();
