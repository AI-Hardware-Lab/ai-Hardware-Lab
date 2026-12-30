'use strict';
// 文档本地链接与配图路径离线检查（A-LINK-01 / VEGA）。
// 检查范围：仓库根目录的 Markdown 文件，外加 docs/guide.md 与 sirius/content/README.md。
// 只检查行内链接 [文字](路径) 与行内图片 ![说明](路径)；跳过外部网址、纯锚点、代码示例、
// HTML 注释与引用式链接（引用式链接由 #15 的课程索引检查负责）。
// 全程只读且离线：只读取文档内容与文件存在性，不修改文档，也从不发起网络请求。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');

const ROOT = path.resolve(__dirname, '..');
const EXTRA_DOCS = ['docs/guide.md', 'sirius/content/README.md'];

function toPosix(value) {
  return String(value).replace(/\\/g, '/');
}

function normalizeRel(value) {
  return toPosix(value).replace(/^(?:\.\/)+/, '');
}

// 根目录 Markdown（不含子目录内的 .md，也不把同名目录误当文件）加上两篇指定文档，去重排序。
function collectDocPaths(rootDir, fsApi = fs) {
  const found = new Set();
  for (const entry of fsApi.readdirSync(rootDir, {withFileTypes: true})) {
    if (!entry.isDirectory() && entry.name.toLowerCase().endsWith('.md')) {
      found.add(normalizeRel(entry.name));
    }
  }
  for (const rel of EXTRA_DOCS) {
    try {
      if (fsApi.statSync(path.join(rootDir, ...rel.split('/'))).isFile()) found.add(rel);
    } catch {
      // 指定文档不存在时不凭空报「文档读取失败」；其目标是否失效由引用它的文档负责报告。
    }
  }
  return Array.from(found).sort();
}

function maskRange(chars, start, end) {
  for (let i = start; i < end; i++) {
    if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
  }
}

// 用空格替换非链接内容，保留换行与总长度，使后续在 masked 上定位、从原文 slice 仍一一对应。
// 屏蔽顺序：围栏代码块 -> HTML 注释 -> 行内代码 -> 行首缩进代码行（围栏外的 4 空格或 Tab 缩进）。
function maskNonLinkContent(source) {
  const chars = source.split('');
  const lineRe = /[^\n]*(?:\n|$)/g;
  let offset = 0;
  let match;
  let fence = null;
  while ((match = lineRe.exec(source)) && match[0] !== '') {
    const rawLine = match[0];
    const line = rawLine.replace(/\r?\n$/, '');
    if (!fence) {
      const open = /^ {0,3}(`{3,}|~{3,})/.exec(line);
      if (open) {
        fence = {ch: open[1][0], size: open[1].length, start: offset, end: offset + rawLine.length};
      }
    } else {
      fence.end = offset + rawLine.length;
      const closeRe = fence.ch === '`' ? /^ {0,3}(`+)[ \t]*$/ : /^ {0,3}(~+)[ \t]*$/;
      const close = closeRe.exec(line);
      if (close && close[1].length >= fence.size) {
        maskRange(chars, fence.start, fence.end);
        fence = null;
      }
    }
    offset += rawLine.length;
  }
  if (fence) maskRange(chars, fence.start, source.length);

  const commentRe = /<!--[\s\S]*?(?:-->|$)/g;
  let cm;
  while ((cm = commentRe.exec(chars.join('')))) {
    maskRange(chars, cm.index, cm.index + cm[0].length);
  }

  let i = 0;
  while (i < source.length) {
    if (chars[i] !== '`') {
      i++;
      continue;
    }
    let j = i;
    while (j < source.length && chars[j] === '`') j++;
    const size = j - i;
    let k = j;
    let closeEnd = -1;
    while (k < source.length) {
      if (chars[k] !== '`') {
        k++;
        continue;
      }
      let m = k;
      while (m < source.length && chars[m] === '`') m++;
      if (m - k === size) {
        closeEnd = m;
        break;
      }
      k = m;
    }
    if (closeEnd !== -1) {
      maskRange(chars, i, closeEnd);
      i = closeEnd;
    } else {
      i = j;
    }
  }

  offset = 0;
  let prevBlank = true;
  let inIndentCode = false;
  for (const rawLine of source.split(/(?<=\n)/)) {
    const bare = rawLine.replace(/\r?\n$/, '');
    if (/^(?: {4}|\t)/.test(bare) && (prevBlank || inIndentCode)) {
      maskRange(chars, offset, offset + rawLine.length);
      inIndentCode = true;
      prevBlank = true;
    } else if (bare.trim() === '') {
      inIndentCode = false;
      prevBlank = true;
    } else {
      // 段落未空行隔开时的 4 空格缩进属于正文续行，不能当成代码块屏蔽。
      inIndentCode = false;
      prevBlank = false;
    }
    offset += rawLine.length;
  }
  return chars.join('');
}

function isEscaped(text, index) {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) backslashes++;
  return backslashes % 2 === 1;
}

function buildLineLookup(source) {
  const starts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return index => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >>> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

// 从 (...) 内原文中取出目标路径，兼容 <路径> 包裹与可选标题（"..." / '...' / (...)）。
function parseDestination(innerRaw) {
  const trimmed = String(innerRaw).trim();
  if (trimmed === '') return '';
  if (trimmed.startsWith('<')) {
    for (let i = 1; i < trimmed.length; i++) {
      if (trimmed[i] === '\\') {
        i++;
        continue;
      }
      if (trimmed[i] === '>') return trimmed.slice(1, i);
    }
    return trimmed.slice(1);
  }
  const withTitle = /^([\s\S]*?)\s+(?:"[^"]*"|'[^']*'|\([^()]*\))\s*$/.exec(trimmed);
  return withTitle ? withTitle[1] : trimmed;
}

// 提取行内链接与图片（按出现位置排序）。
// 引用式 [文字][id]、[文字][]、[文字] 与定义行 [id]: 目标 的 "]" 后不是 "("，自然被跳过。
// 嵌套写法 [![图](a.png)](b.md) 会同时得到内层图片与外层链接两项，分别检查各自目标。
function extractLinks(source) {
  const text = String(source);
  const masked = maskNonLinkContent(text);
  const lineAt = buildLineLookup(text);
  const links = [];
  const stack = [];

  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '[') {
      const isImg = i > 0 && masked[i - 1] === '!' && !isEscaped(masked, i - 1);
      stack.push({start: isImg ? i - 1 : i, image: isImg});
      continue;
    }
    if (ch !== ']') continue;
    const frame = stack.pop();
    if (!frame) continue;

    let p = i + 1;
    while (p < masked.length && (masked[p] === ' ' || masked[p] === '\t')) p++;
    if (masked[p] !== '(') continue;

    let depth = 0;
    let angle = false;
    let q = p;
    for (; q < masked.length; q++) {
      const c = masked[q];
      if (c === '\\') {
        q++;
        continue;
      }
      if (angle) {
        if (c === '>' || c === '\n') angle = false;
        continue;
      }
      if (c === '<') {
        angle = true;
        continue;
      }
      if (c === '(') depth++;
      else if (c === ')') {
        depth--;
        if (depth === 0) break;
      }
    }
    if (depth !== 0 || q >= masked.length) continue;

    links.push({
      image: frame.image,
      url: parseDestination(text.slice(p + 1, q)),
      raw: text.slice(frame.start, q + 1),
      line: lineAt(frame.start),
      index: frame.start
    });
  }
  return links.sort((a, b) => a.index - b.index);
}

// 分类无需检查本地文件的链接：空目标、纯锚点、协议相对网址、外部网址或其他协议（mailto: 等）。
// Windows 盘符（如 C:\a 或 C:/a）故意不当作协议跳过，而进入后续越界检查并拒绝。
function classifySkip(url) {
  const t = String(url).trim();
  if (t === '') return {category: 'anchor', reason: '空目标指向当前文档'};
  if (t.startsWith('#')) return {category: 'anchor', reason: '纯页内锚点'};
  if (t.startsWith('//')) return {category: 'external', reason: '协议相对外部网址'};
  if (!/^[a-zA-Z]:/.test(t) && /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(t)) {
    return {category: 'external', reason: '外部网址或带协议的链接'};
  }
  return null;
}

// 去掉未转义的 #锚点 与 ?查询 后缀，还原 Markdown 反斜杠转义与 URL 百分号编码，并统一为 POSIX 分隔符。
function decodeLinkPath(url) {
  const trimmed = String(url).trim();
  let cut = trimmed.length;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\') {
      i++;
      continue;
    }
    if (trimmed[i] === '#' || trimmed[i] === '?') {
      cut = i;
      break;
    }
  }
  const pathRaw = trimmed.slice(0, cut);
  const unescaped = pathRaw.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~])/g, '$1');
  try {
    const decoded = decodeURIComponent(unescaped);
    return {ok: true, path: toPosix(decoded)};
  } catch {
    return {ok: false, error: `URL 编码无效，无法解码路径 "${pathRaw}"`};
  }
}

// 按路径段逐级解析，严格拒绝越过仓库根目录：一旦某次 ".." 弹出仓库根就立即判越界。
// 返回 { ok: true, relTarget }（relTarget 为仓库内 POSIX 相对路径，指向仓库根时为 ''）或 { ok: false, error }。
function resolveInRepo(docRel, url) {
  const decoded = decodeLinkPath(url);
  if (!decoded.ok) return {ok: false, error: decoded.error};
  const targetPath = decoded.path;
  if (targetPath.trim() === '') return {ok: false, skip: {category: 'anchor', reason: '去掉锚点或查询后指向当前文档'}};
  if (targetPath.startsWith('/') || /^[a-zA-Z]:/.test(targetPath) || targetPath === '~' || targetPath.startsWith('~/')) {
    return {
      ok: false,
      error: `路径越界：目标 "${targetPath}" 是绝对路径、盘符路径、网络路径或主目录路径，不允许指向仓库外`
    };
  }

  const cleanDoc = normalizeRel(docRel);
  const docDir = cleanDoc.includes('/') ? cleanDoc.slice(0, cleanDoc.lastIndexOf('/')) : '';
  const segments = docDir === '' ? [] : docDir.split('/');

  for (const seg of targetPath.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (segments.length === 0) {
        return {ok: false, error: `路径越界：目标 "${targetPath}" 中的 ".." 超出仓库根目录`};
      }
      segments.pop();
    } else {
      segments.push(seg);
    }
  }
  return {ok: true, relTarget: segments.join('/')};
}

// 构造目标探测器：优先用 options.files 模拟文件列表（目录项以 "/" 结尾，或按文件路径自动推断父目录）；
// 未给 files 时读取真实文件系统（可用 options.fsApi 包装以核对只读性）。两种模式都核对路径大小写。
function makeTargetProbe(rootDir, options = {}) {
  if (options.files) {
    const files = Array.from(options.files, entry => normalizeRel(entry).replace(/\/+$/, '/'));
    const fileSet = new Set(files.filter(entry => !entry.endsWith('/')));
    const dirSet = new Set(['', ...files.filter(entry => entry.endsWith('/')).map(entry => entry.slice(0, -1))]);
    for (const file of fileSet) {
      let dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : '';
      while (true) {
        dirSet.add(dir);
        if (dir === '') break;
        dir = dir.includes('/') ? dir.slice(0, dir.lastIndexOf('/')) : '';
      }
    }
    const lowerMap = new Map();
    for (const item of [...fileSet, ...dirSet]) {
      const key = item.toLowerCase();
      if (!lowerMap.has(key)) lowerMap.set(key, []);
      lowerMap.get(key).push(item);
    }
    return relTarget => {
      if (fileSet.has(relTarget)) return {exists: true, isDirectory: false};
      if (dirSet.has(relTarget)) return {exists: true, isDirectory: true};
      const near = lowerMap.get(relTarget.toLowerCase()) || [];
      const hit = near.find(item => fileSet.has(item)) || near[0];
      if (hit !== undefined) {
        return {exists: true, isDirectory: dirSet.has(hit) && !fileSet.has(hit), caseMismatch: hit};
      }
      return {exists: false};
    };
  }

  const fsApi = options.fsApi || fs;
  const rootAbs = path.resolve(rootDir);
  const dirCache = new Map();
  const listDir = dir => {
    if (!dirCache.has(dir)) {
      try {
        dirCache.set(dir, fsApi.readdirSync(dir));
      } catch {
        dirCache.set(dir, null);
      }
    }
    return dirCache.get(dir);
  };

  return relTarget => {
    const segments = relTarget === '' ? [] : relTarget.split('/');
    const actual = [];
    let caseMismatch = null;
    for (const segment of segments) {
      const current = path.join(rootAbs, ...actual);
      const names = listDir(current);
      if (!names) return {exists: false};
      if (names.includes(segment)) {
        actual.push(segment);
      } else {
        const candidate = names.find(name => name.toLowerCase() === segment.toLowerCase());
        if (candidate === undefined) return {exists: false};
        if (!caseMismatch) caseMismatch = [...actual, candidate].join('/');
        actual.push(candidate);
      }
    }
    const actualAbs = path.join(rootAbs, ...actual);
    let stat;
    try {
      stat = fsApi.statSync(actualAbs);
    } catch {
      return {exists: false};
    }
    const actualRel = actual.join('/');
    if (!caseMismatch && actualRel !== relTarget) caseMismatch = actualRel;
    return {exists: true, isDirectory: stat.isDirectory(), caseMismatch};
  };
}

function formatError(docRel, item, reason) {
  const kind = item.image ? '图片' : '链接';
  return `${docRel}:${item.line} ${kind}检查失败：原链接 "${item.url}"（原文 ${item.raw}）— ${reason}`;
}

// 检查单篇内存文档内容，返回 { errors, checked, skipped }，从不修改 content。
function checkMarkdown(docPath, content, options = {}) {
  const rootDir = options.rootDir || ROOT;
  const docRel = normalizeRel(docPath);
  const probe = makeTargetProbe(rootDir, options);
  const links = extractLinks(content);
  const errors = [];
  const checked = [];
  const skipped = [];

  for (const item of links) {
    const skip = classifySkip(item.url);
    if (skip) {
      skipped.push({url: item.url, line: item.line, category: skip.category, reason: skip.reason});
      continue;
    }
    const resolved = resolveInRepo(docRel, item.url);
    if (resolved.skip) {
      skipped.push({url: item.url, line: item.line, ...resolved.skip});
      continue;
    }
    if (!resolved.ok) {
      errors.push(formatError(docRel, item, resolved.error));
      continue;
    }
    const target = probe(resolved.relTarget);
    if (!target.exists) {
      const where = resolved.relTarget || '.';
      errors.push(formatError(docRel, item, `目标文件不存在（按仓库内位置解析为 "${where}"）`));
      continue;
    }
    if (target.caseMismatch && target.caseMismatch !== resolved.relTarget) {
      errors.push(
        formatError(
          docRel,
          item,
          `路径大小写与实际文件名不一致（链接为 "${resolved.relTarget}"，实际为 "${target.caseMismatch}"）`
        )
      );
      continue;
    }
    if (item.image && target.isDirectory) {
      errors.push(formatError(docRel, item, `图片路径指向目录而非文件（"${resolved.relTarget}"）`));
      continue;
    }
    checked.push({url: item.url, line: item.line, image: item.image, relTarget: resolved.relTarget});
  }

  return {errors, checked, skipped};
}

// 检查范围内全部文档，返回 { docPaths, perDoc, errors, stats }。只调用读取类 fs 接口。
function checkRepositoryLinks(rootDir = ROOT, options = {}) {
  const fsApi = options.fsApi || fs;
  const docPaths = collectDocPaths(rootDir, fsApi);
  const perDoc = new Map();
  const errors = [];
  const stats = {
    documents: 0,
    localLinks: 0,
    images: 0,
    externalSkipped: 0,
    anchorSkipped: 0
  };

  for (const docRel of docPaths) {
    const absDoc = path.resolve(rootDir, ...docRel.split('/'));
    let content;
    try {
      content = fsApi.readFileSync(absDoc, 'utf8');
    } catch {
      const msg = `${docRel}: 文档读取失败：指定检查的文档不存在或无法读取`;
      errors.push(msg);
      perDoc.set(docRel, [msg]);
      continue;
    }
    const result = checkMarkdown(docRel, content, {rootDir, files: options.files, fsApi});
    perDoc.set(docRel, result.errors);
    errors.push(...result.errors);
    stats.documents++;
    stats.localLinks += result.checked.length;
    stats.images += result.checked.filter(item => item.image).length;
    for (const item of result.skipped) {
      if (item.category === 'external') stats.externalSkipped++;
      else if (item.category === 'anchor') stats.anchorSkipped++;
    }
  }

  return {docPaths, perDoc, errors, stats};
}

module.exports = {
  EXTRA_DOCS,
  collectDocPaths,
  extractLinks,
  checkMarkdown,
  checkRepositoryLinks
};

// ---------------------------------------------------------------------------
// 仓库实测：范围动态枚举，不把基线的 10 篇文档或 50 处本地引用写死在断言里。
// ---------------------------------------------------------------------------

test('仓库指定范围内 Markdown 的本地链接与配图全部通过，且检查过程只读不改文档', async t => {
  const result = checkRepositoryLinks(ROOT);
  const rootMd = fs
    .readdirSync(ROOT, {withFileTypes: true})
    .filter(entry => !entry.isDirectory() && entry.name.toLowerCase().endsWith('.md'))
    .map(entry => normalizeRel(entry.name));

  assert.ok(rootMd.length > 0, '仓库根目录应至少有一篇 Markdown 文档');
  for (const name of rootMd) assert.ok(result.docPaths.includes(name), `根目录文档 ${name} 未纳入检查`);
  for (const name of EXTRA_DOCS) assert.ok(result.docPaths.includes(name), `指定文档 ${name} 未纳入检查`);
  assert.equal(result.docPaths.length, new Set(rootMd.concat(EXTRA_DOCS)).size, '不应混入其他子目录文档');
  assert.ok(result.stats.localLinks > 0, '范围内应检查到本地行内链接或配图');

  const s = result.stats;
  t.diagnostic(
    `范围：文档 ${result.docPaths.length} 篇；本地行内引用共 ${s.localLinks} 处` +
      `（其中图片 ${s.images} 处、文档/其他链接 ${s.localLinks - s.images} 处）；` +
      `跳过外部网址 ${s.externalSkipped} 处、纯锚点/空目标 ${s.anchorSkipped} 处`
  );

  for (const docRel of result.docPaths) {
    await t.test(docRel, () => {
      const abs = path.join(ROOT, docRel);
      const beforeContent = fs.readFileSync(abs, 'utf8');
      const beforeMtime = fs.statSync(abs).mtimeMs;
      const single = checkMarkdown(docRel, beforeContent, {rootDir: ROOT});
      assert.deepEqual(single.errors, [], `${docRel} 存在失效链接/图片或越界路径`);
      assert.equal(fs.readFileSync(abs, 'utf8'), beforeContent, `${docRel} 内容不应改变`);
      assert.equal(fs.statSync(abs).mtimeMs, beforeMtime, `${docRel} 修改时间不应改变`);
    });
  }

  assert.deepEqual(result.errors, []);
});

// ---------------------------------------------------------------------------
// 内存小样例（模拟文件列表，不触碰真实仓库文档）
// ---------------------------------------------------------------------------

const SIM_FILES = [
  'README.md',
  'docs/guide.md',
  'docs/快速开始.md',
  'sirius/content/README.md',
  'sirius/content/40-专项实训.md',
  'sirius/content/01-移表对照.svg',
  'assets/img/电路 图.png',
  'assets/img/中文图.png',
  'shared.png'
];

test('模拟文件列表：中文路径、URL 编码、目录内 ../、查询与锚点后缀、标题与尖括号均正常通过', () => {
  const md = [
    '# 测试文档',
    '[上级 README](../README.md#安装说明)',
    '[指南目录 README](guide.md)',
    '[同目录中文](./快速开始.md)',
    '[跨目录 SVG](../sirius/content/01-移表对照.svg)',
    '[URL 编码中文图](../assets/img/%E4%B8%AD%E6%96%87%E5%9B%BE.png)',
    '[含空格编码图](../assets/img/%E7%94%B5%E8%B7%AF%20%E5%9B%BE.png)',
    '![直接中文图](../assets/img/中文图.png)',
    '![带查询参数与锚点](../shared.png?raw=1#top)',
    '[带标题的链接](../README.md "回到首页")',
    '[尖括号包裹](<../assets/img/电路 图.png>)',
    '[段落续行链接见下]',
    '    [缩进续行不算代码](../README.md)',
    '[![嵌套图](../shared.png)](../docs/guide.md)'
  ].join('\n');

  const result = checkMarkdown('docs/示例.md', md, {files: SIM_FILES});
  assert.deepEqual(result.errors, [], result.errors.join('\n'));
  assert.equal(result.checked.length, 13, '嵌套写法应检查内层 1 张图片和外层 1 条链接');
  assert.equal(result.checked.filter(item => item.image).length, 3);
});

test('模拟文件列表：缺失文档链接和缺失配图会被指出，并给出文档、行号、原链接与原因', () => {
  const md = [
    '[正常](README.md)',
    '第 2 行占位',
    '![缺失示意图](images/不存在-波形.png)',
    '[失效手册](docs/missing-guide.md#用法)'
  ].join('\n');

  const result = checkMarkdown('README.md', md, {files: SIM_FILES});
  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0], /^README\.md:3 图片检查失败/);
  assert.ok(result.errors[0].includes('images/不存在-波形.png'), result.errors[0]);
  assert.ok(result.errors[0].includes('目标文件不存在'), result.errors[0]);
  assert.match(result.errors[1], /^README\.md:4 链接检查失败/);
  assert.ok(result.errors[1].includes('docs/missing-guide.md#用法'), '应保留含锚点的原链接');
  assert.equal(result.checked.length, 1);
});

test('模拟文件列表：超出仓库的路径一律拒绝（含编码后的越界），但仓库内部的 ../ 不受影响', () => {
  const cases = [
    ['README.md', '[越界](../secret.txt)'],
    ['README.md', '[越界](../../secret.txt)'],
    ['docs/guide.md', '[越界](../../secret.txt)'],
    ['docs/guide.md', '[先下后上仍越界](../..%2f..%2fsecret.txt)'],
    ['docs/guide.md', '[编码越界](%2e%2e/%2e%2e/secret.txt)'],
    ['sirius/content/README.md', '[深目录越界](../../../../outside.md)'],
    ['README.md', '[绝对路径](/etc/passwd)'],
    ['README.md', '[盘符反斜杠](C:\\Users\\secret.txt)'],
    ['README.md', '[盘符正斜杠](D:/private/a.txt)'],
    ['README.md', '[盘符无斜杠](C:secret.txt)'],
    ['README.md', '[主目录](~/notes.md)'],
    ['README.md', '![越界图片](../outside.png)']
  ];
  for (const [doc, snippet] of cases) {
    const result = checkMarkdown(doc, snippet, {files: [...SIM_FILES, '../secret.txt']});
    assert.equal(result.errors.length, 1, `${snippet} 应被判越界，实际 ${JSON.stringify(result.errors)}`);
    assert.ok(result.errors[0].includes('路径越界'), result.errors[0]);
    assert.equal(result.checked.length, 0, `${snippet} 越界时不应再去仓库外探测存在性`);
  }

  for (const ok of [
    ['docs/guide.md', '[合法](../README.md)'],
    ['docs/guide.md', '[合法再回来](../sirius/../README.md)'],
    ['sirius/content/README.md', '[合法](../content/40-专项实训.md)']
  ]) {
    const result = checkMarkdown(ok[0], ok[1], {files: SIM_FILES});
    assert.deepEqual(result.errors, [], `${ok[1]} 不应误报：${result.errors.join('; ')}`);
  }
});

test('模拟文件列表：路径大小写不一致会被指出，防止在 Windows 通过却在 Linux 失效', () => {
  const bad = checkMarkdown('README.md', '[大小写](docs/GUIDE.md)', {files: SIM_FILES});
  assert.equal(bad.errors.length, 1);
  assert.ok(bad.errors[0].includes('大小写'), bad.errors[0]);

  const badImg = checkMarkdown('README.md', '![大小写](assets/img/%E4%B8%AD%E6%96%87%E5%9B%BE.PNG)', {
    files: SIM_FILES
  });
  assert.equal(badImg.errors.length, 1);
  assert.ok(badImg.errors[0].includes('大小写'), badImg.errors[0]);
});

test('外部网址、纯锚点、引用式链接、代码示例与注释全部跳过，且运行期间零网络请求', () => {
  const externalMd = [
    '[官网](https://example.com/docs/a.md)',
    '[图床](http://example.com/a.png)',
    '![协议相对图](//cdn.example.com/a.png)',
    '[邮箱](mailto:dev@example.com)',
    '[file 协议](file:///C:/demo/a.png)',
    '[纯锚点](#快速开始)',
    '[带查询锚点](#%E5%AE%89%E8%A3%85)',
    '空目标 []()',
    '[带标题锚点](#start "跳到开头")',
    '',
    '```markdown',
    '[代码块内缺文件](missing-in-fence.md)',
    '![代码块内缺图](missing-in-fence.png)',
    '```',
    '',
    '~~~md',
    '[波浪围栏](also-missing.md)',
    '~~~',
    '',
    '行内代码示例 `[行内](not-a-real-link.md)` 与 ``![双反引号](none.png)``。',
    '',
    '    [缩进代码示例](missing-indented.md)',
    '',
    '<!--',
    '[注释内示例](missing-in-comment.md)',
    '-->',
    '',
    '[选练入口][sel]',
    '[shortcut-ref]',
    '',
    '[sel]: docs/never-defined-as-inline.md',
    '[shortcut-ref]: docs/also-reference.md',
    '',
    '[真实链接](README.md)'
  ].join('\n');

  // 拦截所有常见网络出口；若检查器试图联网立即抛错并计数。
  let networkCalls = 0;
  const block = () => {
    networkCalls++;
    throw new Error('测试禁止网络请求');
  };
  const original = {
    fetch: globalThis.fetch,
    httpGet: http.get,
    httpRequest: http.request,
    httpsGet: https.get,
    httpsRequest: https.request,
    connect: net.Socket.prototype.connect
  };
  globalThis.fetch = block;
  http.get = block;
  http.request = block;
  https.get = block;
  https.request = block;
  net.Socket.prototype.connect = block;

  try {
    const result = checkMarkdown('README.md', externalMd, {files: SIM_FILES});
    assert.deepEqual(result.errors, [], result.errors.join('\n'));
    assert.equal(result.checked.length, 1, '只有最后的本地 README.md 需要检查');
    const externalCount = result.skipped.filter(item => item.category === 'external').length;
    assert.equal(externalCount, 5, 'https、http、协议相对、mailto、file 共 5 处应归为外部链接跳过');
    assert.equal(networkCalls, 0, '检查过程中不得发起任何网络请求');
  } finally {
    globalThis.fetch = original.fetch;
    http.get = original.httpGet;
    http.request = original.httpRequest;
    https.get = original.httpsGet;
    https.request = original.httpsRequest;
    net.Socket.prototype.connect = original.connect;
  }
});

test('URL 编码非法、图片指向目录、纯锚点后缀带文件时分别给出准确反馈', () => {
  const badEncoding = checkMarkdown('README.md', '[坏编码](assets/%E4%B8.md)', {files: SIM_FILES});
  assert.equal(badEncoding.errors.length, 1);
  assert.ok(badEncoding.errors[0].includes('URL 编码无效'), badEncoding.errors[0]);

  const imgDir = checkMarkdown('README.md', '![目录当图](assets/img)', {files: SIM_FILES});
  assert.equal(imgDir.errors.length, 1);
  assert.ok(imgDir.errors[0].includes('目录'), imgDir.errors[0]);

  const linkDir = checkMarkdown('README.md', '[目录链接](sirius/content)', {files: SIM_FILES});
  assert.deepEqual(linkDir.errors, [], '普通链接指向仓库内真实存在的目录不应误报');

  const sameDocAnchor = checkMarkdown('README.md', '[只看锚点](#第二节) 和 [空锚点](#)', {files: SIM_FILES});
  assert.deepEqual(sameDocAnchor.errors, []);
  assert.equal(sameDocAnchor.skipped.length, 2);
});

// ---------------------------------------------------------------------------
// 临时目录真实文件测试（在 os.tmpdir() 下造数据，绝不写仓库）
// ---------------------------------------------------------------------------

function makeTempRepo(t) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'vega-docs-links-'));
  const rootDir = path.join(parent, 'repo');
  fs.mkdirSync(rootDir);
  t.after(() => fs.rmSync(parent, {recursive: true, force: true}));
  return {parent, rootDir};
}

function writeTemp(rootDir, rel, content) {
  const abs = path.join(rootDir, ...rel.split('/'));
  fs.mkdirSync(path.dirname(abs), {recursive: true});
  fs.writeFileSync(abs, content, 'utf8');
  return abs;
}

test('临时目录实测：中文目录与中文图片、docs/guide.md、sirius/content/README.md 全部离线走通', t => {
  const {rootDir} = makeTempRepo(t);
  writeTemp(rootDir, '讲义/第一章.md', '# 第一章\n');
  writeTemp(rootDir, '讲义/图 1.png', 'fake-png-bytes');
  writeTemp(rootDir, '讲义/配图2.svg', '<svg/>');
  writeTemp(
    rootDir,
    'README.md',
    [
      '[第一章](./讲义/第一章.md)',
      '![图1](讲义/图%201.png)',
      '![图2](讲义/配图2.svg)',
      '[指南](docs/guide.md)',
      '[讲义说明](sirius/content/README.md)'
    ].join('\n')
  );
  writeTemp(rootDir, 'docs/guide.md', '[返回](../README.md)\n');
  writeTemp(rootDir, 'sirius/content/README.md', '[回根目录](../../README.md)\n');

  // 再放一个其他子目录里的坏链接 Markdown，确认它不在本次范围内、不会被误扫。
  writeTemp(rootDir, 'sirius/content/01-其他讲义.md', '[越界但不在范围](../../outside.md)\n');

  const result = checkRepositoryLinks(rootDir);
  assert.deepEqual(result.errors, [], result.errors.join('\n'));
  assert.deepEqual(result.docPaths, ['README.md', 'docs/guide.md', 'sirius/content/README.md']);
  assert.equal(result.stats.documents, 3);
  assert.equal(result.stats.images, 2);
  assert.equal(result.stats.localLinks, 7);
});

test('临时目录实测：仓库外真实存在的文件也不能通过 ../ 引用（越界优先于存在）', t => {
  const {parent, rootDir} = makeTempRepo(t);
  writeTemp(parent, 'secret-outside.md', '# 仓库外的真实文件\n');
  writeTemp(rootDir, 'README.md', '[偷看外面](../secret-outside.md)\n[缺图](img/404.png)\n');

  const result = checkRepositoryLinks(rootDir);
  assert.equal(result.errors.length, 2);
  assert.ok(result.errors[0].includes('路径越界'), result.errors[0]);
  assert.ok(!result.errors[0].includes('目标文件不存在'), '越界路径不应落入存在性判断');
  assert.ok(result.errors[1].includes('404.png') && result.errors[1].includes('目标文件不存在'), result.errors[1]);
});

test('临时目录实测：新增根目录 Markdown 会自动进入检查，且全程只调用只读 fs 接口', t => {
  const {rootDir} = makeTempRepo(t);
  writeTemp(rootDir, 'README.md', '[指南](docs/guide.md)\n');
  writeTemp(rootDir, 'docs/guide.md', '# 指南\n');
  writeTemp(rootDir, 'sirius/content/README.md', '# 说明\n');

  const before = checkRepositoryLinks(rootDir);
  assert.equal(before.docPaths.length, 3);
  assert.deepEqual(before.errors, []);

  // 同名 .md 的目录不能被误当成根目录 Markdown 文档。
  fs.mkdirSync(path.join(rootDir, '伪文档.md'));
  assert.ok(!collectDocPaths(rootDir).includes('伪文档.md'));

  // 新增一篇根目录中文名文档（含一处缺图），下一次检查应自动发现并报告。
  const newDocPath = writeTemp(rootDir, '新指南.md', '![漏图](images/漏掉的中文图.png)\n');
  const beforeMtime = fs.statSync(newDocPath).mtimeMs;

  const usedMethods = new Set();
  const readonlyFs = new Proxy(fs, {
    get(targetObj, prop, receiver) {
      const value = Reflect.get(targetObj, prop, receiver);
      if (typeof value !== 'function') return value;
      if (['readdirSync', 'readFileSync', 'statSync'].includes(prop)) {
        return (...args) => {
          usedMethods.add(prop);
          return value.apply(targetObj, args);
        };
      }
      return () => {
        throw new Error(`禁止检查器调用非白名单 fs 接口：${String(prop)}`);
      };
    }
  });

  const after = checkRepositoryLinks(rootDir, {fsApi: readonlyFs});
  assert.ok(after.docPaths.includes('新指南.md'), '新增的根目录 Markdown 应被自动发现');
  assert.equal(after.docPaths.length, 4);
  assert.equal(after.errors.length, 1);
  assert.ok(after.errors[0].startsWith('新指南.md:1 '), after.errors[0]);
  assert.ok(after.errors[0].includes('images/漏掉的中文图.png'), after.errors[0]);
  assert.deepEqual(Array.from(usedMethods).sort(), ['readFileSync', 'readdirSync', 'statSync']);
  assert.equal(fs.statSync(newDocPath).mtimeMs, beforeMtime, '被检查文档的修改时间不得改变');
});
