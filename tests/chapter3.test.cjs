'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const page=fs.readFileSync(path.resolve(__dirname,'../lab-next/chapter3/requirements/index.html'),'utf8');
const source=page.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const model=vm.runInNewContext(source+'\nDesign');

test('3.1 天暗、转亮与延时边界，关灯无 PWM 脉冲',()=>{
  for(const duty of [25,50,75,100]){
    for(const t of [-1,0,1,4,4.999,5,6]){
      const s=model.scene(t,duty);
      assert.equal(s.on,t<5);
      assert.equal(s.duty,t>=5?0:duty);
      assert.equal(s.sense,t<0?'1.10':'2.20');
      assert.equal(s.wait,t<0?null:Math.max(0,5-t));
    }
  }
});
test('3.1 两种灯组 × 四档占空比，逐时段复算峰值和平均值',()=>{
  for(const lamp of [80,120])for(const duty of [25,50,75,100]){
    const samples=Array.from({length:100},(_,t)=>t<duty?lamp+21:21);
    const m=model.budget(lamp,duty);
    assert.equal(m.control,20);
    assert.equal(m.fixed,21);
    assert.equal(m.avg,samples.reduce((a,b)=>a+b)/samples.length);
    assert.equal(m.peak,Math.max(...samples));
    assert.equal(m.minimum,lamp===80?'121.2':'169.2');
    assert.equal(m.rating,lamp===80?150:200);
    assert.ok(model.check('peak',String(m.peak),m));
    assert.ok(model.check('avg',m.avg.toFixed(2),m));
    assert.ok(model.check('rating',m.rating+' mA',m));
    assert.equal(model.check('peak',String(m.avg),m),duty===100);
  }
});
test('3.1 选型与接口方向，四条路径只接受对应的电源或信号源',()=>{
  const m=model.budget(80,50);
  for(const [key,candidates] of Object.entries({
    position:['room','near','covered'],a:['j1','io','ldo'],b:['both','led','sensor'],
    c:['adc','back','gate'],d:['pwm','read','supply'],rating:['150 mA','120 mA','200 mA']
  })){
    for(const [i,v] of [...candidates,''].entries())assert.equal(model.check(key,v,m),i===0);
  }
  for(const n of ['',' ','61mA','+61','6.1e1','0x3d','61.01','61.','NaN','Infinity']){
    assert.equal(model.check('avg',n,m),false,n);
  }
});
test('3.1 自包含离线页面，仅跳转至课程目录和 3.2，未使用旧存档',()=>{
  assert.doesNotMatch(page,/\b(?:fetch|localStorage|sessionStorage|indexedDB|XMLHttpRequest)\b|\bsrc=|<link\b/);
  assert.deepEqual([...page.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['../../directory/index.html#ch3','../power/index.html']);
  for(const m of page.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
  const ids=[...page.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
});

test('3.1 单页仅移除目录和下一节链接，保留实验逻辑',()=>{
  const pack=require('../lab-next/chapter3/requirements/pack.cjs');
  const result=pack();
  assert.equal(pack(),result);
  assert.equal(result.slice(result.indexOf('<main>')),page.slice(page.indexOf('<main>')).replace(
    '<a href="../power/index.html">下一节 · 3.2 供电和稳压 →</a>', '下一节将核对稳压方案与电容选型。'));
  assert.doesNotMatch(result,/<[a-z][^>]*\s(?:href|src)\s*=/i);
});

require('../lab-next/chapter3/power/power.test.cjs');
