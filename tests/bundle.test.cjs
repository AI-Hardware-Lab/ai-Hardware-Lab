'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('./load-track.cjs');
const html=require('../build.cjs')();
test('main page and embedded workbench run without remote scripts, fonts or companion files',()=>{
 const inner=JSON.parse(html.match(/<script id="workbenchSource" type="application\/json">([\s\S]+?)<\/script>/)[1]);
 for(const page of [html,inner]){
    assert.ok(page.includes('<html'));
    const naked=page.replace(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/gi,'');
    const js=[...page.matchAll(/<script\b([^>]*)>/gi)].map(m=>m[1]).filter(s=>/\bsrc\s*=/.test(s));
    assert.deepEqual(js,[]);
    assert.ok(!/<(?:iframe|img|link|video|audio|source)\b[^>]*(?:src|href)=["'](?!data:|#|blob:)/i.test(naked));
    assert.ok(!/@import\s|url\(\s*['"]?(?:https?:|file:|\.?\/)/i.test(naked));
    assert.ok(!/file:\/\/\/|(?:D|C):[\\/]+(?:Desktop|Users)/i.test(page));
 }
 const preview=path.resolve(__dirname,'../preview.html');
 if(fs.existsSync(preview))assert.ok(fs.readFileSync(preview,'utf8')===html,'rebuild preview before releasing');
});
test('complete archive keeps the last lesson, all 480 saved circuits, answers and ten papers',()=>{
 const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('const saveKey='))[1];
 const labs=new Function('const ResizeObserver=class {observe(){}};const document={getElementById(){}};'+main.split('const saveKey=')[0]+'return course;')();
 assert.equal(labs.length,120);
 const lessons={lastLesson:119},g=LabGrowth.blank(),book={slots:{},progress:{},growth:g};
 for(let n=1;n<=labs.length;n++){
    const k=LabKits.get(n),lab=labs[n-1];
    const p=Object.fromEntries(lab.fields.map(f=>[f.key,f.initial]));
    lessons[n-1]={p,note:'读数 '+n+' · '+lab.name,done:true,current:3,exercises:[0,1,2,3].map(i=>({ok:true,checked:true,value:String(i)}))};
    for(const mode of ['build','fault','reference','design'])book.slots[n+'.'+mode]=k.doc;
    book.progress[n]={build:true,fault:true,design:true,guess:k.correct};
    const r=LabGrowth.lesson(g,n);const d=LabGrowth.newSet(r,343*n);
    d.a=LabDrills.make(n,d.seed).items.map(x=>String(x.answer));
    for(let j=0;j<4;j++)assert.equal(LabGrowth.grade(g,n,j),true);
    LabGrowth.visit(g,n,LabGrowth.key(),n);
 }
 for(let j=1;j<=10;j++){
    const t=LabGrowth.start(g,j,142*j);
    t.a=LabGrowth.paper(j,t.seed).map(x=>String(x.answer));
    assert.equal(LabGrowth.finish(g,j),24);
 }
 const text=LabPack.stringify(lessons,book),restored=LabPack.parse(text,labs);
 assert.equal(restored.lessons.lastLesson,119);assert.equal(Object.keys(restored.book.slots).length,480);
 assert.equal(LabGrowth.stats(restored.book.growth).sec,7260);
 assert.equal(LabGrowth.stats(restored.book.growth).passes,480);
 assert.equal(LabGrowth.stats(restored.book.growth).nowrong,0);
 assert.equal(Object.keys(restored.book.growth.exams).length,10);
 for(let i=0;i<120;i++){
    const r=restored.lessons[i];assert.ok(r.done&&r.exercises.every(e=>e.ok));
    assert.deepEqual(r.p,lessons[i].p);assert.equal(r.note,lessons[i].note);
    assert.equal(restored.book.progress[i+1].design,true);
    assert.ok(restored.book.growth.lessons[i+1].drill.credited);
 }
 assert.ok(Buffer.byteLength(text)<32*1024*1024);
});
