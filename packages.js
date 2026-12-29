/* Package teaching views. All geometry here is illustrative, never fabrication data. */
(()=>{
'use strict';
const C=CircuitDoc;
const pack=(label,kind,order,tip,code='')=>({label,kind,order,tip,code});
const land={};
const pairs=[0,1],three=[0,1,2];
const foils=['0402 · 1.0 × 0.5 mm','0603 · 1.6 × 0.8 mm','0805 · 2.0 × 1.25 mm','1206 · 3.2 × 1.6 mm'];
const smd=(kind='chip')=>foils.map((s,j)=>pack(s,kind,pairs,'这里的尺寸表示英制封装名对应的标称外形。选用封装前还要核对焊盘推荐图、功率和装配能力。',String([.60,.63,.76,.65][j])));
const axial=pack('轴向直插','axial',pairs,'辨认色环和两端引线。直插封装需要核对孔径、孔距以及弯脚后的位置。');
land.resistor=[smd()[1],smd()[0],smd()[2],smd()[3],axial];
land.capacitor=[...smd('ceramic'),pack('径向电解 · 有极性示例','can',pairs,'外壳负极条与 PCB 正极标识要分别确认。这里以端口 0 作为正极演示，仿真电容本身不区分极性。')];
land.inductor=[pack('屏蔽式贴片电感','coil',pairs,'确认长宽、高度、额定电流和磁性件周围的布线空间。'),...smd('ceramic')];
for(const t of ['diode','zener','schottky','tvs','led','varactor','irled','photodiode']){
 land[t]=[pack(t==='led'?'贴片 LED':'SOD · 贴片二极管',t==='led'?'led':'diode',[1,0],'本图用条纹标出 K 极。LED 的倒角、色标和点标含义需按对应封装图确认。')];
}
for(const t of ['nmos','pmos','igbt','npn','pnp','ldo','jfet','triac','scr','darlington']){
 const bjt=['npn','pnp','darlington'].includes(t),ldo=t==='ldo';
 const arr=ldo?[1,0,2]:[2,1,0],tab=ldo?[2,1,0]:[2,0,1];
 const q=pack('SOT-23 · 三引脚示例','sot',arr,'顶视图单脚在右侧。相同外形可有多种引脚定义，先核对方向，再逐脚核对器件手册。');
 const r=pack('TO-220 · 直插示例','tab',tab,'从有字面看引脚。散热片的电气连接因型号而异，图中没有把它作为独立引脚。');
 land[t]=t==='igbt'?[r]:bjt?[q,pack('TO-92 · 直插示例','round',[1,2,0],'从平面有字的一侧观察。翻到板底时左右次序会反过来。')]:[q,r];
}
land.capESR=land.capacitor;land.coilDCR=land.inductor;
land.idealdiode=[pack('电源择向模块','term',pairs,'方向按 A 到 K。实际电路可能另有地和控制引脚。')];
land.shuntref=[pack('并联基准 · 阴极标记','diode',pairs,'本模型先 K 后 A。板上标注的极性和模块方向需仔细核对。')];
land.ssr=[pack('光控继电器 · 双列示意','dip',[2,3,1,0],'输入侧 A 与 K 有极性，输出端是本模型的双向开关。')];
land.opto=[pack('DIP-4 · 光耦','dip',[2,3,1,0],'左侧输入，右侧输出。不要把输入与输出两侧的地误认为同一个引脚。')];
land.timer555=[pack('双列 8 脚 · 555','dip',[1,3,0,6,7,4,5,2],'缺口向上，左上角为 1 脚 GND。沿逆时针数到右上角 VCC。'),pack('贴片 8 脚 · 555','so',[1,3,0,6,7,4,5,2],'顶视图从圆点处起逆时针数脚。逻辑功能相同，直插和贴片焊盘不同。')];
land.pot=[pack('三脚调节电阻','trim',[0,2,1],'中间示意滑动端。确认滑动方向，以及滑动端是否接到其中一个固定端。')];
for(const t of ['ntc','ldr','pptc','mov','rtd'])land[t]=[pack('径向双引脚','disc',pairs,'确认敏感面和安装高度。光敏电阻要避免遮光，温度传感器应避开无关热源。')];
land.fuse=[pack('贴片保险丝','ceramic',pairs,'核对焊端尺寸和分断条件。保险丝封装外形相同不代表动作特性相同。')];
land.relay=[pack('五脚继电器 · 教学排列','module',[2,3,1,4,0],'分别找出线圈 A1、A2 和触点 COM、NC、NO。很多继电器给出底视图，读图时留意方向。')];
for(const t of ['voltmeter','ammeter','dmm','dc','sine','square','generator','current','eload','lamp','switch','battery','probe','thermocouple','motor']){
 land[t]=[pack('双端接线 · 示意','term',pairs,'这是接线功能示意，板上可以选用接线端子或测试焊盘。工作台中的仪器是虚拟对象。')];
}
function choices(p){
 const n=C.pins(p).length,ports=C.pins(p);
 if(land[p.type])return land[p.type];
 const lesson='这张图把仿真功能端口依次映射到示例模块。实际芯片还可能有使能、补偿和散热焊盘。以具体型号的引脚图为准。';
 if(n===2)return [pack('双端元件示例','chip',pairs,lesson)];
 if(n===3)return [pack('三针模块示例','term',three,lesson)];
 return [pack('功能模块 · '+n+' 脚','module',ports,lesson),pack('双列焊盘 · '+(n+n%2)+' 脚','so',n%2?[...ports,-1]:ports,lesson)];
}
const body=(x,y,w,h,r,fill,a='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${a}/>`;
const text=(x,y,s,c='#e3ecef',f=12)=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${f}" font-family="Consolas,monospace" fill="${c}">${s}</text>`;
const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const path=(d,c,w=2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-linejoin="round" stroke-width="${w}"/>`;
function draw(p,pack,index,board=false){
 const {order,kind:t}=pack,uid='arts'+(board?'b':'p'),grad=name=>'url(#'+uid+name+')',metal=grad('metal'),black=grad('dark'),gold=grad('gold');
 const pins=order.length;
 let base='',before='',after='',marks='';
 function lead(j,x,y,w,h,hole=false){
   const active=index===order[j],fill=active?'#7df4c7':board?gold:metal;
   const pad=body(x-w/2,y-h/2,w,h,board&&hole&&j>0?Math.min(h,w)/2:3,fill);
   const side=x>120?1:-1,below=!(t==='so'||t==='dip'||t==='sot'||t==='module');
   const dx=below?0:side*(w/2+10),dy=below?h/2+14:4;
   const label=order[j]===-1?'–':String(j+1);
   let mark=text(x+dx,y+dy,label,active?'#78ffcf':'#e5ecec',13);
   if(active)mark+=body(x-w/2-3,y-h/2-3,w+6,h+6,4,'none','stroke="#5dffbf" stroke-width="2"');
   const attrs=order[j]<0?'':'data-pad="'+order[j]+'" style="cursor:pointer"';
   before+=' <g '+attrs+'>'+pad+(board&&hole?circle(x,y,4,'#0c171e'):'')+'</g>';
   marks+='<g '+attrs+'>'+mark+'</g>';
 }
 if(board){
   base=body(14,9,212,182,12,'#164337','stroke="#276553"');
   for(const [x,y] of [[26,21],[214,21],[26,179],[214,179]])base+=circle(x,y,5,'#b7a66a')+circle(x,y,2.8,'#10251f');
 }
 const silk='stroke="#d5f0dc" stroke-width="1.5" stroke-dasharray="4 3"';
 const outline=(x,y,w,h,r=3)=>body(x,y,w,h,r,'none',silk);
 if(['so','dip','sot','module'].includes(t)){
   const count=Math.ceil(pins/2),n0=Math.floor((pins+1)/2),leadY=112/Math.max(3,count-1),tall=Math.max(92,(count-1)*leadY+28);
   const tx=t==='module'?'#235e54':black;
   for(let j=0;j<pins;j++){
     const left=j<n0,total=left?n0:pins-n0,i=left?j:pins-j-1;
     lead(j,left?51:189,100+(i-(total-1)/2)*leadY,t==='dip'?20:33,Math.min(18,leadY*.68),t==='dip'||t==='module');
   }
   after=board?outline(71,100-tall/2,98,tall,4):body(64,103-tall/2,112,tall,7,'#070f15')+body(64,99-tall/2,112,tall-3,7,tx,'stroke="#43525b"')+body(70,104-tall/2,100,tall-13,4,'#23323b')+text(120,100,p.id)+text(120,116,p.type.toUpperCase().slice(0,10),'#97afbb',10);
   if(t==='dip'||t==='so')after+=path('M110 '+(100-tall/2)+'a10 9 0 0 0 20 0',board?'#ffeebe':'#7f98a1',2);
   after+=circle(81,112-tall/2,4,board?'#e9fff6':'#8ca3aa');
 }else if(['tab','round','trim','term','disc','can'].includes(t)){
   const h=board?22:58,step=pins===3?44:65;
   for(let j=0;j<pins;j++)lead(j,120+(j-(pins-1)/2)*step,board?100:132,board?23:9,h,true);
   if(board)after=outline(53,64,134,72)+(t==='can'?text(85,83,'+'):'');
   else if(t==='tab')after=body(65,13,110,58,4,metal)+circle(120,32,10,'#101922')+body(57,52,126,66,5,black)+text(120,90,p.id);
   else if(t==='round')after='<path d="M66 106V71Q68 20 120 20T174 71V106Z" fill="'+black+'"/>'+text(120,87,p.id);
   else if(t==='disc')after=circle(120,66,53,p.type==='ldr'?'#ce9b6f':'#357c92')+(p.type==='ldr'?path('M90 42H146V52H93V62H149V72H93V82H145V92H99','#745037',5):text(120,71,p.id));
   else if(t==='can')after=body(68,19,104,103,9,black)+body(146,19,16,103,2,metal)+text(154,74,'−','#192a35',20)+text(108,75,p.id);
   else after=body(54,28,132,82,6,grad('blue'))+(t==='trim'?circle(120,65,24,gold)+path('M103 81L137 49','#805a31',5):order.map((_,j)=>{const x=120+(j-(pins-1)/2)*step;return circle(x,67,17,metal)+path('M'+(x-9)+' 58l18 18','#334453',3)}).join(''));
 }else{
   const through=t==='axial';
   for(let j=0;j<2;j++)lead(j,j?185:55,100,board?(through?20:45):through?65:36,board?(through?20:80):through?7:66,through);
   if(board)after=outline(83,63,74,74)+(['diode','led'].includes(t)?text(53,48,'K'):'');
   else if(t==='axial')after=body(57,78,126,44,18,'#c98e54')+[['#79442e',74],['#282327',89],['#be332a',104],['#dcb348',154]].map(([c,x])=>body(x,78,7,44,2,c)).join('');
   else if(t==='led')after=body(65,64,110,72,4,'#e9ece0')+circle(120,100,24,'#ffaf61')+path('M74 70V130','#347967',7);
   else if(t==='coil')after=body(61,44,118,112,8,'#4e5c66')+circle(120,100,48,black)+text(120,106,p.id);
   else after=body(63,64,114,72,3,t==='ceramic'?'#bfa17b':black)+(t==='diode'?body(73,64,11,72,1,metal):text(120,105,p.id));
 }
 const gradient=(k,a,b,c)=>`<linearGradient id="${uid+k}" x2=".2" y2="1"><stop stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
 return `<svg viewBox="0 0 240 203" role="img" aria-label="${board?'焊盘顶视示意':'外观示意'}"><defs>${gradient('metal','#768c9a','#f6ffff','#788e9c')+gradient('dark','#52616b','#1b252e','#0c1014')+gradient('gold','#967038','#f8cd78','#a38235')+gradient('blue','#3989c2','#236296','#164364')}</defs>${base+before+after+marks}</svg>`;
}
globalThis.LabPackages={choices,draw};
})();
