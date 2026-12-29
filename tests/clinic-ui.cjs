'use strict';
module.exports=async({page,q,click,assert,image})=>{
 const lc=cmd=>q('#learnCenter [data-lc="'+cmd+'"]').first().click();
 await click('#studyLog');await lc('library');await image('clinic');
 for(const m of ['sheet','layout']){
   const tasks=await page.evaluate(m=>LabClinic[m+'s'],m);
   for(let i=0;i<tasks.length;i++){
     const t=tasks[i],sh=m==='sheet';
     if(!i)await lc(m+':1');
     await lc('cl0:'+(sh?t.answer:t.where));
     if(sh)await q('#clValue').fill(String(t.value));else await lc('cl1:'+t.route);
     if(i===1)await image('task'+m);
     await lc('clSubmit');
     if(!await q('#learnBody .lcFeedback.ok').isVisible())throw Error('not ok '+m+' '+i+' '+await q('#learnBody').innerText());
     if(!i)await image('solved'+m);
     if(i<tasks.length-1)await lc(m+':'+(i+2));else await lc('library');
   }
 }
 await page.setViewportSize({width:320,height:750});
 for(const m of ['sheet','layout']){
    await lc(m+':2');await image('mobile'+m);assert.ok(await q('#learnBody').evaluate(x=>x.scrollWidth<=x.clientWidth+1));await lc('library');
 }
 await click('#learnExit');await page.setViewportSize({width:1440,height:960});
 await page.reload();assert.equal(await page.evaluate(()=>Object.values(PulseHub.growth().sheets).filter(x=>x.passed).length),await page.evaluate(()=>LabClinic.sheets.length));
 console.log('Datasheet and PCB all passed and saved');
};
