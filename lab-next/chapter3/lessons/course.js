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
