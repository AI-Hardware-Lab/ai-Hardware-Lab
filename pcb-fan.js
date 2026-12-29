/* Transfer the learner's own schematic. A role describes a footprint pose,
   never the required net. All pad numbers & nets come from the source pins.
   Unsupported extras remain on the board, to be routed by the learner. */
(()=>{
'use strict';
const T=LabBoard,B=LabLayout,A=LabFan,C=CircuitDoc;
const {part,pair,terminal,source,via,wire}=T;
function transfer(raw){
 const doc=C.validate(raw),h=A.inspect(doc);
 if(h.errors.length)throw Error(h.errors[0]);
 const {source:input,reg,mcu,ntc,mos,motor,fuse,led}=h.p;
 const {gateSeries,gatePull,clamp,reverse}=h;
 const spec=new Map(A.bom(doc).map(([id,title,params])=>[id,[title,params]]));
 const items=doc.parts.filter(t=>!C.one(t)&&t.type!=='voltmeter');
 const ids=new Map(),used=new Set(items.map(p=>p.id));
 let auto=1;
 for(const p of items){
   let id=p.id;
   if(!B.safe(id)){do{id='X'+auto++}while(used.has(id));used.add(id)}
   ids.set(p,id);
 }
 const id=p=>ids.get(p);
 const pin=(p,i=0)=>h.named[p.id+':'+i],names=p=>C.pins(p).map(i=>pin(p,i));
 const ref=(p,n)=>id(p)+'.'+(names(p).indexOf(n)+1);
 const has=(p,n)=>names(p).includes(n);
 const pick=(types,a,b)=>items.find(p=>types.includes(p.type)&&has(p,a)&&has(p,b));
 const pwr=pick(['capacitor'],'VM','GND'),logic=pick(['capacitor'],'3V3','GND');
 const upper=pick(['ntc','resistor'],'3V3','ADC'),lower=pick(['ntc','resistor'],'ADC','GND');
 const first=has(fuse,'12V')?fuse:reverse,second=first===fuse?reverse:fuse;
 const middle=names(first).find(t=>t!=='12V');
 const lp=pick(['resistor'],'IO',pin(led)),ln=pick(['resistor'],pin(led,1),'GND');
 const lamp=pin(led,1)==='GND'&&lp&&pin(led)!=='IO'?lp:pin(led)==='IO'&&ln&&pin(led,1)!=='GND'?ln:null;
 const filled=new Set(),parts=[];
 const make=(p,o)=>{
   if(!p||filled.has(p))return;
   const [title,params]=spec.get(p.id);
   o.original=p.id;o.type=p.type;o.spec=title+' · '+params;
   for(const [j,m] of o.pins.entries()){
      if(m.net!==pin(p,j))throw Error('网表引脚与布局不一致 '+p.id+' #'+(j+1));
      m.src=p.id+':'+j;
   }
   parts.push(o);filled.add(p);
 };
 const generic=p=>({resistor:'res',capacitor:'cap',ntc:'ntc',fuse:'fuse',pptc:'fuse',led:'led'})[p.type]||'diode';
 function two(p,label,x,y,a,vertical=false,pitch=4,w=1.65,height=2){
    if(!p||filled.has(p))return;
    const r=(vertical?1:0)+(a===pin(p)?0:2);
    make(p,pair(id(p),label,generic(p),x,y,pin(p),pin(p,1),r,pitch,w,height));
 }
 make(input,terminal(id(input),'12 V 入口',4,11,names(input),6));
 make(motor,terminal(id(motor),'电机端子',68,11,names(motor),6));
 const kn=p=>p===fuse?'输入保险':'防反接';
 two(first,kn(first),12,8,'12V');two(second,kn(second),20,8,middle);
 two(clamp,'续流管',61,11,'VM',true,6,1.9,2.5);
 make(mos,part(id(mos),'NMOS','mos',60,26,9.8,10,[[1,pin(mos),0,-4,3,1.8],[2,pin(mos,1),0,4,3,1.8],[3,pin(mos,2),-4,0]]));
 two(gateSeries,'栅极串阻',51,26,'IO');
 two(gatePull,'下拉',53,31.5,'GATE',true);
 two(pwr,'输入储能',11,18,'VM',true);
 make(reg,part(id(reg),reg.type==='ldo'?'LDO':'Buck 模块','ic',18,18,9.8,7,
   [[1,pin(reg),4,-2],[2,pin(reg,1),-4,2],[3,pin(reg,2),-4,-2]]));
 two(logic,'逻辑去耦',36,23,'3V3');
 make(mcu,part(id(mcu),'温控 MCU','ic',36,32,9.8,10,
   [[1,pin(mcu),4,0],[2,pin(mcu,1),2,-4],[3,pin(mcu,2),-4,0],[4,pin(mcu,3),-2,-4]]));
 two(upper,upper===ntc?'NTC':'上臂',20,28,'3V3',true);
 two(lower,lower===ntc?'NTC':'下臂',20,36,'ADC',true);
 if(lamp){
   two(lamp===lp?lamp:led,lamp===lp?'限流':'指示灯',43,37,'IO',true);
   const tail=lamp===lp?led:lamp;
   two(tail,lamp===lp?'指示灯':'限流',43,44,names(tail).find(n=>n!=='GND'),true);
 }
 // A parking strip for all other two-terminal parts. No missing or invented nets.
 const extras=items.filter(t=>!filled.has(t));
 for(const [j,v] of extras.entries())two(v,spec.get(v.id)[0],6+(j%8)*9,54+Math.floor(j/8)*7,pin(v));
 if(filled.size!==items.length)throw Error('有器件尚未分配封装。');
 const pairs=[first,second,reg,mcu,motor,clamp,mos,gateSeries,gatePull,ntc,input];
 const roles=Object.fromEntries(['first','second','reg','mcu','motor','clamp','mos','series','pull','ntc','input'].map((k,i)=>[k,id(pairs[i])]));
 const link=(p,n)=>p&&has(p,n)?ref(p,n):null;
 const tap={logic:link(logic,'3V3'),pwr:link(pwr,'VM'),adc:link(ntc,'ADC'),
   firstIn:ref(first,'12V'),firstOut:ref(first,middle),secondIn:ref(second,middle),secondOut:ref(second,'VM'),
   wheel:ref(clamp,'VM'),catch:ref(clamp,'SW'),gate:ref(gateSeries,'GATE'),pull:ref(gatePull,'GATE')};
 const d=B.register({
   id:7,lesson:120,product:5,w:74,h:50+7*Math.ceil(extras.length/8),title:'温控风扇整板',subtitle:'12 V 供电 · 温控 MCU · 电机',
   aim:'把通过验收的原理图变成双层板。沿着保护、稳压、温控、栅极驱动和续流路径逐段核对。把敏感 ADC 与开关节点隔开。',
   lessonText:'在原理图中，同一网络上电位相同。到了板上，每段铜都有阻抗。先排电流大的输入与电机回路，再让输入电容贴近稳压器，逻辑电容贴近 MCU，最后从较安静的位置引出温度信号。',
   exercise:'供电与电机主路径 ≥ 1.2 mm，源极就近回地。续流环 ≤ 52 mm²。串阻末端 ≤ 6 mm，ADC 总长 ≤ 25 mm、离 SW ≥ 3 mm。检查输入与逻辑去耦。',
   tip:'先从两只锁定端子开始。把续流管跨接到电机接口旁，NMOS 靠近开关端。栅极下拉从串阻的管侧引出。保留底层连续接地铜，给功率管源极单独引地过孔。',
   limits:'供电源和电机转换为接线端子。电压表、节点和地符号不占封装。其余元件按原端口顺序从 1 编号。抽象稳压模块只展开输入、输出和地。此板只做教学核对，不产生投产文件。',
   refs:[source(5,16,'TI · 电机驱动布局'),source(3,6,'ADI · 逻辑电源去耦')],
   widths:{'12V':1.2,[middle]:1.2,VM:1.2,GND:1.2,SW:1.2,GATE:.6,IO:.4,'3V3':.8,ADC:.25},
   parts,roles,tap,extras:extras.map(id),partial:!!extras.length||!upper||!lower||!lamp||!pwr||!logic
 });
 d.signature=JSON.stringify(parts.map(o=>[o.id,o.type,o.pins.map(m=>m.net)]).sort(([a],[b])=>a.localeCompare(b)));
 d.make=(mode='start')=>{
    const s=B.fresh(d),w=(net,width,...args)=>wire(d,s,net,width,...args);
    if(mode==='blank'||mode==='start'){
       T.set(s,id(gateSeries),49,17);T.set(s,id(clamp),41,9);T.set(s,id(logic),30,19);
       if(upper)T.set(s,id(upper),9,28);
       if(lower)T.set(s,id(lower),9,36);
    }
    if(mode==='blank'||mode==='practice')return s;
    w('12V',1.2,ref(input,'12V'),tap.firstIn);w(middle,1.2,tap.firstOut,tap.secondIn);
    if(mode==='start')return s;
    w('VM',1.2,tap.secondOut,tap.wheel,ref(motor,'VM'));
    w('SW',1.2,ref(motor,'SW'),tap.catch);w('SW',1.2,tap.catch,[61,21],ref(mos,'SW'));
    w('GND',1.2,ref(mos,'GND'),via(s,'GND',60,33.5));
    w('GATE',.6,tap.gate,...mode==='bad'?[[53,20],[56,20]]:[],ref(mos,'GATE'));
    w('GATE',.4,tap.gate,tap.pull);w('GND',.6,ref(gatePull,'GND'),[60,33.5]);
    w('VM',.8,[26,8],[26,12],[11,12],tap.pwr,ref(reg,'VM'));
    w('GND',.8,ref(pwr,'GND'),ref(reg,'GND'),via(s,'GND',14,22.5));
    w('3V3',.8,ref(reg,'3V3'),[24,18],[24,23],tap.logic,ref(mcu,'3V3'));
    w('GND',.8,ref(mcu,'GND'),ref(logic,'GND'),via(s,'GND',40.5,23));
    w('IO',.4,ref(mcu,'IO'),[43,32],ref(gateSeries,'IO'));
    if(upper){
       w('3V3',.4,[24,23],[20,23],ref(upper,'3V3'));
       w('ADC',.25,ref(upper,'ADC'),[20,32]);
    }
    if(lower){
       w('ADC',.25,ref(lower,'ADC'),[20,32]);
       w('GND',.6,ref(lower,'GND'),via(s,'GND',20,40.5));
    }
    if(upper||lower)w('ADC',.25,[20,32],...mode==='bad'?[[24,32],[24,44],[29,44],[29,32]]:[],ref(mcu,'ADC'));
    if(lamp){
       const p=lamp===lp?lamp:led,q=lamp===lp?led:lamp,n=names(q).find(t=>t!=='GND');
       w('IO',.4,[43,32],ref(p,'IO'));
       w(n,.4,ref(p,n),ref(q,n));
       w('GND',.6,ref(q,'GND'),via(s,'GND',46,46));
    }
    return s;
 };
 return d;
}

function checkFan({a,test,length,gauge,loop,notes,r,mm,points,toPlane}){
 const d=a.d,{tap:t,roles:o}=d;
 const motor=o.motor+'.1',sw=o.motor+'.2',gate=o.mos+'.3',src=o.mos+'.2';
 gauge('供电和电机干线',[[o.input+'.1',t.firstIn],[t.firstOut,t.secondIn],[t.secondOut,motor],[sw,o.mos+'.1'],[motor,t.wheel],[sw,t.catch]],1.2,
    '沿电源入口、两级保护、电机和续流管检查功率路径。引往稳压模块的支路可单独选线宽。');
 const g=toPlane(a,src);
 test('源极引地',g?mm(g.len)+' / '+mm(g.width):'待接地','≤ 5 mm，宽 ≥ 1.2 mm',g&&g.len<=5+1e-7&&g.width>=1.2-1e-7,
    '用短而宽的顶层铜线从源极接入主地面。检查过孔位置与底层铜区。',g?.keys||points(src));
 loop([motor,t.wheel,t.catch,sw],52,18,'续流回路');
 length('串阻到栅极',r(t.gate,gate),6,'栅极限流电阻尽可能靠近管脚。',[t.gate,gate]);
 length('下拉到栅极',r(t.pull,gate),9,'把下拉接在串阻之后，并检查源极参考。',[t.pull,gate]);
 for(const [name,net,pin,gnd,budget] of [['输入电容','VM',o.reg+'.3',o.reg+'.2',10],['逻辑去耦','3V3',o.mcu+'.4',o.mcu+'.2',14]]){
    const opts=d.parts.filter(p=>p.type==='capacitor'&&p.nets.includes(net)&&p.nets.includes('GND'));
    const z=opts.map(p=>{
       const k=n=>p.pins.find(m=>m.net===n).key;
       return B.loop(a,k(net),pin,gnd,k('GND'));
    }).filter(Boolean).sort((x,y)=>x.len-y.len)[0];
    test(name+'去回总长',mm(z?.len),'≤ '+mm(budget),z&&z.len<=budget+1e-7,'电容两个引脚都要靠近对应器件。就近做顶层短连接，再引到电源和地平面。',z?.keys||points(pin,gnd,...opts.flatMap(p=>p.pins.map(m=>m.key))),z?.polygon);
 }
 const adc=a.nets.ADC,gap=B.netClearance(a,'SW','ADC');
 test('温度采样总长',adc.connected?mm(adc.len):'待接线','≤ 25 mm',adc.connected&&adc.len<=25+1e-7,
    '缩短整个 ADC 网络，包括分压中点到 MCU 的支线。',adc.taps.map(t=>t.key).concat(adc.seg.map(t=>t.key)));
 test('ADC 与 SW 投影净距',mm(Math.max(0,gap.min)),'≥ 3 mm',gap.min>=3-1e-7,
    '把温度信号与电机开关节点分区，避免两层投影相叠。',gap.keys,undefined,gap.point);
 notes.push('当前网表共 '+d.parts.length+' 个封装、'+Object.keys(d.pins).length+' 个焊盘、'+d.names.length+' 个网络。所有引脚均来自这份原理图。');
 if(d.partial)notes.push('个性化接法已保留。示范只连接识别到的功能段，剩余器件请依据飞线和网络表完成。');
}
Object.assign(T,{transfer,checkFan});
T.list.push(transfer(A.example()));
})();
