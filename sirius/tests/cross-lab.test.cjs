'use strict';
// 直接读学生会看到的表格。输入来自原实验夹具及独立的题设，避免再维护一份答案。
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
require('../../tests/load-track.cjs');

const read = name => readFileSync(join(__dirname, '../content', name), 'utf8');
const docs = ['01-分压测量', '04-采样建立', '17-电源余量', '24-温控验收'];
const [divider, rc, power, fan] = docs.map(name => read(name+'.md'));
function table(doc, title) {
  const lines = doc.split(/\r?\n/);
  const i = lines.findIndex(line => line.startsWith('| '+title+' |'));
  assert.ok(i >= 0, '缺表 '+title);
  const rows = [];
  for (let j=i+2; lines[j]?.startsWith('|'); j++) {
    rows.push(lines[j].slice(1,-1).split('|').map(cell => cell.trim()));
  }
  assert.ok(rows.length, '空表 '+title);
  return rows;
}
const fixtures = id => LabField.list.find(l => l.id === id).tests;
const part = (bench, id) => bench.rows.find(r => r[1] === id)[5];
const fixed = (v, n=3) => v.toFixed(n).replace('-', '−');

test('跨课入口与讲义：链接、展开区、数据标记和原实验名', () => {
  const index = read('跨课排错.md');
  for (const name of docs) {
    assert.ok(index.includes(']('+name+'.md)'));
    const doc = read(name+'.md');
    assert.match(doc, /未实测/);
    assert.equal(doc.match(/<summary>/g).length,doc.match(/<\/details>/g).length);
    for (const [,link] of doc.matchAll(/\]\(([^)]+)\)/g)) {
      assert.match(link,/^[^/\\]+[.](svg|md)$/);
      assert.ok(read(link).length);
    }
  }
  for (const [id,doc] of [[1,divider],[3,divider],[5,rc],[14,power],[15,power],[16,fan]]) {
    assert.ok(doc.includes(LabField.list.find(l=>l.id===id).name));
  }
});

test('分压测量：移表前后分别重建分压器，枚举公差的四种组合', () => {
  const [low, high] = fixtures(3);
  const input = part(high,'V1'), meter = part(high,'VM1').rin;
  const parallel = (a,b) => a/(1+a/b);
  const voltage = (top,bottom) => input*bottom/(top+bottom);
  const boards = [['L',low,Infinity],['M',high,Infinity],['X',high,10e6]];
  const first = [], next = [];
  for (const [id,board,load] of boards) {
    const top=part(board,'R1'), bottom=parallel(part(board,'R2'),load);
    const lower = rm => voltage(top,parallel(bottom,rm));
    const upper = input-voltage(parallel(top,meter),bottom);
    first.push([id,String(top/1000),fixed(lower(meter)),fixed(upper)]);
    next.push([id,isFinite(load)?String(load/1e6):'未装',fixed(lower(100e6)),fixed(voltage(top,bottom))]);
  }
  assert.deepEqual(table(divider,'板号 | R1、R2 标称各 / kΩ'),first);
  assert.deepEqual(table(divider,'板号 | 标称 RX / MΩ'),next);
  const arms = [0.99e6,1.01e6];
  const corners = arms.flatMap(a => arms.map(b => voltage(a,parallel(b,meter))));
  assert.ok(divider.includes(fixed(Math.min(...corners))+'～'+fixed(Math.max(...corners))+' V'));
  assert.ok(+first[2][2] < Math.min(...corners));
});

test('采样建立：从阶跃和独立电流反推错料，核对图中两条曲线', () => {
  const base=fixtures(5)[0], r=part(base,'R1'), c=part(base,'C1');
  const {value,offset}=part(base,'V1'), v=value+offset;
  const rows=table(rc,'板号 | A 对地，1 ms / V');
  const current=table(rc,'板号 | 仿真源在 0⁺ 的供出电流 / mA');
  const parts=table(rc,'板号 | τ / ms');
  const cases=[['A0',r,c],['B',10*r,c],['C',r,10*c]];
  for(const [i,[id,R,C]] of cases.entries()){
    const tau=R*C;
    const at = ms => -v*Math.expm1(-ms/1000/tau);
    assert.deepEqual(rows[i],[id,fixed(at(1)),fixed(at(3))]);
    assert.deepEqual(current[i],[id,fixed(1000*v/R)]);
    assert.deepEqual(parts[i],[id,fixed(tau*1e3,0),String(R/1e3),fixed(C*1e9,0),fixed(1/(2*Math.PI*tau),2)]);
    const fromTime = -0.001/Math.log1p(-Number(rows[i][1])/v);
    const fromCurrent = v*1000/Number(current[i][1]);
    assert.ok(Math.abs(fromTime/fromCurrent/C-1)<0.002);
  }
  // 坐标系每毫秒 100 px，每伏 54 px，原点 (392,382)。
  const curves = [...read('04-阶跃对照.svg').matchAll(/<polyline [^>]*points="([^"]+)"/g)];
  assert.equal(curves.length,2);
  for(const [i,curve] of curves.entries()){
    const points=curve[1].split(/\s+/);
    assert.equal(points.length,51);
    points.forEach((p,j)=>{
      const [x,y]=p.split(',').map(Number);
      assert.equal(x,392+10*j);
      assert.ok(Math.abs((382-y)/54-v*(1-Math.exp(-j/10/[1,10][i])))<0.0001);
    });
  }
});

test('ADC 选窗：对两档窗口直接比较满量程残差与半个量化步长', () => {
  const answers = [10000,100000].map(r=>{
    const us=r*20e-12*1e6;
    const window=[2,20].find(t=>4096*Math.exp(-t/us)<0.5);
    return [String(r/1000),fixed(us),fixed(us*13*Math.LN2),String(window)];
  });
  assert.deepEqual(table(rc,'源阻抗 / kΩ'),answers);
});

test('电源余量：用关断段斜率验算纹波，分开核对合成谷底与稳态热预算', () => {
  const data=[['A',3.6,3.545],['B',4,3.944],['C',5,4.943]];
  assert.deepEqual(table(power,'方案 | P 平均 / V'),data.map(([id,v,low])=>[id,v.toFixed(1),fixed(low)]));
  const ripple=[], thermal=[];
  for (const [id,v,low] of data) {
    const on=v/12, offTime=(1-on)/500000, delta=v*offTime/15e-6;
    const load=0.2, ground=0.002, imin=load+ground-delta/2;
    const resist=delta*0.08, charge=0.5*(1/500000/2)*(delta/2)/10e-6;
    assert.ok(imin>0 && (resist+charge)<=0.045);
    ripple.push([id,fixed(on*100,2),...[delta,imin,resist,charge,resist+charge].map(v=>fixed(v*1000,2))]);
    const avg=v-0.2*(load+ground), watts=(avg-3.3)*load+avg*ground;
    const temp=35+110*watts, margin=low-3.3-0.25;
    const result=margin<0?'压差不足':temp>70?'热预算超限':'进入复验';
    thermal.push([id,fixed(avg,4),fixed(margin*1000,0),fixed(watts*1000,2),fixed(temp,2),result]);
    if (id==='B') assert.ok(power.includes(fixed(70-110*watts,2)+' ℃'));
  }
  assert.deepEqual(table(power,'方案 | D / %'),ripple);
  assert.deepEqual(table(power,'方案 | I 平均 / V'),thermal);
});

test('温控：验证 3.3 V 下臂 NTC、两条边界和 42 ℃ 的三次历史状态', () => {
  const rows=table(fan,'采样 | 时间 / s');
  const expected=['Q'];
  let run=false;
  const seq=[25,42,45,46,42,40,42];
  assert.equal(rows.length,seq.length);
  for(const [i,t] of seq.entries()){
    const ratio=Math.exp(3950*(1/298.15-1/(t+273.15)));
    assert.deepEqual(rows[i],['T'+i,String([0,60,90,120,180,210,270][i]),String(t),fixed(3.3/(1+ratio))]);
    run = run ? t>40 : t>=45;
    expected.push(run?'高':'低');
  }
  assert.deepEqual(table(fan,'采样 | T0'),[expected]);
  assert.deepEqual([expected[2],expected[5],expected[7]],['低','高','低']);
  assert.match(LabFan.brief.join(''),/45 ℃ 启动，降至 40 ℃ 停止/);
});

test('温控：电源确认中断后清零，时钟与 PG 都满足才可放行', () => {
  function release(clock) {
    let good=0;
    for(let ms=0;ms<20;ms++){
      good=(ms>=2&&ms<4)||ms>=5 ? good+1 : 0;
      if(good>=3 && ms+1>=clock)return ms+1;
    }
  }
  assert.equal(release(7),8);
  assert.equal(release(11),11);
  assert.ok(fan.includes(release(7)+' ms** 放行'));
  assert.ok(fan.includes('放行也改为 '+release(11)+' ms'));
  for(const [,q,gate,drain] of table(fan,'板号 | Q / V')){
    assert.ok(Number(q)>3);
    assert.ok(fan.includes(fixed(11.8-Number(drain),2)+' V'));
    assert.equal(Number(gate)>3,Number(drain)<0.1);
  }
});
