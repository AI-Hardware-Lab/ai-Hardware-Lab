'use strict';
const fs = require('node:fs');
const path = require('node:path');

// The course and simulator also build without the optional teaching pack.
module.exports = function learningSteps(folder = path.join(__dirname, '../sirius/content')) {
  const file = path.join(folder, 'learning-steps.json');
  if (!fs.existsSync(file)) return {units: [], examples: []};
  const data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const fail = field => { throw Error('learning-steps.json 字段无效 · ' + field); };
  const text = (row, key) => {
    if (typeof row[key] !== 'string' || !row[key].trim()) fail(key);
    return row[key].trim();
  };
  if (!Array.isArray(data?.units) || !Array.isArray(data.examples)) fail('units / examples');
  const starts = new Set();
  const units = data.units.map(row => {
    const start = row?.start;
    if (!Number.isInteger(start) || start < 1 || start > 109 || (start - 1) % 12 || starts.has(start)) fail('start');
    starts.add(start);
    return {start, goal: text(row, 'goal')};
  });
  const seen = new Set();
  const examples = data.examples.map(row => {
    const lesson = row?.lesson;
    if (!Number.isInteger(lesson) || lesson < 1 || lesson > 120 || lesson === 59 || lesson === 60) fail('lesson');
    const part = text(row, 'part');
    const key = lesson + '/' + part;
    if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,11}$/.test(part) || seen.has(key)) fail(key);
    seen.add(key);
    return {lesson, part, predict: text(row, 'predict'), measure: text(row, 'measure'), review: text(row, 'review')};
  });
  return {units, examples};
};
