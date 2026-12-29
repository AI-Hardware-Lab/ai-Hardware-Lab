'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../model.js');require('../engine.js');
const {make,pins,wire,example,validate,port}=CircuitDoc;
const close=(real,expected,tol=1e-5)=>assert.ok(Math.abs(real-expected)<tol,real+' ≠ '+expected);
function arrange(items){
 const d=example(-1),node=new Map();d.name='自检';
 for(const [type,id,nets,opt] of [['ground','GND1','0'],...items]){
   const p=Object.assign(make(type,id,0,0),typeof opt==='number'?{value:opt}:opt);
   d.parts.push(p);const ns=nets.split(' ');assert.equal(ns.length,pins(p).length,id);
   ns.forEach((k,i)=>{const c=id+':'+i;if(node.has(k))d.wires.push(wire(node.get(k),c));else node.set(k,c)});
 }
 return validate(d);
}
const run=(...items)=>CircuitEngine.create(arrange(items)).step(.00001).readings;
test('元件编号、端口与参数校验',()=>{
 for(const d of Object.values(Devices.defs)){
   const p=make(d.type,'U1',0,0);const points=pins(p).map(n=>port(p,n));
   assert.equal(new Set(points.map(t=>t.x+'/'+t.y)).size,points.length);
   p.rot=90;
   points.forEach(({x,y},n)=>{const pt=port(p,n);close(pt.x,-y);close(pt.y,x)});
   const doc=example(-1);doc.parts.push(p);assert.deepEqual(validate(doc),doc);
 }
 assert.throws(()=>arrange([['schmitt','U','y 0 a v',{low:80,high:20}]]));
});
const supply=['dc','V1','v 0',5],load=['resistor','R1','v c',1000];
test('NPN 与 PNP 互补，共射放大和饱和',()=>{
 for(const s of [1,-1])for(const r of [1e5,1e4]){
  const q=run(['dc','V1','v 0',5*s],load,['resistor','RB','v b',r],[s===1?'npn':'pnp','Q','c 0 b']).Q;
  close(q.drive,s*4.3/(r+8),1e-8);close(q.i,s*Math.min(4.3/(r+8)*100,4.82/1000.15),1e-8);
  assert.equal(q.region,r===1e4?'饱和':'放大');
 }
});
test('光耦输入限流、CTR、输出饱和',()=>{
 for(const r of [560,1000]){
   const q=run(['dc','V1','v 0',3.3],['resistor','R1','v c',2200],['resistor','RB','v b',r],['opto','U','c 0 b 0',{ctr:40}]).U;
   close(q.v,3.3-2200*Math.min(3.1/2200.15,2.1/(r+1)*.4));
 }
});
test('IGBT 控制与导通压降',()=>{
 for(const u of [3,12])close(run(['dc','V1','v 0',24],['dc','V2','g 0',u],['resistor','R1','v c',10],['igbt','Q','c 0 g']).Q.i,u>5?22.5/10.1:0);
});
test('稳压管、TVS 和肖特基的正反方向',()=>{
 for(const [t,k,r] of [['zener',5.1,5],['tvs',6,.4],['schottky',.35,.2]]){
   const q=run(['dc','V1','v 0',12],load,[t,'D',t==='schottky'?'c 0':'0 c']).D;
   close(Math.abs(q.i),(12-k)/(1000+r));
 }
});
test('运放正相、反相、跟随和比较器',()=>{
 const check=(t,input,plus,minus)=>run(supply,['dc','V2','a 0',input],['resistor','RF','o b',10000],['resistor','RG','b 0',10000],[t,'U','o 0 '+plus+' '+minus+' v']).U;
 close(check('opamp',2,'a','b').v,4,.001);
 close(check('opamp',1.3,'a','o').v,1.3,.001);
 close(check('opamp',4,'a','b').v,5,.005);
 close(check('opamp',-2,'a','o').v,0,.001);
 close(check('comparator',2,'a','0').v,5,.005);
 const q=run(supply,['dc','V2','a 0',-1],['resistor','RF','o b',20000],['resistor','RG','b a',10000],['opamp','U','o 0 0 b v']).U;
 close(q.v,2,.001);
});
test('LDO、Buck、Boost、FB 反馈与功率',()=>{
 const ps=arg=>run(['dc','V','v 0',arg],['resistor','RL','o 0',100],['ldo','U','o 0 v']).U;
 close(ps(5).v,3.3,.002);close(ps(3).v,2.7,.002);close(ps(5).input,ps(5).v/100+.00005);
 for(const [t,vi,vo] of [['buck',12,5],['boost',5,9],['buck',4,3.6],['boost',11,11]]){
  const r=run(['dc','V','v 0',vi],['resistor','RL','o 0',100],[t,'U','o 0 v']);
  close(r.U.v,vo,.01);close(r.U.v*r.RL.i,-vi*r.V.i*.9);
 }
 const r=run(['dc','V','v 0',9],['resistor','R1','o f',3000],['resistor','R2','f 0',1000],['fbreg','U','o 0 v f']);
 close(r.U.v,5,.025);
});
test('传感器、滑动电位器、电子负载与表内阻',()=>{
 const y=run(supply,['pot','P','v 0 w',{tap:25}],['dmm','VM','w 0',{rin:1e6}],['ntc','RT','v 0'],['ldr','RL','v 0'],['eload','EL','v 0']);
 close(y.VM.v,1.25e6/1001875);close(y.RT.i,.0005);close(y.RL.i,.0005);close(y.EL.i,.05);
});
test('组合逻辑遍历真值表',()=>{
 for(let i=0;i<4;i++){
  const a=!!(i&1),b=!!(i&2),list={and:a&&b,or:a||b,xor:a!==b,nand:!(a&&b),nor:!(a||b),xnor:a===b,not:!a,buf:a};
  for(const [t,on] of Object.entries(list)){
   const y=run(supply,['dc','VA','a 0',a?5:0],['dc','VB','b 0',b?5:0],[t,'Y',['not','buf'].includes(t)?'y 0 a v':'y 0 a b v']);
   close(y.Y.v,on?5:0,.0001);
  }
 }
});
test('信号发生器和施密特上下阈值',()=>{
 const sim=CircuitEngine.create(arrange([supply,['generator','V2','g 0',{wave:2,offset:2.5}],['schmitt','U','y 0 g v']]));
 for(let k=1;k<=100;k++){
   const r=sim.step(1e-5).readings;
   close(r.V2.v,5-Math.abs(k-50)/10);
   if(k!==35&&k!==85)close(r.U.v,k>35&&k<85?5:0);
 }
});
test('555 无稳态振荡周期',()=>{
 const sim=CircuitEngine.create(arrange([supply,['resistor','R1','v d',10000],['resistor','R2','d c',10000],['capacitor','C','c 0',1e-7],['timer555','U','y 0 v c c d v cv']]));
 let edges=[],prev=0;
 for(let k=0;k<4500;k++){
  const r=sim.step(2e-6),v=r.readings.U.v;
  if(v>2&&prev<=2)edges.push(r.time);prev=v;
 }
 assert.ok(edges.length>=4);close(edges[3]-edges[2],Math.log(2)*.003,.000025);
});
