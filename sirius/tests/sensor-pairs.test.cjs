'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../../tests/load-track.cjs');

const dir = path.resolve(__dirname,'../content');
const read = name => fs.readFileSync(path.join(dir,name),'utf8');
const sheet = read('传感器-双通道对照.md');
const blocks = sheet.split(/^## /m).slice(1);
const links = [...sheet.matchAll(/\[(\d+) · [^\]]+\]\(([^)]+\.json)\)/g)];
const inputs = [
  ['VM1.v','RT1.v'], ['VM1.v','R4.v'], ['TC1.v','VM1.v'],
  ['R1.v','PD1.i'], ['VM1.v','R1.i'], ['R1.v','U1.v']
];

// 各列均独立根据题设计算，单位为 V、A。仿真值和讲义表格分别核对。
const platinum = (t,lead) => {
  const v = 0.001 * 100 * (1 + 0.00385*t);
  return [v+0.001*lead,v];
};
const bridge = (strain,extra) => {
  const active = 350*(1+2*strain*1e-6);
  const left = 4*active/(350+active);
  const right = 4*(350+extra)/(700+extra);
  return [left-right,4*extra/(700+extra)];
};
const thermo = (cold,correction,loaded=false) => {
  const v = (75-cold)*41e-6*(loaded ? 95/(95+5) : 1);
  return [v,v+correction];
};
const photo = (light,resistance) => {
  // PD1 处于反偏区，模型还在器件两端并入 10 pS 的微小电导。
  const g = 1e-11;
  const amp = (0.5*light+0.1e-6+3.3*g)/(1+resistance*g);
  return [amp*resistance,-amp];
};
const hall = (field,loaded) => {
  const open = 3.3/2+field*0.020;
  const current = loaded ? open/(90+10) : 0;
  return [open-current*10,current];
};
const loop = (command,series) => {
  const target = command*0.01;
  const r = 150+series;
  // U1 压差小于 1 V 时输出按实际压差等比例减小，联立回路压降求解。
  const current = Math.min(target,5/(r+1/target));
  return [150*current,5-current*r];
};
const steps = [
  [
    ['断开',false,{},platinum(25,2)],
    ['闭合',true,{},platinum(25,0.8)],
    ['闭合，50 ℃',true,{'RT1.temp':50},platinum(50,0.8)]
  ],[
    ['断开',false,{},bridge(1000,0.7)],
    ['闭合',true,{},bridge(1000,0)],
    ['断开，0 µε',false,{'SG1.strain':0},bridge(0,0.7)]
  ],[
    ['断开',false,{},thermo(25,0.001025)],
    ['闭合',true,{},thermo(25,0.001025,true)],
    ['断开，参考端 35 ℃',false,{'TC1.cold':35},thermo(35,0.001025)],
    ['保持 35 ℃，更新 V1',false,{'V1.value':0.001435},thermo(35,0.001435)]
  ],[
    ['断开',false,{},photo(2e-6,100000)],
    ['闭合',true,{},photo(2e-6,50000)],
    ['断开，遮光',false,{'PD1.light':0},photo(0,100000)]
  ],[
    ['断开',false,{},hall(10,false)],
    ['闭合',true,{},hall(10,true)],
    ['闭合，−10 mT',true,{'U1.field':-10},hall(-10,true)]
  ],[
    ['断开',false,{},loop(2,100)],
    ['闭合',true,{},loop(2,0)],
    ['断开，V2 为 0.4 V',false,{'V2.value':0.4},loop(0.4,100)],
    ['断开，V2 为 1.6 V',false,{'V2.value':1.6},loop(1.6,100)]
  ]
];

test('六个同目录单工程入口与试题一一对应，先操作再展开读数',()=>{
  assert.deepEqual(links.map(m=>Number(m[1])),[97,98,99,100,101,102]);
  assert.equal(blocks.length,links.length);
  assert.match(sheet,/替换自由草稿/);
  assert.match(sheet,/未实测/);
  assert.match(sheet,/瞬时值/);
  for(const [i,block] of blocks.entries()){
    assert.equal(parseInt(block,10),97+i);
    assert.match(block,/对照[\s\S]+复测[\s\S]+<details>[\s\S]+\| 条件 \| CH1 \| CH2 \|[\s\S]+<\/details>/);
  }
});

for(const [i,plan] of steps.entries()){
  test((i+97)+' · 单工程导入、S1 对照与换参复测',()=>{
    const file = links[i][2];
    assert.match(file,/^\d+-[\u4e00-\u9fff]+\.json$/);
    assert.equal(parseInt(file,10),i+97);
    const raw = JSON.parse(read(file));
    const d = CircuitDoc.validate(raw);
    assert.deepEqual(d,raw,'只保留仿真工程字段，导入不应丢失数据');
    assert.equal(d.name+'.json',file);
    assert.deepEqual(d.channels.map(c=>c.show && c.id+'.'+c.mode),inputs[i]);
    const part = id=>d.parts.find(p=>p.id===id);
    assert.equal(part('S1').type,'switch');
    assert.equal(part('S1').closed,false);
    const rows = blocks[i].split(/\r?\n/).filter(s=>s.startsWith('| ')).slice(2)
      .map(s=>s.slice(1,-1).split('|').map(cell=>cell.trim()));
    assert.equal(rows.length,plan.length);
    let last;
    for(const [j,[label,closed,changes,expected]] of plan.entries()){
      assert.equal(rows[j][0],label);
      part('S1').closed=closed;
      for(const [key,value] of Object.entries(changes)){
        const [id,field] = key.split('.');
        assert.ok(Object.hasOwn(part(id),field),key);
        part(id)[field]=value;
      }
      // 开关保留前一工作点，改元件参数后从头求解，与工作台操作一致。
      last = CircuitEngine.create(CircuitDoc.validate(d),j===1 ? last : undefined).step(1e-5);
      d.channels.forEach((c,k)=>{
        const got = last.readings[c.id][c.mode];
        const ref = expected[k];
        const context = label+' CH'+(k+1);
        assert.ok(Math.abs(got-ref)<=1e-12+Math.abs(ref)*1e-6,context+' 仿真 '+got+'，预计 '+ref);
        const cell = rows[j][k+1];
        const [,digits,unit] = cell.match(/^(?:−)?\d+(?:\.(\d+))? (mV|V|mA|µA)$/) || [];
        assert.ok(c.mode==='v' ? ['V','mV'].includes(unit) : ['mA','µA'].includes(unit),context);
        const scale = {V:1,mV:1000,mA:1000,µA:1e6}[unit];
        const expectedText = (ref*scale).toFixed(digits?.length??0).replace('-','−')+' '+unit;
        assert.equal(cell,expectedText,context);
        if(ref!==0) assert.ok(Math.abs(Number(cell.split(' ')[0].replace('−','-'))/scale-ref)<Math.abs(ref)*0.001,context);
      });
    }
    assert.deepEqual(raw,JSON.parse(read(file)),'复测应在工作副本中完成');
  });
}
