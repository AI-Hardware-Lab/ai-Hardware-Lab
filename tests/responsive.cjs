'use strict';
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
let chromium;
try{chromium=require('playwright').chromium}catch{chromium=require(path.resolve(process.execPath,'../../node_modules/playwright')).chromium}
const file=require('./target.cjs');
const url=pathToFileURL(file).href;
const shotDir=process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir();
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
   const c=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true});
   const page=await c.newPage(),errors=[];
   page.on("pageerror",err=>{errors.push('Page '+err.message);console.error(err.stack?.slice(0,420))});
   page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,200))});
   await page.route(/^https?:/,r=>r.abort());
   page.setDefaultTimeout(6000);
   const q=s=>page.locator(s),click=s=>q(s).click(),child=()=>page.frames().find(f=>f.url()==='about:srcdoc');
   const api=()=>child().evaluate(()=>PulseWorkbench.inspect());
   const image=async n=>{await page.waitForTimeout(130);await page.screenshot({path:path.join(shotDir,'pl-'+n+'.png')})};
   const launch=async mode=>{await click('[data-enter="'+mode+'"]');await page.waitForFunction(()=>!!document.querySelector('iframe')?.contentWindow?.PulseWorkbench);await q('#loadingBoard').waitFor({state:'hidden'})};
   const go=async n=>{await page.evaluate(num=>go(num-1),n);await page.waitForFunction(num=>id===num-1&&active===course[id],n)};
   const switchLab=async n=>{await q('#deskJump').selectOption(String(n));await page.waitForFunction(n=>Number(document.getElementById('deskJump').value)===n&&document.querySelector('iframe')?.contentWindow?.PulseWorkbench&&document.getElementById('loadingBoard').hidden,n)};
   const finish=()=>{assert.deepEqual(errors,[]);console.log('All checks OK')};
   await page.goto(url);
   await page.waitForFunction(()=>!!window.PulseHub);
   const faults=[],shapes=[];
   async function check(width,height,label){
     const a=await page.evaluate(()=>{
       const root=document.documentElement;
       const spill=el=>{let p=el.getBoundingClientRect();return p.width&&p.height&&(p.left<-1||p.right>innerWidth+1||p.top<-.2||p.bottom>innerHeight+1)};
       const active=!document.querySelector('#studio').hidden;
       const bad=active?[...document.querySelectorAll('#deskTop button,#deskAction button,#deskJump')].filter(spill).map(b=>b.id||b.dataset.work):[];
       const child=active?document.getElementById('workbench').contentDocument:null;
       const dim=el=>{const r=el.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)]};
       const area=child&&dim(child.getElementById('circuit'));
       const c=child&&child.documentElement;
       const childW=c?c.scrollWidth-c.clientWidth:0;
       return {area,bad,wide:root.scrollWidth-root.clientWidth,childW,childH:c?c.scrollHeight-c.clientHeight:0};
     });
     shapes.push([width,height,label,a.area]);
     if(a.bad.length||a.wide>1||a.childW>1||a.childH>1||a.area&&(a.area[1]<100||a.area[0]<200))faults.push([width,height,label,a]);
   }
   for(const [width,height] of [[320,740],[390,844],[744,1024],[820,420],[900,700],[1024,768],[1366,768],[1920,1080]]){
     await page.setViewportSize({width,height});
     await page.waitForTimeout(120);
     await check(width,height,'home');
     if(width===390)await image('mobilehome');
     await launch('build');await page.waitForTimeout(175);await check(width,height,'build');
     if(width===390||width===1366||width===820)await image('base'+width);
     if(await q('#closeBrief').isVisible())await click('#closeBrief');
     await page.waitForTimeout(50);await check(width,height,'closed');
     if(width===390||width===1366||width===820||width===320)await image('desk'+width);
     await click('#deskPredict');await click('#closeBrief');await click('#backHome');
   }
   console.log('size results',JSON.stringify(shapes.filter(a=>a[2]==='closed')));
   console.log('Layout issues',JSON.stringify(faults));assert.deepEqual(faults,[]);
   await page.setViewportSize({width:390,height:844});await launch('build');
   if(await q('#closeBrief').isVisible())await click('#closeBrief');
   await child().locator('[data-pin="R3:1"]').click();await child().locator('[data-pin="R2:1"]').click();
   await click('#benchGrade');console.log('Small viewport wiring:',await q('#resultBox').innerText());
   assert.match(await q('#resultBox').innerText(),/接线正确/);
   await click('#showPart');await image('smallprops');
   await click('#backHome');
   const legacy=await c.newPage();
   await legacy.goto(pathToFileURL(path.resolve(__dirname,'../course.html')).href);
   await legacy.locator('#notes').fill('从旧版进入新版本');
   await page.evaluate(()=>{localStorage.removeItem('pulselab:lessons:v2');localStorage.removeItem('pulselab:workbook:v2')});
   await page.reload();await page.waitForFunction(()=>!!window.PulseHub);
   console.log('same storage progression',await q('#notes').inputValue());
   assert.equal(await legacy.locator('#notes').inputValue(),'从旧版进入新版本');
   await legacy.close();finish();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
