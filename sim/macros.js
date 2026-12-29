/* 多引脚元件展开为原有 MNA 支路。非线性支路使用各控制端口相对参考端的电压，
   对每次迭代在线性化点重装电导。读数统一为 0 对 1 的端电压和流入端 0 的电流。 */
(()=>{
'use strict';
const ext=globalThis.Devices||(typeof require==='function'?require('./devices.js')&&globalThis.Devices:null);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),pos=x=>Math.max(0,x);
function expand(doc,previous,ac=false){
 const {parts,wires}=doc;
 if(!parts.some(p=>ext.get(p)))return;
 const expanded=[],links=[],changed=new Map(),labels=new Map(),initial=new Map(),state=[];
 const push=(id,type,value,params)=>expanded.push({id,type,value,...params});
 const connect=(from,to)=>links.push({from,to});
 for(const p of parts){
   const t=p.type,id=p.id,def=ext.get(p);
   if(!def){expanded.push(p);continue}
   ext.read(p,{},(ok,msg)=>{if(!ok)throw Error(msg)});
   if(t==='generator'){
     expanded.push({...p,type:p.wave===1?'square':'sine',waveIndex:p.wave,waveDelay:p.delay/100,byte:p.byte});
     continue;
   }
   if(['ntc','ldr','dmm'].includes(t)||t==='eload'&&p.style===1){
     const r=t==='ntc'?p.r25*Math.exp(p.beta*(1/(p.temp+273.15)-1/298.15)):t==='ldr'?p.r10*Math.pow(10/p.lux,p.gamma):t==='dmm'?p.rin:p.ohms;
     push(id,'resistor',r);continue;
   }
   if(t==='rtd'||t==='strain'){
     push(id,'resistor',p.r0*(1+(t==='rtd'?p.temp*p.alpha:p.strain*1e-6*p.gf)));continue;
   }
   if(ac&&!['pot','capESR','coilDCR','crystal'].includes(t))throw Error('扫频仅支持线性网络。含 '+id+'（'+def.name+'）时请用时域示波器。');
   const refs=def.ports.map((_,n)=>{
     const name=id+'$p'+n;push(name,'junction');changed.set(id+':'+n,name+':0');return name+':0';
   });
   let count=0;
   const edges=[];
   const nodes=(a,b,attrs={})=>{
     const k=count++?id+'$b'+count:id;
     edges.push([a,b,k]);push(k,'resistor',1e11,attrs);connect(k+':0',refs[a]);connect(k+':1',refs[b]);return k;
   };
   const res=(a,b,r)=>nodes(a,b,{value:r});
   const ctrl=(a,b,inputs,fn)=>nodes(a,b,{behavior:{refs:inputs.map(i=>refs[i]),fn,owner:id}});
   const main=(pins,fn)=>ctrl(0,1,pins,fn);
   const saved=previous?.readings?.[id];
   const context={get:()=>({}),latch:saved?.latch??false};
   labels.set(id,{refs,context,edges});
   if(def.block){
     const vs=def.ports.length-1,ins=def.ports.slice(2,vs).map((_,j)=>2+j),digital=def.block==='logic';
     const stored=['srlatch','dlatch','tff','jkff','divider','monostable','delaybuf','trackhold','peakdet','rmsdc','slewamp'].includes(t);
     let clock=!!saved?.clock,count=saved?.ticks||0,elapsed=saved?.elapsed||0,acc=saved?.acc||0;
     const target=(u,a=0,b=0,c=0)=>{
       if(u<.05)return 0;
       const A=a>=u/2,B=b>=u/2,C=c>=u/2;
       if(stored)return digital?(context.latch?u:0):+context.latch;
       switch(t){
        case 'diffamp':return (a-b)*p.gain;
        case 'instramp':return (a-b)*p.gain+c;
        case 'adder':return p.ga*a+p.gb*b;
        case 'precisionrect':return Math.abs(a-b)*p.gain;
        case 'windowcmp':return a>=b&&a<=c?u:0;
        case 'limiter':return clamp(a,p.low,p.high);
        case 'multiply':return a*b/p.scale;
        case 'isobuffer':return a+p.bias;
        case 'odbuf':return A?null:0;
        case 'tristate':return B?(A?u:0):null;
        case 'mux2':return (C?B:A)?u:0;
        case 'majority':return (+A + +B + +C)>=2?u:0;
        case 'parity':return A^B^C?u:0;
       }
       throw Error('未实现的信号模块 '+t);
     };
     const drive=(v,u,...x)=>{
       const y=target(u,...x);
       if(y===null||u<.05)return 0;
       return (v-clamp(y,0,u))/p.ro;
     };
     main([vs,...ins],drive);
     ctrl(vs,1,[0,...ins],(u,v,...x)=>pos(-drive(v,u,...x)));
     res(vs,1,1e10);
     for(const k of ins)res(k,1,1e10);
     if(stored)context.next=w=>{
       const dt=context.dt||0,u=w[vs],a=w[2],b=w[3],c=w[4],prev=context.latch;
       if(u<.05){clock=false;count=elapsed=acc=0;return digital?false:0}
       const A=a>=u/2,B=b>=u/2,C=c>=u/2;
       const rising=high=>{const hit=!clock&&high;clock=high;return hit};
       switch(t){
         case 'srlatch':return B?false:(A||prev);
         case 'dlatch':return B?A:prev;
         case 'tff':return rising(B)&&A?!prev:prev;
         case 'jkff':return rising(C)?(A&&B?!prev:A?true:B?false:prev):prev;
         case 'divider':{
           const edge=rising(A);
           if(B){count=0;return false}
           if(edge&&++count>=p.half){count=0;return !prev}
           return prev;
         }
         case 'monostable':{
           const edge=rising(A);
           elapsed=B?0:edge?p.width:Math.max(0,elapsed-dt);
           return elapsed>p.width*1e-10;
         }
         case 'delaybuf':
           if(A===prev){elapsed=0;return prev}
           elapsed+=dt;
           if(elapsed>=p.delay*(1-1e-10)){elapsed=0;return A}
           return prev;
         case 'trackhold':return clamp(B?a:+prev-p.droop*dt,0,u);
         case 'peakdet':return B?0:clamp(Math.max(a,+prev*Math.exp(-dt/p.tau)),0,u);
         case 'rmsdc':
           acc+=(a*a-acc)*(-Math.expm1(-dt/p.tau));
           return clamp(Math.sqrt(Math.max(0,acc)),0,u);
         case 'slewamp':return clamp(+prev+clamp(a-prev,-dt*p.slew,dt*p.slew),0,u);
       }
     };
     context.get=w=>{
       const u=w[vs],y=target(u,...ins.map(i=>w[i]));
       const region=u<.05?'未供电':y===null?'输出高阻':digital||t==='windowcmp'?(y>u*.5?'高电平':'低电平'):y>u?'上限幅':y<0?'下限幅':stored?'动态跟踪':'有效区间';
       return {vin:u,control:w[2],region,latch:context.latch,clock,ticks:count,elapsed,acc};
     };
     continue;
   }
   if(t==='battery'||t==='thermocouple'){
     const emf=t==='battery'?p.emf:(p.hot-p.cold)*p.slope*1e-6;
     main([],v=>(v-emf)/p.rs);
     context.get=w=>({emf,region:w[0]<emf?'向外供电':'开路或吸收电流'});continue;
   }
   if(t==='photodiode'){
     const iph=p.light*p.resp;
     main([],v=>pos(v-.55)/5-iph-p.dark*clamp(-v/.1,0,1));
     context.get=w=>({photo:iph,region:w[0]<0?'反向偏置':w[0]>.55?'正向导通':'光伏区'});continue;
   }
   if(t==='idealdiode'||t==='shuntref'){
     main([],t==='idealdiode'?v=>pos(v)/p.rs:v=>pos(v-p.ref)/p.rz-pos(-v-.7));
     context.get=w=>({region:w[0]>(p.ref||0)?(t==='idealdiode'?'正向导通':'并联稳压'):'未进入导通区'});continue;
   }
   if(['capESR','coilDCR','crystal','motor'].includes(t)){
     // Preserve port 0-1 for probes and AC output, and keep internal state under private branch IDs.
     res(0,1,1e14);
     const mid=()=>{const i=refs.length,key=id+'$n'+i;push(key,'junction');refs.push(key+':0');return i};
     const store=(a,b,type,value,key)=>{
       const k=nodes(a,b,{type,value});if(Number.isFinite(saved?.[key]))initial.set(k,saved[key]);
       return k;
     };
     const m=mid();
     if(t==='capESR'){
       res(0,m,p.esr);const c=store(m,1,'capacitor',p.cap,'uc');
       context.get=(_,r)=>({uc:r[c].v,loss:r[c].i**2*p.esr});
     }else if(t==='crystal'){
       const q=mid();
       res(0,m,p.rm);const l=store(m,q,'inductor',p.lm,'il'),c=store(q,1,'capacitor',p.cm,'uc'),c0=store(0,1,'capacitor',p.c0,'u0');
       context.get=(_,r)=>({uc:r[c].v,il:r[l].i,u0:r[c0].v,fs:1/(2*Math.PI*Math.sqrt(p.lm*p.cm))});
     }else{
       const motor=t==='motor',rs=motor?p.ohms:p.dcr,emf=motor?p.rpm*p.ke*.001:0;
       if(motor)ctrl(0,m,[],v=>(v-emf)/rs);else res(0,m,rs);
       const l=store(m,1,'inductor',p.ind,'il');
       context.get=(_,r)=>({il:r[l].i,loss:r[l].i**2*rs,emf:motor?emf:undefined});
     }
     continue;
   }
   if(t==='loadsw'||t==='efuse'||t==='leddriver'){
     const lamp=t==='leddriver',en=t==='loadsw';
     res(0,1,1e12);
     const through=ctrl(2,0,en?[3,1]:[],(v,e,g)=>en?(e-g>=p.th?v/p.rs:0):lamp?p.iset*clamp(v/p.drop,0,1):clamp(v/p.rs,0,p.limit));
     if(!en)expanded.at(-1).behavior.limit={s:1,offset:0,rs:lamp?p.drop/p.iset:p.rs};
     if(en)res(3,1,1e10);
     context.get=(w,r)=>({vin:w[2],input:r[through].i,control:en?w[3]:undefined,
       region:en?(w[3]>=p.th?'已使能':'关断'):lamp?(w[2]-w[0]>=p.drop?'恒流':'压差不足'):r[through].i>=.99999*p.limit?'正在限流':w[2]<w[0]?'反向阻断':'正常导通'});
     continue;
   }
   if(t==='supervisor'){
     let elapsed=saved?.elapsed??0;
     main([2],(v,u)=>(v-(context.latch?pos(u):0))/p.ro);
     const sensor=ctrl(2,1,[0],(u,v)=>context.latch?pos(u-v)/p.ro:0);
     res(2,1,1e10);
     context.next=w=>{
       if(w[2]<p.th-(context.latch?p.hyst:0)){elapsed=0;return false}
       elapsed+=context.dt;
       return context.latch||elapsed+1e-14>=p.wait;
     };
     context.get=(w,r)=>({vin:w[2],input:r[sensor].i,latch:context.latch,elapsed,region:context.latch?'电源就绪':w[2]<p.th?'欠压复位':'等待释放'});
     continue;
   }
   if(t==='chargepump'||t==='buckboost'){
     const inv=t==='chargepump';
     const target=u=>inv?-pos(u):Math.min(p.set,pos(u)*p.maxRatio);
     const current=(v,u)=>(v-target(u))/(inv?p.ro:.05);
     main([2],current);
     const k=ctrl(2,1,[0],(u,v)=>inv?pos(current(v,u))+p.iq*clamp(u/.1,0,1):
       pos(-current(v,u))*pos(v)/Math.max(.1,u)*100/p.eta);
     context.get=(w,r)=>({vin:w[2],input:r[k].i,region:inv?'反相输出':target(w[2])<p.set?'升压倍率受限':w[2]>p.set?'降压':'升压'});
     continue;
   }
   if(t==='vcsink'){
     const desired=u=>clamp(u*p.gm,0,p.limit);
     main([2],(v,u)=>desired(u)*clamp(v/p.drop,0,1));
     expanded.at(-1).behavior.limit={s:1,offset:0,ratio:u=>p.drop/Math.max(1e-12,desired(u))};
     res(2,1,1e10);context.get=w=>({control:w[2],region:w[0]<p.drop?'压差不足':w[2]*p.gm>=p.limit?'限流':'压控电流'});
     continue;
   }
   if(t==='hall'||t==='pressure'){
     const target=u=>t==='hall'?clamp(u*.5+p.field*p.sens*.001,0,pos(u)):pos(u)*(.1+.8*clamp(p.pressure/p.full,0,1));
     main([2],(v,u)=>(v-target(u))/p.ro);
     const k=ctrl(2,1,[0],(u,v)=>pos(target(u)-v)/p.ro);
     context.get=(w,r)=>({vin:w[2],input:r[k].i,region:t==='pressure'&&p.pressure>p.full?'超量程':target(w[2])===0||target(w[2])===w[2]?'限幅':'正常转换'});continue;
   }
   if(t==='scr'||t==='triac'){
     const both=t==='triac',trigger=g=>(both?Math.abs(g):g)>=p.vgt;
     const amp=v=>both?Math.abs(v):v;
     const on=v=>amp(v)>p.knee;
     const law=v=>Math.sign(v)*pos(amp(v)-p.knee)/p.rs;
     let sign=saved?.sign||0;
     main([],v=>context.latch?law(v):0);res(2,1,1e8);
     context.next=w=>{
       const keep=context.latch&&sign===Math.sign(w[0])&&Math.abs(law(w[0]))>=p.ih;
       sign=Math.sign(w[0]);return keep||trigger(w[2])&&on(w[0]);
     };
     context.get=w=>({sign,control:w[2],latch:context.latch,region:context.latch?'已触发':'截止'});continue;
   }
   if(t==='ssr'||t==='aswitch'){
     const led=t==='ssr',drive=v=>pos(v-p.vf)/4,active=v=>led?drive(v)>=p.imin:v>=p.th;
     main([2,3],(v,a,b)=>active(a-b)?v/p.rs:0);
     if(led)ctrl(2,3,[],drive);else res(2,3,1e10);
     context.get=w=>({control:w[2]-w[3],drive:led?drive(w[2]-w[3]):undefined,region:active(w[2]-w[3])?'导通':'断开'});continue;
   }
   if(t==='canphy'){
     res(0,1,1e11);
     const active=(tx,u)=>u>.05&&tx<u*.5;
     const branch=sgn=>(v,tx,u)=>{
       const on=active(tx,u);
       return (v-(u+(on?sgn*Math.min(pos(u),p.swing):0))/2)/(on?p.ro:40000);
     };
     const h=branch(1),l=branch(-1);
     ctrl(0,3,[2,4],h);ctrl(1,3,[2,4],l);res(2,3,1e10);
     const k=ctrl(4,3,[0,1,2],(u,a,b,tx)=>pos(-h(a,tx,u))+pos(-l(b,tx,u)));
     context.get=(w,r)=>({vin:w[4]-w[3],input:r[k].i,control:w[2]-w[3],region:active(w[2]-w[3],w[4]-w[3])?'显性':'隐性'});continue;
   }
   if(t==='isolator'||t==='difsense'||t==='pwmcmp'){
     const measure=t==='difsense',iso=t==='isolator';
     const target=(u,a,b)=>measure?clamp((a-b)*p.gain+p.bias,0,pos(u)):((iso?a-b>=p.th:a>b)?pos(u):0);
     main([4,2,3],(v,u,a,b)=>(v-target(u,a,b))/p.ro);
     const k=ctrl(4,1,[0,2,3],(u,v,a,b)=>pos(target(u,a,b)-v)/p.ro);
     res(2,3,measure?p.shunt:1e10);res(4,1,1e10);
     context.get=(w,r)=>({vin:w[4],input:r[k].i,control:w[2]-w[3],sense:measure?(w[2]-w[3])/p.shunt:undefined,region:measure?'差分取样':w[0]>w[4]*.5?'高电平':'低电平'});continue;
   }
   if(t==='relay'){
     // NO–COM is the primary scope channel. The winding is an independent series RL.
     const contact=on=>v=>v/(on===context.latch?p.rs:1e11);
     main([],contact(true));ctrl(4,1,[],contact(false));
     const mid=id+'$w';push(mid,'junction');refs.push(mid+':0');
     const coil=nodes(5,3,{type:'inductor',value:p.ind});res(2,5,p.ohms);
     if(saved)initial.set(coil,saved.coil);
     context.next=w=>Math.abs(w[2]-w[5])>=(context.latch?p.release:p.pick);
     context.get=(w,r)=>({coil:r[coil].i,control:w[2]-w[3],latch:context.latch,
       region:context.latch?'吸合 · COM 接 NO':'释放 · COM 接 NC'});
     continue;
   }
   if(t==='fanctl'){
     // 22 ohm output stage, 8 mA active budget at 3.3 V. Program decisions
     // are sampled once per accepted time step; iteration is not a new sample.
     const value=(u,a)=>ext.thermostat(p,u,a,context.latch);
     main([3],(v,u)=>(v-(context.latch?pos(u):0))/22);
     res(2,1,1e10);res(3,1,412.5);
     const k=ctrl(3,1,[0],(u,v)=>context.latch?pos(u-v)/22:0);
     context.next=w=>value(w[3],w[2]).on;
     context.get=(w,r)=>{
       const s=value(w[3],w[2]);
       return {vin:w[3],input:r[k].i+w[3]/412.5,control:w[2],code:s.code,hi:s.hi,lo:s.lo,fault:s.fault,latch:context.latch,region:s.reason+' · ADC '+s.code};
     };
     continue;
   }
   if(t==='fuse'||t==='pptc'){
     const reset=t==='pptc';
     let heat=saved?.heat??0;
     const R=()=>context.latch?(reset?p.rhot:1e11):p.rcold;
     main([],v=>v/R());
     context.next=w=>{
       if(context.latch&&!reset)return true;
       const relative=w[0]**2/(R()*p.rcold*p.hold**2);
       heat+=(relative-heat)*(-Math.expm1(-context.dt/p.tau));
       if(!reset&&heat>=1)heat=1;
       return context.latch?heat>.2:heat>=1;
     };
     context.get=()=>({heat,latch:context.latch,region:context.latch?(reset?'高阻保护':'已熔断'):'导通'});
     continue;
   }
   if(t==='dac'){
     const f=p.code/256;
     main([2],(v,u)=>(v-f*pos(u))/p.ro);
     ctrl(2,1,[0],(u,v)=>f*pos((f*pos(u)-v)/p.ro));
     res(2,1,1e10);
     context.get=w=>({vin:w[2],region:'码值 '+p.code+' / 255'});
     continue;
   }
   if(t==='pot'){
     res(0,1,1e15);
     const k=res(0,2,p.ohms*(1-p.tap/100)+.001);res(2,1,p.ohms*p.tap/100+.001);
     context.get=(v,r)=>({i:r[k].i});continue;
   }
   if(t==='zener'||t==='tvs'||t==='schottky'){
     main([],v=>t==='schottky'?pos(v-p.vf)/p.rs:pos(v-.7)-pos(-v-p.vz)/p.rz);continue;
   }
   if(t==='eload'){main([],v=>p.iset*clamp(v/p.minv,0,1));expanded.at(-1).behavior.limit={s:1,offset:0,rs:p.minv/Math.max(p.iset,1e-12)};continue}
   if(t==='npn'||t==='pnp'||t==='darlington'||t==='opto'){
     const led=t==='opto',s=t==='pnp'?-1:1,drop=led?p.vf:p.vbe,rg=led?1:8;
     const ib=v=>s*pos(s*v-drop)/rg,ratio=led?p.ctr*.01:p.beta,offset=led?.2:p.vsat;
     const available=v=>ratio*s*ib(v);
     main(led?[2,3]:[2],(v,b,e=0)=>s*Math.min(available(b-e),pos(s*v-offset)/.15));
     expanded.at(-1).behavior.limit={s,offset,rs:.15};
     ctrl(2,led?3:1,[],ib);
     context.get=v=>{const be=v[2]-(led?v[3]:0);return {control:be,drive:ib(be),region:available(be)<=1e-9?'截止':s*v[0]-.15*available(be)<=offset+1e-6?'饱和':'放大'}};
     continue;
   }
   if(t==='igbt'){
     main([2],(v,g)=>g>=p.th?pos(v-p.knee)/p.rs:0);res(2,1,1e12);
     context.get=v=>({control:v[2],region:v[2]>=p.th?'栅极已开启':'截止'});continue;
   }
   if(['ldo','buck','boost','fbreg'].includes(t)){
     const linear=t==='ldo'||t==='fbreg',feedback=t==='fbreg',up=t==='boost',switching=!linear;
     const pins=feedback?[2,3]:[2];
     function target(u,fb,seed){
       if(feedback)return seed?1000*(p.ref-fb):clamp(1000*(p.ref-fb),0,pos(u-p.drop));
       if(linear)return clamp(u-p.drop,0,p.set);
       u=pos(u);return up?clamp(p.set,u,u/(1-p.dmax/100)):Math.min(p.set,p.dmax/100*u);
     }
     const out=(v,u,f,seed)=>{const wanted=target(u,f,seed);return (v-wanted)/.05};
     main(pins,(v,u,f)=>out(v,u,f,feedback&&context.seed));context.seed=feedback;
     // Input supplies load current from the output relation. No reverse power transfer.
     ctrl(2,1,feedback?[0,3]:[0],(u,v,f)=>{
       const delivered=pos(-out(v,u,f,feedback&&context.seed));
       return linear?delivered+(p.iq||0)*clamp(u/.1,0,1):pos(v)*delivered/(Math.max(.1,u)*p.eta*.01);
     });
     if(feedback)res(3,1,1e10);
     context.get=(v,r)=>({vin:v[2],input:r[id+'$b2'].i,feedback:feedback?v[3]:undefined,
       duty:switching&&v[2]>.001?clamp(up?1-v[2]/Math.max(.001,target(v[2])):target(v[2])/v[2],0,.99):undefined});
     continue;
   }
   if(t==='adc'||t==='dff'){
     const isADC=t==='adc',steps=isADC?2**p.bits:2;
     context.latch=saved?.latch??0;let lastClock=saved?.clock??false;
     const fraction=()=>context.latch/(isADC?steps:1);
     main([4],(vo,s)=>(vo-pos(s)*fraction())/5);
     ctrl(4,1,[0],(s,vo)=>pos((pos(s)*fraction()-vo)/5));
     res(4,1,1e10);res(2,1,1e10);res(3,1,1e10);
     context.next=w=>{
       const u=w[4],clock=u>.05&&w[3]>=u/2,edge=p.edge?(lastClock&&!clock):(!lastClock&&clock);
       lastClock=clock;
       if(u<=.05)return 0;
       return edge?clamp(Math.floor(w[2]/u*steps),0,steps-1):context.latch;
     };
     context.get=w=>({vin:w[4],control:w[2],latch:context.latch,clock:lastClock,region:'码值 '+context.latch});
     continue;
   }
   const timer=t==='timer555',op=t==='opamp',cmp=t==='comparator',sch=t==='schmitt';
   const vs=timer?2:def.ports.length-1;
   const held=timer||sch;
   const stored=(v)=>{
     if(v[vs]<.1)return false;
     if(timer){
       if(v[6]<.7)return false;
       if(v[3]<v[7]/2)return true;
       if(v[4]>=v[7])return false;
     }else{
       if(v[2]>=v[vs]*p.high/100)return true;
       if(v[2]<=v[vs]*p.low/100)return false;
     }
     return context.latch;
   };
   const high=(a,b,u)=>{
      if(u<.05)return false;
      if(cmp)return a>b+p.vos;
      if(sch)return context.latch!==!!p.invert;
      if(timer)return context.latch;
      const A=a>=u*.5,B=b>=u*.5;
      switch(t){
       case 'not':return !A; case 'buf':return A;case 'and':return A&&B;
       case 'or':return A||B;case 'xor':return A!==B;case 'nand':return !(A&&B);
       case 'nor':return !(A||B);case 'xnor':return A===B;
      }
   };
   const inputs=timer?[]:vs===4?[2,3]:[2];
   const open=cmp&&p.style===1;
   context.seed=op;
   // Drive through output resistance. In the linear region an op-amp
   // contributes its differential transconductance directly to the matrix.
   const drive=(v,u,a,b)=>{
     if(op){const raw=p.gain*(a-b);return (v-(context.seed?raw:clamp(raw,0,pos(u))))/p.ro}
     const on=high(a,b,u);
     return on&&open?0:(v-(on?pos(u):0))/(timer?15:10);
   };
   main([vs,...inputs],drive);
   if(op)expanded.at(-1).behavior.clip={gain:p.gain,ro:p.ro};
   if(!open)ctrl(vs,1,[0,...inputs],(u,v,a,b)=>pos(-drive(v,u,a,b)));
   res(vs,1,1e10);
   for(const k of inputs)res(k,1,1e10);
   if(timer){
     res(2,7,5000);res(7,1,10000);res(2,6,1e5);
     res(3,1,1e10);res(4,1,1e10);
     ctrl(5,1,[],v=>context.latch?0:v/8);
   }
   if(held)context.next=stored;
   context.get=v=>({latch:context.latch,vin:v[vs],control:timer?v[4]:op||cmp?v[2]-v[3]:v[2],
       region:op?(v[0]<=.01?'低端限幅':v[0]>=v[vs]-.01?'高端限幅':'线性区'):open&&high(v[2],v[3],v[vs])?'高阻态':v[0]>=v[vs]/2?'高电平':'低电平'});
 }
 for(const w of wires)connect(changed.get(w.from)||w.from,changed.get(w.to)||w.to);
 for(const [id,{refs,context}] of labels){
   if(!context.seed&&!context.next)continue;
   state.push({id,refs,context});
 }
 const partsById=new Map(parts.map(p=>[p.id,p]));
 function adorn(r){
   for(const [id,{refs,context,edges}] of labels){
     const currents=Array(refs.length).fill(0);
     for(const [a,b,k] of edges){currents[a]+=r[k].i;currents[b]-=r[k].i}
     const ports=refs.map(ref=>r[ref.slice(0,-2)].v-r[id].b);
     const meta=context.get(ports,r);
     const count=ext.get(partsById.get(id)).ports.length;
     ports.length=count;currents.length=count;
     Object.assign(r[id],meta,{ports,currents,i:currents[0]});
   }
   for(const k of Object.keys(r))if(k.includes('$'))delete r[k];
 }
 return {parts:expanded,wires:links,state,initial,adorn};
}
// Each linearized port stamps I = g(Va−Vb) + Σ gm·(Vctl−Vb) + h.
function stamp(c,m){
  if(!c.taps)return;
  for(let j=0;j<c.taps.length;j++){
    const k=c.taps[j],gm=c.gains[j];
    m[c.a][k]+=gm;m[c.a][c.b]-=gm;
    m[c.b][k]-=gm;m[c.b][c.b]+=gm;
  }
}
function flux(c,x){
 let i=c.g*(x[c.a]-x[c.b])+c.h;
 if(c.taps)for(let j=0;j<c.taps.length;j++)i+=c.gains[j]*(x[c.taps[j]]-x[c.b]);
 return i;
}
function update(c,x,force=false){
 const v=[x[c.a]-x[c.b],...c.taps.map(k=>x[k]-x[c.b])];
 const fn=c.law,actual=fn(...v),estimated=flux(c,x);
 if(!Number.isFinite(actual))throw Error(c.owner+' 工作点异常，请检查参数');
 const leak=1e-11;
 if(!force&&Math.abs(actual+leak*v[0]-estimated)<=1e-10+2e-10*Math.abs(actual))return false;
 // A current-limited transistor may jump over the short saturation segment.
 // Try that segment before dropping straight from active operation to cutoff.
 const amp=c.behavior.clip;
 if(amp&&!force&&Math.abs(c.gains[1])<1e-6){
   // Coming off a rail, first try the closed-loop linear solution.
   // Otherwise a high-gain follower can alternate between both rails.
   const {gain,ro}=amp,u=v[1],want=gain*(v[2]-v[3]),prior=v[0]-ro*estimated;
   if(u>.01&&((prior>u*.5&&want<=0)||(prior<u*.5&&want>=u))){
      c.g=1/ro+leak;c.h=0;c.gains[0]=0;c.gains[1]=-gain/ro;c.gains[2]=gain/ro;return true;
   }
 }
 const sat=c.behavior.limit;
 // Include a numerical landing on the breakpoint (e.g. RL * ILIM == VIN).
 if(sat && sat.s*v[0]<=sat.offset+1e-6*Math.max(1,Math.abs(v[0])) && sat.s*estimated>1e-9 && Math.abs(c.g)<1){
   const rs=sat.ratio?sat.ratio(v[1]):sat.rs;
   c.g=1/rs+leak;c.h=-sat.s*sat.offset/rs;c.gains.fill(0);return true;
 }
 let h=actual;
 for(let k=0;k<v.length;k++){
   const now=v[k],eps=1e-6*Math.max(1,Math.abs(now));
   v[k]=now+eps;const a=fn(...v);v[k]=now-eps;const b=fn(...v);v[k]=now;
   // Avoid a spurious derivative across a discontinuous logic boundary.
   const dl=(actual-b)/eps,dr=(a-actual)/eps;
   const slope=k>0&&Math.abs(dl-dr)>1e5&&Math.min(Math.abs(dl),Math.abs(dr))<1e-6?0:(Math.abs(dl-dr)<1e-6*(1+Math.max(Math.abs(dl),Math.abs(dr)))?(dl+dr)*.5:(Math.abs(dl)<Math.abs(dr)?dl:dr));
   h-=now*slope;
   if(k===0)c.g=slope+leak;
   else c.gains[k-1]=slope;
 }
 c.h=h;return true;
}
function settle(states,x){
 let changed=false;
 for(const {context:ctx,nodes} of states){
   if(ctx.seed){ctx.seed=false;changed=true}
   if(ctx.next&&!ctx.checked){
     ctx.checked=true;
     const next=ctx.next(nodes.map(n=>x[n]-x[nodes[1]]));
     if(next!==ctx.latch){changed=true;ctx.latch=next}
   }
 }
 return changed;
}
globalThis.Macros={expand,stamp,flux,update,settle};
})();
