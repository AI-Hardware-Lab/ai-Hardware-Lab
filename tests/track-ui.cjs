'use strict';
module.exports=async({page,q,click,assert,image,go,api,launch,child,fs})=>{
 const total=await page.evaluate(()=>course.length);
 console.log('testing course extension',total);
 await page.setViewportSize({width:1440,height:960});
 for(const num of [61,62,63,65,68,72,75,82,87,90,93,94,95,98,106,108,112,117,120].filter(n=>n<=total)){
   await go(num);await page.waitForFunction(()=>!!active.applied);
   await image('board'+num);const btn=q('#advancedView [data-display="0"]');
   await btn.click();await q('.trackedBoard svg').waitFor();
   if(await q('#advancedView [data-display="1"]').count()){
     await image('net'+num);
     const before=await q('#notes').inputValue();
     await click('#capture');assert.ok((await q('#notes').inputValue()).length>before.length,'circuit notes '+num);
     await click('#advancedView [data-display="1"]');const reading=await q('#cursorRead').innerText();
     assert.ok(reading.trim());await click('#capture');assert.ok((await q('#notes').inputValue()).includes(reading),'wave notes '+num);
     await btn.click();
   }
   if(!await q('#external').evaluate(x=>x.open))await click('#external summary');
   const [download]=await Promise.all([page.waitForEvent('download'),click('#download')]);
   assert.ok(download.suggestedFilename().endsWith('.json'));assert.ok(JSON.parse(fs.readFileSync(await download.path(),'utf8')).parts.length);
   await page.evaluate(()=>window.scrollTo(0,0));
   await launch('mirror');const initial=await child().evaluate(()=>PulseWorkbench.inspect());
   assert.ok(!initial.error,initial.error);await click('#benchMeasure');await click('#backHome');
 }
 await page.goto(page.url().split('#')[0]+'#61');await page.reload();await page.waitForFunction(()=>id===60);
 await click('#baselineBtn');
 await page.evaluate(()=>{const a=LabTrack.list[0];const f=active.fields[0];changeParam(f.key,f.options.findIndex(([v])=>v===a.nominal[f.key]))});
 await click('#check');assert.equal(await page.evaluate(()=>s.done),true);
 await page.setViewportSize({width:375,height:800});
 await page.evaluate(()=>window.scrollTo(0,0));await image('new375');
 for(const num of [61,62,63,72,90,100,120].filter(n=>n<=total)){
   await go(num);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+num);
 }
 await page.setViewportSize({width:1440,height:960});await go(1);
 console.log('application course, measurements, export, layout OK');
};
