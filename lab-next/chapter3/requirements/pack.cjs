'use strict';
// The standalone lesson has no parent directory. Remove the two course links.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');

function pack(){
  const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
  const back='<a id="back" href="../../directory/index.html#ch3">← 学习目录</a>';
  assert.equal(page.split(back).length,2);
  const standalone=page.replace(back,'<span class="tag">第三章 · 独立实验</span>');
  const offline=standalone.replace('<a href="../power/index.html">下一节 · 3.2 供电和稳压 →</a>','下一节将核对稳压方案与电容选型。');
  assert.doesNotMatch(offline,/<[a-z][^>]*\s(?:href|src)\s*=/i);
  return offline;
}
if(require.main===module){
  const output=process.argv[2];
  if(!output||!output.toLowerCase().endsWith('.html'))throw Error('请指定一个新的 .html 文件名');
  fs.writeFileSync(output,pack(),{flag:'wx'});
}
module.exports=pack;
