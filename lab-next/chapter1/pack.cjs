'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');

function pack(full=false){
  const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
  let page=read('index.html').replace('<link rel="stylesheet" href="chapter.css">',()=>'<style>'+read('chapter.css')+'</style>');
  // Read the reviewed, self-contained pre-workbench versions without modifying any checkout.
  const original=read('../index.html');
  const extras={};
  if(!original.includes('workbench.js')) extras[0]=original.replace(/<a id="catalogLink"[^>]*>[^<]*<\/a>/,'');
  if(full){
    function fromGit(rev,name){
      return execFileSync('git',['show',rev+':lab-next/'+name],{cwd:__dirname,encoding:'utf8'});
    }
    extras[0]=fromGit('95d6cc1d483224c15d5f8feb597a59d5435a6f4f','index.html')
      .replace(/<a id="catalogLink"[^>]*>[^<]*<\/a>/,'');
    extras[1]=fromGit('c847d5ba7fae57ad28945df731672c9e2e00fda4','teaching/capacitor.html')
      .replace(/<a [^>]*href="\.\.\/[^"]+"[^>]*>[^<]*<\/a>/g,'');
    extras[2]=fromGit('df19369ab21af60a62d5a529163f2fb63e0a1f2f','diode/index.html');
  }
  // A relative hash inside srcdoc would otherwise navigate to the containing file.
  if(extras[0])extras[0]=extras[0]
    .replace("const night=location.hash==='#night';","const night=window.nightMode===true;")
    .replace("$('next').onclick=()=>location.hash='night';",`
      function changeSample(night){window.nightMode=night;init()}
      $('next').onclick=()=>changeSample(true);
      for(const name of ['aLoop','aNight','other'])$(name).onclick=e=>{
        e.preventDefault();changeSample(e.currentTarget.getAttribute('href')==='#night');
      };`);
  if(extras[2])extras[2]+='<script>document.getElementById("jump").onclick=e=>{e.preventDefault();document.getElementById("records").scrollIntoView()};</script>';
  for(const html of Object.values(extras)){
    if(/<script [^>]*src=|<link [^>]*rel="stylesheet"|<a [^>]*href="(?:\.|directory\/)/i.test(html))
      throw Error('专项含有外部文件依赖，请使用已审阅的独立版本。');
  }
  const data=JSON.stringify(extras).replaceAll('<','\\u003c');
  return page.replace(/<script src="([\w-]+\.js)"><\/script>/g,(_,file)=>{
    const prefix=file==='app.js'?'window.chapterExtras='+data+';\n':'';
    return '<script>\n'+prefix+read(file)+'\n</script>';
  });
}
if(require.main===module){
  const dest=process.argv[2];
  if(!dest||!dest.endsWith('.html'))throw Error('node lab-next/chapter1/pack.cjs <new-output.html> [--full]');
  fs.writeFileSync(dest,pack(process.argv.includes('--full')),{flag:'wx'});
  console.log('Created',dest);
}
module.exports=pack;
