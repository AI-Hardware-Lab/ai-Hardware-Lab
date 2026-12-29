/* Engineering targets belong to the six scaled exercises, not to a PCB fab.
   Compare measured paths, copper continuity and component roles, not a drawing
   hash. Keys attach every measurement to its evidence on the canvas. */
(()=>{
'use strict';
const T=LabBoard,B=LabLayout,C=LabCopper,{dist,EPS,at}=C;
const num=(v,u='',places=2)=>Number.isFinite(v)?Number(v.toFixed(places))+(u?' '+u:''):'待接线';
const mm=v=>num(v,'mm'),pct=v=>num(v*100,'%',1);
const keys=(...paths)=>[...new Set(paths.flatMap(p=>p?.keys||[]))];
const points=(...pins)=>pins.map(n=>'p.'+n);
const thin=paths=>paths.every(p=>p&&p.width)?Math.min(...paths.map(p=>p.width)):null;
function stub(a,from,tap,end){
 const main=B.route(a,from,end),x=B.route(a,from,tap),y=B.route(a,end,tap);
 if(!main||!x||!y)return null;
 const direct=main.steps.some(s=>C.gap(C.track(s.p,s.q,s.width,s.layer),a.pads[tap])<=EPS&&s.layer===0);
 const length=direct?0:Math.max(0,(x.len+y.len-main.len)/2,B.between(a.pads[tap].a,main));
 return {main,x,y,length,direct,keys:keys(main,x,y)};
}
function paired(x,y){
 if(!x||!y)return 0;
 function run(a,b){
    let total=0,aligned=0;
    for(const step of a.steps){
       const d=C.sub(step.q,step.p);
       const other=b.steps.filter(s=>s.layer===step.layer&&Math.abs(C.cross(d,C.sub(s.q,s.p)))/(step.len*s.len)<.01);
       const n=Math.ceil(step.len/.25);total+=step.len;
       for(let i=0;i<n;i++){
          const p=at(step.p,step.q,(i+.5)/n);
          if(other.some(s=>{
             const t=C.pointLine(p,s.p,s.q);
             return t>=2-EPS&&t<=4+EPS;
          }))aligned+=step.len/n;
       }
    }
    return Math.min(1,aligned/(total||1));
 }
 return Math.min(run(x,y),run(y,x));
}
function toPlane(a,key){
 const q=a.plane;if(!q?.ref)return null;
 const nodes=a.shapes.filter(t=>t.net==='GND'&&t.layer===2&&q.viaRefs.get(t.i)?.has(q.ref));
 return nodes.map(t=>B.route(a,key,t.ref||'@'+t.via,true)).filter(Boolean).sort((x,y)=>x.len-y.len)[0]||null;
}
function evaluate(d,s){
 const a=B.inspect(d,s),checks=[],notes=[];
 if(a.crowded)return {a,checks,passed:0,notes:['铜线重叠过多。先移除重复走线，再重新计算工程指标。'],ok:false};
 const r=(...args)=>B.route(a,...args);
 const test=(name,value,target,ok,why,keys=[],polygon,point)=>{
    checks.push({name,value,target,ok:!!ok,why,keys,polygon,point});
 };
 function length(name,path,max,why,pins){
    test(name,mm(path?.len),'≤ '+mm(max),path&&path.len<=max+EPS,why,path?.keys||points(...pins));
 }
 function gauge(name,pairs,min,why){
    const paths=pairs.map(pair=>r(...pair)),width=thin(paths);
    test(name,mm(width),'≥ '+mm(min),width>=min-EPS,why,[...keys(...paths),...points(...pairs.flat())]);
 }
 function loop(pins,maxArea,maxLen,title='本地回路'){
    const z=B.loop(a,...pins),tags=z?.keys||points(...pins);
    test(title+'面积',num(z?.area,'mm²'),'≤ '+num(maxArea,'mm²'),z&&z.area<=maxArea+EPS,
       '沿两个顶层连接再经器件的两脚闭合。检查焊盘朝向和实走路径。单独借底层绕回不计作本地顶层连接。',tags,z?.polygon);
    if(maxLen)length('两段顶层走线',z,maxLen,'检查去程与回程总长。折返走线可能占地小，却把总长度拉得很长。',pins);
    return z;
 }
 if(d.id===1){
    const x=B.voltage(a,'J1.1','RSH.1',4),y=B.voltage(a,'RSH.2','J2.1',4);
    const p=x?.read('U1.P'),n=y?.read('U1.N'),f=r('U1.P','RSH.1'),g=r('U1.N','RSH.2'),k=keys(f,g);
    const err=p!=null&&n!=null?Math.abs(p+y.drop-n)*1000:null;
    const delta=f&&g?Math.abs(f.len-g.len):null;
    gauge('大电流最窄处',[['J1.1','RSH.1'],['RSH.2','J2.1']],1.2,'沿端子至分流器的导电路径检查线宽。细采样支路不会被当作功率线。');
    test('取样附加压降',num(err,'mV',3),'≤ 0.5 mV',err!=null&&err<=.5+EPS,
      '将采样点移到分流器两端，缩短与 4 A 共用的走线。两侧共用的压降都计入读数。',k.length?k:points('U1.P','U1.N','RSH.1','RSH.2'));
    test('两侧路径长度差',mm(delta),'≤ 2 mm',delta!=null&&delta<=2+EPS,'从 U1 的两脚分别量到分流器。对齐焊盘，同时查看是否真的从分流器取样。',k);
    notes.push(err==null?'接好两条取样支路后，这里显示两侧附加压降与推算的电流。':
      'P 侧多计 '+num(p*1000,'mV',3)+'，N 侧多计 '+num((y.drop-n)*1000,'mV',3)+'。读到 '+num(40+err,'mV',3)+'，折合 '+num((40+err)/10,'A',3)+'，实际电流为 4 A。');
    notes.push('35 μm 铜厚，ρ 取 0.0175 Ω·mm²/m。沿显式走线建立电阻网络，按节点电压计算并联分流。焊盘和过孔视为等电位，忽略温升。判断接触要看铜的边缘。即使线中心没有落在焊盘内，铜边碰到焊盘也会改变取样点。');
 }
 if(d.id===2){
    loop(['CIN.1','U1.IN','U1.PG','CIN.2'],26,14,'输入回路');
    const sw=r('U1.SW','L1.1',true);
    length('SW 至电感',sw,7,'在顶层把 L1 接在 SW 一侧，留意电感旋转后的焊盘位置。',['U1.SW','L1.1']);
    gauge('输入及输出干线',[['J1.1','U1.IN'],['L1.2','J2.1'],['CIN.2','U1.PG']],1.2,'从电源到芯片、输出电感到接口、输入陶瓷到功率地均使用功率线宽。');
    const f=a.nets.FB,gap=B.netClearance(a,'SW','FB');
    test('FB 铜线总长',f.connected?mm(f.len):'待接线','≤ 13 mm',f.connected&&f.len<=13+EPS,'让分压电阻靠近 FB，避免反馈中点形成长支路。',f.seg.map(t=>t.key));
    test('SW 与 FB 投影净距',mm(Math.max(0,gap.min)),'≥ 2 mm',gap.min>=2-EPS,'两层都投影到板面。不要让敏感反馈线从开关铜箔下方穿过。',gap.keys,undefined,gap.point);
    notes.push('图中回路面积用中心线围成的多边形估算。面积和走线总长分别验收。');
 }
 if(d.id===3){
    loop(['C1.1','U1.V','U1.G','C1.2'],23,11,'去耦回路');
    const path=r('U1.CK','U2.CK'),cover=B.coverage(a,path);
    test('时钟参考铜覆盖',path?pct(cover):'待接线','≥ 97%',path&&cover>=.97-EPS,
      '底层铜必须与 GND 相连。本练习只有底层提供参考，换到底层的时钟线本身不计覆盖。',path?.keys||points('U1.CK','U2.CK'),undefined,d.slot?[(d.slot[0]+d.slot[2])/2,14]:null);
    notes.push('参考覆盖按走线逐段抽样，每隔约 0.2 mm 查一次下方的主接地铜区。切到底层，检查缺口与避让区。');
 }
 if(d.id===4){
    const x=stub(a,'U1.A','RT.1','J1.1'),y=stub(a,'U1.B','RT.2','J1.2');
    const f=r('U1.A','J1.1'),g=r('U1.B','J1.2'),k=keys(f,g);
    const len=f&&g?Math.max(f.len,g.len):null,delta=f&&g?Math.abs(f.len-g.len):null;
    const run=paired(f,g),cover=Math.min(B.coverage(a,f),B.coverage(a,g));
    const branch=x&&y?Math.max(x.length,y.length):null;
    const away=Math.max(...[1,2].map(i=>dist(a.pads['RT.'+i].a,a.pads['J1.'+i].a)));
    test('A / B 两线长度',mm(f?.len)+' / '+mm(g?.len),'各 ≤ 38 mm',len!=null&&len<=38+EPS,'量的是收发器至接口的布线路径，终端支线单独检查。',k);
    test('两线长度差',mm(delta),'≤ 1 mm',delta!=null&&delta<=1+EPS,'先减小绕行，再考虑局部等长。',k);
    test('成对邻行',f&&g?pct(run):'待接线','≥ 85%',f&&g&&run>=.85-EPS,'本题要求同层、局部平行、间距 2～4 mm。两线分别计算，取较低的一侧。',k);
    test('参考铜覆盖',f&&g?pct(cover):'待接线','≥ 85%',f&&g&&cover>=.85-EPS,'检查两线下方参考铜。通孔端子会占去一小部分覆盖。',k);
    test('终端到接口',mm(away),'≤ 6 mm',away<=6+EPS,'量 RT 两脚分别到接口对应脚的直线距离，取较远一脚。',points('RT.1','RT.2','J1.1','J1.2'));
    test('终端最长支路',mm(branch),'≤ 1.5 mm',branch!=null&&branch<=1.5+EPS,'让总线直接通过终端焊盘，避免通过长支路折回。支路按三点间最短路径差估计。',keys(x,y));
    notes.push('本例的接线端是总线的物理末端。观察终端位置和支路长短，两项需要一起看。');
 }
 if(d.id===5){
    loop(['J2.1','D1.K','D1.A','J2.2'],45,15,'续流回路');
    gauge('电机供电与回流',[['J1.1','J2.1'],['J2.1','D1.K'],['J2.2','Q1.D'],['J2.2','D1.A'],['Q1.S','J1.2']],1.2,'本题要求画出包括源极至输入负端在内的功率干线，地平面可并联。');
    length('栅极串阻末段',r('RG.2','Q1.G'),5,'检查串阻是否配在栅极一侧。',['RG.2','Q1.G']);
    length('下拉到栅极',r('RPD.1','Q1.G'),7,'下拉用短支路接在栅极侧，另一端接地。',['RPD.1','Q1.G']);
    notes.push('选中续流面积，可看到关断后的板内环路。导通阶段还要检查经过 MOS 的电源回路。');
 }
 if(d.id===6){
    const y=stub(a,'J1.1','D1.1','U1.IN'),p=y?.x,top=p&&p.steps.every(t=>!t.layer),g=toPlane(a,'D1.2');
    test('信号经过保护焊盘',y?y.direct?'直接经过':'支接 '+mm(y.length):'待接线','主线穿过',y?.direct,'查看从入口到 IC 的最短信号路径。让它在顶层直接经过 TVS 的信号焊盘。',y?.keys||points('J1.1','D1.1','U1.IN'));
    length('入口至保护点',p,7,'把保护器件移至外部接口旁，避免先绕到内部。',['J1.1','D1.1']);
    test('保护点前换层',p?top?'未换层':'经过底层':'待接线','保持顶层',top,'从连接器到保护焊盘应直接走顶层。保护点之后再考虑换层。',p?.keys||points('J1.1','D1.1'));
    length('地端至主参考面',g,3,'先从 D1.2 引出短线，再放 GND 过孔。过孔须接入主参考面。',['D1.2']);
    test('泄放铜线最窄处',mm(g?.width),'≥ 0.6 mm',g?.width>=.6-EPS,'选择较宽走线再接到地过孔或通孔地焊盘。',g?.keys||points('D1.2'));
    notes.push('保护器件能否就近泄放，同时取决于信号路径和接地路径。关闭底层铺铜，看看哪项先失效。');
 }
 if(d.id===7)T.checkFan({a,test,length,gauge,loop,notes,r,mm,num,pct,keys,points,toPlane});
 const passed=checks.filter(t=>t.ok).length,ok=a.ok&&passed===checks.length&&passed>0;
 return {a,checks,passed,notes,ok};
}
Object.assign(T,{stub,paired,toPlane,evaluate});
})();
