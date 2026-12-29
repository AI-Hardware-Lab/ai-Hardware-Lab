/* One shared, keyboard-accessible surface for the extended laboratories. */
(()=>{
'use strict';
const H=PulseHub,G=LabGrowth,P=LabPath,C=CircuitDoc,E=LabEngineering,M=LabMotion,I=LabInstruments,K=LabKits;
const g=H.growth,path=()=>g().path??=P.empty(),mode=()=>g().path?.mode||0;
const $=id=>document.getElementById(id),dialog=$('plus'),body=$('plusBody'),nav=$('plusNav');
const pages=new Map(),modes=[[0,'入门讲解'],[2,'独立练习'],[1,'工程挑战']];
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const html=(act,content,cls='',other='')=>`<button type="button" data-pp="${e(act)}" class="${cls}" ${other}>${content}</button>`;
const btn=(act,t,cls='',other='')=>html(act,e(t),cls,other);
const opts=(xs,val)=>xs.map((item,i)=>{
 const [v,label]=Array.isArray(item)?item:[i,item];
 return `<option value="${e(v)}"${String(val)===String(v)?' selected':''}>${e(label)}</option>`;
}).join('');
const select=(name,label,xs,val,more='')=>`<label class="ppField">${e(label)}<select data-field="${name}" ${more}>${opts(xs,val)}</select></label>`;
const title=(small,name,note='')=>`<div class="ppTitle"><div class="ppOver">${e(small)}</div><h3>${e(name)}</h3>${note?'<p>'+e(note)+'</p>':''}</div>`;
const msg=(s,cls='')=>`<div role="status" class="ppMsg ${cls}">${e(s)}</div>`;
const board=(doc,watch=[],mask=false)=>'<div class="ppSchematic">'+LabTrack.renderBoard(doc,{doc,watch,interactive:true,mask})+btn('zoom','放大','ppZoom','aria-label="放大或适应整张图"')+'</div>';
function divider(d,watch=['R1','R2']){
 const svg=board(d,watch);
 const top=(x,color,tag,w)=>`<g fill="${color}" class="prPin"><circle cx="${x}" cy="-100" r="5"/><path d="M${x} -100v-21" stroke="${color}" stroke-width="2.4"/><rect x="${x-25}" y="-157" width="${w}" height="37" rx="10"/><text x="${x-25+w*.5}" y="-131" text-anchor="middle" fill="white" font-family="system-ui" font-size="22" font-weight="700">${tag}</text></g>`;
 return svg.replace('</svg>',top(-420,'#964211','P · 5 V',101)+top(40,'#006859','A',50)+'<text x="0" y="131" text-anchor="end" fill="#355d6a" font-size="21" font-weight="700">地 · 0 V</text></svg>');
}
const fmt=(v,u,p=4)=>E.format(v,u,p),name=n=>n+' · '+course[n-1].name;
const part=p=>p.id+' · '+C.config[p.type].name;
const byPart=d=>E.channels(d).map(p=>[p.id,part(p)]);
const seeded=(list,seed)=>{
 const a=[...list];let z=seed>>>0;
 for(let j=a.length-1;j>0;j--){
   z=(Math.imul(z,1664525)+1013904223)>>>0;
   const b=Math.floor(z/4294967296*(j+1));[a[j],a[b]]=[a[b],a[j]];
 }
 return a;
};
const token=s=>{let a=2166136261;for(const c of String(s))a=Math.imul(a^c.charCodeAt(0),16777619);return (a>>>0).toString(36)};
let n=1,tab='',current=null,live=false,version=0;
const nOf=()=>n;
function status(t=''){
 const ok=H.stored(),box=$('plusStatus');
 box.classList.toggle('ppWarn',!ok);box.textContent=ok?(t||'进度保存在当前浏览器'):(H.storageError()||'本次进度暂存，请导出备份。');
}
function refresh(){
 const m=mode();
 document.body.dataset.studyMode=m;
 for(const s of document.querySelectorAll('[data-lab-mode]'))s.value=m;
 const access=$('plusShortcut'),map=[['swap','拆换元件'],['audit','工程审查'],['read','识图挑战']][m];
 access.dataset.lab=pages.has(map[0])?map[0]:'swap';access.textContent=pages.has(map[0])?map[1]:'拆换元件';
 const button=$('plusOpen');
 button.dataset.lab=pages.has(['motion','exam','read'][m])?['motion','exam','read'][m]:'motion';
 if(dialog.open)status();
 const first=$('plusFirst');if(first)first.hidden=id!==0||m!==0;
}
const families=[
 ['原理',['deep','inside','motion','swap']],
 ['读图',['product','read','fault','audit']],
 ['设计',['open','exam','project','bom']],
 ['制板',['board','bench']],
 ['复习',['cert','path']]
];
const remembered=[];
let drawnTab='';
function renderNav(){
 if(drawnTab===tab)return;
 drawnTab=tab;
 const current=families.findIndex(([,arr])=>arr.includes(tab));remembered[current]=tab;
 const label=['原理推导','读图排错','工程设计','制板实测','复习评估'];
 const groups=families.map(([name,arr],j)=>{
   const first=arr.find(k=>pages.has(k));
   if(!first)return '';
   return html('tab:'+(remembered[j]||first),(j===2?'<span>工程</span>'+e(name):e(name)+'<span>'+e(label[j].slice(2))+'</span>'),'','aria-pressed="'+(j===current)+'" aria-label="'+e(label[j])+'"');
 }).join('');
 const items=(families[current]?.[1]||[...pages.keys()]).filter(k=>pages.has(k));
 nav.innerHTML='<div class="ppGroups" role="group" aria-label="学习方向">'+groups+'</div><div class="ppTabs" role="group" aria-label="当前方向的实验">'+items.map(k=>btn('tab:'+k,pages.get(k).label,'','aria-pressed="'+(k===tab)+'"')).join('')+'</div>';
 showActiveTab();
}
function showActiveTab(){
 if(!dialog.open)return;
 const tray=nav.querySelector('.ppTabs'),b=tray?.querySelector('[aria-pressed="true"]');
 if(b&&(b.offsetLeft<tray.scrollLeft||b.offsetLeft+b.offsetWidth>tray.scrollLeft+tray.clientWidth))tray.scrollLeft=Math.max(0,b.offsetLeft-tray.clientWidth/2+b.offsetWidth/2);
}
window.addEventListener('resize',showActiveTab);
function save(text='已保存至本机'){
 H.persist();refresh();status(text);
}
function stop(){
 if(!live)return;
 current?.exit?.();live=false;version++;
}
function close(){
 stop();
 if(dialog.open)dialog.close();
 Learning.tick(true);refresh();
}
function draw(keep=true){
 const y=keep?body.scrollTop:0,focus=keep&&body.contains(document.activeElement)?document.activeElement:null;
 const key=focus?.dataset.field;
 stop();current=pages.get(tab);
 if(!current)return;
 $('plusLesson').value=String(n);
 dialog.querySelector('[data-pp=prev]').disabled=n===1;
 dialog.querySelector('[data-pp=next]').disabled=n===course.length;
 $('plusTitle').textContent=current.label;
 renderNav();live=true;
 try{
   body.innerHTML=current.show(n);current.mount?.(n);
 }catch(err){
   body.innerHTML=msg(err.message,'bad')+btn('retryPage','刷新实验');console.error(err);return;
 }
 if(key)for(const input of body.querySelectorAll('[data-field]'))if(input.dataset.field===key){input.focus({preventScroll:true});break}
 body.scrollTop=y;status(current.note||'');
}
function open(t='motion',num=id+1,params){
 if(!pages.has(t)||!course[Number(num)-1])return;
 const prior=tab,prev=n;
 stop();
 if($('learnCenter').open)$('learnCenter').close();
 tab=t;n=+num;
 if(n!==id+1)H.jumpTo(n);
 const page=pages.get(tab);
 page.enter?.(n,params,prev,prior);
 if(!dialog.open)dialog.showModal();
 draw(false);refresh();$('plusTitle').focus({preventScroll:true});
}
function rig(doc,probe,info,after,extra={}){
 const last=n,to=tab;
 close();
 H.launch('mirror',doc,{doc,probe,info,backText:'回到实验',onReturn:()=>{after?.();open(to,last,{resume:true})},...extra});
}
function record(key,seed,ok,error,lesson=n){
 const q=P.record(g(),lesson,key,seed,ok,error);
 save();return q;
}
function assist(key,seed,l=1,lesson=n,count=true){
 if(P.help(g(),lesson,key,seed,l,count))save('已记录本次提示');
}
function register(key,page){
 pages.set(key,page);drawnTab='';
 refresh();
}
function choose(m){
 if(!modes.some(([i])=>i===m))return;
 path().mode=m;save();
 LabCoach.classic();
 if(dialog.open){draw();status(['入门讲解 · 保留步骤和提示','工程挑战 · 聚焦约束与验收','独立练习 · 收起解题提示'][m])}
}
$('plusLesson').innerHTML=opts(course.map((_,i)=>[i+1,name(i+1)]),id+1);
for(const s of document.querySelectorAll('[data-lab-mode]')){
 s.innerHTML=opts(modes,mode());
 s.addEventListener('change',()=>choose(+s.value));
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-lab]');if(!b||b.disabled)return;
 open(b.dataset.lab,+(b.dataset.course||id+1),b.dataset.step?[b.dataset.step]:undefined);
});
dialog.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-pp]');
 if(!b){current?.hit?.(ev);return}
 if(b.disabled)return;
 ev.preventDefault();
 const [action,...args]=b.dataset.pp.split(':');
 if(action==='zoom'){
   const surface=b.closest('.ppSchematic');const big=surface.classList.toggle('zoomed');b.textContent=big?'适应':'放大';
   const svg=surface.querySelector('svg');
   surface.style.setProperty('--bigW',Math.min(1800,Math.max(svg.viewBox.baseVal.width,surface.clientWidth*1.5,700))+'px');
   return;
 }
 if(action==='exit')close();
 else if(action==='mode')choose(+args[0]);
 else if(action==='tab')open(args[0],n);
 else if(action==='next'||action==='prev')open(tab,n+(action==='next'?1:-1));
 else if(action==='path')open('path',n);
 else if(action==='retryPage')draw();
 else if(action==='course'){close();H.jumpTo(+(args[0]||n))}
 else if(action==='backup'){close();$('backupBtn').click()}
 else if(action==='lc'){close();Learning.open(args[0],+(args[1]||n))}
 else if(action==='desk'){close();H.jumpTo(+(args[1]||n));H.launch(args[0])}
 else if(action==='to')open(args[0],+(args[1]||n),args.slice(2));
 else try{current?.action?.(action,args,b)}catch(err){status(err.message);console.error(err)}
});
dialog.addEventListener('close',()=>{if(!dialog.open){stop();refresh()}});
dialog.addEventListener('cancel',()=>stop());
$('plusLesson').onchange=ev=>open(tab,+ev.target.value);
for(const type of ['input','change','keydown','submit','pointerdown'])body.addEventListener(type,ev=>{
 if(type==='submit')ev.preventDefault();
 if(current?.[type])current[type](ev.target,ev.target.dataset.field,ev);
});
window.addEventListener('popstate',()=>{if(dialog.open)close()});
window.PulsePlus={H,G,P,C,E,M,I,K,g,path,mode,$,body,e,btn,html,opts,select,title,msg,board,divider,fmt,name,part,byPart,seeded,token,n:nOf,save,open,close,refresh,record,assist,draw,register,rig,choose,status,version:()=>version,active:()=>dialog.open?tab:''};
refresh();
})();
