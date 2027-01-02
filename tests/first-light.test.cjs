'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

require('../lab-next/teaching/first-light/first-light.test.cjs');

const page=fs.readFileSync(path.join(__dirname,'../lab-next/teaching/first-light/index.html'),'utf8');
const source=page.match(/<script id="material">([\s\S]*?)<\/script>/)[1];
const measure=vm.runInNewContext(source+'\nlampReading');
const flags=[false,true];

test('小灯实验台逐一复算电源、开关、回线、挡位、插孔、测点与表笔方向的 384 种组合',()=>{
  let cases=0;
  for(const power of flags)for(const closed of flags)for(const wire of flags)for(const reverse of flags){
    for(const mode of ['V','I','R'])for(const jack of ['VΩ','mA']){
      for(const point of ['source','drop','line','isolated']){
        const s={power,closed,wire,reverse,mode,jack,point};
        const {value,amps,live,reason}=measure(s);
        const on=power&&wire&&closed;
        const sign=reverse?'-':'+';
        let expected='—';
        if(mode==='V'&&jack==='VΩ'&&power){
          if(point==='source')expected=sign+'3.30 V';
          if(point==='drop')expected=on?sign+'1.30 V':'0.00 V';
        }
        if(mode==='I'&&jack==='mA'&&point==='line')expected=on?(reverse?'-':'')+'3.94 mA':'0.00 mA';
        if(mode==='R'&&jack==='VΩ'&&!power&&point==='isolated')expected='330 Ω';
        assert.equal(value,expected,JSON.stringify(s));
        if(expected!=='—'){
          assert.equal(live,on);
          assert.equal((amps*1000).toFixed(2),on?'3.94':'0.00');
        }
        if(power&&expected==='—')assert.ok(!live&&amps===0);
        assert.ok(reason.length);
        cases++;
      }
    }
  }
  assert.equal(cases,384);
});

test('电流孔跨电源、带电测阻与未隔离测阻须明确指出错误',()=>{
  const state={mode:'I',jack:'mA',point:'source',power:false,wire:true,closed:true};
  assert.match(measure(state).reason,/禁止.*跨接电源/);
  const ohms={...state,mode:'R',jack:'VΩ',point:'drop'};
  assert.match(measure({...ohms,power:true}).reason,/禁止带电测阻/);
  assert.match(measure(ohms).reason,/取下/);
});
