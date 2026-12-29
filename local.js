/* Capture the two original strings before starting the UI. A stale window must not
   autosave an old workbook over a newer one, even on visibilitychange/pagehide. */
(()=>{
'use strict';
const lessons='pulselab:lessons:v2',work='pulselab:workbook:v2',old='dsy-circuits-practice-v1';
const original=new Map(),blocked=new Set();
const messages={
 denied:'浏览器限制本地存储。本次学习仍可导入和导出完整备份，关闭前请导出。',
 invalid:'本机已有记录无法完整读取，已暂停自动保存并保留原数据。可先下载原始记录，再从完整备份恢复。',
 conflict:'另一窗口已更新或清除了记录。已暂停本页自动保存，防止覆盖新进度。请先导出本页备份，再关闭多余窗口并重新打开。',
 full:'浏览器无法保存全部进度，请在关闭前导出完整备份。'
};
let issue='',legacy=null,initialBook;
const message=()=>messages[issue]||'';
function start(labs){
 let data={};
 try{
   for(const k of [lessons,work])original.set(k,localStorage.getItem(k));
   if(original.get(lessons)===null)legacy=localStorage.getItem(old);
 }catch{issue='denied';return data}
 // Validate independently so an unreadable entry does not hide intact data.
 const raw=original.get(lessons)??legacy;
 if(raw!==null){
   try{
     const x=JSON.parse(raw);
     if(!x||Object.keys(x).some(k=>k!=='lastLesson'&&(!/^\d+$/.test(k)||+k>=labs.length)))throw Error();
     data=LabPack.lessonRecords(x,labs);
   }catch{issue='invalid'}
 }
 const saved=original.get(work);
 if(saved!==null){
   try{initialBook=LabPack.book(JSON.parse(saved))}catch{issue='invalid'}
 }
 return data;
}
function takeBook(){const x=initialBook;initialBook=undefined;return x}
function fresh(){
 if(issue==='denied'||issue==='conflict')return false;
 try{
   for(const [k,v] of original)if(localStorage.getItem(k)!==v){issue='conflict';return false}
 }catch{issue='denied';return false}
 return true;
}
function write(k,x){
 if(!fresh()||issue==='invalid')return false;
 try{
   const str=JSON.stringify(x);
   if(str!==original.get(k)){
     localStorage.setItem(k,str);original.set(k,str);
   }
   blocked.delete(k);if(!blocked.size)issue='';
   return true;
 }catch{blocked.add(k);issue='full';return false}
}
// An explicit full restore may replace unreadable data, but may never replace
// another window's changes. On a quota failure revert only the writes we made.
function restore(a,b,notesOnly){
 if(issue==='denied')return false;
 if(!fresh()||notesOnly&&issue==='invalid')throw Error(message());
 const values=[[lessons,JSON.stringify(a)],[work,JSON.stringify(b)]];
 const written=[];
 try{
   for(const [k,str] of values){
     if(original.get(k)===str)continue;
     localStorage.setItem(k,str);written.push([k,str]);
   }
 }catch{
   for(const [k,str] of written.reverse()){
     try{
       if(localStorage.getItem(k)!==str){issue='conflict';throw Error()}
       if(original.get(k)===null)localStorage.removeItem(k);else localStorage.setItem(k,original.get(k));
     }catch{issue='conflict';throw Error('恢复中断，请导出本页进度，重新打开后确认本机记录。')}
   }
   throw Error('本地存储不足，已保留原进度。请先导出本机进度。');
 }
 for(const [k,str] of values)original.set(k,str);
 legacy=null;issue='';blocked.clear();return true;
}
const raw=()=>JSON.stringify({format:'PulseLab-raw',lessons:original.get(lessons),workbook:original.get(work),legacy},null,2);
globalThis.LabLocal={lessons,work,start,takeBook,message,write,restore,raw,issue:()=>issue};
})();
