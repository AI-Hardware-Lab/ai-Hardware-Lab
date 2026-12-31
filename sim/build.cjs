/* 打包为一个 HTML 文件，无需 npm、服务器或联网资源。 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {Script}=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
function bundle({embedded=false}={}){
  const html=read('index.html')
    // The classroom mounts its own guide and owns the learner's progress.
    .replace(/<!-- standalone -->([\s\S]*?)<!-- \/standalone -->/g,(_,resources)=>embedded?'':resources)
    .replace(/<link rel="stylesheet" href="((?:\.\.\/)?[\w.-]+\.css)">/g,(_,file)=>'<style>\n'+read(file)+'\n</style>')
    .replace(/<script src="((?:\.\.\/)?[\w.-]+\.js)"><\/script>/g,(_,file)=>{
      // As with the HTML resources above, a classroom bundle has its own host.
      const source=read(file);
      const src=embedded?source.replace(/^[ \t]*\/\* standalone \*\/[\s\S]*?\/\* \/standalone \*\/\r?\n/gm,''):source;
      new Script(src,{filename:file});
      return '<script>\n/* '+file+' */\n'+src.replace(/<\/script/gi,'<\\/script')+'\n</script>';
    });
  if(/<script [^>]*src=|<link rel="stylesheet"/i.test(html))throw Error('检测到未打包文件');
  return html;
}
if(require.main===module){
  const output=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'..','PulseLab 电路仿真器.html');
  if(!/\.html?$/i.test(output)||output.toLowerCase()===path.resolve(__dirname,'index.html').toLowerCase())throw Error('请指定独立的 .html 文件路径');
  const html=bundle();
  fs.writeFileSync(output,html);
  console.log(output,Buffer.byteLength(html),'bytes');
}
module.exports=bundle;
