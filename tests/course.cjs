const {pathToFileURL}=require("node:url");
const path=require("node:path");
let chromium;
try{chromium=require('playwright').chromium}catch{chromium=require(path.resolve(process.execPath,'../../node_modules/playwright')).chromium}
const assert=require("node:assert/strict");
const url=pathToFileURL(require('./target.cjs')).href;
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1366,height:960}});
    const errors=[];
    page.on("pageerror",err=>errors.push('Page '+(err.stack||err.message).slice(0,440)));
    await page.route(/^https?:/,r=>r.abort());
    const shots=async name=>page.screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),name+'.png')});
    await page.goto(url);
    await page.waitForFunction(()=>!!window.PulseHub);
    if(process.env.PULSE_CHECK_MIGRATE){
      await page.evaluate(()=>{localStorage.removeItem(saveKey);localStorage.setItem('dsy-circuits-practice-v1',JSON.stringify({0:{done:true,answer:course[0].quiz[2],note:'跨版记录'}}))});
      await page.reload();assert.equal(await page.locator('#notes').inputValue(),'跨版记录');
      await page.evaluate(()=>{localStorage.removeItem(saveKey);localStorage.removeItem('dsy-circuits-practice-v1')});await page.reload();
    }
    if(errors.length)throw Error(errors.join(' / '));
    const pages=await page.locator('#menu [data-id]').count();
    console.log('Lessons',pages);
    assert.equal(pages,120); page.setDefaultTimeout(4500);
    const goto=async i=>{await page.goto(url+'#'+i);await page.waitForFunction(n=>document.title.startsWith(n+' ·'),i)};
    const $=sel=>page.locator(sel),click=sel=>$(sel).click();
    const pick=async(key,value)=>{
      const [index,buttons]=await page.evaluate(([k,v])=>{let o=active.fields.find(f=>f.key===k);return [o.options.findIndex(item=>item[0]===v),!!o.buttons]},[key,value]);
      assert(index>=0,key+': '+value);
      if(buttons)await click('button[data-control="'+key+'"][data-option="'+index+'"]');
      else await $('select[data-control="'+key+'"]').selectOption(String(index));
    };

    await click('#lookup');
    assert.equal(await $('#findResults article').count(),32);
    await shots('findFaults');
    await click('[data-mode="1"]');assert.equal(await $('#findResults article').count(),82);
    await shots('findParts');
    for(const [txt,dest] of [['IIC',40],['上电就复位',35],['MOS管',13],['SPI',57],['晶振',36],['USB-C',43],['万用表',25],['电池很快没电',54],['串口乱码',56],['ADC',30],['第60课',60],['第120课',120],['Pt100',97],['差分对',95],['TRIAC',105],['4-20mA',102],['电流环',102]]){
      await $('#findText').fill(txt);
      if(!await $('#findResults [data-open-course="'+dest+'"]').count())throw Error('lookup: '+txt+' -> '+(await $('#findResults').innerText()).slice(0,100));
    }
    await $('#findText').fill('xyz999');await click('#clearFilter');
    await $('#findText').fill('第25课');await page.keyboard.press('Enter');await page.waitForFunction(()=>id===24);
    await shots('expanded25');await click('#shortcuts [data-start="59"]');await page.waitForFunction(()=>id===58);await click('#outline');await click('[data-finder="1"]');assert.equal(await $('#findResults article').count(),82);await click('#closeFinder');await click('#shortcuts [data-start="1"]');await page.waitForFunction(()=>id===0);
    await shots('expandedHome');
    console.log('Lookups and route OK');

    await page.goto(url+'#25');await page.waitForFunction(()=>id===24);
    await click('#baselineBtn');await pick('meter',10);assert.equal(await $('.oldval').count(),3);
    assert.match(await $('.oldval').first().innerText(),/1\.667 V/);
    assert.match(await $('#metrics').innerText(),/2\.381 V/);
    await shots('compared');await page.reload();await click('#swapRead');
    assert.match(await $('.oldval').first().innerText(),/2\.381 V/);
    await click('#capture');assert.match(await $('#notes').inputValue(),/对照组/);
    await click('#dropRead');assert.equal(await $('.oldval').count(),0);
    await page.evaluate(()=>{
      for(let j=0;j<course.length;j++){ if(j===58||j===59)continue;
        id=j;show();$('baselineBtn').click();
        const field=active.fields[0],old=p[field.key],opt=field.options.findIndex(([v])=>v!==old);
        if(opt<0)throw Error('no field '+j);
        changeParam(field.key,opt);
        if($('swapRead').disabled)throw Error('cannot compare '+j);
        $('swapRead').click();if(p[field.key]!==old)throw Error('swap failed '+j);
        $('dropRead').click();
      }
    });
    console.log('118 comparisons OK');await page.goto(url+'#1');await page.waitForFunction(()=>id===0);
    const solutions=[null,{}, {r3:20},{pair:2},{r:22},{r:6.8},{r:4.7},{rf:20},{limit:560},{c:47},{cap:100,band:.2,limit:560},{c:100,bridge:1},{rb:1.8},{r:22},{duty:50,ron:.1},{rg:100},{clamp:5},{vin:4},{duty:50,ind:68},{duty:50,ind:68},{gate:'XOR',high:3},{fs:5000,bits:12},{bus:'I²C',hz:400},{layout:1},{mid:1.05,band:.15}];
    solutions.push(...[{"r":100,"meter":10},{"cp":10},{"four":1},{"gain":100},{"gbw":2},{"us":10},{"c":47,"esr":20},{"ms":3},{"theta":35},{"l":1},{"th":2.9,"delay":2},{"c1":18,"c2":18},{"c":47},{"c":100},{"rin":560},{"count":2},{"drive":2,"lo":2.2,"hi":4.7},{"rb":560},{"rd2":1},{"method":"pmos","sign":-1},{"rs":3.3},{"r":12},{"r":22},{"dt":100},{"ext":39},{"cm":1},{"w":1},{"tol":1,"corner":1},{"nom":10},{"iq":5,"led":0},{"rb":68},{"err":-2},{"f":20},{"foot":0,"pin":3,"boot":0},{},{}]);
    const more=await page.evaluate(()=>LabTrack.list.map(a=>a.nominal));
    assert.equal(more.length,60);
    solutions.push(...more);
    for(let i=1;i<=pages;i++){
      await goto(i);await page.waitForTimeout(45);
      assert(!/NaN|undefined|Infinity/.test(await $('body').innerText()),'invalid text '+i);
      if([1,25,30,39,52,59,60].includes(i))await shots('lesson'+i);
      if(await $('#circuit').isVisible())await $('#circuit').screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'diag'+i+'.png')});
      if(i>=25)await $('#figure').screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'check'+i+'.png')});
      if(i===1){await click('#check');await pick('probe','PA')}
      if(i===59||i===60){
        const heat=i===60,keys=heat?[3,2,4,1]:[2,3,1];
        for(const [k,value] of keys.entries()){
          if(k!==0)await click('#anotherBoard');
          assert.equal(await page.evaluate(()=>p.caseId),k);assert.equal(await $("#comparison").isHidden(),true);
          assert.equal(await $('#external').isHidden(),true);
          assert.equal((await $('#deck').textContent()).length,0);
          await click('#gradeBoard');assert.match(await $('#caseUpdate').innerText(),/先收集/);
          for(const j of [0,1,2]){
            if(heat){
              if(j===1)await pick('hot',1);
              await click('[data-tp="'+j+'"]');
            }else await pick('probe',j);
            await click('#takePoint');
          }
          assert(await page.evaluate(()=>evidence(caseEntry())));
          await pick('fix',value===1?2:1);
          await click('#gradeBoard');
          assert.equal(await $('#traceMode').isHidden(),true);
          await pick('fix',value);await click('#gradeBoard');
          assert.equal(await $('#traceMode').isHidden(),false);
          assert(await $('#external').isVisible());
          if(k===0){await page.reload();assert.equal(await page.evaluate(()=>caseEntry().solved),true)}
          await click('#traceMode');
          if(heat){
            await click('[data-tp="3"]');await click('#takePoint');
            assert.equal(await page.evaluate(()=>result.actual.on),true);
            await pick('hot',0);await click('#takePoint');assert.equal(await page.evaluate(()=>result.actual.on),false);
          }
          assert.equal(await page.evaluate(()=>caseEntry().verified),true,'case failed '+i+' '+k);
          if(k===0){await $('#investigate').screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'proof'+i+'.png')})}
        }
        assert.equal(await page.evaluate(()=>s.done),true);
      }else{
        for(const [k,v] of Object.entries(solutions[i]))await pick(k,v);
        if(i===23)await $('#figure').screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'check23b.png')});
        await click('#check');const val=await $('#status').innerText();
        assert.match(val,/验证通过/,'failed #'+i+' '+val);
      }
      const beforeCapture=await $('#notes').inputValue();
      await click('#capture');assert.ok((await $('#notes').inputValue()).length>beforeCapture.length,'journal '+i);
      if(i===1){
        await page.reload();
        assert((await $('#notes').inputValue()).includes('3.333 V'));
        await click('#openPractice');await click('#submitStep');assert.match(await $('#response').innerText(),/先作答/);
        await click('#tip summary'); await shots('exercise');
        let j=await page.evaluate(()=>(active.problems[0].index+1)%3);
        await $('#ansFields input').nth(j).check();await click('#submitStep');
        assert.match(await $('#feedbackTitle').innerText(),/加入错题本/);
        await page.reload();await goto(2);await click('#wrong');await click('#wrongList button');
        assert.equal(await page.evaluate(()=>id),0);
        assert.equal(await $('#solution').isHidden(),true);
        const correct=await page.evaluate(()=>active.problems[0].index);await $('#ansFields input').nth(correct).check();await click('#submitStep');
        assert.equal(await page.evaluate(()=>wrongQuestions().length),0);
        await click('#nextStep');await $('#ansFields input').fill('abc');await click('#submitStep');
        assert.match(await $('#response').innerText(),/只填数值/);
        await $('#ansFields input').fill(String(await page.evaluate(()=>active.problems[1].n)));await click('#submitStep');
        await click('#nextStep');await $('#ansFields input').nth(await page.evaluate(()=>active.problems[2].index)).check();await click('#submitStep');
        await click('#nextStep');await $('#ansFields textarea').fill('先确定参考点。');await page.reload();
        assert.equal(await $('#ansFields textarea').inputValue(),'先确定参考点。');
        await click('#submitStep');await click('#reviewLater');await click('#wrong');await click('#wrongList button');await $('#ansFields textarea').fill('红笔电位减去黑笔电位');await click('#submitStep');await click('#gotIt');await shots('graded');
      }else{
        let test=await page.evaluate(()=>{
          for(let k=0;k<4;k++){
            $('qnav').children[k].click();
            const q=active.problems[k];
            if(!q.h||!q.a||!q.q||!$('solution').hidden||!$('tip').hidden&&$('tip').open)throw Error(k+' missing feedback or hint');
            if(q.choices){if(q.choices.length!==3||!q.choices[q.index])throw Error(q.q+' choices '+q.choices);$('ansFields').querySelectorAll('input')[q.index].click()}
            else{
              const n=$('ansFields').querySelector('input,textarea');
              n.value=k===1?String(q.n):'测试笔记';
              n.dispatchEvent(new Event('input',{bubbles:true}));
            }
            $('submitStep').click();
            if(k===3)$('gotIt').click();
            if(!s.exercises[k].ok)throw Error(k+' failed '+q.q);
          }
          return [id,complete(id),$('counter').textContent];
        });
        assert.equal(test[1],true,'incomplete lesson '+i);
      }
      if(i%5===0)console.log(i,await $('#counter').innerText());
      if([11,16,17,18,19].includes(i))await $('#circuit').screenshot({path:path.join(process.env.PULSE_SCREEN_DIR||require('node:os').tmpdir(),'check'+i+'.png')});
      if(i===18||i===61||i===120){
        if(!await $('#external').evaluate(x=>x.open))await click('#external summary');const [dl]=await Promise.all([page.waitForEvent('download'),click('#download')]);
        const content=require('node:fs').readFileSync(await dl.path(),'utf8');
        assert.equal(content.trim(),(await $('#deck').textContent()).trim());if(i>60){assert.ok(dl.suggestedFilename().endsWith('.json'));assert.ok(JSON.parse(content).parts.length>1)}
      }
    }
    const [doc]=await Promise.all([page.waitForEvent('download'),click('#export')]);
    const notes=require('node:fs').readFileSync(await doc.path(),'utf8');
    assert(notes.includes('红笔电位减去黑笔电位'));assert.equal((notes.match(/（已掌握）/g)||[]).length,480);
    await page.reload();await click('#outline');assert.match(await $('#route').innerText(),/480 \/ 480/);assert.equal(await page.locator('#route .chapter').count(),40);
    assert.equal(await page.locator('#route .chapter [data-index]').count(),120);
    assert.match(await $('#route .chapter [data-index="119"]').innerText(),/120.*4\/4/);
    await shots('plan');await click('#close');
    const downloaded=await page.evaluate(text=>LabPack.parse(text,course).entries.length,notes);
    console.log('Notes recognized',downloaded);
    await click('#backupBtn');
    const [bundle]=await Promise.all([page.waitForEvent('download'),click('#writePack')]);
    const saved=require('node:fs').readFileSync(await bundle.path(),'utf8');
    await page.evaluate(()=>{localStorage.removeItem(saveKey);localStorage.removeItem('pulselab:workbook:v2')});await page.reload();
    await click('#backupBtn');await $('#packFile').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(saved)});
    await click('#applyPack');await click('[data-close="restoreDialog"]');
    assert.equal(await page.evaluate(()=>course.filter((l,i)=>complete(i)).length),120);
    console.log('Completed, retained, exported and restored');
    for(const w of [320,390,745,1024]){
      await page.setViewportSize({width:w,height:820});
      const wide=await page.evaluate(async ()=>{
        const problems=[];
        for(let i=0;i<course.length;i++){
          id=i;show();
          if(document.documentElement.scrollWidth>innerWidth+1)problems.push([i+1,document.documentElement.scrollWidth]);
        }
        return problems;
      });console.log('width',w,JSON.stringify(wide));assert.deepEqual(wide,[]);

      if(w===320||w===390){
        await page.evaluate(()=>{id=59;show()});await shots('narrowCase'+w);
        await click('#lookup');await $('#findText').fill('复位');await shots('find'+w);await click('#closeFinder');
      }
      await page.evaluate(()=>{id=4;show()});await shots('small'+w+'-5');await click('#openPractice');await shots('small'+w+'-ex');
    }
    await page.evaluate(()=>{localStorage.setItem(saveKey,JSON.stringify({0:{done:true,answer:course[0].quiz[2],note:'旧笔记保留'}}))});
    await goto(1);await page.evaluate(()=>{localStorage.setItem(saveKey,JSON.stringify({0:{done:true,answer:course[0].quiz[2],note:'旧笔记保留'}}))});
    await page.reload();assert.equal(await $('#notes').inputValue(),'旧笔记保留');assert.equal(await page.evaluate(()=>answeredCount(0)),1);
    console.log('Legacy OK. Errors',errors);assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
