'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {root,bundle,hash,version}=require('../tools/release/bundle.cjs');
const {ship,github,previous,verifyContext}=require('../tools/release/publish.cjs');
const sha='b'.repeat(40);
const repo='AI-Hardware-Lab/ai-Hardware-Lab';
const small=Buffer.from('<html><body id="workbenchSource">合成的离线网页</body></html>');
const pack=bundle('v1.0.0',sha,small);

// All writes in these tests go to an in-memory fake. Never read a personal token.
function simulation(){
  const releases=[], blobs=new Map(), calls=[];
  const state={releases,blobs,calls,failNext:null,failProbe:false,tagTarget:sha,annotated:false};
  const lookup=id=>releases.find(r=>r.id===Number(id));
  async function call(method,route,body,format){
    calls.push({method,route,body,format});
    if(state.failNext && route.includes(state.failNext)){
      state.failNext=null;
      throw Error('simulated interruption');
    }
    const url=new URL(route,'https://example.invalid');
    const [,kind,key,sub,tag]=url.pathname.split('/');
    if(method==='GET' && kind==='git' && key==='ref'){
      return {ref:'refs/tags/'+tag,object:state.annotated?
        {type:'tag',sha:'c'.repeat(40)}:{type:'commit',sha:state.tagTarget}};
    }
    if(method==='GET' && kind==='git' && key==='tags')return {object:{type:'commit',sha:state.tagTarget}};
    assert.equal(kind,'releases');
    if(method==='GET'){
      if(!key) return releases.slice((Number(url.searchParams.get('page'))-1)*100,Number(url.searchParams.get('page'))*100);
      if(key==='tags')return releases.find(r=>r.tag_name===sub && !r.draft);
      if(key==='assets'){
        assert.equal(format,'binary');
        return state.failProbe?Buffer.from('bad'):blobs.get(Number(sub));
      }
      if(sub==='assets')return lookup(key).assets;
      return lookup(key);
    }
    if(method==='POST' && key==='generate-notes')return {body:'**更新** '+body.previous_tag_name+' … '+body.tag_name};
    if(method==='POST' && !key){
      assert.equal(body.draft,true);
      assert.equal(body.target_commitish,sha);
      const release={...body,id:releases.length+1,assets:[]};
      releases.push(release);
      return release;
    }
    const release=lookup(key);
    assert.equal(release.draft,true,'write to published release');
    if(method==='POST' && sub==='assets'){
      assert.equal(format,'upload');
      const name=url.searchParams.get('name');
      assert.ok(!release.assets.some(a=>a.name===name),'duplicate upload');
      const id=blobs.size+1;
      blobs.set(id,Buffer.from(body));
      const file={name,id,state:'uploaded',size:body.length,digest:'sha256:'+hash(body)};
      release.assets.push(file);
      if(state.moveDuringUpload)state.tagTarget='e'.repeat(40);
      return file;
    }
    assert.equal(method,'PATCH');
    assert.equal(release.assets.length,3);
    assert.equal(body.draft,false);
    release.published_at='2026-10-01T00:00:00Z';
    return Object.assign(release,body);
  }
  state.call=call;
  state.writes=()=>calls.filter(c=>c.method!=='GET');
  return state;
}
test('release · canonical labels and new tag events only',()=>{
  assert.equal(version('v10.22.3').rc,false);
  assert.equal(version('v0.2.0-rc.12').rc,true);
  for(const tag of ['v1.2','x1.0.0','v1.0.0-beta','v1.0.0-rc.0','v01.2.0','v2.3.1-rc.03','v1.0.0\n','v1.0.0/other']){
    assert.throws(()=>version(tag));
  }
  const ref='refs/tags/v1.0.0', env={GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'push',GITHUB_REPOSITORY:repo,
    GITHUB_REF:ref,VERIFIED_MANIFEST:pack.digest};
  const event={ref,created:true,deleted:false,forced:false};
  verifyContext(env,event);
  for(const fields of [{created:false},{deleted:true},{forced:true},{ref:'refs/heads/main'}]){
    assert.throws(()=>verifyContext(env,{...event,...fields}));
  }
  for(const fields of [{GITHUB_EVENT_NAME:'pull_request'},{VERIFIED_MANIFEST:''},{GITHUB_REPOSITORY:'some/fork'}]){
    assert.throws(()=>verifyContext({...env,...fields},event));
  }
});
test('release · deterministic HTML, versioned ZIP and two SHA-256 entries',()=>{
  const another=bundle(pack.tag,sha,small);
  assert.deepEqual(pack,another);
  assert.deepEqual([...pack.files.keys()],['PulseLab.html','PulseLab-v1.0.0.zip','SHA256SUMS.txt']);
  const zip=pack.files.get(pack.archive);
  assert.ok(zip.includes(small)&&zip.includes('v1.0.0')&&zip.includes(sha)&&zip.includes(hash(small)));
  assert.equal(pack.files.get('SHA256SUMS.txt').toString(),
    hash(small)+'  PulseLab.html\n'+hash(zip)+'  PulseLab-v1.0.0.zip\n');
  assert.notEqual(bundle('v1.0.0-rc.1',sha,small).digest,pack.digest);
  assert.throws(()=>bundle('v1.0.0',sha,Buffer.from('missing workbook')));
});
test('release · first release creates a draft, checks each attachment, then publishes',async()=>{
  const s=simulation();s.annotated=true;
  const result=await ship(s.call,pack);
  assert.match(result,/published and verified/);
  const r=s.releases[0];
  assert.match(r.body,/首次发布基线/);
  assert.equal(r.prerelease,false);assert.equal(r.draft,false);
  assert.deepEqual(s.writes().map(c=>c.method),['POST','POST','POST','POST','PATCH']);
  assert.equal(s.calls.filter(c=>c.format==='binary').length,6);
  const writes=s.writes().length;
  assert.match(await ship(s.call,pack),/already published/);
  assert.equal(s.writes().length,writes);
});
test('release · recover a partially uploaded draft without overwriting the first file',async()=>{
  const s=simulation();s.failNext='?name='+pack.archive;
  await assert.rejects(ship(s.call,pack),/interruption/);
  assert.equal(s.releases.length,1);
  assert.equal(s.releases[0].draft,true);assert.equal(s.blobs.size,1);
  await ship(s.call,pack);
  assert.equal(s.releases.length,1);
  assert.equal(s.blobs.size,3);assert.equal(s.releases[0].draft,false);
  assert.equal(s.calls.filter(c=>c.route.endsWith('name=PulseLab.html')).length,1);
});
test('release · corruption, a moved tag, a foreign draft or missing files fail closed',async()=>{
  const s=simulation();s.failProbe=true;
  await assert.rejects(ship(s.call,pack),/download mismatch/);
  assert.ok(s.releases[0].draft);
  s.failProbe=false;
  s.releases[0].assets[0].digest='sha256:broken';
  await assert.rejects(ship(s.call,pack),/bad digest/);
  assert.ok(s.releases[0].draft);
  const moved=simulation();moved.moveDuringUpload=true;
  await assert.rejects(ship(moved.call,pack),/tag no longer/);
  assert.ok(moved.releases[0].draft);
  const other=simulation();
  other.releases.push({id:17,tag_name:pack.tag,prerelease:false,draft:true,body:'manual draft'});
  await assert.rejects(ship(other.call,pack),/unrecognized release/);
  assert.equal(other.writes().length,0);
  const published=simulation();await ship(published.call,pack);
  const before=published.writes().length;
  published.releases[0].assets.pop();
  await assert.rejects(ship(published.call,pack),/missing release attachment/);
  assert.equal(before,published.writes().length);
});
test('release · RC notes use the previous stable release and old files remain retrievable',async()=>{
  const s=simulation();
  await ship(s.call,pack,()=>true);
  const rc=bundle('v1.1.0-rc.1',sha,Buffer.concat([small,Buffer.from('test')]));
  await ship(s.call,rc,()=>true);
  const r=s.releases[1];
  assert.equal(r.prerelease,true);assert.equal(r.make_latest,'false');
  assert.match(r.body,/v1.0.0 … v1.1.0-rc.1/);
  const stable=bundle('v1.1.0',sha,small);
  assert.equal(previous(s.releases,stable,()=>true).tag_name,'v1.0.0');
  assert.equal(previous(s.releases,stable,()=>false),undefined);
  await ship(s.call,stable,()=>true);
  assert.match(s.releases[2].body,/v1.0.0 … v1.1.0/);
  const old=await s.call('GET','/releases/tags/v1.0.0');
  for(const a of old.assets){
    const bytes=await s.call('GET','/releases/assets/'+a.id,undefined,'binary');
    assert.deepEqual(bytes,pack.files.get(a.name));
  }
});
test('release · failed upload and interrupted publication can safely resume',async()=>{
  const s=simulation();s.failNext='?name=SHA256SUMS.txt';
  await assert.rejects(ship(s.call,pack));
  assert.equal(s.blobs.size,2);assert.equal(s.releases[0].draft,true);
  await ship(s.call,pack);
  assert.equal(s.releases[0].draft,false);
  assert.ok(!s.calls.some(c=>c.method==='DELETE'));
});
test('release · token stays on GitHub API when downloading a redirected attachment',async()=>{
  const req=[];
  const fake=async(url,args)=>{
    req.push([url,args]);
    return req.length===1?new Response(null,{status:302,headers:{location:'https://release-assets.githubusercontent.com/fake'}}):new Response('offline');
  };
  const call=github(repo,'synthetic',fake);
  const result=await call('GET','/releases/assets/1',undefined,'binary');
  assert.equal(result.toString(),'offline');
  assert.equal(req[1][1].headers,undefined);
  const reject=github(repo,'synthetic',async()=>new Response(null,{status:302,headers:{location:'https://example.invalid/'}}));
  await assert.rejects(reject('GET','/releases/assets/1',undefined,'binary'),/invalid asset redirect/);
});
test('release · an unverified or mismatched build cannot reach the publishing job',()=>{
  const flow=readFileSync(path.join(root,'.github/workflows/release.yml'),'utf8');
  const [read,write]=flow.split('\n  publish:\n');
  assert.doesNotMatch(read,/contents: write|GH_TOKEN|pull_request_target|continue-on-error/);
  assert.match(read,/node tests\/run\.cjs\s+node build\.cjs\s+cmp preview\.html PulseLab\.html/);
  assert.match(read,/node tools\/release\/offline\.cjs/);
  assert.match(write,/needs: check/);
  assert.match(write,/github.event_name == 'push'.*needs\.check\.outputs\.manifest != ''/);
  assert.doesNotMatch(write,/always\(|npm (ci|install)|--release/);
  assert.equal((flow.match(/contents: write/g)||[]).length,1);
  assert.equal((flow.match(/persist-credentials: false/g)||[]).length,2);
  for(const action of flow.matchAll(/uses: (.*)/g)) assert.match(action[1],/@[0-9a-f]{40}\b/);
});
