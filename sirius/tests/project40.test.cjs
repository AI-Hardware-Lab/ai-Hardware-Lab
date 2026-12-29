'use strict';

// 只针对教学 CSV 的单次写事务，解码依据是线上电平，不假定哪颗器件正在驱动。
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const [header, ...rows] = readFileSync(join(__dirname, '../content/40-逻辑波形.csv'), 'utf8')
  .trim().split(/\r?\n/);
const traces = new Map();
for (const row of rows) {
  assert.match(row, /^T0[1-4],\d+,[01],[01]$/);
  const [id, t, clk, data] = row.split(',');
  if (!traces.has(id)) traces.set(id, []);
  traces.get(id).push({ t: +t, clk: +clk, data: +data });
}

function readFrame(trace) {
  assert.deepEqual(trace[0], { t: 0, clk: 1, data: 1 });
  assert.equal(trace.at(-1).t, 100000);
  let start, stop, up, down;
  const samples = [];
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1], b = trace[i];
    assert.ok(b.t > a.t, '按时间升序排列');
    if (i === trace.length - 1) {
      assert.deepEqual([a.clk, a.data], [b.clk, b.data], '末行仅标记窗口末端');
      break;
    }
    assert.equal((a.clk ^ b.clk) + (a.data ^ b.data), 1, '每行只标记一根线的变化');
    assert.equal(stop, undefined, '停止后不再传输');
    if (a.data !== b.data) {
      if (b.clk && !b.data) {
        assert.equal(start, undefined, '本题没有重复起始');
        start = b.t;
      } else if (b.clk) {
        assert.ok(start && up && b.t - up >= 600);
        stop = b.t;
      } else {
        assert.ok(down && b.t > down);
      }
    } else if (b.clk) {
      assert.equal(b.t - down, 1500, '低电平宽度');
      up = b.t;
    } else {
      // 仅接收已结束的完整 SCL 高脉冲。STOP 准备阶段的上升沿不可当作下一位。
      if (up !== undefined) {
        assert.equal(b.t - up, 1000, '高电平宽度');
        samples.push({ mid: (up + b.t) / 2, bit: a.data });
      } else {
        assert.ok(start && b.t - start >= 600);
      }
      down = b.t;
    }
  }
  assert.equal(samples.length % 9, 0);
  const bytes = [];
  for (let i = 0; i < samples.length; i += 9) {
    const byte = samples.slice(i, i + 8).reduce((n, s) => n * 2 + s.bit, 0);
    const ninth = samples[i + 8];
    bytes.push([byte, ninth.bit ? 'NACK' : 'ACK', ninth.mid]);
  }
  return { start, stop, bytes };
}

test('第 40 课 · 由 SCL、SDA 逐边沿还原写入、地址未应答、数据未应答与缺少 STOP 的窗口', () => {
  assert.equal(header, 'trace,t_ns,scl,sda');
  const addr = [0x90, 'ACK', 24300];
  const data = [0x00, 'ACK', 46800];
  const got = Object.fromEntries([...traces].map(([id, trace]) => [id, readFrame(trace)]));
  assert.deepEqual(got, {
    T01: { start: 1500, stop: 49600, bytes: [addr, data] },
    T02: { start: 1500, stop: 27100, bytes: [[0x92, 'NACK', 24300]] },
    T03: { start: 1500, stop: 49600, bytes: [addr, [0x00, 'NACK', 46800]] },
    T04: { start: 1500, stop: undefined, bytes: [addr, data] }
  });
  assert.deepEqual(traces.get('T04').at(-1), { t: 100000, clk: 1, data: 0 });
});

test('第 40 课 · 缺失第九个完整时钟时不能将空缺补成应答', () => {
  const trace = traces.get('T02');
  const prefix = trace.filter(row => row.t <= 23800);
  const cutoff = { ...prefix.at(-1), t: 100000 };
  assert.throws(() => readFrame([...prefix, cutoff]), assert.AssertionError);
});

test('四组时序图的八条轨迹与题给 CSV 的每一次电平跳变一致', () => {
  const svg = readFileSync(join(__dirname, '../content/40-事务对照.svg'), 'utf8');
  // 图上 0 µs 在 x=126，55 µs 在 x=1226。还原每一段跳变的时间和逻辑值。
  for (const [id, trace] of traces) {
    for (const [label, key, high] of [['SCL','clk',34],['SDA','data',86]]) {
      const y0 = 193 + (Number(id.slice(1))-1)*153 + high;
      const d = svg.split('id="'+id+'-'+label+'" d="')[1].split('"')[0];
      assert.ok(d.startsWith('M126 '+y0+'H') && d.endsWith('H1226'));
      const drawn = Array.from(d.matchAll(/H(\d+)V(\d+)/g), ([,x,y]) =>
        [(Number(x)-126)*50, 1-(Number(y)-y0)/31]);
      const edges = trace.filter((v,i) => i && v[key] !== trace[i-1][key]);
      assert.deepEqual(drawn, edges.map(v => [v.t, v[key]]), id+' '+label);
    }
  }
});
