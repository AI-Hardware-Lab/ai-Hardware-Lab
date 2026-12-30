'use strict';
// 验证教材中的选择是否可判别，不重复跑平台的原有检修工单。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
require('../../tests/load-track.cjs');

const book = name => fs.readFileSync(path.join(__dirname,'../content',name+'.md'),'utf8');
const question = book('产品识图-下一次测哪里'), key = book('产品识图-复核表');
const cells = line => line.slice(1,-1).split('|').map(s => s.trim());
const cards = question.split(/\r?\n/).filter(s => /^\| P\d/.test(s)).map(cells);
const sections = key.split('<details>').slice(1).map(s => s.split('</details>')[0]);
const number = text => Number(text.replace('−','-'));
const expected = ['VDD / GND','VIN / GND','查负载电流记录','A / B',
  'OUT1 / OUT2','AIN2 / AIN3','CE / VSS','EN / GND1'];

test('产品识图 · 八组匿名记录、27 种状态、题面与复核表互链', () => {
  assert.ok(question.includes('](产品识图-复核表.md)'));
  assert.ok(key.includes('](产品识图-下一次测哪里.md)'));
  assert.match(question,/未实测/);
  assert.match(key,/未实测/);
  assert.deepEqual(cards.map(([a])=>a.split(/\s/)[0]).sort(), expected.map((_,i)=>'P'+(i+1)));
  assert.equal(sections.length,8);
  assert.equal(LabProduct.list.reduce((n,d)=>n+d.modes.length,0),27);
});

for (const [label, first, ...options] of cards) {
  test(label+' · 第一笔不能定案，仅一个选项能给出互异且确定的读数', () => {
    const [,id,n,title] = label.match(/^P(\d+)\s+(\d+) 课 · (.+)$/);
    const d = LabProduct.item(+n), g = LabGrowth.blank(), state = LabProduct.current(g,+n);
    assert.equal(d.id,+id);
    assert.equal(d.title,title);
    const section = sections.find(s => s.includes('<summary>P'+id+' · '));
    const [probe, target] = first.split(' = ');
    const [header,, ...rows] = section.split(/\r?\n/).filter(s=>s.startsWith('|')).map(cells);
    const best = expected[id-1];
    assert.deepEqual(header,['状态',probe,id==='3'?'负载电流 / mA':best]);
    assert.deepEqual(rows.map(r=>r[0]),d.modes.map(m=>m.name));
    const read = (i,point) => {
      if(point==='查负载电流记录') {
        const load = d.modes[i].stats.find(([name])=>name==='负载')[1];
        assert.match(load,/^\d+ mA$/);
        return parseInt(load,10);
      }
      const leads = point.split(' / ');
      assert.equal(leads.length,2);
      for(const node of leads) assert.ok(d.meter.includes(node),node+' 未开放给表笔');
      state.mode=i;
      const v=LabProduct.measure(g,+n,...leads);
      // 只能用学生能看到的精度判断，不能用浮点尾差区分状态。
      return v===null?null:Number(LabProduct.fmt(v));
    };
    const candidates=[];
    rows.forEach(([mode,one,two],i)=>{
      const v=read(i,probe);
      assert.equal(number(one),v,mode+' 第一笔');
      assert.equal(number(two),read(i,best),mode+' 第二项');
      if(v===number(target)) candidates.push(i);
    });
    assert.ok(candidates.length>=2);
    const useful = point => {
      const values=candidates.map(i=>read(i,point));
      return values.every(Number.isFinite) && new Set(values).size===values.length;
    };
    assert.equal(options.length,3);
    assert.deepEqual(options.filter(useful),[best]);
    assert.ok(section.includes('**'+'甲乙丙'[options.indexOf(best)]+' ·'));
    if(id==='3'){
      // 穷举四个测点的六组差分，允许更换参考端。
      for(const [i,a] of d.meter.entries())for(const b of d.meter.slice(i+1)){
        assert.equal(useful(a+' / '+b),false);
      }
      assert.ok(section.includes(((5-3.3)*(0.3-0.1)).toFixed(2)+' W'));
    }
    if(id==='8'){
      assert.deepEqual([0,1,2].map(i=>read(i,'OUT1 / GND1')),[3.3,0,null]);
      for(const i of candidates) assert.equal(read(i,'SENSE / GND1'),null);
    }
    assert.equal(state.passed,0);
  });
}

test('测点选择 · 由等效源、分压比和电池路径独立复算换参题', () => {
  const table = id => sections.find(s=>s.includes('<summary>P'+id+' · '))
    .split(/\r?\n/).filter(s=>s.startsWith('|')).slice(2).map(line=>cells(line).slice(1).map(number));
  const bus=table(4);
  for(const [i,r] of [60,60,120,40].entries()){
    const current=3/(40+r);
    assert.ok(Math.abs(bus[i][1]-(i===1?-1:1)*current*r)<1e-10);
    assert.ok(key.includes(Number((current*1000).toFixed(2))+' mA'));
  }
  const ntc=table(6);
  [10,5,20].forEach((r,i)=>assert.equal(ntc[i][1],Number((2.5*r/(10+r)).toPrecision(5))));
  assert.deepEqual(table(7).map(row=>row[0]),[4.4,4.4,3.76].map(v=>Number((v-3.8).toFixed(2))));
});
