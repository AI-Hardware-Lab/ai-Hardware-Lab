'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const source=html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const {budget,sag,measure}=vm.runInNewContext(source+'\n;({budget,sag,measure})');
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' ≠ '+expected);

test('沿用 3.1 的 5 V 灯组和 3.3 V 控制域，分别保留自耗、峰值与平均值',()=>{
  const x=budget(80,50,'LDO');
  assert.deepEqual([x.output,x.input,x.peak,x.avg,x.rating],[20,21,101,61,150]);
  near(x.min,121.2);
  near(x.loss,39);
  near(x.efficiency,62.857142857);
});

test('两档灯组、四种占空比、两种稳压器分别核算高低电平时间与输入余量',()=>{
  for(const lamp of [80,120]){
    for(const kind of ['LDO','Buck']){
      const on=lamp+(kind==='LDO'?21:15);
      const off=on-lamp;
      for(const duty of [25,50,75,100]){
        const x=budget(lamp,duty,kind);
        near(x.peak,on);
        near(x.avg,(on*duty+off*(100-duty))/100);
        near(x.min,on+on/5);
        assert.equal(x.rating,lamp===80?150:200);
        assert.ok(x.rating>=x.min&&x.rating-50<x.min);
        near(x.output,20);
        near(x.loss+66,x.input*5);
      }
    }
  }
});

test('Buck 的 88% 假设只用于控制支路，包含自耗，不能对灯组再折算',()=>{
  const b=budget(80,50,'Buck');
  near(b.input,15);near(b.loss,9);near(b.efficiency,88);
  near(b.peak,95);near(b.avg,55);
  near(budget(120,100,'Buck').avg,135);
});

test('长线阶跃按有效容量和 ESR 计算，两个灯组都能区分容量不足与超预算',()=>{
  for(const lamp of [80,120]){
    near(sag(lamp,80,.20),lamp===80 ? 0.116 : 0.174);
    assert.ok(sag(lamp,11,.01)>.30);
    assert.ok(sag(lamp,48,.01)<.30);
  }
});

test('焊锡桥拉低 EN 时 TP_IN 不变，修复复测恢复三点基线',()=>{
  for(const phase of [0,1,2]){
    assert.deepEqual(['IN','EN','OUT'].map(k=>measure(phase,k)),phase===1?[5,0,0]:[5,5,3.3]);
  }
});

test('独立页面不依赖外部资源或旧版存档',()=>{
  assert.doesNotMatch(html,/<(?:script|link|img|iframe)\b[^>]*(?:src|href)\s*=|localStorage|sessionStorage|indexedDB|fetch\s*\(/i);
});
