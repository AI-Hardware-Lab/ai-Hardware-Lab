'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {execFileSync} = require('node:child_process');
const {hash,git,identity,fromCheckout} = require('./bundle.cjs');

// Check actual downloads in an empty folder. No user profile and no network.
async function openOffline(browser,file) {
  const ctx=await browser.newContext({offline:true,viewport:{width:1366,height:800},locale:'zh-CN'});
  try {
    const errors=[];
    const page=await ctx.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    ctx.on('request',r=>{ if(/^https?:/i.test(r.url())) errors.push('external request'); });
    await page.goto(pathToFileURL(file).href+'#1');
    await page.waitForFunction(()=>window.PulseHub && typeof id==='number' && id===0);
    const entries=page.locator('#menu [data-id]');
    assert.equal(await entries.count(),120,'unexpected lesson count');
    await page.locator('#openGuide').click();
    const dialog=page.locator('#partHelp');
    const box=dialog.locator('.qaQuery, [data-qa="query"]').first();
    await box.fill('R1 起什么作用');
    await box.press('Enter');
    await dialog.locator('.qaAnswer').filter({hasText:/上臂/}).first().waitFor();
    await page.keyboard.press('Escape');
    await page.goto(pathToFileURL(file).href+'#120');
    await page.waitForFunction(()=>id===119);
    assert.equal(await page.locator('#menu [aria-current="step"]').getAttribute('data-id'),'119');
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}

async function verify(pack) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pulselab-release-'));
  const clean=path.join(dir,'unzipped');
  const {chromium}=require('playwright-core');
  const browser=await chromium.launch({channel:process.env.PULSE_CHANNEL ||
    (process.platform==='win32'?'msedge':'chrome'),headless:true});
  try {
    for(const [name,bytes] of pack.files) fs.writeFileSync(path.join(dir,name),bytes,{flag:'wx'});
    const read=name=>fs.readFileSync(path.join(dir,name));
    for(const name of ['PulseLab.html',pack.archive]){
      assert.ok(read('SHA256SUMS.txt').toString().includes(hash(read(name))+'  '+name+'\n'));
    }
    fs.mkdirSync(clean);
    const windows=process.platform==='win32';
    execFileSync(windows?'tar':'unzip',windows
      ?['-xf',path.join(dir,pack.archive),'-C',clean]
      :['-q',path.join(dir,pack.archive),'-d',clean],{stdio:'pipe'});
    assert.deepEqual(fs.readdirSync(clean).sort(),['PulseLab.html','README.txt']);
    const text=read('unzipped/README.txt').toString();
    for(const v of [pack.tag,pack.sha,hash(read('PulseLab.html'))]) assert.ok(text.includes(v));
    assert.ok(read('PulseLab.html').equals(read('unzipped/PulseLab.html')));
    for(const item of ['PulseLab.html','unzipped/PulseLab.html']){
      await openOffline(browser,path.join(dir,item));
      console.log('PASS offline',item,pack.tag,'120 lessons, component Q&A, final lesson, no requests');
    }
  } finally {
    await browser.close();
    for(const name of [...pack.files.keys(),'unzipped/README.txt','unzipped/PulseLab.html']){
      fs.rmSync(path.join(dir,name),{force:true});
    }
    if(fs.existsSync(clean)) fs.rmdirSync(clean);
    fs.rmdirSync(dir);
  }
}

async function run() {
  const simulate=process.argv[2]==='--rehearse';
  const {tag,sha}=simulate?{tag:'v1.0.0-rc.1',sha:git('rev-parse','HEAD')}:identity();
  const pack=fromCheckout(tag,sha,true);
  await verify(pack);
  if(!simulate){
    assert.ok(process.env.GITHUB_OUTPUT);
    fs.appendFileSync(process.env.GITHUB_OUTPUT,'manifest='+pack.digest+'\n');
  }
  console.log(simulate?'REHEARSAL (no publishing)':'Verified manifest',pack.digest);
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
module.exports={verify};
