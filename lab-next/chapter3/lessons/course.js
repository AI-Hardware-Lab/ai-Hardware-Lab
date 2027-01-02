/* PulseLab 第三章 · S-CH3-FULL-01
 * 同一个文件直接供离线页面和 Node 测试加载。不访问 DOM、存储或网络。
 * 所有数值均为题设或简化模型。TP0 是基础板参考点，通信和隔离扩展另标参考。
 */
(function (root, build) {
  'use strict';
  const course = build();
  if (typeof module === 'object' && module.exports) module.exports = course;
  else root.PulseLabCh3 = course;
})(globalThis, function () {
  'use strict';

  const catalog = [
    ['mcu', '3.3', '单片机怎样开始工作'],
    ['adc', '3.4', '把明暗变成数字'],
    ['serial', '3.5 A', '串口、两线与同步接口'],
    ['rs485', '3.5 B', '半双工 RS-485'],
    ['can', '3.5 C', '经典 CAN'],
    ['drive', '3.6', '从控制信号到负载'],
    ['review', '3.7', '保护与整图审查']
  ].map(([route, number, title]) => ({route, number, title, activities: []}));
  const registry = new Map();
  const phases = ['predict', 'baseline', 'inject', 'fault', 'diagnose', 'repair', 'retest', 'done'];
  const stages = {baseline: '正常', fault: '故障', retest: '复测'};
  const GND = 'TP0（GND）';
  const volts = n => n.toFixed(2) + ' V';
  const number = (n, unit, digits = 2) => n.toFixed(digits) + ' ' + unit;
  const pct = n => n + '%';
  const code12 = (v, ref = 3.3) => Math.round(4095 * Math.max(0, Math.min(1, v / ref)));
  const point = (id, label, reference, method, range, normal, fault) =>
    ({id, label, reference, method, range, normal, fault});
  const dc = (id, label, range, normal, fault = normal) =>
    point(id, label, GND, '虚拟直流电压表', range, normal, fault);
  const control = (id, label, entries) =>
    ({id, label, options: entries.map(([value, name]) => ({value: String(value), label: name}))});
  const values = (id, label, numbers, unit) =>
    control(id, label, numbers.map(n => [n, n + unit]));
  // 正确项的解释只在作答后出现。对外视图不含答案或未测读数。
  const ask = (prompt, right, ...others) => ({prompt, right, others});
  function add(route, id, title, controls, model) {
    if (registry.has(id)) throw new Error('重复的练习 ' + id);
    const section = catalog.find(row => row.route === route);
    section.activities.push({id, title});
    registry.set(id, {route, id, title, controls, model});
  }

  // 3.3　先在断电图上核对三个脚，避免只测到稳压器就认为芯片已得到供电。
  add('mcu', 'mcu-power', 'U2 的三只脚都接到了吗？', [
    control('pin', '练习的引脚', [['vdd', 'VDD · 供电'], ['vref', 'VREF · 采样参考'], ['vss', 'VSS · 回流']])
  ], ({pin}) => {
    const paths = [
      ['vdd', 'VDD', 'TP2', '给控制器供电'],
      ['vref', 'VREF', 'TP2', '为采样提供参考电压'],
      ['vss', 'VSS', 'TP0', '为电流提供回路']
    ];
    const [, name, ref, role] = paths.find(row => row[0] === pin);
    return {
      goal: '逐脚确认 U2 的供电、参考和回流，找出断开的那一段。',
      guide: [
        'U2 是控制器。VDD 给它供电，VSS 接地，VREF 为采样提供比较基准。本题 VDD 与 VREF 同接 3.3 V。',
        '只在断电、放电后的虚拟板上查线。测试夹具把每段导线与其余电路隔开，OL 表示该段不通。',
        '先核对三条线，找出断点后修复，再在原来的测点逐一复测。真实板上其他并联路径可能影响读数。'
      ],
      circuit: ['TP2（3V3）→ U2.VDD', 'TP2（3V3）→ U2.VREF', 'U2.VSS → TP0（GND）'],
      points: paths.map(([id, label, reference]) =>
        point(id, 'U2.' + label, reference, '断电 · 隔离线段测阻', '0～0.50 Ω', '0.10 Ω', id === pin ? 'OL（不通）' : '0.10 Ω')),
      predict: ask('正常板上，' + name + ' 应与哪个点直接连通？',
        [ref, name + ' 用来' + role + '。按网络名称找它的另一端。'],
        [ref === 'TP0' ? 'TP2' : 'TP0', '先区分 3.3 V 电源网和回流地。不要把两个网络短接。'],
        ['TP5', 'TP5 是控制器输出的调光信号。它和电源脚的用途不同。']),
      inject: '让接插件松动一处，重新查三段线',
      diagnose: ask('对照三次测阻，哪一段断开了？',
        ['U2.' + name + ' 到 ' + ref, '只有这一段从 0.10 Ω 变为 OL，另外两段仍然连通。'],
        ...paths.filter(row => row[0] !== pin).map(([, label, reference]) =>
          ['U2.' + label + ' 到 ' + reference, '查看 ' + label + ' 的故障记录。0.10 Ω 仍在题设正常范围内。'])),
      repair: ask('保持断电，怎样恢复原网？',
        ['重新接通 ' + name + ' 与 ' + ref, '已恢复这条连接。仍在断电夹具上，三段都要重新测。'],
        ['只换入口储能电容 C1', '测到的是导线中断。入口电容无法接回断开的导线。'],
        ['把三个脚接在一起', '这样会把电源网和地直接连通。虚拟板已拦截。']),
      summary: '三段都恢复到 0.10 Ω。连通只说明这条线接好了，接下来还要看负载突变时芯片脚边的电压。'
    };
  });

  add('mcu', 'mcu-cap', '稳压器正常，脚边为什么仍会掉压？', [
    values('pulse', '电流变化量', [20, 30], ' mA')
  ], ({pulse}) => {
    const near = 3 * +pulse / 5;
    const far = 40 * +pulse / 5;
    return {
      goal: '分清入口储能、稳压器输出稳定和芯片脚边去耦，定位长回路。',
      guide: [
        '小电容 C3 放在芯片脚边，就近提供短时电流，这叫去耦。走线电感会阻碍电流快速改变。',
        '本题规定电流在 5 ns 内线性上升，近端回路 3 nH、远端 40 nH。用 L × ΔI / Δt 估算走线电感造成的瞬时压差。',
        '用纳亨（nH）、毫安（mA）和纳秒（ns）代入，结果是毫伏（mV）。只比较这部分压差，忽略电容压降、损耗和振铃。'
      ],
      circuit: ['5V → U1 → TP2（3V3）', 'TP2 → U2.VDD，U2.VSS → TP0', 'C3 100 nF 紧靠 U2.VDD，短路径回到 VSS'],
      points: [
        dc('feed', 'TP2 静态', '本题稳压输出 3.30 V', '3.30 V'),
        point('drop', 'U2 供电路径压差峰值', 'TP2 电压减去 VDD 对 VSS 的电压', '虚拟双通道示波器，同步相减', '本题 ≤ 50 mV', near + ' mV', far + ' mV')
      ],
      predict: ask('保持 C3 容量相同，缩短电流回路会怎样？',
        ['瞬时压差减小', '本题缩短回路同时降低了路径电感。'],
        ['只要直流电压相同，尖峰就相同', '直流读数没有表现电流变化的快慢。']),
      inject: '换用另一版布局，保持负载阶跃不变',
      diagnose: ask('TP2 静态合格，路径压差却增大，题设中哪项发生了变化？',
        ['C3 留在了远端，路径电感增加', '40 nH 在同一上升沿产生 ' + far + ' mV 压差。'],
        ['U1 没有 3.3 V 输出', '先看 TP2 静态值。它仍为 3.30 V。']),
      repair: ask('怎样恢复芯片附近的短回路？',
        ['把 C3 放回 VDD 与 VSS 旁，缩短去程和回程', '按同一个 5 ns 边沿复测。'],
        ['只把入口 C1 换大', '入口储能不能消除芯片脚边的长路径。']),
      summary: '压差恢复为 ' + near + ' mV。再换一种电流阶跃，比较同一块板的两次结果。'
    };
  });

  add('mcu', 'mcu-reset', '复位脚能按时释放吗？', [
    values('cap', '练习板复位电容', [100, 220], ' nF')
  ], ({cap}) => {
    const tau = 10 * +cap / 1000;
    const threshold = -Math.log(0.3) * tau;
    const at2 = 3.3 * (1 - Math.exp(-2 / tau));
    return {
      goal: '分开检查供电和复位，找出控制器一直停在复位的原因。',
      guide: [
        '复位让控制器回到启动前的状态。NRST 为低时保持复位。本题释放条件为电压升至 3.30 V 的 70%，即 2.31 V。',
        '在基础板的 R2 上拉支路加一颗练习电容。初始电压为零，释放按键后经 10 kΩ 充电。',
        '时间常数 τ = R × C = ' + tau.toFixed(2) + ' ms。t 时刻电压为 3.30 × (1 − exp(−t/τ)) V。5 ms 后再确认一次。'
      ],
      circuit: ['TP2 → R2 10 kΩ → TP4（NRST）', 'TP4 → 练习电容 → TP0', '复位按键按下时把 TP4 拉低'],
      points: [dc('feed','TP2','3.30 V','3.30 V'),
        point('early','TP4 · 2 ms',GND,'虚拟示波器，松开按键后触发','本题约 ' + volts(at2),volts(at2),'0.00 V'),
        point('late','TP4 · 5 ms',GND,'虚拟示波器，同一起点','2.31～3.30 V',volts(3.3 * (1 - Math.exp(-5/tau))),'0.00 V')],
      predict: ask('正常释放时，2 ms 的 TP4 是否已跨过门限？',
        [threshold <= 2 ? '已经跨过' : '还没跨过', '按充电曲线，首次到达 2.31 V 约需 ' + number(threshold, 'ms') + '。'],
        [threshold <= 2 ? '还没跨过' : '已经跨过', '比较 2 ms 与 1.204 × τ。刚松手时电容电压无法突变。']),
      inject: '模拟一次无法启动',
      diagnose: ask('TP2 正常，TP4 到 5 ms 仍为零，优先检查什么？',
        ['复位按键卡住，NRST 被持续拉低', '两个时刻都为零，和正常充电曲线不符。'],
        ['只是正常电容充电较慢', '本题两种电容均应在 5 ms 内跨过门限。']),
      repair: ask('怎样使复位脚能再次上升？',
        ['断电排除按键短接，再保留原上拉复测', '复位通路已恢复。仍比较 2 ms 与 5 ms。'],
        ['去掉 R2 上拉', '接地通路还在，而且少了给电容充电的路径。']),
      summary: '复位释放后还要检查时钟和启动配置。设计台的 TP4 静态值是完全释放后的 3.30 V。'
    };
  });

  add('mcu', 'mcu-clock', '时钟有脉冲就够了吗？', [
    values('divider', '引出时钟分频', [4, 8], ' 分频')
  ], ({divider}) => {
    const out = 16 / +divider;
    return {
      goal: '从缓冲后的时钟输出推回系统频率，先排除复位故障。',
      guide: [
        '时钟决定控制器每秒走多少拍。虚拟 U2 预期用 16 MHz，启动失败时自动退回 8 MHz。',
        '练习固件把系统时钟除以选定的数送到 CLKOUT。看这个缓冲输出，避免表笔负载干扰晶体。',
        '1 MHz 是每秒一百万拍。输出频率乘分频数，才是这里的系统频率。'
      ],
      circuit: ['系统时钟 → 分频器 → CLKOUT（练习测点）', 'TP4 → NRST，TP0 → 参考地'],
      points: [dc('rst','TP4','已释放，3.30 V','3.30 V'),
        point('freq','CLKOUT',GND,'虚拟频率计',out + ' MHz',out + ' MHz',out / 2 + ' MHz'),
        point('src','时钟源状态','本次启动','读取虚拟状态寄存器','主时钟就绪','主时钟就绪','主时钟未就绪，备用源运行')],
      predict: ask('正常板的 CLKOUT 应为多少？',
        [out + ' MHz', '16 MHz 除以 ' + divider + '，得到 ' + out + ' MHz。'],
        ['16 MHz', '这是分频前的频率。测点在分频后。'],
        [out / 2 + ' MHz', '按这个数反推会得到 8 MHz，先区分主时钟与备用源。']),
      inject: '切换到启动时间异常的板',
      diagnose: ask('复位已释放，频率恰好减半，状态寄存器说明了什么？',
        ['主时钟未就绪，控制器退回备用源', '实测频率乘分频数得到 8 MHz。'],
        ['芯片一直停在复位', 'TP4 已经拉高，且时钟输出仍有脉冲。']),
      repair: ask('如何恢复本题的时间基准？',
        ['修正主时钟源配置，等待就绪后选择主时钟', '源已恢复，检查状态并从原测点推回系统频率。'],
        ['只把引出时钟的分频数减半', '这样可能让仪表数值看似正确，但系统仍按 8 MHz 运行。']),
      summary: '系统已恢复到 16 MHz。下一步检查它从哪里开始执行程序。'
    };
  });

  add('mcu', 'mcu-boot', '复位时选中了哪个程序？', [
    control('target', '预期入口', [['app', '夜灯程序'], ['loader', '维护程序']])
  ], ({target}) => {
    const app = target === 'app';
    const goal = app ? '夜灯程序' : '维护程序';
    const other = app ? '维护程序' : '夜灯程序';
    const good = app ? '0.00 V' : '3.30 V';
    const bad = app ? '3.30 V' : '0.00 V';
    return {
      goal: '区分复位瞬间锁存的启动配置与启动后看到的电平。',
      guide: [
        '本题的虚拟芯片只在复位释放的一刻读取 BOOT。读到低电平运行夜灯，读到高电平运行维护程序。',
        '练习板跳线在随后脱开，BOOT 被下拉。要看复位边沿的电压，不能只看最后的静态值。',
        '本题预期进入' + goal + '。实际器件的启动选择还要查对应配置位。'
      ],
      circuit: ['启动跳线 → BOOT（采样后释放）', 'BOOT → 下拉电阻 → TP0', 'TP4 上升沿 → 锁存启动选择'],
      points: [point('edge','BOOT · TP4 上升沿',GND,'虚拟示波器，边沿触发',good,good,bad),
        dc('after','BOOT · 启动后','0.00 V','0.00 V'),
        point('mode','程序入口','本次启动','虚拟启动日志',goal,goal,other)],
      predict: ask('要进入' + goal + '，释放复位时 BOOT 应是什么电平？',
        [good, '看的是 TP4 上升沿那一刻。'],
        [bad, '按本题启动表，这会进入' + other + '。']),
      inject: '模拟一次进入了错误程序的启动',
      diagnose: ask('为什么启动后的 BOOT 读数相同，执行的程序却不同？',
        ['复位释放时采到了另一种电平', '程序入口与上升沿记录一致。'],
        ['只要现在是低电平就一直执行夜灯程序', '启动选择已经锁存，芯片不会连续重选入口。']),
      repair: ask('怎样让下一次启动进入目标程序？',
        ['恢复启动跳线到 ' + good + ' 对应位置，再重新复位', '新配置会在下一次释放复位时被采样。'],
        ['运行中改变 BOOT，保持当前程序运行', '没有重新采样的时机。']),
      summary: '锁存值和启动日志都已恢复。可换到另一个入口，比较两次静态电压。'
    };
  });

  add('mcu', 'mcu-swd', '下载器看得到目标板吗？', [
    control('cable','下载线束',[['sense','接插件 A'],['clock','接插件 B']])
  ], ({cable}) => {
    const ref = cable === 'sense';
    return {
      goal: '沿 J2 下载接口检查共地、目标参考电压、时钟和双向数据。',
      guide: [
        '下载器能把程序写入控制器。SWD 是这块板上连接两者的调试接口。SWCLK 由下载器送出，SWDIO 在请求和回答时交替换向。',
        'J2.VTref 只告诉本题下载器目标板使用什么电平。板子由 J1 供电，参考缺失时本题下载器停止发时钟。',
        '先断电核对线序，再读取虚拟上电记录。U2 的时钟测点位于连接器之后。'
      ],
      circuit: ['J2.GND ↔ U2.VSS，J2.VTref ← TP2', 'J2.SWCLK → U2.SWCLK，J2.SWDIO ↔ U2.SWDIO', 'J2.NRST ↔ TP4，目标电源来自 J1'],
      points: [dc('rail','TP2','3.30 V','3.30 V'),
        point('ref','下载器 VTref','J2.GND','虚拟直流电压表','3.30 V','3.30 V',ref ? '0.00 V' : '3.30 V'),
        point('tx','线束前 SWCLK','J2.GND','逻辑记录 · 建链期间','1 MHz','1 MHz',ref ? '无脉冲' : '1 MHz'),
        point('rx','U2.SWCLK 与 SWDIO','U2.VSS','逻辑记录 · 建链期间','1 MHz，有应答','1 MHz，有应答','无时钟，无应答')],
      predict: ask('目标已经由 J1 供电，下载器应从哪只脚获知目标电平？',
        ['VTref', '这里它连接 TP2 的 3.3 V 电源网。'],
        ['SWCLK', '这是时钟信号。'],
        ['NRST', '复位脚的电平还会受复位动作影响。']),
      inject: '换入待检线束并请求下载',
      diagnose: ask('先检查哪条线？',
        [ref ? 'VTref 线断开' : 'SWCLK 线断开', ref ? 'TP2 正常而 VTref 为零，下载器没有启动时钟。' : '时钟已送到线束前端，却没有到达 U2。'],
        [ref ? '只有 SWCLK 线断开' : '只有 VTref 线断开', ref ? '只断时钟无法解释参考电压消失。' : '参考电压已达到 3.30 V。'],
        ['只交换 SWDIO 数据方向', '先确认时钟到达 U2。SWDIO 本来就需要双向传输。']),
      repair: ask('怎样恢复这条连接？',
        [ref ? '断电后恢复 VTref 到 TP2 的连续性' : '断电后恢复两端 SWCLK 原脚位连接', '保持共地和原电平，重新请求下载。'],
        ['用下载线替代 J1 给目标供电', '本题 VTref 是检测输入。不要把供电和电平参考混用。']),
      summary: '电源、复位、时钟、启动和下载均可分别检查了。下载成功仍需检查 ADC 与输出。'
    };
  });

  // 3.4　分压和门限与基础板相同。放大、滤波和采样保持是互相独立的对照夹具。
  const thresholdControl = values('threshold', '转亮门限', ['1.65', '1.40', '1.90'], ' V');
  const adcPoint = (normal, fault) => point('code','U2.ADC 转换结果','U2.VREF 对 VSS',
    '12 位虚拟转换记录','正常约 ' + normal + ' 码',normal + ' 码',fault + ' 码');
  const lightControl = control('light','环境工况',[
    ['dark','天暗'],['bright','天亮'],['below','门限下 50 mV'],['edge','刚好等于门限'],['above','门限上 50 mV']
  ]);
  add('adc','adc-divider','同一块板，明暗如何变成电压？',[thresholdControl, lightControl], ({threshold,light}) => {
    // 先在整数毫伏上设工况，避免 1.65 V 的比较受二进制小数影响。
    const edge = Math.round(+threshold * 1000);
    const mv = ({dark:1100, bright:2200, below:edge-50, edge, above:edge+50})[light];
    const top = 10 * (3300 / mv - 1);
    const good = mv / 1000;
    const bad = 3.3 * 4.7 / (top + 4.7);
    const bright = mv >= edge;
    const decision = yes => yes ? '已转亮，5 s 后关灯' : '仍为暗，维持点亮';
    return {
      goal:'从上臂光敏电阻和下臂 R1 推到 TP3、数字读数和灯态。',
      guide:[
        '光越强，本题光敏电阻越小。电源 3.30 V，下臂 R1 为 10 kΩ。TP3 电压等于 3.30 V 乘以下臂占总阻值的比例。',
        '当前上臂约 ' + number(top,'kΩ',3) + '。门限附近用精确阻值计算。模数转换器（ADC）把电压除以参考值 3.30 V，乘 4095 再四舍五入。',
        '从天暗开始，保持本工况满 5 s。按电压比较，等于门限也算亮。数字码用于对照，门限比较使用未舍入的电压。'
      ],
      circuit:['3V3 → 光敏电阻 → S（TP3）→ R1 → TP0','S → U2.ADC，U2.VREF → TP2'],
      points:[dc('sense','TP3','本工况 ' + volts(good),volts(good),volts(bad)),adcPoint(code12(good),code12(bad)),
        point('r1','R1 独立阻值','R1 另一端','虚拟断电、放电后单独测阻','10 kΩ','10 kΩ','4.7 kΩ'),
        point('decision','环境判定','本次门限','虚拟逻辑记录 · 维持 5 s',decision(bright),decision(bright),decision(bad >= +threshold))],
      predict:ask('按原来的 10 kΩ 下臂，满 5 s 后应如何？',
        [decision(bright),'TP3 为 ' + volts(good) + '，判定条件为 TP3 ≥ ' + threshold + ' V。'],
        [decision(!bright),'先按分压算采样电压，再把等号放到亮的一侧。']),
      inject:'保持光照，换到读数偏低的板',
      diagnose:ask('哪一项能同时解释 TP3 和断电测阻记录？',
        ['下臂 R1 错装为 4.7 kΩ','下臂变小，分到的电压减小。灯态未必随每次偏差改变。'],
        ['只有程序门限改了','门限可以改变判定，不能改变断电测得的 R1 阻值。']),
      repair:ask('选哪项恢复原分压？',
        ['换回 10 kΩ，保持原光照和门限','按相同光照再次核对电压与数字码。'],
        ['只降低门限来让灯熄灭','即使灯态碰巧正确，采样电压仍有系统偏差。']),
      summary:'回到设计台可手动选相同门限。对照天暗 1.10 V、天亮 2.20 V 以及门限两侧。'
    };
  });

  add('adc','adc-gain','放大后为什么分不清两种输入？',[
    values('signal','独立信号源',['1.10','1.65'],' V')
  ], ({signal}) => {
    const x = +signal, out = x * 1.5, clipped = Math.min(3, x * 4);
    return {
      goal:'用输入输出两处读数发现放大器已碰到输出上限。',
      guide:['独立夹具使用同相放大器。输出与输入同方向变化，理想增益为 1 + 反馈电阻 / 接地电阻。',
        '接地电阻 10 kΩ，反馈电阻应为 5 kΩ。输出最高 3.00 V。超过上限会削顶，输入再增加也没有更高的输出。',
        '此处的夹具不接入基础夜灯，设计台仍直接读取 TP3。'],
      circuit:['信号源 → 放大器 + 端','输出 → 反馈电阻 → − 端 → 10 kΩ → TP0','输出 → ADC（参考 3.30 V）'],
      points:[dc('input','同相输入','本题 ' + volts(x),volts(x)),
        dc('out','放大器输出','正常约 ' + number(out,'V',3),number(out,'V',3),number(clipped,'V',3)),
        adcPoint(code12(out),code12(clipped)),
        point('rf','反馈电阻','另一端','断电放电后隔离测阻','5 kΩ','5 kΩ','30 kΩ')],
      predict:ask('反馈电阻正确时，未削顶的输出是多少？',
        [number(out,'V',3),'增益为 1 + 5 / 10 = 1.5。'],
        [number(x * .5,'V',3),'同相放大器还要加上 1，不能只算电阻比。']),
      inject:'换一块高亮读数不再上升的采样板',
      diagnose:ask('输出停在 3.00 V，哪个环节先到上限？',
        ['反馈阻值过大，放大器输出削顶','增益已变为 4，目标输出高于 3.00 V。'],
        ['ADC 已到最大码 4095','ADC 参考仍为 3.30 V。3.00 V 对应的数字码尚未满量程。']),
      repair:ask('怎样保留本题两种输入的差别？',
        ['反馈电阻恢复 5 kΩ','两种输入都能进入线性范围。再测输入和输出。'],
        ['继续增大反馈电阻','需要的输出更高，只会更早削顶。']),
      summary:'换一个输入复核增益。放大之前先计算最大输入对应的输出。'
    };
  });

  add('adc','adc-filter','短暂闪光会越过门限吗？',[
    values('cap','滤波电容',[100,200],' nF')
  ], ({cap}) => {
    const tau = +cap / 100;
    const at = ms => 1.10 + 1.10 * (1 - Math.exp(-ms/tau));
    return {
      goal:'对照 0.10 ms 和 5 ms 两次采样，区分滤波与软件延时。',
      guide:['夹具用缓冲器隔离原分压器，再串入 10 kΩ。输出对地接电容。输入从 1.10 V 跳到 2.20 V。',
        '电阻与电容让输出逐渐跟上。τ = RC = ' + tau + ' ms，输出等于终值减去尚未完成的变化量 1.10 × exp(−t/τ) V。',
        '这里只检查 1.65 V 判定点，两个时间都用毫秒。设计台的软件关灯延时另计 5 秒。'],
      circuit:['缓冲输出 → 10 kΩ → FILTER → ADC','FILTER → C → TP0'],
      points:[point('flash','FILTER · 0.10 ms',GND,'虚拟示波器，取脉冲结束前一刻','低于 1.65 V',volts(at(.1)),'2.20 V'),
        point('hold','FILTER · 5 ms',GND,'虚拟示波器，持续输入','高于 1.65 V 且不超过 2.20 V',volts(at(5)),'2.20 V')],
      predict:ask('电容正常，短闪与持续变亮分别会越过 1.65 V 吗？',
        ['短闪不会，持续变亮会','到达变化量一半需要约 ' + number(tau * Math.LN2,'ms') + '。'],
        ['两次都会','电容电压需要时间变化。比较半程时间与 0.10 ms。']),
      inject:'模拟一次对短闪也有反应的读数',
      diagnose:ask('输入不变，两次都直达终值。题设中哪项更合理？',
        ['电容支路开路，滤波作用消失','本题忽略其他电容，断开后输出立即跟随输入。'],
        ['软件把延时从 5 s 改为 4 s','软件关灯延时不改变这个模拟节点的上升过程。']),
      repair:ask('如何恢复时间特性？',
        ['恢复原电容及其接地回路','分别复查短闪和持续输入。'],
        ['只改软件门限','比较条件改变了，波形仍没有恢复。']),
      summary:'快慢两次都要看。仅看持续变亮后的电压难以发现这颗电容漏装。'
    };
  });

  add('adc','adc-reference','电压相同，为什么数字变大？',[
    values('vin','已知测试电压',['1.10','2.20'],' V')
  ], ({vin}) => {
    const good = code12(+vin), bad = code12(+vin,2.5);
    return {
      goal:'用一个不随参考电压变化的测试源，区分分压错误和参考错误。',
      guide:['先把原感光分压器换成独立的校准源。保持输入不变，只检查参考脚。',
        '12 位转换有 4096 种结果，编号 0 到 4095。课堂码值为 round(输入 / 参考 × 4095)，超出区间时按端点处理。'],
      circuit:['校准源 → U2.ADC','TP2（3.30 V）→ 参考选择器 → U2.VREF','校准源地 → U2.VSS'],
      points:[dc('input','U2.ADC 引脚',vin + ' V',vin + ' V'),dc('reference','U2.VREF','3.30 V','3.30 V','2.50 V'),adcPoint(good,bad)],
      predict:ask('参考为 3.30 V，' + vin + ' V 应读到多少？',
        [good + ' 码','先算输入占参考的比例，再乘最大码。'],
        [bad + ' 码','检查分母。此时的参考脚应为 3.30 V。']),
      inject:'切换到同输入但码值偏大的通道',
      diagnose:ask('哪个变化使输入占参考的比例增大？',
        ['参考选择器误接 2.50 V','输入电压没变，分母变小。'],
        ['测试源输出变高','电压表显示输入仍是 ' + vin + ' V。']),
      repair:ask('怎样恢复与原门限相同的换算？',
        ['恢复 3.30 V 参考并重新采样','先看参考脚，再看数字结果。'],
        ['只把显示的数字减去固定偏差','参考变化产生比例误差，换一个输入就对不上了。']),
      summary:'再换一档校准电压，同时核对两点。真实转换器还会有偏差和噪声。'
    };
  });

  add('adc','adc-time','采样窗口够长吗？',[
    values('rs','信号源等效电阻',[10,47],' kΩ'), values('window','正常采样时间',[10,20],' μs')
  ], ({rs,window}) => {
    const tau = (+rs + 1) * 20 / 1000;
    const capture = t => 2.20 * (1 - Math.exp(-t/tau));
    const shortest = tau * Math.log(2.20 / (3.30 / 4095 / 2));
    const good = capture(+window), bad = capture(.25);
    return {
      goal:'分开观察引脚上的稳态电压和采样结束时电容实际得到的电压。',
      guide:['模拟开关闭合后，信号源经自身电阻和 1 kΩ 开关电阻，给初始为零的 20 pF 采样电容充电。',
        '本题 τ = (信号源电阻 + 开关电阻) × 20 pF = ' + number(tau,'μs') + '。采样电压为 2.20 × (1 − exp(−t/τ)) V。',
        '允许误差取半个码步，约 0.403 mV。此工况至少约需 ' + number(shortest,'μs',3) + '。内部电容只在教学模型中可观测。'],
      circuit:['2.20 V → 信号源电阻 → 采样开关 → 保持电容 → VSS','保持结果 → 12 位转换（3.30 V 参考）'],
      points:[dc('source','采样前信号源','2.20 V','2.20 V'),
        point('time','采样窗口','采样开关接通至断开','虚拟时序记录',window + ' μs',window + ' μs','0.25 μs'),
        point('hold','采样结束的电容电压','U2.VSS','内部模型记录','距离 2.20 V 小于半个码步',number(good,'V',5),number(bad,'V',5)),
        adcPoint(code12(good),code12(bad))],
      predict:ask('保持其余条件不变，增大信号源电阻对最短采样时间有何影响？',
        ['需要更长的窗口','时间常数随总电阻增大。'],
        ['时间更短','电阻增大时充电变慢。']),
      inject:'读取一组低于预测的转换结果',
      diagnose:ask('源电压正常，保持电压却偏低。哪一步出了问题？',
        ['采样窗口只有 0.25 μs，充电未完成','应把采样时间与这一路的时间常数比较。'],
        ['信号源本来就只有 1.10 V','采样前已量到 2.20 V。']),
      repair:ask('在现有硬件上怎样验证？',
        ['恢复 ' + window + ' μs 的采样窗口','保留同一信号源与原来的参考，重新比较。'],
        ['只延长转换结束后的等待时间','采样开关已断开，事后等待无法补充电荷。']),
      summary:'窗口太短时不能靠静态电压表发现所有问题。比较两档源电阻下的故障码。'
    };
  });

  // 3.5 A　独立的通信夹具不计入 J1 的基础板电流。
  const ext = '这是独立的通信扩展，基础夜灯不依赖它，也不把它的耗流计入 J1。';
  const port = '连接器 GND';
  const baudControl = values('baud','波特率',[9600,115200],' Bd');
  const trace = (id,label,ref,range,good,bad = good) =>
    point(id,label,ref,'虚拟逻辑分析仪',range,good,bad);
  const hex = (n,len=2) => '0x' + n.toString(16).toUpperCase().padStart(len,'0');
  const bits = (n,len) => n.toString(2).padStart(len,'0');
  const us = n => number(n,'μs',3);
  add('serial','serial-uart','串口有波形，为什么收到乱码？',[baudControl,
    control('fixture','调试线',[['rate','线束 A'],['wire','线束 B']])
  ], ({baud,fixture}) => {
    const bit = 1e6 / +baud;
    const broken = fixture === 'wire';
    return {
      goal:'查看单端串口（UART）发送端与接收端，区分线序和波特率错误。',
      guide:['本题用 3.3 V 逻辑电平，TX 发、RX 收。两端共地，发送脚接对方接收脚。不要直接接正负电压的 RS-232 端口。',
        '8N1 表示 8 个数据位、无校验、1 个停止位。加 1 个起始位，每字节占 10 位。空闲高，起始低，最低有效位先发。',
        '练习字节 0x55 的数据位交替变化。用相邻边沿间隔读出一位时间，位时间 = 1 / 波特率。',ext],
      circuit:['U2.TX → J3.1 → 适配器 RX','U2.RX ← J3.2 ← 适配器 TX','J3.3 → 共地，接收端空闲上拉'],
      points:[trace('tx','U2.TX 一位时间',port,us(bit),us(bit),us(broken ? bit : bit/2)),
        trace('rx','适配器 RX',port,'0～3.3 V，边沿间距 ' + us(bit),'0～3.3 V，' + us(bit),broken ? '恒高 3.3 V' : '0～3.3 V，' + us(bit/2)),
        trace('frame','收端按 ' + baud + ' Bd 解码','RX 起始下降沿','起始 0，10101010，停止 1','0x55 · 总长 ' + us(bit*10),broken ? '无起始位' : '位宽不匹配，解码不可靠')],
      predict:ask('连续发一个 8N1 字节，从起始位到停止位结束共需多久？',
        [us(bit*10),'共 10 位，包含起始位和停止位。'],
        [us(bit*8),'这只计算了数据位。'],[us(bit),'这只是一位的时间。']),
      inject:'换入一套无法正常接收的调试连接',
      diagnose:ask('看两端是否都有信号，再比较位宽。最可能是什么？',
        [broken ? '发送线没有接到接收脚' : '发送端波特率变成了两倍',broken ? '发送脚仍有波形，接收脚只剩上拉的高电平。' : '两端位宽一致，但都只有预期的一半。'],
        [broken ? '发送端波特率变成两倍' : '接收脚没有接线',broken ? '发送端位宽没有改变。' : '接收端跟随发送端变化，线路没有开路。']),
      repair:ask('如何恢复一整帧？',
        [broken ? '按脚号恢复 TX 到对端 RX 的连接' : '将发送端恢复到 ' + baud + ' Bd','保持 8N1，重新检查两端位宽和字节。'],
        ['只改变软件显示的字符编码','编码不能补回缺失的边沿或改变接收采样时刻。']),
      summary:'能以正确的位宽读回 0x55。换一档速率观察字节时间如何变化。'
    };
  });

  add('serial','serial-i2c','两线总线的高电平从哪里来？',[
    values('speed','I²C 时钟',[100,400],' kHz'),values('bus','每条线的电容',[100,150],' pF')
  ], ({speed,bus}) => {
    const limit = speed === '400' ? 300 : 1000;
    const rise = r => number(Math.log(7/3)*r*+bus,'ns',1);
    return {
      goal:'同时检查 SDA、SCL 的上拉、线电容和第九个时钟的应答。',
      guide:['I²C 两条线由器件拉低，松手后靠上拉电阻升高。SDA 传数据，SCL 传时钟。两条线各有一颗上拉。',
        '30% 到 70% 上升时间约为 0.8473 × R × C。用 kΩ 和 pF 得 ns。正常各用 2.2 kΩ。当前模式上限为 ' + limit + ' ns。',
        '本题传感器 7 位地址为 0x48，写方向位为 0，线上首字节是 0x90。第九拍由接收器拉低 SDA 表示应答（ACK）。上升超限时不保证可靠解码。',ext],
      circuit:['3V3 → 2.2 kΩ → J4.SDA ↔ 传感器 SDA','3V3 → 2.2 kΩ → J4.SCL ↔ 传感器 SCL','J4.GND ↔ 传感器地，地址脚按题设固定'],
      points:[point('sda','SDA 上升时间',port,'虚拟示波器 · 30% 至 70%','≤ ' + limit + ' ns',rise(2.2),rise(15)),
        point('scl','SCL 上升时间',port,'虚拟示波器 · 30% 至 70%','≤ ' + limit + ' ns',rise(2.2),rise(2.2)),
        point('pull','SDA 上拉电阻','3V3 侧','断电放电后隔离电阻测量','2.2 kΩ','2.2 kΩ','15 kΩ'),
        trace('ack','J4 的 SDA 和 SCL','第九拍时钟高电平','0x90 后 SDA 低','0x90，ACK','SDA 上升超限，不能仅凭解码判断地址')],
      predict:ask('7 位地址为 0x48 时，本题写操作应先发哪个字节？',
        ['0x90','地址左移一位，最低位填 0 表示写。'],['0x48','这是尚未加入方向位的地址。'],['0x91','方向位为 1，表示读。']),
      inject:'换入通信时好时坏的传感器板',
      diagnose:ask('SCL 正常而 SDA 边沿缓慢。哪个证据支持硬件故障？',
        ['SDA 上拉阻值过大','电容不变时，阻值变大使上升时间增长。'],
        ['地址脚改动让 SDA 变慢','地址影响应答，无法解释隔离测得的电阻值。']),
      repair:ask('保持这档速率和电容，怎样修复？',
        ['恢复 SDA 的 2.2 kΩ 上拉','复查两根线的边沿和第九拍。'],
        ['用导线把 SDA 硬接 3.3 V','开漏输出需要能安全拉低。虚拟台不允许电源直接接到数据线上。']),
      summary:'两条线的上升时间都应满足本档要求。真实器件还须核对低电平灌电流能力和所有并联上拉。'
    };
  });

  add('serial','serial-spi','数据在哪一个边沿有效？',[
    control('mode','从设备的工作模式',[['0','模式 0'],['1','模式 1']]),
    values('mhz','串行时钟',[1,4],' MHz')
  ], ({mode,mhz}) => {
    const rising = mode === '0', edge = rising ? '上升沿' : '下降沿', other = rising ? '下降沿' : '上升沿';
    const half = 500 / +mhz;
    return {
      goal:'用片选、时钟和数据三组波形，检查同步串行接口 SPI。',
      guide:['片选 CS 拉低才选择本题外设，空闲时由电阻拉高。主设备在 MOSI 发、MISO 收，SCK 由主设备产生。',
        '时钟极性 CPOL = 0 表示空闲低。相位 CPHA = 0 在第一个边沿采样，CPHA = 1 在第二个边沿采样。',
        '这里两种模式的时钟都从低开始。数据在采样沿前至少稳定 20 ns。本夹具忽略传播延迟，正确配置提前半个周期准备数据。',ext],
      circuit:['J5.CS → 外设选通，J5.SCK → 外设时钟','MOSI → 外设输入，MISO ← 外设输出','3.3 V 电平，J5.GND 共地，CS 上拉到 3V3'],
      points:[trace('select','CS 与 SCK',port,'CS 低期间 8 个时钟','8 脉冲 · 空闲低'),
        trace('edge','主机读 MISO 的时刻','SCK 边沿',edge,edge,other),
        point('setup','采样前稳定时间','MISO 对 SCK','虚拟时序图','≥ 20 ns',half + ' ns','0 ns · 恰好在数据更新沿'),
        trace('byte','返回的识别字节','首次片选','0xA5','0xA5','采样时序不满足，值未定义')],
      predict:ask('CPOL = 0，CPHA = ' + mode + '，应该在哪个边沿读取？',
        [edge,'时钟空闲低，先上升再下降。'],[other,'先判断第一个和第二个边沿，再看相位。']),
      inject:'载入无法稳定读出识别字节的设置',
      diagnose:ask('片选正常，为什么采样前没有稳定时间？',
        ['主机选错了时钟相位','主机在外设更新数据时读取，不能保证结果。'],
        ['片选从未拉低','已经观测到片选为低期间的 8 个时钟。']),
      repair:ask('怎样让主机在数据稳定时读取？',
        ['保持空闲低，将主机相位设为 ' + mode,'主从时序一致。复查稳定时间和返回字节。'],
        ['只降低时钟，保留错误采样沿','如果仍在更新沿读取，本模型的稳定时间依旧为零。']),
      summary:'不能只看字节碰巧正确。还要确认片选窗口和采样沿前的稳定时间。'
    };
  });

  // 3.5 B　两线半双工。正负极性只按本夹具的数据表约定。
  const diff485 = '本题 A−B，A 接仪器正端，B 接负端。实际收发器按各自数据表确认极性。';
  const pair485 = ['UART.TX → 本端 DI，RO → UART.RX', 'DE 控制发送，/RE 低时接收', 'A、B 双绞主干连接两端，支线短接入，另核对参考地与共模范围'];
  const isolatedPair = '虚拟断电、放电，隔离偏置与收发器后测阻';
  const termSetting = control('term','布线样例',[['missing','主干甲'],['extra','主干乙']]);
  const termination = (name,extra) => point('term',name,'差分对另一端',isolatedPair,
    '两端各 120 Ω，合计约 60 Ω','60 Ω',extra ? '40 Ω' : '120 Ω');
  add('rs485','rs485-pair','串口发了，差分对送到了吗？',[
    control('pattern','取样时刻',[['mark','发送逻辑 1'],['space','发送逻辑 0']])
  ], ({pattern}) => {
    const high = pattern === 'mark';
    const sig = high ? '+1.50 V' : '−1.50 V', inv = high ? '−1.50 V' : '+1.50 V';
    return {
      goal:'从 UART 经收发器追到另一端，区分逻辑信号、差分线对和报文。',
      guide:['RS-485 定义电气接口。Modbus RTU 是可以使用它的一种报文规则。先查物理层，再查地址或报文。',
        '半双工表示一对线轮流收发。本端 DE 高时驱动，远端 DE 低且 /RE 低时监听。DI 是驱动输入，RO 是接收输出。',
        diff485,'本题收发器用正差分表示逻辑 1，负差分表示 0。两端共模已在许可范围内。',ext],
      circuit:pair485,
      points:[trace('input','本端 DI / DE','本端逻辑地','DE 高，DI 对应发送位',high ? '1 / 1' : '0 / 1'),
        point('near','本端 A−B','本端 B','虚拟差分示波器',sig,sig,sig),
        point('far','远端 A−B','远端 B','同一位中心取样',sig,sig,inv),
        trace('out','远端 RO','远端逻辑地','与 DI 相同',high ? '1' : '0',high ? '0' : '1')],
      predict:ask('按这对收发器的定义，远端正确的 A−B 是多少？',
        [sig,'同一位的两端应保持相同的差分极性。'],
        [inv,'先确认正探头在哪一根线上，再查本题逻辑约定。']),
      inject:'接入一条极性待查的线束',
      diagnose:ask('发送端正确，远端差分符号颠倒，哪种故障吻合？',
        ['连接器对调了 A 与 B','同一位的符号相反，接收逻辑也反了。'],
        ['只有设备地址填错','地址不改变同一位沿线传输时的正负关系。']),
      repair:ask('先做哪项修复？',
        ['核对两端极性定义，断电恢复匹配线序','重新比较两端差分符号和 RO。'],
        ['只修改报文地址','物理连接错误仍在。']),
      summary:'测另一种逻辑电平，确认两种极性都能正确传递。'
    };
  });

  add('rs485','rs485-term','终端电阻放在哪两个位置？',[termSetting],({term}) => {
    const extra = term === 'extra';
    return {
      goal:'沿线找两个物理端点，结合隔离测阻与断电连接图定位终端错误。',
      guide:['这条主干的特性阻抗为 120 Ω，两个最远端各并一颗 120 Ω 终端，用来减小反射。中间短支线不额外装终端。',
        '隔离全部偏置和收发器后，两颗相等的电阻并联得到 60 Ω。相同阻值的 N 颗并联等于单颗阻值除以 N。',
        '阻值正确也要检查实际位置。此模型没有计算线长和反射波形。',ext],
      circuit:['端点甲（120 Ω）↔ 主干中间节点 ↔ 端点乙（120 Ω）','中间节点 → 短支线 → 接收器'],
      points:[termination('隔离后的 A、B 线对',extra),
        point('ends','甲端 / 中点 / 乙端','连接器图与装配表','断电核对终端位置','装 / 空 / 装','装 / 空 / 装',extra ? '装 / 装 / 装' : '装 / 空 / 空')],
      predict:ask('线束正常，隔离后跨线对应该读到多少？',
        ['60 Ω','两个 120 Ω 都跨在同一对线上。'],['240 Ω','它们没有首尾串接。'],['120 Ω','这是一颗电阻的值。']),
      inject:'换入另一条带终端的主干',
      diagnose:ask('结合位置和阻值，故障在哪里？',
        [extra ? '中间节点多装了一颗终端' : '乙端少了一颗终端',extra ? '三颗并联为 40 Ω。' : '只测到一颗 120 Ω。'],
        [extra ? '乙端漏装' : '中间多装',extra ? '漏装会让电阻变大。' : '多并一颗会让电阻变小。']),
      repair:ask('如何恢复本主干的端接？',
        [extra ? '断电移除中间终端，保留两端终端' : '断电补回乙端 120 Ω 终端','再检查阻值和安装位置。'],
        ['只在甲端凑出 60 Ω','总电阻看似相同，乙端的信号仍可能反射。']),
      summary:'隔离等效值与位置都正确。恢复偏置后不能直接套用这个电阻数值。'
    };
  });

  add('rs485','rs485-bias','全员松手时怎样保持空闲？',[
    control('rail','偏置练习板',[['5','5.0 V，470 Ω'],['3.3','3.3 V，330 Ω']])
  ], ({rail}) => {
    const r = rail === '5' ? 470 : 330;
    const diff = rb => 1000 * +rail * 60 / (2 * rb + 60);
    return {
      goal:'在没有节点驱动时，根据两端终端和一组偏置电阻计算差分电压。',
      guide:['本题只讨论未集成空闲保护的虚拟接收器。所有驱动关闭，A 经一颗电阻上拉，B 经相同电阻下拉。两端终端保留。',
        '两个 120 Ω 并联成 60 Ω。忽略接收器负载时，空闲压差为电源电压 × 60 / (2 × 偏置阻值 + 60)。',
        diff485,'本题要求 A−B 至少 +200 mV。实际设计还需核对接收器失效保护、噪声余量和驱动负担。',ext],
      circuit:['偏置电源 → ' + r + ' Ω → A → 两端终端并联 → B → ' + r + ' Ω → 地','整个主干只设这一组外部偏置'],
      points:[trace('de','两端 DE','各端逻辑地','均为低','0 / 0'),
        point('diff','空闲 A−B','B','虚拟差分电压表','≥ +200 mV',number(diff(r),'mV',1),number(diff(10000),'mV',1)),
        point('rb','两颗偏置电阻','各自另一端','断电放电后逐颗隔离测阻','各 ' + r + ' Ω','各 ' + r + ' Ω','各 10 kΩ')],
      predict:ask('使用图上阻值，两端终端均接入时的空闲压差约为多少？',
        [number(diff(r),'mV',1),'先把终端并联，再做三段分压。'],
        [number(+rail * 120000/(2*r+120),'mV',1),'这只算了一颗终端。']),
      inject:'切换到空闲误判样例',
      diagnose:ask('为什么所有驱动都关闭时不能保证接收到 1？',
        ['偏置电阻太大，压差未达到本题门限','实测压差接近零，不能把它判成可靠的 1 或 0。'],
        ['两端驱动正同时发送','DE 都为低。']),
      repair:ask('如何在本题中恢复空闲电平？',
        ['断电恢复一组各 ' + r + ' Ω 的偏置，保留两端终端','在 DE 都低时复测。'],
        ['让一端一直占用发送方向','这样其他节点无法取得总线。']),
      summary:'这只是空闲直流模型。端接负责信号传播，偏置负责无人驱动时的电平。'
    };
  });

  add('rs485','rs485-turn','发送使能应该何时释放？',[baudControl,
    control('capture','方向记录',[['early','记录 A'],['late','记录 B']])
  ], ({baud,capture}) => {
    const t = 1e6 / +baud, early = capture === 'early';
    const stop = us(10*t), reply = us(12*t), release = us(11*t);
    return {
      goal:'区分最后一位未发完与方向占用过久，核对对端应答窗口。',
      guide:['从一个 8N1 字节的起始沿计时，位长 T = 1 / 波特率。最后的停止位结束于 10T，对端在 12T 开始回答。',
        'DE 为高时驱动总线。本题用同一控制线接 DE 和 /RE，拉低后释放总线并打开接收。忽略传播与收发器切换延迟。',
        '发送缓冲区空时，移位寄存器可能仍在发送。要等最后一位发完，并在下一端驱动前留出换向时间。',ext],
      circuit:[...pair485,'本端 DE、/RE 同控，预期 11T 释放，对端 12T 应答'],
      points:[trace('stop','本端 TX 最后停止位结束','首个起始沿',stop,stop),
        trace('de','本端 DE 下降沿','首个起始沿','不早于 ' + stop + '，早于 ' + reply,release,us((early ? 8.5 : 13)*t)),
        trace('reply','对端 DE 上升沿','同一时间轴',reply,reply),
        point('rx','接收结果','对端起始沿','虚拟时序对照','完整发送，及时打开接收','发送完整，应答起始位可见',early ? '最后的数据位中途失去驱动' : '驱动重叠 1T，接收错过起始位')],
      predict:ask('按照题设，哪个时刻既能发完又给对端留出时间？',
        ['11T（' + release + '）','10T 已结束，12T 还没开始。'],
        ['8.5T','最后的数据位还没发完。'],['13T','对端在 12T 已开始回答。']),
      inject:'重放一组收发异常的时序',
      diagnose:ask('比较三个事件的相对顺序，故障属于哪一种？',
        [early ? '过早释放' : '过晚释放',early ? 'DE 下降早于最后的数据位结束。' : 'DE 下降迟于对端开始发送，还没有切到接收。'],
        [early ? '过晚释放' : '过早释放',early ? '本端没有覆盖到对端应答，先查帧尾。' : '发送已结束，后面多占用了总线。']),
      repair:ask('本题采用哪种方向控制？',
        ['等待最后一位发完，在 11T 释放并接收','重新比较三个边沿。实际还要为器件延迟留余量。'],
        ['仅用发送缓冲区空标志立即释放','还有可能正在移出最后一个字节。']),
      summary:'换一个波特率重新算窗口。11T 是本题可行的选择，实际等待时间取决于协议与器件。'
    };
  });

  // 3.5 C　仅比较两个不同 11 位标识符的经典 CAN 标准数据帧。
  const busCAN = ['U2.CAN 控制器 TXD/RXD ↔ 收发器 ↔ CANH、CANL',
    '主干两端各跨接 120 Ω，节点短支线接入，检查参考地和保护回路'];
  function arbitration(a, b) {
    const left = bits(a,11), right = bits(b,11);
    const at = [...left].findIndex((bit,i) => bit !== right[i]);
    const winner = left[at] === '0' ? '甲' : '乙';
    const bus = left.slice(0,at) + '0';
    return {winner, prefix:'ID' + (10-at) + ' · 甲发 ' + left[at] + '，乙发 ' + right[at] + '，总线 0',
      trace:'甲 ' + left.slice(0,at+1) + ' / 乙 ' + right.slice(0,at+1) + ' / 总线 ' + bus,
      result:winner + '继续，' + (winner === '甲' ? '乙' : '甲') + '让出'};
  }
  add('can','can-arbitration','两帧同时起发，谁先发完？',[
    control('pair','两个 11 位标识符',[['near','甲 0x123，乙 0x127'],['far','甲 0x310，乙 0x105'],['last','甲 0x080，乙 0x081']])
  ], ({pair}) => {
    const [a,b] = {near:[0x123,0x127],far:[0x310,0x105],last:[0x080,0x081]}[pair];
    const good = arbitration(a,b);
    const changedA = a < b ? 0x456 : 0x080;
    const bad = arbitration(changedA,b);
    const ids = l => '甲 ' + hex(l,3) + '，乙 ' + hex(b,3);
    return {
      goal:'找到最先不同的那一位，说明让出仲裁为什么不会破坏获胜帧。',
      guide:['本题两个经典 CAN 标准数据帧同时开始，标识符不同，从 ID10 到 ID0 逐位比较。',
        '显性 0 会压过隐性 1。发 1 却读回 0 的节点在仲裁段停止竞争，转为接收。获胜者继续发送。',
        '图上只展开去掉填充位的标识符。记录截到首次分歧，ID 位号不等于示波器上的实际时间槽。',ext],
      circuit:[...busCAN,'甲 ID10→ID0 · ' + bits(a,11),'乙 ID10→ID0 · ' + bits(b,11)],
      points:[point('ids','两端发送配置','本次标准数据帧','解码控制器记录',ids(a),ids(a),ids(changedA)),
        trace('bus','两路 TXD 和总线','标识符最高位','首次分歧处总线为 0',good.trace,bad.trace),
        trace('diff','首次分歧','ID10 至 ID0',good.prefix,good.prefix,bad.prefix),
        trace('winner','仲裁结果','同一起始帧',good.result,good.result,bad.result)],
      predict:ask('正常配置下，谁赢得这一次仲裁？',
        [good.winner + '继续发送',good.prefix + '。发 0 的节点继续。'],
        [(good.winner === '甲' ? '乙' : '甲') + '继续发送','两帧格式相同，先找从高位起第一次不同的位。'],
        ['两帧一起损坏','逐位仲裁使发送隐性位的一方及时退出。']),
      inject:'重放一次与配置单不符的仲裁',
      diagnose:ask('获胜者变了，首先检查什么？',
        ['甲的标识符变为 ' + hex(changedA,3),bad.prefix + '。仲裁机制正常，配置与原表不符。'],
        ['把让出仲裁当成无应答','应答出现在帧的后段，当前比较还处于标识符部分。']),
      repair:ask('怎样恢复原有优先顺序？',
        ['恢复甲标识符 ' + hex(a,3) + '，保留乙配置','重新比较首次分歧的位号和总线值。'],
        ['把两个标识符改成一样','相同标识符不能靠这段仲裁区分不同的数据内容。']),
      summary:'让出仲裁是正常结果。下一题单独看应答槽，不能用是否抢先发完来判断是否收到应答。'
    };
  });

  add('can','can-ack','发送波形完整，为什么仍然缺少应答？',[
    control('peer','接收端样例',[['silent','记录甲'],['standby','记录乙']])
  ], ({peer}) => {
    const listen = peer === 'silent';
    return {
      goal:'区分控制器只听、收发器待机和正常的 ACK 应答。',
      guide:['总线上只有发送端和一个同速接收端。本题帧内容正确。发送端在 ACK 应答槽发送隐性 1，正常接收节点会拉成显性 0。',
        '控制器决定是否参与应答，收发器把逻辑电平换成差分电压。只听模式可以观察但不会发送应答。',
        '应答只说明至少有其他节点正确接收了帧，不证明目标程序已执行命令。',ext],
      circuit:busCAN,
      points:[trace('mode','对端控制器 / 收发器','节点模式记录','正常 / 正常','正常 / 正常',listen ? '只听 / 正常' : '正常 / 待机'),
        trace('peer','对端 RXD','接收端逻辑地','听到完整数据段','听到完整数据段',listen ? '听到完整数据段' : '未收到数据段'),
        trace('ack','发送端 TXD / 总线','ACK 应答槽','1 / 0','1 / 0 · 有应答','1 / 1 · 无应答')],
      predict:ask('正常接收端存在，ACK 槽的总线应为何值？',
        ['显性 0','接收节点在应答槽把总线拉成显性。'],['隐性 1','这是发送端送出的值。再看其他节点有没有应答。']),
      inject:'切换到一条只有发送记录的链路',
      diagnose:ask('当前没有 ACK，哪项与对端记录吻合？',
        [listen ? '接收控制器处于只听模式' : '对端收发器处于待机',listen ? '对端已看见数据，但没有参与发送。' : '控制器配置正常，收发器却没有把数据送到 RXD。'],
        [listen ? '收发器完全没有接收到数据' : '控制器仅仅设为只听',listen ? '对端 RXD 有完整数据段。' : '记录中控制器模式正常。'],
        ['发送端让出了仲裁','此帧已经走到 ACK 槽。']),
      repair:ask('如何恢复对端应答？',
        [listen ? '让对端控制器参与正常收发' : '唤醒对端收发器并保持原速率','在原应答槽比较 TXD 与总线。'],
        ['由发送节点自行发送显性应答','本题正常总线需要其他节点参与确认。']),
      summary:'对端已经应答。要确认应用层功能，还需接收端状态或独立响应。'
    };
  });

  add('can','can-timing','位速率相同，采样位置就一定合适吗？',[
    values('rate','标称位速率',[500,250],' kbit/s'),
    control('timing','待查时序',[['segment','记录 A'],['prescale','记录 B']])
  ], ({rate,timing}) => {
    const divider = +rate === 500 ? 2 : 4;
    const early = timing === 'segment';
    const actual = early ? divider : 2*divider;
    const bit = d => us(d * 16 / 16);
    const cfg = (d,n) => '分频 ' + d + '，1 + ' + n + ' + ' + (15-n) + ' TQ';
    return {
      goal:'用实际时钟、分频、位段和采样点解释一组虚拟时序记录。',
      guide:['虚拟控制器时钟 16 MHz。分频后每一小格叫时间份额（TQ）。一位 = 同步段 1 格 + 前段 + 后段，共 16 格。',
        '位速率 = 16 MHz / 分频数 / 16。采样点在前段结束处，占比为 (1 + 前段格数) / 16。正常前段 12 格，后段 3 格。',
        '本题合成记录在每位 65%～90% 间可靠，忽略重同步与时钟误差。此窗口和分频编码不能当作具体芯片规格。',ext],
      circuit:[...busCAN,'16 MHz → 实际分频数 ' + divider + ' → 每位 16 TQ → 接收判定'],
      points:[trace('regs','接收端位时序','控制器有效配置',cfg(divider,12),cfg(divider,12),cfg(actual,early ? 6 : 12)),
        point('period','接收端预期位宽','发送端位起点','按时钟配置计算',bit(divider),bit(divider),bit(actual)),
        trace('sample','接收端采样点','本端一个位宽','65%～90%','81.25%',early ? '43.75%' : '81.25%'),
        trace('quality','通信检查','两端标称速率与采样区间','速率一致且在窗口内','速率一致，采样位置有效',early ? '速率相同，采样过早' : '位速率不一致')],
      predict:ask('前段 12 格、后段 3 格，正常接收器在哪里采样？',
        ['81.25%','同步段也在采样点之前，共 13 / 16。'],['75%','分子少了同步段的一格。'],['100%','采样后还有 3 格。']),
      inject:'重放另一端无法稳定接收的记录',
      diagnose:ask('先看位宽，再看采样位置。哪项偏离目标？',
        [early ? '位宽正确，采样点过早' : '实际分频数过大，位宽加倍',early ? '前段缩短到 6 格，采样点为 7 / 16。' : '位宽加倍时，位速率只有对端的一半。'],
        [early ? '位速率减半' : '只有采样位置太早',early ? '分频和总格数都没有变化。' : '81.25% 仍在本题窗口，先让位宽匹配。']),
      repair:ask('如何恢复原位时序？',
        [early ? '恢复前段 12 格、后段 3 格' : '把实际分频数恢复为 ' + divider,'复测位宽和采样点，两个条件都要满足。'],
        ['只换发送标识符','优先级不能修正接收器的时序。']),
      summary:'位宽匹配后还要核对采样点。实板要按控制器时钟、传播延迟与器件手册验证。'
    };
  });

  add('can','can-physical','先查终端，再看两根线的电压',[termSetting],({term}) => {
    const extra = term === 'extra';
    return {
      goal:'辨认高速 CAN 的 CANH、CANL 和终端。仅凭静态电平不能断定总线端接正确。',
      guide:['断电检查主干两端。本题终端各 120 Ω，保持两端匹配，中间不另装并联终端。',
        '本题给定的理想显性电平为 CANH 3.5 V、CANL 1.5 V。隐性时两线均为 2.5 V。静态平台值不反映边沿和振铃。',
        '抵达端点后再检查保护器件的回流和支线长度。练习分开记录断电测阻和上电后的合成波形。',ext],
      circuit:busCAN,
      points:[termination('CANH 对 CANL',extra),
        trace('fit','两端与支线装配表','原理图连接器端点','两端各一颗','两端各一颗',extra ? '支线也装了一颗' : '远端漏装'),
        point('diff','显性 / 隐性差分平台','CANH 减 CANL','给定的虚拟差分记录','约 2 V / 0 V','2 V / 0 V','2 V / 0 V')],
      predict:ask('显性时 CANH 减 CANL 等于多少？',
        ['2 V','3.5 V 减 1.5 V 得到 2 V。'],['5 V','应求两线之差。'],['0 V','两线相近是本题的隐性状态。']),
      inject:'切换到偶发出错的线束',
      diagnose:ask('差分平台看似正常，哪条装配记录仍不合格？',
        [extra ? '支线多装终端' : '远端漏装终端',extra ? '三个 120 Ω 并联为 40 Ω。' : '只有一个 120 Ω 还在。'],
        ['一定是控制器位速率错误','位速率不能改变隔离后测得的终端电阻。']),
      repair:ask('本题先做哪项修复？',
        [extra ? '断电移除支线终端' : '断电补回远端终端','复核安装位置与线对等效电阻。'],
        ['在软件里增加发送次数','不能修复物理端接。']),
      summary:'装配和静态检查通过。真实链路仍需结合边沿、支线、速率和共模范围复核。'
    };
  });

  // 3.6　基础板同 #80。其余负载各用独立的虚拟低压夹具。
  const lampControl = values('lamp','灯组导通电流',[80,120],' mA');
  const dutyControl = values('duty','亮度占空比',[50,25,75,100],'%');
  const lampCircuit = ['TP5（U2.TIM）→ R3 100 Ω → TP6（Q2.G）','TP6 → R4 100 kΩ → TP0','5V → L1 限流灯组 → SW → Q2.D / Q2.S → TP0'];
  function demand(lamp,duty) {
    const peak = 21 + +lamp;
    const avg = 21 + lamp * duty / 100;
    return {peak,avg,min:peak*1.2};
  }
  const pwmRecord = (id,label,expected,actual) =>
    point(id,label,GND,'虚拟示波器 · 高电平时间占比',pct(expected),pct(expected),pct(actual));
  const currentRecord = (expected,actual) =>
    point('avg','J1 平均电流','J1 流入板内为正','虚拟串联探头 · 整周期平均',expected + ' mA',expected + ' mA',actual + ' mA');
  const mainBoard = '基础板由 5 V 给灯组和线性稳压器分别供电。控制电路取 2 + 18 mA，稳压器自耗 1 mA，合计常开 21 mA。';
  const outputGuide = '脉宽调制（PWM）通过改变高电平持续时间来调光。占空比表示高电平在一个周期内的比例。100% 时保持高电平。';
  add('drive','drive-pwm','灯不亮，控制器还在输出吗？',[lampControl,dutyControl],({lamp,duty}) => {
    const {peak,avg} = demand(lamp,duty);
    return {
      goal:'沿 TP5、TP6 和灯组支路区分控制、栅极和负载。对照峰值与平均值。',
      guide:[outputGuide,mainBoard,'按天暗且复位已释放观察。Q2 是低端开关。R3 把控制脉冲送到栅极，R4 在没有驱动时将栅极拉低。',
        '本题用整周期平均。平均值为 21 mA 加上灯组电流乘占空比，导通峰值为 21 mA 加上全部灯组电流。'],
      circuit:lampCircuit,
      points:[pwmRecord('tp5','TP5 控制端',duty,duty),pwmRecord('tp6','TP6 栅极',duty,0),
        currentRecord(avg,21),point('peak','J1 导通峰值','J1 流入板内为正','虚拟输入电流探头',peak+' mA',peak+' mA','21 mA')],
      predict:ask('天暗正常工作，J1 平均为多少？',
        [avg+' mA','灯组按占空比取平均，控制域一直用电。'],
        [lamp*duty/100+' mA','漏掉了控制域和稳压器自身的用电。'],
        ['21 mA','这个数只包含常开的控制域。']),
      inject:'重放一块天暗仍不亮的板',
      diagnose:ask('哪条记录能把故障缩小到驱动通路？',
        ['TP5 正常，TP6 为低，优先查 R3 与焊点','R4 会把断开后的栅极拉低。'],
        ['只凭灯灭就认定程序没有输出','控制脚的高电平时间占比仍然正确。'],
        ['只有灯组开路','单独的灯组开路无法解释 TP6 一直为低。']),
      repair:ask('断电查到 R3 开路，怎样恢复？',
        ['恢复 R3 及焊点，保留栅极下拉','保持天暗和原占空比，重新测两侧及输入电流。'],
        ['把灯组改由控制脚直接供电','控制脚只负责控制，不承担这个灯组的负载电流。']),
      summary:'到设计台手动选同一档位，比较天暗和转亮满 5 s 的电流。通信扩展不计入本预算。'
    };
  });

  add('drive','drive-select','一只引脚能直接带多大的负载？',[
    control('load','低压负载',[['indicator','指示灯与限流电阻 · 2 mA'],['lamp','灯组 · 80 mA'],['bright','灯组 · 120 mA']])
  ],({load}) => {
    const indicator = load === 'indicator';
    const current = {indicator:2,lamp:80,bright:120}[load];
    const right = indicator ? '带限流电阻的引脚输出' : '外部 MOS 管驱动';
    return {
      goal:'用引脚允许电流、负载电压和可用栅压确定驱动方式。',
      guide:['GPIO 是可编程输入输出脚。题设只允许它在满足电平的前提下提供 4 mA，供电 3.3 V，禁止给它接入 5 V。',
        '本题指示灯串 650 Ω，点亮时约 2.0 V。灯组则由 5 V 支路供电。先在图上作预算，越限样例不通电。',
        '使用 MOS 开关时，要查实际栅源电压下有保证的导通电阻。刚开始有电流的门槛电压不能代表已经充分导通。'],
      circuit:indicator ? ['GPIO（3.3 V）→ 650 Ω → 指示灯 → TP0'] : lampCircuit,
      points:[
        point('load','负载需求','题设导通工况','按支路规格核对',current+' mA',current+' mA',indicator?'失去限流，电流未知':current+' mA'),
        point('gpio','控制脚承担的任务','题设 3.3 V 与 4 mA 上限','断电设计核算',indicator?'限流至 2 mA':'只给栅极控制信号',
          indicator?'限流至 2 mA':'只给栅极控制信号',indicator?'限流电阻被旁路，停用':current+' mA 负载误接引脚，停用'),
        point('part','输出接法','题设允许范围','虚拟图纸审查',right,right,indicator?'引脚直接接 LED':'5 V 灯组直连 GPIO')],
      predict:ask('在给定条件下，哪个方案足够且符合引脚限制？',
        [right,indicator?'(3.3 − 2.0) V / 650 Ω = 2 mA，低于 4 mA。':'负载电流超过 4 mA，且电压域不同。'],
        [indicator?'无需限流直接接 LED':'把 5 V 灯组直接接在 3.3 V 引脚','检查引脚能否限制负载电流并承受端口电压。']),
      inject:'审查一份未通电的改版图纸',
      diagnose:ask('该图纸为什么不能上电？',
        [indicator?'限流电阻被旁路':'负载电源与控制端混接','输出电流与引脚电平都要在允许范围内。'],
        ['只是亮度设置太高','减小平均值不能解决导通瞬间的越限。']),
      repair:ask('按原需求选回哪种接法？',
        [indicator?'恢复串联 650 Ω':'用在 2.5 V 栅压下已有导通电阻保证、额定满足负载的 MOS 管','恢复原电路，再核对输出电流路径。'],
        [indicator?'去掉所有限流元件':'只按门槛电压选管','这个修改不能证明工作电流符合要求。']),
      summary:'这是静态选型练习。实物还需核对端口总电流、动态栅极电流、温升、开关时间与额定余量。'
    };
  });

  const coilPath = ['+5 V → 线圈 → 开关节点 → 低端开关 → 地','续流二极管 A 接开关节点，K 接 +5 V；正常吸合时反偏'];
  add('drive','drive-relay','松开继电器，线圈电流往哪里走？',[
    values('inductance','练习线圈电感',[100,200],' mH')
  ], ({inductance}) => {
    const energy = .5 * +inductance * .05**2;
    return {
      goal:'在独立继电器夹具中追踪断开瞬间的电流，检查储能和续流方向。',
      guide:['继电器线圈电流产生磁场，吸合触点。这里只看低压线圈，触点不接外部电路。',
        '线圈直流电阻 100 Ω，忽略驱动压降，长时间吸合后电流约为 5 V / 100 Ω。储能为 L × I² / 2。',
        '关断时线圈电流需要延续，二极管给它一条回路。本题正向压降按 0.70 V 估计，无回路时只做图纸检查。'],
      circuit:coilPath,
      points:[point('steady','断开前线圈电流','从供电端进入线圈','题设稳态计算','50 mA','50 mA','50 mA'),
        point('energy','断开前磁场储能','以零电流为零点','按电感和电流计算',number(energy,'mJ',3),number(energy,'mJ',3),number(energy,'mJ',3)),
        point('clamp','关断时开关节点','夹具地','虚拟续流通路检查','约 5.70 V','约 5.70 V','二极管断路，未给寄生与钳位参数，峰值未知')],
      predict:ask('开关刚断开时，线圈电流最初怎样变化？',
        ['仍沿原方向流过线圈，经二极管回到线圈上端','储能随后消耗，电流逐渐下降。'],
        ['立刻变成零','电感电流不能在有限电压下瞬间跳变。'],
        ['线圈内电流方向立刻反转','反转的是线圈端电压极性，电流最初仍沿原方向。']),
      inject:'回放一次关断路径异常的图纸检查',
      diagnose:ask('吸合正常，关断却没有可验证的回路，优先查哪里？',
        ['续流二极管和回路是否开路','吸合时二极管反偏，不能仅凭吸合正常判定它完好。'],
        ['一定是线圈没有电流','关断前的电流和储能都非零。']),
      repair:ask('断电核对后，二极管哪种方向正确？',
        ['A 接开关节点，K 接电源正端','正常吸合时截止，关断时才为电流提供通路。'],
        ['A 接正端，K 接开关节点','这样吸合时会使二极管正向导通，禁止上电。']),
      summary:'还有释放速度与驱动耐压要复核。不能凭这个简化估计代替关断波形实测。'
    };
  });

  add('drive','drive-motor','电机转起来很省电，启动也一样吗？',[
    values('winding','电机绕组电阻',[10,20],' Ω')
  ], ({winding}) => {
    const demand = 5000 / +winding;
    const running = 1000 / +winding;
    return {
      goal:'比较电机转动与不转时的电流需求，按较大的工况检查外部驱动。',
      guide:['独立 5 V 电机夹具。转动时的反电动势会抵消部分电源电压。给定转动时为 4 V，静止时为 0 V。',
        '用 (供电电压 − 反电动势) / 绕组电阻估算稳态需求。启动初始电流受电感影响，不能把堵转估计当成零时刻电流。',
        '只审查虚拟规格，不在实物上阻挡电机。示例驱动有独立电流限制和关断续流通路。'],
      circuit:['5 V → 驱动桥 → 电机 → 驱动桥回路','控制器 → 使能与方向，驱动桥内部提供续流'],
      points:[point('run','运转需求','同一绕组','4 V 反电动势下计算',running+' mA',running+' mA',running+' mA'),
        point('stall','静止稳态需求','不计限流，纯计算','零反电动势下预算',demand+' mA',demand+' mA',demand+' mA'),
        point('driver','候选驱动电流能力','题设允许时间内','规格对照','至少 ' + demand + ' mA','800 mA，满足本题','150 mA，低于静止需求')],
      predict:ask('哪一个是静止时的稳态电流需求？',
        [demand+' mA','静止时没有这 4 V 的反电动势。'],
        [running+' mA','这是已经转动后的电流。']),
      inject:'审查一块只能在轻载转动的驱动板',
      diagnose:ask('驱动器标为 150 mA，为什么只测转动电流不够？',
        ['静止需求超过 150 mA，原选型没有覆盖','实际可能限流或保护，不能保证启动转矩。'],
        ['反电动势在静止时最大','本题静止时反电动势为零。']),
      repair:ask('在本题的候选中如何改？',
        ['恢复 800 mA 规格，保留限流和驱动桥续流路径','检查这两种工况。实际还要验证启动时长、堵转保护和散热。'],
        ['把电机直接改接单片机引脚','控制脚不是电机供电支路，虚拟板拒绝。']),
      summary:'额定值只是选型第一步。还要看负载、热条件、衰减模式和换向瞬态。'
    };
  });

  add('drive','drive-isolation','信号隔离了，两侧的地还连着吗？',[
    control('returnPath','夹具连接图',[['cable','连接线 A'],['power','连接线 B']])
  ], ({returnPath}) => {
    const cable = returnPath === 'cable';
    const culprit = cable ? '调试线地线' : '共地供电模块';
    return {
      goal:'按功能隔离需求追踪信号和供电两条路径，找到绕过隔离器的连接。',
      guide:['本低压练习要求控制地与电机地之间没有直流连接。信号通过隔离器传递，电机侧由独立隔离电源供电。',
        '先区分两个地，再追踪线束、电源和调试口。两边电压各对本侧地定义。',
        '只在离线图纸和断电模型中查网络。这项检查不能证明耐压、安全距离或人员防护合格。'],
      circuit:['控制器（GND_A）→ 隔离器 → 驱动器（GND_B）','隔离供电输出只接 B 侧，调试口仅留在 A 侧'],
      points:[point('return','GND_A 与 GND_B','两区域网络表','断电连通关系检查','无直流连接','无直流连接','两地相连'),
        point('debug','调试线地','GND_A','断电原理图追踪','只接 A 侧','只接 A 侧',cable?'跨接 A、B 两侧':'只接 A 侧'),
        point('power','供电模块输入地和输出地','模块接口图','断电原理图追踪','两侧隔离','两侧隔离',cable?'两侧隔离':'模块内部共地')],
      predict:ask('有信号隔离器，能否直接判定两地已隔离？',
        ['还要核对供电与所有外接线','任何跨接的直流回路都可能绕过隔离。'],
        ['一定可以','隔离器只覆盖经过它的信号路径。']),
      inject:'接入带外部附件的图纸',
      diagnose:ask('哪条路径造成了直流跨接？',
        [culprit,'沿记录追踪到了跨越两侧地的连接。'],
        [cable?'共地供电模块':'调试线地线','对应路径的记录仍然合格，查另一条。']),
      repair:ask('按本板的功能隔离目标如何改？',
        [cable?'改回只接 A 侧的调试线':'恢复独立隔离供电模块','重新核查两地、附件与电源。'],
        ['再并一条共地线','这会直接违反本题不允许直流连接的条件。']),
      summary:'已完成低压网络检查。只有需求明确要求隔离时才按此拓扑设计，不把它套到共地夜灯上。'
    };
  });

  // 3.7　只使用理想功能块、断电网络表与给定异常记录。不能由此推出安全等级。
  const paper = '只读虚拟记录。不要在实物上制造反接、过流、过压或静电事件。';
  const inputCircuit = ['J1.1 → F1 → VIN → Q1（防反接）→ 5V（TP1）','J1.2 → TP0','5V → U1 → 3V3（TP2），5V → 限流灯组'];
  const inspectNet = (id,label,ref,range,normal,fault) =>
    point(id,label,ref,'断电连接审查',range,normal,fault);
  const replay = (id,label,reference,range,normal,fault) =>
    point(id,label,reference,'题设事件回放，禁止实物复现',range,normal,fault);

  add('review','review-reverse','反接时谁应该切断输入？',[
    control('defect','装配记录',[['link','图纸 A'],['pins','图纸 B']])
  ], ({defect}) => {
    const link = defect === 'link';
    return {
      goal:'沿 J1 到 TP1 检查正向供电和反向隔断，分清 F1 与 Q1 的作用。',
      guide:['保险元件 F1 关注电流，Q1 负责阻止反极性。这里只按给定的防反接功能块检查通路，忽略正常压降。',
        '功能块要求输入 VIN 接指定输入端，输出接 5V 网，不能跨接。检查实际 MOS 管时还要看体二极管方向和栅极电路。',paper],
      circuit:inputCircuit,
      points:[inspectNet('map','Q1 网络与封装','功能块方向图','VIN → Q1 → 5V','输入输出匹配，无旁路',link?'VIN 和 5V 误接为同网':'封装输入输出脚对调'),
        replay('forward','正常极性路径','J1.2','VIN 向 TP1 供电','导通，TP1 约 5 V',link?'绕过 Q1 仍能供电':'方向错误，停止验证'),
        replay('reverse','反极性隔断','Q1 输入与输出','不能有反接直通路径','隔断',link?'旁路仍连通':'不能保证隔断')],
      predict:ask('若输入极性颠倒，图上哪个功能块必须先阻止反向供电？',
        ['Q1 防反接','本图由 Q1 负责方向判断。'],
        ['只靠 F1 保险元件','反接未必产生可及时熔断的电流。']),
      inject:'打开一份未通过反向路径检查的图纸',
      diagnose:ask('比较网络与封装记录，问题在哪里？',
        [link?'Q1 被同名网络旁路':'Q1 的输入与输出脚映射错误','先查有没有绕过保护器件的通路，再核对脚号。'],
        ['仅仅是输入电源额定电流不够','电源额定值不会改变原理图的网络连接。']),
      repair:ask('应怎样修改图纸？',
        [link?'分开 VIN 与 5V，所有输入经过 Q1':'按本功能块的脚号恢复输入输出','重新检查两种极性的路径。'],
        ['用导线替代 F1','这会失去过流保护，也不能修复反向隔断。']),
      summary:'正常供电不代表保护方向正确。还需按具体器件的反向额定值与瞬态限制验证。'
    };
  });

  add('review','review-current','电源额定、电流限制和保险有什么区别？',[lampControl],({lamp}) => {
    const {peak,min} = demand(lamp,100);
    const rating = min<=150 ? 150 : 200;
    return {
      goal:'先算正常导通预算，再独立核对过流保护。区分电源能提供多少与保护何时动作。',
      guide:[mainBoard,'按本题峰值的 120% 选 100、150、200 mA 中能满足要求的最小电源。额定值不代表保护动作点。',
        '独立夹具用电子保护开关替代 F1。模型在需求超过 160 mA 时切断，忽略延迟。它不代表实际保险丝的时间电流特性。',paper],
      circuit:['J1 → 电子保护开关 → VIN → Q1 → TP1','对照故障为保护开关被导线跨接'],
      points:[point('budget','正常峰值需求','J1','按两条支路求和','低于 160 mA',peak+' mA',peak+' mA'),
        inspectNet('bypass','保护开关两端','装配图','没有并联导线','无旁路','存在跨接导线'),
        replay('trip','异常需求 250 mA','虚拟保护动作记录','切断路径','切断，模型输出归零','旁路未断开，实际电流未知')],
      predict:ask('正常峰值留 20% 余量，最小的合格电源是哪个？',
        [rating + ' mA','最低需要 ' + number(min,'mA',1) + '。'],
        [rating === 150?'200 mA':'150 mA',rating === 150?'这档也足够，但题目要最小的合格档。':'150 mA 大于峰值，却没留够本题的 20%。'],
        ['100 mA','连常开控制电流也要计入峰值。']),
      inject:'读取保护动作异常的样机记录',
      diagnose:ask('哪项会使保护器件断开后负载仍存在供电通路？',
        ['板上导线绕过保护开关','负载有一条不受保护控制的并行路径。'],
        ['灯组峰值超过 160 mA','两种正常灯组的总峰值都低于这个动作点。']),
      repair:ask('怎样让保护开关控制整条输入路径？',
        ['移除跨接导线，恢复串联保护','先核正常预算，再核对异常路径。'],
        ['只换更大额定电源','更大电源无法移除旁路。']),
      summary:'基础板 F1 仍需按实际曲线、浪涌和导线承受能力选型。不能把夹具的 160 mA 当作保险丝规格。'
    };
  });

  add('review','review-esd','保护器件装了，静电电流走哪条路？',[
    control('port','外部信号脚',[['io','J2.SWDIO'],['clock','J2.SWCLK']])
  ], ({port}) => {
    const pin = port === 'io' ? 'SWDIO' : 'SWCLK';
    const origin = 'J2.'+pin;
    const late = port === 'io';
    return {
      goal:'审查接口静电放电（ESD）的分流路径，判断布局中漏掉哪一段。',
      guide:['接口保护件应在脉冲进入敏感走线之前提供低电感分流路径。还要核对反向工作电压、钳位特性和信号电容。',
        '本题给定连接器处的保护回流点 RET。只按虚拟布局追踪通路，不给出缺少器件曲线和寄生参数的钳位波形。',paper],
      circuit:[origin+' → 接口分流点 → U2.'+pin,'分流点 → 低电容保护件 → RET（本板指定回流点）'],
      points:[inspectNet('first',origin+' 走线顺序','连接器入口','先到分流点','分流点 → U2',late ? '先经过 U2，再绕到保护件' : '分流点 → U2'),
        inspectNet('return','保护件回流','RET','短路径回 RET','直达 RET','绕经采样地才到 RET'),
        replay('pulse','事件路径','连接器入口','优先在入口分流','在入口处分流','敏感区也在脉冲路径上，残余电压未知')],
      predict:ask('应优先检查哪一段？',
        ['信号从连接器到分流点，再到保护回流点','去程和回程共同决定分流回路。'],
        ['只看原理图上有没有保护符号','同一张原理图也可能布出不同的回流路径。']),
      inject:'打开另一份接口布局',
      diagnose:ask('结合走线顺序与回流，哪里需要修改？',
        [late ? '保护件位置过晚，回流还经过敏感区' : '入口处已经分流，回流却穿过采样区',late ? '脉冲先经过敏感引脚，分流回路也被拉长。' : '入口顺序正确仍要查回程。共用采样回流会把干扰带进敏感区。'],
        [late ? '分流点已在入口，只剩下回程问题' : '保护器件已经远离连接器入口','重新按入口、分流点与 U2 三者的次序核对。'],
        ['只需要修改软件上拉','上拉设置不会改变保护走线顺序。']),
      repair:ask('按本板约定如何重排？',
        ['靠近连接器先分流，再以短路径回 RET','按原连接器复核信号去向和返回路径。'],
        ['改用入口储能电容替代信号保护件','储能电容并不提供这根高速信号所需的接口保护。']),
      summary:'位置和回流检查通过。实际保护效果还要结合器件与合规测试验证。'
    };
  });

  add('review','review-overvoltage','持续过压和短暂脉冲怎样分开处理？',[
    values('vin','给定异常输入',[6,7],' V')
  ],({vin}) => ({
    goal:'对照正常输入和持续异常记录，区分限流、过压切断与瞬态抑制。',
    guide:['独立夹具要求输入高于 5.5 V 时切断下游。输入电流需求仅 40 mA，始终低于本夹具的 160 mA 过流门限。',
      '短暂静电与持续输入过高的持续时间和能量条件不同。未给额定功率时，不能假定瞬态保护件能持续承受过压。',paper],
    circuit:['输入端 → 过压检测与串联开关 → 受保护输出','正常输入为 5.00 V，比较器阈值按 5.50 V 处理'],
    points:[replay('in','异常输入记录','夹具地','本档 ' + vin + ' V',vin+' V',vin+' V'),
      inspectNet('sense','过压检测脚','输入端','检测输入已接入','从输入端取样','误接低电平'),
      replay('out','输出通路','保护开关两端','超过 5.50 V 后隔断','开关断开','错误保持导通，停用')],
    predict:ask('给定 ' + vin + ' V、40 mA 需求，应由谁切断？',
      ['过压检测','超过电压上限，即使电流较小也要处理。'],['只能等待过流','电流仍低于过流阈值。']),
    inject:'查看一次漏动作的记录',
    diagnose:ask('输入确实偏高，为什么开关没断开？',
      ['检测脚没有看到实际输入','检测点误接低电平，不能反映端口电压。'],
      ['输入电压没到 5.5 V','对照记录，两个异常档都超过了题设阈值。']),
    repair:ask('如何恢复检测功能？',
      ['恢复输入取样路径，复核阈值与开关方向','用相同的给定记录复验。'],
      ['只把保险元件额定电流调大','这与检测端的电压没有对应关系。']),
    summary:'审查记录已恢复。持续过压的保护边界由具体器件的允许电压、响应时间和能量能力决定。'
  }));

  add('review','review-off','断开后还有回路吗？',[
    control('kind','审查对象',[['relay','继电器低端驱动'],['motor','单向电机低端驱动']])
  ],({kind}) => {
    const name = kind === 'relay' ? '继电器线圈' : '电机绕组';
    return {
      goal:'在两张独立低压图中找到关断瞬间的闭合路径，不把它与普通灯组混淆。',
      guide:['本题只看单向低端开关。开关关闭时，感性负载中的电流最初仍沿原方向，需要能返回绕组上端的路径。',
        '二极管 K 接供电侧，A 接低端开关的负载侧。题设不含反转电机的全桥模式。',paper],
      circuit:['+5 V → '+name+' → DRAIN → 开关 → 地','关断回路为 DRAIN → 二极管 → +5 V → '+name+' → DRAIN'],
      points:[inspectNet('load','负载类型','电路图','感性负载',name,name),
        inspectNet('diode','续流二极管 A / K','DRAIN 与 +5 V','DRAIN / +5 V','DRAIN / +5 V','A 脚悬空 / +5 V'),
        replay('path','关断回路','沿原线圈电流方向','闭合','经二极管返回','回路中断，尖峰数值未知')],
      predict:ask('开关关断后，哪段还必须能通？',
        ['开关节点经二极管回到绕组供电端','这样电流才能沿原方向继续流过绕组。'],
        ['只看开关到地的通路','开关已经切断这条路。']),
      inject:'检查一版关断通路缺失的图纸',
      diagnose:ask('哪一处断开了？',
        ['二极管 A 端没有接到开关节点','K 端仍在正端，但另一端悬空。'],
        ['控制脚缺少上拉','这不能解释二极管的悬空节点。']),
      repair:ask('怎样完成原图的关断回路？',
        ['恢复 A 到 DRAIN 的网络','复查闭合路径，同时确认正常驱动时二极管反偏。'],
        ['把 A 与 K 交换','方向反了，驱动时可能形成低阻通路。']),
      summary:'同样是保护，电感关断与输入过压需要分开审查。'
    };
  });

  add('review','review-pinout','符号接对了，封装脚号也对吗？',[
    control('package','虚拟物料封装',[['a','Q2-A'],['b','Q2-B']])
  ],({package:pkg}) => {
    const a = pkg === 'a';
    const topView = a ? ['G','S','D'] : ['S','G','D'];
    const map = {G:'GATE',S:'GND',D:'SW'};
    const describe = pads => pads.map((name,i) => (i+1)+'='+name).join('，');
    const pin = describe(topView);
    const pads = topView.map(key => map[key]);
    const other = [pads[1],pads[0],pads[2]];
    const expected = describe(pads), actual = describe(other);
    const tracePad = (names,net) => topView[names.indexOf(net)];
    return {
      goal:'把原理图的功能脚、器件顶视图脚号和 PCB 焊盘网络逐一对齐。',
      guide:['Q2 是本题的调光开关管。栅极 G 接 GATE，源极 S 接 GND，漏极 D 接 SW。',
        '虚拟封装 Q2-' + pkg.toUpperCase() + ' 顶视图为 ' + pin + '。从定位点找 1 脚。换封装后必须查该物料的连接表。',
        '这里的脚号只属于题设，不能套到实物。断电核对脚序，未通过时不能通电。'],
      circuit:[...lampCircuit,'顶视图 · ' + pin],
      points:[inspectNet('pads','封装焊盘网络','顶视图定位点',expected,expected,actual),
        inspectNet('gate','TP6 到 Q2','按物料表核对 G 脚','G',tracePad(pads,'GATE'),tracePad(other,'GATE')),
        inspectNet('drain','SW 到 Q2','按物料表核对 D 脚','D',tracePad(pads,'SW'),tracePad(other,'SW'))],
      predict:ask('按顶视图，哪只焊盘应该接 TP6？',
        [a?'1 脚':'2 脚','TP6 属于栅极网 GATE。'],
        [a?'2 脚':'1 脚','这只脚在所选封装上对应源极。'],['3 脚','这是负载侧的漏极。']),
      inject:'审查一次替代物料后的焊盘表',
      diagnose:ask('符号正确，哪两个实际功能接反了？',
        ['G 与 S','TP6 到了源极，SW 仍到漏极。'],
        ['G 与 D','3 脚仍在 SW 网上。']),
      repair:ask('怎样修改？',
        ['按当前封装重新映射焊盘 1 与 2，核对定位点','保留功能网络，再查每只实际焊盘。'],
        ['只改器件位号 Q2','位号不会改变焊盘归属。']),
      summary:'脚序核对要落到焊盘。原理图中可见的连接正确，不能替代封装检查。'
    };
  });

  // 两条有限规则，仅用于本题的符号类型。按网络分组，不用图上位置猜连通性。
  function runErc(pins) {
    const nets = new Map();
    for (const [name, type, net] of pins) {
      if (!nets.has(net)) nets.set(net, []);
      nets.get(net).push({name, type});
    }
    const issues = [];
    for (const [net, nodes] of nets) {
      const inputs = nodes.filter(p => p.type === 'power-in');
      if (inputs.length && !nodes.some(p => p.type === 'supply')) {
        issues.push(net + ' · 电源输入未驱动（' + inputs.map(p => p.name).join('、') + '）');
      }
      const drivers = nodes.filter(p => p.type === 'push-pull');
      if (drivers.length > 1) {
        issues.push(net + ' · 推挽输出冲突（' + drivers.map(p => p.name).join('、') + '）');
      }
    }
    return issues.length ? issues.join('，') : '0 条';
  }

  add('review','review-erc','规则检查通过，板子就一定能工作吗？',[
    control('sheet','审图记录',[['open','图页甲'],['clash','图页乙']])
  ], ({sheet}) => {
    const open = sheet === 'open';
    const pins = [
      ['U1.OUT','supply','3V3'], ['U2.VDD','power-in','3V3'], ['U2.VREF','power-in','3V3'],
      ['U2.TIM','push-pull','PWM'], ['R3.1','passive','PWM'], ['TEST_OUT','push-pull','TEST']
    ];
    const broken = pins.map(([name,type,net]) => {
      if (open && name === 'U2.VREF') net = '3V3_';
      if (!open && name === 'TEST_OUT') net = 'PWM';
      return [name,type,net];
    });
    const sources = table => table.filter(([,type,net]) => net === 'PWM' && type === 'push-pull');
    const count = table => sources(table).length + ' 个，' + sources(table).map(([name])=>name).join(' 与 ');
    return {
      goal:'读取一份简化电气规则检查（ERC）报告，把告警定位到实际引脚。',
      guide:['本题只实现两条图纸规则。必连电源输入要有指定的电源来源，两个持续推挽输出不能直接共网。',
        '推挽输出可以主动拉高或拉低。两个独立输出相反时会互相争用。不要把开漏总线或可控三态端口按同一规则误判。',
        'ERC 依据的是符号、网络和设置。它不能自动保证阻值合适、方向正确或焊盘映射无误。'],
      circuit:['U1.OUT → 3V3 → U2.VDD 与 U2.VREF','U2.TIM（唯一推挽输出）→ PWM → R3','调试器测试输出 TEST_OUT 应与 PWM 分开'],
      points:[inspectNet('vref','U2.VREF','3V3 供电表','有 U1.OUT 来源','连到 3V3',open?'网名误写为 3V3_，无来源':'连到 3V3'),
        inspectNet('pwm','PWM 网主动驱动数','引脚类型表','仅 U2.TIM',count(pins),count(broken)),
        inspectNet('log','本题 ERC','只检查两条规则','无这两类告警',runErc(pins),runErc(broken))],
      predict:ask('即使本题 ERC 为零条告警，还必须做什么？',
        ['核对封装、数值、工作范围与异常路径','规则只覆盖已声明的检查。'],
        ['可以直接认定板子通过实测','软件规则不能代替样板测量。']),
      inject:'载入存在一条规则错误的网表',
      diagnose:ask('告警指向哪一个根因？',
        [open?'VREF 网名多了下划线':'TEST_OUT 和 PWM 误用同一个网络',open?'同一电源要按实际网名合并。':'两个推挽输出可能同时给出相反电平。'],
        [open?'两个输出直接相连':'供电输入没有驱动',open?'PWM 上只有一个主动输出。':'VREF 的供电来源在表中可见。']),
      repair:ask('先纠正哪一处？',
        [open?'按供电要求将 U2.VREF 连接回 3V3':'分开测试输出和 PWM 网，再核对引脚类型','恢复连接后重新生成报告。'],
        ['把错误标为忽略','忽略报告不会修复实际连接。']),
      summary:'本页两项规则通过。请继续比较原理图、布局、物料和实物的差异。'
    };
  });

  const capGuide = '入口 C1 储能，100 μF 标称、有效 80 μF。U1 输出 C2 标称 10 μF、有效 6 μF，满足题设至少 4.7 μF 的稳定条件。C3 为 U2 脚边 100 nF 去耦。';
  const projectDiagram = [
    ...inputCircuit, 'TP1 → U1.EN，TP2 → U2.VDD、VREF 与 J2.VTref',
    '3V3 → 光敏电阻 → S（TP3、U2.ADC）→ R1 10 kΩ → TP0',
    '3V3 → R2 10 kΩ → NRST（TP4、U2.NRST、J2.NRST）',
    ...lampCircuit, 'J2.SWDIO ↔ U2.SWDIO，J2.SWCLK → U2.SWCLK',
    'TP0 ← J1.2、U1.GND、U2.VSS、J2.GND',
    'C1 跨接 TP1 与 TP0，C2 和 C3 分别在稳压器与 U2 就近跨接 3V3 与地'
  ];
  add('review','review-board','整板审查 · 天暗仍不亮，从哪里查？',[
    lampControl,dutyControl,control('case','匿名故障板',[['a','样板 A'],['b','样板 B'],['c','样板 C'],['d','样板 D']])
  ], ({lamp,duty,case:board}) => {
    const {peak, avg, min} = demand(lamp,duty);
    const dip = +lamp / 1000 * (100 / 80 + 0.2);
    const rating = min > 150 ? 200 : 150;
    const faults = {
      a:['TP4 持续被拉低','供电和采样电压正常，TP4 使控制器停在复位，采样结果也停用。','断电排除 NRST 到地的短接'],
      b:['TP5 与 TP6 间开路','TP5 有输出而 TP6 被 R4 拉低。断电检查确认 R3 开路。','断电恢复 R3 100 Ω 及两端焊点'],
      c:['采样路径给出了错误的亮环境信号','实际天暗，TP3 却为 2.20 V。固定暗态光敏电阻为 20 kΩ，检查发现上下臂装反。','把光敏电阻恢复到上臂，R1 恢复到下臂'],
      d:['负载支路断开','控制信号已到达栅极。断电核对发现 L1 连接器脱落。','断电恢复 L1 插接并复核限流规格']
    };
    const [cause,proof,fix] = faults[board];
    const reset = board === 'a', swapped = board === 'c';
    const pin = reset || swapped ? 0 : duty;
    const gate = board === 'b' ? 0 : pin;
    const incorrect = (type) => Object.entries(faults).filter(([k]) => k !== board).map(([k, r]) =>
      [r[type], ({a:'先看 TP4 是否为零。',b:'查 TP5 正常而 TP6 异常的证据。',c:'找出感光电压有没有偏离暗态。',d:'排除控制和栅极问题后，才能把范围缩小到负载。'})[k]]);
    return {
      goal:'按需求选择电源，逐网检查一块有单一故障的夜灯。修复后用相同的灯组和占空比复测。',
      guide:[mainBoard,capGuide,
        '按 3.2 入口阶跃条件，C1 独立供给增量电流 100 μs，等效串联电阻 0.20 Ω。此档跌落估计 ' + number(dip,'V',3) + '，不超出 0.30 V。下方 TP1 记录静态电压。',
        '已在断电状态核对外观、极性与电源地之间无直接短接。以下只查看给定低压仿真记录。先找 TP0，再看供电、采样、复位、控制、栅极和负载。',
        '保持暗态超过 5 s，光敏电阻固定 20 kΩ，门限为 1.65 V。按 3.1 的要求留 20% 峰值余量。四块板各有一个故障，只在本题给定候选中判断。',
        '设计台里调光管标为 Q2。采样臂装反和 L1 插接故障是额外练习。按固定控制支路预算，忽略故障附加电流。'],
      circuit:projectDiagram,
      points:[dc('tp1','TP1 · 输入','5.00 V','5.00 V'),dc('tp2','TP2 · 控制电源','3.30 V','3.30 V'),
        dc('tp3','TP3 · 暗态分压','1.10 V','1.10 V',swapped?'2.20 V':'1.10 V'),
        dc('tp4','TP4 · 复位','3.30 V','3.30 V',reset?'0.00 V':'3.30 V'),
        point('adc','U2.ADC 采样码','VREF 对 VSS','虚拟转换记录','1365 码','1365 码',reset?'停用':swapped?'2730 码':'1365 码'),
        pwmRecord('tp5','TP5 · 控制输出',duty,pin),pwmRecord('tp6','TP6 · 栅极',duty,gate),
        currentRecord(avg,21)],
      predict:ask('在 5 V 的三个候选中，哪个是留足余量的最小额定值？',
        [rating + ' mA','峰值 ' + peak + ' mA，最低 ' + number(min,'mA',1) + '，正常平均 ' + avg + ' mA。'],
        ['100 mA','不要按平均值选电源。控制器与灯组导通时需要同时取电。'],
        [rating===150?'200 mA':'150 mA',rating===150?'也能工作，但还可降低一档。':'峰值乘 1.2 后已经超过这档。']),
      inject:'切换到天暗不亮的样板 ' + board.toUpperCase(),
      diagnose:ask('四块板的电流都可能只剩 21 mA。哪些测点能把本板的故障范围缩小？',
        [cause,proof],...incorrect(0)),
      repair:ask('根据刚刚的证据，断电后修哪一处？',
        [fix,'按同一份暗态条件逐项复测，不能只看灯亮。'],...incorrect(2)),
      summary:'故障前后已对照。请在设计台手动同步 ' + lamp + ' mA、' + duty + '%、1.65 V 门限和 ' + rating +
        ' mA 电源，再核对刚转亮、亮后 4 s、5 s 的状态。向同伴解释哪条记录排除了另三个原因。'
    };
  });

  // 一份状态只属于一项练习。页面按 id 保存返回值，无需解释内部结构。
  const states = new WeakMap();
  let serial = 0;
  function keep(data) {
    const state = Object.freeze({id: data.id, revision: ++serial});
    states.set(state, data);
    return state;
  }
  function read(state) {
    if (!states.has(state)) throw new TypeError('请用 PulseLabCh3.create 创建练习状态');
    return states.get(state);
  }
  function start(spec, params, feedback) {
    return keep({id: spec.id, params, exercise: spec.model(params), phase: 'predict', records: [], feedback});
  }
  function create(id) {
    const spec = registry.get(id);
    if (!spec) throw new RangeError('未知练习 ' + id);
    const params = Object.fromEntries(spec.controls.map(c => [c.id, c.options[0].value]));
    return start(spec, params, '');
  }
  // 同一题同一工况的选项次序稳定。生成的事件带版本号，上一题或改参前的点击不能代答。
  function choices(state) {
    const {id, params, exercise, phase, records} = read(state);
    const button = (label, type, key, more = {}) =>
      ({label, event: {type, id: key, revision: state.revision}, ...more});
    if (phase === 'done') return [];
    if (phase === 'inject') return [button(exercise.inject, 'inject', 'apply')];
    if (stages[phase]) {
      const used = new Set(records.filter(row => row.stage === phase).map(row => row.pointId));
      return exercise.points.filter(p => !used.has(p.id)).map(p =>
        button('测 ' + p.label + ' · 参考 ' + p.reference, 'measure', p.id, {point: p}));
    }
    const q = exercise[phase];
    const items = [q.right, ...q.others];
    let offset = 0;
    for (const ch of id + phase + Object.values(params).join('|')) offset = (offset * 31 + ch.charCodeAt(0)) % 65521;
    return items.map((_, i) => {
      const at = (i + offset) % items.length;
      const [label, reason] = items[at];
      return button(label, phase, String(i), {correct: at === 0, reason});
    });
  }
  function prompt(data) {
    const {phase, exercise, records} = data;
    if (phase === 'done') return '已完成同条件复测。换一组条件，再预测一次。';
    if (phase === 'inject') return '正常记录已齐，加入虚拟故障。';
    if (stages[phase]) {
      const count = records.filter(row => row.stage === phase).length;
      return stages[phase] + '测量 · 已记录 ' + count + ' / ' + exercise.points.length + '。选择测点并核对参考端。';
    }
    return exercise[phase].prompt;
  }
  function view(state) {
    const data = read(state);
    const {id, params, exercise: e, phase, records, feedback} = data;
    const {route, title, controls} = registry.get(id);
    return {
      route, id, title, goal: e.goal, guide: [...e.guide], circuit: [...e.circuit],
      controls: controls.map(c => ({...c, value: params[c.id], options: c.options.map(o => ({...o}))})),
      points: e.points.map(({id, label, reference, method, range}) => ({id, label, reference, method, range})),
      phase, prompt: prompt(data), actions: choices(state).map(({label, event}) => ({label, event})),
      records: records.map(row => ({...row})), feedback, done: phase === 'done'
    };
  }
  function step(state, event) {
    const d = read(state);
    const spec = registry.get(d.id);
    if (!event || typeof event !== 'object') return state;
    if (event.type === 'reset') return create(d.id);
    if (event.type === 'set') {
      const c = spec.controls.find(c => c.id === event.id);
      if (!c || !c.options.some(o => o.value === event.value) || d.params[c.id] === event.value) return state;
      return start(spec, {...d.params, [c.id]: event.value}, '条件已变，旧预测和测量记录已清除。请重新预测。');
    }
    if (event.revision !== state.revision) return state;
    const choice = choices(state).find(a => a.event.type === event.type && a.event.id === event.id);
    if (!choice) return state;
    const next = phases[phases.indexOf(d.phase) + 1];
    if (choice.point) {
      const p = choice.point;
      const reading = d.phase === 'fault' ? p.fault : p.normal;
      const row = {stage: d.phase, stageLabel: stages[d.phase], point: p.label, pointId: p.id,
        reading, reference: p.reference, method: p.method, range: p.range};
      const records = [...d.records, row];
      const phase = choices(state).length === 1 ? next : d.phase;
      const result = p.label + ' · ' + reading + '。';
      return keep({...d, phase, records, feedback: result + (phase === 'done' ? d.exercise.summary : '')});
    }
    if (d.phase === 'inject') {
      return keep({...d, phase: next, feedback: '故障已加入。保持相同条件，比较同一测点前后的结果。'});
    }
    return keep({...d, phase: choice.correct ? next : d.phase,
      feedback: choice.reason + (choice.correct ? '' : ' 请再判断一次。')});
  }
  for (const row of catalog) {
    row.activities.forEach(Object.freeze);
    Object.freeze(row.activities);
    Object.freeze(row);
  }
  return Object.freeze({version: 1, catalog: Object.freeze(catalog), create, view, step});
});
