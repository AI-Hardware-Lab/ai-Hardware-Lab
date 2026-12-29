'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {expected,correctText,answers} = require('./oracle40.cjs');
require('../../tests/load-track.cjs');
require('../../polaris/edge.js');
const read = require('../../polaris/content.cjs');
const P=LabPair, pack=read();
if(!pack){
  test('已卸载或未安装 · 构建产物保留空入口和原平台示例',()=>{
    const html=require('../../build.cjs')();
    assert.match(html,/<script id="sirius40" type="application\/json">null<\/script>/);
    assert.match(html,/<script id="platform40" type="application\/json">/);
    assert.ok(!html.includes('sirius40_thermometer_v1'));
  });
  return;
}
const cases=Object.fromEntries(pack.cases.map(c=>[c.id,c]));
const keys=['rK','count','cPf','tolPct','limitNs'];
const wave=(c,fine=true)=>PairEdge.sample(P.link(c).doc,{fine,limitNs:c.limitNs});
const enter=(id,z=P.blank())=>P.enter(z,'sirius',pack,id,cases[id]);

test('核对讲义余量、三份拓展材料、题给记录和插图的相对链接',()=>{
  const dir=path.resolve(__dirname,'../content');
  const names=['专项实训','产品原理图识读','低压实物实验','综合工程项目'];
  for(const title of names){
    const text=fs.readFileSync(path.join(dir,'40-'+title+'.md'),'utf8');
    assert.match(text,/未实测/);
    for(const [,link] of text.matchAll(/\]\(([^)]+)\)/g)){
      if(link.startsWith('https://')) continue;
      assert.ok(/^40-[^/\\]+$/.test(link)&&fs.existsSync(path.join(dir,link)),title+' 缺失资源 '+link);
    }
    if(title!=='专项实训') continue;
    const rows=text.split(/\r?\n/).filter(s=>/^\| [A-H]\d* \| [\d.]+ \|/.test(s));
    assert.equal(rows.length,pack.cases.length);
    const signed=(x,d)=>(x<0?'−':'+')+Math.abs(x).toFixed(d);
    for(const [i,line] of rows.entries()){
      const c=pack.cases[i],{ns,ma,a}=answers(pack,c.id);
      assert.deepEqual(line.split('|').slice(1,-1).map(s=>s.trim()),
        [c.id,a.rise,signed(c.limitNs-ns,2),a.current,signed(3-ma,3)]);
    }
  }
});

test('第 40 课正文、答案语义、构建结果与入口约束',()=>{
  assert.deepEqual([pack.lesson,pack.api,pack.id],[40,1,'sirius40_thermometer_v1']);
  assert.equal(pack.hints.length,5);
  assert.equal(new Set(pack.hints).size,5);
  assert.deepEqual(pack.cases.map(c=>c.id),Object.keys(expected));
  for(const [k,text] of Object.entries(correctText)) assert.equal(pack[k].choices[pack[k].correct],text);
  const params=pack.cases.map(c=>JSON.stringify(P.condition(c)));
  assert.equal(new Set(params).size,params.length);
  const html=require('../../build.cjs')();
  assert.deepEqual(JSON.parse(html.match(/<script id="sirius40" type="application\/json">([^<]*)<\/script>/)[1]),pack);
  assert.equal(read(path.join(__dirname,'absent')),null);
  for(const entry of [{retest:'yes'},{id:'a b'},{cPf:1.5e-10},{rK:4700},{maxMa:.003},{limitNs:301}]){
    assert.throws(()=>P.validate({...pack,cases:[{...cases.B,...entry}]}));
  }
});

test('七道复测逐题只变一个量，覆盖合格、超时、过流和等效阻值相同的不同装配',()=>{
  const solo=pack.cases.filter(c=>c.retest);
  assert.deepEqual(solo.map(c=>c.id),['F','G','G2','G3','G4','G5','H']);
  let prev=cases.D;
  const results=new Set();
  for(const c of solo){
    assert.equal(keys.filter(k=>c[k]!==prev[k]).length,1,c.id);
    const {a}=answers(pack,c.id);
    results.add(a.timeOK+' '+a.currentOK);
    prev=c;
  }
  assert.deepEqual(results,new Set(['true true','false true','true false']));
  assert.equal(answers(pack,'G2').a.rise,answers(pack,'G4').a.rise);
  assert.equal(answers(pack,'G2').a.current,answers(pack,'G4').a.current);
  const z=P.blank();
  assert.notEqual(enter('G2',z),enter('G4',z));
});

for(const [id,ref] of Object.entries(expected)){
  test(id+' · 独立计算、同沿双门限、实训提交及重复判定',t=>{
    const c=cases[id], {a,ns,ma,low,high}=answers(pack,id);
    assert.deepEqual(keys.map(k=>c[k]),ref.slice(0,5));
    assert.deepEqual([c.vddV,c.volV,c.maxMa],[3.3,.4,3]);
    const w=wave(c), model=P.model(c), state=P.blank(), row=enter(id,state);
    assert.equal(w.uncertain,false);
    assert.ok(Math.abs(w.t30-low)<.002 && Math.abs(w.t70-high)<.002);
    assert.ok(Math.abs(w.riseNs-ns)<.001);
    assert.equal(w.riseNs,w.t70-w.t30);
    assert.equal(w.riseNs<=c.limitNs,model.timeOK);
    assert.ok(Math.abs(model.currentMa-ma)<1e-10);
    assert.equal(model.currentOK,ma<=3);
    row.a=a;
    assert.deepEqual(P.grade(row,pack,w).errors,[]);
    for(let i=0;i<2;i++) assert.equal(P.submit(row,pack,w).credit,'independent');
    assert.equal(Object.keys(P.clean(state).rows).length,1);
    t.diagnostic(id+' 精测 '+w.riseNs.toFixed(6)+' ns，偏差 '+(w.riseNs-ns).toFixed(6)+' ns，低态 '+a.current+' mA');
  });
}

test('原速率只改上限，探头只增加电容，标称题与公差题各自判定',()=>{
  assert.equal(P.model(cases.A).riseNs,P.model(cases.A100).riseNs);
  assert.equal(P.model(cases.A).timeOK,false);
  assert.equal(P.model(cases.A100).timeOK,true);
  const b=P.model(cases.B), c=P.model(cases.C), probe=P.model(cases.B10);
  assert.equal(b.currentMa,probe.currentMa);
  assert.equal((probe.riseNs-b.riseNs).toFixed(2),'19.91');
  assert.ok(b.timeOK && !c.timeOK && !probe.timeOK);
  assert.ok(b.currentOK && c.currentOK && probe.currentOK);
  assert.equal(wave(cases.B).legacyNs.toFixed(2),'425.94');
});

test('B 的两种口径给出相反判决，D 到 F 只改变充电时间',()=>{
  const b=wave(cases.B);
  assert.deepEqual([b.t30,b.t70,b.riseNs,b.legacyNs].map(v=>v.toFixed(2)),
    ['125.73','424.40','298.67','425.94']);
  assert.ok(b.riseNs<300 && b.legacyNs>300);
  const d=P.model(cases.D), f=P.model(cases.F);
  assert.ok(Math.abs(f.riseNs/d.riseNs-220/150)<1e-12);
  assert.deepEqual([d.timeOK,f.timeOK],[true,false]);
  assert.equal(d.currentMa,f.currentMa);
  assert.equal(f.currentMa.toFixed(3),'1.850');
  for(const c of pack.cases)assert.doesNotMatch(c.label,/合格|通过|超时|过流|超限|达标/);
});

test('未精测不计次数，不能跨沿、补造未到达的交点或误用旧口径',()=>{
  const row=enter('B'), coarse=wave(cases.B,false);
  assert.ok(coarse.uncertain);
  assert.throws(()=>P.submit(row,pack,coarse),/重新测量/);
  assert.equal(row.attempts,0);
  for(const v of [[0,.5,.98],[0,1.5,2.309],[0,1.2,.8,1.8,1.4,2.8],[1.2,1.8,2.6]]){
    assert.throws(()=>PairEdge.crossings(v,1),/同一上升沿/);
  }
  const w=wave(cases.B),{a}=answers(pack,'B');
  const bad={rise:w.legacyNs.toFixed(2),t70:'425.94',t30:'0',timeUnit:'µs',currentUnit:'A',current:'1.404',timeOK:'false',currentOK:'false'};
  for(const [k,value] of Object.entries(bad)){
    row.a={...a,[k]:value};
    assert.deepEqual(P.grade(row,pack,w).errors,[k]);
  }
  for(const k of Object.keys(correctText)) for(const [j,label] of pack[k].choices.entries()){
    if(label===correctText[k])continue;
    row.a={...a,[k]:String(j)};
    assert.deepEqual(P.grade(row,pack,w).errors,[k]);
  }
});

test('恢复后保留提示和误选，记录按来源隔离，原课统计不受影响',()=>{
  const g=LabGrowth.blank(), stats=LabGrowth.stats(g),z=g.pair40=P.blank();
  const hinted=enter('F',z),miss=enter('G',z),retry=enter('G2',z),clean=enter('H',z);
  miss.probeMiss=true;
  for(const h of pack.hints)assert.equal(P.hint(hinted,pack),h);
  assert.equal(P.submit(retry,pack,wave(retry.c)).pass,false);
  clean.stage='read';clean.a={probe:answers(pack,'H').a.probe,t30:'50.5'};
  const platform=P.enter(z,'polaris',{id:'rc40'},'F',cases.F);
  const book=LabPack.book({slots:{},progress:{},growth:g});
  const saved=book.growth.pair40;
  assert.deepEqual(saved,z);
  for(const [id,credit] of [['F','assisted'],['G','retry'],['G2','retry'],['H','independent']]){
    const row=enter(id,saved);
    row.a=answers(pack,id).a;
    assert.equal(P.submit(row,pack,wave(row.c)).credit,credit);
  }
  assert.deepEqual(Object.values(saved.rows).find(r=>r.source==='polaris'),platform);
  assert.deepEqual(LabGrowth.stats(book.growth),stats);
  assert.deepEqual(book.slots,{});
  assert.deepEqual(book.progress,{});
});

test('不同阻值的识图迁移题用真实两支路复算，课堂参数保持原样',()=>{
  const doc=P.link(cases.B).doc;
  const r1=doc.parts.find(p=>p.id==='R1'), r2=doc.parts.find(p=>p.id==='R2');
  assert.equal(r1.value,4700);assert.equal(r2.value,4700);
  r2.value=3300;
  const req=1/(1/r1.value+1/r2.value);
  assert.equal(req.toFixed(2),'1938.75');
  const mixed=PairEdge.sample(doc,{fine:true});
  assert.equal(mixed.riseNs.toFixed(2),'246.40');
  assert.equal((2900/req).toFixed(3),'1.496');
  assert.equal(P.link(cases.B).doc.parts.find(p=>p.id==='R2').value,4700);
});
