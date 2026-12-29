'use strict';
module.exports=async({c,fs,url,assert,errors})=>{
 const main=await c.browser().newContext({acceptDownloads:true});
 const open=async()=>{
   const p=await main.newPage();p.setDefaultTimeout(6500);
   p.on('pageerror',err=>errors.push('storage session '+err.message));
   await p.route(/^https?:/,r=>r.abort());
   await p.goto(url);await p.waitForFunction(()=>!!window.Learning);
   return p;
 };
 const take=async(p,btn='#writePack')=>{
   const [d]=await Promise.all([p.waitForEvent('download'),p.click(btn)]);
   return JSON.parse(fs.readFileSync(await d.path(),'utf8').replace(/^\uFEFF/,''));
 };
 const restore=async(p,data)=>{
   await p.locator('#packFile').setInputFiles({name:'copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await p.click('#applyPack');return p.locator('#importState').innerText();
 };
 const close='[data-close="restoreDialog"]';
 try{
   const first=await open();
   await first.evaluate(()=>{
     localStorage.removeItem(saveKey);
     localStorage.setItem('dsy-circuits-practice-v1',JSON.stringify({0:{done:true,answer:course[0].quiz[2],note:'原始课程'}}));
   });
   await first.reload();await first.waitForFunction(()=>!!window.Learning);
   assert.equal(await first.locator('#notes').inputValue(),'原始课程');
   assert.equal(await first.evaluate(()=>answeredCount(0)),1);
   await first.locator('#notes').fill('第一窗口');
   const newer=await open();
   assert.equal(await newer.locator('#notes').inputValue(),'第一窗口');
   await newer.locator('#notes').fill('第二窗口新内容');
   await newer.evaluate(()=>{
     const g=PulseHub.growth();g.goal=45;
     for(const i of [3,4,7,18,65,12,120,65])LabGrowth.visit(g,i);
     PulseHub.persist();
   });
   await newer.click('#studyLog');
   assert.match(await newer.locator('#learnBody .lcListRow').first().innerText(),/第 65 课/);
   await newer.click('#learnExit');
   await first.locator('#notes').fill('原窗口离线改动');
   await first.click('#backupBtn');
   assert.match(await first.locator('#saveReport').innerText(),/另一窗口/);
   assert.equal((await take(first)).lessons[0].note,'原窗口离线改动');
   await first.close({runBeforeUnload:true});
   await newer.reload();await newer.waitForFunction(()=>!!window.Learning);
   assert.equal(await newer.locator('#notes').inputValue(),'第二窗口新内容');
   assert.equal(await newer.evaluate(()=>PulseHub.growth().goal),45);
   await newer.click('#backupBtn');const saved=await take(newer);await newer.click(close);
   for(const k of ['pulselab:lessons:v2','pulselab:workbook:v2']){
     await newer.evaluate(key=>localStorage.setItem(key,'{"broken":'),k);
     await newer.reload();await newer.waitForFunction(()=>!!window.Learning);
     assert.equal(await newer.evaluate(()=>PulseHub.stored()),false);
     await newer.locator('#notes').fill('临时记录');await newer.click('#backupBtn');
     assert.match(await newer.locator('#saveReport').innerText(),/保留原数据/);
     assert.equal(await newer.evaluate(key=>localStorage.getItem(key),k),'{"broken":');
     assert.equal((await take(newer,'#saveRaw'))[k.includes('lessons')?'lessons':'workbook'],'{"broken":');
     assert.match(await restore(newer,saved),/已恢复/);await newer.click(close);
     assert.equal(await newer.locator('#notes').inputValue(),'第二窗口新内容');
     assert.equal(await newer.evaluate(()=>PulseHub.stored()),true);
   }
   // Simulate the second write of an import failing with a full disk.
   await newer.locator('#notes').fill('配额不足时要保留我');
   await newer.click('#backupBtn');
   await newer.evaluate(()=>{
     const write=Storage.prototype.setItem;
     Storage.prototype.setItem=function(k,v){
       if(k===LabLocal.work)throw new DOMException('Test quota','QuotaExceededError');
       return write.call(this,k,v);
     };
   });
   const other=structuredClone(saved);other.book.growth.goal=90;
   assert.match(await restore(newer,other),/存储不足/);
   assert.equal(await newer.evaluate(()=>JSON.parse(localStorage.getItem(saveKey))[0].note),'配额不足时要保留我');
   assert.equal(await newer.evaluate(()=>PulseHub.growth().goal),45);
   const blocked=await open();
   await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Test block','SecurityError')}}));
   await blocked.reload();await blocked.waitForFunction(()=>!!window.Learning);
   await blocked.click('#backupBtn');
   assert.match(await blocked.locator('#saveReport').innerText(),/浏览器限制/);
   assert.match(await restore(blocked,saved),/仅本页有效/);
   await blocked.click(close);assert.equal(await blocked.locator('#notes').inputValue(),'第二窗口新内容');
   await blocked.locator('#notes').fill('临时学习内容');await blocked.click('#backupBtn');
   const temp=await take(blocked);assert.equal(temp.lessons[0].note,'临时学习内容');
   assert.equal(temp.book.growth.goal,45);
   console.log('PASS legacy note, recent course order, two tabs, both corrupt keys, raw export, rollback on quota, blocked storage import/export');
 }finally{await main.close()}
};
