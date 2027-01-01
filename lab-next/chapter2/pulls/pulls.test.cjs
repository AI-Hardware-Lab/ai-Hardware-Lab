'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname,'index.html'),'utf8');
const source = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const solve = vm.runInNewContext(source+'\n;solve');
const near = (x,y)=>assert.ok(Number.isFinite(x) && Math.abs(x-y)<1e-10,x+' vs '+y);

test('上拉、下拉在按键两种状态下反相，R1 电流与阻值相符',()=>{
  for (const [ohms,ma] of [[4700,'0.702'],[10000,'0.330']]) {
    for (const [r,key,free,held] of [[1,0,3.3,0],[0,1,0,3.3]]) {
      const circuit = {r,key,ohms};
      const before = solve({...circuit,closed:false});
      const after = solve({...circuit,closed:true});
      near(before.input,free);
      near(before.current,0);
      near(after.input,held);
      near(after.current*ohms,3.3);
      assert.equal((after.current*1000).toFixed(3),ma);
    }
  }
});

test('电阻和按键同接一端时，按键失去作用，不会造成电源短路',()=>{
  for (const r of [0,1]) for (const closed of [true,false]) {
    const result = solve({r,key:r,closed,ohms:10000});
    near(result.input,3.3*r);
    near(result.current,0);
  }
});

test('输入没有直流通路时不生成数值，松开、按下和修复分开验证',()=>{
  const circuit = {r:null,key:0,ohms:10000};
  const missing = solve({...circuit,closed:false});
  assert.equal(missing.input,null);
  near(missing.supply,3.3);
  near(solve({...circuit,closed:true}).input,0);
  near(solve({...circuit,r:1,closed:false}).input,3.3);
  near(solve({...circuit,r:1,closed:true}).input,0);
});

test('1 MΩ 试探支路独立对照，接回 10 kΩ 上拉后向地拉约为 3.267 V',()=>{
  const open = {closed:false,key:0,ohms:10000};
  for (const weak of [0,1]) {
    near(solve({...open,weak,r:null}).input,3.3*weak);
    const repaired = solve({...open,weak,r:1});
    assert.equal(repaired.input.toFixed(3),weak ? '3.300' : '3.267');
    near(repaired.current,weak ? 0 : 3.3/1010000);
    const pressed = solve({...open,r:1,weak,closed:true});
    near(pressed.input,0);
    near(pressed.current,0.00033);
  }
});

test('对 108 组连接组合独立核对节点电流与电压边界',()=>{
  const rails = [null,0,1];
  let count = 0;
  for (const r of rails) for (const key of rails) for (const weak of rails)
    for (const ohms of [4700,10000]) for (const closed of [false,true]) {
      count++;
      const {supply,input,current} = solve({r,key,weak,ohms,closed});
      near(supply,3.3);
      const held = closed && key!==null;
      if (!held && r===null && weak===null) {
        assert.equal(input,null);
        near(current,0);
        continue;
      }
      assert.ok(Number.isFinite(input) && input>=0 && input<=3.3+1e-12);
      const throughR = r===null ? 0 : (r*3.3-input)/ohms;
      const throughWeak = weak===null ? 0 : (weak*3.3-input)/1e6;
      near(current,Math.abs(throughR));
      if (held) near(input,key*3.3);
      else near(throughR+throughWeak,0);
    }
  assert.equal(count,108);
});

test('独立单页没有外部资源或存档依赖',()=>{
  const external = html.match(/<(link|iframe|img)\b|\bsrc\s*=(?!=)|@import|https?:|localStorage|sessionStorage|indexedDB|fetch\s*\(/i);
  assert.equal(external?.[0],undefined);
});
