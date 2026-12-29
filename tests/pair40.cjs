'use strict';
// Isolated UI exercise on a file: URL. Includes a fake content pack, never the user's data.
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{pathToFileURL}=require('node:url'),A=require('node:assert/strict');
let chromium;
try{chromium=require('playwright').chromium}catch{chromium=require(path.resolve(process.execPath,'../../node_modules/playwright')).chromium}
const file=require('./target.cjs'),base=pathToFileURL(file).href;
const out=process.env.PULSE_SCREEN_DIR||os.tmpdir(),errors=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:960},acceptDownloads:true});
 const setup=async p=>{
   p.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack?.slice(0,320))});
   await p.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()});
   p.setDefaultTimeout(5500);
 };
 await setup(page);
 const q=x=>page.locator(x),click=x=>q(x).click(),act=k=>q('[data-p40="'+k+'"]').first().click().catch(err=>{throw Error(k+': '+err.message)}),
 field=k=>q('[data-p40field="'+k+'"]'),select=(k,v)=>field(k).selectOption(v),
 choice=(k,v)=>q('[name="'+k+'"][value="'+v+'"]').check(),
 shot=n=>page.screenshot({path:path.join(out,'pair-'+n+'.png')});
 const active=()=>page.evaluate(()=>{const z=PulseHub.growth().pair40;return z.rows[z.active]});
 const state=()=>page.evaluate(()=>PulseHub.growth().pair40);
 const baseline=()=>page.evaluate(()=>{
   const b=JSON.parse(localStorage.getItem(LabLocal.work));
   return JSON.parse(JSON.stringify({p,s,done:complete(39),slots:b.slots,progress:b.progress,lessons:course.length}));
 });
 const ready=()=>page.waitForFunction(()=>!!PulseHub.editor()&&document.querySelector('#loadingBoard').hidden);
 const check=async(label)=>{
   const bad=await page.evaluate(()=>['#pair40','#p40left','#p40right'].map(k=>{const n=document.querySelector(k);return n.scrollWidth-n.clientWidth}));
   A.ok(bad.every(x=>x<=1),label+' overflow '+bad);
   A.doesNotMatch(await q('#pair40').innerText(),/undefined|NaN|Infinity/);
   A.deepEqual(errors,[]);
 };
 const begin=async(bad=false)=>{
   await choice('prediction','1');await act('next');
   if(bad){await choice('probe','2');await act('next');A.equal(await q('.p40trace').count(),0)}
   await choice('probe','0');await act('next');await check('reading');
 };
 const read=async()=>{
   const vals=await q('.p40readings b').allTextContents();
   await field('t30').fill(vals[0].split(' ')[0]);await field('t70').fill(vals[1].split(' ')[0]);
   await choice('definition','1');await act('next');
 };
 const submit=async(t,i,tw='true',iw='true',unit='ns')=>{
   await field('rise').fill(t);await field('current').fill(i);
   await select('timeUnit',unit);await select('currentUnit','mA');await select('timeOK',tw);await select('currentOK',iw);
   await choice('evidence','2');await act('next');await check('result');
 };
 await page.goto(base+'#39');A.equal(await q('#pair40Start').isVisible(),false);
 await page.goto(base+'#40');await q('#pair40Start').waitFor();
 await page.fill('#notes','第40课隔离笔记 <SDA>');
 await click('#fields [data-control="count"][data-option="1"]');await click('#check');
 A.match(await q('#status').innerText(),/验证通过/);
 await click('#openPractice');await q('#ansFields input').nth(1).check();await click('#submitStep');
 await click('[data-enter="build"]');await ready();
 await page.evaluate(()=>{const d=PulseHub.editor().current();d.parts.find(p=>p.id==='R2').value=6800;PulseHub.editor().replace(d)});
 await click('#backHome');await click('#syncCircuit');await ready();await click('#benchMeasure');
 A.match(await q('#resultBox').innerText(),/298\.67/);A.match(await q('#readPair').innerText(),/425\.94/);await click('#backHome');
 const old=await baseline();A.equal(old.lessons,120);A.equal(old.slots['40.build'].parts.find(p=>p.id==='R2').value,6800);
 await shot('entry');await click('#pair40Start');await check('opening');await shot('predict');
 A.deepEqual((await active()).c,{rK:4.7,count:2,cPf:150,tolPct:0,limitNs:300,vddV:3.3,volV:.4,maxMa:3});
 A.equal(await q('.p40trace').count(),0);await q('#p40Case').selectOption('case1');await begin();
 await read();A.equal((await active()).stage,'read');await act('fine');await shot('read');
 A.deepEqual(await q('.p40readings b').allTextContents(),['125.73 ns','424.40 ns','425.94 ns']);
 await act('load');A.equal(await q('.p40load').count(),1);await shot('load');await act('load');
 await act('views');await click('[data-pv="drive"][data-value="low"]');await shot('low');
 A.match(await q('.pvPath').innerText(),/下拉管/);
 await click('[data-pv="drive"][data-value="release"]');await click('[data-pv="tab"][data-value="pcb"]');
 await click('[data-pv="pin"][data-value="2"]');A.match(await q('.pvDetail').innerText(),/寄生/);await shot('pcb');
 await act('bench');await ready();A.equal(await q('#deskPredict').isVisible(),false);await click('#benchMeasure');
 A.match(await q('#resultBox').innerText(),/298\.67/);A.equal(await q('#savePoint').isVisible(),false);
 A.equal(await page.evaluate(()=>PulseHub.note('临时读数')),false);
 await page.evaluate(()=>{const d=PulseHub.editor().current();d.parts.find(p=>p.id==='S1').closed=true;PulseHub.editor().replace(d)});
 await click('#benchMeasure');A.match(await q('#resultBox').innerText(),/重新测量/);
 await click('#backHome');await act('scope');await read();await submit('298.67','1.234');
 A.equal((await active()).credit,'independent');await shot('result');
 await q('#p40Case').selectOption('lesson');A.equal((await active()).credit,'independent');
 await act('retry');await act('hint');await begin();await read();await submit('298.67','1.234');
 A.match(await q('#p40right h3').innerText(),/提示后通过/);
 A.equal((await active()).attempts,2);A.equal(Object.values((await state()).rows).filter(r=>r.credit==='independent').length,1);
 await q('#p40Factor').selectOption('tolPct');await act('swap');A.equal((await active()).caseId,'C');
 await act('hint');await begin();await read();await submit('313.61','1.299','false');
 A.equal((await active()).credit,'assisted');A.match(await q('.p40compare').innerText(),/298.67 → 313.61/);
 await q('#p40Value').selectOption('3.3');await act('swap');A.equal((await active()).caseId,'D');
 await begin(true);await read();await submit('220.19','1.850','true','true','ms');
 A.equal((await active()).credit,'');A.match(await q('.p40errors').innerText(),/ns/);
 await act('retry');await begin();await read();await submit('220.19','1.850');A.equal((await active()).credit,'retry');
 await act('new');A.equal((await active()).caseId,'F');A.doesNotMatch(await q('#pair40').innerText(),/322.95|220.19|1.850/);
 await begin();await act('bench');await ready();await click('#benchMeasure');
 A.match(await q('#resultBox').innerText(),/独立计算/);A.doesNotMatch(await q('#resultBox').innerText(),/322.95/);
 await click('#backHome');await field('t30').fill('17.2');await act('close');A.deepEqual(await baseline(),old);
 console.log('PASS classroom, dual timings, temporary editor, threshold fault, B/C/D independent, assisted, duplicate and wrong unit');
 const expected=await state();
 await click('#backupBtn');
 const [dl]=await Promise.all([page.waitForEvent('download'),click('#writePack')]);
 const buffer=fs.readFileSync(await dl.path());await click('[data-close="restoreDialog"]');
 const other=await browser.newPage();await setup(other);await other.goto(base+'#40');
 await other.click('#backupBtn');await other.locator('#packFile').setInputFiles({name:'pair.json',mimeType:'application/json',buffer});
 await other.click('#applyPack');await other.click('[data-close="restoreDialog"]');await other.reload();
 A.deepEqual(await other.evaluate(()=>PulseHub.growth().pair40),expected);await other.close();
 await page.reload();await click('#pair40Start');A.equal(await field('t30').inputValue(),'17.2');A.equal((await active()).c.cPf,220);
 for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:900});await check('read '+width);
   if(width===390)await shot('phone');
   await act('views');await click('[data-pv="tab"][data-value="pcb"]');await check('board '+width);await act('scope');
 }
 await read();await submit('322.95','1.850','false');A.equal((await active()).credit,'independent');
 await act('new');A.notEqual((await active()).c.cPf,220);
 await q('#p40Case').selectOption('case4');await begin();await read();await submit('95.32','3.867','true','false');
 A.match(await q('#p40right').innerText(),/电流超限/);
 await q('#p40Case').selectOption('case0');await begin();await read();await submit('597.34','0.617','false');
 A.equal((await active()).credit,'independent');
 await act('close');await page.goto(base+'#41');await q('#pair40Start').waitFor({state:'hidden'});
 console.log('PASS A/E/F, switched retest, backup round trip, F draft and mobile layouts');
 const demo=JSON.parse(JSON.stringify(require('../polaris/example.json')));
 demo.title='模块 <测试> & 试题';demo.id='mock40';
 const target=path.join(fs.mkdtempSync(path.join(out,'pair-module-')),'preview.html');
 const src=fs.readFileSync(file,'utf8');
 fs.writeFileSync(target,src.replace(/(<script id="sirius40" type="application\/json">).*?(<\/script>)/s,(_,a,b)=>a+JSON.stringify(demo).replaceAll('<','\\u003c')+b));
 await page.goto(pathToFileURL(target).href+'#40');await click('#pair40Start');A.equal(await q('#p40Title').innerText(),demo.title);
 A.equal((await active()).source,'sirius');await q('#p40Case').selectOption('case0');await begin();await act('fine');await read();await submit('298.67','1.234');
 A.equal((await active()).credit,'independent');A.deepEqual(errors,[]);
 console.log('PASS optional content fixture in a separate offline page, no network requests or page errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
