'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const page=fs.readFileSync(path.resolve(process.argv[2]||path.join(__dirname,'index.html')),'utf8');
const RC=vm.runInNewContext(page.match(/<script id="model">([\s\S]+?)<\/script>/)[1]+'\nRC');
const near=(a,b,eps=1e-10)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
test('独立离线页不加载外部代码，不读写学习档案',()=>{
 assert.doesNotMatch(page,/<(?:script|img|iframe|link)\b[^>]*\s(?:href|src)=|localStorage|sessionStorage|fetch\s*\(|indexedDB/);
});
test('两次独立输入下，1 ms 满足两项，太快放过毛刺，太慢漏掉真信号',()=>{
 assert.equal(RC.tau(10,100),1);
 for(const [c,short,long] of [[10,false,true],[100,true,true],[1000,true,false]]){
   const tau=RC.tau(10,c);
   for(const [source,want] of [['pulse',short],['held',long]]){
     const time=RC.target(tau,source);
     const {a,b}=RC.sample(tau,source,'low',time);
     assert.equal(a,3.3);
     assert.equal(RC.pass(source,b),want);
     if(c===100)near(b,source==='pulse'?.3140365204813334:2.8533935653191778);
   }
 }
 assert.equal(RC.pass('pulse',.8),false);
 assert.equal(RC.pass('held',2),true);
});
test('毛刺结束前后电容电压连续，回落后由已有电荷开始放电',()=>{
 const before=RC.sample(1,'pulse','low',.1);
 const after=RC.sample(1,'pulse','low',.1+1e-12);
 near(before.b,after.b);assert.equal(before.a,3.3);assert.equal(after.a,0);
 near(RC.sample(1,'pulse','low',1.1).b,before.b/Math.E);
});
test('按读点分档，核对故障与正确接法及负脉冲',()=>{
 for(const [source,lp,hp,lpBand,hpBand] of [['rise',2.086,1.214,'high','low'],['fall',1.214,-1.214,'low','neg']]){
   for(const [mode,want,band] of [['low',lp,lpBand],['high',hp,hpBand]]){
     const v=RC.sample(1,source,mode,1);
     near(v.b,want,.0005);assert.equal(RC.band(v.b),band);
   }
 }
 assert.equal(RC.band(1.65),'high');assert.equal(RC.band(0),'low');
});
test('九组参数、两种阶跃，高低通叠加还原输入，电容初值和终值正确',()=>{
 for(const r of [1,10,47])for(const c of [10,100,1000])for(const src of ['rise','fall']){
   const tau=RC.tau(r,c);
   for(const steps of [0,.1,1,2,5,40]){
     const l=RC.sample(tau,src,'low',steps*tau),h=RC.sample(tau,src,'high',steps*tau);
     near(l.b+h.b,l.a);near(l.b,h.cap);
     if(steps===0)near(l.b,src==='rise'?0:3.3);
     if(steps===40)near(l.b,l.a);
   }
 }
});
