/* PulseLab 离线瞬态仿真。时间、元件参数和读数均使用 SI 基本单位。 */
(() => {
  'use strict';

  const extra = globalThis.Macros || (typeof require==='function'?require('./macros.js')&&globalThis.Macros:null);
  const types = new Set(['dc', 'sine', 'square', 'current', 'resistor', 'lamp',
    'capacitor', 'inductor', 'switch', 'diode', 'led', 'ground', 'junction','voltmeter','ammeter',
    'nmos','pmos']);
  const positive = new Set(['resistor', 'lamp', 'capacitor', 'inductor']);
  const gamma = 1 - 1 / Math.SQRT2;
  const extrapolate = (1 - gamma) / gamma;
  const leakage = 1e-12;
  const bodyResistance = .1;

  // Enhancement MOSFET, bulk tied to source. All external currents use D→S.
  // Mirror the internal voltages for PMOS. A 3 V gate overdrive sets the
  // reference differential resistance in the limit Vds→0, in either direction.
  function mosPoint(c,vds,vgs){
    const d=c.sign*vds, u=c.sign*(vgs-c.vth);
    const high=Math.max(0,u),low=Math.max(0,u-d);
    const channel=high>0&&low>0
      ? c.beta*(u-.5*d)*d
      : .5*c.beta*(high*high-low*low);
    const body=Math.max(0,-d-c.bodyVf)/bodyResistance;
    const iBody=-c.sign*body, iChannel=c.sign*channel;
    const gds=c.beta*low+(body>0?1/bodyResistance:0)+leakage;
    const gm=c.beta*(high>0&&low>0?d:high-low);
    const mode=body>0?'body':high===0&&low===0?'off':high&&low?'linear':'saturation';
    return {i:iChannel+iBody+leakage*vds,iBody,iChannel,gds,gm,mode};
  }
  function stampMOS(c,vds,vgs){
    // A newly opened common-source switch can see an almost open load.
    // Start at a resistive operating point only when S is set by ideal sources.
    // A follower needs its transconductance to retain negative feedback.
    const limit=(v,prev)=>Math.sign(v)*Math.min(Math.abs(v),10+3*Math.abs(prev));
    vgs=limit(vgs,c.lastGS);
    if(c.fixedSource&&c.g===leakage&&!c.gm&&c.sign*(vgs-c.vth)>0)vds=0;
    else if(vds*c.lastDS<0 && Math.abs(vds)>Math.max(1,Math.abs(c.lastDS)*3))vds=0;
    else vds=limit(vds,c.lastDS);
    const point=mosPoint(c,vds,vgs);
    c.g=point.gds;c.gm=point.gm;
    c.h=point.i-c.g*vds-c.gm*vgs;
    c.lastDS=vds;c.lastGS=vgs;
  }

  // 编号 0 始终为地。合并导线、识别悬空子图和检查理想电压源回路时分别使用。
  function groups(size) {
    const parents = Int32Array.from({length: size}, (_, i) => i);
    function find(i) {
      while (parents[i] !== i) {
        parents[i] = parents[parents[i]];
        i = parents[i];
      }
      return i;
    }
    function join(i, j) {
      const a = find(i), b = find(j);
      parents[Math.max(a, b)] = Math.min(a, b);
      return a !== b;
    }
    return {find, join};
  }

  function compile(parts, wires) {
    if (!Array.isArray(parts) || !Array.isArray(wires)) throw Error('电路数据格式有误');
    const pins = new Map();
    function pin(name) {
      const index = pins.size + 1;
      pins.set(name, index);
      return index;
    }
    const all = parts.map(p => {
      if (!p || typeof p.id !== 'string' || !p.id || p.id.includes(':') || pins.has(p.id + ':0'))
        throw Error('元件编号无效或重复');
      const {id, type} = p;
      if (!types.has(type)) throw Error(id + ' 的元件类型暂不支持');
      const single = type === 'ground' || type === 'junction';
      const value = Number(p.value), freq = Number(p.freq ?? 1000), offset = Number(p.offset ?? 0);
      const duty=Number(p.duty ?? 50);
      const source = type === 'dc' || type === 'sine' || type === 'square';
      const sign=type==='nmos'?1:type==='pmos'?-1:0;
      const vth=Number(p.vth ?? sign*2), rOn=Number(p.rOn ?? .1), bodyVf=Number(p.bodyVf ?? .75);
      if(sign&&!(Number.isFinite(vth)&&vth*sign>0&&Number.isFinite(rOn)&&rOn>0&&Number.isFinite(bodyVf)&&bodyVf>0))
        throw Error(id+' 的阈值极性、导通电阻或体二极管压降无效');
      if(type==='square'&&!(duty>=0&&duty<=100))throw Error(id+' 的占空比应在 0% 至 100% 之间');
      if (positive.has(type) && !(value > 0 && Number.isFinite(value)))
        throw Error(id + ' 的参数必须大于零');
      if ((source || type === 'current') && !Number.isFinite(value))
        throw Error(id + (source ? ' 的电压值无效' : ' 的电流值无效'));
      if ((type === 'sine' || type === 'square') && !(freq > 0 && Number.isFinite(freq) && Number.isFinite(offset)))
        throw Error(id + ' 的频率或偏置无效');
      return {
        id, type, value, freq, offset, duty, single, source, closed: !!p.closed, wave:p.waveIndex,waveDelay:p.waveDelay||0,byte:p.byte||0,
        behavior:p.behavior,
        a: pin(id + ':0'), b: single ? 0 : pin(id + ':1'),
        gate:sign?pin(id+':2'):0, sign,vth,bodyVf,beta:sign?1/(3*rOn):0,
        gm:0, lastDS:0, lastGS:0, fixedSource:false, floatingGate:false,
        k: 0, g: sign?leakage:0, h: 0, v: 0, i: 0, on: false,
        knee: type === 'diode' ? 0.7 : type === 'led' ? 1.8 : 0,
        slope: type === 'led' ? 1 / 3 : 1
      };
    });
    const size = pins.size + 1, nets = groups(size);
    for (const c of all) if (c.type === 'ground') nets.join(c.a, 0);
    for (const w of wires) {
      if (!w || !pins.has(w.from) || !pins.has(w.to)) throw Error('导线端点无效，请检查连线');
      nets.join(pins.get(w.from), pins.get(w.to));
    }
    const connected = groups(size), conductive = groups(size);
    for (const c of all) {
      c.a = nets.find(c.a);
      c.b = nets.find(c.b);
      if(c.sign)c.gate=nets.find(c.gate);
      if (c.single || c.type==='voltmeter') continue;
      connected.join(c.a, c.b);
      if (c.type !== 'current' && (c.type !== 'switch' || c.closed)) conductive.join(c.a, c.b);
    }
    // An ideal voltmeter must not provide a reference or load either node.
    const active = all.filter(c => !connected.find(c.a) && (c.type!=='voltmeter' ||
      (!connected.find(c.b) && conductive.find(c.a)===conductive.find(c.b))));
    const activeSet = new Set(active);
    if (wires.length && !active.some(c => !c.single) && all.some(c => !c.single))
      throw Error('请将接地端连接到电路，作为电压参考点');

    // 断开开关可能产生浮置子网。每个子网选一个零电位，检查电流源有无回路。
    const balance = new Float64Array(size), magnitude = new Float64Array(size);
    const ideal = groups(size);
    for (const c of active) {
      if (c.type === 'current') {
        const a = conductive.find(c.a), b = conductive.find(c.b);
        if (a === b) continue;
        balance[a] += c.value;
        balance[b] -= c.value;
        magnitude[a] += Math.abs(c.value);
        magnitude[b] += Math.abs(c.value);
      }
      if (c.source || c.type==='ammeter' || (c.type === 'switch' && c.closed)) {
        if (!ideal.join(c.a, c.b)){
          if(c.type==='ammeter')throw Error(c.id+' 需串入待测支路，请移除并联的导线或理想电压源');
          throw Error(c.id + ' 形成短路或理想电压源回路，请检查连线或串入电阻');
        }
      }
    }
    for (let i = 0; i < size; i++) {
      if (Math.abs(balance[i]) > 1e-12 * magnitude[i])
        throw Error('电流源没有闭合回路，请连接负载或检查开关');
    }

    const ids = new Map();
    function node(net) {
      if (conductive.find(net) === net) return 0;
      if (!ids.has(net)) ids.set(net, ids.size + 1);
      return ids.get(net);
    }
    for (const c of all) {
      if (!activeSet.has(c)) c.a = c.b = c.gate = 0;
      else {
        // An insulated gate never joins D or S in the connectivity graph.
        // No path to the source's reference means an undefined gate bias.
        // Mark it, and use VGS = 0 for this teaching model.
        if(c.sign){
          c.fixedSource=ideal.find(c.b)===0;
          c.floatingGate=conductive.find(c.gate)!==conductive.find(c.b);
          c.gate=node(c.floatingGate?c.b:c.gate);
        }
        c.a = node(c.a);
        c.b = node(c.b);
      }
    }
    let n = ids.size;
    for (const c of active) {
      if (c.source || c.type==='ammeter' || (c.type === 'switch' && c.closed)) c.k = ++n;
      else if (c.type === 'resistor' || c.type === 'lamp') c.g = 1 / c.value;
      else if (c.type === 'current') c.h = c.value;
    }
    const indices=new Map(all.map(c=>[c.id+':0',c.a]));
    for(const c of active)if(c.behavior){
      const {refs,fn,owner}=c.behavior;
      c.taps=refs.map(y=>indices.get(y));c.law=fn;c.owner=owner;
      c.gains=Array(c.taps.length).fill(0);c.g=1e-11;
    }
    return {all, branches: active.filter(c => !c.single), n,indices};
  }

  // 带列主元选择的 LU 分解。忽略第 0 行列，使接地元件与其他元件共用矩阵装配逻辑。
  function factor(n, branches) {
    const m = Array.from({length: n + 1}, () => new Float64Array(n + 1));
    const pivots = new Int32Array(n + 1);
    for (const c of branches) {
      const {a, b, k} = c;
      if (k) {
        m[a][k] = m[k][a] = 1;
        m[b][k] = m[k][b] = -1;
      } else if (a !== b) {
        if (c.knee) {
          c.g = 1e-11 + (c.on ? c.slope : 0);
          c.h = c.on ? -c.knee * c.slope : 0;
        }
        m[a][a] += c.g;
        m[b][b] += c.g;
        m[a][b] -= c.g;
        m[b][a] -= c.g;
        if(c.taps)extra.stamp(c,m);
        if(c.gm){
          m[a][c.gate]+=c.gm;m[a][b]-=c.gm;
          m[b][c.gate]-=c.gm;m[b][b]+=c.gm;
        }
      }
    }
    for (let k = 1; k <= n; k++) {
      let best = k;
      for (let i = k + 1; i <= n; i++) if (Math.abs(m[i][k]) > Math.abs(m[best][k])) best = i;
      pivots[k] = best;
      if (best !== k) [m[best], m[k]] = [m[k], m[best]];
      const row = m[k];
      if (!row[k] || !Number.isFinite(row[k])) throw Error('电路方程无解，请检查接地、回路及元件参数');
      for (let i = k + 1; i <= n; i++) {
        const dst = m[i];
        if (!dst[k]) continue;
        const ratio = dst[k] /= row[k];
        for (let j = k + 1; j <= n; j++) dst[j] -= ratio * row[j];
      }
    }
    return function solve(x) {
      x[0] = 0;
      for (let i = 1; i <= n; i++) {
        const j = pivots[i], temp = x[i];
        x[i] = x[j];
        x[j] = temp;
      }
      for (let i = 1; i <= n; i++) {
        const row = m[i];
        for (let j = 1; j < i; j++) x[i] -= row[j] * x[j];
      }
      for (let i = n; i > 0; i--) {
        const row = m[i];
        for (let j = i + 1; j <= n; j++) x[i] -= row[j] * x[j];
        x[i] /= row[i];
        if (!Number.isFinite(x[i])) throw Error('仿真数值溢出，请检查元件参数或减小时间步长');
      }
    };
  }

  function squareHigh(c,t) {
    if(c.duty===0||c.duty===100)return c.duty===100;
    const cycles=t*c.freq-c.waveDelay;
    const z=cycles+8*Number.EPSILON*Math.max(1,cycles);
    return z-Math.floor(z)<c.duty/100;
  }

  function create({parts, wires} = {}, previous = null) {
    const expanded=extra.expand({parts,wires},previous);
    const {all, branches, n,indices} = compile(expanded?.parts||parts, expanded?.wires||wires);
    const controls=branches.filter(c=>c.law),states=expanded?.state||[];
    for(const s of states)s.nodes=s.refs.map(t=>indices.get(t));
    const storage = branches.filter(c => c.type === 'capacitor' || c.type === 'inductor');
    const diodes = branches.filter(c => c.knee);
    const mosfets = branches.filter(c => c.sign);
    const squares = branches.filter(c => c.type === 'square');
    const x = new Float64Array(n + 1);
    let solve, lastH = 0, time = 0, timeError = 0, discontinuity = true;
    if (previous) {
      if (!(Number.isFinite(previous.time) && previous.time >= 0)) throw Error('初始时间无效');
      time = previous.time;
      // Across a switch event the continuous states are capacitor voltage
      // and inductor current. Rebuild the MNA matrix for the new topology.
      for (const c of storage) {
        const key = c.type === 'capacitor' ? 'v' : 'i';
        const value = previous.readings?.[c.id]?.[key] ?? expanded?.initial.get(c.id) ?? 0;
        if (!Number.isFinite(value)) throw Error(c.id+' 的初始状态无效');
        c[key] = value;
      }
    }

    for(const c of controls)extra.update(c,x,true);
    function stage(t,final=false) {
      for (let it = 0; it < 32 + 4 * diodes.length + 12 * mosfets.length + 10 * controls.length; it++) {
        // 步长和二极管状态不变时，矩阵只需分解一次。
        solve ??= factor(n, branches);
        x.fill(0);
        for (const c of branches) {
          if (c.k) {
            if (c.type === 'dc') x[c.k] = c.value;
            if (c.type === 'sine'){
              const cycles=t*c.freq-c.waveDelay,ph=cycles-Math.floor(cycles+1e-12);
              const symbol=(mode)=>{
                const count=mode===5?10:mode===6?9:8;
                const k=(Math.floor(cycles+1e-10)%count+count)%count;
                const bit=mode===5?(k===0?0:k===9?1:(c.byte>>(k-1))&1):k===8?0:(c.byte>>(7-k))&1;
                return bit?1:-1;
              };
              const v=c.wave>=5?symbol(c.wave):c.wave===2?1-4*Math.abs(ph-.5):c.wave===3?2*ph-1:c.wave===4?1-2*ph:Math.sin(2*Math.PI*cycles);
              x[c.k]=c.offset+c.value*v;
            }
            if (c.type === 'square') x[c.k] = c.offset + (squareHigh(c,t) ? c.value : -c.value);
          } else {
            x[c.a] -= c.h;
            x[c.b] += c.h;
          }
        }
        solve(x);
        let flip = null, worst = 1e-10;
        for (const d of diodes) {
          const error = (x[d.a] - x[d.b] - d.knee) * (d.on ? -1 : 1);
          if (error > worst) {
            worst = error;
            flip = d;
          }
        }
        // First release a reverse-biased diode. Changing both this branch
        // and a series current regulator to cutoff in one pass would
        // skip the zero-current end of the regulator's linear segment.
        if(flip&&flip.on&&controls.length){flip.on=false;solve=null;continue}
        let adjusted=false;
        for(const c of mosfets){
          const ds=x[c.a]-x[c.b],gs=x[c.gate]-x[c.b];
          const actual=mosPoint(c,ds,gs).i;
          const linear=c.g*ds+c.gm*gs+c.h;
          if(Math.abs(actual-linear)>1e-13+1e-11*Math.abs(actual)){
            stampMOS(c,ds,gs);
            adjusted=true;
          }
        }
        for(const c of controls)if(extra.update(c,x))adjusted=true;
        if (!flip&&!adjusted) {
          if(!states.length||!extra.settle(final?states:states.filter(s=>s.context.seed),x))return;
          for(const c of controls)extra.update(c,x,true);
        }
        if(flip)flip.on = !flip.on;
        solve = null;
      }
      throw Error((controls.length?'受控器件 '+[...new Set(controls.map(c=>c.owner))].join('、'):mosfets.length?'MOS 管或二极管':'二极管')+'工作点未收敛，请检查连接或减小时间步长');
    }

    function step(dt) {
      if (!(dt > 0 && Number.isFinite(dt))) throw Error('时间步长必须为正数');
      const increment = dt - timeError, next = time + increment;
      if (!Number.isFinite(next) || next <= time) throw Error('时间步长超出可计算范围');
      // 零初始储能。二阶 SDIRK 对刚性电路有阻尼，启动和方波跳变处后向欧拉重启。
      const second = storage.length && !discontinuity &&
        !squares.some(c => squareHigh(c,time)!==squareHigh(c,next));
      if (storage.length) {
        const h = second ? gamma * dt : dt;
        if (lastH !== h) {
          for (const c of storage) c.g = c.type === 'capacitor' ? c.value / h : h / c.value;
          lastH = h;
          solve = null;
        }
        for (const c of storage) c.h = c.type === 'capacitor' ? -c.g * c.v : c.i;
        if (second) {
          stage(time + h);
          for (const c of storage) {
            const v1 = x[c.a] - x[c.b];
            if (c.type === 'capacitor') c.h = -c.g * (c.v + extrapolate * (v1 - c.v));
            else c.h = c.i + extrapolate * c.g * v1;
          }
        }
      }
      for(const {context} of states){context.checked=false;context.dt=dt}
      stage(next,true);
      const readings = Object.create(null);
      for (const c of all) {
        const a = x[c.a], b = x[c.b], v = a - b;
        const vgs=c.sign?x[c.gate]-b:0;
        const op=c.sign?mosPoint(c,v,vgs):null;
        const i = op?op.i:c.k ? x[c.k] : c.taps?extra.flux(c,x):c.g * v + c.h;
        if (!Number.isFinite(v) || !Number.isFinite(i)) throw Error('读数超出范围，请检查元件参数');
        readings[c.id] = op?{v,i,a,b,vgs,gate:x[c.gate],iBody:op.iBody,iChannel:op.iChannel,
          mode:op.mode,floatingGate:c.floatingGate}:{v,i,a,b};
        c.v = v;
        c.i = i;
      }
      timeError = next - time - increment;
      time = next;
      discontinuity = false;
      if(expanded)expanded.adorn(readings);
      return {time, readings};
    }
    const activeIds=new Set(branches.map(c=>c.id));
    const floatingGates=mosfets.filter(c=>c.floatingGate).map(c=>c.id);
    return {step,activeIds,floatingGates};
  }
  // Frequency-domain MNA. Apply a unit phasor to one voltage source, set all
  // other AC excitations to zero and return the voltage across the output part.
  function ac({parts,wires}, inputId, outputId) {
    const expanded=extra.expand({parts,wires},null,true);
    if(expanded){parts=expanded.parts;wires=expanded.wires}
    const components = parts.map(p => p.type === 'current' ? {...p,value:0} : p);
    const {branches,n} = compile(components,wires);
    const input = branches.find(c => c.id === inputId && c.source);
    const output = branches.find(c => c.id === outputId);
    if (!input) throw Error('请选择接入电路并已接地的电压源。');
    if (!output) throw Error('请选择已接入电路的输出元件。');
    if (branches.some(c=>c.knee||c.sign)) throw Error('频率响应只支持线性电路。MOS 管、二极管和 LED 请使用示波器观察。');
    const rhs = n+1;
    const real = Array.from({length:n+1},()=>new Float64Array(n+2));
    const imag = Array.from({length:n+1},()=>new Float64Array(n+2));
    const singular = '此频率下方程无唯一解，请检查开路或理想谐振回路。';
    return function at(frequency) {
      if (!(frequency>0 && Number.isFinite(frequency))) throw Error('频率必须大于零');
      const omega = 2*Math.PI*frequency;
      for(let i=0;i<=n;i++){real[i].fill(0);imag[i].fill(0)}
      for(const {a,b,k,type,g,value} of branches){
        if(k){
          real[a][k]=real[k][a]=1;
          real[b][k]=real[k][b]=-1;
        }else if(a!==b){
          const s=type==='capacitor'?omega*value:type==='inductor'?-1/(omega*value):0;
          real[a][a]+=g;real[b][b]+=g;real[a][b]-=g;real[b][a]-=g;
          imag[a][a]+=s;imag[b][b]+=s;imag[a][b]-=s;imag[b][a]-=s;
        }
      }
      real[input.k][rhs]=1;
      for(let k=1;k<=n;k++){
        let best=k,max=0;
        for(let i=k;i<=n;i++){
          const v=real[i][k]**2+imag[i][k]**2;
          if(v>max){max=v;best=i}
        }
        if(!max||!Number.isFinite(max))throw Error(singular);
        if(best!==k){
          [real[k],real[best]]=[real[best],real[k]];
          [imag[k],imag[best]]=[imag[best],imag[k]];
        }
        const rk=real[k],ik=imag[k],pr=rk[k],pi=ik[k];
        for(let i=k+1;i<=n;i++){
          const r=real[i],im=imag[i],ar=r[k],ai=im[k];
          if(!ar&&!ai)continue;
          const u=(ar*pr+ai*pi)/max, v=(ai*pr-ar*pi)/max;
          for(let j=k+1;j<=rhs;j++){
            r[j]-=u*rk[j]-v*ik[j];
            im[j]-=u*ik[j]+v*rk[j];
          }
        }
      }
      for(let i=n;i>0;i--){
        const r=real[i],im=imag[i];
        let ar=r[rhs],ai=im[rhs];
        for(let j=i+1;j<=n;j++){
          ar-=r[j]*real[j][rhs]-im[j]*imag[j][rhs];
          ai-=r[j]*imag[j][rhs]+im[j]*real[j][rhs];
        }
        const den=r[i]**2+im[i]**2;
        r[rhs]=(ar*r[i]+ai*im[i])/den;
        im[rhs]=(ai*r[i]-ar*im[i])/den;
      }
      const x=real[output.a][rhs]-real[output.b][rhs];
      const y=imag[output.a][rhs]-imag[output.b][rhs];
      const gain=Math.hypot(x,y);
      if(!Number.isFinite(gain))throw Error(singular);
      return {frequency,gain,db:20*Math.log10(gain),phase:gain?Math.atan2(y,x)*180/Math.PI:null};
    };
  }

  // Frequency points are logarithmically spaced. Refine local peaks before
  // searching for half-power crossings so narrow resonances are not missed.
  function sweep(doc,inputId,outputId,min=1,max=1e6){
    if(!Number.isFinite(min)||!Number.isFinite(max)||min<=0||min>=max)throw Error('起始频率必须小于终止频率。');
    const at=ac(doc,inputId,outputId), points=[];
    const steps=Math.max(240,Math.ceil(100*Math.log10(max/min)));
    for(let i=0;i<=steps;i++)points.push(at(min*(max/min)**(i/steps)));
    const refined=[];
    for(let i=1;i<steps;i++){
      if(points[i].gain<=points[i-1].gain*(1+1e-10)||points[i].gain<points[i+1].gain)continue;
      let a=points[i-1].frequency,b=points[i+1].frequency;
      for(let j=0;j<36;j++){
        const r=(b/a)**(1/3);
        if(at(a*r).gain<at(b/r).gain)a*=r;else b/=r;
      }
      refined.push(at(Math.sqrt(a*b)));
    }
    points.push(...refined);points.sort((a,b)=>a.frequency-b.frequency);
    const peak=points.reduce((a,b)=>a.gain>=b.gain?a:b);
    if(!peak.gain)throw Error('输出电压为零，请检查输出元件、接线和开关状态。');
    const cutoffs=[],half=peak.gain/Math.SQRT2;
    for(let i=1;i<points.length;i++){
      let a=points[i-1], b=points[i];
      if((a.gain>half)===(b.gain>half))continue;
      for(let j=0;j<30;j++){
        const c=at(Math.sqrt(a.frequency*b.frequency));
        if((a.gain>half)===(c.gain>half))a=c;else b=c;
      }
      cutoffs.push(at(Math.sqrt(a.frequency*b.frequency)));
    }
    return {at,points,peak,cutoffs};
  }
  globalThis.CircuitEngine = {create,ac,sweep};
})();
