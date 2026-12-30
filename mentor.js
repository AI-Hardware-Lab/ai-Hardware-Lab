/* Read only the learner's current netlist. No hidden solution lookup. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering,N=PartNotes;
const typ=(p,types)=>!!p&&types.split(' ').includes(p.type);
const f=(v,u)=>E.format(v,u,4), round=x=>String(+x.toPrecision(4));
const voltage=x=>round(x)+' V',amps=x=>f(x,'A'),res=x=>C.fmt(x,'Ω'),own=(o,k)=>Object.hasOwn(o,k);
const passives='resistor ntc ldr rtd strain',caps='capacitor capESR',coils='inductor coilDCR',fet='pmos nmos igbt',bjt='npn pnp darlington';
const kOf=(p,i)=>p.id+':'+i;
const pin=(p,i)=>{
 const dev=Devices.get(p);
 if(dev?.ports[i]?.label)return dev.ports[i].label;
 if(typ(p,'diode led'))return i?'K':'A';
 if(C.mos(p))return ['D','S','G'][i];
 return E.describePin(p,i);
};
const tag=(p,i)=>p.type==='ground'?'GND':p.id+'·'+pin(p,i);
function graph(d){
 const circuits=E.nets(d),map=new Map(),by=new Map(d.parts.map(p=>[p.id,p]));
 circuits.forEach((s,i)=>s.refs.forEach(k=>map.set(k,s)));
 const node=(p,i)=>map.get(kOf(p,i));
 const ends=new Map();
 for(const p of d.parts)for(const i of C.pins(p)){
   const key=kOf(p,i);if(!map.has(key))map.set(key,{refs:[key],ground:false});
   const s=node(p,i);
   if(!ends.has(s))ends.set(s,[]);
   ends.get(s).push({p,i});
 }
 const group=nd=>ends.get(nd)||[];
 const others=(p,i)=>group(node(p,i)).filter(r=>r.p!==p&&r.p.type!=='junction');
 const peers=(p,i,types,idx)=>others(p,i).filter(o=>(idx==null||o.i===idx)&&typ(o.p,types));
 const across=(p,u,v)=>!!u&&!!v&&u!==v&&((node(p,0)===u&&node(p,1)===v)||(node(p,1)===u&&node(p,0)===v));
 const src=nd=>group(nd).find(({p,i})=>!i&&typ(p,'dc sine square generator battery')&&node(p,1)?.ground)?.p;
 const rail=nd=>group(nd).find(({p,i})=>!i&&((typ(p,'dc battery')&&((p.value??p.emf)>0))||typ(p,'buck boost ldo fbreg buckboost'))&&node(p,1)?.ground)?.p;
 const local=(p)=>C.pins(p).map(i=>{
    const q=others(p,i),nd=node(p,i),names=q.map(t=>tag(t.p,t.i));
    const text=[...new Set(names)].slice(0,5).join('、');
    return {ref:kOf(p,i),pin:pin(p,i),ground:nd.ground,empty:!nd.ground&&!q.length,
       to:text+(names.length>5?' 等 '+names.length+' 个端子':'')|| (nd.ground?'公共地':nd.refs.length===1?'未接线':'只有接点，未接其他器件')};
 });
 return {d,by,node,group,others,peers,across,src,rail,local};
}
function divider(g,p){
 const {node,group,rail}=g;
 if(!typ(p,passives))return null;
 for(const i of [0,1]){
   const mid=node(p,i),ends=group(mid);
   if(mid.ground||rail(mid))continue;
   const rs=ends.filter(r=>typ(r.p,passives));
   const top=rs.filter(r=>rail(node(r.p,1-r.i))),low=rs.filter(r=>node(r.p,1-r.i)?.ground);
   if(!top.length||!low.length)continue;
   const up=top.some(r=>r.p===p),same=up?top:low;
   if(!same.some(r=>r.p===p))continue;
   const which=up?'上臂':'下臂',near=same.filter(r=>r.p!==p).map(r=>r.p.id);
   const rt=typ(p,'ntc ldr')?(p.type==='ntc'?'升温':'光照增强')+'使它的阻值下降。':'';
   let line=p.id+' 在分压器的'+which+'，'+(up?'连接供电一侧。':'连接地一侧。')+(near.length?'它和 '+near.join('、')+' 跨接在同一对节点上，形成并联。':'')+rt;
   const all=top.concat(low),srcNode=node(top[0].p,1-top[0].i),vin=rail(srcNode);
   const allowed=({p,i})=>C.one(p)||p.type==='voltmeter'||typ(p,'opamp comparator')&&(i===2||i===3);
   const simple=vin.type==='dc'&&top.every(r=>node(r.p,1-r.i)===srcNode)&&all.every(r=>typ(r.p,'resistor ntc'))&&ends.every(r=>all.includes(r)||allowed(r));
   const impact=up?'上臂等效阻值增大，节点对地电压降低。':'下臂等效阻值增大，节点对地电压升高，上段压降减小。';
   let remove='该支路电流消失。',measure='量中点对地，再量输入正端与中点的压差。两者相加应为输入电压。';
   if(simple){
      const resistance=({p:q})=>q.type==='ntc'?q.r25*Math.exp(q.beta*(1/(q.temp+273.15)-1/298.15)):q.value;
      const eq=r=>1/r.reduce((a,b)=>a+1/resistance(b),0);
      const h=eq(top),l=eq(low),v=vin.value*l/(h+l);
      line+=' 按高阻取样，上臂 '+res(h)+'，下臂 '+res(l)+'。中点 '+voltage(v)+'，上段 '+voltage(vin.value-v)+'。'+p.id+' 的支路电流约 '+amps((up?vin.value-v:v)/resistance({p}))+ '。';
      const left=all.filter(r=>r.p!==p),a=left.filter(r=>top.includes(r)),b=left.filter(r=>low.includes(r));
      const after=!a.length?0:!b.length?vin.value:vin.value/(1+eq(a)/eq(b));
      remove='在原来中点测量，去掉 '+p.id+' 后，预计由 '+voltage(v)+(after>v?' 升至 ':' 降至 ')+voltage(after)+'。'+(same.length>1?impact:up?'只剩下臂把中点拉向地。':'只剩上臂把中点拉向电源。');
      measure+=' 中点可选 '+tag(top[0].p,top[0].i)+'。';
   }else{
      line+=' 还存在非理想电源、传感元件或其他支路，先核对加载情况。';
      remove+='若没有其他控制或加载变化，'+impact;
   }
   return {role:'分压'+which+(near.length?' · 并联支路':''),line,remove,measure,change:'其他条件不变、按高阻取样，增大它的阻值时'+impact+(rt?' 该传感器阻值下降时，电压趋势相反。':'')};
 }
 return null;
}
// Work from the entire signal node. A bypass resistor preserves the DC
// path, and both capacitors participate in the decay after a step.
function loadedRC(g,p){
 for(const i of [0,1]){
   const mid=g.node(p,i);
   if(mid.ground||g.src(mid))continue;
   const legs=g.group(mid).filter(r=>!typ(r.p,'junction voltmeter'));
   if(![3,4].includes(legs.length)||!legs.every(r=>typ(r.p,'resistor capacitor')))continue;
   const far=r=>g.node(r.p,1-r.i);
   const input=legs.find(r=>g.src(far(r)));
   if(!input)continue;
   const source=far(input);
   const part=(type,top)=>legs.find(r=>r.p.type===type&&(top?far(r)===source:far(r).ground))?.p;
   const r1=part('resistor',true),r2=part('resistor',false),ci=part('capacitor',false),cp=part('capacitor',true);
   if(!r2||!ci||legs.length!==[r1,r2,ci,cp].filter(Boolean).length)continue;
   if(!cp){
     const tau=ci.value/(1/r1.value+1/r2.value);
     const role=p===r1?'串联电阻':p===r2?'并联负载':'滤波电容';
     return {role:'带负载的 RC 低通',line:p.id+' 是低通网络的'+role+'。'+r2.id+' 与 '+ci.id+' 并联，低频增益由电阻分压决定。理想电压源下，τ = ('+r1.id+' ∥ '+r2.id+') × '+ci.id+' ≈ '+f(tau,'s')+'。',
       measure:'比较输入与 '+ci.id+' 两端的幅度和相位，逐步提高输入频率，观察输出衰减。',
       remove:p===r1?'输入支路断开。':p===r2?'卸去负载后，时间常数变为 '+r1.id+' × '+ci.id+'。':'只剩电阻分压，高频衰减作用消失。'};
   }
   if(r1){
     const a=r1.value*cp.value,b=r2.value*ci.value;
     const equal=Math.abs(a-b)<=1e-9*Math.max(a,b);
     const role=p===cp?'上臂补偿电容':p===ci?'下臂电容':p===r1?'分压上臂':'分压下臂';
     const line=p.id+' 是'+role+'。'+cp.id+' 并联在 '+r1.id+' 两端，直流仍经 '+r1.id+' 和 '+r2.id+' 分压。'+
       r1.id+' × '+cp.id+' = '+f(a,'s')+'，'+r2.id+' × '+ci.id+' = '+f(b,'s')+'。'+
       (equal?'两臂时间常数相等，补偿匹配。':a<b?'上臂时间常数偏小，补偿不足，前沿变圆。':'上臂时间常数偏大，补偿过度，前沿容易过冲。');
     return {role,line,measure:'同步看输入与 '+r2.id+' 两端的方波，比较上升沿后的瞬时值和平台值。',
       remove:typ(p,'capacitor')?'电阻分压路径仍在，但两臂的高频补偿失配。':'原来的直流分压比不再成立。',
       change:'分别计算上下臂的电阻与并联电容之积，两者相等时补偿匹配。'};
   }
   const tau=r2.value*(cp.value+ci.value);
   const role=p===cp?'边沿耦合电容':p===ci?'受扰节点电容':'泄放电阻';
   const line=p.id+' 是'+role+'。边沿通过 '+cp.id+' 耦合到 '+ci.id+'，之后节点通过 '+r2.id+' 向地放电。'+
     '理想电压源保持恒定时，恢复时间常数 τ = '+r2.id+' × ('+cp.id+' + '+ci.id+') ≈ '+f(tau,'s')+'。';
   return {role,line,measure:'看受扰节点对地电压，量同一次尖峰从峰值衰减到约 37% 所需的时间。',
     remove:p===cp?'输入与受扰节点之间失去这条耦合路径。':p===ci?'节点总电容减小，恢复更快。':'节点失去电阻泄放通路。',
     change:'其余参数不变时，增大 '+p.id+' 会延长恢复时间。'};
 }
 return null;
}
function classify(g,p){
 const {node,peers,others,group,rail,src,across}=g,at=i=>node(p,i);
 const act=(role,line,remove='',measure='',change='')=>({role,line,remove,measure,change});
 const is=(ts)=>typ(p,ts);
 if(is('resistor')){
   for(const i of [0,1]){
     const nd=at(i),far=at(1-i),onRail=rail(far),low=far.ground;
     const gate=peers(p,i,fet,2)[0]?.p,base=peers(p,i,bjt,2)[0]?.p;
     if(gate||base){
       const dev=gate||base,ctrl=gate?'栅极':'基极',t=gate?'G':'B',s=dev.type==='igbt'||base?'E':'S',shunt=far===node(dev,1);
       if(gate&&low&&!shunt&&dev.type==='pmos'){
         return act('栅极下拉偏置',p.id+' 把 '+dev.id+' 的栅极拉向地，建立相对源极的偏置。源极为正时，VGS = VG − VS 可以为负，达到驱动条件时 PMOS 导通。',
           '若无其他偏置，去掉下拉电阻后栅极可能悬空。',
           '分别测栅极、源极对地电压，用栅极减源极得到 VGS，再核对负载电流。',
           '增大下拉电阻会减弱下拉，实际栅极放电通常更慢。');
       }
       if(shunt||onRail&&!base&&dev.type==='pmos'||low&&dev.type!=='pmos'&&!base){
         const direct=shunt?'让 '+t+' 回到 '+s+' 附近，使 V'+t+s+' 靠近 0 V。':'是否关断还要看 '+s+' 的电位。';
         return act(ctrl+(low?'下拉':onRail?'上拉':shunt?'回拉':'偏置'),p.id+' 接在 '+dev.id+' 的'+ctrl+'与'+(low?'地':onRail?'正电源':s+' 端')+'之间。驱动释放时，'+direct,
           '若它是唯一的默认偏置，去掉后驱动释放期间'+ctrl+'可能悬空，储存电荷或漏电会改变开关状态。',
           '分别在驱动有效和释放时，测 '+dev.id+' 的 '+t+' 减 '+s+'。再看负载是否随之改变。',
           '电阻增大，驱动有效时偏置电流变小，释放时回到默认电位通常更慢，漏电的影响更大。');
       }
       return act(ctrl+'串联驱动',p.id+' 从 '+g.local(p)[1-i].to+' 通向 '+dev.id+' 的'+ctrl+'。'+(gate?'它限制栅极充放电的峰值电流，并可减轻寄生振铃。简化开关未必含栅电荷。':'用驱动电压扣除基射压降后除以阻值，估算基极电流，还要扣除并联分流。'),
       '该驱动路径开路，控制端状态还取决于是否有上拉或下拉。','同步看电阻两端与 '+dev.id+' 的 '+t+' 减 '+s+'，再检查开关压降。',gate?'阻值变大，实际器件通常开关变慢，峰值驱动电流下降，切换损耗可能增加。':'阻值变大，基极电流减小，可能无法使管子充分饱和。');
     }
     const inv=peers(p,i,'opamp comparator',3)[0]?.p,pos=peers(p,i,'opamp comparator',2)[0]?.p;
     if(inv&&far===node(inv,0))return act('反相端反馈','它把 '+inv.id+' 的输出引回反相端，输出升高会抬高反相输入，形成负反馈。','反馈断开后，输出可能撞到供电边界。','先检查线性工作范围，再比较两输入电位和反馈电流。');
     if(pos&&far===node(pos,0))return act('正反馈','输出通过它影响 '+pos.id+' 的同相端，常用于形成两道门限。','回差可能变小或消失，慢变化输入可能引起抖动。','从两侧分别扫过翻转点，记下电压差。');
     if(inv&&low&&peers(p,i,'resistor').some(r=>node(r.p,1-r.i)===node(inv,0)))return act('反馈分压下臂','它与输出到反相端的反馈电阻决定闭环增益。','在单纯同相放大结构中，去掉下臂后增益趋向 1。','确认负反馈处于线性区，再对照 1 + R反馈 / R下臂。');
     const fb=peers(p,i,'fbreg',3)[0]?.p;
     if(fb&&(far===node(fb,0)||low))return act('稳压反馈'+(low?'下臂':'上臂'),'反馈分压把输出送至 '+fb.id+' 的 FB。正常调节时 Vout ≈ Vref × (1 + R上/R下)。','反馈点不再代表原输出比，可能偏离目标。请只在模型中验证。','观察 FB 电压与输出，再检查输入是否有足够余量。');
     const led=peers(p,i,'led opto ssr').find(r=>r.p.type==='led'||r.i>=2);
     if(led&&others(p,i).filter(r=>!typ(r.p,'voltmeter')).length===1)return act('LED 限流','它与 '+led.p.id+' 的发光支路串联，限制正向电流并承担剩余压降。','拆开电阻会切断这路电流。拿导线跨过它则会失去限流，这两种操作不同。','先测电阻压降，用 I = U / '+res(p.value)+' 算电流，再核对发光端的极性。','供电与其余压降近似不变时，阻值增大，电流减小，灯通常变暗。');
     const sw=peers(p,i,'switch')[0]?.p,od=peers(p,i,'odbuf comparator opto',0)[0]?.p;
     if((onRail||low)&&((sw&&node(sw,node(sw,0)===nd?1:0)!==far)||od&&onRail)){
       return act(onRail?'信号上拉':'信号下拉',(od?od.id+' 释放或处于高阻':'开关 '+sw.id+' 断开')+'时，'+p.id+' 把节点拉向'+(low?'地':'正电源')+'。另一侧拉向相反电平时，它也限制电流。','失去默认电平，释放后的读数可能取决于漏电和残余电荷。','观察释放后到达逻辑门限的时间，再在相反状态测压降估算静态电流。','增大阻值可减小静态电流，但与节点电容形成的 RC 时间常数也会变大。');
     }
   }
 }
 if(is('capacitor resistor')){
   const loaded=loadedRC(g,p);if(loaded)return loaded;
 }
 const partDiv=divider(g,p);if(partDiv)return partDiv;
 if(is(caps+' resistor')){
   const isR=is('resistor');
   for(const i of [0,1]){
     const other=peers(p,i,isR?caps:'resistor').find(r=>node(r.p,1-r.i)!==at(1-i));
     if(!other||at(i).ground||src(at(i)))continue;
     if(others(p,i).some(r=>r.p!==other.p&&!typ(r.p,'voltmeter')))continue;
     const rn=isR?at(1-i):node(other.p,1-other.i),cn=isR?node(other.p,1-other.i):at(1-i);
     const low=cn?.ground&&src(rn),high=rn?.ground&&src(cn);
     if(!low&&!high)continue;
     const r=isR?p:other.p,c=isR?other.p:p,tau=r.value*(c.value??c.cap);
     return act(low?'RC 低通与充放电':'RC 高通与耦合',r.id+' 与 '+c.id+' 共用这个信号节点。'+(low?'取电容两端，快速变化被衰减。':'取电阻两端，直流分量会被隔开。')+' 忽略额外负载和内阻，τ = RC ≈ '+f(tau,'s')+'，截止频率约 '+f(1/(2*Math.PI*tau),'Hz')+'。',isR?(low?'源到该节点的电阻支路开路。':'输出可能失去直流偏置。'):(low?'高频旁路消失，节点可能直接跟着输入变化。':'交流输入通路断开。'),'同一时刻看输入与中点对地电压。阶跃看时间常数，正弦看幅度比和相位。','增大 '+p.id+'，理想 RC 时间常数变长，截止频率变低。');
   }
 }
 if(is(caps)){
   for(const i of [0,1]){
      const a=at(i),b=at(1-i);
      const gate=peers(p,i,fet,2).find(r=>node(r.p,1)===b);
      if(gate)return act('控制端储能','跨接在 '+gate.p.id+' 的栅极与源极或发射极之间，改变开关控制电压建立和释放的时间。','这一部分充放电延时消失，边沿可能变快。','对比驱动源和栅极对源极或发射极的电压。');
      if(!b.ground)continue;
      const coil=peers(p,i,coils)[0]?.p,reg=peers(p,i,'ldo buck boost fbreg buckboost chargepump',0)[0]?.p;
      if(coil||reg)return act('输出储能与滤波','接在 '+(coil||reg).id+' 旁的输出节点和地之间，补充短时电流并减小输出电压的波动。','负载变化时输出电压可能明显下陷，某些真实芯片还会失去稳定性。','同时看负载电流和输出纹波，电容承担的那部分电流决定电压斜率。','容量增加会减缓电压变化，但上电需要更多电荷。还要核对偏压后容量和 ESR。');
      if(rail(a)||group(a).some(({p:q,i:k})=>['V+','VDD','VCC','IN'].includes(pin(q,k))&&k>0))return act('电源去耦','跨在供电与地之间，为附近负载的快速电流变化提供局部通路。直接并在理想电源上时，仿真未必能看到作用。','直流读数可能没有变化，真实布线阻抗却可能令负载瞬间的电压下陷增大。','在模型中加入供电串联电阻和电感模拟路径，再比较负载突变时的压降。');
   }
 }
 if(is('led diode schottky zener tvs')){
   for(const o of others(p,0)){
     const q=o.p;
     if((typ(q,coils+' motor')&&across(q,at(0),at(1)))||q.type==='relay'&&[node(q,2),node(q,3)].every(nd=>nd===at(0)||nd===at(1)))
       return act('跨绕组的单向支路','它并在 '+q.id+' 的绕组两端。若正常通电时反偏，断开驱动后可供原方向电流续流。','绕组失去这条退路，开关端电压可能出现尖峰。','先确认 K、A 在通电时的电位，再对齐关断瞬间的管压降与绕组电流。');
   }
 }
 if(is(fet+' '+bjt)){
   const ctl=is(bjt)?'B':'G',ref=C.mos(p)?'S':'E',device=C.mos(p)?'D':'C';
   const high=rail(at(1)),ground=at(1).ground;
   if(high||ground)return act((high?'高侧':'低侧')+'连接 · '+ctl+' 端控制',ref+' 端接'+(high?'正电源 '+high.id:'地')+'，'+device+' 端连着 '+g.local(p)[0].to+'。'+N[p.type].does,'','比较 '+ctl+' 对 '+ref+'，再看 '+device+' 对 '+ref+' 和负载电流。'+N[p.type].test);
 }
 if(is(coils)&&[0,1].some(i=>peers(p,i,caps).length))return act('LC 网络中的储能元件','这只电感和相邻电容形成储能网络。电感约束电流斜率，电容缓冲节点电压。','','用 vL/L 算电流斜率，观察电流峰谷值与电容电压纹波。');
 if(is('resistor')){
   for(const i of [0,1]){
     const port=peers(p,i,'pmos nmos igbt npn pnp darlington ldo buck boost opamp',0)[0];
     if(port&&(rail(at(1-i))||at(1-i).ground))return act('输出负载或偏置','它把 '+port.p.id+' 的输出节点连到'+(at(1-i).ground?'地':'供电端')+'，在两端有压差时吸收功率。还要看后级是否把它当作默认电平。','该负载电流消失。若输出为高阻，还可能失去默认电位。','用 R 两端压差算支路电流和功耗，切换驱动状态重测。');
   }
 }
 return null;
}
function inspect(d,id,lesson=0){
 const g=graph(d),p=g.by.get(id);if(!p||!N[p.type])return null;
 const card=N[p.type],pins=g.local(p),missing=pins.filter(x=>x.empty);
 const same=!C.one(p)&&g.node(p,0)===g.node(p,1),extra=Devices.get(p);
 const orphan=missing.length&&!C.one(p);
 const ref=globalThis.LabRoles?.[lesson-1],known=lesson&&ref?.id===p.id&&globalThis.LabKits?.get(lesson)?.doc;
 const matches=!!(known&&known.parts.length===d.parts.length&&known.wires.length===d.wires.length&&
   known.parts.every(t=>g.by.get(t.id)?.type===t.type)&&known.wires.every((w,i)=>[w.from,w.to].every((k,j)=>k===d.wires[i][j?'to':'from'])));
 const note=orphan?'引脚 '+missing.map(p=>p.pin).join('、')+' 未接到其他元件。请对照引脚功能判断哪些必须接，哪些允许留空。':same?'前两个端子在同一网络上，两端压差为零。检查是否有导线绕过了元件。':!d.parts.some(t=>t.type==='ground')?'图里还没有参考地。可以先看连接，暂时不能据此判断对地电压。':'';
 const ctx=!orphan&&!same?classify(g,p):null;
 const value=Number.isFinite(p.value)&&C.config[p.type].unit?C.fmt(p.value,C.config[p.type].unit):'';
 const exactly=matches&&!orphan&&!same?ref.role:'';
 return {card,id:p.id,p,type:p.type,title:card.title,value,pins,note,role:ctx?.role||(exactly?'本课中的作用':note?'先核对连接':'器件原理'),
   line:ctx?.line||exactly||card.does,exactly:ctx?exactly:'',remove:ctx?.remove||card.risk,measure:ctx?.measure||card.test,
   change:ctx?.change||'',fields:E.fields(d).filter(q=>q.id===p.id).map(q=>q.name.replace(p.id+' · ','')+' '+E.format(q.v,q.unit)),
   lesson:card.n,detail:extra?.help||'',contextual:!!(ctx||exactly),incomplete:!!orphan||same};
}
function compare(d,id,op='remove',field='',value=null){
 const p=E.at(d,id);if(!p||C.one(p))throw Error('请选择一个能参与电路求解的元件。');
 const doc=structuredClone(d),a=C.validate(doc);
 if(!a.parts.some(p=>p.type==='ground'))throw Error('先接入参考地，再比较仿真读数。');
 const b=op==='remove'?LabMotion.remove(a,id):structuredClone(a);
 if(op!=='remove'){
    LabMotion.put(b,id,field,value);C.validate(b);
 }
 if(Math.max(a.parts.length,b.parts.length)>70)throw Error('此图较大，请在拆换实验或工作台单独比较。');
 const h=a.base/120,steps=960;
 if(Math.max(0,...a.parts.filter(C.source).map(p=>p.freq))*a.base>6.0001)throw Error('请先缩短示波器时基，保证每周期有足够的采样点。');
 const run=z=>{
   const m=CircuitEngine.create(z),rows=Object.create(null);
   for(const p of z.parts)if(!C.one(p)&&m.activeIds.has(p.id))rows[p.id]={};
   for(let j=0;j<steps;j++){
     const v=m.step(h).readings;
     for(const key of Object.keys(rows))for(const k of ['v','i','vgs']){
        const val=v[key]?.[k];if(!Number.isFinite(val))continue;
        const row=rows[key][k]??={last:0,peak:0,mag:0};
        row.last=val;row.peak=Math.max(row.peak,Math.abs(val));row.mag+=val/steps;
     }
   }
   return {rows,float:m.floatingGates||[]};
 };
 const x=run(a);
 if(!x.rows[id])throw Error('这个元件还没有可解的工作点。先查看连接提示。');
 const y=run(b),res=[];
 for(const [key,values] of Object.entries(x.rows))if(key!==id||op!=='remove'){
   const after=y.rows[key];
   if(!after){res.push({key,label:key,mode:'断开',score:8});continue}
   for(const k of Object.keys(values)){
     if(!after[k])continue;
     const u=k==='i'?'A':'V',label=key+' '+({v:'端压',i:'电流',vgs:'VGS'}[k]);
     for(const mode of ['last','peak']){
       const before=values[k][mode],next=after[k][mode],diff=Math.abs(before-next);
       if(diff<(u==='A'?1e-10:1e-7))continue;
       const score=diff/(Math.max(Math.abs(next),Math.abs(before),u==='A'?1e-5:.025))*(mode==='peak'?.85:1);
       res.push({key,label,mode:mode==='last'?'末值':'绝对峰值',before,next,u,score});
     }
   }
 }
 const picks=[];
 for(const row of res.sort((a,b)=>b.score-a.score))if(!picks.some(r=>r.label===row.label)&&picks.length<4)picks.push(row);
 return {rows:picks,seconds:steps*h,flags:y.float};
}
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,'');
const concepts=[
 [/下拉|上拉/,'默认电平','上拉电阻把未驱动的节点拉向正电源，下拉把它拉向参考地。主动驱动反向时，电阻又负责限流。太小会增加静态电流，太大容易受漏电干扰，释放时还可能变慢。',6],
 [/分压|并联|分流/,'从连接判断','先看两端是否接在同一对节点。并联支路压差相同；有上臂串联时，加负载会同时改变分压点与各支路电流。',1],
 [/米勒|miller|栅极电荷|门极电荷/,'栅极充放电','漏极电压变化时，栅极驱动电流的一部分用于给栅漏电容转移电荷。栅极电压可能出现平台，切换时间可按平台电荷除以栅电流估算。',46],
 [/vgs|阈值电压|门限电压|栅源/,'控制电压','VGS = VG − VS。刚到门限只保证手册测试条件下的小电流。要核对实际驱动电压下的导通电阻。',13],
 [/滤波|去耦|退耦|旁路|隔直/,'先找电容两端','电源和地之间的电容可向近端提供瞬态电流；串联在信号路径可隔直流；与电阻一起时，取样点决定是高通还是低通。',5],
 [/续流|反灌|反向电流/,'先找电流回路','关断瞬间绕组电流仍要沿原方向流过绕组。沿电流方向追到钳位支路，再回到绕组另一端。另一路供电也可能沿二极管或保护结构回灌。',16],
 [/功耗|过热|发烫|发热|功率/,'功率与温升','瞬时端口功率为带符号的 u × i。估算发热要按实际工作周期平均损耗，再考虑器件到环境的热路径。',33],
 [/地线|接地|参考点/,'电压是两点之差','先说清红笔与黑笔各自连到哪个节点。原理图中的同名地按等电位处理，实板上回流路径也会有压降。',23],
 [/spwm|spwn|svpwm|空间矢量|正弦脉宽/,'三相调制','SPWM 用三路相差 120° 的正弦参考与载波比较。SVPWM 在相邻有效矢量和零矢量之间分配时间，使一周期内的平均空间矢量接近目标。',38],
 [/占空比|pwm/,'PWM 的时间比例','占空比是一个周期内高电平时间所占比例。若高边驱动低有效，还要取反才能得到开关导通比例。',38],
 [/dcdc|dc-dc|开关电源/,'开关变换','降压看 Buck，升压看 Boost，输入跨过目标输出时可以比较升降压。先定输入范围、输出电流与纹波，再选择拓扑。',18]
];
function find(text,doc,selected){
 const q=normalize(text),p=doc&&E.at(doc,selected),parts=doc?.parts||[];
 const words=(String(text||'').normalize('NFKC').match(/[a-zA-Z][a-zA-Z0-9_]*(?:-[a-zA-Z0-9_]+)*/g)||[]);
 const idMatch=words.map(w=>parts.find(t=>t.id===w)||parts.find(t=>normalize(t.id)===normalize(w))).find(Boolean);
 if(idMatch)return {id:idMatch.id};
 const unknown=words.find(w=>/^[a-z]{1,4}[-_]?\d+$/i.test(w)&&
   !Object.values(N).some(c=>c.terms.some(t=>normalize(t)===normalize(w))));
 if(unknown)return {error:'当前电路里没有 '+unknown+'。先选中实际位号，或直接输入元件名称。'};
 const exact=Object.values(N).find(c=>c.terms.some(v=>normalize(v)===q));
 const choices=[];
 for(const card of Object.values(N))for(const name of card.terms){
    const k=normalize(name);if(k.length<2)continue;
    const en=/^[a-z]+$/.test(k);
    if(en?!words.some(w=>normalize(w)===k):!q.includes(k))continue;
    choices.push({c:card,score:k.length});
 }
 choices.sort((a,b)=>b.score-a.score);
 let card=exact||choices[0]?.c;
 if(!exact&&/开漏|栅极|基极|门极|下拉|上拉|限流/.test(q)&&/电阻|阻值/.test(q))card=N.resistor;
 const anyMos=/mos管|mosfet|场效应管/.test(q)||words.some(w=>/^mos$/i.test(w)),anyBjt=/三极管|bjt/.test(q);
 if(typ(p,fet)&&anyMos&&C.mos(p)&&!/(?:n|p)mos|[np]沟道/.test(q))card=N[p.type];
 if(typ(p,bjt)&&anyBjt&&!/pnp|npn/.test(q))card=N[p.type];
 if(card){
    const similar=parts.filter(r=>r.type===card.type);
    if(p?.type===card.type)return {id:p.id,ids:similar.map(v=>v.id)};
    if(similar.length===1)return {id:similar[0].id};
    return {type:card.type,ids:similar.map(v=>v.id)};
 }
 if(anyMos||anyBjt){
    const similar=parts.filter(r=>typ(r,anyMos?'pmos nmos':'pnp npn'));
    if(similar.length===1)return {id:similar[0].id};
    return {type:anyMos?'nmos':'npn',family:true,ids:similar.map(v=>v.id)};
 }
 return p?{id:p.id}:{};
}
const intent=t=>/拆|移除|拿掉|去掉|断开|不接|开路|没有它|不装|省掉|删掉|取掉|不加/.test(t)?'remove':
 /怎么测|如何测|测量|测哪|怎么量|如何量|验证|示波器|表笔|怎么查|测点|排查|怎么判断/.test(t)?'measure':
 /接线|接了|怎么接|连到|连了|接到|连线|怎么连|引脚|脚位|端子|悬空|没接|接对|管脚/.test(t)?'pin':
 /改|换为|换到|变成|设为|调到|变大|调大|增大|换成|减小|翻倍|加倍|变小|变高|升高|下降|加大|降低|调小/.test(t)?'change':
 /为什么|为何|原理|怎么工作|如何工作|内部|机制|机理/.test(t)?'why':
 /多少|多大|参数|值|读数|电流|电压|功耗|功率|选型/.test(t)?'value':'role';
function changeRequest(q,m){
  if(!m?.p||!['resistor','capacitor','inductor','lamp','dc'].includes(m.p.type))return null;
  const key='value',u=C.config[m.p.type].unit;
  const a=q.normalize('NFKC').match(/(?:改成|改为|改到|换成|换到|换为|变成|调成|调到|设为|增大到|减小到|调整为|=)\s*([+\-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+\-]?\d+)?\s*(?:兆|千|毫|微|纳|皮|[a-zA-ZµμΩ欧伏法亨])*)/);
  if(!a)return null;
  const raw=a[1].trim().replace(/千/g,'k').replace(/兆/g,'M').replace(/微/g,'u').replace(/毫/g,'m').replace(/纳/g,'n').replace(/皮/g,'p').replace(/欧/g,'Ω').replace(/伏/g,'V').replace(/法/g,'F').replace(/亨/g,'H');
  try{
    const v=LabMotion.readValue(raw,u),cfg=C.config[m.p.type];
    if(v<cfg.min||v>cfg.max)return {error:'目标值超出该元件模型范围，请核对单位。'};
    return {key,value:v};
  }catch{return {error:'没能确认目标值的单位。可以试试 4.7kΩ、100nF 或 3.3V。'}}
}
function answer({doc,selected,lesson=0,question='',live=null,type='',screen=''}) {
 const q=normalize(question),cmd=intent(q),concept=concepts.find(c=>c[0].test(q));
 const target=type&&own(N,type)?{type}:find(question,doc,selected);
 const known=target.id&&doc?inspect(doc,target.id,lesson):null;
 const card=known?.card||N[target.type];
 if(target.error)return {error:target.error};
 const specific=known?.id&&q.includes(normalize(known.id))||card?.terms.some(s=>normalize(s).length>1&&q.includes(normalize(s)));
 if(q&&!concept&&!specific&&!/这个|这只|这个管|作用|用来|功能|干[嘛吗啥]|做什么|用途|干什么|有什么用|有啥用|[怎如][么何]|拆|去掉|拿掉|删|移除|不装|换成|开路|导通|截止|发热|选型|接到|读数|引脚|连接|未接|管脚|多大|参数|电流|电压|阻值|容值|变化|增大|变大|减小|调小|原理|为什么|值|选中|测哪|表笔|测量|[Mm][Oo][Ss]|vgs|电路|短接|三极管/.test(q))
   return {error:'离线助手还不能确定这个问题。试试“R1 起什么作用”“拆掉它会怎样”或“PMOS 怎么测”。'};
 if(!card&&concept)return {title:concept[1],role:'相关原理',line:concept[2],lesson:concept[3],cmd};
 if(!card)return {error:'请点选电路中的元件，或直接问“电容有什么用”“LED 为什么要限流”。'};
 const m=known||{card,type:card.type,title:card.title,id:'',line:card.does,measure:card.test,remove:card.risk,role:'元件通用说明',lesson:card.n,detail:card.detail,fields:[],pins:[]};
 if(target.family)m.line=card.type==='nmos'?'MOS 管看栅极相对源极的电压。NMOS 常用正向驱动，PMOS 常用负向驱动。下面以 NMOS 为例。':'三极管可用于放大或开关。NPN 与 PNP 的偏置方向相反，下面以 NPN 为例。';
 const r=m.id?live?.readings?.[m.id]:null;
 const metrics=r?['v','i','vgs','control','input'].filter(k=>Number.isFinite(r[k])).map(k=>({v:'首两脚压差',i:'端口电流',vgs:'VGS',control:'控制电压',input:'供电电流'}[k]+' '+f(r[k],E.unit('.'+k)))):[];
 const readout=metrics.length?metrics.join(' · '):'';
 const additional=concept&&(cmd==='why'||!specific||cmd==='role')&&concept[2]!==m.line?concept[2]:'';
 let line=m.line,more='';
 if(cmd==='measure'){line=m.measure;more=m.line}
 if(cmd==='remove'){line=m.remove;more=m.line}
 if(cmd==='change'){
    line=m.change||'影响取决于实际连接、工作点和负载。可用下方的副本试改参数，再对比读数。';more=m.line;
 }
 if(cmd==='pin'){line=m.pins.length?'按当前网络逐脚列出，导线交叉但没有共用节点的地方不导通。':m.detail||m.measure;more=m.line}
 if(cmd==='value'){line=[m.value,m.fields.slice(0,5).join(' · '),readout].filter(Boolean).join('　')||m.measure;more=m.line}
 if(cmd==='why'){more=card.does!==line?card.does:card.detail}
 const multiple=target.ids?.length>1?'图里有多个同类元件。'+(m.id?'当前讲解 '+m.id+'。':'')+'可按位号继续问 '+target.ids.slice(0,7).join('、')+'。':'';
 const note=[m.note,multiple].filter(Boolean).join(' ');
 if(!m.contextual&&m.id&&!note&&cmd==='role')more=more||'上面是这一类元件的用途。请结合下方实际连接，核对它在本电路承担的任务。';
 if(m.incomplete&&cmd==='remove')line='接法尚未确认。下述是一般电路中的情况。'+line;
 return {...m,note,line,cmd,more:more===line?'':more,additional,readout,screen};
}
const tidy=raw=>({
 attempts:LabPath.int(raw?.attempts),correct:Math.min(LabPath.int(raw?.attempts),LabPath.int(raw?.correct)),
 saved:(Array.isArray(raw?.saved)?raw.saved:[]).slice(-30).map(x=>({date:LabPath.date(x?.date),title:LabPath.str(x?.title,115),q:LabPath.str(x?.q,200),answer:LabPath.str(x?.answer,1600)})).filter(x=>x.q&&x.answer)
});
globalThis.LabPath?.register('partCoach',tidy);
function shelf(g){
 return (g.path??=LabPath.empty()).partCoach??=tidy();
}
function quiz(m,doc,index=0){
 const shuffled=(question,options,why)=>{
    const shift=(index+question.length+Math.floor(index/3))%3;
    return {question,options:[...options.slice(shift),...options.slice(0,shift)],key:(3-shift)%3,why};
 };
 if(!m||m.error)return null;
 const p=m.p;
 if(p&&doc&&!C.one(p)&&!m.incomplete&&index%3===0){
    try{
       const z=compare(doc,p.id),row=z.rows.find(t=>t.u&&Math.abs(t.next-t.before)>(t.u==='V'?.0002:2e-7));
       if(row){
         const words=['变大','变小','基本不变'];
         if(row.next<row.before)[words[0],words[1]]=[words[1],words[0]];
         return shuffled('只在副本里拆去 '+p.id+'，从零储能算到 '+f(z.seconds,'s')+'。'+row.label+'的'+row.mode+'会怎样变？按带符号数值比较。',words,
           row.label+' 从 '+f(row.before,row.u)+' 变为 '+f(row.next,row.u)+'。'+m.remove);
       }
    }catch{}
 }
 if(m.pins?.length&&index%3!==2){
   const matches=m.pins.filter(t=>!t.empty&&t.to&&!m.pins.some(other=>other!==t&&other.to===t.to));
   if(matches.length>=2){
     const r=matches[index%matches.length],other=matches.filter(t=>t!==r);
     return shuffled('按这张图，'+m.id+' 的 '+r.pin+' 接到了哪里？',[r.to,other[0].to,other[1]?.to||'只留空焊盘，未接到其他元件'],'沿 '+r.pin+' 追踪到 '+r.to+'。'+m.line);
   }
 }
 if(!m.id&&!m.type)return null;
 const own=m.card?.does||m.line,all=Object.values(N).filter(c=>c.type!==m.type);
 const r=all[(index*13+9)%all.length],k=all[(index*13+27)%all.length];
 return shuffled((m.id?m.id+' · ':'')+m.title+' 的作用最符合哪一项？',[own,r.does,k.does],m.line+' '+m.measure);
}
globalThis.LabMentor={quiz,shelf,tidy,inspect,intent,find,answer,changeRequest,compare,graph,pin,cards:N};
})();
