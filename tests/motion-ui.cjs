'use strict';
module.exports=async({page,q,click,assert,errors,image,go})=>{
 const act=k=>q('#plus [data-pp="'+k+'"]').first().click(),field=k=>q('#plus [data-field='+k+']');
 const set=(k,v)=>field(k).selectOption(String(v));
 const open=(n,t='motion')=>page.evaluate(([n,t])=>PulsePlus.open(t,n),[n,t]);
 const check=async label=>{
   const [width,invalid]=await q('#plusBody').evaluate(el=>[el.scrollWidth-el.clientWidth,/NaN|undefined|Infinity/.test(el.textContent)]);
   assert.ok(width<=1,'plus overflow '+label+' '+width);assert.ok(!invalid,'readings '+label);assert.deepEqual(errors,[]);
 };
 await go(1);await click('#plusOpen');await check(1);await image('motion');
 await act('mr');assert.ok((await q('#mVolt').innerText()).includes('1.667'));await act('ms');assert.match(await q('#mIdx').innerText(),/2 \/ 960/);
 await act('mSwap');await set('member','R3');await act('swOpen');await act('swRun:up');
 assert.match(await q('#swResult').innerText(),/预测正确/);assert.match(await q('#swResult').innerText(),/2.5 V/);await check('swap');await image('swap');
 await act('swUndo');await field('newValue').fill('0');await act('swRun:up');assert.match(await q('#swError').innerText(),/范围/);
 await field('newValue').fill('1kΩ');await act('swRun:down');assert.match(await q('#swResult').innerText(),/预测正确/);
 await set('member','R2');await set('method','remove');await act('swRun:invalid');assert.match(await q('#swResult').innerText(),/已拆除/);
 await open(13);await act('mhigh');await image('mos');await set('part','C1');await act('medge');await image('cap');
 await page.setViewportSize({width:375,height:760});await check(13);await image('motionPhone');
 await open(120);await check(120);await image('motion120Phone');
 await page.setViewportSize({width:1440,height:960});await image('motion120');
 const res=await page.evaluate(()=>{
   let total=0,swaps=0;const bad=[];
   for(let n=1;n<=120;n++){
     PulsePlus.open('motion',n);
     const body=document.getElementById('plusBody');
     if(!body.querySelector('#mSlider'))throw Error(n+' motion '+body.textContent.slice(0,80));
     const sel=body.querySelector('[data-field=part]');
     for(const id of Array.from(sel.options,x=>x.value)){
        const t=body.querySelector('[data-field=part]');t.value=id;t.dispatchEvent(new Event('change',{bubbles:true}));total++;
        const msg=n+' '+id;
        if(!body.querySelector('#mSlider')||/NaN|undefined|Infinity/.test(body.textContent)||body.scrollWidth>body.clientWidth+1)bad.push(msg);
     }
     PulsePlus.open('swap',n);body.querySelector('[data-pp=swRun]').click();
     if(!body.querySelector('#swResult')||body.scrollWidth>body.clientWidth+1)bad.push('swap '+n+' '+body.querySelector('#swError')?.innerText);else swaps++;
   }
   return {total,swaps,bad};
 });
 assert.deepEqual(res.bad,[]);await act('exit');await go(1);
 await page.reload();assert.ok(await page.evaluate(()=>PulseHub.growth().path?.course[1]?.tasks?.replace?.ever));assert.deepEqual(errors,[]);
 console.log('PASS motion parts '+res.total+', before/after '+res.swaps+', open pins / meter / SI units / phone');
};
