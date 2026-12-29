'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../model');require('../engine');
const {create,ac}=CircuitEngine;
const {example,validate,make,pins,port,wire,mos,parseValue}=CircuitDoc;
const near=(v,ref,tol=1e-10)=>assert.ok(Math.abs(v-ref)<=tol, v+' should be near '+ref);
const part=(type,id,value,props={})=>Object.assign(make(type,id,0,0,0,value),props);
const net=(...groups)=>groups.flatMap(g=>{
  const [a,...rest]=g.split(' ');
  return rest.map(b=>wire(a,b));
});
const ground=part('ground','G'),tick=1/240000;
const get=(d,id)=>d.parts.find(p=>p.id===id);
const data=doc=>create(doc).step(tick).readings;

// Independently fix VDS, VGS and absolute source bias. The gate source should supply no current.
function bias(type,vds,vgs,source=0,props={}){
  const parts=[ground,part(type,'M',undefined,props),part('dc','VS',source),
    part('dc','VD',vds),part('dc','VG',vgs)];
  const wires=net('VS:1 G:0','VS:0 VD:1 VG:1 M:1','M:0 VD:0','M:2 VG:0');
  const r=data({parts,wires});
  near(r.VG.i,0);near(r.VD.i,-r.M.i,1e-9);near(r.M.vgs,vgs);near(r.M.b,source);
  return r.M;
}

test('NMOS 与 PMOS 三个端点独立，旋转时 D、S、G 电气编号固定',()=>{
  for(const [type,sign] of [['nmos',1],['pmos',-1]]){
    const p=make(type,'M',100,80);
    assert.deepEqual(pins(p),[0,1,2]);
    let xy=[[0,-60*sign],[0,60*sign],[-60,0]];
    for(const rot of [0,90,180,270]){
      p.rot=rot;
      xy.forEach(([x,y],i)=>assert.deepEqual(port(p,String(i)),{x:100+x,y:80+y,axis:x?'h':'v'}));
      xy=xy.map(([x,y])=>[-y,x]);
    }
  }
  assert.deepEqual(pins(ground),[0]);assert.deepEqual(pins(make('resistor','R',1,1)),[0,1]);
});
test('N / P 镜像，栅源阈值、线性区与饱和区符合独立解析式',()=>{
  for(const sign of [1,-1]){
    const type=sign>0?'nmos':'pmos';
    const measure=(d,g,props)=>bias(type,sign*d,sign*g,8,props);
    for(const v of [-5,0,1.9,2]){
      const q=measure(5,v);
      assert.equal(q.mode,'off');near(q.i,0);near(q.iBody,0);
    }
    const linear=measure(.2,5);
    assert.equal(linear.mode,'linear');
    near(linear.i,sign*(3*.2-.2*.2/2)/.3);
    const sat=measure(3,2.1);
    assert.equal(sat.mode,'saturation');near(sat.i,sign*.1*.1/.6);
    near(measure(1,2.1).i,sat.i);
    assert.equal(measure(4,3,{vth:sign*3.1}).mode,'off');
    const reverse=measure(-.03,5);
    near(reverse.iBody,0);near(reverse.iChannel,sign*(3+.015)*(-.03)/.3);
    assert.ok(reverse.i*reverse.v>0);
  }
});
test('RDS(on) 在 3 V 过驱动的小信号极限与设定值一致',()=>{
  for(const rOn of [.001,.1,1,10,1000]){
    const q=bias('nmos',1e-6,5,0,{rOn});
    near((q.v/q.i)/rOn,1,2e-7);
  }
  assert.equal(parseValue('125mΩ','Ω').value,.125);
  assert.equal(parseValue('0.22Ω','Ω',.001).value,.22);
  assert.equal(parseValue('25%','%').value,25);
});
test('高端和低端开关均可反复通断、栅极上下拉有效、灯泡电流方向一致',()=>{
  for(const [index,sign] of [[9,1],[10,-1]]){
    const d=example(index);
    let last;
    for(const closed of [true,false,true,false]){
      get(d,'S1').closed=closed;
      const sim=create(d,last);
      assert.deepEqual(sim.floatingGates,[]);
      last=sim.step(tick);
      const {M1,B1,R1}=last.readings;
      near(M1.vgs,closed?sign*5:0);
      near(sign*M1.i,B1.i);
      near(B1.i,closed?.04995:0,1e-7);
      near(Math.abs(M1.v),closed?.004999:5,1e-6);
      assert.equal(M1.mode,closed?'linear':'off');
      near(Math.abs(R1.i),closed?.0005:0);
    }
  }
});
test('体二极管方向、正向压降参数、沟道与体电流分离',()=>{
  for(const sign of [1,-1]){
    const type=sign>0?'nmos':'pmos';
    const body=bias(type,-sign*.8,0,2);
    assert.equal(body.mode,'body');near(body.iBody,-sign*.5);
    near(body.iChannel,0);near(body.i,body.iBody);
    assert.equal(bias(type,-sign*.8,0,2,{bodyVf:.85}).mode,'off');
    const split=bias(type,-sign*.8,sign*5,2);
    assert.ok(split.iChannel*split.iBody>0);near(split.i,split.iBody+split.iChannel);
    near(bias(type,sign*2,0).iBody,0);
  }
  const d=example(12),q=data(d).M1;
  near(q.i,-(5-.75)/220.1);near(q.v,-.75+.1*q.i);near(q.vgs,0);
  get(d,'M1').bodyVf=.5;
  near(data(d).M1.i,-(5-.5)/220.1);
});
test('悬空栅极和只经开路开关连接的栅极均有提示，接回下拉后恢复',()=>{
  const d=example(9);
  const cut=d.wires.find(w=>w.to==='M1:2');
  d.wires=d.wires.filter(w=>w!==cut);
  const sim=create(d);
  assert.deepEqual(sim.floatingGates,['M1']);
  const r=sim.step(tick).readings.M1;
  assert.equal(r.floatingGate,true);near(r.vgs,0);near(r.i,0);
  d.wires.push(wire('M1:2','S1:1'));
  d.wires=d.wires.filter(w=>w.to!=='R1:0');
  get(d,'S1').closed=false;
  assert.deepEqual(create(d).floatingGates,['M1']);
  d.wires.push(wire('R1:0','M1:2'));
  assert.deepEqual(create(d).floatingGates,[]);
});
test('PWM 占空比覆盖 0 至 100%，LED 的平均电流随占空比成比例变化',()=>{
  for(const duty of [0,12.5,25,50,75,100]){
    const d=example(11);
    get(d,'V2').duty=duty;
    const sim=create(d);
    let sum=0,high=0;
    for(let k=0;k<960;k++){
      const {M1,LED1,V2}=sim.step(tick).readings;
      near(M1.vgs,V2.v);near(V2.i,0);near(LED1.i,M1.i);
      if(M1.vgs>0)high++;
      sum+=LED1.i;
    }
    assert.equal(high,960*duty/100);
    near(sum/960,.01434334*duty/100,1e-8);
  }
});
test('CMOS 反相器相位、高低电平和输出节点电流守恒',()=>{
  const d=example(13),sim=create(d);
  let high=0;
  for(let i=0;i<480;i++){
    const {V2,M1,M2,R1}=sim.step(tick).readings;
    near(V2.i,0);near(M1.i+M2.i+R1.i,0);
    if(V2.v>2.5){
      high++;near(R1.v,0,1e-6);assert.equal(M1.mode,'off');
    }else{
      near(R1.v,5,6e-5);assert.equal(M2.mode,'off');
    }
  }
  assert.equal(high,240);
});
test('源极跟随器在阈值附近、深导通及正弦输入时收敛，源电压满足负载方程',()=>{
  const wires=net('V:0 M:0','M:1 R:0','R:1 V:1 G:0 VG:1','M:2 VG:0');
  for(const rOn of [.001,.1,10])for(const value of [1,100,1e4]){
    const parts=[part('dc','V',5),part('resistor','R',value),part('nmos','M',undefined,{rOn}),
      part('sine','VG',2.5,{offset:2.5,freq:1000}),ground];
    const sim=create({parts,wires});
    for(let i=0;i<480;i++){
      const {VG,M,R}=sim.step(tick).readings;
      near(VG.i,0);near(M.i,R.i,5e-10);near(M.vgs,VG.v-R.v);
      const u=Math.max(0,VG.v-2),k=value/(6*rOn);
      const expected=u-(Math.sqrt(1+4*k*u)-1)/(2*k);
      near(R.v,expected,6e-8);
    }
  }
});
test('带栅极 RC 的瞬态：栅极有上升时间，漏电流在跨过阈值后出现',()=>{
  const d=example(11);
  d.parts.push(part('resistor','RG',1000),part('capacitor','CG',1e-7));
  d.wires=d.wires.filter(w=>w.to!=='M1:2');
  d.wires.push(...net('V2:0 RG:0','RG:1 M1:2 CG:0','CG:1 GND1:0'));
  const sim=create(d);
  for(let i=0;i<400;i++){
    const {M1,CG,RG,LED1}=sim.step(1e-6).readings;
    near(RG.i,CG.i);near(CG.v,M1.vgs);near(M1.i,LED1.i);
    if(i===40){assert.equal(M1.mode,'off');near(M1.i,0)}
    if(i===99)near(M1.vgs,5*(1-Math.exp(-1)),.0002);
    if(i===399)assert.ok(LED1.i>.014);
  }
});
test('低阻双 NMOS 串联时，开关跳变后电流守恒、关断后无负载电流',()=>{
  for(const value of [12,24]){
    const parts=[part('dc','V',value),part('square','VG',2.5),part('resistor','R',100),
      part('nmos','M',undefined,{rOn:.001}),part('nmos','N',undefined,{rOn:.001}),ground];
    const wires=net('G:0 V:1 VG:1 M:1','M:2 VG:0 N:2','V:0 R:0','R:1 N:0','N:1 M:0');
    const sim=create({parts,wires});
    for(let i=0;i<480;i++){
      const {N,M,VG,R}=sim.step(tick).readings;
      near(M.i,N.i,1e-9);near(N.i,R.i,1e-9);
      near(M.i,VG.v>2?value/100.002:0,2e-8);
    }
  }
});
test('电感关断时，PMOS 体二极管为低端开关提供续流通路',()=>{
  const parts=[part('dc','V',12),part('square','VG',2.5),part('resistor','R',10),
    part('nmos','M'),part('pmos','P'),part('inductor','L',.01),ground];
  const wires=net('G:0 V:1 VG:1 M:1','M:2 VG:0','V:0 R:0 P:1 P:2','R:1 L:0','L:1 P:0 M:0');
  const sim=create({parts,wires});
  let previous=0;
  for(let i=0;i<239;i++){
    const {L,P,M,VG}=sim.step(tick).readings;
    near(L.i,P.i+M.i,1e-9);near(P.vgs,0);
    if(VG.v>0){
      near(P.iBody,0);assert.ok(L.i>previous);
    }else{
      assert.equal(P.mode,'body');near(P.iBody,L.i,1e-9);
      assert.ok(L.i>0&&L.i<previous);near(M.v,12+.75+.1*L.i,1e-8);
    }
    previous=L.i;
  }
});
test('工程兼容旧方波、参数和端点校验、VGS 通道及非线性扫频限制',()=>{
  const legacy=example(3);
  delete get(legacy,'V1').duty;
  assert.equal(get(validate(legacy),'V1').duty,50);
  const d=example(11);
  get(d,'M1').rOn=.027;get(d,'M1').vth=1.4;get(d,'M1').bodyVf=.62;
  get(d,'V2').duty=63;
  assert.deepEqual(validate(JSON.parse(JSON.stringify(d))),d);
  d.channels[0].id='R1';assert.equal(validate(d).channels[0].mode,'v');
  assert.throws(()=>ac(example(9),'V1','M1'),/MOS/);
  for(const [index,id,field,v] of [[9,'M1','vth',-1],[10,'M1','vth',1],[11,'M1','rOn',0],
    [11,'M1','bodyVf',-1],[11,'V2','duty',-1],[11,'V2','duty',101]]){
    const doc=example(index);get(doc,id)[field]=v;
    assert.throws(()=>validate(doc));assert.throws(()=>create(doc));
  }
  for(const ref of ['M1:3','R1:2','GND1:1']){
    const doc=example(9);doc.wires.push(wire('V1:0',ref));
    assert.throws(()=>validate(doc));assert.throws(()=>create(doc));
  }
  assert.ok(example(13).parts.filter(mos).length===2);
});
