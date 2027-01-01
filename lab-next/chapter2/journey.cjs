'use strict';
// Node 24 + Playwright. Run on the folder edition or pass the combined HTML.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const completeBias=require('./bias/browser-check.cjs');
const {completeLight}=require('./light/browser-check.cjs');
const file=process.argv[2];
const standalone=process.argv[3]==='chapter';
const url=pathToFileURL(path.resolve(file||path.join(__dirname,'index.html'))).href;
async function journey(browser,width,height){
 const touch=width<700;
 const context=await browser.newContext({offline:true,hasTouch:touch,isMobile:touch,acceptDownloads:true,viewport:{width,height}});
 const page=await context.newPage(),errors=[];
 context.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(7000);
 const combined=file&&!standalone;
 const host=combined?page.frameLocator('#second'):page;
 const hit=(scope,s)=>touch?scope.locator(s).tap():scope.locator(s).press('Enter');
 const act=s=>hit(host,s);
 const focusShot=async tag=>{
   if(process.env.PULSE_SCREEN_DIR)await page.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,tag+'-'+width+'.png')});
 };
 const checkWidth=async scope=>assert.ok(await scope.locator('body').evaluate(b=>{
   const d=b.ownerDocument;return d.documentElement.scrollWidth<=d.documentElement.clientWidth+1;
 }), 'overflow at '+width);
 const launch=async id=>{
  await act('.rail a[href="#'+id+'"]');
  await host.locator('#'+id).waitFor();
  await checkWidth(host);
  if(['exam','check'].includes(id))return;
  const f=host.frameLocator('#'+id);
  await f.locator('h1').first().waitFor();
  await checkWidth(f);
  await focusShot(id);
  return async s=>hit(f,s);
 };
 const score=async n=>host.locator('#score').filter({hasText:n+'/6'}).waitFor();
 try{
  await page.goto(url);
  if(combined)await hit(page.frameLocator('#courses'),'#ch2 a[href$="#exam"]');
  await launch('exam');
  await score(0);
  await act('#assess [type=submit]');
  assert.match(await host.locator('#hint0').innerText(),/请选/);
  await host.locator('[name=q0][value="0"]').check();
  await act('#assess [type=submit]');
  assert.match(await host.locator('#hint0').innerText(),/再想/);
  const answers=[1,0,2,1];
  for(const [i,k] of answers.entries())await host.locator('[name=q'+i+'][value="'+k+'"]').check();
  await act('#assess [type=submit]');
  assert.match(await host.locator('#outcome').innerText(),/未打勾/);
  const read=await launch('reading');
  await read('[data-q="1"]');await read('#next');
  const pins=async ns=>{for(const n of ns)await read('#pins button:nth-child('+(n+1)+')')};
  await pins([0,1,2,3,4,5,6,7]);
  await read('#next');await read('#next');await read('[data-i="1"]');
  await read('#take');await pins([5,6]);await read('#take');
  await score(0);await read('#swap');await read('#take');await score(1);
  const div=await launch('divider');
  const pick=(key,i)=>div('[data-action="'+key+'"][data-i="'+i+'"]');
  const two=async()=>{await div('#supply');await div('#point')};
  await pick('predict',1);await two();await div('#next');await pick('wire',1);
  for(const i of [0,1,2]){await pick('load',i);await pick('predict',i);await two()}
  await div('#next');await two();await pick('fault',1);await two();await pick('why',1);await score(2);
  await launch('check');
  for(const [id,v] of Object.entries({estimate:'3.94',actual:'4.50',load:'1',voltage:'1.100'}))await host.locator('#'+id).fill(v);
  await act('#quiz [type=submit]');await host.locator('#feedback.pass').waitFor();
  const input=await launch('pulls');
  const choose=(key,v)=>input('[data-'+key+'="'+v+'"]');
  const repeat=async()=>{for(const key of ['supply','input','press','supply','input'])await input('#'+key)};
  for(const i of [0,1]){
    await choose('r',1-i);await choose('key',i);await choose('pair',i);
    await repeat();await input('#next');
  }
  await choose('pair',2);await repeat();await choose('weak',0);
  assert.match(await host.frameLocator('#pulls').locator('#comparison').innerText(),/0\.000 V.*3\.267 V/);
  await choose('repair',1);await score(2);await repeat();await score(3);
  await launch('bias');await completeBias(host.frameLocator('#bias'),touch);await score(3);
  await hit(host.frameLocator('#bias'),'#reset');await score(3);
  await launch('pulls');await host.frameLocator('#pulls').locator('#summary').waitFor();
  const rc=await launch('filter');
  const sample=async guess=>{await rc('[data-guess="'+guess+'"]');await rc('#probeA');await rc('#probeB')};
  await sample('low');await rc('#next');await sample('high');
  await rc('#next');await sample('high');await rc('[data-source="fall"]');await sample('low');
  await rc('[data-mode="high"]');await sample('neg');await rc('[data-source="rise"]');await sample('low');
  await rc('#next');await sample('high');await rc('[data-cause="swap"]');
  for(const [k,v] of [['first','R'],['second','C']])await host.frameLocator('#filter').locator('#'+k).selectOption(v);
  await rc('#repair');await sample('high');await score(4);
  const drive=await launch('drive');
  const contact=async ns=>{for(const n of ns)await drive('[data-pin="'+n+'"]')};
  for(const n of [1,2]){
    await drive('[data-guess="'+n+'"]');await contact('czxz');await drive('#next');
  }
  await drive('[data-guess="0"]');await contact('xpxz');await drive('#off');await contact('xz');await drive('#end');await score(5);
  await launch('light');
  const frame=await (await host.locator('#light').elementHandle()).contentFrame();
  await completeLight(frame,touch);
  await score(6);
  await act('#bench');
  await host.frameLocator('.lab-work iframe:visible').locator('#projectTitle').filter({hasText:/自动夜灯/}).waitFor();
  await act('[data-action=back]');
  await launch('exam');await host.locator('#progress').filter({hasText:'验收通过'}).waitFor();
  await focusShot('exam');
  const pending=page.waitForEvent('download');await act('#export');
  const download=await pending;
  const csv=fs.readFileSync(await download.path(),'utf8');
  assert.ok(csv.includes('整章","通过'));assert.equal(csv.split('\r\n').length,13);
  await act('#assess [type=reset]');await score(6);
  assert.doesNotMatch(await host.locator('#progress').innerText(),/验收通过/);
  await launch('pulls');await hit(host.frameLocator('#pulls'),'#reset');await score(5);
  await launch('filter');await rc('[data-stage="0"]');
  await host.frameLocator('#filter').locator('#c').selectOption('10');await score(4);
  await launch('exam');
  const again=page.waitForEvent('download');await act('#export');
  const updated=fs.readFileSync(await (await again).path(),'utf8');
  assert.ok(updated.includes('2.4 RC 滤波","未完成'));
  assert.ok(updated.includes('整章","未通过'));
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'six experiments, weak pull, optional fault, night project, bench, assessment, CSV, reset');
 }catch(e){console.error(width,errors,await host.locator('#score').innerText().catch(()=>''));await focusShot('fail');throw e}
 finally{await context.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{for(const [w,h] of [[1366,768],[390,844],[320,740]])await journey(browser,w,h)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
