/* 按允许的字段读取学习档案，所有课程选项将由原课的 getState 再校验。
   导入文件只还原数值、文本与电路数据，不执行文件里的内容。 */
(()=>{
'use strict';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const bool=x=>x===true;
const num=(x,lo=0,hi=1e7)=>Number.isInteger(x)&&x>=lo&&x<=hi?x:lo;
const str=x=>typeof x==='string'?x:'';
const labsCount=()=>LabKits.list.length;
function validSlot(key){return /^[1-9]\d{0,2}\.(build|reference|fault|design)$/.test(key)&&+key.split('.')[0]<=labsCount()}
function book(raw){
 const result={slots:{},progress:{}};
 if(!object(raw))throw Error('实搭档案缺少必要信息。');
 if(!object(raw.slots)||!object(raw.progress))throw Error('实搭工程或进度数据已损坏。');
 for(const [key,doc] of Object.entries(raw.slots)){
   if(key!=='free'&&!validSlot(key))throw Error('不认识的实搭编号。');
   result.slots[key]=CircuitDoc.validate(doc);
 }
 for(const [id,v] of Object.entries(raw.progress)){
   if(!/^[1-9]\d{0,2}$/.test(id)||+id>labsCount()||!object(v))throw Error('实搭进度与课程不一致。');
   const q=LabKits.list[Number(id)-1],item={};
   for(const k of ['build','fault','design','designWrong','evidence','diagnosed','guessWrong','diagnosisWrong','buildWrong'])if(typeof v[k]==='boolean')item[k]=v[k];
   if(Number.isInteger(v.guess)&&v.guess>=0&&v.guess<q.options.length)item.guess=v.guess;
   if(CircuitDoc.validId(v.suspect))item.suspect=v.suspect;
   for(const tag of ['buildTries','faultTries','designTries'])if(tag in v)item[tag]=num(v[tag]);
   result.progress[id]=item;
 }
 if(globalThis.LabGrowth)result.growth=LabGrowth.clean(raw.growth,labsCount());
 return result;
}
function lessonRecords(raw,labs){
 if(!object(raw))throw Error('没有找到课程笔记与作答记录。');
 const out={lastLesson:num(raw.lastLesson,0,labs.length-1)};
 for(const [index,lab] of labs.entries()){
   const rec=raw[index];if(rec==null)continue;
   if(!object(rec))throw Error('第 '+(index+1)+' 课档案有误。');
   const parameters=src=>Object.fromEntries(lab.fields.filter(f=>f.options.some(([v])=>v===src?.[f.key])).map(f=>[f.key,src[f.key]]));
   const item={p:parameters(rec.p),reference:rec.reference?parameters(rec.reference):null,seen:{},done:bool(rec.done),current:num(rec.current,0,3),
     answer:Number.isInteger(rec.answer)?rec.answer:null,note:str(rec.note),cursor:Number.isFinite(rec.cursor)&&rec.cursor>=0&&rec.cursor<=1?rec.cursor:.1};
   for(const side of ['PA','AG','PG','GA','AP','GP'])if(rec.seen?.[side])item.seen[side]=true;
   if(lab.bench&&object(rec.seen?.boards)){
     item.seen.boards={};
     const points=x=>object(x)?Object.fromEntries(Object.entries(x).filter(([key,value])=>/^[01]-[0-3]$/.test(key)&&bool(value))):{};
     for(let j=0;j<lab.bench.count;j++){
       const r=rec.seen.boards[j];if(!object(r))continue;
       item.seen.boards[j]={measured:points(r.measured),post:points(r.post),solved:bool(r.solved),display:bool(r.display),verified:bool(r.verified),fix:num(r.fix,0,4)};
     }
   }
   if(Array.isArray(rec.exercises))item.exercises=Array.from({length:4},(_,j)=>{
     const v=rec.exercises[j];if(!object(v))return {};
     return {value:str(v.value),last:str(v.last),ok:typeof v.ok==='boolean'?v.ok:null,checked:bool(v.checked),wrong:bool(v.wrong),tries:num(v.tries)};
   });
   out[index]=item;
 }
 return out;
}
function fromNotes(text,labs){
 const matches=[...text.matchAll(/^第 (\d+) 课　(.+?)　(学习中|已通过)\r?$/gm)];
 if(!matches.length||!text.startsWith('硬件仿真实验记录'))throw Error('未识别到硬件实验室的笔记格式。');
 const entries=[];
 for(const [j,row] of matches.entries()){
   const i=Number(row[1])-1;
   if(labs[i]?.name!==row[2])continue;
   const body=text.slice(row.index+row[0].length,matches[j+1]?.index).trim().replace(labs[i].goal,'').trim();
   if(!body||body.startsWith('尚未记录')&&!/已作答|我的答案|已掌握|样板 [A-D]/.test(body))continue;
   entries.push({i,text:body});
 }
 if(!entries.length)throw Error('这份笔记没有可追加的实验记录。');
 return {entries};
}
function parse(text,labs){
 text=text.replace(/^\uFEFF/,'').trim();
 if(!text.startsWith('{'))return fromNotes(text,labs);
 let raw;
 try{raw=JSON.parse(text)}catch{throw Error('没有读到完整 JSON，请检查文件。')}
 if(raw?.format!=='PulseLab.study'||![2,3,4,5,6].includes(raw.version)){
   if(Array.isArray(raw?.parts))throw Error('这是单个电路，请在自由搭建中按 Ctrl+O 打开。');
   throw Error('请使用本版导出的完整备份或旧版导出笔记。');
 }
 return {lessons:lessonRecords(raw.lessons,labs),book:book(raw.book)};
}
function stringify(lessons,book){
 return JSON.stringify({format:'PulseLab.study',version:6,date:new Date().toISOString(),lessons,book},null,2);
}
globalThis.LabPack={parse,stringify,book,lessonRecords};
})();
