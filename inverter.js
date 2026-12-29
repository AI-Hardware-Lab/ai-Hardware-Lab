/* Centre-aligned, regularly sampled bipolar legs with two-level poles.
   All phase angles use a cosine reference; the electrical angle is independent
   of the phase of the carrier. No drive hardware is attached. */
(()=>{
'use strict';
const T=2*Math.PI,LIMIT=2/Math.sqrt(3),rad=Math.PI/180;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const abc=[0,1,2],sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length;
const codes=['100','110','010','011','001','101'];
const defaults={dc:24,hz:50,ratio:60,mod:.9,ohms:3,mh:5,dt:1,method:1,fail:0,k:5,cursor:50};
const ranges={dc:[6,60,1],hz:[10,120,1],ratio:[12,180,3],mod:[0,1.35,.01],ohms:[.5,12,.1],mh:[.5,12,.1],dt:[0,4,.1],method:[0,1,1],fail:[0,4,1],k:[0,179,1],cursor:[0,100,.1]};
function clean(cfg={}){
 const a={...defaults};
 for(const [k,[lo,hi,step]] of Object.entries(ranges)){
   const v=cfg?.[k];if(Number.isFinite(v))a[k]=+clamp(Math.round(v/step)*step,lo,hi).toFixed(6);
 }
 a.k=Math.min(a.k,a.ratio-1);return a;
}
const clarke=v=>[(2*v[0]-v[1]-v[2])/3,(v[1]-v[2])/Math.sqrt(3)];
function park(v,angle){
 const [a,b]=clarke(v),c=Math.cos(angle),s=Math.sin(angle);
 return [a*c+b*s,b*c-a*s];
}
const invPark=(d,q,a)=>abc.map(i=>d*Math.cos(a-i*T/3)-q*Math.sin(a-i*T/3));
function reference(m,a){
 const theta=((a%T)+T)%T,sect=Math.min(5,Math.floor(theta/(T/6)+1e-11)),phi=Math.max(0,theta-sect*T/6);
 const base=invPark(m,0,a),z=-(Math.max(...base)+Math.min(...base))/2;
 const gain=Math.sqrt(3)*m/2,t1=gain*Math.sin(Math.PI/3-phi),t2=gain*Math.sin(phi);
 return {base,z,sect,phi,t1,t2,t0:1-t1-t2,c1:codes[sect],c2:codes[(sect+1)%6]};
}
function pattern(cfg,k){
 const a=T*k/cfg.ratio,ref=reference(cfg.mod,a),off=cfg.method?ref.z:0;
 const pulse=ref.base.map(v=>(v+off+1)/2),duty=pulse.map(v=>clamp(v,0,1)),clipped=pulse.some((v,i)=>Math.abs(v-duty[i])>1e-10);
 if(cfg.fail===1)[duty[1],duty[2]]=[duty[2],duty[1]];
 const t=[0,1];for(const d of duty)t.push((1-d)/2,(1+d)/2);t.sort((a,b)=>a-b);
 const segments=[];
 for(let j=1;j<t.length;j++){
   const l=t[j-1],r=t[j];if(r-l<1e-10)continue;
   const triangle=Math.abs(l+r-1);
   const bit=duty.map(d=>+(d>triangle));
   segments.push({bit,code:bit.join(''),l,r});
 }
 return {...ref,a,k,duty,off,segments,clipped};
}
/* Merge commands across carrier boundaries. A transition turns an outgoing
   device off immediately. An incoming command survives only if it is still
   active after the interlock; this includes pulses shorter than the dead time. */
function gates(c,ps){
 const n=c.ratio,dead=c.dt*1e-6*c.hz*n;
 const base=ps.flatMap(z=>z.segments.map(s=>({...s,k:z.k,t:z.k+s.l})));
 const times=abc.map(()=>[]);
 for(let i=0;i<base.length;i++){
    const prev=base[(i+base.length-1)%base.length],cur=base[i];
    for(const j of abc)if(prev.bit[j]!==cur.bit[j])times[j].push(cur.t);
 }
 const last=times.map(a=>a.length?a[a.length-1]-n:-Infinity);
 const out=[];
 for(let i=0;i<base.length;i++){
   const row=base[i],next=base[i+1]?.t??n,prev=base[(i+base.length-1)%base.length];
   for(const j of abc)if(prev.bit[j]!==row.bit[j])last[j]=row.t;
   const cuts=[row.t,...last.map(t=>t+dead).filter(t=>t>row.t&&t<next),next].sort((a,b)=>a-b);
   for(let b=1;b<cuts.length;b++){
     const t=cuts[b-1],to=cuts[b];if(to-t<1e-12)continue;
     const st=row.bit.map((bit,j)=>{
       if(t+1e-11<last[j]+dead)return -1;
       if(c.fail===2&&j===0&&bit===1||c.fail===3&&j===1&&bit===0||c.fail===4&&j===2)return -1;
       return bit;
     });
     out.push({k:row.k,t,to,cmd:row.bit,st});
   }
 }
 return out;
}
function solve(raw){
 const c=clean(raw),n=c.ratio,fs=c.hz*n,ts=1/fs,tau=.001*c.mh/c.ohms;
 const ps=Array.from({length:n},(_,i)=>pattern(c,i)),cmd=gates(c,ps);
 let cur=[0,0,0],pieces=[];
 // Floating star. A disabled leg with current conducts through a freewheel
 // diode. At zero current its terminal follows the instantaneous star voltage.
 function advance(keep){
  for(const s of cmd){
    let t=s.t;
    for(let pass=0;pass<5&&s.to-t>1e-12;pass++){
      const poles=s.st.map((g,j)=>g>=0?c.dc*g:Math.abs(cur[j])<1e-10?null:cur[j]>0?0:c.dc);
      const driven=poles.filter(v=>v!=null),neutral=driven.length?mean(driven):0;
      const u=poles.map(v=>(v??neutral)-neutral);
      const limit=u.map(x=>x/c.ohms);
      let duration=(s.to-t)*ts,zero=-1;
      for(const j of abc)if(s.st[j]===-1&&cur[j]*limit[j]<0){
        const hit=tau*Math.log1p(-cur[j]/limit[j]);
        if(hit<duration){duration=hit;zero=j}
      }
      const f=-Math.expm1(-duration/tau),end=cur.map((v,j)=>v+(limit[j]-v)*f);
      if(zero>=0)end[zero]=0;
      const to=Math.min(s.to,t+duration/ts);
      if(keep)pieces.push({...s,t,to,u,i:cur,finish:end,neutral,vab:u[0]-u[1],limit});
      t=to;cur=end;
    }
    if(s.to-t>1e-8)throw Error('续流换向迭代未收敛。');
  }
 }
 let it=0,error=0;
 do{
    const start=cur;advance(false);error=Math.max(...cur.map((v,j)=>Math.abs(v-start[j])));it++;
 }while(error>1e-8&&it<150);
 advance(true);
 const moments=ps.map(s=>({...s,u:[0,0,0],vab:0,cm:0,igap:[0,0,0],events:[]}));
 let idc=0,v2=0,loss=0,peak=0,residual=0,ia2=0,cm2=0;
 const ha=Array.from({length:20},()=>[0,0]),hi=[0,0];
 for(const p of pieces){
   const w=p.to-p.t,d=w*ts,row=moments[p.k];row.events.push(p);
   row.cm+=w*p.neutral;row.vab+=w*p.vab;
   cm2+=w*(p.neutral-c.dc/2)**2/n;v2+=w*p.vab*p.vab/n;
   residual=Math.max(residual,Math.abs(sum(p.i)),Math.abs(sum(p.finish)));
   const e1=-Math.expm1(-d/tau)*tau/d,e2=-Math.expm1(-2*d/tau)*tau/(2*d);
   for(const j of abc){
     row.u[j]+=w*p.u[j];if(p.st[j]<0)row.igap[j]+=w;
     const a=p.limit[j],b=p.i[j]-a;
     const i2=(a*a+2*a*b*e1+b*b*e2)*w/n;
     if(!j){ia2+=i2;idc+=(a+b*e1)*w/n}
     loss+=i2*c.ohms;peak=Math.max(peak,Math.abs(p.i[j]),Math.abs(p.finish[j]));
   }
   // Exact Fourier integrals for piecewise constant line voltage.
   for(let k=1;k<ha.length;k++){
      const g=T*k/n,fac=p.vab/(Math.PI*k);
      ha[k][0]+=(Math.sin(g*p.to)-Math.sin(g*p.t))*fac;
      ha[k][1]+=(Math.cos(g*p.t)-Math.cos(g*p.to))*fac;
   }
   const f0=T/n;hi[0]+=(Math.sin(f0*p.to)-Math.sin(f0*p.t))*p.u[0]/Math.PI;
   hi[1]+=(Math.cos(f0*p.t)-Math.cos(f0*p.to))*p.u[0]/Math.PI;
 }
 const harmonics=ha.map(([a,b])=>Math.hypot(a,b)/Math.SQRT2);
 const v1=harmonics[1],goal=c.dc*c.mod*Math.sqrt(3/8),z=Math.hypot(c.ohms,T*c.hz*c.mh/1000);
 const i1=Math.hypot(...hi)/(Math.SQRT2*z),irms=Math.sqrt(Math.max(0,ia2));
 return {c,ts,fs,n,moments,pieces,tau,it,error,goal,loss,peak,residual,vrms:Math.sqrt(v2),cmrms:Math.sqrt(cm2),
    v1,harmonics,i1,irms,idc,ithd:i1>1e-6?Math.sqrt(Math.max(0,ia2-idc*idc-i1*i1))/i1:null,clipped:ps.filter(p=>p.clipped).length,
    partial:v1>1e-6?Math.hypot(...harmonics.slice(2))/v1:null};
}
function at(m,k,fraction){
 const row=m.moments[k],t=k+clamp(fraction,0,1);
 const event=row.events.find(e=>t<e.to-1e-12)||row.events.at(-1);
 const time=(t-event.t)*m.ts,coeff=Math.exp(-time/m.tau);
 const i=event.i.map((v,j)=>event.limit[j]+(v-event.limit[j])*coeff);
 const angle=T*t/m.n;
 return {event,i,t,angle,dq:park(i,angle),ab:clarke(i),row};
}
globalThis.LabInverter={defaults,ranges,clean,reference,clarke,park,invPark,solve,gates,pattern,at,codes,LIMIT};})();
