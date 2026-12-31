'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
require('../sim/model.js');
require('../sim/engine.js');

const html=fs.readFileSync(path.resolve(__dirname,'../lab-next/diode/index.html'),'utf8');
const logic=html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const {initial,point,project}=vm.runInNewContext(logic+'; ({initial,point,project})');
function near(a,b,tol=1e-7){
  assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol, a+' differs from '+b);
}
function importCircuit(n,s){
  const raw=JSON.parse(JSON.stringify(project(n,s)));
  const doc=CircuitDoc.validate(raw);
  assert.deepEqual(doc,raw);
  return CircuitEngine.create(doc);
}
test('1.3 · 正反接 LED、硅管、肖特基，所有档位的导出电路与原求解器相符',()=>{
  for(const type of ['led','diode','schottky'])for(const flip of [false,true])
  for(const R of [220,330,1000])for(const v of [0,.3,.7,1.5,1.8,3.3]){
    const s={type,flip,R,v}, q=point(0,s);
    const m=importCircuit(0,s).step(.0001).readings;
    near(q.amps,m.R1.i); near(q.out,m.R1.v);near(q.vak,m[type==='led'?'LED1':'D1'].v);
    near(q.out+q.vak*(flip?-1:1),v);
    if(flip)near(q.amps,0);
  }
  near(point(0,initial(0)).amps,1.5/333);
});
test('1.3 · 两种半波整流方向与原求解器逐点对照，电阻电流保留符号',()=>{
  for(const type of ['diode','schottky'])for(const flip of [true,false]){
    const s={...initial(1),flip,type};
    const sim=importCircuit(1,s);
    for(let k=1;k<=200;k++){
      const m=sim.step(.0001).readings, q=point(1,s,k/10);
      near(q.source,m.V1.v);near(q.out,m.R1.v);near(q.amps,m.R1.i);
      if((flip?-1:1)*q.source<=0)near(q.out,0);
    }
  }
});
test('1.3 · 断电后线圈电流连续，能量守恒，续流结束不反向',()=>{
  for(const [type,vf,rd] of [['diode',.7,1],['schottky',.35,.2]]){
    const s={...initial(2),type};
    near(point(2,s,-1).out,0);near(point(2,s,0).amps,.05);
    near(point(2,s,0).out,5+vf+.05*rd);
    let lost=0, I=.05;
    for(let k=0;k<4000;k++){
      const q=point(2,s,k/1000);
      assert.ok(q.amps>=0&&q.amps<=I+1e-12);I=q.amps;
      lost+=I*(vf+I*(100+rd))*1e-6;
    }
    near(lost,.5*.1*.05**2,2e-7);
    near(point(2,s,4).out,5);near(point(2,s,4).amps,0);
  }
  assert.ok(point(2,{...initial(2),type:'schottky'}).end>point(2,initial(2)).end);
});
test('1.3 · TVS 反向钳位与源阻抗，逐点核对原引擎中单向 TVS 的极性与分流',()=>{
  for(const R of [2,5,10])for(const type of ['none','low','high']){
    for(const t of [0,2,3,5,8,10,14,18,20]){
      const s={...initial(3),R,type}, q=point(3,s,t);
      near(q.source,5+7*Math.max(0,1-Math.abs(t-10)/8));
      near(q.out+R*q.amps,q.source);near(q.power,q.out*q.amps);
      if(type==='none'){near(q.out,q.source);continue}
      const {make,example,wire}=CircuitDoc;
      const doc=example(-1);
      doc.parts=[make('dc','V1',-160,0,90,q.source),make('resistor','R1',0,-100,0,R),
        {...make('tvs','TVS1',160,0,270),vz:type==='low'?6:9,rz:.4},make('ground','GND1',0,100)];
      doc.wires=[wire('V1:0','R1:0'),wire('R1:1','TVS1:1'),wire('TVS1:0','GND1:0'),wire('V1:1','GND1:0')];
      const m=CircuitEngine.create(doc).step(1e-6).readings;
      near(q.out,-m.TVS1.v);near(q.amps,m.R1.i);
    }
  }
  near(point(3,initial(3)).out,6+6*.4/5.4);
  assert.ok(point(3,{...initial(3),type:'high'}).out>7.5);
});
test('1.3 · 页面独立运行，不自动联网或访问学习存档',()=>{
  assert.doesNotMatch(html,/<(?:script|img|iframe|link)\b[^>]*(?:src|href)\s*=|\b(?:localStorage|sessionStorage|XMLHttpRequest|fetch)\b/i);
  for(const n of [2,3])assert.throws(()=>project(n,initial(n)));
});
