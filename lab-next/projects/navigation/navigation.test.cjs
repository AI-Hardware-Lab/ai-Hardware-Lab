'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const page = path.join(__dirname, 'index.html');
const html = fs.readFileSync(page, 'utf8');
const links = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)].map(match => match[1]);
const directory = '../../directory/index.html#ch6';
const routes = ['lab', 'map', 'c2', 'd1'];

test('离线过渡页只提供约定的相对入口，不加载脚本或外部资源', () => {
  assert.deepEqual(links, [directory, ...routes.map(route => `../index.html#${route}`)]);
  assert.doesNotMatch(html, /<(?:script|link|iframe|img|object|embed|base)\b|\bsrc\s*=|@import\b|\burl\s*\(/i);
});

test('首版与改版的学习路线分开，明确仿真边界', () => {
  assert.match(html, /首版 · 先传回电压/);
  assert.match(html, /改版 · 输入换成 4～20 mA/);
  assert.match(html, /4、20 mA 校准，保留 12、16 mA 独立验证/);
  assert.match(html, /不必先做 RS-485/);
  assert.match(html, /不代表实板验收/);
});

if (process.env.PULSE_NAV_INTEGRATED === '1') {
  // 组合验收必须具备两个候选页面；缺任何一侧即失败，不能当作通过。
  test('组合快照中第六章与工程库入口真实存在', () => {
    const course = fs.readFileSync(path.resolve(__dirname, '../../directory/index.html'), 'utf8');
    const library = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
    assert.match(course, /\bid="ch6"/);
    for (const route of ['map', 'lab']) assert.match(library, new RegExp(`\\bid="${route}"`));
    // c2/d1 是工程库的路由，不是静态元素 id；实际跳转另做浏览器验证。
    assert.match(library, /location\.hash/);
    for (const route of ['c2', 'd1']) assert.match(library, new RegExp(`['"]${route}['"]`));
  });
}
