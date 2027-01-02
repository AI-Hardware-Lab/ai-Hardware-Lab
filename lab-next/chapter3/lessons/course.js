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
        'C3 让芯片在短时间内从附近取得电流。连到同一个网络，走线长短仍会影响瞬态。',
        '本题规定电流在 5 ns 内线性上升，近端回路 3 nH、远端 40 nH。用 L × ΔI / Δt 估算走线电感造成的瞬时压差。',
        '按 nH、mA 和 ns 代入，结果是 mV。只比较这部分压差，忽略电容压降、损耗和振铃。'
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
        'NRST 为低时保持复位。本题释放条件为电压升至 3.30 V 的 70%，即 2.31 V。',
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
        'SWD 是这里的调试下载接口。SWCLK 由下载器送出，SWDIO 在请求和回答时交替换向。',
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
