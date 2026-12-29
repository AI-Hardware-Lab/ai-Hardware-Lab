'use strict';
module.exports=async({c,page,q,click,go,launch,child,switchLab,assert,image,fs,errors,url})=>{
 const lc=(cmd)=>q('#learnCenter [data-lc="'+cmd+'"]').first().click();
 const state=()=>page.evaluate(()=>PulseHub.growth()),visible=async s=>assert.ok(await q(s).isVisible(),s);
 const shot=async s=>{await image(s);const overflow=await q('#learnBody').evaluate(x=>x.scrollWidth-x.clientWidth);assert.ok(overflow<=1,s+' overflow '+overflow)};
 await click('#studyLog');await visible('#lcCal');await shot('calendar');await lc('month:-1');await lc('today');
 await lc('review');await q('#lcGoal').selectOption('15');await lc('card');await shot('engcard');
 await lc('drill');await shot('training');await q('input[name="lcAnswer"]').fill('-0.15');
 await click('#lcDrill [type=submit]');await visible('.lcFeedback.retry');await click('#learnExit');
 const state1=await state();assert.equal(state1.goal,15);assert.equal(state1.lessons[1].miss,1);
 await page.reload();await click('#variantHere');await visible('.lcFeedback.retry');await lc('retry');
 for(let i=0;i<4;i++){
   await lc('di:'+i);
   const value=await page.evaluate(i=>LabDrills.fmt(LabDrills.make(1,PulseHub.growth().lessons[1].drill.seed).items[i].answer),i);
   if(i!==3)await q('input[name="lcAnswer"]').fill(value);
   else await q('[name="lcAnswer"][value="'+value+'"]').check();
   await click('#lcDrill [type=submit]');await visible('#lcDrill .lcFeedback.ok');assert.equal(errors.length,0);
 }
 await shot('practiceDone');assert.equal((await state()).lessons[1].revision,1);
 await lc('review');await shot('schedule');await lc('exam');await shot('examGrid');await lc('examStart:1');await shot('exam');
 const qlist=await page.evaluate(()=>LabGrowth.paper(1,PulseHub.growth().exams[1].paper.seed));
 for(let i=0;i<24;i++){
   await lc('ei:'+i);
   const value=String(qlist[i].answer);
   if(i!==1){
     if(qlist[i].options)await q('[name="lcAnswer"][value="'+value+'"]').check();
     else await q('[name="lcAnswer"]').fill(value);
   }
   if(i===5){
     await page.reload();await click('#studyLog');await lc('exam');await lc('paper:1');
     assert.equal((await state()).exams['1'].paper.index,5);
   }
 }
 await lc('preGrade');await lc('finish');await shot('examResult');
 assert.equal((await state()).exams['1'].history[0][1],23);
 await lc('projects');await shot('projectGrid');await lc('project:4');await shot('buckProject');
 for(let i=0;i<3;i++)await q('[data-pfield="'+i+'"]').selectOption("1");
 await q('#projectMemo').fill('记录热回路面积，并检查低频纹波与尖峰。');
 await lc('projectFinish');assert.ok((await q('#pMessage').textContent()).includes('还需要通过'));
 await shot('buckSuccess');
 await lc('dashboard');await shot('dashboard2');await lc('report');await lc('csv');
 await lc('backup');const [backup]=await Promise.all([page.waitForEvent('download'),click('#writePack')]);
 const saved=fs.readFileSync(await backup.path(),'utf8');const pack=JSON.parse(saved.replace(/^\uFEFF/,''));
 assert.equal(pack.version,6);assert.equal(pack.book.growth.exams['1'].history[0][1],23);
 await page.evaluate(()=>{localStorage.removeItem('pulselab:workbook:v2')});await page.reload();await click('#backupBtn');
 await q('#packFile').setInputFiles({name:'progress.json',mimeType:'application/json',buffer:Buffer.from(saved)});await click('#applyPack');await click('[data-close="restoreDialog"]');
 assert.equal((await state()).exams['1'].history[0][1],23);assert.equal((await state()).lessons['1'].revision,1);
 await click('#studyLog');await lc('project:4');assert.ok((await q('#projectMemo').inputValue()).includes('热回路'));
 for(const w of [390,320]){
   await page.setViewportSize({width:w,height:780});
   for(const cmd of ['dashboard','card','drill','review','exam','paper:1','projects','project:4']){
     await lc(cmd);await shot('small'+w+cmd.split(':')[0]);
   }
 }
 await click('#learnExit');await image('home320');
 await page.setViewportSize({width:1440,height:960});console.log('Calendar, drills, exam, project, export, import OK');
};
