'use strict';
// Hand-drawn schematics of the exact teaching models. Shared ground symbols are connected.
function wiring(i,m,r,x,y){
  const {line,dot,label}=Art,green='#69ecc4',orange='#ffbc76',ink='#d6e7e6';
  const num=(j,u)=>Bench.fmt(r.traces[j][3])+' '+u;
  const gnd=(a,b)=>line(`M${a} ${b}v9m-13 0h26m-21 6h16m-11 6h6`,ink,2.5);
  const node=(a,b)=>dot(a,b,4,orange);
  const power=(a,b,s)=>line(`M${a-10} ${b}h20`,ink)+label(a,b-9,s,ink,16);
  const wire=(path,active,c=green)=>line(path,ink,2.7)+(active?`<path class="flow" d="${path}" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 21" fill="none"/>`:'');
  const res=(a,b)=>line(`M${a} ${b}v9h-9v36h18v-36h-9m0 36v9`,ink,2.7);
  let d='',desc='';
  const on=r.level>0;
  if(i===0||i===2){
    const source=i===2?x+' V':m?'20 mA':'3 V';
    const load=i===2?'330 Ω':x+' Ω';
    d=dot(108,82,25,'#205157')+line('M108 57a25 25 0 1 1 -.01 0',ink,2.6)+
      (i===0&&m?line('M108 96V68m-7 9 7 -9 7 9',orange):label(108,78,'+',orange,19)+label(108,99,'−',ink,19))+
      wire('M108 57V29H311V38',on)+wire('M311 140H108V107',on)+res(311,38)+label(366,70,load)+label(56,88,source)+gnd(108,140)+node(108,140);
    if(i===0)d+=wire('M311 92V140',true);
    else d+=line('M311 92V102H295L311 124L327 102H311 M295 124H327 M311 124V140')+
      label(281,106,'A')+label(281,132,'K')+label(384,123,['LED','硅管','肖特基'][m],orange)+
      (!m?line('M328 100l14 -13m-8 0h8v8 M337 108l14 -13m-8 0h8v8',orange,2):'');
    desc=label(209,19,(i===0?(m?'20.00 mA':num(1,'mA')):num(0,'mA'))+' →',green);
  }else if(i===1){
    d=line('M317 39V85 M293 85H341 M293 98H341 M317 98V137')+gnd(317,137)+node(317,39)+label(391,97,y+' µF')+
      label(395,44,num(0,'V'),orange,17)+label(285,80,'+',orange);
    if(m===2){
      d+=wire('M317 39H128V64',true)+line('M128 64a24 24 0 1 1 -.01 0 M128 75v26m-6 -7 6 7 6 -7')+gnd(128,112)+label(62,93,'20 mA');
      desc=label(220,26,'向负载供电 ←',green);
    }else{
      d+=res(147,51)+label(97,84,'1 kΩ')+wire(m?'M317 39H147V51':'M147 51V39H317',Math.abs(r.traces[2][3])>.01)
        +(m?gnd(147,105):wire('M147 136V105',Math.abs(r.traces[2][3])>.01)+power(147,136,'')+label(147,157,'+3.3 V'));
      desc=label(222,26,m?'放电 ←':'充电 →',green);
    }
  }else if(i===3||i===4){
    const b=i===3;
    d=power(306,30,'+5 V')+res(306,30)+label(373,61,(b?y:5)+' Ω')+
      wire('M306 84V95L268 108',on)+node(306,89)+label(385,94,num(2,'V'),orange,17)+gnd(306,146)+
      label(325,110,b?'C':'D')+label(327,146,b?'E':'S')+label(223,107,b?'B':'G');
    if(b){
      d+=line('M268 96V141 M286 139l17 4 -9 -16')+wire('M268 126L306 146',on)+
        wire('M99 96V118H268',on,orange)+line('M99 96a21 21 0 1 1 .01 0 M99 63v23m-5 -6 5 6 5 -6')+
        power(99,35,'IB 驱动')+line('M99 35V54')+label(167,92,x+' µA',orange,16);
      desc=label(407,131,'IC  '+num(0,'mA'),green,17);
    }else{
      d+=line('M268 102v10m0 4v10m0 4v10 M256 102V140 M268 136L306 146 M81 118H132V109H186V127H132V118 M186 118H256')+
        label(157,98,'500 Ω')+power(81,73,(m?0:y)+' V')+line('M81 73V118')+label(165,151,'VGS  '+num(0,'V'),orange,16);
      desc=label(410,131,'ID  '+num(1,'A'),green,17);
    }
  }else if(i===5){
    d=wire('M120 38H200',on)+line('M200 38H210V28H268V48H210V38 M268 38H354V55'+('a15 10 0 0 1 0 20').repeat(3)+'V134H120')+
      label(241,20,y+' Ω')+label(423,90,'100 mH')+label(109,82,'K')+label(109,108,'A')+
      line('M120 38V73 M105 73H135 M120 73L105 99H135L120 73 M120 99V134')+node(120,38)+node(120,134)+
      label(247,92,num(0,'mA')+' →',green,18);
    if(m)d+=wire('M354 115V134H120V99',on)+label(247,156,'← 续流',green);
    else d+=line('M120 38H63V134H120')+boxSource();
  }else{
    d=power(184,30,'+3.3 V')+res(184,30)+node(184,84)+wire('M184 84H329',false)+label(372,89,num(0,'V'),orange,17)+
      label(103,64,m?num(1,'kΩ'):'10 kΩ')+label(232,62,m?m===1?'光敏':'NTC':'上拉')+gnd(184,138);
    if(m)d+=res(184,84)+label(108,117,y+' kΩ');
    else d+=line('M184 84V94L'+(on?'184':'217')+' 138')+node(184,138)+label(111,119,on?'按下':'松开')+label(382,130,'消抖后 '+num(1,'V'),green,16);
  }
  function boxSource(){
    return dot(63,86,22,'#102d34')+line('M63 64a22 22 0 1 1 -.01 0')+label(63,82,'+',orange,17)+label(63,102,'−')+label(22,93,'5 V');
  }
  return `<svg viewBox="0 0 510 174" role="img" aria-label="${Lessons[i].name}外部接线，${r.tip}">${d}${desc}</svg>`;
}
