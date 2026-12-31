'use strict';
// Original SVG package sketches, component symbols and magnified teaching views.
const Art=(()=>{
  const line=(d,c='#b9dcd9',w=3)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const box=(x,y,w,h,c,r=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const mint='#69ecc4', gold='#ffbc76', white='#ecf7f5';
  const label=(x,y,s,c=white,size=14)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="middle">${s}</text>`;
  const metal='#82979b';
  function pack(i){
    const legs=line('M29 30V50 M42 30V52 M55 30V50',metal,4);
    return `<svg viewBox="0 0 84 56" aria-hidden="true">${[
      line('M2 28H82',metal,4)+box(15,16,54,24,'#c69250',10)+box(15,14,54,22,'#ebc98b',10)+
        ['#844526','#222f34','#844526','#b88916'].map((c,j)=>box([24,33,42,56][j],14,5,24,c,1)).join('')+box(20,17,42,3,'#fff6',1),
      line('M33 37V54 M52 37V51',metal,3)+box(24,6,37,38,'#244b68',6)+box(27,7,7,35,'#49799b',2)+box(50,6,7,37,'#acced8',2)+
        '<ellipse cx="42.5" cy="7" rx="18.5" ry="5" fill="#adbdc2"/>'+line('M36 5L49 9 M49 5L36 9 M52 18h3 M52 28h3','#45616a',1.5),
      line('M34 32v21 M50 32v16',metal,3)+'<path d="M26 34V19a16 16 0 0 1 32 0V34" fill="#e15838"/>'+box(22,32,40,6,'#b93825',3)+box(31,10,6,16,'#ffb18d')+box(40,8,4,5,'#ffe9cf'),
      legs+box(21,7,42,29,'#293f46',8)+box(21,13,42,22,'#3e555d',4)+box(26,17,31,3,'#668089',1)+label(42,31,'NPN','#eef8fa',10),
      legs+box(23,2,38,27,'#879ba2',3)+dot(42,9,4.5,'#eef5f3')+box(18,15,48,22,'#23383c',3)+box(21,18,42,3,'#465d60',1)+dot(27,29,2,'#97a8ac'),
      line('M27 40v13 M57 40v13',metal,3)+dot(42,26,24,'#3d7163')+dot(42,26,10,'#f2f5ee')+
        Array.from({length:12},(_,j)=>`<g transform="rotate(${j*30},42,26)">${line('M40 2l4 14','#ba5a28',6)+line('M41 2l4 14','#ffb063',2.6)}</g>`).join(''),
      line('M17 30v17 M55 30v17',metal,4)+box(10,18,49,21,'#35474d',3)+box(10,14,49,15,'#96adb2',5)+box(21,6,26,15,'#27383f',5)+
        dot(58,36,16,'#dbb57c')+line('M46 35h5v-8h5v17h5V27h5v9h5','#9b4928',2)
    ][i]}</svg>`;
  }
  function flow(d,strength=1,c=mint){
    if(strength<=0)return '';
    return `<path class="flow" d="${d}" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 21" fill="none" style="animation-duration:${1.7-Math.min(1,strength)*1.32}s"/>`;
  }
  function symbol(i,m,on) {
    const path=[
      'M10 64H39V50H117V78H39V64 M117 64H148',
      'M10 64H70 M70 32V96 M88 32V96 M88 64H148',
      'M10 64H60V40L100 64L60 88V64 M100 40V88 M100 64H148',
      'M17 64H68 M68 32V96 M68 49L111 22V10 M68 80L111 108V118 M91 105L107 105L100 91',
      'M10 68H52 M52 35V96 M64 30v17 M64 55v18 M64 81v17 M64 38H106V10 M64 90H106V118 M64 64H106V90 M76 58L65 64L76 70 M106 38H135V55 M135 76V90H106 M124 55h22 M124 76l11 -21 11 21Z',
      'M8 68H23 a14 18 0 0 1 28 0 a14 18 0 0 1 28 0 a14 18 0 0 1 28 0 a14 18 0 0 1 28 0 H150',
      m?'M10 66H39V52H117V80H39V66 M117 66H148':'M10 66H46 M110 66H148 M46 66L110 '+(on?66:34)
    ][i];
    let labels=['R','C','A　　　 K','','','L',m===1?'光敏':m===2?'NTC':'常开触点'][i];
    let extra=label(79,119,labels);
    if(i===2)extra=label(24,48,'A')+label(133,48,'K')+(m===0?line('M85 34l17 -16m-10 1 10 -1 -1 10 M102 38l17 -16m-10 1 10 -1 -1 10',gold,2):'');
    if(i===3||i===4) extra=label(25,53,i===3?'B':'G')+label(88,20,i===3?'C':'D')+label(88,118,i===3?'E':'S');
    if(i===6) extra+=!m?dot(46,66,5,mint)+dot(110,66,5,mint):m===1?line('M38 15l23 24m-11 -1 11 1 -1 -11 M64 15l23 24m-11 -1 11 1 -1 -11',gold,2):line('M45 94h13l46 -56',gold);
    return `<g transform="translate(2 11)">${line(path,white,3.5)+extra}</g>`;
  }
  function scene(i,m,a,x,y){
    const z=a.level, val=n=>a.traces[n][3], active=z>0;
    let g='',note='';
    if(i===0){
      const p=val(0)/200;
      g=line('M25 73H305')+box(60,43,210,60,'#467376',16)+box(60,43,210,60,'rgba(255,132,40,'+p+')',16);
      for(let k=0;k<6;k++)g+=line(`M${90+k*30} 35q-10 -7 0 -13t0 -12`,`rgba(255,184,100,${.13+.87*p})`,3);
      g+=flow('M25 73H305',z)+label(22,55,'+')+label(307,55,'−');
      note='约定电流 →　橙色表示耗散功率';
    }else if(i===1){
      g=line('M25 69H142 M188 69H305')+box(132,18,10,100,gold)+box(188,18,10,100,mint);
      for(let n=0;n<Math.round(z*5);n++)g+=label(117,34+n*20,'+',gold,19)+label(213,34+n*20,'−',mint,19);
      for(let j=0;j<4;j++)g+=line('M149 '+(39+j*19)+'h32l-6 -4m6 4 -6 4',`rgba(170,232,221,${z})`,1.7);
      const s=m===2 ? .8 : Math.abs(val(2))/3.3;
      g+=flow(m?'M132 69H25 M305 69H198':'M25 69H132 M198 69H305',s>.003?s:0);
      note='极板带相反电荷　中间是绝缘介质';
    }else if(i===2){
      const width=x<0?56:x>0&&active?10:30;
      g=box(30,26,135,80,'#675245')+box(165,26,135,80,'#215d67')+box(165-width/2,26,width,80,'#c4d5c933',0)+
        label(88,53,m===2?'金属':'P 区',gold)+label(242,53,'N 区',mint)+flow('M272 78H65',z);
      if(m===0&&active)g+=line('M158 21l-7 -13 M171 21l6 -13 M186 22l16 -11',gold,3);
      note=m===2?'金属与半导体界面　电子向左':active?'正偏　电子从 N 区向 P 区运动':'结区势垒限制载流子通过';
    }else if(i===3){
      g=box(15,15,115,76,'#226273')+box(130,15,58,76,'#805336',0)+box(188,15,126,76,'#226273')+
        label(71,38,'N · 发射区')+label(159,38,'P')+label(249,38,'N · 集电区')+
        label(159,109,'薄基区',gold)+flow('M40 58H289',z)+flow('M40 71H149L160 86',x/160,gold)+
        line('M295 102H222l8 -5m-8 5 8 5',gold,2)+label(259,119,'C → E',gold,12);
      note=active?'电子 E → C　约定电流 C → E':'尚无基极驱动　没有注入';
    }else if(i===4){
      const v=val(0);
      g=box(35,55,260,62,'#685244')+box(35,55,58,36,'#277185')+box(237,55,58,36,'#277185')+
        box(93,41,144,10,'#bcdfdd',1)+box(93,26,144,12,gold,1)+label(165,18,'G · 栅极')+label(64,78,'S')+label(266,78,'D')+
        label(165,105,'P 型衬底')+box(93,55,144,active?3+12*z:0,mint,1)+flow('M70 64H258',z,'#fff');
      for(let j=0;j<Math.round(v*2.5);j++)g+=label(104+j*17,37,'+','#243636',15);
      note=active?'电子 S → D　沟道宽度示意导通程度':'绝缘栅下还没有连续沟道';
    }else if(i===5){
      const coil='M40 47H80'+('a21 26 0 0 1 42 0').repeat(4)+'H290';
      g=line(coil,gold,4)+line('M40 47V96H143 M143 82V110 M181 96V82L143 96L181 110V96H290V47')+
        label(38,32,'K')+label(290,32,'A')+flow(coil,z);
      for(let k=0;k<4;k++)g+=line(`M${77-k*8} 60Q165 ${73+k*9} ${252+k*8} 60`,`rgba(105,236,196,${z})`,2);
      if(m)g+=flow('M290 47V96H40V47',z);
      else g+=line('M10 47H40 M290 47H320')+label(14,31,'+')+label(315,31,'−');
      note=m?'续流回路　线圈电流仍向右':'通电　续流二极管反偏';
    }else{
      const high=m?val(0):val(1);
      g=label(49,22,'3.3 V')+line('M49 28V37H37V68H61V37H49 M49 68V92 M49 80H163')+
        label(97,57,m===1?'光敏':m===2?'NTC':'10 kΩ')+dot(49,80,4,gold)+
        line('M49 119V129 M38 129H60 M43 134H55')+box(175,62,120,36,'#23575d')+
        label(235,86,(m?'采样 ':'输出 ')+Bench.fmt(high)+' V',mint);
      g+=m?box(39,92,20,29,'#d0cec4',1)+label(98,113,y+' kΩ'):
        line('M49 92L'+(active?'49':'72')+' 119')+label(108,113,active?'已闭合':'已断开');
      note=m?'采样点在两只电阻之间':'左边是触点，右边是消抖输出';
    }
    return `<svg viewBox="0 0 510 174" role="img" aria-label="${Lessons[i].name}符号与原理示意，${note}">${symbol(i,m,active)}${line('M167 10V159','#33555b',1)}<g transform="translate(173 5)">${g}${label(165,157,note,'#bde2db',13)}</g></svg>`;
  }
  return {pack,scene,line,dot,label};
})();
