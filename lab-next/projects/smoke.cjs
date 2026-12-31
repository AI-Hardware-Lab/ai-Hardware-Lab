'use strict';
// 新建临时浏览器上下文。所有输入、课程存储和故障均为合成数据。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.join(__dirname,'index.html')).href;
const widths=[1440,1366,390,320];
async function run(browser,width,tmp){
  const ctx=await browser.newContext({viewport:{width,height:width>900?850:844},offline:true,acceptDownloads:true});
  const p=await ctx.newPage(), errors=[], requests=[];
  try{
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>errors.push(e.message));
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) requests.push(r.url())});
    const q=sel=>p.locator(sel), hit=sel=>q(sel).click(), click=id=>hit('#'+id);
    const read=sel=>q(sel).innerText();
    const text=async(sel,re)=>assert.match(await read(sel),re,sel+' '+re);
    const msg=re=>text('#message',re), total=n=>text('#total',new RegExp('^'+n+' / 6'));
    const option=(id,v)=>q('#'+id).selectOption(String(v));
    const step=i=>q('#steps button').nth(i-1).click();
    const fit=async label=>{
      const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(over<=0,label+' horizontal overflow '+over+' at '+width);
    };
    const photo=async label=>{
      await fit(label);
      if(process.env.PULSE_SCREEN_DIR && [390,1366].includes(width)){
        await p.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR,'library-'+label+'-'+width+'.png'),fullPage:true});
      }
    };
    async function download(id,kind){
      const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);
      assert.equal(file.suggestedFilename(),'PulseLab-D1-'+kind+'.html');
      const target=path.join(tmp,width+'-'+kind+'.html');
      await file.saveAs(target);
      const report=await fs.readFile(target,'utf8');
      assert.doesNotMatch(report,/<script|undefined|NaN|https?:|localStorage|file:\/\//i);
      if(kind==='partial') assert.match(report,/尚未全部通过/);
      else{
        assert.match(report,/六步仿真通过/);
        assert.match(report,/旧帧/);
        assert.match(report,/端点校准/);
        assert.match(report,/独立验证/);
        for(const n of [745,2234,2978,3723]) assert.ok(report.includes('>'+n+'<'));
        const rp=await ctx.newPage();
        await rp.goto(pathToFileURL(target).href);
        assert.equal(await rp.locator('svg').count(),4);
        assert.ok(await rp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await rp.close();
        if(process.env.PULSE_SCREEN_DIR && width===1366){
          await fs.copyFile(target,path.join(process.env.PULSE_SCREEN_DIR,'D1-example.html'));
        }
      }
    }
    await p.goto(entry);
    const legacy=await p.evaluate(()=>{
      for(const key of ['pulselab:lessons:v2','pulselab:workbook:v2','pulselab:workspace:1']) localStorage.setItem(key,'{"synthetic":true}');
      return JSON.stringify({...localStorage});
    });
    await p.reload();
    await photo('map');
    const paths=q('#routes button');
    assert.equal(await paths.count(),8);
    for(let i=0;i<8;i++){
      await paths.nth(i).click();
      await fit('route '+i);
      const count=await q('#list button').count();
      if(i===7) assert.equal(count,16);
      if(i===3) assert.doesNotMatch(await read('#chain'),/RS-485/);
      for(let j=0;j<count;j++){
        await q('#list button').nth(j).click();
        const card=await read('#card');
        assert.ok(card.length>55);
        assert.doesNotMatch(card,/undefined/);
        await fit('card '+i+' '+j);
      }
    }
    await paths.first().click();
    await q('#startLab').focus();await p.keyboard.press('Enter');
    await q('#controls #internal').waitFor();
    await total(0);
    await photo('load');
    await download('download','partial');
    await step(6);
    await msg(/尚未通过/);await click('fix');await text('#phase',/C2/);
    await step(1);await click('internal');await msg(/先接完/);
    await q('#controls summary').click();await click('prior');await total(1);
    await click('prior');await total(0);
    await hit('[data-load="90"]');await text('#readout',/2.70 V/);
    await hit('[data-load="40"]');await text('#readout',/2.40 V/);
    await click('empty');await msg(/不能唯一/);await click('internal');await total(1);
    await click('advance');await hit('[data-reason="2"]');await msg(/先看电源，再看复位/);
    for(const i of [0,2,1]){await hit('[data-board="'+i+'"]');await hit('[data-reason="'+i+'"]')}
    await total(2);await photo('board');
    await click('advance');await text('#readout',/2048/);
    const answer=async mv=>{await q('#answer').fill(String(mv));await q('#answer').press('Enter')};
    await answer(500);await msg(/原始码/);
    await answer(1650);await hit('[data-pin="blind"]');await photo('adc');
    assert.equal(await q('#slider').isVisible(),false);
    await answer(2370);await total(3);
    await hit('[data-pin="free"]');await q('#slider').press('End');await text('#readout',/4095/);
    await q('#slider').press('Home');await text('#readout',/0.000 V/);
    await click('advance');
    assert.equal(await q('#first').isDisabled(),true);
    await click('sendWord');await msg(/过早/);
    await option('direction','late');await click('sendWord');await msg(/占线太久/);
    await option('direction','ok');await click('sendWord');await msg(/0x55AA/);
    await click('first');await click('drop');await msg(/旧帧/);await photo('stale');
    await click('recover');await total(4);
    await click('advance');await click('scan');await text('#evidence',/4095/);await photo('old');
    await click('wireFault');await msg(/封顶/);
    await click('rangeFault');await option('shunt',150);await msg(/7.2 mA/);
    await option('supply',10);await msg(/余量不足/);await text('#evidence',/余量不足/);
    await option('supply',15);await option('scale',150);await msg(/回流/);
    await photo('shared');await option('shared',0);await text('#readout',/低端焊盘/);await photo('pcb');
    await click('pcbMode');await text('#readout',/变送器/);
    await total(5);await click('advance');
    assert.ok(await q('#t12').isDisabled());
    await click('t20');assert.ok(await q('#t16').isDisabled());
    await click('t4');await click('t12');assert.ok(await q('#topen').isDisabled());
    await click('t16');await click('topen');await msg(/开路/);
    await click('tdrop');await msg(/旧帧/);await total(5);
    await click('trecover');await total(6);await photo('verified');
    await click('openEdge');await q('#edgeBench').waitFor();
    const send=async(ma,status)=>{
      await q('#edgeMA').fill(String(ma));
      await click('edgeSend');
      assert.equal(await q('#edgeState').getAttribute('data-status'),status);
    };
    await send(0,'open-circuit');await send(3.99,'below-lower-limit');
    await send(22,'above-nominal');await text('#edgeCurrent',/4095/);
    await send(22.1,'over-range');await text('#edgeCurrent',/4095/);
    await option('edgeR',250);await send(16,'over-range');
    await send(10.12,'valid');await text('#edgeCurrent',/3140/);
    await q('#edgeMA').fill('24');assert.ok(await q('#edgeSend').isDisabled());
    await click('edgeClear');
    await send(4,'valid');await q('#edgeMA').fill('16');await click('edgeDrop');
    await text('#edgeState',/旧数据/);await text('#edgeCurrent',/^—$/);
    await text('#edgeHeld',/#1 \/ 745/);await click('edgeDuplicate');
    await text('#edgeState',/旧数据.*重复/);
    await send(12,'valid');await text('#edgeMissing',/#2/);
    await click('edgeLate');await text('#edgeState',/迟到帧已拒绝/);
    await text('#edgeCurrent',/#3 \/ 2234/);await photo('limits');
    await hit('#edgeBench a[href="#lab"]');await q('#advance').waitFor();
    await total(6);await download('advance','verified');
    await click('showLibrary');await q('#mapTitle').waitFor();
    await paths.nth(1).click();await q('#list button').nth(3).click();await click('tryLink');
    await q('#scale').waitFor();await total(6);await option('scale',250);await total(4);
    await option('scale',150);await total(5);
    await click('advance');assert.equal(await q('#t4').isDisabled(),false);
    await click('redo');await click('cancel');await total(5);
    await click('redo');await click('reset');await total(0);
    assert.equal(await p.evaluate(()=>JSON.stringify({...localStorage})),legacy);
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    console.log(width+' px · 8 个视图、16 份说明、六步仿真、边界与重放、异常与重做、2 份报告、存储隔离、零外部请求，全部通过');
  }catch(e){
    console.error('width',width,'errors',errors,'requests',requests);
    throw e;
  }finally{await ctx.close()}
}
(async()=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'pulselab-p40-'));
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{for(const width of widths) await run(browser,width,tmp)}
  finally{
    await browser.close();
    for(const width of widths) for(const type of ['partial','verified']){
      await fs.rm(path.join(tmp,width+'-'+type+'.html'),{force:true});
    }
    await fs.rmdir(tmp);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
