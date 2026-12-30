'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').trimEnd().replaceAll('\r\n','\n');
const escScript=str=>str.replace(/<\/script/gi,'<\\/script');
const js=f=>{const code=read(f);new vm.Script(code,{filename:f});return '<script>\n/* '+f+' */\n'+escScript(code)+'\n</script>'};
const change=(s,from,to)=>{if(!s.includes(from))throw Error('找不到课程插入点 '+from);return s.replace(from,()=>to)};
function build(){
 const content=require('./polaris/content.cjs')();
 const pair=['pair','edge','views','plots'].map(f=>js('polaris/'+f+'.js')).join('\n')+
   '\n<script id="sirius40" type="application/json">'+JSON.stringify(content).replaceAll('<','\\u003c')+'</script>'+
   '\n<script id="platform40" type="application/json">'+JSON.stringify(JSON.parse(read('polaris/example.json'))).replaceAll('<','\\u003c')+'</script>';
 const steps=require('./polaris/learning.cjs')();
 const learning='<script>window.LabLearningSteps='+JSON.stringify(steps).replaceAll('<','\\u003c')+';</script>';
 const nav=fs.existsSync(path.join(__dirname,'nav.js'))?js('nav.js'):'';
 const pulse=require('./sim/build.cjs')({embedded:true});
 let host=read('course.html');
 // The source lesson embeds the same navigation for direct file access.
 if(nav)host=host.replace(/\/\/ \[A-NAV-01:FACTORY:START\][\s\S]*?\/\/ \[A-NAV-01:FACTORY:END\]/,'');
 if(!host.includes('[A-NAV-01:CSS:START]')&&fs.existsSync(path.join(__dirname,'nav.css')))host=change(host,'</head>','<style>\n'+read('nav.css')+'\n</style>\n</head>');
 const lib=['sim/devices','sim/device-art','sim/macros','sim/model','sim/engine','sim/boards','kits','measure','grade','synchronize','examples','backup','local','instruments','engineering','packages','design','cards','drills','growth','projects','clinic','track','track-61','track-73','track-85','track-97','track-109','capstones','concepts','path','bridge','motion','roles','challenge','fault-bank','assess','mission','field','pcb','review','stock','mastery','deep','references','inside','inside-art','sheet','sheet-art','product','product-cases','open','open-samples','fan','copper','layout','copper-analysis','board','pcb-check','pcb-fan','boardwork','routing','pcb-art','open-power','system','bench-fit','mentor-catalog','mentor','inverter','motor-study','route'].map(f=>js(f+'.js')).join('\n');
 const desktop='<script id="workbenchSource" type="application/json">'+JSON.stringify(pulse).replaceAll('<','\\u003c')+'</script>';
 host=change(host,'</head>','<style id="mentorTheme">'+read('mentor.css')+'</style><style>\n'+[read('study.css'),read('tools.css'),read('learning.css'),read('track.css'),read('coach.css'),read('plus.css'),read('depth.css'),read('board.css')].join('\n')+'\n</style>\n</head>');
 host=change(host,'<title>硬件基础 · 仿真实验室</title>','<title>PulseLab · 硬件学习实验室</title>');
 host=change(host,'</svg>硬件仿真实验室</div>','</svg><span>PulseLab<small>硬件学习</small></span></div>');
 host=change(host,'<span class="brand">硬件仿真</span>','<span class="brand">PulseLab</span>');
 host=change(host,'<nav id="menu"','<div id="kitCounts" aria-live="polite"></div>\n<div id="plusAccess"><button data-lab="path">能力路线</button><select aria-label="学习模式" data-lab-mode></select></div>\n<nav id="menu"');
 host=change(host,'<button id="openPractice">课后练习</button>','');
 host=change(host,'<button id="export">导出笔记</button>','<button id="export">导出笔记</button><button id="backupBtn">进度备份</button>');
 const [actions,panels]=read('study.html').split('<!-- PANELS -->');
 host=change(host,'<div class="panel bench">',actions+'<div class="panel bench">');
 host=change(host,'<script>',panels+'\n'+read('tools.html')+'\n'+read('learning.html')+'\n'+read('plus.html')+'\n'+desktop+'\n'+lib+'\n'+pair+'\n'+learning+'\n'+nav+'\n<script>');
 host=change(host,"const saveKey='dsy-circuits-practice-v1';","const saveKey='pulselab:lessons:v2';");
 host=change(host,"try{ states=JSON.parse(localStorage.getItem(saveKey)||'{}')||{}; if(typeof states!=='object')states={}; }catch{durable=false}","states=LabLocal.start(course);durable=!LabLocal.message();");
 host=change(host,"try{localStorage.setItem(saveKey,JSON.stringify(states));durable=true}catch{durable=false}","durable=LabLocal.write(saveKey,states);");
 host=change(host,"'仅本次有效，可导出笔记'","(LabLocal.message()||'仅本次有效，请导出完整备份')");
 host=change(host,"document.title=(id+1)+' · '+active.name+' | 硬件仿真实验室';","document.title=(id+1)+' · '+active.name+' | PulseLab 硬件学习';\n  window.PulseHub?.refresh();");
 host=change(host,"$('practiceCount').textContent=","window.PulseHub?.updateReview();\n  $('practiceCount').textContent=");
 host=change(host,"  $('review').showModal();","  window.PulseHub?.appendReview();\n  $('review').showModal();");
 host=change(host,"  $('save').textContent=durable?", "  window.PulseHub?.refreshCounts();\n  $('save').textContent=durable?");
 host=change(host,'<button id="outline">学习路线</button>','<button id="outline">学习路线</button><button id="studyLog">学习记录</button>');
 host=change(host,'<section id="practice"','<section id="mission" class="panel body" aria-label="本课工程训练"></section>\n<section id="practice"');
 host=change(host,'function afterGrade(){',"function afterGrade(){\n  window.LabCoach?.graded();window.Learning?.record([0,1,5,4][s.current],s.exercises[s.current].ok);");
 host=change(host,'if(ok&&!active.bench)s.done=true;', 'if(ok&&!active.bench)s.done=true;window.Learning?.record(active.bench?5:0,ok);');
 // Keep the original standalone course intact. Add a searchable example tab and integrated progress.
 host=change(host,'<button data-mode="2" aria-pressed="false">全部课程</button>','<button data-mode="2" aria-pressed="false">全部课程</button><button data-mode="3" aria-pressed="false">仿真示例</button>');
 host=change(host,'[troubleshoot,partBook,libraryIndex]','[troubleshoot,partBook,libraryIndex,PulseHub.exampleIndex]');
 host=change(host,"'个器件主题','节实验'","'个器件主题','节实验','个示例'");
 host=change(host,"'元件速查','全部课程'","'元件速查','全部课程','仿真示例'");
 host=change(host,"(findMode===2?'，点击进入实验。'","(findMode===3?'，点击试搭，原草稿保留。':findMode===2?'，点击进入实验。'");
 host=change(host,'({j,title,info,ids})=>findMode===2?', '({j,title,info,ids})=>findMode===3?PulseHub.exampleRow(j):findMode===2?');
 host=change(host,"  $('findResults').scrollTop=0;", "  if(q&&findMode===1&&search[3].length)PulseHub.suggest(search[3]);\n  $('findResults').scrollTop=0;");
 host=change(host,"if($('findText').value.trim()){","if($('findText').value.trim()&&findMode!==3){");
 host=change(host,"querySelector('[data-open-course]')?.click()", "querySelector('[data-open-course],[data-trial]')?.click()");
 host=change(host,"  $('plan').showModal();", "  window.PulseHub?.track();\n  $('plan').showModal();");
 host=change(host,'换电脑或移动文件前可导出笔记。','换电脑或移动文件前请在「进度备份」导出 JSON。');
 host=change(host,'已完成 ${completed}', '讲解与练习已完成 ${completed}');
 host=change(host,'错题本还有 ${wrongQuestions().length} 题','课后错题 ${wrongQuestions().length} 道');
 host=require('./upgrade.cjs')(host,change);
 host=change(host,'</head>','<style>'+read('polaris/study40.css')+'\n'+read('polaris/views.css')+'</style>\n</head>');
 host=change(host,'</body>',['hub','probe','tools','learning','coach','plus','motion-ui','assess-ui','field-ui','review-ui','stock-ui','project-ui','mastery-ui','deep-ui','inside-ui','product-ui','open-ui','fan-ui','board-ui','mentor-ui','path-ui'].map(f=>js(f+'.js')).join('\n')+'\n</body>');
 host=change(host,'</body>',js('polaris/study40.js')+'\n</body>');
 for(const m of host.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 return host+'\n';
}
if(require.main===module){
 const target=path.join(__dirname,process.argv.includes('--release')?'PulseLab.html':'preview.html');
 const html=build();
 if(fs.existsSync(target)&&!fs.readFileSync(target,'utf8').includes('id="workbenchSource"'))throw Error('同名文件不属于当前项目');
 fs.writeFileSync(target,html);console.log('已打包',target,Buffer.byteLength(html),'bytes');
}
module.exports=build;
