/* A 12 V educational fan controller. The stored circuit is a normal editable
   workbench project. Only test inputs are changed for the scenario runs. */
(()=>{
'use strict';
const C=CircuitDoc,P=LabPath,E=LabEngineering,G=LabGrowth,F=LabOpen.fmt;
const blank=()=>({...C.example(-1),name:'温控风扇 · 自己设计',base:.0005});
function example(upper=false,supply='buck',protection='schottky'){
 const d=blank(),parts=d.parts;
 function add(id,type,x,y,rot=0,f={}){
   const p=C.make(type,id,x,y,rot);
   Object.assign(p,typeof f==='number'?{value:f}:f);parts.push(p);
 }
 const join=(a,b,...via)=>d.wires.push(C.wire(a.includes(':')?a:a+':0',b.includes(':')?b:b+':0',via.map(([x,y])=>({x,y}))));
 const dot=(id,x,y)=>add(id,'junction',x,y);
 const gr=(id,x,y,p)=>{add('G'+id,'ground',x,y);join(p,'G'+id)};
 add('V1','dc',-1000,-180,90,12);
 gr(1,-1000,0,'V1:1');
 add('F1','fuse',-820,-420,0,{hold:.65,tau:.08});
 add('D1',protection,-600,-420);
 join('V1','F1',[-1000,-420]);join('F1:1','D1');
 dot('J1',-360,-420);join('D1:1','J1');
 add('C1','capacitor',-360,-260,90,10e-6);join('J1','C1');gr(2,-360,-140,'C1:1');
 add('U1',supply,-20,-300,0,{set:3.3});
 join('J1','U1:2',[-220,-420],[-220,-300]);gr(3,-20,-200,'U1:1');
 add('C2','capacitor',300,-180,90,1e-6);
 dot('J2',140,-300);join('U1','J2');join('J2','C2',[300,-300]);gr(4,300,-40,'C2:1');
 add('U2','fanctl',140,180,0,{upper:+upper,ton:45,toff:40});
 dot('J3',140,-60);join('J2','J3');join('J3','U2:3');gr(5,140,380,'U2:1');
 const up=upper?'RT1':'R1',down=upper?'R1':'RT1';
 add('R1','resistor',-540,upper?320:60,90,1e4);
 add('RT1','ntc',-540,upper?60:320,90);
 join('J3',up,[-540,-60]);dot('J4',-540,180);
 join(up+':1','J4');join('J4',down);join('J4','U2:2');gr(6,-540,480,down+':1');
 add('R2','resistor',560,180,0,220);dot('J5',360,180);join('U2','J5');join('J5','R2');
 add('R3','resistor',740,340,90,47000);dot('J6',740,180);join('R2:1','J6');join('J6','R3');gr(7,740,500,'R3:1');
 add('R4','resistor',360,320,90,1000);add('LED1','led',360,520,90);
 join('J5','R4');join('R4:1','LED1');gr(8,360,640,'LED1:1');
 add('Q1','nmos',960,180);join('J6','Q1:2');gr(9,960,360,'Q1:1');
 add('M1','motor',960,-200,90,{ohms:15,ind:.002,ke:2.4,rpm:0});add('D2','diode',1200,-200,270);
 dot('J7',960,-420);dot('J8',960,-20);join('J1','J7');join('J7','M1');join('J7','D2:1',[1200,-420]);
 join('D2','J8',[1200,-20]);join('M1:1','J8');join('J8','Q1');
 d.channels=[C.channel('U2'),C.channel('M1','i')];d.name='温控风扇 · 参考方案';
 return C.validate(d);
}
function components(d){
 const one=(...ts)=>d.parts.find(p=>ts.includes(p.type));
 return {source:one('dc'),fuse:one('fuse','pptc'),reg:one('buck','ldo'),mcu:one('fanctl'),ntc:one('ntc'),mos:one('nmos'),motor:one('motor'),led:one('led')};
}
function frame(doc,{vin=12,temp=25,last=false,rpm=0,fault='',fixed=true,steps=24,dt=.0005}={}){
 const d=structuredClone(doc),p=components(d);
 const {source,fuse,reg,mcu,ntc,mos,motor,led}=p;
 source.value=vin;
 if(fixed){
   Object.assign(ntc,{r25:1e4,beta:3950});
   Object.assign(motor,{ohms:15,ke:2.4,ind:.002});
   Object.assign(mos,{rOn:.1,vth:2,bodyVf:.75});
 }
 ntc.temp=temp;motor.rpm=rpm;
 if(fault==='open'||fault==='short'){
    ntc.type='resistor';ntc.value=fault==='open'?1e8:.1;
 }
 if(fault==='jam'){
   // Keep a cold-path sample. Once a fuse opens, an inductive network is
   // discontinuous. Estimate only the pre-trip time for this explicit fault.
   motor.rpm=0;motor.ohms=8;fuse.type='resistor';fuse.value=fuse.rcold;
 }
 const sim=CircuitEngine.create(d,{time:0,readings:{[mcu.id]:{latch:!!last}}});
 if(sim.floatingGates.length)throw Error('栅极浮空。请检查 '+sim.floatingGates.join('、')+' 的直流回路。');
 const missing=d.parts.find(t=>!C.one(t)&&!sim.activeIds.has(t.id));
 if(missing)throw Error('没有连接到参考地的元件 '+missing.id);
 const waves=[];let r;
 for(let j=0;j<steps;j++){
   r=sim.step(dt).readings;
   const m=r[mcu.id],h=r[fuse.id];
   waves.push([dt*(j+1)*1000,m.vin,r[motor.id].i,m.v,h.heat??0]);
 }
 const m=r[mcu.id],h=r[fuse.id],a=r[motor.id],v=r[mos.id],u=r[reg.id];
 const trip=abs(h.i)>fuse.hold?-fuse.tau*Math.log1p(-((fuse.hold/h.i)**2)):null;
 const out={temp,vin,rpm,fault,trip,on:m.latch,bad:m.fault,vdd:m.vin,adc:m.control,io:m.v,code:m.code,hi:m.hi,lo:m.lo,
    im:a.i,vm:a.v,pwm:v.vgs,vds:v.v,iq:v.i,id:abs(m.i),il:r[led.id].i,it:-r[source.id].i,
    fuseI:h.i,heat:h.heat??0,tripped:!!h.latch,regIn:u.vin,regLoss:u.vin*u.input+u.i*u.v,rt:r[ntc.id].v*r[ntc.id].i,
    waves,r};
 for(const v of Object.values(out))if(typeof v==='number'&&!Number.isFinite(v))throw Error('读数异常，请检查参考地和电源方向。');
 return out;
}
const abs=Math.abs;

const brief=[
 '设计一块 12 V 风扇板，输入 10.8～13.2 V。全板需串保险和防反接器件。用 Buck 或 LDO 得到 3.3 V，输入端与逻辑侧都要有本地电容。',
 '采用 10 kΩ、B = 3950 K 的 NTC 和温控 MCU。NTC 可在上臂或下臂。升至 45 ℃ 启动，降至 40 ℃ 停止，中间区保持原状态。',
 'NMOS 低侧带有刷电机，有栅极限流、关断下拉和绕组续流。运行时有状态灯，温度探头开路或短路时请求散热。这是本题约定的故障策略。',
 '在编辑器里自由放件和连线。给每个功能选值，提交后分别检查接线、温度轨迹、供电边界、保护和器件损耗。电路通过后继续做双层板。'
];
const scope='工单使用一个有刷电机作为风扇等效负载。验收固定绕组 15 Ω、2 mH、反电动势系数 2.4 mV/rpm，静止或给定 3000 rpm。NMOS 采用库默认参数。用每步 0.5 ms、每工况 12 ms 的电气窗口，工况间只传递 MCU 运行状态。没有模拟真实机械加速、风量、熔弧和整机热反馈。';
const hints=[
 '先做电源链。入口经过保险和单向保护后分成两路，一路供电机，另一路降到 3.3 V。两路共地，区分受保护母线和开关节点。',
 '把分压中点接 MCU 的 ADC。温控 MCU 的固定电阻标称值与热敏体位置要和你接的电路一致。IO 可分支到指示灯限流电阻和栅极串阻。',
 '先让电机电流经过 NMOS 到地。关断时绕组要有另一条续流路径。检查栅极下拉，并用 I²R 与暂态热模型比较启动和持续异常。'
];
const options=['dc','fuse','pptc','schottky','diode','idealdiode','buck','ldo','capacitor','resistor','ntc','fanctl','led','nmos','motor','voltmeter','ground','junction'];
function inspect(doc){
 const p=components(doc),errors=[],warnings=[],nets=E.nets(doc);
 const by=t=>doc.parts.filter(p=>p.type===t);
 const must=(ok,reason)=>{if(!ok)errors.push(reason)};
 if(!doc.parts.length)return {p,errors:['画布还是空的。先从电源、地和保护路径开始。'],nets};
 must(doc.parts.length<=55&&doc.wires.length<=150,'本整板夹具支持 55 个元件与 150 条线。');
 for(const names of [['dc'],['fuse','pptc'],['buck','ldo'],['ntc'],['fanctl'],['nmos'],['motor'],['led']]){
   must(names.reduce((a,t)=>a+by(t).length,0)===1,'本工单使用一只'+names.map(t=>C.config[t].name).join('或')+'。');
 }
 const invalid=doc.parts.filter(p=>!options.includes(p.type));
 must(!invalid.length,'夹具不支持 '+invalid.map(p=>p.id).join('、')+'，请看可用元件。');
 must(nets.some(a=>a.ground),'需要公共参考地。');
 if(errors.length)return {p,nets,errors};
 const {source,fuse,reg,mcu,ntc,mos,motor,led}=p;
 const node=(part,i=0)=>part&&nets.find(z=>z.refs.includes(part.id+':'+i));
 for(const part of doc.parts)if(!C.one(part)){
   for(const j of C.pins(part))if(!node(part,j))errors.push(E.pinName(doc,part.id+':'+j)+' 未接通。');
 }
 const g=nets.find(k=>k.ground),plus=node(source),vin=node(reg,2),logic=node(reg),out=node(mcu),adc=node(mcu,2),gate=node(mos,2),sw=node(mos);
 const between=(t,a,b)=>by(t).filter(p=>node(p)===a&&node(p,1)===b||node(p)===b&&node(p,1)===a);
 const diodes=['diode','schottky','idealdiode'].flatMap(by);
 const clamp=diodes.find(p=>node(p)===sw&&node(p,1)===vin);
 const path=[node(fuse),node(fuse,1)];
 const reverse=diodes.find(p=>node(p)===plus&&path.includes(node(p,1))&&path.includes(vin)||node(p,1)===vin&&path.includes(node(p))&&path.includes(plus));
 must(source.value===12,'用 12 V 作为额定输入，验收时由夹具切换上下限。');
 must([source,reg,mcu,mos].every(t=>node(t,1)===g),'检查输入负端、稳压器 GND、MCU 地和 NMOS 源极的公共参考。');
 must(new Set([g,plus,vin,logic,out,adc,gate,sw]).size===8,'电源、采样、栅极或开关节点重合。确认串联元件没有被导线旁路。');
 must(node(mcu,3)===logic,'稳压器输出应送到 MCU 的 VDD。');
 must(clamp,'检查电机两端的续流支路。阳极接开关节点，阴极接受保护母线。');
 must(reverse&&path[0]!==path[1]&&node(reverse)!==node(reverse,1),'从入口到电源分支须串联过流保护与正向导电的防反接器件。两者的先后均可。');
 must(node(motor)===vin&&node(motor,1)===sw,'检查电机正负端和 NMOS 的漏极，电机应在保护之后。');
 must([node(ntc),node(ntc,1)].includes(adc),'NTC 需要参与 ADC 分压。将分压点送到 ADC。');
 const gateSeries=between('resistor',out,gate).find(p=>p.value>=47&&p.value<=1000);
 const gatePull=between('resistor',gate,g).find(p=>p.value>=1e4&&p.value<=2e5);
 must(gateSeries,'本题要求 IO 和栅极间串联 47～1000 Ω 的独立栅极电阻。');
 must(gatePull,'本题要求栅极到源极有 10～200 kΩ 下拉。');
 const capAt=net=>between('capacitor',net,g).reduce((s,p)=>s+p.value,0);
 must(capAt(vin)>=4.7e-6,'受保护母线对地的电容合计至少 4.7 μF。');
 must(capAt(logic)>=1e-7,'逻辑电源对地的电容合计至少 0.1 μF。');
 must(abs(ntc.r25-1e4)<1e-8&&abs(ntc.beta-3950)<1e-8,'使用 R25 = 10 kΩ、B = 3950 K 的 NTC。');
 must(mcu.ton===45&&mcu.toff===40,'检查 MCU 设置。要求 45 ℃ 开、40 ℃ 关。');
 if(motor.rpm!==0||motor.ohms!==15||motor.ind!==.002||motor.ke!==2.4)warnings.push('原稿保留你的电机参数。验收换成工单规定的电机和转速。');
 if(mos.vth!==2||mos.rOn!==.1||mos.bodyVf!==.75)warnings.push('原稿保留你的开关管参数。验收换成库默认 NMOS。');
 const labels=[[g,'GND'],[plus,'12V'],[vin,'VM'],[logic,'3V3'],[out,'IO'],[adc,'ADC'],[gate,'GATE'],[sw,'SW']];
 const named=Object.fromEntries(nets.flatMap((net,j)=>net.refs.map(ref=>[ref,labels.find(q=>q[0]===net)?.[1]||'N'+(j+1)])));
 return {p,errors,nets,warnings,named,clamp,reverse,gateSeries,gatePull};
}
function evaluate(raw){
 const z={ok:false,wired:false,errors:[],warnings:[],rows:[],history:[],waves:[],tag:''};
 const check=(title,actual,target,ok,reason)=>{
   z.rows.push({title,actual,target,ok:!!ok,reason});
 };
 const mA=v=>F(v*1e3,'mA'),V=v=>F(v,'V'),between=(v,lo,hi)=>v>=lo-1e-8&&v<=hi+1e-8;
 const range=(a,unit)=>F(Math.min(...a))+' ～ '+F(Math.max(...a),unit);
 try{
    const doc=C.validate(raw),design=inspect(doc);z.errors=design.errors;z.warnings=design.warnings||[];
    if(z.errors.length)return z;
    const {p,reverse}=design;
    const sequence=[25,42,44.7,45,48,42,40.3,40,42],want=[0,0,0,1,1,1,1,0,0];
    let last=false;
    for(const [j,temp] of sequence.entries()){
      const a=frame(doc,{temp,last,rpm:want[j]&&last?3000:0});
      last=a.on;
      z.history.push({temp,want:!!want[j],on:last,code:a.code,adc:a.adc,vdd:a.vdd,io:a.io,im:a.im,led:a.il,fault:a.bad});
    }
    z.wired=true;
    const h=z.history;
    check('启动、保持与停止',h.map(r=>r.on?'开':'关').join(' '),'45 ℃ 开，40 ℃ 关',h.every(t=>t.want===t.on&&!t.fault),'核对热敏位置、标称固定电阻与 ADC 接线。对比两次进入 42 ℃。');
    check('开关与负载一致',range(h.filter(t=>t.want).map(t=>t.im*1000),'mA'),'运行 > 100 mA，停止 < 1 mA',h.every(t=>t.want?t.im>.1:abs(t.im)<.001),'控制器发出命令后，还要观察电机是否真的有电流。');
    check('运行指示',range(h.filter(t=>t.want).map(t=>t.led*1000),'mA'),'亮 0.5～5 mA，灭 < 0.05 mA',h.every(t=>t.want?between(t.led,.0005,.005):abs(t.led)<.00005),'检查 LED 极性、限流阻值及状态信号。');
    const a=frame(doc,{temp:46,vin:13.2}),low=frame(doc,{temp:46,vin:10.8,rpm:3000}),run=frame(doc,{temp:46,vin:13.2,rpm:3000}),idle=frame(doc,{temp:25}),ops=[a,low,run,idle];
    z.waves=a.waves;
    z.tag='当前配置的启动码 '+a.hi+'，停止码 '+a.lo+'。'+(a.hi>a.lo?'高温对应较大的 ADC 码。':'高温对应较小的 ADC 码。');
    const rails=ops.flatMap(t=>t.waves.slice(2).map(row=>row[1]));
    check('逻辑供电边界',range(rails,'V'),'3.20～3.40 V',rails.every(x=>between(x,3.2,3.4)),'在输入上下限和启动负载下检查稳压器的设定、压差与供电路径。');
    check('高压启动电流',mA(a.im),'0.5～1 A，12 ms 内不动作',between(a.im,.5,1)&&!a.tripped&&a.heat<1,'查看输入限流、保护设置和电机端子。');
    check('低压运行电流',mA(low.im),'0.15～0.35 A',between(low.im,.15,.35),'核对防反接器件和开关管的总压降。');
    check('开关压降',V(a.vds),'≤ 0.35 V 且实流经 NMOS',between(a.vds,0,.35)&&a.iq>=.95*a.im,'核对 VGS、导通通路和是否有相邻的旁路。');
    check('IO 持续电流',mA(Math.max(...ops.map(x=>x.id))),'≤ 6 mA',ops.every(x=>x.id<=.006),'减少指示支路或栅极偏置支路的静态电流。');
    const heat=Math.max(...ops.map(a=>a.regLoss));
    check('稳压器损耗估算',F(heat*1e3,'mW'),'≤ 150 mW',between(heat,0,.15),'检查逻辑支路负载。输出同为 3.3 V 时也可比较不同供电方案的热耗。');
    check('NTC 自热预算',F(1000*idle.rt,'mW'),'≤ 1 mW，25 ℃',between(idle.rt,0,.001),'检查分压支路电流和供电域。这里比较电功耗，未换算实际温升。');
    const guarded=abs(a.it)>0&&abs(abs(a.fuseI)-a.it)<.001&&abs(a.r[reverse.id].i-a.it)<.001;
    check('保护串联通路',mA(abs(a.fuseI))+' / '+mA(a.it),'保险与防反接均经过总电流',guarded,'检查是否有绕开保护器件的分支。');
    for(const [fault,key] of [['open','断线'],['short','短接']]){
      const t=frame(doc,{temp:25,fault});
      check('探头'+key,'码 '+t.code+' · '+mA(t.im),'异常码并请求散热',t.on&&t.bad&&t.im>.1&&t.il>.0005,'检查探头异常时是否确实逼近量程端点。极端码应触发本工单约定的运行状态。');
    }
    const backwards=frame(doc,{vin:-12});
    check('反接测试 · 仅仿真',mA(abs(backwards.it))+' · '+V(backwards.regIn),'输入 < 1 mA，母线 < 0.1 V',abs(backwards.it)<.001&&abs(backwards.regIn)<.1&&abs(backwards.vdd)<.1,'防反接要切断整条电源路径。检查单向器件方向和旁路。');
    const jam=frame(doc,{temp:60,fault:'jam'});
    check('连续与异常负载',jam.trip===null?'不触发':F(jam.trip*1000,'ms'),'运行余量 ≥ 25%，异常预计 ≤ 150 ms',p.fuse.hold>=1.25*abs(run.it)&&jam.trip!==null&&jam.trip<=.15,'异常用 8 Ω 静止绕组。在冷态电流恒定的近似下，比较保持电流、动作时间和启动窗口。');
    z.jam={amps:jam.it,time:jam.trip,hold:p.fuse.hold,rc:p.fuse.tau};
    z.ok=z.rows.length>0&&z.rows.every(t=>t.ok);
 }catch(err){z.errors.push('本次未完成求解。'+err.message)}
 return z;
}

function clean(raw){
 const x=P.object(raw);
 return {side:P.int(x.side,1),page:P.int(x.page,2),hint:P.int(x.hint,4),attempts:P.int(x.attempts),approved:P.date(x.approved),
 memo:P.str(x.memo,1800),work:[0,1].map(i=>{
   const y=P.object(x.work?.[i]);let doc=null;
   if(y.doc)try{doc=C.validate(y.doc)}catch{}
   const log=Array.isArray(y.log)?y.log.filter(t=>Array.isArray(t)&&t.length===7&&t.every(v=>Number.isFinite(v)&&abs(v)<1e8)).slice(-24):[];
   return {doc,assisted:!!y.assisted,checked:!!doc&&!!y.checked,log};
 })};
}
function state(g){
 const p=g.path??=P.empty();
 return p.fanlab??=clean();
}
function put(g,doc,slot,assisted){
 const s=state(g),w=s.work[slot??s.side],next=C.validate(doc);
 if(JSON.stringify(w.doc)!==JSON.stringify(next)){w.checked=false;w.log=[]}
 if(assisted!==undefined)w.assisted=assisted;
 if(!next.parts.length)w.assisted=false;
 w.doc=next;
}
function assist(g,level){
 const s=state(g);
 s.hint=Math.max(s.hint,level);
 P.help(g,120,'wireup','fan',level);
 P.help(g,120,'planboard','fan',level,false);
}
function submit(g){
 const s=state(g),w=s.work[s.side],z=evaluate(w.doc||blank());
 if(!w.doc?.parts.length)return z;
 if(w.assisted)assist(g,4);
 s.attempts++;w.checked=true;
 P.record(g,120,'wireup','fan',z.wired,{type:'connect',label:'温控板 · 供电与连线'});
 P.record(g,120,'planboard','fan',z.ok,{type:'plan',label:'温控板 · 多工况验收'});
 if(z.ok)s.approved=G.key();
 return z;
}
function observe(g,temp,fault=''){
 const s=state(g),w=s.work[s.side];
 if(!w.doc?.parts.length)throw Error('需要先接好电路。');
 const h=inspect(w.doc);
 if(h.errors.length)throw Error(h.errors[0]);
 const before=!!w.log.at(-1)?.[1];
 const a=frame(w.doc,{temp,fault,last:before,rpm:before?3000:0});
 w.log.push([temp,+a.on,a.code,a.vdd,a.adc,a.im,['','open','short','jam'].indexOf(fault)]);
 w.log=w.log.slice(-24);
 return a;
}
function bom(doc){
 return doc.parts.filter(p=>!C.one(p)&&p.type!=='voltmeter').map(p=>{
    const ext=Devices.get(p),cfg=C.config[p.type];
    const specs=cfg.unit?[C.fmt(p.value,cfg.unit)]:C.mos(p)?['Vth '+F(p.vth,'V'),'RDS '+F(p.rOn,'Ω')]:
       (ext?.fields||[]).map(([k,t,u])=>t+' '+F(p[k],u));
    if(ext?.options)specs.push(ext.options[2][p[ext.options[0]]]);
    return [p.id,p.type==='dc'?'电源接口（外供）':cfg.name,specs.join(' · ')||'库默认模型'];
 });
}
P.register('fanlab',clean);
globalThis.LabFan={blank,example,components,frame,brief,scope,hints,options,inspect,evaluate,clean,state,put,assist,submit,observe,bom};
})();
