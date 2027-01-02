'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const lab = require('./course.js');

function* settings(controls, i = 0, config = {}) {
  if (i === controls.length) { yield config; return; }
  const c = controls[i];
  for (const o of c.options) yield* settings(controls, i+1, {...config, [c.id]:o.value});
}
const start = (id, config) => Object.entries(config).reduce(
  (s, [id,value]) => lab.step(s, {type:'set',id,value}), lab.create(id));
const badText = /(?:undefined|NaN|Infinity|\[object Object\])/;
function checkText(text) {
  assert.equal(typeof text, 'string');
  assert.ok(text.trim(), '缺少文字');
  assert.doesNotMatch(text, badText);
}
const phases = ['predict','baseline','inject','fault','diagnose','repair','retest','done'];

function run(id, config) {
  let state = start(id, config);
  const first = lab.view(state);
  for (const s of [first.title, first.goal, ...first.guide, ...first.circuit]) checkText(s);
  assert.ok(first.points.length >= 2);
  assert.equal(new Set(first.points.map(p => p.id)).size, first.points.length);
  for (const p of first.points) Object.values(p).forEach(checkText);
  const passed = {};
  const changes = first.controls.map(c =>
    ({type:'set',id:c.id,value:c.options.find(o => o.value !== c.value).value}));
  for (const phase of phases) {
    const v = lab.view(state);
    checkText(v.prompt);
    assert.equal(v.phase, phase);
    assert.equal(v.done, phase === 'done');
    for (const change of changes) {
      const fresh = lab.step(state, change);
      const next = lab.view(fresh);
      assert.equal(next.phase, 'predict');
      assert.equal(next.done, false);
      assert.deepEqual(next.records, []);
      assert.match(next.feedback,/清除/);
      if (v.actions[0]) assert.equal(lab.step(fresh,v.actions[0].event),fresh);
      assert.equal(lab.view(state).phase,phase);
    }
    assert.equal(lab.view(lab.step(state,{type:'reset'})).records.length,0);
    assert.equal(new Set(v.actions.map(a=>a.label)).size, v.actions.length);
    assert.equal(lab.step(state,{type:'repair',id:'fake',revision:state.revision}),state);
    for (const {label,event} of v.actions) {
      checkText(label);
      assert.deepEqual(Object.keys(event).sort(),['id','revision','type']);
    }
    if (phase === 'done') {assert.equal(v.actions.length,0);break;}
    if (['baseline','fault','retest'].includes(phase)) {
      const seen = new Set();
      for (let i = 0; i < v.points.length; i++) {
        const before = lab.view(state);
        assert.equal(before.phase,phase);
        const action = before.actions.at(phase === 'fault' ? 0 : -1);
        assert.equal(action.event.type, 'measure');
        state = lab.step(state,action.event);
        assert.equal(lab.step(state,action.event),state);
        const after = lab.view(state);
        assert.equal(after.records.length,before.records.length+1);
        const row = after.records.at(-1);
        Object.values(row).forEach(checkText);
        assert.equal(row.stage,phase);
        assert.equal(row.pointId,action.event.id);
        const point = first.points.find(p=>p.id===row.pointId);
        assert.equal(row.point,point.label);
        for (const k of ['reference','range','method']) assert.equal(row[k],point[k]);
        assert.equal(seen.has(row.pointId),false);
        seen.add(row.pointId);
        if (i+1 < v.points.length) assert.equal(after.done,false);
      }
    } else {
      const winners = [];
      assert.ok(v.actions.length >= (phase === 'inject' ? 1 : 2));
      for (const a of v.actions) {
        const candidate = lab.step(state, JSON.parse(JSON.stringify(a.event)));
        const next = lab.view(candidate);
        checkText(next.feedback);
        assert.deepEqual(next.records,v.records);
        if (next.phase !== phase) winners.push([candidate,a.label]);
        else assert.match(next.feedback,/再判断一次/);
      }
      assert.equal(winners.length,1,id + ' ' + phase);
      [state,passed[phase]] = winners[0];
    }
  }
  const rows = lab.view(state).records;
  assert.equal(rows.length,first.points.length*3);
  const readings = Object.fromEntries(['baseline','fault','retest'].map(stage => [
    stage, Object.fromEntries(rows.filter(row=>row.stage===stage).map(r=>[r.pointId,r.reading]))
  ]));
  assert.deepEqual(readings.baseline,readings.retest);
  assert.notDeepEqual(readings.baseline,readings.fault);
  return {config,normal:readings.baseline,bad:readings.fault,answers:passed};
}

function inspect(id, config = {}) {
  const base = lab.view(lab.create(id));
  return run(id, {...Object.fromEntries(base.controls.map(c=>[c.id,c.value])),...config});
}

if (require.main === module) {
  for (const group of lab.catalog) for (const a of group.activities) {
    const {controls} = lab.view(lab.create(a.id));
    const variants = [...settings(controls)];
    test(group.number+' '+a.title+' · '+variants.length+' 组参数，错因、失效、修复与复测', () => {
      assert.ok(variants.length >= 2);
      const outcomes = new Set();
      for (const config of variants) {
        const {normal,bad,answers} = run(a.id,config);
        outcomes.add(JSON.stringify([normal,bad,answers]));
      }
      assert.ok(outcomes.size >= 2, '调参后现象和判题完全不变');
    });
  }
}
module.exports = {inspect, run, settings};
