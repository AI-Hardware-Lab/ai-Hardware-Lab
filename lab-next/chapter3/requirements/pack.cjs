'use strict';
// The standalone lesson has no parent directory. Remove only that navigation link.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');

function pack(){
  const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  const back='<a id="back" href="../../directory/index.html#ch3">← 学习目录</a>';
  assert.equal(page.split(back).length,2);
  const standalone=page.replace(back,'<span class="tag">第三章 · 独立实验</span>');
  assert.doesNotMatch(standalone,/<[a-z][^>]*\s(?:href|src)\s*=/i);
  return standalone;
}
if(require.main===module){
  const output=process.argv[2];
  if(!output||!output.toLowerCase().endsWith('.html'))throw Error('请指定一个新的 .html 文件名');
  fs.writeFileSync(output,pack(),{flag:'wx'});
}
module.exports=pack;
