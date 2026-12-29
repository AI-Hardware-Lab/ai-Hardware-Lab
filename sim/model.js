/* 工程格式使用 SI 基本单位。端点 0 为电压正参考端，元件先水平放置再顺时针旋转。 */
(() => {
  'use strict';
  const ext=globalThis.Devices||(typeof require==='function'?require('./devices.js')&&globalThis.Devices:null);
  const specs = {
    resistor: ['电阻','R',1000,'Ω','阻值',.001,1e8],
    capacitor: ['电容','C',1e-7,'F','电容量',1e-13,1],
    inductor: ['电感','L',.01,'H','电感量',1e-10,100],
    switch: ['开关','S'], ground: ['接地','GND'], lamp: ['灯泡','B',100,'Ω','灯丝电阻',.1,1e7],
    dc:['直流电源','V',5,'V','电压',-1e4,1e4],
    sine:['交流电源','V',5,'V','峰值电压',0,1e4],
    square:['方波电源','V',2.5,'V','峰值电压',0,1e4],
    current:['电流源','I',.001,'A','电流',-100,100],
    diode:['二极管','D'],led:['发光二极管','LED'],junction:['连接点','J'],
    nmos:['NMOS','M'],pmos:['PMOS','M'],
    voltmeter:['电压表','VM'],ammeter:['电流表','AM']
  };
  const groups = [['基础元件','resistor','capacitor','inductor','switch','ground','lamp'],
    ['电源','dc','sine','square','current'],['半导体','nmos','pmos','diode','led'],['测量仪表','voltmeter','ammeter']];
  for(const d of Object.values(ext.defs)){
    specs[d.type]=d.type==='generator'?[d.name,d.tag,2.5,'V','峰值电压',0,1e4]:[d.name,d.tag];
    let cat=groups.find(g=>g[0]===d.group);
    if(!cat)groups.push(cat=[d.group]);cat.push(d.type);
  }
  const config = Object.fromEntries(Object.entries(specs).map(([type,[name,prefix,value,unit,label,min,max]]) =>
    [type,{name,prefix,value,unit,label,min,max}]));
  const units = {s:[['μs',1e-6],['ms',1e-3],['s',1]],Ω:[['mΩ',.001],['Ω',1],['kΩ',1e3],['MΩ',1e6]], F:[['pF',1e-12],['nF',1e-9],['μF',1e-6],['mF',1e-3],['F',1]],
    '%':[['%',1]],
    H:[['nH',1e-9],['μH',1e-6],['mH',1e-3],['H',1]], V:[['mV',.001],['V',1]], A:[['μA',1e-6],['mA',1e-3],['A',1]], Hz:[['Hz',1],['kHz',1000],['MHz',1e6]]};
  for(const u of ['倍','°C','K','lx','码','位'])units[u]=[[u,1]];
  units.W=[['μW',1e-6],['mW',1e-3],['W',1]];
  units.A.unshift(['nA',1e-9]);units.V.unshift(['μV',1e-6]);
  units['V/s']=[['V/s',1],['V/ms',1e3],['V/μs',1e6]];
  for(const d of Object.values(ext.defs))for(const [,,unit] of d.fields)units[unit]??=[[unit,1]];
  units['Ω'].push(['GΩ',1e9]);
  function scale(v,unit){
    const list=units[unit];
    return list.findLast(([u,k])=>Math.abs(v)>=k*.9999999999) || (v===0 ? list.at(-1) : list[0]);
  }
  function fmt(v,unit){
    const [u,k]=scale(v,unit);
    return +((v/k).toPrecision(5))+' '+u;
  }
  // Plain numbers use the chosen unit. An explicit SI suffix always wins.
  function parseValue(text,unit,factor=1){
    const cleaned=String(text).trim().normalize('NFKC').replace(/\s+/g,'').replace(/−/g,'-');
    const m=/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(.*)$/i.exec(cleaned);
    if(!m||!Object.hasOwn(units,unit))return null;
    let suffix=m[2]===unit.normalize('NFKC')?unit:m[2].replace(/^[uµ]/,'μ').replace(/^K/,'k');
    if(unit==='Ω')suffix=suffix.replace(/(?:ohms?|欧姆|欧|ω|R)$/i,'Ω');
    if(unit==='Hz')suffix=suffix.replace(/hz$/i,'Hz');
    if(['A','V','F','H'].includes(unit)&&suffix.toUpperCase().endsWith(unit))suffix=suffix.slice(0,-1)+unit;
    if(suffix){
      const pair=units[unit].find(([u])=>suffix===u||suffix+unit===u);
      if(!pair)return null;
      factor=pair[1];
    }
    const value=+(Number(m[1])*factor).toPrecision(12);
    return Number.isFinite(value)?{value,factor}:null;
  }
  const source = p=>['sine','square','generator'].includes(p.type);
  const gauge = p=>p.type==='voltmeter'||p.type==='dmm'||p.type==='ammeter';
  const one = p=>['ground','junction'].includes(p.type);
  const mos = p=>p?.type==='nmos'||p?.type==='pmos';
  const pins = p=>ext.get(p)?ext.get(p).ports.map((_,i)=>i):one(p)?[0]:mos(p)?[0,1,2]:[0,1];
  const mosFields=p=>[
    ['vth','阈值电压 Vth','V',p.type==='nmos' ? .05 : -30,p.type==='nmos'?30:-.05],
    ['rOn','导通电阻 RDS(on)','Ω',.001,1000],
    ['bodyVf','体二极管压降 Vf','V',.05,3]
  ];
  function make(type,id,x,y,rot=0,value=config[type].value){
    const p={type,id,x,y,rot};
    if(value!==undefined) p.value=value;
    if(source(p)){p.freq=1000; p.offset=type==='square'?value:0}
    if(type==='square')p.duty=50;
    if(mos(p)){p.vth=type==='nmos'?2:-2;p.rOn=.1;p.bodyVf=.75}
    if(type==='switch') p.closed=true;
    ext.init(p);
    return p;
  }
  const port=(p,n=0)=>{
    if(ext.get(p))return ext.port(p,n);
    const d=one(p)?0:(Number(n)?60:-60), k=p.rot/90;
    if(mos(p)){
      // Pin 0 is always D, 1 is S, 2 is G. The high-side PMOS shows S above D.
      const gate=Number(n)===2, dx=gate?-60:0,dy=gate?0:d*(p.type==='nmos'?1:-1);
      const c=[1,0,-1,0][k],s=[0,1,0,-1][k];
      return {x:p.x+dx*c-dy*s,y:p.y+dx*s+dy*c,axis:(gate?c:s)?'h':'v'};
    }
    return {x:p.x+d*[1,0,-1,0][k],y:p.y+d*[0,1,0,-1][k],axis:one(p)?null:k%2?'v':'h'};
  };
  const wire=(from,to,via=[])=>({from,to,via});
  const channel=(id='',mode='v',show=true)=>({id,mode,show});
  const examples=[
    ['RC 低通滤波器','比较正弦输入与电容两端的输出，观察衰减和相位滞后。'],
    ['RC 高通滤波器','滤除低频成分，观察电阻上的电压变化。'],
    ['电阻分压器','调整串联电阻的比例，验证直流分压关系。'],
    ['电容充放电','用方波驱动 RC 回路，观察指数曲线。'],
    ['半波整流','比较交流输入与二极管整流后的输出。'],
    ['LED 开关电路','切换开关或改变限流电阻，观察 LED 的亮灭与电流。'],
    ['串联 RLC 电路','改变信号频率，在约 1.59 kHz 附近探索谐振。'],
    ['手动充放电','单击开关使电容充电，再次单击后观察它通过负载放电。'],
    ['欧姆定律测量','串联电流表，并联电压表。调整阻值，比较两块表的读数。'],
    ['NMOS 低端开关','点击 S1 切换栅极高低电平，观察灯泡与漏源电压。'],
    ['PMOS 高端开关','将栅极拉低使灯泡点亮，比较负的栅源电压和漏极电流。'],
    ['PWM 调光','拖动方波占空比，对照驱动脉冲、LED 平均电流与亮度。'],
    ['体二极管反向导电','将栅源短接，观察反向电流如何经过 NMOS 的体二极管。'],
    ['CMOS 反相器','共用同一个输入，比较 NMOS、PMOS 组成的反相器输入和输出。']
  ];
  const exampleIcons=['capacitor','resistor','dc','square','diode','led','inductor','switch','ammeter',
    'nmos','pmos','square','diode','pmos'];
  const mosExamples=[11,9,10,12,13];
  function initialPart(d){
    const pwm=d.parts.find(p=>p.type==='square');
    const m=d.parts.find(mos);
    return (m?(pwm||m):d.parts.find(p=>p.id==='R1')||d.parts.find(p=>!one(p)))?.id||'';
  }
  function example(index=0){
    const parts=[],wires=[],channels=[channel(),channel()];
    const doc={name:examples[index]?.[0]||'未命名电路',parts,wires,channels,base:.0005};
    if(index<0) return doc;
    const add=(...args)=>parts.push(make(...args)),link=(a,b,via)=>wires.push(wire(a,b,via));
    const start=t=>{add(t,'V1',-200,0,90); channels[0].id='V1'};
    if(index===9||index===10){
      const high=index===10,k=high?-1:1;
      add('dc','V1',-240,0,90,5);
      const common=high?'GND1:0':'J1:0';
      add(high?'ground':'junction',high?'GND1':'J1',-160,-160*k);
      add('switch','S1',-60,60*k);
      add('resistor','R1',40,120*k,90,10000);
      add('lamp','B1',200,-80*k,90,100);
      add(high?'pmos':'nmos','M1',200,60*k);
      const drive='R1:'+(high?1:0),pull='R1:'+(high?0:1);
      link(high?'V1:1':'V1:0',common);
      link(common,'S1:0');link('S1:1',drive);link(drive,'M1:2');
      link(common,high?'B1:1':'B1:0');link(high?'B1:0':'B1:1','M1:0');
      if(high){
        add('junction','J2',40,-200);
        link('V1:0','J2:0');link(pull,'J2:0');link('M1:1','J2:0');
      }else{
        add('ground','GND1',40,200);
        link('V1:1','GND1:0');link(pull,'GND1:0');link('M1:1','GND1:0');
      }
      channels[0]=channel('M1','vgs');channels[1]=channel('M1','v');
    }else if(index===11){
      add('dc','V1',-240,0,90,5);add('square','V2',-40,100,90,2.5);
      add('resistor','R1',-20,-160,0,220);add('led','LED1',180,-100,90);
      add('nmos','M1',180,40);add('ground','GND1',-40,180);
      link('V1:0','R1:0');link('R1:1','LED1:0');link('LED1:1','M1:0');
      link('V2:0','M1:2');link('V2:1','GND1:0');link('M1:1','GND1:0');link('V1:1','GND1:0');
      channels[0]=channel('M1','vgs');channels[1]=channel('LED1','i');
    }else if(index===12){
      add('dc','V1',-220,0,90,5);add('resistor','R1',-60,-100,0,220);
      add('nmos','M1',100,0,180);add('junction','J1',100,-100);add('ground','GND1',-40,100);
      link('V1:0','R1:0');link('R1:1','J1:0');link('J1:0','M1:1');
      link('J1:0','M1:2',[{x:240,y:-100},{x:240,y:0}]);
      link('M1:0','GND1:0');link('V1:1','GND1:0');
      channels[0]=channel('V1');channels[1]=channel('M1','i');
    }else if(index===13){
      add('dc','V1',-240,0,90,5);add('square','V2',-40,60,90,2.5);
      add('pmos','M1',160,-80);add('nmos','M2',160,80);
      add('junction','J1',40,0);add('junction','J2',160,0);
      add('resistor','R1',340,80,90,10000);
      add('ground','GND1',160,160);add('junction','J3',-40,160);
      link('V1:0','M1:1',[{x:-240,y:-160},{x:160,y:-160}]);
      link('V1:1','J3:0');link('V2:1','J3:0');link('J3:0','GND1:0');
      link('V2:0','J1:0');link('J1:0','M1:2');link('J1:0','M2:2');
      link('M1:0','J2:0');link('M2:0','J2:0');link('M2:1','GND1:0');
      link('J2:0','R1:0');link('R1:1','GND1:0');
      channels[0]=channel('V2');channels[1]=channel('R1');
    }else if(index===8){
      add('dc','V1',-220,0,90,6);
      add('ammeter','AM1',-80,-100);
      add('junction','J1',60,-100);
      add('resistor','R1',60,0,90,1000);
      add('voltmeter','VM1',240,0,90);
      add('ground','GND1',60,100);
      link('V1:0','AM1:0');link('AM1:1','J1:0');link('J1:0','R1:0');link('J1:0','VM1:0');
      link('V1:1','GND1:0');link('R1:1','GND1:0');link('VM1:1','GND1:0');
      channels[0]=channel('VM1');channels[1]=channel('AM1','i');
    }else if(index===0||index===7){
      const manual=index===7;
      start(manual?'dc':'sine');
      if(manual){
        parts[0].x=-260;doc.base=.001;
        add('switch','S1',-160,-100);
        parts.at(-1).closed=false;
      }
      add('resistor','R1',manual?-20:-60,-100);
      add('junction','J1',80,-100);
      add('capacitor','C1',80,0,90,manual?1e-6:150e-9);
      add('resistor','R2',240,0,90,manual?3300:10000);
      add('ground','GND1',80,100);
      if(manual){link('V1:0','S1:0');link('S1:1','R1:0')}
      else link('V1:0','R1:0');
      link('R1:1','J1:0'); link('J1:0','C1:0'); link('J1:0','R2:0');
      link('V1:1','GND1:0'); link('C1:1','GND1:0'); link('R2:1','GND1:0');
      channels[1].id='C1';
    } else {
      const circuits=[
        null,['sine',['capacitor','C1',1e-7],['resistor','R1',1000]],
        ['dc',['resistor','R1',1000],['resistor','R2',2000]],
        ['square',['resistor','R1',1000],['capacitor','C1',1.5e-7]],
        ['sine',['diode','D1'],['resistor','R1',1000]],
        ['dc',['switch','S1'],['led','LED1'],['resistor','R1',330]],
        ['sine',['inductor','L1',.01],['resistor','R1',100],['capacitor','C1',1e-6]]
      ];
      const [src,a,b,c]=circuits[index];
      start(src);
      if(index===6) parts[0].freq=1600;
      add(a[0],a[1],c?-80:0,-100,0,a[2]);
      add(b[0],b[1],200,0,90,b[2]);
      if(c) add(c[0],c[1],80,-100,0,c[2]);
      add('ground','GND1',0,100);
      link('V1:0',a[1]+':0');
      if(c) link(a[1]+':1',c[1]+':0');
      link((c||a)[1]+':1',b[1]+':0');
      link('V1:1','GND1:0');link(b[1]+':1','GND1:0');
      channels[1]=channel(b[1],index===5?'i':'v');
    }
    return doc;
  }
  // 读取时只保留已知字段，拒绝异常数值、悬空引用和重复编号。
  const validId=s=>typeof s==='string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,11}$/.test(s);
  const validName=s=>typeof s==='string'&&s.trim().length>0&&s.length<=48;
  const coord=n=>Number.isInteger(n)&&Math.abs(n)<=100000;
  const within=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  function validate(input){
    const check=(ok,msg='工程文件格式不正确')=>{if(!ok) throw Error(msg)};
    check(input && validName(input.name) && Array.isArray(input.parts)&&Array.isArray(input.wires));
    check(input.parts.length<=120 && input.wires.length<=360,'工程超过 120 个元件或 360 条导线');
    const ids=new Set(), terminals=new Set();
    const parts=input.parts.map(p=>{
      check(p&&typeof p.type==='string'&&Object.hasOwn(config,p.type)&&validId(p.id)&&!ids.has(p.id),'元件类型或编号无效');
      check(coord(p.x)&&coord(p.y)&&[0,90,180,270].includes(p.rot));
      ids.add(p.id);for(const i of pins(p))terminals.add(p.id+':'+i);
      const spec=config[p.type], out=make(p.type,p.id,p.x,p.y,p.rot);
      if(spec.unit){
        check(within(p.value,spec.min,spec.max),p.id+' 参数超出范围');out.value=p.value;
      }
      if(source(p)){
        check(within(p.freq,1,p.type==='generator'?1e8:1e6)&&within(p.offset,-1e4,1e4),'信号源参数超出范围');
        out.freq=p.freq;out.offset=p.offset;
      }
      if(p.type==='square'){
        const duty=p.duty===undefined?50:p.duty;
        check(within(duty,0,100),'方波占空比应在 0% 至 100% 之间');out.duty=duty;
      }
      if(mos(p))for(const [key,label,,min,max] of mosFields(p)){
        check(within(p[key],min,max),p.id+' 的'+label+'超出范围');
        out[key]=p[key];
      }
      ext.read(p,out,check);
      if(p.type==='switch') out.closed=!!p.closed;
      return out;
    });
    const wires=input.wires.map(w=>{
      check(w&&terminals.has(w.from)&&terminals.has(w.to)&&w.from!==w.to,'导线端点无效');
      const via=w.via||[];
      check(Array.isArray(via)&&via.length<=80);
      return wire(w.from,w.to,via.map(pt=>{check(coord(pt.x)&&coord(pt.y));return {x:pt.x,y:pt.y}}));
    });
    check(Array.isArray(input.channels)&&input.channels.length===2&&within(input.base,1e-10,1));
    const channels=input.channels.map(c=>{
      check(c&&typeof c==='object');
      const p=parts.find(p=>p.id===c.id&&!one(p));
      return channel(p?.id||'',c.mode==='i'?'i':mos(p)&&c.mode==='vgs'?'vgs':'v',!!c.show);
    });
    return {name:input.name,parts,wires,channels,base:input.base};
  }
  globalThis.CircuitDoc={config,groups,units,scale,fmt,parseValue,source,gauge,one,mos,pins,mosFields,make,port,wire,channel,examples,exampleIcons,mosExamples,initialPart,example,validId,validate};
})();
