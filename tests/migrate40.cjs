'use strict';
// Only disposable Edge contexts and a private temporary HTML copy are used.
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
let chromium;
try { chromium=require('playwright').chromium }
catch { chromium=require(path.resolve(process.execPath,'../../node_modules/playwright')).chromium }
const current=require('./target.cjs');
const prior=path.resolve(__dirname,'../archive-v5/PulseLab 硬件学习实验室.html');
if(!fs.existsSync(prior)){
  console.log('SKIP migrate40: optional archive-v5 fixture unavailable');process.exit(0);
}
const note='v5 第 40 课 · 接收端 SDA <TP2> & 本地 GND';
const explanation='并联后等效上拉变小，总电容也可能改变。此条尚未交卷。';
const baseline={r:4.7,c:150,count:2,ns:300};
const parameters={...baseline,c:200};
const closePack='[data-close="restoreDialog"]';

async function download(page) {
  await page.click('#backupBtn');
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#writePack')]);
  const buffer=fs.readFileSync(await file.path());
  await page.click(closePack);
  return {buffer,data:JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/,''))};
}
async function openBuild(page) {
  await page.click('[data-enter="build"]');
  await page.waitForFunction(()=>!!window.PulseHub?.editor() && document.getElementById('loadingBoard').hidden);
  return page.evaluate(()=>PulseHub.editor().current());
}
async function seedV5(page) {
  await page.waitForFunction(()=>id===39);
  await page.fill('#notes',note);
  await page.click('#fields button[data-control="count"][data-option="1"]');
  await page.click('#check');
  assert.match(await page.innerText('#status'),/验证通过/);
  await page.click('#baselineBtn');
  await page.selectOption('#fields select[data-control="c"]','3');
  await page.click('#openPractice');
  // A correct choice, an incorrect calculation, a correct diagnosis and an unsent draft.
  await page.locator('#ansFields input').nth(1).check();
  await page.click('#submitStep');
  await page.click('#nextStep');
  await page.fill('#ansFields input','123');
  await page.click('#submitStep');
  await page.click('#nextStep');
  await page.locator('#ansFields input').nth(0).check();
  await page.click('#submitStep');
  await page.click('#nextStep');
  await page.fill('#ansFields textarea',explanation);

  // Save through the actual v5 editor and its normal return action, without injecting storage.
  const draft=await openBuild(page);
  const resistor=draft.parts.find(p=>p.id==='R2');
  assert.equal(resistor.value,10000);
  resistor.value=6800;
  await page.evaluate(doc=>PulseHub.editor().replace(doc),draft);
  await page.click('#backHome');
  const previous=await download(page);
  assert.equal(previous.data.version,5);
  assert.deepEqual(previous.data.book.slots['40.build'],draft);
  checkLesson(previous.data.lessons[39]);
  return previous;
}
function checkLesson(lesson) {
  assert.equal(lesson.note,note);
  assert.equal(lesson.done,true);
  assert.deepEqual(lesson.p,parameters);
  assert.deepEqual(lesson.reference,baseline);
  assert.equal(lesson.current,3);
  assert.equal(lesson.answer,1);
  // The importer supplies defaults for omitted fields in an unsubmitted answer.
  assert.deepEqual(lesson.exercises.map(a=>[a.value,!!a.checked,a.ok??null,!!a.wrong,a.tries??0]),[
    ['1',true,true,false,1],['123',true,false,true,1],['0',true,true,false,1],
    [explanation,false,null,false,0]
  ]);
}
async function verify(page,old,mode) {
  for (let pass=0;pass<2;pass++) {
    if (pass) await page.reload();
    await page.waitForFunction(()=>!!window.PulseHub);
    assert.deepEqual(await page.evaluate(()=>[id,course.length,PulseHub.stored(),answeredCount(id),complete(id)]),
      [39,120,true,2,false],mode);
    assert.equal(await page.inputValue('#notes'),note);
    assert.equal(await page.inputValue('#ansFields textarea'),explanation);
    checkLesson(await page.evaluate(()=>states[39]));
  }
  assert.deepEqual(await openBuild(page),old.book.slots['40.build'],mode+' reopened editor');
  await page.click('#backHome');
  const {data}=await download(page);
  assert.equal(data.format,'PulseLab.study');
  assert.equal(data.version,6);
  assert.equal(data.lessons.lastLesson,39);
  checkLesson(data.lessons[39]);
  assert.deepEqual(data.book.slots,old.book.slots,mode+' re-export');
  console.log('PASS',mode,'v5 → v6, lesson 40 parameters, baseline, notes, grades, pending answer, 6.8 kΩ draft, reload and export');
}

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const errors=[];
  const context=async()=>{
    const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:960}});
    await ctx.route(/^https?:/,route=>route.abort());
    return ctx;
  };
  const scratch=fs.mkdtempSync(path.join(process.env.PULSE_SCREEN_DIR||os.tmpdir(),'pl-v5-40-'));
  const file=path.join(scratch,'第40课回归.html'), url=pathToFileURL(file).href;
  async function open(ctx,hash='') {
    const page=await ctx.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.stack||e.message));
    await page.goto(url+hash);
    await page.waitForFunction(()=>!!window.PulseHub);
    return page;
  }
  try {
    const same=await context();
    fs.copyFileSync(prior,file,fs.constants.COPYFILE_EXCL);
    const legacy=await open(same,'#40');
    const structure=page=>page.evaluate(()=>course.map(l=>[l.name,l.fields.map(f=>[f.key,f.options,f.initial]),l.quiz,l.practice?.length]));
    const original=await structure(legacy);
    assert.equal(original.length,120);
    const previous=await seedV5(legacy);
    await legacy.close();
    fs.copyFileSync(current,file);
    const migrated=await open(same);
    assert.deepEqual(await structure(migrated),original);
    console.log('PASS v5 and current 120 titles, order, fields, options, quiz and practice counts');
    await verify(migrated,previous.data,'same path');
    await same.close();

    const fresh=await context();
    const page=await open(fresh);
    assert.deepEqual(await page.evaluate(()=>[id,!!states[39],answeredCount(39)]),[0,false,0]);
    await page.click('#backupBtn');
    await page.locator('#packFile').setInputFiles({name:'old-v5.json',mimeType:'application/json',buffer:previous.buffer});
    await page.click('#applyPack');
    assert.match(await page.innerText('#importState'),/已恢复/);
    await page.click(closePack);
    await verify(page,previous.data,'independent JSON import');
    await fresh.close();
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(scratch);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
