'use strict';
// All storage operations in this suite run in disposable browser contexts.
// Combine an existing complete 120-lesson workbook with the new personal work.
function filled(labs){
 const g=LabGrowth.blank(),book={slots:{},progress:{},growth:g},lessons={lastLesson:119};
 const cr=LabGrowth.key();
 for(let n=1;n<=120;n++){
    const k=LabKits.get(n),lab=labs[n-1];
    const p=Object.fromEntries(lab.fields.map(f=>[f.key,f.initial]));
    lessons[n-1]={p,note:'第 '+n+' 课笔记，保留 <A> & 终点。',done:true,current:3,
       exercises:[0,1,2,3].map(i=>({ok:true,checked:true,value:String(i),tries:1}))};
    for(const mode of ['build','fault','reference','design'])book.slots[n+'.'+mode]=k.doc;
    book.progress[n]={guess:k.correct,build:true,fault:true,design:true};
    const r=LabGrowth.lesson(g,n),t=LabGrowth.newSet(r,427*n);
    t.a=LabDrills.make(n,t.seed).items.map(q=>String(q.answer));
    for(let j=0;j<4;j++)LabGrowth.grade(g,n,j);
    LabGrowth.visit(g,n,cr,n);
    const z=LabDepth.get(g,n),v=LabDepth.sel(n,z.seed,z.option);
    z.note='第 '+n+' 课计算与复测。';z.choice=1;LabDepth.submit(g,n,'reason');
    z.trend=v.trend;z.v=String(v.q.answer);LabDepth.submit(g,n,'transfer');
    const a=LabMastery.open(g,n);
    a.a=LabDrills.make(n,a.seed).items.map(q=>String(q.answer));
    LabMastery.grade(g,n);
    for(const key of ['read','design','fault','review','repair','replace','motion','bom'])LabPath.record(g,n,key,n,true);
    LabProduct.current(g,n).notes='读图工单 '+n;
    if(LabOpen.item(n).id!==8){
       const f=LabOpen.state(g,n),q=LabOpen.question(n,f);
       f.notes='设计依据 '+n;
       LabOpen.put(g,n,LabOpen.example(q).doc,0);
       LabOpen.put(g,n,LabOpen.example(q,true).doc,1);
       f.side=n%2;
    }
 }
 for(let id=1;id<=23;id++)LabInside.state(g,id);
 for(let j=1;j<=10;j++){
    const u=LabGrowth.start(g,j,143*j);
    u.a=LabGrowth.paper(j,u.seed).map(q=>String(q.answer));LabGrowth.finish(g,j);
 }
 for(let j=1;j<=7;j++){
    const m=LabBoard.resolve(g,j,'sample');
    m.row.s=m.d.make('good');m.row.base=m.d.make('bad');
    m.row.memo='对照板 '+j;LabBoard.submit(g,m);
 }
 for(let i=0;i<2;i++){
    LabFan.state(g).side=i;LabFan.put(g,LabFan.example(!!i,i?'ldo':'buck'));
    LabFan.submit(g);
    const m=LabBoard.resolve(g,7,i);
    m.row.s=m.d.make('good');m.row.base=m.d.make('bad');m.row.memo='风扇网表 '+i;LabBoard.submit(g,m);
 }
 return {book,lessons};
}
function pack(){
 require('./load-track.cjs');
 const html=require('../build.cjs')();
 const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('const saveKey='))[1];
 const labs=new Function('const ResizeObserver=class {observe(){}};const document={getElementById(){}};'+main.split('const saveKey=')[0]+'return course;')();
 const {book,lessons}=filled(labs);
 const raw=LabPack.stringify(lessons,book);
 const clean=LabPack.parse(raw,labs);
 return {raw,clean,size:JSON.stringify(clean).length};
}
module.exports=async({c,url,assert,fs,errors})=>{
 const {raw,clean,size}=pack();
 assert.ok(Buffer.byteLength(raw)<32*1024*1024);
 const expected=clean.book.growth.path;
 const check=async page=>{
    const out=await page.evaluate(()=>{
       const app=PulseHub,g=app.growth(),k=LabLocal.work,b=JSON.parse(localStorage.getItem(k)||'null');
       return {ok:app.stored(),reason:app.storageError(),count:Object.keys(b?.slots||{}).length,
          notes:JSON.parse(localStorage.getItem(LabLocal.lessons)||'null'),exams:Object.keys(g.exams||{}).length,
          path:LabPath.clean(g.path)};
    });
    assert.ok(out.ok,out.reason);assert.equal(out.count,480);assert.equal(out.exams,10);
    for(let n=1;n<=120;n++){
       assert.equal(out.notes[n-1].note,clean.lessons[n-1].note);
       assert.ok(out.notes[n-1].exercises.every(x=>x.ok));
       assert.equal(out.path.depth[n].note,expected.depth[n].note);
       assert.equal(out.path.reading[n].notes,expected.reading[n].notes);
       assert.deepEqual(out.path.proficiency[n],expected.proficiency[n]);
       assert.deepEqual(out.path.openwork[n],expected.openwork[n]);
    }
    assert.deepEqual(out.path.internals,expected.internals);
    assert.deepEqual(out.path.boardwork,expected.boardwork);
    assert.deepEqual(out.path.fanlab,expected.fanlab);
 };
 let buffer=Buffer.from(raw);
 for(let i=0;i<2;i++){
    const fresh=await c.browser().newContext({acceptDownloads:true});
    try{
       const page=await fresh.newPage();page.setDefaultTimeout(15000);
       page.on('pageerror',e=>errors.push('archive: '+e.message));
       await page.route(/^https?:/,r=>r.abort());await page.goto(url);
       await page.click('#backupBtn');
       await page.locator('#packFile').setInputFiles({name:'full.json',mimeType:'application/json',buffer});
       await page.click('#applyPack');assert.match(await page.locator('#importState').innerText(),/已恢复/);
       await page.click('[data-close="restoreDialog"]');await page.reload();await check(page);
       if(i===0){
          await page.click('#backupBtn');
          const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#writePack')]);
          buffer=fs.readFileSync(await dl.path());
       }
    }finally{await fresh.close()}
 }
 assert.deepEqual(errors,[]);
 console.log('PASS combined workbook: 120 notes, 480 circuits, 10 exams, 222 open designs, 2 fan projects, 9 layout drafts in two fresh browsers',size,buffer.length);
};
if(require.main===module){
 const {size,raw,clean}=pack();
 const {path}=clean.book.growth;
 console.log('Archive characters',size,'file bytes',Buffer.byteLength(raw),'open lessons',Object.keys(path.openwork).length,'PCB',Object.keys(path.boardwork));
}
