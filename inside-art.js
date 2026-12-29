/* Hand-drawn explanatory sections and current paths, driven by solver frames. */
(()=>{
'use strict';
const {sat,f}=LabInside;
const mint='#64eac7',sky='#86cdff',warm='#ffcb7b',salmon='#ff9982',white='#f3fcfa',pale='#a9c9ca',muted='#52797b',ink='#113437';
const path=(d,c=pale,w=3,fill='none',more='')=>`<path d="${d}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const rect=(x,y,w,h,fill,c='none',r=8,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${c}" stroke-width="1.7" ${more}/>`;
const dot=(x,y,r=4,fill=white,c='none',w=1.7)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="${w}" fill="${fill}"/>`;
const label=(x,y,s,c=white,w=17,anchor='middle')=>`<text x="${x}" y="${y}" font-weight="600" font-size="${w}" text-anchor="${anchor}" fill="${c}">${s}</text>`;
const big=(x,y,t,c=white)=>label(x,y,t,c,20);
const block=(x,y,w,h,s,fill='#235458',fg=white)=>rect(x,y,w,h,fill,muted)+label(x+w/2,y+h/2+6,s,fg);
const area=(x,y,w,h,s,color)=>rect(x,y,w,h,color,'none',2)+label(x+w/2,y+h/2+6,s,ink,18);
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const op=(a,s)=>'<g opacity="'+sat(a)+'">'+s+'</g>';
const res=(x,y,len=60,vert=false)=>`<g transform="translate(${x} ${y}) rotate(${vert?90:0})">${rect(0,-8,len,16,ink,pale,2)}</g>`;
const nodes=(...p)=>p.map(a=>dot(...a)).join('');
const ground=(x,y)=>path('M'+x+' '+y+'v10m-14 0h28m-23 6h18m-12 6h6');
const triangle=(x,y,s,t)=>path(`M${x} ${y}l${s} ${s/2} -${s} ${s/2}Z`,pale,2,'#214e52')+label(x+s*.36,y+s*.58,t,white,18);
const coil=(x,y)=>path('M'+x+' '+y+'h8'+'a11 11 0 0 1 22 0'.repeat(4)+'h8',warm,4);
function art(id,m,z,vals,active=0){
 const {t,v,at:k,more:q,flow:h,charge:c,control:u}=z,a=t/m.end;
 const run=(d,amp=1,col=mint,show=true)=> (show?path(d,muted,3):'')+
    (Math.abs(amp)<.001?'':op(.42+.58*sat(Math.abs(amp)),path(d,col,3.6,'none','stroke-dasharray="5 14" stroke-dashoffset="'+(-a*304*Math.sign(amp))+'"')));
 const head=(x,y,dir=0,color=mint)=>path(`M${x-6} ${y-5}l10 5 -10 5Z`,color,1,color,`transform="rotate(${dir} ${x} ${y})"`);
 const marks=(...ar)=>ar.map(([x,y],j)=>`<g data-pp="inPart:${j}" class="inMark"><title>${LabInside.list[id-1].parts[j][0]}</title>${dot(x,y,17,active===j?warm:ink,active===j?warm:mint,2)+label(x,y+6,j+1,active===j?ink:mint,17)}</g>`).join('');
 const charges=(x,y,n,dx,dy,sign,col)=>repeat(n,j=>dot(x+j*dx,y+j*dy,8,col)+label(x+j*dx,y+j*dy+5,sign,ink,14));
 const meter=(x,y,w,s,tone=mint)=>rect(x,y,w,34,'#0b292d',muted,8)+label(x+w/2,y+23,s,tone,17);
 
 let b='';
 switch(id){
 case 1:{
  const strip='M105 124H149l15 -30 32 60 32 -60 32 60 32 -60 32 60 32 -60 32 60 16 -30H455';
  b=rect(92,72,376,106,'#27484c',muted,15)+op(c,rect(100,78,360,94,'#ac523a','none',11))+
    rect(82,70,42,110,pale)+rect(436,70,42,110,pale)+path('M26 124H83M477 124H534',pale,6)+path(strip,warm,8)+run(strip,h,mint,false)+
    repeat(5,j=>op(c,path(`M${178+j*51} ${65-8*Math.sin(a*30)}q9 -9 0 -18t0 -18`,salmon,3)))+
    label(282,203,'焦耳热 · '+f(v[1])+' ℃',warm)+label(282,231,'输入 '+f(v[0]*vals[0])+' mW　散热 '+f(v[2])+' mW',pale,16)+marks([151,175],[60,75],[455,34]);break}
 case 2:{
  const n=Math.round(6*c),x=206,r=354;
  b=path('M52 66V183M52 124H110M447 124H510V190')+res(110,124,65)+
   run('M52 124H205',h)+run('M354 124H510',h)+rect(x,38,12,158,warm)+rect(r-12,38,12,158,sky)+rect(221,42,118,150,'#234f52',muted,0)+
   repeat(4,i=>op(c,path('M238 '+(65+i*34)+'h80',mint,2)+head(318,65+i*34)))+
   charges(195,56,n,0,24,'+',warm)+charges(365,56,n,0,24,'−',sky)+label(53,49,u?vals[0]+' V':'0 V')+label(140,103,vals[1]+' kΩ')+ground(510,190)+
   meter(166,206,228,'Q = '+f(q.q)+' μC　·　'+f(v[0])+' V')+marks([194,21],[280,117],[367,21]);break}
 case 3:{
  const gap=18+110*c;
  b=path('M37 128H125M435 128H523')+rect(110,76,340,106,'#27474e',muted)+
    rect(110,76,170-gap/2,106,'#833f4b','none',3)+rect(280+gap/2,76,170-gap/2,106,'#285c85','none',3)+
    charges(127,100,3,26,0,'+',salmon)+charges(433,100,3,-26,0,'−',sky)+
    big(154,151,'P',salmon)+big(404,151,'N',sky)+label(280,62,'耗尽层',pale)+path('M'+(280-gap/2)+' 77v105M'+(280+gap/2)+' 77v105',pale,1,'none','stroke-dasharray="4 4"')+
    op(h,run('M195 113H365',1,warm,false)+head(365,113,0,warm)+run('M365 149H195',1,sky,false)+head(195,149,180,sky))+
    meter(140,202,280,'VD '+f(v[1])+' V　·　'+f(v[2])+' mA')+marks([86,89],[280,24],[474,89]);break}
 case 4:{
  b=rect(77,69,406,118,ink,muted)+area(78,70,152,116,'N⁺',sky)+area(232,70,66,116,'P',salmon)+area(300,70,181,116,'N','#7daedd')+path('M26 128H76M484 128H534M265 69V34')+
    label(50,113,'E')+label(509,113,'C')+label(294,40,'B')+run('M266 33V109',c,warm,false)+
    repeat(3,j=>op(h,run('M90 '+(86+42*j)+'H469',h,ink,false)))+label(280,215,h<.001?'等待正偏':q.sat?'负载限流 · 饱和近似':'电子由 E 穿过 B 到 C',warm)+
    label(280,237,'电子流与常规电流方向相反',pale,15)+marks([128,50],[238,35],[428,50]);break}
 case 5:case 6:case 7:{
  const p=id===6,igbt=id===7,ch=igbt?u:h,col=p?salmon:sky,gate=p?'VGS '+f(v[1]):(igbt?'VGE ':'VGS ')+f(v[0]),side=p?'P':'N';
  b=rect(117,87,326,95,p?'#953847':'#295d80',muted,2)+rect(117,87,126,75,p?'#316d9a':'#a8555f','none',2)+
   area(129,87,64,33,side+'⁺',col)+label(169,147,p?'N 体':'P 体')+
   rect(191,78,174,8,white,'none',1)+rect(191,51,174,24,'#e6d194','none',3)+label(279,69,gate+' V',ink,16)+
   path('M278 51V22M157 87V37H114M277 191V227H238',pale,3)+label(93,42,igbt?'E':'S')+
   rect(117,175,326,18,igbt?salmon:col,'none',2)+label(220,234,igbt?'C':'D')+
   label(348,160,igbt?'N⁻ 漂移区':side+' 漂移区',white,16)+
   op(.14+.86*ch,rect(187,89,94,11,col,'none',1))+op(ch,charges(198,94,4,21,0,p?'+':'−',col))+
   op(h,run('M157 37V97H269V176',p?h:-h,warm,false)+head(268,139,p?90:270,warm));
  if(igbt)b+=op(c,charges(298,113,6,21,0,'+',salmon)+charges(300,132,6,21,0,'−',sky))+label(377,212,'P⁺ 注入层',salmon,16);
  if(id===5)b+=path('M366 63H483V112m-13 0h26m0 10h-26m13 0v62H443',q.miller?warm:pale,2.4)+label(504,99,'Cgd',warm,15);
  if(p)b+=path('M156 37H186M243 37H277',pale,2.7)+res(186,37,57)+label(214,19,'Rp',mint,14)+label(388,70,'空穴',salmon,15);
  b+=meter(308,6,218,(q.miller?'平台 · ':'')+(p?'上拉 ':'栅流 ')+f(q.ig)+' mA',q.miller?warm:mint)+
   (p?marks([55,39],[160,19],[269,116]):marks([163,60],[igbt?402:242,133],[igbt?470:526,igbt?184:127]));
  b+=label(116,214,p?'导通 S → D':igbt?'导通 C → E':'导通 D → S',warm,15);break}
 case 8:{
  b=path('M86 50H278V69M278 158V186M278 172H451V50H278')+
   repeat(4,j=>path('M278 '+(69+22*j)+'a12 11 0 0 1 0 22',warm,4))+
   repeat(3,j=>op(h,path('M264 67C'+(192-j*46)+' 67 '+(192-j*46)+' 159 264 159',sky,2)))+
   (u?path('M278 183V218',mint,4):path('M278 183l-22 28')+nodes([278,218]))+ground(278,218)+
   path('M433 105h36M434 136l17 -27 17 27Z',pale,3,ink)+label(453,158,'钳位',sky,15)+
   run('M278 50V172',h,mint,false)+op(h,head(278,150,90))+(u?run('M86 50H278M278 172V216',h,mint,false):run('M278 172H452V50H278',h,mint,false))+
   label(75,40,'+5 V')+label(215,114,'磁场',sky)+meter(337,194,191,'SW '+f(v[1])+' V')+marks([327,95],[111,116],[488,90]);break}
 case 9:case 10:{
  const pos=id===10,col=pos?warm:mint;
  b=path('M44 82H174M110 140H174M310 110H511M380 110V200H110V140')+
    triangle(172,42,138,pos?'比较':'增益')+label(190,87,'+',mint,23)+label(190,144,'−',salmon,22)+
    (pos?block(184,182,102,36,'选门限'):res(191,200,83))+nodes([380,110],[110,140])+label(232,232,pos?'等效门限':'负反馈分压',col,15)+
    meter(18,32,125,f(v[0])+' V')+meter(331,36,184,'输出 '+f(v[2])+' V',col)+
    label(65,129,f(v[1])+' V',warm,16)+run('M380 110V200H288M181 200H110V140H173',pos?1:u,col,false)+
    label(413,160,pos?(u?'低门限':'高门限'):(q.clip?'限幅':'反馈中'),q.clip?salmon:col,16)+
    (pos?marks([154,85],[294,203],[517,110]):marks([154,85],[517,110],[294,203]));break}
 case 11:{
  b=run('M43 77H515',h)+block(199,53,163,48,q.drop?'调整管 · 满导':'调整管',q.drop?'#944c3d':'#296a64')+head(404,77)+
   meter(28,18,121,f(v[0])+' V',warm)+meter(409,18,125,f(v[1])+' V')+
   block(54,153,99,46,'基准源')+path('M153 176H230M452 77V213H230M264 177V102')+
   path('M205 154L205 229 323 191Z',pale,2.5,'#245557')+label(219,180,'+',mint,20)+label(219,219,'−',salmon,19)+label(256,197,'误差')+
   res(452,120,49,true)+nodes([452,77])+label(337,233,'输出反馈',pale,15)+
   op(.4+.6*sat(q.heat/650),repeat(3,j=>path('M'+(252+j*24)+' 43q-7 -8 0 -14t0 -14',salmon,3)))+marks([32,175],[323,158],[386,54]);break}
 case 12:case 13:{
  const boost=id===13,on=u===1;
  const off='#4d7478',dcolor=on?off:mint;
  b=path('M48 196V68H510V196H48M215 68V196M390 68V138M390 151V196')+
    nodes([215,68],[215,196],[390,68],[390,196])+ground(301,196)+
    (boost?coil(89,68):coil(250,68))+
    rect(31,105,34,55,ink,'none',0)+path('M30 122h36M39 136h18M48 68V122M48 136V196',pale,3)+
    label(48,95,'+',warm,16)+label(66,43,q.v+' V')+label(473,43,q.vo+' V')+
    res(510,107,48,true)+label(475,135,'负载',white,15)+rect(371,130,38,23,ink,'none',0)+path('M373 136h34M373 150h34M390 128v8m0 14v5')+
    (boost?
      rect(198,99,35,65,ink,'none',0)+path(on?'M215 99V166':'M215 99V110l-23 40M215 148V166',on?mint:pale,3.5)+
      path('M267 51V85L300 68ZM303 50V86',dcolor,2.6,ink):
      rect(111,52,61,32,ink,'none',0)+path(on?'M110 68H172':'M110 68H120l44 -25M164 68H173',on?mint:pale,3.5)+
      path('M196 146H234L215 112ZM195 109H235',dcolor,2.6,ink));
  const main=boost?(on?'M48 68H215V196H48V68':'M48 68H510V196H48V68'):(on?'M48 68H510V196H48V68':'M215 68H510V196H215V68');
  b+=run(main,h,mint,false)+head(boost||on?146:310,68)+
    (boost&&on?run('M390 196V68H510V196H390',1,warm,false)+head(390,114,270,warm):'')+
    label(216,43,'SW',sky,15)+label(414,178,'C',sky,15)+label(boost?133:300,103,'L',warm,16)+
    label(127,232,'开关 '+(on?'闭合':'断开'),on?mint:pale)+label(430,232,'二极管 '+(!on?'导通':'截止'),!on?mint:pale)+
    (boost?marks([176,133],[321,42],[122,33]):marks([116,31],[176,135],[349,140]));break}
 case 14:{
  
  b=path('M35 102H160M218 102H362M266 102V148M266 161V199')+res(63,102,67)+
   path(u?'M158 102H218':'M158 102l54 -27',u?mint:pale,3)+nodes([158,102],[218,102],[266,102])+path('M240 148H292M240 161H292',sky,4)+ground(266,199)+
   run('M35 102H157L219 102H266V148',h,mint,false)+
   label(94,76,vals[0]+' kΩ')+label(266,77,f(v[1])+' V',mint)+label(319,164,'20 pF',sky,15)+
   rect(360,54,148,129,'#224c50',muted)+label(434,82,'逐次逼近')+label(434,120,q.code===null?(u?'采集中':'转换中'):q.code+' 码',mint,20)+
   rect(380,139,108,12,ink)+rect(380,139,108*c,12,mint)+
   rect(61,146,127,31,ink,muted)+label(125,168,'输入 2.5 V',warm,16)+
   marks([184,45],[220,183],[512,54]);break}
 case 15:{
  b=path('M280 26V99H114V146M280 99H451V150M280 99V157M280 170V205')+
    res(280,35,44,true)+nodes([280,99])+label(229,31,'3.3 V')+label(358,64,vals[0]+' kΩ',pale)+
    meter(11,25,156,'BUS '+f(v[0])+' V')+path('M253 157H307M253 170H307',sky,4)+ground(280,205)+
    [114,451].map((x,j)=>path(`M${x} 145l${u===j?0:-24} 39M${x} 185V205`,u===j?mint:pale,3)+ground(x,205)+label(x+38,169,j?'B':'A',u===j?mint:pale,21)+nodes([x,145],[x,185])).join('')+
    run('M280 27V99'+(u===0?'H114V205':u===1?'H451V205':'V157'),h,mint,false)+label(280,193,vals[1]+' pF',sky,14)+
    label(70,118,u===0?'导通':'高阻',u===0?mint:pale,15)+label(497,118,u===1?'导通':'高阻',u===1?mint:pale,15)+marks([69,165],[242,65],[326,161]);break}
 case 16:{
  b=rect(30,33,185,181,'#1d4649',muted)+rect(345,33,185,181,'#1d4649',muted)+
    path('M120 65V181M420 84V122l30 -26V65M421 144L450 163V184M420 110V157')+
    path('M101 90H139L120 128ZM97 130H143',warm,3,warm)+op(c,dot(120,112,32,'#ffd26f55'))+
    label(122,58,'输入域')+label(442,58,'输出域')+label(122,199,f(v[0])+' mA',warm)+label(442,199,f(v[2])+' V',mint)+
    repeat(3,j=>op(c,run('M156 '+(108+19*j)+'H406',c,warm,false)+head(391,108+19*j,0,warm)))+
    path('M274 22V220M286 22V220',pale,1.5,'none','stroke-dasharray="5 6"')+label(280,238,'光传输 · 两侧地独立',pale,16)+marks([65,83],[280,72],[490,83]);break}
 case 17:{
  b=path('M162 30V208M162 116H325')+res(162,46,51,true)+res(162,143,55,true)+ground(162,208)+nodes([162,116])+
   run('M162 31V208',h,mint,false)+path('M135 190l49 -39h14',salmon)+label(105,32,'3.3 V')+label(89,91,vals[0]+' kΩ',pale)+
   label(97,175,'NTC',warm)+meter(194,65,136,f(v[2])+' V')+
   block(325,96,114,43,'启停判决')+path('M439 117H480')+dot(490,117,13,u?mint:muted)+
   label(485,155,u?'运行':'停机',u?mint:pale)+
   rect(240,188,257,14,'#27565a')+rect(240,188,257*(v[0]-20)/40,14,warm)+
   label(366,229,'温度 '+f(v[0])+' ℃　·　'+f(v[1])+' kΩ',warm)+marks([68,132],[206,47],[383,72]);break}
 case 18:{
  b=path('M53 70H506V91M506 164V185H53M386 70V185')+res(130,70,61)+res(130,185,61)+res(386,99,58,true)+
    run('M56 70H386V185H56',h,mint,false)+head(270,70,h>0?0:180)+head(270,185,h>0?180:0)+nodes([386,70],[386,185])+
    label(78,51,'正线　'+vals[0]+' Ω')+label(78,215,'负线　'+vals[1]+' Ω')+
    label(325,48,f(v[0])+' V',warm)+label(325,218,f(v[1])+' V',sky)+label(335,134,'120 Ω',pale)+
    rect(427,91,116,73,'#255258',muted)+label(486,116,'接收差分',white,16)+big(486,145,f(v[2],3)+' V',mint)+
    label(166,127,'共模 '+f(q.mean)+' V',pale)+marks([161,33],[161,221],[515,60]);break}
 case 19:{
  b=rect(55,78,118,99,'#973f49',salmon)+rect(387,78,118,99,'#235b87',sky)+
   big(114,134,'N')+big(446,134,'S')+repeat(5,j=>op(.3,path('M175 '+(89+j*19)+'H385',pale,2)+head(368,89+j*19,0,pale)))+
   dot(280,127,81,'#204b4e',muted,3)+
   `<g transform="rotate(${q.angle} 280 127)">${rect(255,62,50,130,ink,pale)+repeat(7,j=>path('M253 '+(101+9*j)+'l54 -6',warm,5))+dot(280,74,6,mint)+dot(280,180,6,salmon)}</g>`+
   dot(280,127,10,'#20333a',pale,4)+label(279,23,f(v[0])+' rpm',mint)+
   label(120,221,f(q.moment)+' mN·m',warm)+label(426,221,u?'附加载荷':'空转过程',pale)+
   marks([210,61],[355,62],[475,61]);break}
 case 20:{
  b=path('M36 116H526M295 153V213H184')+
    area(89,70,95,89,'P',salmon)+area(186,70,94,89,'N',sky)+area(282,70,95,89,'P',salmon)+area(379,70,95,89,'N',sky)+
    run('M40 138H519',h,warm,false)+op(h,head(488,138,0,warm))+
    op(c,path('M178 68C179 15 375 18 375 69',mint,3)+head(375,58,90))+
    label(45,92,'A')+label(518,92,'K')+label(136,219,'G '+(u?'开':'关'),u?warm:pale)+
    run('M185 213H295V159',u,mint,false)+label(425,210,'IH '+q.ih+' mA',pale)+marks([263,189],[279,28],[485,45]);break}
 case 21:{
  b=rect(179,37,199,170,'#265154',muted)+
   label(205,87,'D')+label(349,87,'Q')+label(281,124,'上升沿采样',pale)+
   label(280,165,'内部 '+q.latch,warm)+path('M180 150l20 15 -20 15')+
   path('M48 81H180',h?mint:muted,4)+path('M48 165H180',u?warm:muted,4)+path('M378 81H511',c?mint:muted,4)+
   label(101,67,'D = '+h)+label(101,193,'CLK = '+u)+label(446,65,'Q = '+c)+
   meter(392,131,140,'延迟 '+vals[1]+' ns',warm)+marks([154,41],[154,207],[403,44]);break}
 case 22:{
  b=rect(24,36,516,180,'#1c504d','#32736e',13)+
   path('M88 170V76H474V170H88','#b2773f',14)+run('M88 172V76H474V172H88',h,mint,false)+
   block(39,96,102,55,'电源')+block(421,96,102,55,'负载')+
   path('M349 170V125H472',sky,2)+nodes([349,170],[88,170],[474,170])+
   label(273,58,'供电铜箔',warm)+label(265,151,'共享段 R + L',warm)+
   op(h,head(301,76)+head(244,171,180))+
   label(95,202,'系统地',pale)+label(458,202,'本地地',pale)+
   meter(166,94,229,'地差 '+f(v[2])+' mV',v[2]<0?salmon:mint)+marks([175,54],[272,197],[393,149]);break}
 case 23:{
  const dy=10*c;
  b=path('M105 60H203M357 60H455M105 60V145M455 60V145M105 160V201H455V160M272 201V209')+
   path('M83 145h44m-44 15h44M433 145h44m-44 15h44',sky,4)+
   label(58,129,q.c+' pF',sky,16)+label(504,129,q.c+' pF',sky,16)+ground(272,209)+
   nodes([105,60],[455,60])+path('M203 40V168M357 40V168',warm,5)+
   path(`M223 ${40+dy}L337 ${40-dy}V${168-dy}L223 ${168+dy}Z`,mint,2,'#3b918d')+
   label(280,108,'石英')+label(282,190,'形变放大',pale,15)+marks([280,23],[173,94],[409,164]);break}
 }
 return `<svg viewBox="0 0 560 252" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${LabInside.list[id-1].title} · ${m.bands[k][1]}" font-family="system-ui, sans-serif">${b}</svg>`;
}
globalThis.LabInside.art=art;
})();
