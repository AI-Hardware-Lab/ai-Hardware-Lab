'use strict';
// Pack the six experiments and their existing practice simulator without a server.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
function pack({embedded=false}={}){
 const experiments={};
 for(const id of ['reading','divider','pulls','bias','filter','drive','light']){
  const page=read(id+'/index.html');
  assert.ok(page.includes('pulselab:chapter2:completion'),id+' missing completion signal');
  assert.doesNotMatch(page,/<script\b[^>]*\bsrc=|<link rel="stylesheet"/i);
  experiments[id]=page;
 }
 const source=read('index.html');
 const runtime=read('../workbench.js')
  .replace("new URL('../sim/index.html', document.currentScript.src)","new URL('index.html',document.baseURI)")
  .replace('frame.src = url.href;','frame.dataset.practiceQuery = url.search; frame.srcdoc = '+(embedded?'window.parent.getPracticeDocument()':'chapterBench')+';');
 assert.match(runtime,/frame\.srcdoc/);
 let data='const chapterFiles='+json(experiments)+';';
 if(!embedded){
  const sim=require('../../sim/build.cjs')();
  const params='new URLSearchParams(location.search)';
  assert.equal(sim.split(params).length,3);
  const frame=sim.replaceAll(params,'new URLSearchParams(window.frameElement.dataset.practiceQuery)');
  data+='const chapterBench='+json(frame)+';';
 }
 let html=source
  .replace('<link rel="stylesheet" href="../workbench.css">',()=>'<style>'+read('../workbench.css')+'</style>')
  .replace('<script src="../workbench.js"></script>',()=>'<script>'+data+'\n'+runtime+'</script>')
  .replace('panel.src = panel.dataset.page;', 'panel.srcdoc = chapterFiles[id];');
 if(!embedded)html=html.replace('<a id="back" href="../directory/index.html#ch2">← 目录</a>','<strong style="text-align:center;font-size:14px">第二章</strong>');
 assert.ok(html.includes('panel.srcdoc = chapterFiles[id]'));
 assert.doesNotMatch(html,/<script\b[^>]*\bsrc=|<link rel="stylesheet"/i);
 return html;
}
if(require.main===module){
 const file=process.argv[2]&&path.resolve(process.argv[2]);
 if(!file || !/\.html$/i.test(file))throw Error('请指定一个新的 .html 输出路径。');
 fs.writeFileSync(file,pack(),{flag:'wx'});
 console.log(file);
}
module.exports=pack;
