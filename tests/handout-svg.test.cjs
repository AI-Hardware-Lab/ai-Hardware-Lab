'use strict';
// 讲义 SVG 插图结构检查：离线读取 sirius/content 下的 SVG，核对画布、文字说明与 ID 引用。
// 只依据标记中可直接确认的结构，不判断图意、配色或可读性（由天狼人工复核）。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'sirius', 'content');
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function decodeEntities(text) {
  return String(text).replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (all, name) => {
    if (name === 'amp') return '&';
    if (name === 'lt') return '<';
    if (name === 'gt') return '>';
    if (name === 'quot') return '"';
    if (name === 'apos') return "'";
    const code = name[1] === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

// 屏蔽注释、CDATA、处理指令和 DOCTYPE，保留换行以维持行号。
function maskMarkup(source) {
  const blank = match => match.replace(/[^\n\r]/g, ' ');
  return String(source)
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, blank)
    .replace(/<\?[\s\S]*?\?>/g, blank)
    .replace(/<!DOCTYPE[^>]*>/gi, blank);
}

function parseAttributes(raw, line, issues) {
  const attrs = Object.create(null);
  const pattern = /([^\s=/>'"]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match;
  while ((match = pattern.exec(raw))) {
    const name = match[1];
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    if (Object.prototype.hasOwnProperty.call(attrs, name)) {
      issues.push({line, message: `属性 ${name} 重复`});
    }
    attrs[name] = decodeEntities(value);
  }
  return attrs;
}

function parseSvg(source) {
  const xml = maskMarkup(source);
  const elements = [];
  const issues = [];
  const stack = [];
  const lineAt = index => {
    let line = 1;
    for (let i = 0; i < index; i++) if (xml.charCodeAt(i) === 10) line++;
    return line;
  };
  const pushText = raw => {
    if (!raw) return;
    const text = decodeEntities(raw);
    for (const frame of stack) frame.element.text += text;
  };
  let pos = 0;
  while (pos < xml.length) {
    const lt = xml.indexOf('<', pos);
    if (lt === -1) {
      pushText(xml.slice(pos));
      break;
    }
    if (lt > pos) pushText(xml.slice(pos, lt));
    let end = lt + 1;
    let quote = null;
    for (; end < xml.length; end++) {
      const ch = xml[end];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '>') break;
    }
    const line = lineAt(lt);
    if (end >= xml.length) {
      issues.push({line, message: '标签没有在文件结束前闭合'});
      break;
    }
    const raw = xml.slice(lt + 1, end);
    if (raw.startsWith('/')) {
      const name = raw.slice(1).trim();
      const top = stack[stack.length - 1];
      if (!top) {
        issues.push({line, message: `多余的结束标签 </${name}>`});
      } else if (top.name !== name) {
        issues.push({line, message: `结束标签 </${name}> 与 <${top.name}> 不匹配`});
        const match = stack.map(frame => frame.name).lastIndexOf(name);
        if (match !== -1) stack.length = match;
      } else {
        stack.pop();
      }
    } else if (!raw.startsWith('!') && !raw.startsWith('?')) {
      const selfClosing = /\/\s*$/.test(raw);
      const body = selfClosing ? raw.replace(/\/\s*$/, '') : raw;
      const match = /^([^\s/>]+)([\s\S]*)$/.exec(body);
      if (!match) {
        issues.push({line, message: '无法识别的标签'});
      } else {
        const name = match[1];
        const attrs = parseAttributes(match[2], line, issues);
        const element = {name, attrs, line, depth: stack.length, text: ''};
        elements.push(element);
        if (!selfClosing) stack.push({name, element});
      }
    }
    pos = end + 1;
  }
  for (const frame of stack) {
    issues.push({line: frame.element.line, message: `<${frame.name}> 缺少结束标签`});
  }
  return {elements, issues};
}

// 返回错误列表；每条错误都包含文件名和具体字段。
function checkSvg(source, file = '<内存>') {
  const label = file || '<内存>';
  const errors = [];
  const parsed = parseSvg(source);
  for (const issue of parsed.issues) errors.push(`${label}: 第 ${issue.line} 行 ${issue.message}`);

  const root = parsed.elements[0];
  if (!root || root.name !== 'svg') {
    errors.push(`${label}: 根元素必须是 <svg>${root ? `（当前为 <${root.name}>）` : ''}`);
    return errors;
  }
  for (const el of parsed.elements) {
    if (el !== root && el.depth === 0) {
      errors.push(`${label}: 第 ${el.line} 行出现多个根元素 <${el.name}>`);
    }
  }

  // viewBox：4 个有限数，横纵坐标允许为 0 或负数，宽高必须大于 0。
  const viewBox = root.attrs.viewBox;
  if (viewBox === undefined) {
    errors.push(`${label}: 根元素缺少 viewBox`);
  } else {
    const parts = viewBox.trim() === '' ? [] : viewBox.trim().split(/[\s,]+/);
    if (parts.length !== 4 || !parts.every(part => NUMBER.test(part) && Number.isFinite(Number(part)))) {
      errors.push(`${label}: viewBox 必须是 4 个有限数字（当前 "${viewBox}"）`);
    } else {
      const width = Number(parts[2]);
      const height = Number(parts[3]);
      if (!(width > 0) || !(height > 0)) {
        errors.push(`${label}: viewBox 宽高必须大于 0（当前 "${viewBox}"）`);
      }
    }
  }

  // 画布尺寸：根元素的 width 与 height 必须存在且为大于 0 的有限数。
  for (const dim of ['width', 'height']) {
    const raw = root.attrs[dim];
    if (raw === undefined || raw.trim() === '') {
      errors.push(`${label}: 根元素缺少 ${dim} 画布尺寸`);
      continue;
    }
    const match = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(px)?$/.exec(raw.trim());
    const value = match ? Number(match[1]) : NaN;
    if (!match || !Number.isFinite(value) || !(value > 0)) {
      errors.push(`${label}: 根元素 ${dim} 必须是大于 0 的有限数（当前 "${raw}"）`);
    }
  }

  if (root.attrs.role !== 'img') {
    const current = root.attrs.role === undefined ? '缺失' : `"${root.attrs.role}"`;
    errors.push(`${label}: 根元素 role 必须为 "img"（当前 ${current}）`);
  }

  const textOf = el => el.text.replace(/\s+/g, ' ').trim();
  const titles = parsed.elements.filter(el => el.name === 'title');
  if (titles.length === 0) errors.push(`${label}: 缺少 <title> 标题`);
  else if (!titles.some(el => textOf(el))) errors.push(`${label}: <title> 标题文字不能为空`);
  const descs = parsed.elements.filter(el => el.name === 'desc');
  if (descs.length === 0) errors.push(`${label}: 缺少 <desc> 描述`);
  else if (!descs.some(el => textOf(el))) errors.push(`${label}: <desc> 描述文字不能为空`);

  // 本文件范围内的 ID：空 ID 和重复 ID 都会报错；不同文件可复用同名 ID。
  const idElements = new Map();
  for (const el of parsed.elements) {
    if (!Object.prototype.hasOwnProperty.call(el.attrs, 'id')) continue;
    const id = el.attrs.id;
    if (id.trim() === '') {
      errors.push(`${label}: 第 ${el.line} 行 <${el.name}> 的 id 不能为空`);
      continue;
    }
    if (!idElements.has(id)) idElements.set(id, []);
    idElements.get(id).push(el);
  }
  for (const [id, list] of idElements) {
    if (list.length > 1) {
      errors.push(`${label}: 重复的 id "${id}"（第 ${list.map(el => el.line).join('、')} 行）`);
    }
  }

  const checkTokenList = (attr, required) => {
    const raw = root.attrs[attr];
    if (raw === undefined) {
      if (required) errors.push(`${label}: 根元素缺少 ${attr}`);
      return;
    }
    const tokens = raw.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      errors.push(`${label}: 根元素 ${attr} 不能为空`);
      return;
    }
    for (const token of tokens) {
      const list = idElements.get(token);
      if (!list) {
        errors.push(`${label}: ${attr} 引用了不存在的 id "${token}"`);
      } else if (list.length > 1) {
        errors.push(`${label}: ${attr} 引用的 id "${token}" 在本文件不唯一`);
      } else if (!textOf(list[0])) {
        errors.push(`${label}: ${attr} 引用的 #${token}（<${list[0].name}>）文字为空`);
      }
    }
  };
  checkTokenList('aria-labelledby', true);
  checkTokenList('aria-describedby', false);

  // 其余本文件内的片段引用：href="#id"、xlink:href="#id"、url(#id)。
  const checkRef = (id, where) => {
    const list = idElements.get(id);
    if (!list) errors.push(`${label}: ${where} 引用了不存在的 id "#${id}"`);
    else if (list.length > 1) errors.push(`${label}: ${where} 引用的 id "#${id}" 在本文件不唯一`);
  };
  const urlPattern = /url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/gi;
  for (const el of parsed.elements) {
    for (const [attr, value] of Object.entries(el.attrs)) {
      const where = `第 ${el.line} 行 <${el.name}> 的 ${attr}`;
      if (attr === 'href' || attr === 'xlink:href') {
        const target = value.trim();
        if (target.startsWith('#')) {
          const id = target.slice(1);
          if (id === '') errors.push(`${label}: ${where} 的片段引用不能为空`);
          else checkRef(id, where);
        }
      }
      urlPattern.lastIndex = 0;
      let match;
      while ((match = urlPattern.exec(value))) {
        const id = match[2];
        if (id === '') errors.push(`${label}: ${where} 的 url() 引用不能为空`);
        else checkRef(id, where);
      }
    }
  }
  return errors;
}

// 自动枚举目录下的 SVG（含子目录），以后新增的插图无需改测试清单。
function findSvgFiles(dir = CONTENT_DIR) {
  const found = [];
  if (!fs.existsSync(dir)) return found;
  const walk = current => {
    const entries = fs.readdirSync(current, {withFileTypes: true});
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.svg') found.push(full);
    }
  };
  walk(dir);
  return found.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function repoRelative(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

module.exports = {checkSvg, findSvgFiles};

// 没有任何硬编码的张数或文件名：每次运行都从 sirius/content 重新发现 SVG。
test('sirius/content 的 SVG 插图自动发现并全部通过结构检查', async t => {
  const files = findSvgFiles(CONTENT_DIR);
  assert.ok(files.length > 0, `未在 ${repoRelative(CONTENT_DIR)} 发现 SVG 插图`);
  for (const file of files) {
    const rel = repoRelative(file);
    await t.test(rel, () => {
      const errors = checkSvg(fs.readFileSync(file, 'utf8'), rel);
      assert.deepEqual(errors, [], `${rel} 未通过 SVG 结构检查：\n${errors.join('\n')}`);
    });
  }
});

const MINIMAL_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180" role="img" aria-labelledby="fig-title fig-desc">',
  '  <title id="fig-title">分压测量示意</title>',
  '  <desc id="fig-desc">R1 与 R2 串联，测量中点对地电压。</desc>',
  '  <rect width="320" height="180" fill="#ffffff"/>',
  '</svg>'
].join('\n');

function expectError(source, pattern, file = '示例/坏图.svg') {
  const errors = checkSvg(source, file);
  assert.ok(
    errors.some(error => error.includes(file) && pattern.test(error)),
    `预期检出 ${pattern}，实际：\n${errors.join('\n') || '（无错误）'}`
  );
  return errors;
}

test('内存中的最小正确 SVG 通过检查，坐标可以为 0 或负数', () => {
  assert.deepEqual(checkSvg(MINIMAL_SVG, '内存/最小.svg'), []);
  const shifted = MINIMAL_SVG.replace('viewBox="0 0 320 180"', 'viewBox="0 0 320.5 180"');
  assert.deepEqual(checkSvg(shifted, '内存/坐标.svg'), []);
  const offset = MINIMAL_SVG.replace('viewBox="0 0 320 180"', 'viewBox="-10 -5 320 180"');
  assert.deepEqual(checkSvg(offset, '内存/偏移.svg'), []);
  const pxSize = MINIMAL_SVG.replace('width="320"', 'width="320px"');
  assert.deepEqual(checkSvg(pxSize, '内存/像素.svg'), []);
});

test('viewBox 宽高为 0、非有限数或数量不对会被检出', () => {
  for (const viewBox of ['0 0 0 180', '0 0 320 0', '0 0 NaN 180', '0 0 320 Infinity', '0 0 320', '0 0 320 180 1', '', '0,0,320,x']) {
    const source = MINIMAL_SVG.replace('viewBox="0 0 320 180"', `viewBox="${viewBox}"`);
    expectError(source, /viewBox/);
  }
  expectError(MINIMAL_SVG.replace(' viewBox="0 0 320 180"', ''), /viewBox/);
});

test('画布宽高必须存在且为大于 0 的有限数', () => {
  for (const value of ['0', '-320', 'NaN', '100%', '']) {
    expectError(MINIMAL_SVG.replace('width="320"', `width="${value}"`), /width/);
  }
  for (const value of ['0', '-180', 'Infinity', 'auto', '']) {
    expectError(MINIMAL_SVG.replace('height="180"', `height="${value}"`), /height/);
  }
  expectError(MINIMAL_SVG.replace(' width="320"', ''), /width/);
  expectError(MINIMAL_SVG.replace(' height="180"', ''), /height/);
});

test('标题、描述为空或缺失会被检出', () => {
  expectError(MINIMAL_SVG.replace('>分压测量示意<', '>   <'), /<title>/);
  expectError(MINIMAL_SVG.replace(/<title[^>]*>.*<\/title>/, '<title id="fig-title"/>'), /<title>/);
  expectError(MINIMAL_SVG.replace(/<title[^>]*>.*<\/title>\n?/, ''), /<title>/);
  expectError(MINIMAL_SVG.replace('>R1 与 R2 串联，测量中点对地电压。<', '>\n  <'), /<desc>/);
  expectError(MINIMAL_SVG.replace(/<desc[^>]*>.*<\/desc>/, '<desc id="fig-desc"></desc>'), /<desc>/);
  expectError(MINIMAL_SVG.replace(/<desc[^>]*>.*<\/desc>\n?/, ''), /<desc>/);
});

test('role="img" 与 aria-labelledby 缺失或写错会被检出', () => {
  expectError(MINIMAL_SVG.replace(' role="img"', ''), /role/);
  expectError(MINIMAL_SVG.replace('role="img"', 'role="presentation"'), /role/);
  expectError(MINIMAL_SVG.replace(' aria-labelledby="fig-title fig-desc"', ''), /aria-labelledby/);
  expectError(MINIMAL_SVG.replace('aria-labelledby="fig-title fig-desc"', 'aria-labelledby=""'), /aria-labelledby/);
  expectError(MINIMAL_SVG.replace('aria-labelledby="fig-title fig-desc"', 'aria-labelledby="fig-title ghost"'), /aria-labelledby.*ghost/);
});

test('可选的 aria-describedby 存在时必须能解析到非空文字', () => {
  const withDescribedBy = MINIMAL_SVG.replace('role="img"', 'role="img" aria-describedby="fig-desc"');
  assert.deepEqual(checkSvg(withDescribedBy, '内存/带说明.svg'), []);
  expectError(MINIMAL_SVG.replace('role="img"', 'role="img" aria-describedby="ghost"'), /aria-describedby.*ghost/);
  expectError(MINIMAL_SVG.replace('role="img"', 'role="img" aria-describedby=""'), /aria-describedby/);
});

test('重复 ID 与失效的 ID 引用会被检出', () => {
  const duplicate = MINIMAL_SVG.replace('<rect ', '<rect id="fig-title" ');
  expectError(duplicate, /重复的 id "fig-title"/);
  expectError(MINIMAL_SVG.replace('<rect ', '<rect id=""/>'), /id 不能为空/);

  const brokenUrl = MINIMAL_SVG.replace('<rect ', '<defs><marker id="arrow"/></defs><rect marker-end="url(#missing)" ');
  const urlErrors = expectError(brokenUrl, /marker-end/);
  assert.ok(urlErrors.some(error => error.includes('marker-end') && error.includes('"#missing"')), urlErrors.join('\n'));
  expectError(MINIMAL_SVG.replace('<rect ', '<use href="#missing" '), /href/);

  const validRefs = MINIMAL_SVG.replace(
    '<rect ',
    '<defs><marker id="arrow" markerWidth="7" markerHeight="7"><path d="M0 0L6 3.5L0 7Z"/></marker></defs><rect marker-end="url(#arrow)" '
  );
  assert.deepEqual(checkSvg(validRefs, '内存/有效引用.svg'), []);
});

test('不同插图可以复用相同 ID，唯一性只在单个文件内检查', () => {
  const second = MINIMAL_SVG.replace('分压测量示意', '另一张插图');
  assert.deepEqual(checkSvg(MINIMAL_SVG, '内存/甲.svg'), []);
  assert.deepEqual(checkSvg(second, '内存/乙.svg'), []);
});

test('根元素不是 svg 时会被检出', () => {
  expectError('<div viewBox="0 0 10 10"></div>', /根元素必须是 <svg>/);
});

test('以后新增的 SVG 会自动进入检查范围', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'handout-svg-'));
  try {
    fs.mkdirSync(path.join(temp, 'nested'));
    fs.writeFileSync(path.join(temp, '新增-好.svg'), MINIMAL_SVG);
    fs.writeFileSync(path.join(temp, 'nested', '新增-坏.svg'), MINIMAL_SVG.replace('width="320"', 'width="0"'));
    fs.writeFileSync(path.join(temp, '说明.md'), '# 不是插图');
    const found = findSvgFiles(temp).map(file => path.relative(temp, file).split(path.sep).join('/')).sort();
    assert.deepEqual(found, ['nested/新增-坏.svg', '新增-好.svg']);
    const good = checkSvg(fs.readFileSync(path.join(temp, '新增-好.svg'), 'utf8'), '新增-好.svg');
    assert.deepEqual(good, []);
    const bad = checkSvg(fs.readFileSync(path.join(temp, 'nested', '新增-坏.svg'), 'utf8'), 'nested/新增-坏.svg');
    assert.ok(bad.some(error => error.includes('nested/新增-坏.svg') && error.includes('width')), bad.join('\n'));
  } finally {
    fs.rmSync(temp, {recursive: true, force: true});
  }
});
