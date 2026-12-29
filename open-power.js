/* Extra open-design work orders. Grade the saved circuit with the normal MNA
   engine. The fixture changes loads and inputs only in an isolated copy. */
(()=>{
'use strict';
const C=CircuitDoc,E=LabEngineering;
const loads=q=>[q.load*1.25,q.load,q.load*.8];
function spec(q){
 const v=q.variant,pick=(...a)=>a[v],ldo=q.id===9,buck=q.id===10;
 q.port='电源输出';q.chip=ldo?'ldo':'inductor';
 q.rail=ldo?pick(5,3.3,4.2):buck?pick(12,9,6):pick(5,3.3,6);
 q.target=ldo?pick(3.3,1.8,3.3):buck?pick(5,3.3,3.3):pick(9,5,12);
 q.load=ldo?pick(33,18,22):buck?pick(12,8,8):pick(36,20,48);
 if(ldo){
    q.lo=pick(3.58,2.05,3.5);q.hi=pick(5.25,3.6,4.35);
    q.ambient=pick(40,50,45);q.theta=pick(100,110,125);q.tmax=pick(63,75,71);
    q.iq=pick(60,35,15);
    q.limits=[`用一只 LDO 从 ${q.rail} V 得到 ${q.target} V，负载 ${q.load} Ω。入口与输出端各有 0.47～22 μF 对地电容。标出电源与输出端，验收时由夹具替换负载。`,
       `输入谷底 ${q.lo} V 至峰值 ${q.hi} V。满载输出误差 ≤ 2%，谷底还要留 30 mV 压差余量。额定供电空载电流 ≤ ${q.iq} μA。`,
       `环境 ${q.ambient} ℃，假设结到环境热阻 ${q.theta} ℃/W，估算结温 ≤ ${q.tmax} ℃。自行选择设定值、压差和静态电流参数。`];
    q.hints=['先算谷底输入减目标输出，还要去掉 30 mV 余量，剩余部分才是允许的压差。峰值输入造成的发热要另算。','芯片损耗按输入功率减去送给负载的功率。温升近似为损耗乘热阻。空载测试要加上测量和其他支路的耗电。'];
    q.model='芯片用固定压差和固定静态电流模型，按仿真的稳态输入、输出功率估算结温。电容范围和热阻属于本题条件，未模拟环路稳定性、热保护与结温反馈。';
    return;
 }
 q.base=2e-5;q.frequency=100000;q.gate=buck?q.rail:5;
 q.pp=buck?125:230;q.ipp=buck?.44:.37;q.imax=buck?.85:1.05;
 q.limits=[`用 ${q.rail} V 直流源、${buck?'PMOS':'NMOS'}、肖特基、电感和输出电容组成开环 ${buck?'Buck':'Boost'}，目标 ${q.target} V ± 5%。负载 ${q.load} Ω，验收时还换为 1.25 倍和 0.8 倍电阻。`,
    `栅极方波 100 kHz、0～${q.gate} V，幅度与偏置都填 ${q.gate/2} V。${buck?'PMOS 低电平开通，注意高电平占空比。':'NMOS 高电平开通。'}自行选择占空比、L 与 C，指定电感和输出节点。`,
    `稳态输出纹波 ≤ ${q.pp} mVpp。电感纹波 ≤ ${q.ipp} App，电流峰值 ≤ ${q.imax} A，谷值 ≥ 20 mA。三种负载都要过关。`];
 q.hints=buck?['找开关节点。PMOS 关断后，电感电流仍需沿原方向流向负载，续流管必须能从地向开关节点补电流。','理想导通比约为输出除以输入。方波高态比例约为 1 − 导通比。续流管有正向压降，需要略增加开通时间。按 ΔI ≈ (Vin − Vo) × ton / L 估算纹波。']:
    ['开通时输入经电感和开关管回地。关断时电感还要经二极管向输出送电。检查二极管阳极在哪一侧。','先试导通比 1 − Vin / Vout，再考虑二极管损耗。ΔI ≈ Vin × ton / L。电容在开通时单独供电，按 ΔV ≈ Iout × ton / C 估算。'];
 q.model='开环分立电路。用工程里的器件参数求解，验收限制单只电感为 10～470 μH、输出对地等效电容为 1～47 μF。每周期按高、低两段共取 64 点，从零储能运行至周期稳定，最多等待 1400 周期，再统计两周期。无控制环路、磁饱和、栅极电荷、封装与布线寄生。';
}
function check({q,b,doc,by,node,gnd,out,ensure}){
 const wind=(p,n)=>node(p.id+':'+n);
 const cap=net=>by('capacitor').filter(p=>wind(p,0)===net&&wind(p,1)===gnd||wind(p,1)===net&&wind(p,0)===gnd).reduce((s,p)=>s+p.value,0);
 if(q.id===9){
    const u=E.at(doc,b.chip);
    ensure(by('ldo').length===1&&wind(u,0)===out&&wind(u,1)===gnd,'本题只用一只 LDO。检查输出、GND、输入的次序与所选端口。');
    const ok=k=>cap(k)>=.47e-6-1e-13&&cap(k)<=22e-6+1e-13;
    ensure(ok(wind(u,2))&&ok(out),'先核对 LDO 的输入、输出各自对地电容的总值。');
    return;
 }
 const buck=q.id===10,t=buck?'pmos':'nmos',pwm=by('square')[0],coil=E.at(doc,b.chip),m=by(t)[0];
 ensure(pwm&&by('square').length===1&&by('inductor').length===1&&by(t).length===1&&by('schottky').length===1,
    '本夹具使用一只方波源、一只开关管、一只电感和一只肖特基二极管。');
 ensure(wind(pwm,1)===gnd&&Math.abs(pwm.freq-q.frequency)<.001&&Math.abs(pwm.value-q.gate/2)<.0001&&Math.abs(pwm.offset-q.gate/2)<.0001,'核对方波源的负端、频率、幅度与偏置。峰值电压填变化量的一半。');
 ensure(pwm.duty>=5&&pwm.duty<=95,'本题保留开关两段，方波高电平占空比限定在 5% 到 95%。');
 ensure(coil.value>=10e-6-1e-12&&coil.value<=470e-6+1e-12,'本题电感范围为 10～470 μH。');
 ensure(cap(out)>=1e-6-1e-12&&cap(out)<=47e-6+1e-12,'在所选输出与地之间接入总值 1～47 μF 的电容。');
 ensure(wind(m,1)===(buck?node(b.rail+':0'):gnd),'检查 MOS 源极的参考端，避免反接体二极管。');
 ensure(![out,node(b.rail+':0')].includes(wind(pwm,0)),'栅极驱动源要独立，不能用它直接给主回路供电。');
}
function example(q,alt=false){
 const d=LabOpen.blank(q),v=q.variant,buck=q.id===10,ldo=q.id===9;
 const add=(type,id,x,y,rot=0,value,params={})=>{
    const p=C.make(type,id,x,y,rot,value);Object.assign(p,params);d.parts.push(p);return p;
 };
 const join=(a,b,...points)=>d.wires.push(C.wire(a,b,points.map(([x,y])=>({x,y}))));
 const dot=(n,x,y)=>add('junction','J'+n,x,y);
 const earth=(name,x,y,ref)=>{add('ground','G'+name,x,y);join(ref,'G'+name+':0')};
 let explanation;
 if(ldo){
    add('dc','V1',-560,20,90,q.rail);add('capacitor','C1',-300,20,90,alt?4.7e-6:1e-6);
    add('ldo','U1',0,-120,0,undefined,{set:q.target,drop:alt?.11:.15,iq:alt?6e-6:1e-5});
    dot(1,-300,-120);dot(2,240,-120);
    join('V1:0','J1:0',[-560,-120]);join('J1:0','U1:2');join('C1:0','J1:0');
    join('U1:0','J2:0');earth(1,-560,160,'V1:1');earth(2,-300,160,'C1:1');earth(3,0,60,'U1:1');
    explanation='把压差规格设为 '+(alt?'110':'150')+' mV，静态电流设为 '+(alt?'6':'10')+' μA。最低输入时核对剩余压差，最高输入时再核对损耗。空载消耗还包括表的取电。';
 }else{
    const duty=(buck?[56,60,42]:[47.3,39.2,51.9])[v];
    add('dc','V1',-640,-40,90,q.rail);earth(1,-640,190,'V1:1');
    add('square','V2',-360,40,90,q.gate/2,{freq:q.frequency,duty,offset:q.gate/2});
    earth(2,-360,190,'V2:1');
    add('inductor','L1',buck?40:-360,-120,0,alt?150e-6:100e-6);
    dot(1,-140,-120);dot(2,240,-120);
    if(buck){
       add('pmos','M1',-140,-260);add('schottky','D1',-140,30,270);
       join('V1:0','M1:1',[-640,-390],[-140,-390]);
       join('V2:0','M1:2',[-360,-260]);join('M1:0','J1:0');
       join('D1:1','J1:0');earth(3,-140,190,'D1:0');
       join('J1:0','L1:0');join('L1:1','J2:0');
    }else{
       add('nmos','M1',-140,20);add('schottky','D1',40,-120);
       join('V1:0','L1:0',[-640,-120]);join('L1:1','J1:0');
       join('M1:0','J1:0');join('V2:0','M1:2',[-360,-40],[-260,-40],[-260,20]);earth(3,-140,190,'M1:1');
       join('J1:0','D1:0');join('D1:1','J2:0');
    }
    explanation='方波高电平占空比取 '+duty+'%，电感 '+(alt?150:100)+' μH。'+(buck?'PMOS 在低电平期间开通。注意续流管的阴极在开关节点。':'NMOS 开通时电感储能。二极管反偏期间由输出电容独自供电。')+'先对照两周期的电流和电压，再减小电容核对纹波。';
 }
 const cap=ldo?(alt?4.7e-6:2.2e-6):buck?(alt?8.2e-6:4.7e-6):(alt?15e-6:10e-6);
 add('capacitor','C2',240,30,90,cap);add('resistor','RL',470,30,90,q.load);add('voltmeter','VM1',700,30,90);
 dot(3,470,-120);join('J2:0','C2:0');join('J2:0','J3:0');join('J3:0','RL:0');join('J3:0','VM1:0',[700,-120]);
 earth(4,240,190,'C2:1');earth(5,470,190,'RL:1');earth(6,700,190,'VM1:1');
 d.channels=[C.channel('VM1'),C.channel(ldo?'V1':'L1','i')];d.name=q.title+' · 示范';
 return {doc:C.validate(d),explanation};
}

const mean=(ps,k)=>ps.reduce((n,t)=>n+t[k]*t.dt,0)/ps.reduce((n,t)=>n+t.dt,0);
const span=x=>Math.max(...x)-Math.min(...x);
// Each high/low interval is stepped separately, including fractional duties.
// The edge is displaced one millionth of a cycle in the fixture so the
// right-hand sample at the boundary still belongs to the preceding interval.
function run(q,lab,steps=64){
 const by=t=>lab.z.parts.find(p=>p.type===t);
 const pwm=by('square'),mos=by(q.id===10?'pmos':'nmos'),diode=by('schottky');
 const T=1/pwm.freq,h=pwm.duty/100,n=Math.max(2,Math.min(steps-2,Math.round(h*steps)));
 const hi=T*h/n,lo=T*(1-h)/(steps-n);
 let last=null,stable=0,total=0,firstPeak=0,settle=false;
 const one=(store=false)=>{
    const pts=[];let x;
    for(let i=0;i<steps;i++){
       const dt=i<n?hi:lo;
       x=lab.step(dt);
       if(Math.abs(x.v)>q.target*12||Math.abs(x.chip.i)>22||x.i>30)throw Error('功率级在当前工况出现异常大电流或过压。核对二极管方向、占空比与输出端。');
       firstPeak=Math.max(firstPeak,Math.abs(x.chip.i));
       if(store){
          const m=x.r[mos.id];
          pts.push({dt,v:x.v,i:x.chip.i,vl:x.chip.v,vgs:m.vgs,gate:Math.abs(x.r[pwm.id].i),in:x.i,il:x.il,id:Math.abs(x.r[diode.id].i),im:Math.abs(m.iChannel)});
       }
    }
    total++;
    if(!store){
       if(last&&Math.abs(last.v-x.v)<.00015&&Math.abs(last.chip.i-x.chip.i)<.00003)stable++;
       else stable=0;
       last=x;
    }
    return pts;
 };
 for(let j=0;j<1400;j++){
    one();
    if(stable>=5&&j>=20){settle=true;break}
 }
 const ps=[...one(true),...one(true)],V=ps.map(z=>z.v),dir=mean(ps,'i')<0?-1:1;
 let us=0;
 for(const p of ps){p.i*=dir;p.vl*=dir;p.time=(us+=p.dt*1e6)}
 const I=ps.map(z=>z.i),vg=ps.map(z=>z.vgs);
 return {settle,total,ps,firstPeak,v:mean(ps,'v'),imin:Math.min(...I),imax:Math.max(...I),ipp:span(I),pp:span(V),gate:mean(ps,'gate'),
   drive:span(vg),meanMos:mean(ps,'im'),meanD:mean(ps,'id'),vin:mean(ps,'in'),il:mean(ps,'il')};
}
function evaluate({q,b,fixture,row,add,trace,answer,fmt,ma,V,tol}){
 if(q.id===9){
    let maxT=-Infinity;
    const pts=[];
    for(const [rail,load] of [[q.lo,q.load],[q.rail,q.load],[q.hi,q.load],[q.rail,0]]){
       const f=fixture({rail,load}),u=E.at(f.z,b.chip);
       let x;for(let j=0;j<60;j++)x=f.step(.0001);
       const {v,chip,i}=x,margin=chip.vin-u.drop-q.target;
       const loss=chip.vin*chip.input+chip.v*chip.i;
       const temp=q.ambient+loss*q.theta;
       row(V(rail)+' · '+(load?'满载 '+load+' Ω':'空载'));
       add('稳压输出',V(v),V(q.target)+' ± 2%',Math.abs(v-q.target)<=.02*q.target,'核对设定电压、输入余量和负载所在节点。');
       add('剩余压差',fmt(margin*1000,'mV'),'≥ 30 mV',margin>=.03-1e-8,'从芯片输入减掉目标输出和要求的最小压差。电源前的串阻也会吃掉余量。');
       if(load){
          pts.push([rail,temp]);
          add('LDO 供流',ma(-chip.i),'≥ 95% 负载电流',x.il>0&&-chip.i>=.95*x.il,'确认负载电流经过调整管。');
       }else add('空载取电',fmt(i*1e6,'μA'),'≤ '+q.iq+' μA',i<=q.iq*1e-6+1e-10,'降低静态电流，或排查电源与地之间的额外负载。');
       add('损耗与估算结温',fmt(loss*1e3,'mW')+' · '+fmt(temp,'℃'),'≤ '+q.tmax+' ℃',loss>=-1e-9&&temp<=q.tmax,'核对输入输出功率差、环境温度和假设热阻。');
       maxT=Math.max(maxT,temp);
    }
    trace('满载输入扫描','输入 V / 估算结温 ℃',pts);
    answer.metric=['最高估算结温',fmt(maxT,'℃')];return;
 }
 let worst=0;
 for(const [j,load] of loads(q).entries()){
    const data=run(q,fixture({load}));
    const {settle,total,ps,v,ipp,imax,imin,pp}=data;
    const a=fmt(pp*1e3,'mVpp');worst=Math.max(worst,pp);
    row(['轻载','标称','重载'][j]+' · '+fmt(load,'Ω')+' · '+total+' 周期');
    add('输出平均值',V(v),V(q.target)+' ± 5%',Math.abs(v-q.target)<=q.target*.05,'先看高、低两段的实际开通时间，再考虑二极管和开关压降。');
    add('输出纹波',a,'≤ '+q.pp+' mVpp',pp<=q.pp*1e-3,'电容在一个周期内吸收与释放电荷。试着只增大输出电容再对比。');
    add('电感纹波',fmt(ipp,'App'),'≤ '+q.ipp+' App',ipp<=q.ipp,'检查电感值和导通时间。输出纹波小也可能是电容较大。');
    add('电感谷值与峰值',ma(imin)+' ～ '+ma(imax),'20 mA ～ '+ma(q.imax),imin>=.02&&imax<=q.imax,'谷值不足提示进入断续导通或电感偏小。峰值过高时检查负载与电感。');
    add('收敛与电流路径',!settle?'尚未稳定':'沟道 '+ma(data.meanMos)+' · 二极管 '+ma(data.meanD),
       '周期稳定，两路参与，驱动不供电',settle&&data.meanMos>.015&&data.meanD>.015&&data.vin>.01&&data.gate<=.002&&data.drive>2.5&&data.il>0,
       '确认栅极和源极之间确实有开关驱动。夹具要求主电源供电，方波源平均绝对电流不超过 2 mA，沟道和肖特基平均绝对电流均超过 15 mA。');
    if(j===1){
       const on=ps.filter(p=>q.id===10?p.vgs< -2:p.vgs>2),off=ps.filter(p=>!on.includes(p));
       const duty=on.reduce((s,p)=>s+p.dt,0)*q.frequency/2;
       const onV=mean(on,'vl'),offV=mean(off,'vl');
       answer.summary=['标称平均输出 '+V(v)+'。为看清纹波，图中输出电压已减去平均值，纵轴为 mV。'];
       if(on.length&&off.length)answer.summary.push('按 VGS 估计开通时间占 '+fmt(100*duty,'%')+'，电感两端在开通和关断区间的平均电压是 '+V(onV)+'、'+V(offV)+'。按时长加权后约 '+fmt(mean(ps,'vl')*1000,'mV')+'。稳态时正负伏秒应近似抵消。');
       answer.summary.push('标称负载从零储能到测量结束，电感电流绝对值最高为 '+fmt(data.firstPeak,'A')+'。表中峰值考核末两周期。上电峰值要另查，本模型没有软启动或磁饱和。');
       answer.series=true;
       for(const t of ps)t.ac=(t.v-v)*1e3;
       const dataPoints=[{...ps.at(-1),time:0},...ps];
       for(const [name,col,unit] of [['栅源电压','vgs','V'],['电感电压','vl','V'],['电感电流','i','A'],['输出交流分量','ac','mV']]){
          trace('标称 · '+name,'时间 μs / '+unit,dataPoints.map(t=>[t.time,t[col]]));
       }
    }
 }
 answer.metric=['最大输出纹波',fmt(worst*1e3,'mVpp')];
}
globalThis.LabOpenPower={spec,check,example,evaluate,run};
})();
