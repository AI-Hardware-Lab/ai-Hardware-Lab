// The two jobs generate the same bytes independently. Never include a workspace directory.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync, spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {crc32} = require('node:zlib');

const root = path.resolve(__dirname, '../..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'}).trim();
const versionRE = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-rc\.([1-9]\d*))?$/;

function version(tag) {
  assert.equal(typeof tag, 'string');
  const match = versionRE.exec(tag);
  assert.ok(match && match[0] === tag && tag.length <= 80, 'Expected vX.Y.Z or vX.Y.Z-rc.N');
  return {tag, rc:!!match[4], parts:match.slice(1,4).map(BigInt)};
}
function older(a,b) {
  for (let i=0; i<3; i++) {
    if (a.parts[i] !== b.parts[i]) return a.parts[i] < b.parts[i];
  }
  return false;
}
function ancestor(tag) {
  version(tag);
  const result = spawnSync('git',['merge-base','--is-ancestor','refs/tags/'+tag+'^{commit}','HEAD'],{cwd:root});
  if (result.status !== 0 && result.status !== 1) throw Error('Missing previous release tag '+tag);
  return result.status === 0;
}
function identity(env=process.env) {
  const {tag,rc} = version(env.GITHUB_REF_NAME);
  const sha = git('rev-parse','HEAD');
  assert.equal(env.GITHUB_REF_TYPE,'tag');
  assert.equal(env.GITHUB_REF,'refs/tags/'+tag);
  assert.equal(sha,env.GITHUB_SHA,'checkout does not match the push');
  assert.equal(git('rev-parse',env.GITHUB_REF+'^{commit}'),sha,'tag moved');
  git('merge-base','--is-ancestor',sha,'origin/main');
  return {tag,rc,sha};
}

// Standard ZIP, two stored files with ASCII names, fixed DOS date 1980-01-01.
// No timestamps from the runner, user paths, Git archive metadata or external tools.
function zip(entries) {
  const files=[], index=[];
  let offset=0;
  for (const [name,data] of entries) {
    const filename=Buffer.from(name);
    const local=Buffer.alloc(30), central=Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20,4);
    local.writeUInt16LE(33,12);
    local.writeUInt32LE(crc32(data),14);
    local.writeUInt32LE(data.length,18);
    local.writeUInt32LE(data.length,22);
    local.writeUInt16LE(filename.length,26);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20,4);
    local.copy(central,6,4,30);
    central.writeUInt32LE(offset,42);
    files.push(local,filename,data);
    index.push(central,filename);
    offset += local.length+filename.length+data.length;
  }
  const centralDirectory=Buffer.concat(index);
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length,8);
  end.writeUInt16LE(entries.length,10);
  end.writeUInt32LE(centralDirectory.length,12);
  end.writeUInt32LE(offset,16);
  return Buffer.concat([...files,centralDirectory,end]);
}

function bundle(tag,sha,html) {
  const {rc}=version(tag);
  assert.match(sha,/^[a-f0-9]{40}$/);
  assert.ok(Buffer.isBuffer(html) && html.includes('id="workbenchSource"'),'missing offline HTML');
  const label=rc?'预发布版':'正式版';
  const info=Buffer.from([
    'PulseLab 硬件学习实验室 · '+label+' '+tag,
    '源码提交 '+sha,
    'PulseLab.html SHA-256 '+hash(html),
    '',
    '完整解压后用 Edge 或 Chrome 打开 PulseLab.html，无需联网。',
    '打开第 1 课的元件助手，输入“R1 起什么作用”。',
    '本版包含原有 120 课。六章试学和工程项目库单独提供。',
    '更换文件或浏览器前，用“进度备份”导出 JSON 并保存在本机。',
    '回退时从对应旧版本的 Releases 页面下载网页，保留原文件和备份。',
    '仿真结果不能代替实测。',''
  ].join('\r\n'));
  const archive='PulseLab-'+tag+'.zip';
  const files = new Map([
    ['PulseLab.html', html],
    [archive, zip([['PulseLab.html',html],['README.txt',info]])]
  ]);
  const sums=Buffer.from([...files].map(([name,bytes])=>hash(bytes)+'  '+name+'\n').join(''));
  files.set('SHA256SUMS.txt',sums);
  return {tag,rc,sha,archive,files,digest:hash(sums)};
}
function fromCheckout(tag,sha,checkPreview) {
  const html = fs.readFileSync(path.join(root,'PulseLab.html'));
  assert.equal(git('hash-object','PulseLab.html'),git('rev-parse',sha+':PulseLab.html'),'uncommitted HTML');
  if(checkPreview) {
    assert.ok(html.equals(fs.readFileSync(path.join(root,'preview.html'))),'build differs from PulseLab.html');
  }
  return bundle(tag,sha,html);
}
module.exports={root,hash,git,version,older,ancestor,identity,bundle,fromCheckout};
