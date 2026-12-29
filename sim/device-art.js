/* 元件库、画布、属性区和 SVG 导出共用的符号。 */
(()=>{
'use strict';
const {get}=Devices;
const path=(d,attrs='')=>'<path d="'+d+'" '+attrs+'/>';
function txt(x,y,t,s=14,rot=0,color='currentColor',anchor='middle'){
 return '<text transform="translate('+x+' '+y+') rotate('+(-rot)+')" y="'+(s*.34)+'" font-size="'+s+'" text-anchor="'+anchor+'" font-weight="600" font-family="Consolas,Microsoft YaHei,sans-serif" stroke="none" fill="'+color+'">'+t+'</text>';
}
const typeChip=d=>d.ports.length>=4||d.ports[0].x>60;
function two(p){
 const r=p.rot||0,t=p.type,d=get(t);
 const leads='M-60 0H-27M27 0H60';
 switch(t){
  case 'battery':
    return path('M-60 0H-16M-16 -23V23M-6 -12V12M6 -23V23M16 -12V12M16 0H60')+txt(-39,-13,'+',18,r)+txt(40,-13,'−',18,r);
  case 'thermocouple':
    return path('M-60 0H-27L0 -18L27 0H60 M-27 0L0 18L27 0')+txt(0,0,'TC',14,r)+txt(-42,-13,'+',16,r);
  case 'motor':
    return path(leads)+'<circle r="27"/>'+txt(0,0,'M',26,r)+txt(-41,-13,'+',17,r)+txt(41,-13,'−',17,r);
  case 'rtd':case 'strain':
    return path('M-60 0H-29M29 0H60M-29 -13H29V13H-29Z '+
      (t==='rtd'?'M-25 26H-14L18 -25':'M-43 -21H-25L-33 -27M-25 -21L-33 -15M43 -21H25L33 -27M25 -21L33 -15'))+txt(0,0,d.glyph,13,r);
  case 'photodiode':case 'idealdiode':case 'shuntref':{
    const invert=t==='shuntref';
    const xtra=t==='photodiode'?'M-28 -38L-17 -23L-28 -25M-17 -23L-16 -34 M-6 -38L5 -23L-6 -25M5 -23L6 -34':invert?'M6 -25L16 -20M16 20L26 25':'M-22 26H22';
    return '<g transform="rotate('+(invert?180:0)+')">'+path('M-60 0H-16V-19L16 0L-16 19V0M16 -20V20M16 0H60 '+xtra)+'</g>'+txt(-41,-13,d.ports[0].label,13,r)+txt(41,-13,d.ports[1].label,13,r);
  }
  case 'capESR':return path('M-60 0H-41V-9H-11V9H-41V0M-11 0H15M15 -19V19M26 -19V19M26 0H60');
  case 'coilDCR':return path('M-60 0H-42V-9H-16V9H-42V0M-16 0H-6a8 8 0 0 1 16 0a8 8 0 0 1 16 0a8 8 0 0 1 16 0H60');
  case 'crystal':return path('M-60 0H-21M-21 -25V25M21 -25V25M21 0H60M-11 -20H11V20H-11Z');
  case 'dmm':case 'generator':case 'eload': {
    let art=path(leads)+'<circle r="27"/>';
    if(t==='generator'){
      const waves=['M-18 0Q-9 -25 0 0T18 0','M-17 10V-10H0V10H17V-10','M-18 10L-9 -10 9 10 18 -10','M-15 10L0 -10V10L15 -10V10','M-15 -10L0 10V-10L15 10V-10'];
      art+='<g transform="rotate('+(-r)+')">'+path(waves[p.wave||0]||waves[1])+'</g>';
    }else if(t==='eload')art+=path('M-16 0H16L6 -9M16 0L6 9');
    else art+=txt(0,0,'V',28,r);
    return art+txt(-42,-14,'+',18,r)+txt(42,-14,'−',18,r);
  }
  case 'schottky':case 'tvs':case 'zener':{
    const bar=t==='schottky'?'M6 -13V-21H16V21H26V13':'M6 -25L16 -18V18L26 25';
    return path('M-60 0H-16M-16 -20V20L16 0Z M16 0H60 '+bar)+txt(-41,-13,'A',14,r)+txt(40,-13,'K',14,r);
  }
  case 'fuse':return path('M-60 0H60M-28 -12H28V12H-28Z');
  case 'pptc':return path('M-60 0H-28M28 0H60M-28 -12H28V12H-28Z M-30 22H-20L25 -23M12 -23H25V-10');
  case 'ntc':case 'ldr':case 'pot':{
    const cross=t==='pot'?'M0 60V17L-6 26M0 17L6 26':t==='ntc'?'M-30 23H-20L24 -21':'M-24 -36L-10 -18H-19M-10 -18L-10 -27M-1 -36L13 -18H4M13 -18V-27';
    return path('M-60 0H-28M28 0H60M-28 -12H28V12H-28Z '+cross)+(t==='pot'?txt(13,43,'W',15,r):'');
  }
 }
 return '';
}
function transistor(p){
 const r=p.rot||0,n=p.type!=='pnp',igbt=p.type==='igbt';
 if(p.type==='scr'||p.type==='triac'){
   const both=p.type==='triac';
   return path(both?'M0 -60V-22H-24L-12 18L0 -22H24L24 -18M24 18H0L12 -18L24 18H-24M0 18V60M-60 0H-32L-15 18':'M0 -60V-18H-21L0 17L21 -18H0M-21 17H21M0 17V60M-60 0H-32L-15 17')
    +txt(-40,-14,'G',15,r)+txt(16,-42,both?'T2':'A',13,r)+txt(16,43,both?'T1':'K',13,r);
 }
 if(p.type==='darlington')return path('M0 -60V-30L-12 -19M-12 -27V-1M-60 0H-34V-17M-34 -17V10M-34 -7L0 -30M-34 6L-20 20V-7H-12M-12 -2L0 16V60 M-23 9L-20 20L-31 17M-13 10L0 16L0 4')+dLabel();
 let geometry='M0 -60V-32L-18 -15M-18 15L0 32V60M-18 -24V24';
 geometry+=igbt?'M-26 -21V21M-60 0H-26':'M-60 0H-18';
 const arrow=n?'M0 32L-14 28L-4 18Z':'M-17 16L-3 20L-13 30Z';
 return path(geometry)+path(arrow,'fill="currentColor" stroke-width="1"')+dLabel();
 function dLabel(){return txt(-43,-14,igbt?'G':'B',15,r)+txt(14,-42,'C',15,r)+txt(14,42,'E',15,r)}
}
function chip(p,small){
 const d=get(p),t=p.type,rot=p.rot||0,timer=t==='timer555',w=timer?92:68,h=timer?72:51;
 const block='<rect x="'+(-w)+'" y="'+(-h)+'" width="'+w*2+'" height="'+h*2+'" rx="9" fill="#182630" stroke-width="2.5"/>';
 let lines='',labels='';
 for(const {label,x,y,axis} of d.ports){
    const horizontal=axis==='h';
    const edgeX=horizontal?Math.sign(x)*w:x,edgeY=horizontal?y:Math.sign(y)*h;
    lines+=path('M'+x+' '+y+'L'+edgeX+' '+edgeY);
    const dx=horizontal?Math.sign(x)*(w-(label.length*4+7)):x;
    const dy=horizontal?y:Math.sign(y)*(h-12);
    if(!small)labels+=txt(dx,dy,label,13,rot,'#a8c3d4');
 }
 let core=txt(0,small?0:-9,d.glyph,small?34:(d.glyph.length>4?16:19),rot,'#65e1be');
 if(!small)core+=txt(0,13,p.id,15,rot,'#eff7fc');
 if(t==='opamp'||t==='comparator'){
   const tri=path('M-36 -34V34L34 0Z','fill="#1b3439" stroke="#65e1be" stroke-width="2"');
   core=small?tri+txt(-13,0,t==='opamp'?'A':'>',30):tri+txt(-12,-9,p.id,14,rot)+txt(-12,9,d.glyph,13,rot,'#65e1be');
 }
 if(['opto','ssr','isolator'].includes(t))core+=path('M-28 -28V28M27 -28V28','stroke-dasharray="3 6" opacity=".65"');
 return lines+block+labels+core;
}
function symbol(p,small=false){
 const d=get(p);if(!d)return '';
 return typeChip(d)?chip(p,small):d.ports.length===3&&p.type!=='pot'?transistor(p):two(p);
}
function tile(t){
 const p={type:t,rot:0,id:''},large=typeChip(get(p)),vertical=get(p).ports[0].y!==0;
 const box=large?(t==='timer555'?'-124 -105 248 210':'-105 -84 210 168'):vertical?'-68 -65 100 130':'-65 -45 130 90';
 return '<svg aria-hidden="true" width="54" height="33" viewBox="'+box+'" stroke="currentColor" stroke-width="'+(large?6:4.6)+'" stroke-linejoin="round" stroke-linecap="round" fill="none">'+symbol(p,true)+'</svg>';
}
function diagram(p,chosen){
 const d=get(p),r=p.rot||0,big=typeChip(d),timer=p.type==='timer555',w=timer?103:big?82:52,h=timer?82:big?64:51;
 let art='<g transform="rotate('+r+')"><rect x="'+(-w)+'" y="'+(-h)+'" width="'+2*w+'" height="'+2*h+'" rx="8" fill="'+(chosen?'#51e1ba15':'transparent')+'" stroke="'+(chosen?'#51e1ba':'none')+'" stroke-width="1.5"/><g class="electronic">'+symbol(p)+'</g></g>';
 if(!big){
   const side=r===0?36:r===180?-36:0,y=r===90?40:r===270?-59:-5;
   const anchor=side>0?'start':side<0?'end':'middle';
   art+='<text x="'+side+'" y="'+y+'" style="text-anchor:'+anchor+'" class="label">'+p.id+'</text><text x="'+side+'" y="'+(y+21)+'" class="label caption" style="text-anchor:'+anchor+'">'+d.glyph+'</text>';
 }
 return art;
}
function portrait(p){
 const d=get(p),box=typeChip(d)?'-125 -102 250 204':'-78 -70 156 140';
 return '<svg viewBox="'+box+'" width="98%" height="100%" fill="none" stroke="#acd7d7" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">'+symbol({...p,rot:0})+'</svg>';
}
function info(p,r){
 if(!r)return [];
 const rows=[];
 const add=(label,v,u)=>{if(Number.isFinite(v))rows.push([label,v,u])};
 if(r.region)rows.push(['工作状态',r.region]);
 add('等效电动势',r.emf,'V');add('光生电流',r.photo,'A');add('电阻损耗',r.loss,'W');add('内部电容电压',r.uc,'V');
 add('动支路谐振频率',r.fs,'Hz');add('检测电流',r.sense,'A');
 if(get(p)?.block){
    for(let j=2;j<get(p).ports.length-1;j++)add(get(p).ports[j].label+' 对 GND',r.ports[j],'V');
    add('供电电压',r.vin,'V');
    if(p.type==='divider')add('当前计数',r.ticks,'次');
    if(p.type==='monostable')add('剩余脉宽',r.elapsed,'s');
    return rows;
 }
 if(p.type==='fanctl'){
    add('参考电压',r.vin,'V');add('ADC 输入',r.control,'V');add('采样值',r.code,'码');
    add('启动门限',r.hi,'码');add('停止门限',r.lo,'码');return rows;
 }
 if(p.type==='relay'){
   add('线圈电压',r.control,'V');add('线圈电流',r.coil,'A');
   add('线圈储能',.5*p.ind*r.coil*r.coil,'J');
   return rows;
 }
 if(p.type==='fuse'||p.type==='pptc')add('热量指示',100*r.heat,'%');
 if(p.type==='igbt')add('栅射电压 VGE',r.control,'V');
 else if(p.type==='opto'||p.type==='ssr')add('输入 LED 压降',r.control,'V');
 else if(['npn','pnp','darlington'].includes(p.type))add('基射电压 VBE',r.control,'V');
 else if(['scr','triac','aswitch','loadsw','vcsink','canphy'].includes(p.type))add('控制电压',r.control,'V');
 else add(p.type==='timer555'?'THR 对地':['schmitt','adc','dff'].includes(p.type)?'输入电压':'差分输入',r.control,'V');
 add(['opto','ssr'].includes(p.type)?'输入 LED 电流':'基极电流 IB',r.drive,'A');
 add('供电电压',r.vin,'V');add('输入电流',r.input,'A');add('反馈电压',r.feedback,'V');
 add('平均占空比',r.duty*100,'%');
 if(r.input!==undefined)add('端口净输入功率',r.ports?.reduce((sum,x,j)=>sum+x*r.currents[j],0)??(r.input*r.vin+r.i*r.v),'W');
 if(['dmm','ldr','ntc','rtd','strain'].includes(p.type))add('等效电阻',Math.abs(r.v/r.i),'Ω');
 if(p.type==='pot')add('滑臂 W 对 B',r.ports?.[2],'V');
 return rows;
}
globalThis.DeviceArt={tile,symbol,diagram,portrait,info,typeChip};
})();
