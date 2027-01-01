'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const script=source.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const {divide,decide,wiring,trial}=vm.runInNewContext(script+'\n;({divide,decide,wiring,trial})');
const ref=require('../../qa/reference-model.cjs');
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10);
test('亮暗、电源、回差门限和中间点对照独立模型',()=>{
  for(const mv of [1100,1400,1600,1800,2200]){
    const r=ref.rUpForVoltage(mv/1000)/1000;
    const v=divide(r);
    assert.equal(v.mv,mv);
    near(v.s,ref.dividerVoltage({rUp:r*1000}));
  }
  near(divide(5).s,2.2);
  near(divide(20).s,1.1);
  near(ref.rUpForVoltage(1.60),10625);
});
test('三种负载的节点电流与晨间灯态',()=>{
  for(const [mode,mv,current,lit] of [[0,2200,0,false],[1,1650,.165,true],[2,2200,.22,false]]){
    const v=divide(5,mode);
    near(v.loadMA,current);
    near((3.3-v.s)/5,v.s/10+(mode===1?current:0));
    assert.equal(v.mv,mv);
    assert.equal(decide(true,v.mv),lit);
  }
  assert.equal(divide(20,1).mv,660);
});
test('两初态下逐毫伏查验，含 1400 / 1800 两个等号，反接时方向反转',()=>{
  for(let mv=0;mv<=3300;mv++) for(const p of [false,true]) {
    assert.equal(decide(p,mv),ref.nextLampStateMv(p?'on':'off',mv)==='on');
    assert.equal(decide(p,mv,true),!decide(!p,mv));
  }
  assert.throws(()=>decide(undefined,1600));
  assert.throws(()=>decide(false,1400.2));
});
test('同一读数取决于历史，双门限抑制门限附近来回切换',()=>{
  for(const start of [false,true]){
    assert.equal(decide(start,1600),start);
    assert.equal(decide(decide(start,2200),1600),false);
    assert.equal(decide(decide(start,1100),1600),true);
  }
  const jitter=[1570,1620,1590,1630,1580,1610,1570,1620];
  assert.equal(trial(jitter,false).changes,8);
  assert.equal(trial(jitter,true).changes,0);
  assert.equal(trial([1400,1600,1800,1600,1400],true).changes,3);
});
test('16 种完整接法仅一组符合目标，缺任一根线不上电',()=>{
  let passed=0;
  for(const arm of ['ldr','fixed']) for(const input of ['plus','minus'])
    for(const gate of ['out','ground']) for(const end of ['drain','ground']){
      const w={arm,input,gate,return:end};
      if(wiring(w)==='ok') {
        assert.deepEqual(w,{arm:'ldr',input:'minus',gate:'out',return:'drain'});
        passed++;
      }
      for(const k in w) assert.equal(wiring({...w,[k]:null}),'open');
    }
  assert.equal(passed,1);
});
test('无外部依赖、无存储访问，三个内联脚本均可解析',()=>{
  assert.doesNotMatch(source,/<(link|iframe|img)\b|\bsrc\s*=|@import|https?:|localStorage|sessionStorage|indexedDB|fetch\s*\(/i);
  const scripts=[...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,3);
  for(const m of scripts) new vm.Script(m[1]);
});
