'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {lessons,levels,diagnosis,repairSteps,reviewPlan,values}=vm.runInNewContext(
  scripts[0]+'\n'+scripts[1].split('function showView(')[0]+'\n;({lessons,levels,diagnosis,repairSteps,reviewPlan,values})'
);
const f=(v,unit)=>v.toFixed(2)+' '+unit;
const pair=(key,first,second)=>assert.deepEqual(Array.from(values[key]).slice(0,2),[first,second],key);

test('九次观察与一次独立设计均有换题，观察次序、读数、错因与选项对应',()=>{
  assert.equal(lessons.length,10);
  const visited=new Set();
  for(const [index,item] of lessons.entries()){
    assert.ok(item.name&&item.title&&item.lead);
    assert.ok(item.more.length===2&&item.more.every(Boolean));
    if(index===9)break;
    assert.deepEqual(Array.from(item.path),Array.from({length:item.views.length-1},(_,i)=>i+1),item.name);
    for(const [name,key,label,observation] of item.views){
      assert.ok(name&&label&&observation&&values[key],key);
      visited.add(key);
    }
  }
  assert.equal(diagnosis.length,3);
  assert.deepEqual([...visited].sort(),Object.keys(values).sort());
  for(const q of [...lessons.slice(0,9),...diagnosis]){
    assert.ok(q.picks.length>=2&&q.picks[q.answer]&&q.ask&&q.hint);
    assert.equal(new Set(q.picks.map(x=>x[0])).size,q.picks.length);
    assert.ok(q.picks.every(([label,reason])=>label&&reason));
  }
});

test('先点灯再看符号和单位，原有两章 7 + 6 节均有三层学习建议',()=>{
  assert.doesNotMatch(JSON.stringify(lessons[0]),/Ω|[0-9] mA|[0-9] V|耗散|选择器件|降额/);
  const order=[...Array.from({length:7},(_,i)=>'1.'+(i+1)),...Array.from({length:6},(_,i)=>'2.'+(i+1))];
  assert.deepEqual(Array.from(levels,entry=>entry[0].split('　')[0]),order);
  for(const section of levels)assert.ok(section.length===4&&section.slice(1).every(s=>s.length>=12));
});

test('读数与图中名称对应，关键术语和换挡顺序先在观察中出现',()=>{
  const [first,loop,voltage,current,,,branches,faults,meter]=lessons;
  assert.doesNotMatch(JSON.stringify(first),/电荷量|探头|参考地/);
  assert.doesNotMatch(JSON.stringify(loop),/探头/);
  assert.match(loop.views[0][3],/电源电压.*回路电流/);
  assert.match(voltage.lead,/表笔/);
  assert.match(voltage.views[0][3],/LED.*2\.00 V.*0 V.*1\.30 V/);
  assert.match(current.lead,/电荷量.*每秒.*电流/);
  assert.match(branches.lead,/支路/);
  assert.match(faults.lead,/接通电源.*上电.*5 mA.*预算/);
  assert.match(meter.lead,/直流.*挡位.*量程/);
  assert.match(meter.views[1][3],/断电.*串入.*通电读数.*断电.*接回原支路.*VΩ.*直流电压挡/);
  assert.match(meter.views[2][3],/放电.*电阻挡.*隔离/);
  assert.match(html,/两脚不分正反/);
  assert.match(repairSteps[2].record,/LED 方向.*极性/);
});

test('3.30 V 小灯断开和修复、探头前后、换单位与三颗电阻独立复算',()=>{
  const supply=3.30,led=2,drop=supply-led;
  const ma=r=>f(1000*drop/r,'mA');
  for(const key of ['open','gap'])pair(key,'3.30 V','0.00 mA');
  for(const key of ['closed','return','iBefore','iAfter'])pair(key,'3.30 V',ma(330));
  pair('iAmp','3.30 V',(drop/330).toFixed(5)+' A');
  pair('vR','+'+f(drop,'V'),ma(330));
  pair('vRev','−'+f(drop,'V'),ma(330));
  pair('vWire','0.00 V',ma(330));
  pair('highR','3.30 V',ma(1000));pair('lowR','3.30 V',ma(220));
  pair('onlyR','3.30 V',f(1000*supply/330,'mA'));
});

test('串并联按两支电导计算，分支断开与超预算读数分开，短路不显示臆测电流',()=>{
  const demand=3.30*(1/1000+1/1000)*1000;
  pair('series','3.30 V',f(3300/(1000+1000),'mA'));
  pair('parallel','3.30 V',f(demand,'mA'));
  pair('oneBranch','3.30 V',f(3.30/1000*1000,'mA'));
  pair('riskOpen','3.30 V','0.00 mA');
  pair('riskShort','停用','不测');
  pair('riskLoad','5.00 mA',f(demand,'mA'));
  assert.ok(demand>5);
});

test('三个仪表读数与接法一致，保留虚拟操作边界和电流孔警告',()=>{
  pair('meterV',values.vR[0],'并联');
  pair('meterI',values.vR[1],'串联');
  pair('meterR','330 Ω','断电隔离');
  assert.match(lessons[8].views[1][3],/断电.*串入.*严禁用电流孔跨接电源/);
  assert.match(lessons[8].views[2][3],/隔离.*不要带电测阻/);
  assert.match(lessons[7].lead,/不在实物上制造故障/);
});

// 独立构造所有允许的排列，再与穷举的 8 端点两两配对比较。
function* permutations(a){
  if(!a.length){yield [];return}
  for(const i of a)for(const rest of permutations(a.filter(x=>x!==i)))yield [i,...rest];
}
function* matchings(a){
  if(!a.length){yield [];return}
  const [first,...rest]=a;
  for(const mate of rest)for(const tail of matchings(rest.filter(i=>i!==mate)))yield [[first,mate],...tail];
}
function canonical(pairs){
  return pairs.map(([a,b])=>Math.min(a,b)+'-'+Math.max(a,b)).sort().join(',');
}
test('所有 105 种接线中只有 24 种可行，允许对调无极性端点、登记方向与次序',()=>{
  const allowed=new Set();
  for(const sw of [[2,3],[3,2]])for(const r of [[4,5],[5,4]]){
    const parts=[sw,r,[6,7]];
    for(const order of permutations([0,1,2])){
      const [x,y,z]=order.map(i=>parts[i]);
      allowed.add(canonical([[0,x[0]],[x[1],y[0]],[y[1],z[0]],[z[1],1]]));
    }
  }
  assert.equal(allowed.size,24);
  const counts={};
  for(const wires of matchings([0,1,2,3,4,5,6,7])){
    const outcome=reviewPlan(wires);
    counts[outcome]=(counts[outcome]||0)+1;
    assert.equal(outcome==='ready',allowed.has(canonical(wires)),JSON.stringify(wires));
    assert.equal(reviewPlan(wires.map(([i,j])=>[j,i]).reverse()),outcome);
  }
  assert.deepEqual(counts,{short:15,switchShort:6,noLamp:14,noSwitch:8,noResistor:14,reverse:24,ready:24});
});

test('接错的插脚、缺线与独立小灯故障的证据顺序',()=>{
  assert.equal(reviewPlan([[0,2]]),'incomplete');
  assert.equal(reviewPlan([[0,2],[3,1],[4,6],[5,7]]),'switchShort');
  assert.equal(reviewPlan([[0,2],[3,6],[7,1],[4,5]]),'noResistor');
  assert.equal(reviewPlan([[0,4],[5,6],[7,1],[2,3]]),'noSwitch');
  assert.equal(reviewPlan([[0,2],[3,4],[5,1],[6,7]]),'noLamp');
  assert.equal(reviewPlan([[0,2],[2,4],[5,6],[7,1]]),'invalid');
  assert.equal(reviewPlan([[0,2],[3,4],[5,6],[7,8]]),'invalid');
  assert.equal(reviewPlan([[0,2],[3,4],[5,7],[6,1]]),'reverse');
  assert.match(diagnosis[0].picks[diagnosis[0].answer][1],/3.30 V/);
  assert.match(diagnosis[1].picks[diagnosis[1].answer][0],/回线断开/);
  assert.match(diagnosis[2].picks[diagnosis[2].answer][0],/3.94 mA.*0.00 mA/);
});

test('先断电再修复故障板，比较开关两种状态，保留错因说明',()=>{
  assert.equal(repairSteps.length,5);
  const route=repairSteps.slice(0,-1).map(s=>s.actions.filter(a=>a.length===1));
  assert.ok(route.every(step=>step.length===1));
  assert.deepEqual(Array.from(route,s=>s[0][0]),['断开虚拟电源','把 K 端回线接回负端','恢复虚拟供电','断开开关']);
  assert.match(repairSteps[0].record,/3.30 V.*0.00 mA/);
  assert.match(repairSteps[1].record,/已断电/);
  assert.ok(repairSteps[3].record.includes(values.closed[1]));
  assert.ok(repairSteps[4].record.includes(values.closed[1])&&repairSteps[4].record.includes(values.open[1]));
  assert.ok(repairSteps.slice(0,-1).every(s=>s.actions.every(a=>a.length===1||a[1].length>5)));
});

test('单页无脚本外链、存档访问与重复 id',()=>{
  assert.doesNotMatch(html,/\b(?:localStorage|sessionStorage|indexedDB|XMLHttpRequest)\b|fetch\s*\(|<(?:script|link|iframe|img)[^>]*\s(?:src|href)=/i);
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const script of scripts)new vm.Script(script);
});
