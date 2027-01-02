'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function check(browser,width,packed){
  const ctx=await browser.newContext({offline:true,viewport:{width,height:780},hasTouch:width<500});
  try{
    const p=await ctx.newPage(),errors=[];
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    await p.goto(pathToFileURL(packed||path.resolve(__dirname,'../../directory/index.html')).href);
    const dir=packed?p.frameLocator('#courses'):p;
    await dir.locator('a[href$="/system/index.html"]').click();
    const lab=packed?p.frameLocator('#system'):p;
    const hit=q=>width<500?lab.locator(q).tap():lab.locator(q).press('Enter');
    const text=q=>lab.locator(q).innerText();
    const exportFile=async()=>{
      const [d]=await Promise.all([p.waitForEvent('download'),hit('#save')]);
      return fs.readFileSync(await d.path(),'utf8');
    };
    const fits=async()=>assert.ok(await lab.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await fits();
    assert.match(await exportFile(),/草稿/);
    for(let i=1;i<=4;i++){
      await hit('#scenes button:nth-child('+i+')');
      await hit('#read');
    }
    await hit('#scenes button:first-child');
    await lab.locator('#fault').selectOption('gate');
    await hit('#read');
    await lab.locator('#fault').selectOption('ok');
    assert.match(await text('#status'),/草稿/);
    await hit('#read');
    await hit('#caps button:nth-child(2)');
    assert.match(await text('#helper'),/TP2/);
    await fits();
    const html=await exportFile();
    assert.doesNotMatch(html,/<script|草稿/);
    const output=await ctx.newPage();
    await output.setContent(html);
    assert.equal(await output.locator('svg').count(),13);
    assert.match(await output.locator('#status').innerText(),/检查完成/);
    assert.match(await output.locator('#log').innerText(),/栅极断路[\s\S]*复测/);
    assert.ok(await output.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await lab.locator('#lamp').selectOption({index:1});
    assert.match(await text('#budget'),/169.2/);
    assert.match(await text('#log'),/暂无记录/);
    if(packed){
      await lab.locator('a[href="../power/index.html"]').click();
      await p.frameLocator('#power').locator('a[href="../system/index.html"]').click();
      assert.match(await text('#budget'),/169.2/);
      await lab.locator('a[href*="directory"]').click();
      await dir.locator('#ch3').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(width,packed?'packed':'source','OK');
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    for(const w of [320,390,1366])await check(browser,w,process.argv[2]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
