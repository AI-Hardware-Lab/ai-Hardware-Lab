'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const here=pathToFileURL(process.argv[2]?path.resolve(process.argv[2]):path.join(__dirname,'index.html')).href;
const classic=pathToFileURL(path.resolve(__dirname,'../../PulseLab.html')).href;

async function download(page,button){
  const [file]=await Promise.all([page.waitForEvent('download'),button.click()]);
  assert.equal(await file.failure(),null);
  return fs.readFileSync(await file.path(),'utf8').replace(/^\uFEFF/,'');
}
async function checkImport(ctx,files){
  const page=await ctx.newPage();
  page.setDefaultTimeout(7000);
  await page.goto(classic);
  await page.locator('#openFree').click();
  await page.locator('#loadingBoard').waitFor({state:'hidden'});
  await page.locator('button[data-close="allSamples"]').click();
  const f=page.frameLocator('#workbench');
  for(const [i,file] of files.entries()){
    const doc=JSON.parse(file);
    await f.locator('#file').setInputFiles({name:'check.json',mimeType:'application/json',buffer:Buffer.from(file)});
    await f.locator('#projectTitle').filter({hasText:doc.name}).waitFor();
    await f.locator('[data-part="R1"]').first().waitFor();
    await f.locator('#export').click();
    const csv=await download(page,f.getByText('波形数据 · CSV',{exact:true}));
    const raw=csv.trim().split(/\r?\n/);
    assert.match(raw.shift(),/CH1 .*CH2 /);
    const rows=raw.map(line=>line.split(',').map(Number));
    assert.ok(rows.length>4);
    if(i<2){
      const [,v,a]=rows.at(-1);
      assert.ok(Math.abs(a-(i===0?1.5/333:0))<1e-7);
      assert.ok(Math.abs(v-(i===0?1.8+3*1.5/333:-3.3))<1e-6);
    }else{
      assert.ok(rows.every(([,vin,vout])=>Math.abs(vout-Math.max(0,vin-.35)*1000/1000.2)<1e-6));
      assert.ok(rows.some(([,vin])=>vin>3.2)&&rows.some(([,vin])=>vin< -3.2));
    }
  }
  await page.close();
}
async function exercise(browser,width,height){
  const ctx=await browser.newContext({offline:true,viewport:{width,height},acceptDownloads:true,
    reducedMotion:width===320?'reduce':'no-preference'});
  const errors=[];
  ctx.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  try{
    const p=await ctx.newPage(), files=[];
    p.setDefaultTimeout(5500);
    await p.goto(here);
    const q=sel=>p.locator(sel), press=sel=>q(sel).press('Enter');
    const turn=async i=>{
      await q('#modes button').nth(i).press('Enter');
      assert.equal(await q('#modes button').nth(i).getAttribute('aria-pressed'),'true');
    };
    const has=async (sel,pattern)=>assert.match(await q(sel).textContent(),pattern);
    const fit=async()=>{
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
        [...document.querySelectorAll('button:not([hidden]),.meters, .controls')].every(e=>e.scrollWidth<=e.clientWidth+1)));
      assert.doesNotMatch(await q('body').innerText(),/NaN|Infinity|undefined/);
    };
    await fit();
    assert.deepEqual(await q('#meters strong').allTextContents(),['4.50','1.81','1.49']);
    await press('#record');await press('#record');assert.equal(await q('#rows li').count(),1);
    if(width===1366)files.push(await download(p,q('#project')));
    await press('#pnFlip');await has('#pnNote',/变宽/);await has('#meters',/−3.30/);
    await press('#record');
    if(width===1366)files.push(await download(p,q('#project')));
    await press('#direct');await press('[data-r="1000"]');await has('#meters',/1.50/);
    await q('#voltage').press('Home');await has('#status',/未导通/);
    await press('#reset');await has('#score',/1 \/ 4/);await press('#motion');
    await turn(1);await fit();await press('#record');
    await press('[data-type="schottky"]');await has('#meters',/2.95/);await press('#record');
    if(width===1366)files.push(await download(p,q('#project')));
    await press('#reverse');await has('#meters',/0.00/);
    await q('#time').press('Home');
    await press('[data-t="15"]');
    await has('#meters',/−2.95/);
    await turn(2);await fit();await press('#record');
    await has('#meters',/50.00/);await has('#meters',/5.75/);
    await press('[data-type="schottky"]');await press('#record');await q('#time').press('Home');
    await has('#status',/通电/);await press('[data-t="0"]');await has('#status',/关断续流/);
    await press('[data-t="-1"]');await press('#play');
    await p.waitForFunction(()=>Number(document.getElementById('time').value)>-1);
    await press('#play');await has('#play',/慢放/);await q('#time').press('End');
    await has('#status',/已释放/);
    await turn(3);await fit();await press('[data-type="none"]');await press('#record');
    await press('[data-type="high"]');await has('#status',/超过/);await press('#record');
    await has('#score',/3 \/ 4/);await press('[data-type="low"]');await has('#meters',/6.44/);
    await press('#record');await has('#score',/4 \/ 4/);await has('#finding',/6.44/);await press('#undo');await has('#score',/3 \/ 4/);
    await press('#record');await fit();
    const csv=await download(p,q('#csv'));
    assert.equal(csv.trim().split(/\r?\n/).length,10);
    assert.match(csv,/教学仿真/);assert.match(csv,/6.4444 V/);
    assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
    if(files.length)await checkImport(ctx,files);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'4 experiments, keyboard, evidence, CSV, undo, offline',files.length,'project imports');
  }finally{await ctx.close()}
}
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  try{
    for(const size of [[1366,768],[390,844],[320,740]])await exercise(b,...size);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
