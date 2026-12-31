'use strict';
// Each experiment is a pure function. Inputs use the units printed beside the controls.
const Bench = (() => {
  const exp = Math.exp;
  const fmt = (n,d=2) => Number(n.toFixed(d)).toFixed(d);
  const f = (n,u,d=2) => fmt(n,d)+' '+u;
  const knob = (label,unit,min,max,step,start) => ({label,unit,min,max,step,start});
  const mode = (name,x,y,explain,calc) => ({name,x,y,explain,calc});
  // traces: name, unit, displayed full scale, value. The first two are plotted.
  const result = (state,tip,traces,level,reverse=false) => ({state,tip,traces,level,reverse});
  const ms = (max,step,start) => knob('经过时间','ms',0,max,step,start);
  const ohms = knob('电阻 R','Ω',100,500,10,100);
  const cap = knob('有效容量','µF',40,120,10,40);
  const wind = knob('总串联电阻','Ω',100,200,10,100);
  const resistor = fixedV => r => {
    const i=fixedV?3/r:.02, v=i*r, p=i*i*r*1000;
    return result(fixedV?'恒压供电':'恒流供电',
      fixedV?'电压保持 3 V，阻值越大，电流越小。':'电流保持 20 mA，电源要提供更高的电压。',
      [['耗散功率','mW',200,p],fixedV?['电流','mA',30,i*1000]:['电压','V',10,v],
        fixedV?['电压','V',3,v]:['电流','mA',20,i*1000]], i/.03);
  };
  function rc(discharge) {
    return (t,c) => {
      const a=exp(-t/c), v=3.3*(discharge?a:1-a), i=(discharge?-3.3:3.3)*a;
      return result(discharge?'经电阻放电':'向极板充电','时间常数为 '+c+' ms。电流以流入上极板为正，介质中没有电子穿过。',
        [['端电压','V',3.3,v],['电荷量','µC',396,v*c],['电流','mA',3.3,i]],v/3.3,discharge);
    };
  }
  function diode(v,k,r,name) {
    const i=Math.max(0,v-k)/(330+r);
    return result(i>0?name+' 正向导通':v<0?'反向截止':'未达拐点','电源、电阻和管子串联。负电压表示电源反接，普通管反向击穿不在模型内。',
      [['正向电流','mA',10,i*1000],['电阻压降','V',3.3,i*330],['A 对 K','V',3.3,v-330*i]],i/.01);
  }
  function bjt(ib,r) {
    const limit=4800/r, ic=Math.min(ib*.1,limit), v=Math.max(.2,5-ic*r/1000);
    const state=ib===0?'截止':ic>=limit?'饱和近似':v<=.7?'接近饱和':'放大区';
    const tip=ib===0?'基极没有驱动。集电极通过负载连到 5 V，负载电流近似为零。':
      v>.7?'电子从 E 注入薄薄的 B，大部分被 C 收集。约定电流从 C 流向 E，方向相反。':
      '集电结也开始正偏。接近负载上限后，继续增加基极电流主要增加存储电荷。';
    return result(state,tip,[['集电极 IC','mA',11,ic],['基极 IB','µA',160,ib],
      ['C 对 E','V',5,v],['集电损耗','mW',14,v*ic]],ic/11);
  }
  function gate(on) {
    return (t,drive) => {
      const v=drive*(on?1-exp(-t):exp(-t));
      // Illustrative conductance, not a fit to a MOSFET data sheet.
      const g=20*(Math.max(0,v-1.2)/1.3)**2;
      const i=5*g/(1+5*g), vd=5-5*i;
      return result(g===0?'沟道未形成':vd>.15?'沟道导通中':'低压降导通',
        '栅极对源极的电压为 '+f(v,'V')+'。'+(on?'驱动经 500 Ω 给 2 nF 等效栅电容充电。':'栅电荷经 500 Ω 泄放。源极接地。'),
        [['栅压 VGS','V',3.3,v],['漏极电流','A',1,i],['漏极 VDS','V',5,vd],['管上损耗','mW',1250,vd*i*1000]],i,!on);
    };
  }
  function coil(on) {
    return (t,r) => {
      // L=0.1 H, t in ms. The freewheel diode has a constant drop of 0.7 V.
      const a=exp(-t*r/100), i=on?5*(1-a)/r:Math.max(0,(5.7*a-.7)/r);
      const u=on?5-r*i:i>0?-.7-r*i:0;
      return result(on?'建立磁场':i>0?'二极管续流':'能量已释放',
        on?'电流从零开始上升，电感两端的电压逐渐趋近零。':'从通电稳态关断。电感电压换向，电流仍沿原方向流过线圈，能量耗在电阻和二极管上。',
        [['线圈电流','mA',50,1000*i],['磁场能量','µJ',125,50000*i*i],['理想 L 电压','V',6,u],['电阻损耗','mW',250,1000*r*i*i]],20*i);
    };
  }
  function button(t,delay) {
    // Accept a new stable level only after the entire debounce interval has elapsed.
    let raw=1,out=1,last=0;
    for(const edge of [2,3,4,5,7]){
      if(t<edge) break;
      if(edge-last>=delay) out=raw;
      raw=1-raw;last=edge;
    }
    if(t-last>=delay) out=raw;
    return result(out?'判为松开':'判为按下','按键接地，10 kΩ 上拉。2 ms 开始弹跳，7 ms 后持续闭合。两条线重合时读数相同。',
      [['触点电压','V',3.3,raw*3.3],['消抖输出','V',3.3,out*3.3],['本次稳定','ms',20,t-last]],1-raw);
  }
  function sensor(ntc) {
    return (x,r) => {
      const top=ntc?10*exp(3950*(1/(273.15+x)-1/298.15)):100/Math.sqrt(x);
      const v=3.3*r/(top+r);
      return result(v>=1.65?'高于或等于半电源':'低于半电源',
        '传感器接上臂，固定电阻接地。'+(ntc?'温度越高，NTC 阻值越小。这里只看热平衡。':'光越强，光敏电阻阻值越小。这里用一条合成曲线。'),
        [['中点电压','V',3.3,v],['上臂阻值','kΩ',100,top],['分压电流','µA',700,3300/(top+r)]],v/3.3);
    };
  }
  const source=knob('电源电压','V',-3.3,3.3,.1,3.3);
  const drive=knob('驱动高电平','V',1,3.3,.1,2.5);
  const fixed=knob('下臂电阻','kΩ',5,20,1,10);
  const modes=[
    [mode('固定电压',ohms,null,'3 V 直流源 · P = U² / R',resistor(true)),
     mode('固定电流',ohms,null,'20 mA 理想电流源 · P = I²R',resistor(false))],
    [mode('充电',ms(500,1,100),cap,'3.3 V 经 1 kΩ 充电 · τ = RC',rc(false)),
     mode('放电',ms(500,1,100),cap,'初始 3.3 V，经 1 kΩ 放电',rc(true)),
     mode('掉电保持',ms(2,.01,1),cap,'3.3 V 起始 · 20 mA 恒流负载 · ΔU = IΔt / C',(t,c)=>{
       const drop=20*t/c;
       return result(drop<=.3?'满足 0.30 V 限值':'压降超限','有效容量要按偏压和温度取值。此处忽略等效串联电阻引起的瞬时跌落。',
        [['剩余电压','V',3.3,3.3-drop],['跌落','V',1,drop],['输出电荷','µC',40,20*t]],1-drop/3.3,true);
     })],
    [['红色 LED',1.8,3],['普通硅管',.7,1],['肖特基',.35,.2]].map(([name,k,r])=>
      mode(name,source,null,'串联 330 Ω · 拐点 '+k+' V，斜率电阻 '+r+' Ω',v=>diode(v,k,r,name))),
    [mode('基极驱动',knob('基极电流','µA',0,160,1,40),knob('负载电阻','Ω',470,1000,10,470),
      '5 V 低端开关 · β 取 100，饱和压降取 0.20 V',bjt)],
    [mode('栅极充电',knob('经过时间','µs',0,8,.01,4),drive,'5 V / 5 Ω 负载 · 栅极时间常数 1 µs',gate(true)),
     mode('栅极放电',knob('经过时间','µs',0,8,.01,1),drive,'驱动拉低至 0 V · 初始栅压等于高电平',gate(false))],
    [mode('通电',ms(5,.01,1),wind,'5 V 电源 · 100 mH · τ = L / R',coil(true)),
     mode('关断续流',ms(5,.01,0),wind,'从稳态关断 · 100 mH · 续流管压降 0.70 V',coil(false))],
    [mode('按键抖动',ms(20,.1,4),knob('消抖等待','ms',0,10,1,5),'持续稳定达设定时间才接受新状态',button),
     mode('光敏电阻',knob('光照','lx',1,500,1,100),fixed,'3.3 V 分压 · R光 = 100 / √光照（kΩ）',sensor(false)),
     mode('热敏电阻',knob('温度','°C',0,85,1,25),fixed,'3.3 V 分压 · NTC 10 kΩ @ 25 °C，B = 3950 K',sensor(true))]
  ];
  return {modes,fmt};
})();
if(typeof module!=='undefined') module.exports=Bench;
