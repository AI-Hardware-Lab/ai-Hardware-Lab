'use strict';
const fs=require('node:fs'),path=require('node:path');
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../../tests/load-track.cjs');

const read=name=>fs.readFileSync(path.join(__dirname,'../content/综合项目-'+name),'utf8');
const sheet=read('变更评审.md'), solution=read('变更复核.md');
const cards=text=>text.split('<details>').slice(1).map(s=>s.split('</details>')[0]);
const questions=cards(sheet), keys=cards(solution);
const table=doc=>doc.split(/\r?\n/).filter(s=>s.startsWith('|'))
  .map(s=>s.slice(1,-1).split('|').map(x=>x.trim()));
const fields=id=>table(questions[id-1]).slice(2).map(row=>row.slice(1).map(Number));
const choices=(id,column)=>LabProjects.list[id-1].parts[column][2];
function checkText(id,...items){
  for(const item of items)assert.ok(keys[id-1].includes(item),'项目 '+id+' 复核表缺少 '+item);
}

test('12 张变更单 · 24 组候选均满足原约束，仅 Pt100 联动调整以保持量程',()=>{
  assert.equal(questions.length,12);
  assert.ok(sheet.includes('](综合项目-变更复核.md)'));
  assert.ok(solution.includes('](综合项目-变更评审.md)'));
  for(const [i,p] of LabProjects.list.entries()){
    const id=i+1, label='项目 '+String(id).padStart(2,'0')+'　'+p.name;
    for(const doc of [questions[i],keys[i]])assert.ok(doc.includes(label));
    const [header,,a,b]=table(questions[i]);
    assert.deepEqual(header,['方案',...p.parts.map(([name,unit])=>name+' / '+unit)]);
    assert.deepEqual([a[0],b[0]],['甲','乙']);
    const changes=a.slice(1).filter((s,k)=>s!==b[k+1]);
    if(id===7){
      assert.equal(changes.length,2);
      assert.equal(a[3],b[3]);
      assert.equal(a[1]*a[2],b[1]*b[2]);
    }else assert.equal(changes.length,1,label);
    for(const row of fields(id)){
      const indices=row.map((val,k)=>choices(id,k).indexOf(val));
      assert.equal(indices.length,3);
      assert.ok(indices.every(i=>i>=0),label);
      const result=LabProjects.marks(id,{a:indices});
      assert.deepEqual(result.v,row);
      assert.ok(result.ok,label);
    }
  }
});

// 新增条件只在测试里重算，不修改原项目数据或评分。
const changed=[
  ([r,h])=>h-10/(r+2)>=0.6 && 100/(r+20)-h>=0.6,
  ([,,g])=>{const ma=5000/(10+g);return ma>=50 && ma<=160 && 30000/ma<=300},
  ([r,,us])=>[10,4.7].every(n=>4096*Math.exp(-us/(0.04*r*n/(r+n)))<0.5),
  ([l,c,r])=>{
    const pp=5*(1-5/12)/(l*0.2);
    return pp>=0.2 && pp<=0.4 && 1.06+pp/2<=1.2 && pp*(r+1000/(8*0.2*c))<=20;
  },
  ([,,r])=>3.3*r/(20+r)<=0.9 && 3.3/r<=0.6,
  ([,baud,error])=>baud*0.065>=4500 && baud*0.065<=10000 && 9.5*error/100<=0.25,
  ([i,,offset])=>i*i*138.5<=50 && offset/(385*i)<=0.18,
  ([,,c])=>0.2*180/c<=0.2,
  ([,width])=>width-330>=40 && width-330<=180 && 600-width>=200,
  ([,length,rate])=>rate*1000*0.4>=1700*130 && (length*10+250)*rate<=300000,
  ([r,lim,shunt])=>[0.95,1.05].every(k=>{
    const total=8+r+k*shunt/1000, run=6/total, stall=9/total, mv=lim*k*shunt;
    return run>=0.7 && run<=0.77 && lim-run>=0.12 && lim-run<=0.32 &&
      stall-lim>=0.05 && stall-lim<=0.25 && mv>=35 && mv<=60;
  }),
  ([start,stop])=>{
    // 从温度推分压，再与讲义反算温度的结果对照。
    const volts=t=>5/(1+Math.exp(3950*(1/298.15-1/(273.15+t))));
    return stop>=volts(37) && stop<=volts(34) &&
      [start-0.04,start+0.04].every(v=>v>=volts(43) && v<=volts(40) && stop-v>=0.22 && stop-v<=0.38);
  }
];
for(const [i,pass] of changed.entries()){
  const id=i+1;
  test('变更后复核 · '+LabProjects.list[i].name,()=>{
    const [a,b]=fields(id).map(pass);
    const decision=a?(b?'两者均可':'保留甲'):(b?'保留乙':'暂不放行');
    checkText(id,'**'+decision+'。**');
  });
}
test('离散可行性 · 穷举原菜单、复验修正和区间图',()=>{
  const widths=choices(9,1), rates=choices(10,2);
  assert.deepEqual(widths.filter(w=>changed[8]([80,w,5])),[]);
  assert.deepEqual(widths.filter(w=>w>=310+40 && w<=600-200),[350]);
  assert.deepEqual(rates.filter(rate=>changed[9]([6,10,rate])),[800]);
  assert.deepEqual(rates.filter(rate=>changed[9]([6,15,rate])),[]);
  checkText(9,'370～400 µs','310 µs');
  checkText(10,'552.5～750',String(Math.floor(500000*0.4/130))+' 个完整帧');
  const svg=read('可行区间.svg');
  assert.ok(solution.includes('](综合项目-可行区间.svg)'));
  const plots=svg.split('<g transform=').slice(1);
  for(const [i,values,scale,lo,hi] of [[0,widths,1.15,370,400],[1,rates,0.8,552.5,750]]){
    const points=[...plots[i].matchAll(/<circle cx="([\d.]+)"/g)].map(m=>Math.round((+m[1]-64)/scale));
    assert.deepEqual(points,[...values].sort((a,b)=>a-b));
    assert.ok(plots[i].includes(lo+'～'+hi));
  }
});
test('边界值 · 输入失调、掉电支撑和迟滞方向',()=>{
  checkText(7,(25/(385*0.5)).toFixed(3)+' ℃',(138.5*0.5**2)+' µW');
  checkText(8,(1000*0.2*180/220).toFixed(2)+' mV',((0.2-36/220)/0.2).toFixed(3)+' Ω');
  const temp=v=>1/(1/298.15+Math.log(v/(5-v))/3950)-273.15;
  for(const [on,off] of fields(12)){
    checkText(12,temp(on+0.04).toFixed(2)+'～'+temp(on-0.04).toFixed(2)+' ℃',temp(off).toFixed(2)+' ℃');
  }
});
