/* Offline lesson presets. All voltages, currents and waveforms come from CircuitEngine. */
(() => {
  'use strict';

  function makePractice(params) {
    const { make, wire, channel, example, validate } = CircuitDoc;
    const lesson = params.get('practice');
    const circuit = example(-1);
    const { parts, wires, channels } = circuit;
    let focus = 'R1';
    let initial = null;
    const connect = (...refs) => {
      for (let i = 1; i < refs.length; i++) wires.push(wire(refs[i - 1], refs[i]));
    };
    const toggle = (id, x, y, closed, rot = 0) =>
      Object.assign(make('switch', id, x, y, rot), { closed });

    if (lesson === 'loop') {
      const loop = example(5);
      loop.name = '1.1 认识电阻 · 接回回线';
      loop.parts.find(p => p.id === 'V1').value = 3.3;
      loop.parts.find(p => p.id === 'S1').closed = params.get('closed') !== '0';
      loop.channels = [channel('R1'), channel('LED1', 'i')];
      return { circuit: validate(loop), focus };
    }

    if (lesson === 'cap') {
      // Two separate 1 kΩ paths avoid shorting the supply if both switches close.
      const uf = params.get('uf') === '220' ? 220 : 100;
      circuit.name = '1.2 电容充放电';
      circuit.base = 0.1;
      focus = 'C1';
      parts.push(
        make('dc', 'V1', -320, 0, 90, 3.3),
        toggle('S1', -220, -120, true),
        make('resistor', 'R1', -60, -120, 0, 1000),
        make('junction', 'J1', 60, -120),
        make('capacitor', 'C1', 60, 0, 90, uf / 1e6),
        toggle('S2', 200, -120, false),
        make('resistor', 'R2', 300, 0, 90, 1000),
        make('ground', 'GND1', 60, 120)
      );
      connect('V1:0', 'S1:0');
      connect('S1:1', 'R1:0');
      connect('R1:1', 'J1:0', 'S2:0');
      connect('J1:0', 'C1:0');
      connect('S2:1', 'R2:0');
      connect('V1:1', 'GND1:0', 'R2:1');
      connect('C1:1', 'GND1:0');
      channels[0] = channel('C1');
      channels[1] = channel('C1', 'i');
    } else if (lesson === 'night') {
      const mv = Number(params.get('mv'));
      const input = Number.isInteger(mv) && mv >= 1000 && mv <= 2200 ? mv : 1600;
      // S1/S2 briefly pull the divider high/low. Flipping a switch retains the latch.
      const light = make('ldr', 'RL1', -240, -100, 90);
      light.lux = Number((10 / Math.pow(3300 / input - 1, 1 / light.gamma)).toPrecision(6));
      const gate = make('schmitt', 'U1', 120, 0);
      Object.assign(gate, {low: 140 / 3.3, high: 180 / 3.3, invert: 1});
      circuit.name = '2.6 自动夜灯';
      focus = 'RL1';
      parts.push(
        make('dc', 'V1', -440, 0, 90, 3.3),
        light, make('resistor', 'R1', -240, 100, 90, 10000),
        make('junction', 'J1', -240, 0),
        make('junction', 'J2', -240, -200),
        make('junction', 'J3', -240, 200),
        make('resistor', 'R3', -160, -200, 0, 2200),
        make('resistor', 'R4', -160, 200, 0, 2200),
        toggle('S1', -80, -100, false, 90),
        toggle('S2', -80, 100, false, 90),
        make('junction', 'J4', -80, 0),
        gate, make('resistor', 'R2', 340, 0, 0, 330),
        make('led', 'LED1', 460, 100, 90),
        make('ground', 'GND1', 120, 200)
      );
      connect('V1:0', 'J2:0', 'RL1:0');
      connect('J2:0', 'R3:0');
      connect('R3:1', 'S1:0');
      connect('RL1:1', 'J1:0', 'R1:0');
      connect('J1:0', 'J4:0', 'U1:2');
      connect('S1:1', 'J4:0', 'S2:0');
      connect('V1:1', 'J3:0', 'R1:1');
      connect('J3:0', 'R4:0');
      connect('R4:1', 'S2:1');
      connect('GND1:0', 'LED1:1');
      connect('U1:1', 'GND1:0');
      connect('U1:0', 'R2:0');
      connect('R2:1', 'LED1:0');
      wires.push(wire('J2:0', 'U1:3', [{x:-240,y:-280}, {x:120,y:-280}]));
      wires.push(wire('J3:0', 'GND1:0', [{x:-240,y:280}, {x:120,y:280}]));
      channels[0] = channel('R1');
      channels[1] = channel('LED1', 'i');
      initial = {time: 0, readings: {U1: {latch: params.get('lit') !== '1'}}};
    } else {
      throw Error('未知试学电路');
    }
    return { circuit: validate(circuit), focus, initial };
  }

  function fault(lesson) {
    const {circuit} = makePractice(new URLSearchParams({practice: lesson}));
    const part = id => circuit.parts.find(p => p.id === id);
    if (lesson === 'loop') part('R1').value = 3300;
    if (lesson === 'cap') part('C1').value = 0.001;
    if (lesson === 'night') part('U1').invert = 0;
    circuit.name += ' · 排错';
    return circuit;
  }

  // Re-measure a copy, keeping the learner's circuit and live scope untouched.
  function verify(lesson, draft) {
    const circuit = CircuitDoc.validate(draft);
    const part = id => circuit.parts.find(p => p.id === id);
    if (part('V1')?.type !== 'dc' || part('V1').value !== 3.3) {
      return {pass:false, text:'本题用 V1 提供 3.3 V 直流电，请先核对电源。'};
    }
    const measure = (count, previous) => {
      const sim = CircuitEngine.create(circuit, previous);
      let point;
      for (let i = 0; i < count; i++) point = sim.step(0.0005);
      return point;
    };
    if (lesson === 'loop') {
      const readings = measure(2).readings;
      const ma = readings.LED1.i * 1000;
      const pass = Math.abs(ma - 4.5) < 0.05 && Math.abs(readings.R1.v - 1.49) < 0.02;
      return {pass, text: 'LED1 电流 ' + ma.toFixed(2) + ' mA，R1 压降 ' + readings.R1.v.toFixed(2) + ' V。'};
    }
    if (lesson === 'cap') {
      if (part('R1')?.value !== 1000 || !part('S1')?.closed || part('S2')?.closed !== false) {
        return {pass:false, text:'请用 1 kΩ 的 R1 限流，闭合 S1、断开 S2，再复测充电时间。'};
      }
      const volts = measure(200).readings.C1.v;
      return {pass: Math.abs(volts - 2.086) < 0.02, text: '从 0 V 充电 100 ms 后，C1 为 ' + volts.toFixed(2) + ' V。'};
    }
    let point;
    const states = [];
    for (const contact of ['S1','S2']) {
      part('S1').closed = contact === 'S1';
      part('S2').closed = contact === 'S2';
      point = measure(4, point);
      part(contact).closed = false;
      point = measure(4, point);
      const {R1, LED1} = point.readings;
      states.push({volts:R1.v, lit:LED1.i > 1e-5});
    }
    const pass = states.every(s => Math.abs(s.volts - 1.6) < 0.01) && !states[0].lit && states[1].lit;
    const text = states.map((s, i) => '松开 S' + (i+1) + ' 后 ' + s.volts.toFixed(2) + ' V，灯' + (s.lit ? '亮' : '灭')).join('。');
    return {pass, text};
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {makePractice, fault, verify};
    return;
  }
  const params = new URLSearchParams(location.search);
  if (!params.has('practice') || window.parent === window) return;
  const practice = makePractice(params);
  const lesson = params.get('practice');
  globalThis.LabPractice = practice;
  practice.connect = api => {
    let resume = false;
    window.addEventListener('message', event => {
      if (event.source !== window.parent || event.data?.type !== 'pulselab-practice') return;
      switch (event.data.action) {
        case 'hide':
          resume = api.running();
          api.pause();
          break;
        case 'show':
          if (resume) api.resume();
          resume = false;
          break;
        case 'ask': api.ask(); break;
        case 'blank': api.open(CircuitDoc.example(-1)); break;
        case 'restore': {
          const {settings} = event.data;
          const preset = makePractice(new URLSearchParams({...settings, practice:lesson}));
          Object.assign(practice, preset);
          api.open(practice.circuit, practice.focus);
          break;
        }
        case 'fault': api.open(fault(lesson), practice.focus); break;
        case 'verify': {
          let result;
          try {
            result = verify(lesson, api.current());
          } catch {
            result = {pass:false, text:'请保留排错题的元件编号，检查接线与接地后再试。'};
          }
          window.parent.postMessage({type:'pulselab-practice-result', ...result}, '*');
          break;
        }
      }
    });
    window.parent.postMessage({type: 'pulselab-practice-ready'}, '*');
  };
})();
