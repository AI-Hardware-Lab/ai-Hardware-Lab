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
   await launch('reference');
   const summary=[],flags=[],cards=[],grid=[];
   for(let j=1;j<=120;j++){
     if(j!==1)await switchLab(j);
     await child().waitForFunction(()=>!!window.PulseWorkbench);
     const initial=await api();
     if(initial.error)flags.push([j,'ref',initial.error]);
     const bounds=await child().evaluate(()=>{
       const svg=document.getElementById('circuit'),r=svg.getBoundingClientRect();
       const rect=el=>{const a=el.getBoundingClientRect();return {x:a.left-r.left,y:a.top-r.top,w:a.width,h:a.height}};
       const intersect=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
       const vis=selector=>Array.from(svg.querySelectorAll(selector));
       const probes=vis('.probe rect').map(rect),terminals=vis('[data-pin] .core').map(rect);
       const bodies=vis('[data-part] .electronic').map(el=>({s:el.closest('[data-part]').dataset.part,b:rect(el)}));
       const labels=vis('.label').map(el=>({s:el.textContent,p:el.closest('[data-part]').dataset.part,b:rect(el)}));
       const outside=a=>a.x<-.1||a.x+a.w>r.width+.1||a.y<-.1||a.y+a.h>r.height+.1;
       const all=[...terminals,...probes,...labels.map(l=>l.b)];
       const problems=all.some(outside)?['clip']:[];
       for(let a=0;a<labels.length;a++){
         const l=labels[a];
         for(const m of labels.slice(a+1))if(intersect(l.b,m.b)>15)problems.push('label '+l.p+'/'+m.p);
         if(probes.some(q=>intersect(l.b,q)>5))problems.push('probe-label '+l.p);
       }
       for(const t of bodies)if(probes.some(q=>intersect(t.b,q)>20))problems.push('probe-body '+t.s);
       if(probes.length===2&&intersect(probes[0],probes[1])>2)problems.push('probe-pair');
       const tools=rect(document.getElementById('tools'));
       if(all.some(b=>intersect(b,tools)>9))problems.push('toolbar');
       return {problems,models:bodies.length,pins:terminals.length};
     });
     if(bounds.problems.length)cards.push([j,bounds.problems.join(',')]);
     if(process.env.PULSE_SCREEN_DIR){
        const shot=child().locator('#circuit');await shot.screenshot({path:path.join(shotDir,'pl-circuit'+j+'.png'),animations:'disabled'});
     }
     const record=await page.evaluate(async n=>{
       const d=document,click=key=>d.getElementById(key).click(),btn=k=>d.querySelector('[data-work="'+k+'"]').click();
       const editor=d.querySelector('iframe').contentWindow.PulseWorkbench;
       const circuit=LabKits.get(n),checkErrors=[];
       const state=mode=>{
         const err=editor.inspect().error;
         if(n===97&&mode==='missing'&&err?.includes('电流源没有闭合回路'))return; // Expected PT100 exercise, I1 is initially open.
         if(err)checkErrors.push([mode,err]);
       };
       const cell=(name)=>d.getElementById(name);
       const measure=()=>{click('benchMeasure');return cell('readPair').textContent};
       const actual=measure();if(!actual)checkErrors.push(['ref measure',cell('resultBox').textContent]);
       btn('build');state('missing');
       click('benchGrade');if(cell('gradeMarks').querySelectorAll('.verified').length!==0)checkErrors.push(['missing wire PASS']);
       const origin=editor.current();
       const wire=circuit.doc.wires.find(w=>w.from===circuit.detach||w.to===circuit.detach);
       origin.wires.push(wire);editor.replace(origin);state('before fix');
       click('benchGrade');if(cell('gradeMarks').querySelectorAll('.verified').length!==1)checkErrors.push(['value check',cell('resultBox').textContent]);
       const {id:ref,key:k}=circuit.adjust;origin.parts.find(o=>o.id===ref)[k]=circuit.doc.parts.find(o=>o.id===ref)[k];editor.replace(origin);state('build');
       click('benchGrade');if(!cell('resultBox').innerText.includes('实搭通过'))checkErrors.push(['build reject',cell('resultBox').innerText]);
       click('savePoint');if(!cell('notes').value.includes('【实搭挑战】'))checkErrors.push(['no note']);
       d.querySelector('[data-guess="'+circuit.correct+'"]').click();
       btn('fault');state('fault');click('benchGrade');click('snapshotFault');
       cell('suspect').value=circuit.fault.id;click('judgeFault');click('gradeAgain');
       if(!cell('resultBox').textContent.includes('再检查'))checkErrors.push(['unrepaired fault',cell('resultBox').textContent]);
       editor.replace(circuit.doc);click('benchGrade');state('repaired');
       if(!cell('resultBox').textContent.includes('修复通过'))checkErrors.push(['repair reject',cell('resultBox').textContent]);
       btn('design');state('design start');
       if(!cell('designSpec').textContent.includes('允许调节'))checkErrors.push(['design card']);
       click('benchGrade');if(cell('resultBox').textContent.includes('设计通过'))checkErrors.push(['design false positive']);
       editor.replace(circuit.doc);click('benchGrade');state('design accepted');
       if(!cell('resultBox').textContent.includes('设计通过'))checkErrors.push(['design rejected',cell('resultBox').textContent]);
       btn('reference');
       return [checkErrors,actual];
     },j);
     if(record[0].length)flags.push([j,...record[0]]);
     summary.push(record[1]);
     if(j%10===0)console.log('verified',j);
   }
   const status=await q('#kitCounts').innerText();console.log(status,'boards',summary.length);
   console.log('Geometry review',JSON.stringify(cards));
   console.log('Controls',JSON.stringify(flags));
   if(process.env.PULSE_SCREEN_DIR)fs.writeFileSync(path.join(shotDir,'pl-report.json'),JSON.stringify({cards,flags,summary}));
   await click('#backHome');await page.reload();await page.waitForFunction(()=>!!window.PulseHub);
   const book=await page.evaluate(()=>JSON.parse(localStorage.getItem('pulselab:workbook:v2')));
   assert.equal(Object.keys(book.progress).filter(j=>book.progress[j].build&&book.progress[j].fault&&book.progress[j].design).length,120);
   const proj=await page.evaluate(()=>{
      const results=[];
      Learning.open('projects');
      for(const item of LabProjects.list){
        Learning.open('project',item.id);
        for(const sel of document.querySelectorAll('[data-pfield]')){sel.value='1';sel.dispatchEvent(new Event('change',{bubbles:true}))}
        const box=document.querySelector('#projectMemo');box.value='核对原理图和工作台数据，记录了项目测量值与边界条件。';box.dispatchEvent(new Event('input',{bubbles:true}));
        document.querySelector('[data-lc=projectFinish]').click();
        if(!PulseHub.growth().projects[item.id].finished)results.push(item.id);
      }
      document.querySelector('#learnExit').click();return results;
   });
   assert.deepEqual(proj,[]);console.log('All integrated project acceptances OK');
   for(let n=1;n<=120;n++){
     if(n===59||n===60)continue;
     await go(n);await launch('mirror');
     const r=await api();if(r.error)flags.push([n,'linked',r.error]);
     await click('#benchMeasure');if(!await q('#readPair').innerText())flags.push([n,'no meter']);
     await click('#backHome');
   }
   console.log('118 mirror routes verified');
   await launch('free');
   const examples=await q('[data-sample]').count();assert.equal(examples,163);
   for(let j=0;j<examples;j++){
     if(j)await click('#benchGrade');
     await click('[data-sample="'+j+'"]');const r=await api();if(r.error)flags.push([j,'example',r.error]);
   }
   console.log(examples+' samples verified');
   assert.deepEqual(flags,[]);assert.deepEqual(cards,[]);
   finish();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
