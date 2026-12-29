/* Empty-sheet projects. A test fixture temporarily supplies the specified
   external loads and signals. No netlist is matched to a sample solution. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,P=LabPath,F=LabDrills.fmt;
const list=[
 ['带载基准分压',1,'选择分压比和总阻值，在电源变化时仍能带动下一级。','resistor'],
 ['指示灯限流',8,'在低电压时保留亮度，同时限制高电压时的电流与电阻发热。','resistor led'],
 ['滤波与响应速度',4,'同时守住噪声衰减和响应速度，交付一个无源 RC 低通网络。','resistor capacitor'],
 ['开漏总线上拉',6,'上拉太强会增加灌电流，太弱会延误上升沿。你来决定折中点。','resistor capacitor'],
 ['NPN 低侧驱动',12,'用小信号驱动电阻性负载，考虑低增益样品和控制端的电流预算。','resistor npn'],
 ['传感信号放大',29,'把输入范围映射到 ADC 前端，兼顾驱动负载的能力。','resistor opamp'],
 ['PMOS 高侧开关',13,'让一个接地开关控制正电源供电，松开开关时也要有确定的关断状态。','resistor pmos switch'],
 ['温控风扇整板',120,'从电源入口一直设计到驱动、温度采集与双层板，验证整机的启停行为。',''],
 ['LDO 压差与耗散',17,'从空白画布做一条逻辑电源，检查欠压、待机与满载温升。','ldo capacitor resistor'],
 ['Buck 功率级',18,'用 PMOS、肖特基、L 和 C 组成降压电路，交付三组负载下的输出和纹波。','square pmos schottky inductor capacitor resistor'],
 ['Boost 功率级',19,'用 NMOS 控制储能时间，在轻载和重载下都保持连续导通。','square nmos schottky inductor capacitor resistor']
].map(([title,lesson,goal,types],i)=>({id:i+1,title,lesson,goal,types:types.split(' ').filter(Boolean)}));
const kOf=n=>LabDepth.lesson(n).open;
const item=n=>list[kOf(n)-1];
const fmt=(x,u='')=>F(x,5)+(u?' '+u:'');
function spec(id,v=0){
 const d=list[id-1],r=(...a)=>a[v];
 const rail=r(5,3.3,9);
 const q={...d,variant:v,rail,control:0,port:'输出节点',base:.0005,chip:'',knobs:[],hints:[],limits:[],goal:d.goal};
 if(id>=9)LabOpenPower.spec(q);
 switch(id){
 case 1:{
   q.ratio=r(.4,.5,.25);
   q.rl=r(68000,68000,47000);
   q.limits=[`输入 ${rail} V，变化 ±10%。空载和外接 ${q.rl/1000} kΩ 负载时均检查。`,`Vout/Vin 应为 ${q.ratio} ± 0.025。各工况供电电流不超过 1.3 mA。`,'分压电阻逐只偏高或偏低 1%，保持相同负载，复核输出比。'];
   q.hints=['先按空载确定上下臂之比，再改变两者的总阻值。','把下臂与测试负载并联，重新计算比值。总阻值取得过小会多耗电，过大则更容易受负载影响。'];
   break;
 }
 case 2:{
   q.port='';q.chip='led';
   q.limits=[`供电 ${rail} V，变化 ±5%。使用仿真库的普通 LED。`,'标称和电压上下限时，指定 LED 正向电流都应在 8～12 mA。','总电流不超过 14 mA，任一电阻耗散不超过 100 mW。'];
   q.hints=['先沿电流方向区分 LED 的阳极和阴极，检查有没有限流路径。','库模型近似 Vf = 1.8 V + 3 Ω × I。先按 10 mA 反求串阻，再代入电源的两个边界。'];
   break;
 }
 case 3:{
   q.rail=5;q.tau=r(1,.47,2.2)*1e-3;q.fc=1/(2*Math.PI*q.tau);q.base=q.tau;
   q.limits=[`输入为 5 V 直流源，测试用零储能阶跃及单位交流激励。目标时间常数 ${fmt(1000*q.tau,'ms')}，对应约 ${fmt(q.fc,'Hz')}。`,
   '在目标频率的 0.1、1 和 10 倍处，幅度比分别应 ≥ 0.96、0.66～0.76、≤ 0.13。', '到 1 倍目标时间读数为终值目标的 58%～68%，5 倍时达到 97%～101%。输入峰值电流 ≤ 8 mA。'];
   q.hints=['确定输出端是在电容两端还是电阻两端。低通应让缓慢变化的输入通过。','单级近似 τ = RC，fc = 1/(2πRC)。检查上电第一刻的 V/R，太大可在保持 RC 乘积的同时增大 R。'];
   break;
 }
 case 4:{
   q.rail=r(3.3,3.3,5);q.cap=r(200,130,240);q.maxCap=r(350,220,400);q.rise=r(800,300,1000);q.base=q.rise*1e-9;
   q.port='总线节点';
   q.limits=[`电源 ${q.rail} V，夹具在总线外加 ${q.cap} pF 或 ${q.maxCap} pF，另用 45 Ω 模拟开漏拉低。`,
   `从零释放，两种负载都应在 ${q.rise} ns 内从 30% 升至 70%，8 倍限时处达到 90%。`,'低电平不高于 0.4 V，拉低时总电流不超过 3 mA。外接电容和低侧开关不用自己放。'];
   q.hints=['可以只放电源、上拉电阻、地和电压表。把输出选到上拉电阻靠近电压表正端的一侧。','单极点的 30%～70% 上升时间约为 0.8473 RC。用最大电容求电阻上限，用允许的下拉电流估算下限。'];
   break;
 }
 case 5:{
   q.rail=r(5,9,12);q.control=3.3;q.rl=r(270,470,620);q.chip='npn';q.port='负载下端';
   q.limits=[`供电 ${q.rail} V，控制端用另一只 3.3 V 直流源。夹具从供电正端接 ${q.rl} Ω 到你选的节点，再将负载电阻降为 80%。`,
   '控制拉低时输出 ≥ 95% 电源电压，供电电流 ≤ 0.1 mA。驱动为高时，输出 ≤ 0.28 V，控制源电流 ≤ 2.5 mA。','指定 NPN 承担至少 90% 负载电流，强迫 β ≤ 20。分别用 β = 100、25 的样品验证，VBE 拐点 0.7 V，饱和拐点 0.18 V。'];
   q.hints=['负载由夹具提供。把电流路径从电源、负载一直追到开关和地，基极需要限流。','先按 (VCC − 0.2)/(0.8 × RL) 估算最大集电极电流，除以 20 得所需基极电流，再用 (3.3 − 0.7)/IB 估算串阻。'];
   break;
 }
 case 6:{
   q.rail=5;q.control=.5;q.gain=r(2,3,4);q.chip='opamp';
   q.limits=[`用两只直流源，电源 5 V，信号源初值 0.5 V。目标 Vout = ${q.gain} × Vin。`,`信号从 0.15 V 扫到 ${fmt(4.1/q.gain,'V')}，外接负载在 10 kΩ 与 2.2 kΩ 间变化。输出误差不超过 2% 或 10 mV 中的较大值。`,
   '信号源电流 ≤ 10 μA，运放负责负载驱动。夹具使用开环增益 10⁵、输出电阻 5 Ω 的库模型，忽略带宽、失调和压摆率。'];
   q.hints=['先辨认正负电源脚，再找负反馈。输出增加时，哪一个输入端也应该随之上升？','非反相接法的闭环增益近似 1 + Rf/Rg。注意最高输入下是否碰到输出摆幅限制。'];
   break;
 }
 case 7:{
   q.rail=r(5,9,12);q.rl=r(50,90,120);q.chip='pmos';q.port='受控电源';
   q.limits=[`用 ${q.rail} V 输入与一只普通开关。输出端由夹具接 ${q.rl} Ω 和 ${q.rl/2} Ω 到地。供电另测 ±5%。`,
   '开关松开时输出 ≤ 0.1 V、待机电流 ≤ 50 μA、|VGS| ≤ 0.2 V。最高供电时另模拟 1 μA 从栅极漏向地。开关闭合时压降 ≤ 0.12 V，开关电流 ≤ 1.5 mA。','指定 PMOS 承担 ≥ 95% 负载电流，|VGS| ≤ 15 V。模型 Vth = −2 V，标称导通电阻 0.1 Ω，体二极管压降 0.75 V。'];
   q.hints=['PMOS 在正电源侧。先检查源漏方向与体二极管，再考虑开关断开时栅极电位由谁决定。','在栅源间设置上拉通路。闭合时按最高供电电压核算上拉电流，松开时按 1 μA 乘以上拉电阻估算关断偏移。'];
   break;
 }
 }
 q.allowed=['dc','ground','junction','voltmeter','ammeter',...d.types];
 return q;
}
const blank=q=>({...C.example(-1),name:q.title+' · 自己设计',base:q.base});
function nets(doc){
 const ns=E.nets(doc).filter(v=>v.refs.length),gnd=ns.find(v=>v.ground);
 const all=new Set(ns.flatMap(v=>v.refs));
 for(const ref of E.pins(doc))if(!all.has(ref))ns.push({ground:false,refs:[ref]});
 const node=ref=>ns.find(v=>v.refs.includes(ref));
 const show=n=>n.refs.filter(ref=>E.at(doc,ref.split(':')[0])?.type!=='junction').map(ref=>E.pinName(doc,ref)).join('、');
 return {ns,gnd,node,show};
}
function bindings(q,doc,b={}){
 const by=t=>doc.parts.filter(p=>p.type===t);
 const sources=by('dc').sort((a,b)=>b.value-a.value),first=sources.find(p=>p.id===b.rail)||sources[0];
 const rail=first?.id||'',ctrl=q.control?(sources.find(p=>p.id===b.ctrl&&p!==first)||sources.find(p=>p!==first))?.id||'':'';
 const device=by(q.chip),chip=(device.find(p=>p.id===b.chip)||device[0])?.id||'';
 const {ns,node,show}=nets(doc);
 const opts=ns.filter(a=>!a.ground&&show(a)).map(a=>[a.refs[0],show(a)]);
 const hint=[by('voltmeter')[0]?.id,...(q.id>=10?[by('capacitor')[0]?.id]:[]),chip].filter(Boolean).map(id=>id+':0');
 const pick=ref=>opts.find(([r])=>node(ref)===node(r))?.[0];
 const other=opts.filter(([r])=>![rail,ctrl].some(id=>node(id+':0')===node(r)));
 const out=q.port?pick(b.out)||hint.map(pick).find(Boolean)||(other.length===1?other[0][0]:''):'';
 const canSwap=[1,5,6,7].includes(q.id)||q.id>=9;
 const loads=canSwap&&out?by('resistor').filter(p=>{
    const z=[node(p.id+':0'),node(p.id+':1')];
    return z.includes(node(out))&&z.includes(q.id===5?node(rail+':0'):ns.find(n=>n.ground));
 }):[];
 const load=loads.some(p=>p.id===b.load)?b.load:b.load==='-'?'-':(q.id===5||q.id>=9)&&loads.length?loads[0].id:'-';
 return {rail,ctrl,chip,out,opts,sources,device,loads,load};
}
function check(doc,q,b){
 const by=t=>doc.parts.filter(p=>p.type===t);
 const ensure=(x,note)=>{if(!x)throw Error(note)};
 ensure(doc.parts.length,'画布仍为空。先在画布放置元件并接线。');
 ensure(doc.parts.length<=42&&doc.wires.length<=110,'本练习的夹具支持 42 个器件、110 条连线。工程仍可编辑。');
 const other=doc.parts.find(p=>!q.allowed.includes(p.type));
 ensure(!other,(other?.id||'')+' 超出本题夹具支持范围。请看允许的元件。');
 ensure(by('dc').length===(q.control?2:1),q.control?'放两只直流源，分别作为电源和信号源。':'请保留一只直流电源。');
 const {gnd,node,show}=nets(doc);ensure(gnd,'先放接地符号，建立 0 V 参考。');
 ensure(doc.wires.length,'还没有接线，单纯靠近端点不会建立网络。');
 const src=E.at(doc,b.rail),ctrl=E.at(doc,b.ctrl);
 for(const [p,goal,what] of [[src,q.rail,'供电'],[ctrl,q.control,'控制或信号']])if(goal){
    ensure(p,what+'端尚未选择。');
    ensure(node(p.id+':1')===gnd,p.id+' 的负端应接公共地。');
    ensure(node(p.id+':0')!==gnd,p.id+' 的正负端短接了。');
    ensure(Math.abs(p.value-goal)<.001,p.id+' 作为'+what+'，请把起始值设为 '+goal+' V。');
 }
 if(q.chip)ensure(b.chip,'本题需要指定一只'+C.config[q.chip].name+'。');
 if(q.port)ensure(b.out,'请在端口表指定一个相对地的输出节点，或在图上放电压表。');
 const out=node(b.out);
 if(out)ensure(![b.rail,b.ctrl].some(id=>node(id+':0')===out),'输出直接接到了激励源，夹具无法测试控制或变换功能。');
 for(const pin of E.pins(doc)){
   const p=E.at(doc,pin.split(':')[0]);
   if(p.type==='ground')continue;
   const z=node(pin);
   const ext=out&&z===out&&[1,4,5,6,7].includes(q.id)||q.id===5&&pin===b.rail+':0';
   ensure(z&&(ext||z.ground||z.refs.some(k=>{
       const other=E.at(doc,k.split(':')[0]);
       return other!==p&&!C.one(other)&&other.type!=='voltmeter';
   })),E.pinName(doc,pin)+' 缺少电流路径。单独接电压表或连接点不能形成回路。');
 }
 if(q.id>=9)LabOpenPower.check({q,b,doc,by,gnd,node,out,ensure});
 if(q.id===3)ensure(by('capacitor').length,'本项目需要无源 RC 滤波网络。');
 if(q.id===7)ensure(by('switch').length===1,'请用一只普通开关作为控制接口。');
 if(q.id===6){
   ensure(node(b.chip+':1')===gnd&&node(b.chip+':4')===node(b.rail+':0'),'先核对指定运放的 V−、V+ 和主电源。');
 }
 return {gnd:gnd.refs[0],out:b.out,tag:out?show(out):b.chip};
}

function evaluate(q,raw,choice={}){
 const answer={ok:false,wired:false,error:'',rows:[],traces:[],tag:'',metric:null};
 const V=x=>fmt(x,'V'),ma=x=>fmt(x*1000,'mA'),ns=x=>fmt(x*1e9,'ns');
 const tol=(x,a,b)=>Number.isFinite(x)&&x>=a-1e-10&&x<=b+1e-10;
 const abs=Math.abs;
 let maxPower=0,latest;
 const row=caption=>{latest={caption,checks:[],ok:true};answer.rows.push(latest)};
 const add=(label,value,target,ok,help)=>{
    latest.checks.push({label,value,target,ok:!!ok,help});if(!ok)latest.ok=false;
 };
 const trace=(title,unit,points)=>answer.traces.push({title,unit,points});
 try{
   const doc=C.validate(raw),b=bindings(q,doc,choice);
   if(b.load!=='-'){
     doc.parts=doc.parts.filter(p=>p.id!==b.load);
     const root=nets(raw);
     function map(key){
        if(key?.split(':')[0]!==b.load)return key;
        return root.node(key).refs.find(ref=>!ref.startsWith(b.load+':'));
     }
     doc.wires=doc.wires.map(w=>({...w,from:map(w.from),to:map(w.to)})).filter(w=>w.from&&w.to&&w.from!==w.to);
     b.out=map(b.out);
   }
   const {gnd,out,tag}=check(doc,q,b);answer.tag=tag;
   const resistors=doc.parts.filter(p=>p.type==='resistor');
   function fixture(a={}){
     const z=structuredClone(doc);
     const at=id=>E.at(z,id);
     const append=(type,value,one,two)=>{
       let i=0;while(at('FX'+i))i++;
       const id='FX'+i;
       z.parts.push(C.make(type,id,0,0,0,value));
       z.wires.push(C.wire(id+':0',one),C.wire(id+':1',two));
       return id;
     };
     const vin=a.rail??q.rail;at(b.rail).value=vin;
     if(b.ctrl)at(b.ctrl).value=a.ctrl??q.control;
     if(a.changed)at(a.changed).value*=a.factor;
     for(const p of z.parts){
       if(p.type==='switch')p.closed=!!a.on;
       if(p.type==='npn')Object.assign(p,{beta:a.beta??100,vbe:.7,vsat:.18});
       if(p.type==='pmos')Object.assign(p,{vth:-2,rOn:.1,bodyVf:.75});
       if(p.type==='opamp')Object.assign(p,{gain:1e5,ro:5});
     }
     const probe=out?append('voltmeter',undefined,out,gnd):null;
     if(a.leak)append('current',1e-6,b.chip+':2',gnd);
     if(a.cap)append('capacitor',a.cap,out,gnd);
     const load=a.load?append('resistor',a.load,q.id===5?b.rail+':0':out,q.id===5?out:gnd):null;
     if(q.id>=10)z.parts.find(p=>p.type==='square').waveDelay=1e-6;
     const sim=CircuitEngine.create(z);
     if(sim.floatingGates.length)throw Error('栅极没有确定直流参考，检查 '+sim.floatingGates.join('、')+' 在开关断开时的路径。');
     if(probe&&!sim.activeIds.has(probe))throw Error('输出节点缺少对地参考。请追踪它和电源的关系。');
     const off=z.parts.find(p=>!C.one(p)&&!sim.activeIds.has(p.id));
     if(off)throw Error(off.id+' 没有接入公共参考网络。');
     const sw=z.parts.find(p=>p.type==='switch');
     const step=(h=1e-5)=>{
       const r=sim.step(h).readings,v=probe?r[probe].v:0;
       if(!Number.isFinite(v))throw Error('该节点没有确定电压。');
       const i=abs(r[b.rail].i),ic=b.ctrl?abs(r[b.ctrl].i):0;
       for(const p of resistors)maxPower=Math.max(maxPower,abs(r[p.id].i*r[p.id].v));
       return {r,v,i,ic,chip:b.chip?r[b.chip]:null,il:load?r[load].i:0,is:sw?abs(r[sw.id].i):0};
     };
     return {step,ac:()=>CircuitEngine.ac(z,b.rail,probe),z};
   }
   const once=a=>fixture(a).step();
   if(q.id===1){
      const ratios=[];
      for(const f of [1,.9,1.1])for(const load of [0,q.rl]){
        const vin=q.rail*f,{v,i}=once({rail:vin,load}),ratio=v/vin;
        ratios.push(ratio);row(V(vin)+' · '+(load?fmt(load/1e3,'kΩ'):'空载'));
        add('输出与比值',V(v)+' / '+fmt(ratio),q.ratio+' ± 0.025',abs(ratio-q.ratio)<=.025+1e-10,'看下臂与负载并联后的等效电阻。负载影响过大时可等比例减小分压电阻。');
        add('电源电流',ma(i),'≤ 1.3 mA',i<=.001300001,'检查总阻值、输出短路或并联支路。');
      }
      let worst=null;
      for(const p of resistors)for(const factor of [.99,1.01]){
         const {v}=once({changed:p.id,factor,load:q.rl}),err=abs(v/q.rail-q.ratio);
         if(!worst||err>worst.err)worst={p:p.id,err,factor,v};
      }
      if(!worst)throw Error('检查分压路径。');
      row('逐只 ±1% · 最大偏差');
      add(worst.p+(worst.factor>1?' 增大':' 减小')+' 1%',fmt(worst.v/q.rail),q.ratio+' ± 0.025',worst.err<=.025+1e-10,'负载和阻值偏差可能同向叠加。给目标比值保留余量。');
      answer.metric=['带载引起的变化',fmt(100*abs(ratios[0]-ratios[1]),'百分点')];
   }else if(q.id===2){
      const points=[];
      for(const f of [.95,1,1.05]){
        const rail=q.rail*f,{chip,i}=once({rail});
        row(V(rail)+' · '+b.chip);
        points.push([rail,chip.i*1000]);
        add('LED 正向电流',ma(chip.i),'8～12 mA',tol(chip.i,.008,.012),chip.i<=1e-7?'若电流是零，检查极性和回流。':'换算各工况的限流路径等效值。');
        add('电源电流',ma(i),'≤ 14 mA',i<=.01400001,'检查指示灯旁是否还有耗电分支。');
      }
      row('所有工况 · 热负荷');
      add('单只电阻最高耗散',fmt(maxPower*1e3,'mW'),'≤ 100 mW',maxPower<=.10000001,'用 I²R 估算热耗，也可把阻值分摊到多只电阻。');
      trace('正向电流','供电 V / LED 电流 mA',points);
   }else if(q.id===3){
      const rig=fixture(),ac=rig.ac();
      for(const [mul,a,c] of [[.1,.96,1.001],[1,.66,.76],[10,0,.13]]){
        const hz=q.fc*mul,h=ac(hz);
        row(fmt(hz,'Hz')+' · '+mul+' 倍目标频率');
        add('幅度比',fmt(h.gain),mul===.1?'≥ 0.96':mul===1?'0.66～0.76':'≤ 0.13',tol(h.gain,a,c),'幅度比随频率升高而增大时，先核对取样节点。拐点不对时，检查等效源阻抗和电容。');
      }
      const val=[],vss=[],h=q.tau/100;
      let peak=0;
      for(let j=1;j<=600;j++){
        const {v,i}=rig.step(h);peak=Math.max(i,peak);
        if(j===100||j===500)val.push(v);
        if(j%4===0)vss.push([h*j*1000,v]);
      }
      row('5 V 阶跃 · 零初始储能');
      add('1τ 采样',V(val[0]),'2.9～3.4 V',tol(val[0],2.9,3.4),'时间常数偏大时，到相同采样时刻电容充入的电荷更少。');
      add('5τ 采样',V(val[1]),'4.85～5.05 V',tol(val[1],4.85,5.05),'检查有没有附加直流分压以及过慢的后级。');
      add('最大采样电流',ma(peak),'≤ 8 mA',peak<=.00800001,'串联电阻过小或电容直接跨在输入端。');
      trace('阶跃响应','时间 ms / 输出 V',[[0,0],...vss]);
      answer.metric=['最高采样电流',ma(peak)];
   }else if(q.id===4){
      const low=fixture({load:45}).step(1e6);
      row('拉低 · 45 Ω');
      add('总线电压',V(low.v),'0～0.4 V',tol(low.v,0,.4),'如果无法拉低，检查上拉强度和接线。');
      add('供电电流',ma(low.i),'≤ 3 mA',low.i<=.00300001,'上拉过强会使低电平的灌电流超标。');
      let slow=0;
      for(const cap of [q.cap,q.maxCap]){
        const {step}=fixture({cap:cap*1e-12});
        const h=q.rise*1e-9/100,levels=[.3,.7],times=[],points=[[0,0]];
        let last=0;
        for(let j=1;j<=800;j++){
           const {v}=step(h);
           while(levels.length&&last<levels[0]*q.rail&&v>=levels[0]*q.rail){
              const l=levels.shift();times.push((j-1+(l*q.rail-last)/(v-last))*h);
           }
           if(!(j%5))points.push([j*h*1e9,v]);
           last=v;
        }
        const t=times.length===2?times[1]-times[0]:null;
        if(t!==null)slow=Math.max(slow,t);
        row(cap+' pF · 释放');
        add('30% → 70%',t===null?'未到门限':ns(t),'≤ '+q.rise+' ns',t!==null&&t<=q.rise*1e-9+1e-13,'用最大负载电容检查 RC 上升时间，排除额外并联电容和下拉。');
        add('窗口末端',V(last),'≥ '+V(.9*q.rail),last>=.9*q.rail,'总线是否有到供电的独立直流通路？');
        trace(cap+' pF 释放','时间 ns / 总线电压 V',points);
      }
      answer.metric=['最慢上升沿',answer.rows.some(r=>r.checks[0].value==='未到门限')?'未到门限':ns(slow)];
   }else if(q.id===5){
      for(const [ctrl,load,beta] of [[0,q.rl,100],[q.control,q.rl,100],[q.control,q.rl,25],[q.control,.8*q.rl,25]]){
         const {chip,v,i,ic,il}=once({ctrl,load,beta}),ib=chip.drive;
         row('控制 '+V(ctrl)+' · '+fmt(load,'Ω')+' · β = '+beta);
         if(!ctrl){
           add('关断输出',V(v),'≥ '+V(.95*q.rail),v>=.95*q.rail,'检查驱动极性和基极是否仍有电流。');
           add('关断供电电流',ma(i),'≤ 0.1 mA',i<=.000100001,'检查关断状态有没有常通路径。');
         }else{
           const bf=ib>1e-10?chip.i/ib:null;
           add('导通输出',V(v),'0～0.28 V',tol(v,0,.28),'压降过大时，检查集电极接法以及基极是否有足够的驱动。');
           add('控制电流',ma(ic),'≤ 2.5 mA',ic<=.002500001,'增加基极限流，核对控制源和基极其他支路。');
           add('集电极电流',ma(chip.i),'≥ '+ma(.9*Math.max(0,il)),il>.001&&chip.i>=.9*il,'检查是否由这只 NPN 承担负载。');
           add('强迫 β',bf===null?'无基流':fmt(bf),'0～20',bf!==null&&tol(bf,0,20),'按最重负载反推基流。基流偏小时，低增益样品有可能退到放大区。');
         }
      }
   }else if(q.id===6){
      let worst=0;
      for(const load of [10000,2200]){
         const points=[];
         for(const ctrl of [.15,.5,.8,4.1/q.gain]){
           const {v,chip,ic,il}=once({load,ctrl});
           const ref=ctrl*q.gain,err=abs(v-ref),band=Math.max(.01,ref*.02);
           worst=Math.max(worst,err);
           row('输入 '+V(ctrl)+' · '+fmt(load/1e3,'kΩ'));
           add('输出',V(v),V(ref)+' ± '+V(band),err<=band+1e-10,'检查反馈方向、分压比和输出摆幅。');
           add('从信号源取电',fmt(ic*1e6,'μA'),'≤ 10 μA',ic<=1.000001e-5,'信号输入不应直接驱动负载，检查输入阻抗。');
           add('运放输出供流',ma(-chip.i),'≥ '+ma(.9*Math.max(0,il)),il>1e-6&&-chip.i>=.9*il,'检查负载端的实际驱动者。');
           points.push([ctrl,v]);
         }
         trace(fmt(load/1e3,'kΩ')+' 传输曲线','输入 V / 输出 V',points);
      }
      answer.metric=['最大输出偏差',fmt(worst*1e3,'mV')];
   }else if(q.id===7){
      let worst=0;
      for(const [on,f,load,leak] of [[0,1,q.rl],[0,1.05,q.rl],[0,1.05,q.rl,1],[1,1,q.rl],[1,.95,q.rl/2],[1,1.05,q.rl/2]]){
         const rail=f*q.rail,{v,i,is,chip,il}=once({rail,load,on,leak}),dv=rail-v;
         row((on?'闭合':leak?'松开 + 1 μA 漏电':'松开')+' · '+V(rail)+' · '+fmt(load,'Ω'));
         add('栅源电压',V(chip.vgs),on?'−15～−2 V':'±0.2 V',on?tol(chip.vgs,-15,-2):abs(chip.vgs)<=.2,'用 VG 减 VS，检查上拉和下拉路径。');
         if(on){
           worst=Math.max(worst,dv);
           add('供电压降',V(dv),'0～0.12 V',tol(dv,0,.12),'高电平输出仍偏低时，核对栅源电压和导通通路。');
           add('开关电流',ma(is),'≤ 1.5 mA',is<=.001500001,'估算上拉电阻在最高输入电压下的电流。');
           add('沟道供流',ma(-chip.iChannel),'≥ '+ma(.95*Math.max(0,il)),il>.001&&-chip.iChannel>=.95*il,'检查 D/S 方向以及负载电流是否实际经过沟道。');
         }else{
           add('关断输出',V(v),'0～0.1 V',tol(v,0,.1),'检查体二极管方向和栅极关断电位。');
           add('待机电流',fmt(i*1e6,'μA'),'≤ 50 μA',i<=.000050001,'沿关断后的供电路径排查旁路或体二极管。');
         }
      }
      answer.metric=['最大导通压降',fmt(worst*1e3,'mV')];
   }
   if(q.id>=9)LabOpenPower.evaluate({q,b,doc,fixture,row,add,trace,answer,fmt,ma,V,tol});
   answer.wired=answer.rows.length>0;
   answer.ok=answer.wired&&answer.rows.every(r=>r.ok);
   answer.metric??=['电阻峰值耗散',fmt(maxPower*1e3,'mW')];
 }catch(err){answer.error=err.message}
 return answer;
}

function initial(n,x={}){
 const chosen=P.int(x.variant,2);
 return {variant:Object.hasOwn(x,'variant')?chosen:item(n).lesson===n?0:n%3,side:P.int(x.side,1),
    helped:P.int(x.helped,7),passed:P.int(x.passed,7),tries:P.int(x.tries),notes:P.str(x.notes,1600),
    work:[0,1].map(i=>{
       const t=x.work?.[i]||{};let doc=null;
       if(t.doc)try{doc=C.validate(t.doc)}catch{}
       const port={};
       for(const k of ['rail','ctrl','chip','out','load'])port[k]=P.str(t.port?.[k],24);
       return {doc,port,example:!!t.example,results:!!doc&&!!t.results};
    })};
}
function clean(raw){
 const z={};for(let n=1;n<=120;n++)if(raw?.[n]&&item(n).id!==8)z[n]=initial(n,P.object(raw[n]));return z;
}
function state(g,n){
 const k=(g.path??=P.empty()).openwork??={};
 return k[n]??=initial(n);
}
const question=(n,s)=>spec(kOf(n),s.variant);
const hash=q=>'o'+q.id+'-'+q.variant;
const passKeys=['wireup','openboard'];
function assist(g,n,level=1){
 const s=state(g,n),q=question(n,s);
 s.helped|=1<<q.variant;
 for(const [i,k] of passKeys.entries())P.help(g,n,k,hash(q),level,i===0);
}
function put(g,n,doc,slot,example){
 const s=state(g,n),a=s.work[slot??s.side],before=a.doc,valid=C.validate(doc);
 if(JSON.stringify(before)!==JSON.stringify(valid))a.results=false;
 a.doc=valid;
 if(example!==undefined){a.example=example;a.results=false;a.port=initial(n).work[0].port}
 if(!a.doc.parts.length)a.example=false;
}
function submit(g,n){
 const s=state(g,n),q=question(n,s),a=s.work[s.side];
 if(!a.doc?.parts?.length)return {ok:false,wired:false,error:'还没有设计。先从空白画布放入元件。',rows:[],traces:[]};
 if(a.example)assist(g,n,3);
 const grade=evaluate(q,a.doc,a.port);
 a.results=true;s.tries++;
 P.record(g,n,'wireup',hash(q),grade.wired,{type:'connect',label:q.title+' · 端口与回路'});
 P.record(g,n,'openboard',hash(q),grade.ok,{type:'limits',label:q.title+' · 多工况指标'});
 if(grade.ok)s.passed|=1<<s.variant;
 return grade;
}
P.register('openwork',clean);
globalThis.LabOpen={list,item,spec,fmt,blank,bindings,check,evaluate,state,question,put,submit,assist,clean};
})();
