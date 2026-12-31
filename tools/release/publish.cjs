'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {hash,version,older,ancestor,identity,fromCheckout}=require('./bundle.cjs');

// Keep user-controlled text, release notes and filenames out of shell commands.
function github(repo,token,request=fetch){
  assert.equal(repo,'AI-Hardware-Lab/ai-Hardware-Lab');
  assert.ok(token,'missing publication token');
  const api='https://api.github.com/repos/'+repo;
  async function call(method,route,body,format='json'){
    assert.ok(route.startsWith('/'));
    const url=(format==='upload'?api.replace('api.github.com','uploads.github.com'):api)+route;
    const headers={
      'User-Agent':'PulseLab-Release',
      'Authorization':'Bearer '+token,
      'Accept':format==='binary'?'application/octet-stream':'application/vnd.github+json'
    };
    if(body) headers['Content-Type']=format==='upload'?'application/octet-stream':'application/json';
    const res=await request(url,{method,headers,redirect:'manual',signal:AbortSignal.timeout(90000),
      body:body && (format==='upload'?body:JSON.stringify(body))});
    if(format==='binary' && res.status===302){
      const target=new URL(res.headers.get('location'));
      assert.ok(target.protocol==='https:' && !target.username && !target.password &&
        target.hostname.endsWith('.githubusercontent.com'),'invalid asset redirect');
      // Never forward the GitHub token to an asset storage host.
      const data=await request(target.href,{redirect:'error',signal:AbortSignal.timeout(90000)});
      assert.equal(data.status,200,'asset download failed');
      return Buffer.from(await data.arrayBuffer());
    }
    if(!res.ok) throw Error(method+' '+route+' HTTP '+res.status);
    return format==='binary'?Buffer.from(await res.arrayBuffer()):res.json();
  }
  return call;
}

async function list(call,route){
  const rows=[];
  for(let page=1;;page++){
    const part=await call('GET',route+'?per_page=100&page='+page);
    assert.ok(Array.isArray(part));
    rows.push(...part);
    if(part.length<100) return rows;
  }
}
async function checkRef(call,pack){
  const ref=await call('GET','/git/ref/tags/'+pack.tag);
  assert.equal(ref.ref,'refs/tags/'+pack.tag);
  let obj=ref.object;
  for(let i=0;i<4 && obj.type==='tag';i++){
    assert.match(obj.sha,/^[0-9a-f]{40}$/);
    obj=(await call('GET','/git/tags/'+obj.sha)).object;
  }
  assert.ok(obj.type==='commit' && obj.sha===pack.sha,'tag no longer matches the tested commit');
}
function previous(releases,pack,reachable){
  const target=version(pack.tag);
  return releases.filter(r=>!r.draft && !r.prerelease && r.tag_name!==pack.tag)
    .sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at))
    .find(r=>{
      let v;
      try{v=version(r.tag_name)}catch{return false}
      return !v.rc && older(v,target) && reachable(v.tag);
    });
}
const marker=p=>'<!-- PulseLab '+p.tag+' '+p.sha+' '+p.digest+' -->';
async function notes(call,pack,base){
  const text=[
    marker(pack),
    pack.rc?'**预发布版**，供兼容性验证。':'**正式版**，含 120 课与离线元件助手。',
    '下载附件 PulseLab.html 直接打开，也可解压版本 ZIP 后在 Edge 或 Chrome 打开。校验值见 SHA256SUMS.txt。',
    '更换版本前用“进度备份”导出 JSON。学习记录保存在当前浏览器。六章试学和工程项目库独立验收，不含在本附件内。仿真不能代替实板测量。',
    '对应提交 '+pack.sha
  ];
  if(base){
    const generated=await call('POST','/releases/generate-notes',{
      tag_name:pack.tag,target_commitish:pack.sha,previous_tag_name:base.tag_name
    });
    assert.equal(typeof generated.body,'string');
    text.push('回退时从上一正式版 ['+base.tag_name+'](https://github.com/AI-Hardware-Lab/ai-Hardware-Lab/releases/tag/'+base.tag_name+') 下载原 HTML，保留当前备份。');
    text.push('以下是仓库变动，包含独立试学与开发工具。',generated.body);
  }else{
    text.push('首次发布基线，尚无可回退的已发布正式版。保留当前下载文件和校验清单。');
  }
  return text.join('\n\n');
}
async function verifyAssets(call,release,pack,complete){
  const assets=await list(call,'/releases/'+release.id+'/assets');
  const found=new Set();
  for(const file of assets){
    const content=pack.files.get(file.name);
    assert.ok(content && !found.has(file.name),'unexpected or duplicate attachment');
    assert.ok(Number.isSafeInteger(file.id) && file.id>0);
    assert.ok(file.state==='uploaded' && file.size===content.length,'incomplete attachment '+file.name);
    if(file.digest) assert.equal(file.digest,'sha256:'+hash(content),'bad digest for '+file.name);
    const bytes=await call('GET','/releases/assets/'+file.id,undefined,'binary');
    assert.ok(content.equals(bytes),'download mismatch for '+file.name);
    found.add(file.name);
  }
  if(complete) assert.equal(found.size,pack.files.size,'missing release attachment');
  return found;
}
function matchRelease(release,pack){
  assert.ok(Number.isSafeInteger(release.id) && release.id>0);
  assert.equal(release.tag_name,pack.tag);
  assert.equal(release.prerelease,pack.rc);
  assert.ok(release.body?.startsWith(marker(pack)),'unrecognized release or draft, refusing to change it');
}

async function ship(call,pack,reachable=ancestor){
  await checkRef(call,pack);
  const releases=await list(call,'/releases');
  const matches=releases.filter(r=>r.tag_name===pack.tag);
  assert.ok(matches.length<2,'ambiguous release tag');
  let release=matches[0];
  if(!release){
    const base=previous(releases,pack,reachable);
    const body=await notes(call,pack,base);
    await checkRef(call,pack);
    release=await call('POST','/releases',{
      tag_name:pack.tag,target_commitish:pack.sha,name:'PulseLab '+pack.tag,
      draft:true,prerelease:pack.rc,make_latest:'false',body
    });
  }
  matchRelease(release,pack);
  if(!release.draft){
    await verifyAssets(call,release,pack,true);
    return 'already published, verified without changes';
  }
  const endpoint='/releases/'+release.id;
  async function confirmDraft(){
    const current=await call('GET',endpoint);
    matchRelease(current,pack);
    assert.equal(current.id,release.id);
    assert.equal(current.draft,true,'release has already been published');
  }
  const existing=await verifyAssets(call,release,pack,false);
  for(const [name,bytes] of pack.files){
    if(existing.has(name)) continue;
    await confirmDraft();
    await call('POST',endpoint+'/assets?name='+encodeURIComponent(name),bytes,'upload');
  }
  await verifyAssets(call,release,pack,true);
  await checkRef(call,pack);
  await confirmDraft();
  const published=await call('PATCH',endpoint,{
    draft:false,prerelease:pack.rc,make_latest:pack.rc?'false':'legacy'
  });
  matchRelease(published,pack);
  assert.equal(published.draft,false);
  const publicRelease=await call('GET','/releases/tags/'+pack.tag);
  matchRelease(publicRelease,pack);
  assert.equal(publicRelease.id,release.id);
  assert.equal(publicRelease.draft,false);
  await verifyAssets(call,publicRelease,pack,true);
  return 'published and verified '+pack.tag;
}

function verifyContext(env,event){
  assert.equal(env.GITHUB_ACTIONS,'true');
  assert.equal(env.GITHUB_EVENT_NAME,'push');
  assert.equal(env.GITHUB_REPOSITORY,'AI-Hardware-Lab/ai-Hardware-Lab');
  assert.equal(event.ref,env.GITHUB_REF);
  assert.equal(event.created,true);
  assert.equal(event.deleted,false);
  assert.equal(event.forced,false);
  assert.match(env.VERIFIED_MANIFEST || '',/^[0-9a-f]{64}$/);
}
async function main(){
  const env=process.env;
  verifyContext(env,JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH,'utf8')));
  const {tag,sha}=identity(env);
  // Rebuild from the tracked HTML only, byte-for-byte equivalent to the read-only job.
  const pack=fromCheckout(tag,sha,false);
  assert.equal(pack.digest,env.VERIFIED_MANIFEST,'tested manifest changed');
  console.log(await ship(github(env.GITHUB_REPOSITORY,env.GH_TOKEN),pack));
}
if(require.main===module) main().catch(err=>{console.error(err.message);process.exitCode=1});
module.exports={github,previous,ship,verifyContext};
