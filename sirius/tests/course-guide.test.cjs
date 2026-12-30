'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('../../tests/load-track.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../content',file),'utf8');
const guide=read('120课选练.md'), signal=read('动态信号-四项对照.md');
const table=doc=>doc.split(/\r?\n/).filter(s=>s.startsWith('| '))
  .map(line=>line.slice(1,-1).split('|').map(c=>c.trim()));
const lessons=table(guide).filter(([n])=>/^\d+$/.test(n));
const pad=n=>String(n).padStart(2,'0');
const cases=signal.split(/^## /m).slice(1);

test('按 120 课原顺序核对主题和自检，盲测仅作事后复盘',()=>{
  assert.deepEqual(lessons.map(([n])=>+n),Array.from({length:120},(_,i)=>i+1));
  assert.equal(new Set(lessons.map(row=>row[2])).size,120);
  assert.equal(guide.match(/<details>/g).length,10);
  for(const [n,title,prompt,exercises] of lessons){
    if(n==='59'||n==='60'){
      assert.equal(title,'原课盲测');
      assert.equal(exercises,'交卷后复盘');
      assert.match(prompt,/^独立完成原盲测。交卷后/);
    }else{
      assert.equal(title,LabConcepts.list[+n-1].focus);
      assert.ok(prompt.length>8 && exercises.length>0);
    }
  }
});

test('实物编号、产品主课、综合项目与跨课工单不混号',()=>{
  const noBench=[];
  const cross=[[1,3,25,52],[4,5,30,116],[17,18,31,33],[10,24,119,120]];
  for(const [id,,,links] of lessons){
    const n=+id;
    if(n===59||n===60)continue;
    const refs=[];
    const fields=LabField.list.filter(d=>d.lessons.includes(n));
    if(!fields.length){
      noBench.push(n);
      refs.push('[动态 '+n+'](动态信号-四项对照.md)');
    }
    if(n===40)refs.push('[SDA][sda]');
    for(const f of fields)refs.push('[审'+pad(f.id)+'][b'+Math.ceil(f.id/6)+']');
    cross.forEach((group,i)=>{
      if(group.includes(n))refs.push('[跨'+pad(group[0])+'][c'+(i+1)+']');
    });
    for(const d of LabProduct.list)if(d.lesson===n)refs.push('[图P'+d.id+'][product]');
    for(const p of LabProjects.list)if(p.jobs.some(([lesson])=>lesson===n))refs.push('[项'+pad(p.id)+'][project]');
    for(const d of LabBoard.list)if(d.lesson===n)refs.push('[板'+pad(d.id)+'](双层布线-七板复核.md)');
    assert.equal(links,refs.join(' '),'第 '+n+' 课');
  }
  assert.deepEqual(noBench,[29,36,50,86]);
  assert.deepEqual(cases.map(s=>parseInt(s,10)),noBench);
});

test('选练索引内引用均有定义，单分支离线检查无需访问 GitHub',()=>{
  const defs=new Map([...guide.matchAll(/^\[(\w+)\]: (\S+)$/gm)].map(m=>[m[1],m[2]]));
  assert.equal(defs.size,12);
  for(const [,label] of guide.matchAll(/\]\[(\w+)\]/g)){
    assert.ok(defs.has(label),label+' 缺少入口');
  }
  for(const url of defs.values()){
    assert.match(decodeURIComponent(url),/^https:\/\/github\.com\/love-caikun\/ai-Hardware-Lab\/blob\/[0-9a-f]{40}\/sirius\/content\/[^/]+\.md$/);
  }
  assert.ok(guide.includes('](动态信号-四项对照.md)'));
  assert.ok(signal.includes('](120课选练.md)'));
  assert.ok(signal.includes('](动态信号-受扰波形.svg)'));
});

test('29、36 · 小信号与大信号、晶体单侧负载与杂散',()=>{
  const [amp,xtal]=cases;
  const ratio=200/Math.hypot(200,150);
  const slopes=[0.40,4].map(vpp=>Math.PI*0.15*vpp*ratio);
  assert.deepEqual(slopes.map(s=>s<=1.2),[true,false]);
  for(const slope of slopes)assert.ok(amp.includes(slope.toFixed(3)+' V/µs'));
  assert.ok(amp.includes((1.2/(Math.PI*0.15)).toFixed(3)+' V'));
  const loads=table(xtal).slice(2).map(([,l,r,stray])=>1/(1/l+1/r)+Number(stray));
  assert.deepEqual(loads.map(c=>c.toFixed(1)),['12.0','13.8','13.8']);
});

test('50 · 由电流驱动一阶节点，复核三种边沿下全部 423 个波形点',()=>{
  const rows=table(cases[2]).slice(2);
  const plots=[...read('动态信号-受扰波形.svg').matchAll(/<polyline points="([^"]+)"/g)];
  assert.equal(rows.length,3);
  assert.equal(plots.length,rows.length);
  // 步进 0.1 ns。每一步分别考虑原电压衰减和这一步注入的电流。
  const decay=Math.exp(-0.1/(200*10e-3));
  rows.forEach(([rise,linear,peak,status],i)=>{
    const drive=200*3/Number(rise);
    assert.equal(Number(linear),drive);
    const points=plots[i][1].split(' ');
    assert.equal(points.length,141);
    let v=0,high=0;
    points.forEach((point,k)=>{
      const [x,y]=point.split(',').map(Number);
      if(k)v=v*decay+(k<=10*rise?drive:0)*(1-decay);
      high=Math.max(high,v);
      assert.ok(Math.abs(x-(98+5.7*k))<0.001 && Math.abs(y-(401-1.2*v))<0.0051);
    });
    assert.equal(peak,high.toFixed(2));
    assert.equal(status,high>100?'超限':'通过');
  });
});

test('86 · 每路更新、精度和新增切换开销必须同时成立',()=>{
  const [a,b,c]=table(cases[3]).slice(2,5);
  const result=table(cases[3]).slice(-3);
  const verdict=[a,b,c].map(([name,wait,read],i)=>{
    const lsb=4096*Math.exp(-wait/0.5);
    const hz=1e6/(8*(Number(wait)+Number(read)));
    assert.deepEqual(result[i].slice(0,3),[name,lsb.toFixed(3),hz.toFixed(0)]);
    return [lsb<0.5,hz>=15000];
  });
  assert.deepEqual(verdict,[[false,true],[true,false],[true,true]]);
  assert.ok(cases[3].includes((1e6/120000-Number(c[1])-Number(c[2])).toFixed(4)+' µs'));
});
