'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
const probe=require('node:vm').runInNewContext(html.match(/<script id="logic-model">([\s\S]*?)<\/script>/)[1]+'\nprobe',{},{timeout:1000});
test('2.3 · 六种接法的松开与闭合电压。未装电阻时开路无定值',()=>{
 for(const rail of ['up','down'])for(const pull of ['up','down','none'])for(const closed of [false,true]){
  const r=probe(pull,rail,closed);
  const voltage={up:3.3,down:0,none:null};
  assert.equal(r.value,closed?voltage[rail]:voltage[pull]);
  assert.equal(r.level,r.value===null?'Z':r.value>2?'H':'L');
  assert.ok(Math.abs(r.ma-(pull==='none'?0:Math.abs(voltage[pull]-r.value)/10))<1e-12);
 }
});
test('2.3 · 单页不读写旧档或请求外部资源',()=>{
 assert.doesNotMatch(html,/<(?:link|iframe|img)\b|\bsrc\s*=|https?:|localStorage|sessionStorage|fetch\s*\(/i);
});
