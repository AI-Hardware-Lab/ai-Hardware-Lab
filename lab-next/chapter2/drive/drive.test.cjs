'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const page=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
const source=page.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const {lamp,coil,voltage,polarity}=require('node:vm').runInNewContext(source+'\n({lamp,coil,voltage,polarity})',{},{timeout:1000});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' ≠ '+b);
test('2.5 · 比较低端开关的工作点、控制端电流与损耗',()=>{
 const b=lamp(true),m=lamp(false);
 near(b.drive*6200+0.8,3.3);assert.ok(b.drive>b.current/10);
 near(b.current,1.1/330);near(m.current,1.3/330.5);near(m.drive,0);
 near(m.drop,m.current*0.5);near(b.drop,0.2);
 for(const v of [b,m]){
  near(v.current*330+2+v.drop,3.3);
  near(v.loss,v.current*v.drop);
  for(const a of 'pcxz')for(const k of 'pcxz')
   near(voltage(v,a,k),-voltage(v,k,a));
 }
 assert.ok(b.loss>m.loss);assert.ok(b.current<m.current);
});
test('2.5 · 关断瞬间电流保持，二极管仅在跨过线圈且极性正确时续流',()=>{
 for(const a of 'pcxz')for(const k of 'pcxz')assert.equal(polarity(a,k)==='ok',a==='x'&&k==='p');
 const start=coil('on'),fly=coil('fly'),end=coil('end');
 near(start.current*33+start.drop,3.3);
 near(fly.current,start.current);near(voltage(fly,'x','p'),.7);near(fly.drop,4);
 near(end.current,0);near(end.drop,3.3);
 assert.doesNotMatch(page,/https?:|fetch\s*\(|localStorage|sessionStorage|indexedDB/);
});
