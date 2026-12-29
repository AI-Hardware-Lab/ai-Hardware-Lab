'use strict';
// Upgrade the embedded course without editing a user's previous standalone copy.
module.exports=(host,change)=>{
 const edit=(from,to)=>{host=change(host,from,to)};
 edit("const saveKey='pulselab:lessons:v2';","LabTrack.install({teach,deeper,sel,num,ask,diag,explain});\nconst saveKey='pulselab:lessons:v2';");
 edit('<figure id="figure">','<div id="advancedView" hidden></div><figure id="figure">');
 edit('<summary>进阶练习 · 用 ngspice 复现当前电路</summary>','<summary id="externalTitle">进阶练习 · 用 ngspice 复现当前电路</summary>');
 edit('<p>网表会跟随上面的参数变化。','<p id="spiceCommand">网表会跟随上面的参数变化。');
 edit("  if(result.svg)$('figure').innerHTML=result.svg;\n  else mountScope(result.scope);","  LabTrack.show(active,result,mountScope);");
 edit("'lab-'+(id+1)+'.cir');","'lab-'+(id+1)+(active.applied?'.json':'.cir'));");
 edit('各课的进阶部分可导出对应的 ngspice 网表。','前 60 课可导出 ngspice 教学网表，其余课程可导出与讲解同步的 PulseLab 电路工程。');
 edit('(?:第)?\\d{1,2}(?:课|节)?','(?:第)?\\d{1,3}(?:课|节)?');
 edit('0*(\\d{1,2})(?:课|节)?','0*(\\d{1,3})(?:课|节)?');
 edit("常用硬件与首板调试 · 第 25 至 60 课</h3>':''","常用硬件与首板调试 · 第 25 至 60 课</h3>':part===20?'<h3 class=\"unitTitle\">工程应用 · 第 61 至 120 课</h3>':''");
 edit('第 60 课的笔记中','第 120 课的笔记中');
 edit('基础后，可从第 25 课继续','基础后，可从第 25 课或第 61 课继续');
 edit('掌握 ${mastered} / ${course.length*4} 题','课后掌握 ${mastered} / ${course.length*4} 题，变式掌握 ${Learning.total()} / ${course.length*4} 题');
 edit('完成验证后做判断、计算、排错与解释四道题。','完成验证后做四道课后题，再去工程卡和变式训练。每 12 课一场考试，综合项目可独立挑战。');
 edit('<button data-start="59">盲测</button>','<button data-start="59">盲测</button><button data-start="61">应用</button>');
 edit('id<24?1:id<58?25:59','id<24?1:id<58?25:id<60?59:61');
 edit('<button data-index="58">第 59 课 · 故障盲测</button>','<button data-index="58">第 59 课 · 故障盲测</button><button data-index="60">第 61 课 · 工程应用</button>');
 edit("  $('wrong').textContent='错题本'+(","  if(!window.PulseHub)$('wrong').textContent='错题本'+(");
 edit("if(result.scope)detail+='，'+$('cursorRead').textContent;", "if(result.scope&&$('cursorRead'))detail+='，'+$('cursorRead').textContent;");
 edit("  $('selfCheck').hidden=", "  window.LabCoach?.classic();\n  $('selfCheck').hidden=");
 return host;
};
