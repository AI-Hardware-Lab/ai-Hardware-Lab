/* Learner experiments stay separate from the physics reference and the
   learning status of the 120 existing lessons. No embedded drive outputs. */
(()=>{
'use strict';
const M=LabInverter,P=LabPath,G=LabGrowth,D=LabDrills;
const faults=['正常三相','B、C 参考互换','A 相上管封锁','B 相下管封锁','C 相两路封锁'];
const presets=[
 ['看一周期',{},'从电角度 30° 开始，先读三相占空比，再找 000 和 111 两段零矢量。'],
 ['比较母线利用率',{mod:1.1,method:0,dt:0},'保持目标相同，把 SPWM 切到 SVPWM。比较发生限幅的周期数和线电压基波。'],
 ['观察死区',{mod:.35,dt:3,ratio:150},'看一对互补命令之间的空档。先把死区设为 0 对照，再恢复原值看电流零点附近。这里的 0 只用于理想仿真。'],
 ['进入过调制',{mod:1.28,dt:0},'移动电角度，找参考矢量越过六边形的区间，比较合成矢量与目标的差距。'],
 ['电感对纹波的影响',{mod:.8,ratio:24,mh:1,dt:0},'只改每相电感。比较电流的高频分量和基波幅度，解释为何二者都会变化。'],
 ['相序与旋转坐标',{fail:1,dt:0,ratio:60},'把相序故障恢复，先后观察 αβ 矢量的转向、d 和 q。此处 d 轴随命令角旋转，不代表真实转子角。']
];
const tasks=[
 ['占空比','A 相参考取峰值，正弦调制指数 m = %m。理想 SPWM 上管占空比为多少？','%',x=>50*(1+x.m),'归一化参考 r = m cos θ，d = (1 + r) / 2。峰值时 cos θ = 1。'],
 ['线电压','母线 %v V，m = %m。在线性区、忽略死区和采样误差时，线电压基波有效值是多少？','V',x=>x.v*x.m*Math.sqrt(3/8),'相电压峰值为 m × Vdc / 2。对称正弦线电压基波有效值再乘 √3 / √2。'],
 ['零矢量','载波 %f kHz。某周期相邻有效矢量占总时长的 %a% 和 %b%，两种零矢量一共分得多久？','μs',x=>1000/x.f*(100-x.a-x.b)/100,'先算一个开关周期，再减 T1 和 T2。这里求两个零矢量合计的时间。'],
 ['驻留时间','载波 %f kHz，参考矢量位于扇区中线，m = %m。第一个有效矢量的作用时间 T1 是多少？','μs',x=>Math.sqrt(3)*x.m/4*1000/x.f,'扇区内角 30°。T1 / Ts = √3 / 2 × m × sin(60° − 30°)。'],
 ['死区比例','载波 %f kHz，每次换向延迟开通 %t μs。每周期换向两次，未吞脉冲时，两段死区合计占整个周期的百分比？','%',x=>x.t*x.f/5,'相对整个开关周期计算 2td/Ts。上下管都关断时，绕组电流仍可能经二极管续流。'],
 ['电机频率','一台同步电机有 %p 对磁极，机械转速为 %rpm r/min。稳态同步时电气基频是多少？','Hz',x=>x.p*x.rpm/60,'每转一圈机械角，电角度转过 p 圈。f = p × n / 60。'],
 ['空间矢量','母线 %v V，按幅值不变的 Clarke 变换，任一非零开关矢量的长度是多少？','V',x=>x.v*2/3,'以 100 为例，极点对负母线为 Vdc、0、0。消除共模后在 α 轴得到 2Vdc/3。'],
 ['线性上限','母线 %v V，理想对称 SVPWM 在线性区能产生的最大正弦线电压基波有效值是多少？','V',x=>x.v/Math.sqrt(2),'六边形内切圆半径为 Vdc/√3。将相峰值换成线有效值后得到 Vdc/√2。']
];
function item(index,round){
 const q=tasks[index],pick=(a,j)=>a[(round*7+index*3+j)%a.length],x={v:pick([12,18,24,30,36,48],0),m:pick([.42,.54,.66,.78,.84,.96],2),f:pick([4,5,8,10,12,16],1),t:pick([.5,.75,1,1.5,2],2),a:pick([20,30,35,40],3),b:pick([10,15,25,30],2),p:pick([2,3,4,5,6],5),rpm:pick([600,900,1200,1500,2400],6)};
 return {title:q[0],ask:q[1].replace(/%([a-z]+)/g,(_,t)=>x[t]),unit:q[2],ans:q[3](x),explain:q[4]};
}
function tidy(z={}){
 const out={cfg:M.clean(z?.cfg),mode:P.int(z?.mode,3),preset:P.int(z?.preset,5),topic:P.int(z?.topic,7),round:P.int(z?.round,1e5),
    answer:P.str(z?.answer,28),checked:!!z?.checked,done:P.int(z?.done,255),first:P.int(z?.first),total:P.int(z?.total),
    retry:!!z?.retry,seed:P.int(z?.seed,4294967295)||1,job:P.int(z?.job,1e5),guess:P.int(z?.guess,5),evidence:P.int(z?.evidence,7),
    tried:!!z?.tried,fixed:!!z?.fixed,passed:P.int(z?.passed,31),note:P.str(z?.note,900)};
 out.first=Math.min(out.total,out.first);
 if(out.fixed&&(out.guess!==fault(out)+1||!ready(out)))out.fixed=false;
 return out;
}
function state(g){
 const p=g.path??=P.empty();
 return p.modulation??=tidy({seed:G.roll()});
}
function mark(s){
 const t=item(s.topic,s.round),v=D.number(s.answer);
 return Number.isFinite(v)?Math.abs(v-t.ans)<=Math.max(.005,.01*t.ans):null;
}
function grade(s){
 const good=mark(s);if(good===null||s.checked)return null;
 if(!s.retry){s.total++;if(good)s.first++}
 if(good)s.done|=1<<s.topic;
 s.checked=true;return good;
}
function next(s,topic=(s.topic+1)%tasks.length){
 s.round=(s.round+1)%100001;s.topic=topic;s.answer='';s.checked=s.retry=false;
}
// Fault identity must not be reflected in the public controls during a blind test.
const fault=s=>1+((s.seed%4+3*s.job)%4);
function job(s,healthy=false){
 return M.solve({...M.defaults,hz:50,ratio:48,mod:.8,dt:1,fail:healthy||s.fixed?0:fault(s)});
}
function clues(s){
 const model=job(s),seq=model.moments,cn=Math.floor(model.n/4);
 const duty=(a,j)=>Math.round(a.duty[j]*1000)/10+'%';
 const report=(p,v)=>Math.round(sum(p.filter(r=>r.st[v[0]]===v[1]).map(r=>r.to-r.t))*1000/model.n)/10+'%';
 const h=model.pieces,gate=(i,label)=>label+' 上 '+report(h,[i,1])+'　下 '+report(h,[i,0]);
 return [
    ['核对相序','90° 时 B 相命令 '+duty(seq[cn],1)+'，C 相 '+duty(seq[cn],2)+'。正常正序下 B 高于 C。'],
    ['采集六路驱动','一整个基波周期内各命令有效时间比例。'+[gate(0,'A'),gate(1,'B'),gate(2,'C')].join('，')],
    ['比较相电流','同一基波周期的 A、B、C 相电流峰峰值为 '+[0,1,2].map(j=>{const a=h.map(r=>r.i[j]);return (Math.max(...a)-Math.min(...a)).toFixed(2)+' A'}).join('、')+'。']
 ];
}
const sum=a=>a.reduce((x,y)=>x+y,0);
const ready=s=>[3,5,6,7].includes(s.evidence);
function diagnose(s){
 if(!ready(s)||!s.guess||s.fixed)return null;
 s.tried=true;s.fixed=s.guess===fault(s)+1;
 if(s.fixed)s.passed|=1<<(fault(s)-1);
 return s.fixed;
}
function nextJob(s){
 if(!s.fixed)return;
 s.job=(s.job+1)%100001;s.guess=s.evidence=0;s.fixed=s.tried=false;
}
P.register('modulation',tidy);
globalThis.LabMotorStudy={faults,presets,tasks,item,tidy,state,mark,grade,next,fault,job,clues,ready,diagnose,nextJob};
})();
