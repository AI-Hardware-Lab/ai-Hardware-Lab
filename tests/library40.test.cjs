'use strict';
// 由现有的 tests/run.cjs 和 GitHub Actions 自动拾取。只取离线页面里的纯计算部分。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname,'../lab-next/projects/index.html'),'utf8');
const code = html.match(/<script id="bench-model">([\s\S]*?)<\/script>/)[1];
const B = vm.runInNewContext(code+'\nBench',Object.create(null),{timeout:2000});
const library = JSON.parse(html.match(/const model=([\s\S]*?);\s*const byId/)[1]);

const four = [4,12,16,20];
const codes = [745,2234,2978,3723];
function change(s){
  B.baseline(s);
  s.cause=true;
  B.adjust(s,'shunt',150);
  B.adjust(s,'scale',150);
  B.adjust(s,'shared',false);
}
function complete(){
  const s=B.start();change(s);
  for(const a of [4,20,12,16,'open','drop','recover']) assert.ok(B.verify(s,a));
  return s;
}
test('P-LIB-01 · 16 份说明可达，CAN 与 RS-485 分开选学',()=>{
  const all = library.items.map(i=>i[0]);
  assert.equal(new Set(all).size,16);
  assert.equal(all.length,16);
  assert.equal(library.paths.length,8);
  for(const i of library.items){
    assert.equal(i.length,8);
    assert.ok(i.every(v=>typeof v==='string' && v.trim().length));
  }
  assert.deepEqual(library.paths.at(-1)[3],all);
  assert.deepEqual(new Set(library.paths.slice(0,-1).flatMap(p=>p[3])),new Set(all));
  assert.deepEqual(library.paths[0][3],['A1','B1','B2','B5','D1']);
  assert.deepEqual(library.paths[3][3],['B1','B6','C4']);
  assert.doesNotMatch(html,/<(?:img|iframe|link|script)\b[^>]*(?:src|href)=|fetch\(|localStorage|sessionStorage|XMLHttpRequest|@import|url\(https?:/i);
});
test('P-LIB-01 · A1 空载、两档负载、跳过与取消跳过',()=>{
  assert.deepEqual([0,90,40].map(B.load),[3000,2700,2400]);
  const s=B.start();
  assert.ok(B.status(s).every(x=>!x));
  s.prior=true;assert.ok(B.status(s)[0]);s.prior=false;
  s.loadChecks=[90,90];s.explained=true;assert.equal(B.status(s)[0],false);
  s.loadChecks.push(40);assert.equal(B.status(s)[0],true);
  assert.equal(s.pins.length,0);
});
test('P-LIB-01 · B2 穷举 3301 个毫伏点，端点、半码、钳位与回算误差',()=>{
  let last=-1;
  for(let m=0;m<=3300;m++){
    const raw=B.adc(m);
    assert.equal(raw,Math.floor((m*8190+3300)/6600));
    assert.ok(raw>last);
    assert.ok(Math.abs(B.volts(raw)-m)<=1650/4095+1e-10);
    last=raw;
  }
  assert.deepEqual([-1,0,1650,2370,3300,4000,5000].map(B.adc),[0,0,2048,2941,4095,4095,4095]);
});
test('P-LIB-01 · B5 区分过早、占线、有效回复、旧帧与重发',()=>{
  const s=B.start();
  assert.equal(B.transfer(s,'first'),null);
  assert.equal(B.transfer(s,'early').remote,null);
  const late=B.transfer(s,'late');
  assert.equal(late.ack,false);assert.equal(late.remote.raw,0x55aa);
  assert.equal(B.transfer(s,'first'),null);
  assert.ok(B.transfer(s,'ok').ack);
  const first=B.transfer(s,'first');
  assert.equal(first.raw,2048);
  assert.equal(B.transfer(s,'recover'),null);
  const lost=B.transfer(s,'drop');
  assert.equal(lost.remote.seq,first.seq);
  assert.equal(lost.remote.raw,2048);
  assert.equal(lost.raw,2941);assert.equal(lost.fresh,false);
  assert.equal(B.status(s)[3],false);
  const next=B.transfer(s,'recover');
  assert.ok(next.seq>lost.seq);assert.equal(next.remote.raw,2941);
  assert.equal(B.status(s)[3],true);
  B.transfer(s,'late');
  assert.equal(B.status(s)[3],false);
  assert.equal(s.first,null);
});
test('P-LIB-01 · 旧图高端已在本地饱和，远端序号仍正确',()=>{
  const s=B.start();
  const old=Array.from(B.baseline(s));
  assert.deepEqual(old.map(x=>x.mv),[1000,3000,4000,5000]);
  assert.deepEqual(old.map(x=>x.raw),[1241,3723,4095,4095]);
  assert.deepEqual(old.map(x=>x.flag),['ok','ok','clip','clip']);
  assert.ok(old.every(x=>x.fresh && x.remote.seq===x.seq));
  assert.equal(old[3].estimated,null);
  assert.equal(B.baseline(s)[0].seq,old[0].seq);
  assert.equal(B.probe({...s.config,shunt:165},20).flag,'ok');
});
test('P-LIB-01 · 电压预算、量程、换算、共用回流是不同的故障',()=>{
  const s=B.start();change(s);const c=s.config;
  assert.equal(B.reserve(15,250),1000);
  assert.equal(B.reserve(15,150),3000);
  B.adjust(s,'supply',10);
  assert.equal(B.reserve(10,150),-2000);
  assert.equal(B.probe(c,20).raw,null);
  assert.equal(B.probe(c,20).flag,'budget');
  assert.equal(B.probe(c,4).flag,'ok');
  assert.equal(B.verify(s,4),null);
  B.adjust(s,'supply',15);B.adjust(s,'scale',250);
  assert.ok(Math.abs(B.probe(c,12).estimated-7.2)<0.01);
  assert.equal(B.ready(s),false);
  B.adjust(s,'scale',150);B.adjust(s,'shared',true);
  assert.equal(B.probe(c,12,true).mv,1820);
  assert.ok(B.probe(c,12,true).error>0.05);
  assert.ok(B.probe(c,12,false).error<0.05);
  assert.equal(B.ready(s),false);
});
test('P-LIB-01 · 只用端点校准，先后顺序独立，验证点不可参与拟合',()=>{
  for(const pair of [[4,20],[20,4]]){
    const s=B.start();change(s);
    assert.equal(B.verify(s,12),null);
    B.verify(s,pair[0]);
    assert.equal(B.verify(s,pair[0]),null);
    assert.equal(B.verify(s,16),null);
    B.verify(s,pair[1]);
    const fixed=JSON.stringify(s.v2.cal);
    B.verify(s,16);
    assert.equal(B.verify(s,'open'),null);
    B.verify(s,12);
    assert.equal(JSON.stringify(s.v2.cal),fixed);
    assert.deepEqual(Object.keys(s.v2.cal),['4','20']);
    const values=four.map(ma=>s.v2.readings[ma]);
    assert.deepEqual(values.map(r=>r.mv),[600,1800,2400,3000]);
    assert.deepEqual(values.map(r=>r.raw),codes);
    assert.ok(values.every(r=>B.validPoint(r,r.ma)));
    assert.ok(Math.abs(values[2].estimated-15.9973136)<0.000001);
    assert.equal(B.status(s)[5],false);
  }
});
test('P-LIB-01 · 开路送新帧，丢帧保留有效下限，恢复需要新序号',()=>{
  const s=complete(),v=s.v2;
  assert.equal(v.open.flag,'open');assert.equal(v.open.raw,0);assert.ok(v.open.fresh);
  assert.equal(v.open.estimated,null);
  assert.equal(v.lost.remote.raw,745);assert.equal(v.lost.raw,2978);
  assert.equal(v.lost.remote.seq,v.lastGood.seq);
  assert.equal(v.recovered.raw,2978);assert.ok(v.recovered.seq>v.lost.seq);
  assert.deepEqual(Array.from(B.status(s)),[false,false,false,false,true,true]);
});
test('P-LIB-01 · 不接受回算超差、缺失远端、伪新帧和错误状态',()=>{
  const sample=complete().v2.readings[12];
  for(const x of [11.95,12.05]) assert.ok(B.validPoint({...sample,estimated:x},12));
  for(const alter of [
    v=>v.readings[12].estimated=12.051,
    v=>v.readings[12].estimated=NaN,
    v=>v.readings[12].remote=null,
    v=>v.readings[16].remote.seq++,
    v=>v.readings[4].remote.raw++,
    v=>v.readings[20].flag='clip',
    v=>v.open.remote.flag='ok',
    v=>v.lost.fresh=true,
    v=>v.recovered.ack=false
  ]){
    const s=complete();alter(s.v2);assert.equal(B.status(s)[5],false);
  }
});
test('P-LIB-01 · 改动任一参数撤销通过，恢复参数也必须重新校准',()=>{
  for(const [key,value] of Object.entries({shunt:250,scale:250,supply:10,shared:true})){
    const s=complete(), previous=s.config[key];
    B.adjust(s,key,previous);assert.equal(B.status(s)[5],true);
    B.adjust(s,key,value);assert.equal(B.status(s)[4],false);
    assert.equal(B.status(s)[5],false);assert.equal(s.v2.open,null);
    assert.equal(s.remote.current,undefined);
    B.adjust(s,key,previous);
    assert.equal(B.status(s)[4],true);assert.equal(B.status(s)[5],false);
    assert.equal(Object.keys(s.v2.cal).length,0);
    assert.equal(s.old.length,4);
  }
});
test('P-LIB-01 · 断线、欠量程、额定、超标称和真正饱和各自独立',()=>{
  const t=B.edge();
  const cases=[
    [0,'open-circuit'],[0.5,'below-lower-limit'],[3.5,'below-lower-limit'],
    [3.9,'below-lower-limit'],[3.99,'below-lower-limit'],[4,'valid'],[20,'valid'],
    [20.01,'above-nominal'],[22,'above-nominal'],[22.1,'over-range']
  ];
  for(const [current,status] of cases){
    const r=B.inject(t,'send',current,150);
    assert.equal(r.status,status);
    assert.equal(r.current.raw,Math.min(4095,Math.round(current*150*4095/3300)));
    if(current>=22) assert.equal(r.raw,4095);
  }
  assert.equal(B.inject(t,'send',12,250).raw,B.inject(t,'send',20,150).raw);
  assert.equal(B.inject(t,'send',16,250).status,'over-range');
  const before=t.seq;
  for(const invalid of [-1,23.1,Infinity,NaN]) assert.equal(B.inject(t,'send',invalid),null);
  assert.equal(before,t.seq);
  assert.equal(t.history.length,12);
});
test('P-LIB-01 · 超时后重复帧保持过期，迟到帧不能覆盖新值或填补缺口',()=>{
  const t=B.edge();
  assert.equal(B.inject(t,'repeat'),null);
  assert.equal(B.inject(t,'late'),null);
  const base=B.inject(t,'send',4),lost=B.inject(t,'drop',16),repeat=B.inject(t,'repeat');
  assert.equal(lost.status,'old-data');
  assert.equal(lost.current,null);
  assert.equal(lost.held.seq,base.seq);
  assert.equal(repeat.event,'duplicate');
  assert.equal(repeat.accepted,false);
  assert.equal(repeat.status,'old-data');
  assert.equal(repeat.current,null);
  const fresh=B.inject(t,'send',12);
  assert.equal(fresh.current.seq,3);
  assert.equal(fresh.current.raw,2234);
  assert.deepEqual(Array.from(t.rx.missing),[2]);
  const old=B.inject(t,'late');
  assert.equal(old.event,'late');
  assert.equal(old.accepted,false);
  assert.equal(old.current.seq,3);
  assert.equal(old.current.raw,2234);
  assert.deepEqual(Array.from(t.rx.missing),[2]);
  assert.equal(B.inject(t,'send',0).status,'open-circuit');
  assert.equal(B.inject(t,'drop',22.1).status,'old-data');
  assert.equal(B.inject(t,'drop',3.99).status,'old-data');
  assert.equal(B.inject(t,'send',22.1).status,'over-range');
  assert.deepEqual(Array.from(t.rx.missing),[2,5,6]);
});
test('P-LIB-01 · 首帧丢失、主线丢帧和扩展练习的记录互不干扰',()=>{
  const s=complete();
  const rx=s.edge.rx;
  assert.equal(B.inject(s.edge,'drop',20).status,'no-data');
  assert.equal(rx.current,null);
  B.inject(s.edge,'send',4);
  assert.deepEqual(Array.from(rx.missing),[1]);
  assert.equal(s.v2.lost.current,null);
  assert.equal(s.v2.lost.status,'old-data');
  assert.deepEqual(Array.from(s.v2.recovered.missing),[s.v2.lost.seq]);
  assert.equal(B.status(s)[5],true);
});
test('P-LIB-01 · 4602 组电流与电阻组合按整数比例核对，包括 10.12 mA 半码',()=>{
  for(const shunt of [150,250]){
    const c={supply:15,shunt,scale:shunt,shared:false};
    for(let i=0;i<=2300;i++){
      // i 为百分之一 mA，u 为百分之一 mV。先用整数保留分子，再一次取整。
      const u=i*shunt;
      const expected=Math.min(4095,Math.floor((2*u*4095+330000)/660000));
      const r=B.probe(c,i/100);
      assert.equal(r.raw,expected,i+' × 0.01 mA @ '+shunt+' Ω');
      assert.equal(r.status,u>330000?'over-range':i===0?'open-circuit':
        i<400?'below-lower-limit':i<=2000?'valid':'above-nominal');
    }
  }
  const c={supply:15,shunt:250,scale:250,shared:false};
  assert.deepEqual([10.11,10.12,10.13].map(ma=>B.probe(c,ma).raw),[3136,3140,3143]);
});
