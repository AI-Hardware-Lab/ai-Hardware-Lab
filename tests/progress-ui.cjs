'use strict';
const path=require('node:path'),{pathToFileURL,fileURLToPath}=require('node:url');
module.exports=async({c,fs,url,assert,errors})=>{
 const browser=c.browser(),local=fileURLToPath(url);
 const old=v=>path.join(__dirname,'../archive-'+v,'PulseLab 硬件学习实验室.html');
 const missing=['60','120','v2'].filter(v=>!fs.existsSync(old(v)));
 if(missing.length){console.log('SKIP progress-ui: missing optional fixtures',missing);return;}
 const scratch=fs.mkdtempSync(path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'lab-migration-'));
 const current=path.join(scratch,'本机实验室.html'),same=pathToFileURL(current).href;
 const base=await browser.newContext({acceptDownloads:true,viewport:{width:1366,height:960}});
 const friend=await browser.newContext({acceptDownloads:true,viewport:{width:1366,height:960}});
 const attach=async(ctx,url)=>{
   const page=await ctx.newPage();page.setDefaultTimeout(6500);
   page.on('pageerror',err=>errors.push('progress session '+err.message));
   await page.route(/^https?:/,r=>r.abort());
   await page.goto(url);await page.waitForFunction(()=>!!window.PulseHub);
   return page;
 };
 const read=page=>page.evaluate(()=>({
    last:id+1,n:course.length,a:states[0]?.note,b:states[59]?.note,c:states[119]?.note,
    wrong:wrongQuestions().map(q=>q.i??q.id??q.lesson),
    attempts:states[0]?.exercises?.[0]?.tries,
    right:!!PulseHub.records()[60]?.build,full:!!PulseHub.records()[120]?.design,
    missed:PulseHub.growth().lessons[60]?.miss,answer:PulseHub.growth().lessons[60]?.drill?.a[0],
    x:PulseHub.growth().exams[5]?.history[0]?.[1],project:PulseHub.growth().projects[6]?.memo,
    goal:PulseHub.growth().goal,restore:PulseHub.stored(),
    current:PulseHub.growth().exams[10]?.paper?.index,
    board:JSON.parse(localStorage.getItem('pulselab:workbook:v2')).slots['60.build']?.name,
    layout:PulseHub.growth().layouts[12]?.passed,
    times:LabGrowth.stats(PulseHub.growth()).sec
 }));
 const pack=async page=>{
   await page.click('#backupBtn');
   const [download]=await Promise.all([page.waitForEvent('download'),page.click('#writePack')]);
   const data=fs.readFileSync(await download.path(),'utf8').replace(/^\uFEFF/,'');
   await page.click('[data-close="restoreDialog"]');return JSON.parse(data);
 };
 const openPack=async(page,contents,action='applyPack')=>{
   await page.click('#backupBtn');
   await page.locator('#packFile').setInputFiles({name:'study.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(contents))});
   if(action){await page.click('#'+action);if(action==='applyPack')assert.match(await page.locator('#importState').innerText(),/已恢复/)}
   else{await page.locator('#importState.danger').waitFor();assert.ok(await page.locator('#confirmPack').isHidden())}
   await page.click('[data-close="restoreDialog"]');
 };
 const mark='实验笔记测试 <b>普通文本</b> 不是页面标记',more='启动和停机都已复测，保留最后读数。';
 const expectOld=s=>{
   assert.equal(s.n,120);assert.equal(s.a,mark);assert.match(s.b,/模拟旧课数据/);
   assert.ok(s.wrong.length);assert.equal(s.attempts,1);assert.equal(s.right,true);
   assert.equal(s.missed,1);assert.equal(s.answer,'-765');assert.equal(s.x,23);assert.equal(s.goal,30);
   assert.equal(s.project,'RS-485 先核对偏置，再量端接。');assert.ok(s.board);assert.equal(s.restore,true);
   assert.ok(s.times>=90,'learn time survived');
 };
 try{
   // Populate a real v3 60-lesson file using the previous release itself.
   fs.copyFileSync(old('60'),current,fs.constants.COPYFILE_EXCL);
   let page=await attach(base,same);
   assert.equal(await page.evaluate(()=>course.length),60);
   await page.locator('#notes').fill(mark);
   await page.click('#openPractice');
   await page.locator('#ansFields input').nth(await page.evaluate(()=>(active.problems[0].index+1)%3)).check();
   await page.click('#submitStep');
   await page.evaluate(()=>go(59));await page.waitForFunction(()=>id===59);
   await page.locator('#notes').fill('模拟旧课数据，从第 60 课继续。');
   await page.click('[data-enter="build"]');
   await page.waitForFunction(()=>document.querySelector('iframe')?.contentWindow?.PulseWorkbench&&document.getElementById('loadingBoard').hidden);
   await page.evaluate(()=>{
     const board=LabKits.get(60);document.querySelector('iframe').contentWindow.PulseWorkbench.replace(board.doc);
     document.getElementById('benchGrade').click();
   });
   await page.click('#backHome');
   await page.evaluate(()=>{
      const g=PulseHub.growth(),G=LabGrowth;
      G.visit(g,60,G.key(),90);g.goal=30;
      const d=G.newSet(G.lesson(g,60),831);d.a[0]='-765';G.grade(g,60,0);
      const test=G.start(g,5,18076);
      test.a=G.paper(5,test.seed).map(x=>String(x.answer));test.a[0]='';
      G.finish(g,5);
      g.projects[6]={a:['1','1','1'],checked:15,memo:'RS-485 先核对偏置，再量端接。',finished:''};
      PulseHub.persist();save();
   });
   const v3=await pack(page);assert.equal(v3.version,3);assert.ok(v3.book.slots['60.build']);assert.ok(v3.book.progress[60].build);
   await page.close();
   // Replace only an ephemeral test artifact and make no import initially.
   fs.copyFileSync(old('120'),current);
   page=await attach(base,same);const updated=await read(page);
   assert.equal(updated.last,60);expectOld(updated);assert.equal(updated.full,false);
   await page.evaluate(()=>go(119));await page.waitForFunction(()=>id===119);
   await page.locator('#notes').fill(more);
   await page.click('[data-enter="design"]');await page.waitForFunction(()=>!!document.querySelector('iframe')?.contentWindow?.PulseWorkbench&&document.getElementById('loadingBoard').hidden);
   await page.evaluate(()=>{
      const board=LabKits.get(120);document.querySelector('iframe').contentWindow.PulseWorkbench.replace(board.doc);
      document.getElementById('benchGrade').click();
   });
   await page.click('#backHome');
   await page.evaluate(()=>{
      const g=PulseHub.growth(),p=LabGrowth.start(g,10,3412);
      p.index=21;p.a[21]='3';g.layouts[12]={a:['0','0'],tries:2,passed:true};PulseHub.persist();
   });
   await page.reload();const ready=await read(page);expectOld(ready);
   assert.equal(ready.last,120);assert.equal(ready.c,more);assert.equal(ready.current,21);assert.equal(ready.layout,true);assert.equal(ready.full,true);
   const previous=await pack(page);assert.equal(previous.version,3);
   await page.close();
   fs.copyFileSync(local,current);
   page=await attach(base,same);
   const upgraded=await read(page);expectOld(upgraded);
   assert.deepEqual({...upgraded,times:0},{...ready,times:0});assert.ok(upgraded.times>=ready.times);
   const all=await pack(page);assert.equal(all.version,6);
   assert.deepEqual(all.book.slots,previous.book.slots);assert.deepEqual(all.book.progress,previous.book.progress);
   assert.deepEqual(all.book.growth.exams,previous.book.growth.exams);assert.deepEqual(all.book.growth.projects,previous.book.growth.projects);assert.ok(all.book.slots['120.design']);assert.equal(all.lessons.lastLesson,119);
   // A new browser profile gets the course with no learner data.
   const second=await attach(friend,same);
   const clean=await read(second);assert.equal(clean.last,1);assert.ok(!clean.a&&!clean.b&&!clean.c&&!clean.right&&!clean.wrong.length);
   await openPack(second,all,'keepPack');assert.equal((await read(second)).last,1);
   const corrupt=structuredClone(all);corrupt.book.slots['120.design'].parts[0].x='oops';
   await openPack(second,corrupt,null);assert.equal((await read(second)).last,1);
   await openPack(second,v3);expectOld(await read(second));
   await openPack(second,previous);assert.equal((await read(second)).current,21);
   await openPack(second,all);await second.reload();const other=await read(second);expectOld(other);
   assert.equal(other.last,120);assert.equal(other.c,more);assert.equal(other.current,21);assert.equal(other.full,true);assert.equal(other.layout,true);
   // The v2 archive has no growth ledger, but lesson records still import.
   const classic=await browser.newContext({acceptDownloads:true});
   try{
      const orig=await attach(classic,pathToFileURL(old('v2')).href);
      await orig.locator('#notes').fill('v2 旧笔记');const v2=await pack(orig);assert.equal(v2.version,2);
      await openPack(second,v2);await second.reload();assert.equal((await read(second)).a,'v2 旧笔记');
   }finally{await classic.close()}
   console.log('PASS migration file: 60→120(v3)→120(v4), friend clean, cancel/corrupt, v2/v3 import, exam and 120.design survive');
 }finally{
   await base.close();await friend.close();
   if(path.dirname(current)===scratch&&fs.existsSync(current))fs.unlinkSync(current);
   fs.rmdirSync(scratch);
 }
};
