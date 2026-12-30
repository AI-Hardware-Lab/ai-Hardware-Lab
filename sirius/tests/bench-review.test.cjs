'use strict';
// 对照课堂原实验，只读取题给数据。异常行要能被复算发现，不把样本保存为实物记录。
const fs=require('node:fs'),path=require('node:path');
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../../tests/load-track.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../content',name),'utf8');
const index=read('低压实验-审单入口.md');
const pages=['01至06','07至12','13至18'].map(s=>read('低压实验-'+s+'.md'));
const sections=pages.flatMap(page=>page.split(/^## /m).slice(1));
const sample=id=>sections[id-1];
const fixture=(id,j=1)=>LabField.get(id).tests[j];
const part=(id,key,j=1)=>fixture(id,j).rows.find(row=>row[1]===key)[5];
function records(id){
  return sample(id).split(/\r?\n/).filter(row=>row.startsWith('|')).slice(2)
    .map(row=>row.slice(1,-1).split('|').map(cell=>cell.trim().replace('−','-')))
    .map(row=>row.map(value=>Number.isFinite(+value)?+value:value));
}
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' 与 '+b+' 不符');
function answer(id,value,digits,unit){
  const text=value.toFixed(digits).replace('-','−')+unit;
  assert.ok(sample(id).split('<summary>')[1].includes(text),id+' 缺少复算结果 '+text);
}

test('18 份审单和原实验编号、标题、工况一一对应，入口互通',()=>{
  assert.equal(sections.length,18);
  for(const page of [index,...pages]){
    assert.match(page,/合成|构造/);
    assert.match(page,/未实测/);
    for(const [,link] of page.matchAll(/\]\(([^)]+)\)/g)){
      assert.match(link,/^低压实验-[^/\\]+\.md$/);
      assert.ok(read(link).length);
    }
  }
  for(const [i,s] of sections.entries()){
    const f=LabField.get(i+1);
    assert.ok(s.startsWith(String(f.id).padStart(2,'0')+'　'+f.name));
    assert.ok(f.tests.some(t=>s.includes(t.title)),f.name);
    assert.equal(s.split('<details>').length,2);
    assert.match(s,/<summary>复核[^<]+<\/summary>[\s\S]+<\/details>/);
  }
});

test('01～03 · 使用同一供电条件，识别抄错档位与取整放大',()=>{
  const [[p,a,drop]]=records(1);
  near(a+drop,p);
  const fit=LabBenchFit.fit(1,1,{supply:String(p)});
  assert.deepEqual(fit.fit.errors,[]);
  assert.deepEqual(fit.readings.map(r=>r.theory),[a,drop]);
  const [[va,i1,i2,i3]]=records(2);
  near(i1,fixture(2,0).readings[0].theory,5e-5);
  near((5-va)*1000/part(2,'R1'),i2+i3);
  assert.ok(Math.abs(i1-i2-i3)>0.03);
  answer(2,i2+i3,4,' mA');
  const [,high,low]=sample(3).match(/读到 ([\d.]+) V.*读到 ([\d.]+) V/);
  for(const [j,v] of [low,high].entries()){
    near(+v,fixture(3,j).readings[0].theory,0.0005);
    answer(3,part(3,'R1',j)/1e6/(5/v-2),3,' MΩ');
  }
});

test('04～06 · 串联电流、充电时间常数和放电零点的两种解释',()=>{
  for(const [j,[r,led,vr,i]] of records(4).entries()){
    near(led+vr,5);
    assert.equal(r*1000,part(4,'R1',j));
    assert.equal(Math.abs(vr/r-i)<0.001,j===0);
    if(j===1)answer(4,vr/r,3,' mA');
  }
  const tau=part(5,'R1')*part(5,'C1')*1000;
  for(const [i,v] of records(5)[0].entries())near(-[1,3][i]/Math.log1p(-v/5),tau,0.002);
  answer(5,tau,2,' ms');
  const [[v1,v3]]=records(6);
  const ms=part(6,'R1',0)*part(6,'C1',0)*1000;
  near(2/Math.log(v1/v3),ms,0.001);
  for(const [i,v] of [v1,v3].entries()){
    answer(6,ms*Math.log(5/v),2,' ms');
    near(v*Math.exp([1,3][i]/ms),3.03,0.005);
  }
});

test('07～10 · 控制端与负载端分开核算，栅源电压保留方向',()=>{
  answer(7,5/part(7,'R1')*1000,2,' mA');
  const [[p,b,o,reported]]=records(8);
  const ib=(p-b)/part(8,'RB')-b/part(8,'RD');
  near(reported,(p-b)*1000/part(8,'RB'));
  answer(8,ib*1000,2,' mA');
  answer(8,(p-o)/part(8,'RC')/ib,1,'');
  const [[supply,vgs,out]]=records(9);
  near(vgs,fixture(9).readings[0].theory,0.00051);
  const ma=1000*(supply-out)/part(9,'RL');
  answer(9,ma,2,' mA');
  answer(9,ma*out,3,' mW');
  const [[g,s,,recorded]]=records(10);
  near(recorded,s-g);
  answer(10,g-s,3,' V');
  const result=LabField.reading({theory:g-s,tol:0.16,sim:g-s},'-4.900');
  answer(10,result.pc,2,'%');
});

test('11～13 · 零基准、独立温度和开集电极约束',()=>{
  const [[,a,b,zero],[,a2,b2,rev]]=records(11);
  near(b-a,zero);
  near(a2-b2,rev);
  assert.equal(LabField.reading(fixture(11,0).readings[1],String(zero)).pc,null);
  const [[p,v,thermometer]]=records(12);
  assert.equal(thermometer,'缺失');
  answer(12,part(12,'R1')/1000*v/(p-v),3,' kΩ');
  near(LabBenchFit.fit(12,1,{supply:String(p),temp:'35'}).readings[0].theory,v,0.0005);
  for(const [j,[,vin,ref,en]] of records(13).entries()){
    near(vin,fixture(13,j).readings[0].theory,0.00051);
    near(ref,fixture(13,j).readings[1].theory,0.00051);
    assert.equal(ref>vin,j===1);
    assert.ok(en<0.1);
    if(j===1)answer(13,1000*(5-en)/part(13,'RP'),3,' mA');
  }
});

test('14～16 · 负载实际阻值、功率边界及热态异常',()=>{
  const [[p,o,r,i]]=records(14);
  near(i,1000*o/part(14,'RL',0),0.005);
  const ma=1000*o/r;
  answer(14,ma,2,' mA');
  answer(14,o*ma,2,' mW');
  answer(14,(p-o)*ma,2,' mW');
  // 用 mV、μW 计算，避免 3.3 的二进制尾差把 90.75% 错舍入成 90.7%。
  const output=3300**2/part(15,'RL');
  answer(15,output/1000,1,' mW');
  for(const input of [18,16])answer(15,100*output/(5000*input),1,'%');
  const [,a,b,en,sw]=records(16)[1];
  assert.ok(b>a && en>4.9 && sw>4.9);
  answer(16,1000*(5-sw)/part(16,'RL'),2,' mA');
});

test('17～18 · 二极管压降与两次负载反算的路径电阻',()=>{
  const v=Number(sample(17).match(/电压 ([\d.]+) V/)[1]);
  answer(17,v*1000/part(17,'R1',0),2,' mA');
  answer(17,5-v,2,' V');
  for(const [j,[r,p,o,drop]] of records(18).entries()){
    assert.equal(part(18,'RL',j),r);
    near(p-o,drop);
    answer(18,drop*r/o,2,' Ω');
    near(p*r/(r+110),o,0.0005);
  }
});
