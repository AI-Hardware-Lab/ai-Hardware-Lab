'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../../tests/load-track.cjs');

const read = file => fs.readFileSync(path.join(__dirname,'../content',file),'utf8');
const lesson = read('双层布线-七板复核.md');
const sections = lesson.split(/^## /m).slice(1);
const plot = '双层布线-等长与邻行.svg';

// 仅在问题板副本上做讲义中的局部操作。沿用编辑器的吸附、跟随和收线规则。
function intervene(q) {
  const click = (x, y) => assert.ok(q.click(q.locate([x,y])), q.note);
  function removeAt(x, y, net, kind = 'line') {
    const hit = q.locate([x,y]).hit;
    assert.equal(hit?.shape.kind, kind);
    assert.equal(hit.net, net);
    assert.ok(q.remove(hit.key), q.note);
  }
  switch (q.d.id) {
    case 1:
      removeAt(12,20.5,'SNS+');
      q.angle = 2;
      click(20,20.5);
      click(15,10);
      break;
    case 2:
      assert.ok(q.move('CIN', [16,14]), q.note);
      break;
    case 3:
      assert.ok(q.setPour('slot'), q.note);
      break;
    case 4:
      removeAt(30,11,'A');
      removeAt(34,8.5,'A');
      click(14,14.5);
      click(23.5,12);
      click(40,12);
      q.angle = 1;
      click(48,14.5);
      click(30,14.5);
      click(30,12);
      break;
    case 5:
      assert.ok(q.move('D1', [37,11]), q.note);
      break;
    case 6:
      removeAt(19,19,'GND');
      removeAt(15,19,'GND','via');
      click(24,19);
      q.viaNext = true;
      click(21.5,19);
      break;
    case 7:
      removeAt(53,23,'GATE');
      click(53,26);
      click(56,26);
      break;
    default:
      assert.fail('没有对应的局部改动');
  }
  assert.equal(q.draft, null, q.note);
}

function checkDrawing(q, section) {
  assert.ok(section.includes(']('+plot+')'));
  const svg = read(plot);
  for (const net of ['A','B']) {
    const line = q.s.lines.find(l => l.net === net && l.pts.length > 2);
    const points = line.pts.map(([x,y]) => [106+22*(x-14),146+22*(y-12)].join(','));
    const drawn = svg.match(new RegExp('<polyline id="'+net+'"[^>]*points="([^"]+)"'));
    assert.equal(drawn?.[1],points.join(' '),net+' 与编辑器的走线应为相同比例');
  }
  for (const name of ['两线长度差','成对邻行','终端到接口']) {
    const value = q.z.checks.find(c=>c.name===name).value.replace(' %','%');
    assert.ok(svg.includes(name+' '+value),name);
  }
}

test('只使用七张内置练习板，逐题先预测后复核',()=>{
  assert.equal(sections.length,7);
  assert.match(lesson,/练习网表/);
  assert.match(lesson,/未实测/);
  for (const section of sections) {
    assert.match(section,/先判断[\s\S]*动手[\s\S]*<details>[\s\S]*再查一处[\s\S]*<\/details>/);
    assert.equal(section.split('<details>')[0].includes('| 工程指标 |'),false);
  }
});

for (const [index,section] of sections.entries()) {
  const d = LabBoard.list.find(board=>board.id===index+1);
  test('双层板 '+d.id+' · '+d.title+' · 改前、改后、未解决项',()=>{
    const title = String(d.id).padStart(2,'0')+' · '+d.title+' · 第 '+d.lesson+' 课';
    assert.equal(section.split(/\r?\n/)[0],title);
    const row = LabBoard.initial(d);
    row.s = d.make('bad');
    const q = new LabRouter.Session({d,row});
    const before = q.z;
    const original = structuredClone(q.s);
    intervene(q);
    const after = q.z;

    for (const z of [before,after]) {
      assert.equal(z.a.ok,true,'铜层连接必须完整');
      assert.equal(z.ok,false,'讲义只做局部排查');
    }
    const records = section.split(/\r?\n/).filter(s=>s.startsWith('| ')).slice(2)
      .map(line=>line.slice(1,-1).split('|').map(cell=>cell.trim()));
    const names = new Set(records.map(r=>r[0]));
    assert.equal(names.size,records.length);
    for (const [name,...detail] of records) {
      const a = before.checks.find(c=>c.name===name);
      const b = after.checks.find(c=>c.name===name);
      assert.ok(a && b,name);
      assert.deepEqual(detail,[a.value,b.value,b.target],name);
      assert.equal(a.target,b.target);
    }
    // 讲义不能只选变好的数字。覆盖每个变化项和所有仍不通过的要求。
    const changed = after.checks.filter((c,i)=>c.value!==before.checks[i].value);
    assert.ok(changed.length);
    for (const item of [...changed,...after.checks.filter(c=>!c.ok)]) {
      assert.ok(names.has(item.name),'漏报 '+item.name);
    }
    assert.ok(before.checks.some((c,i)=>names.has(c.name) && c.value===after.checks[i].value));
    if (d.id===1) {
      assert.equal(after.passed,before.passed-1);
      assert.ok(after.notes[0].includes('读到 70 mV，折合 7 A'));
    } else {
      assert.ok(after.passed>before.passed);
    }
    if (d.id===4) checkDrawing(q,section);
    assert.equal(row.attempts,0);
    assert.equal(row.hint,0);
    assert.equal(row.checked,false);
    while (q.undo.length) assert.ok(q.history());
    assert.deepEqual(q.s,original);
  });
}
