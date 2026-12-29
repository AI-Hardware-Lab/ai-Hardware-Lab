/* Editor transactions. Only committed copper is persisted. A point on the
   screen becomes a model coordinate, independent of pan, zoom and DPI. */
(()=>{
'use strict';
const B=LabLayout,T=LabBoard,C=LabCopper;
const {copy}=B,{closest,clamp,dist,inside,same,snap,path,elbow}=C;
const segmentCount=s=>s.lines.reduce((n,l)=>n+l.pts.length-1,0);
function target(a,p,layer,radius=.28,net=''){
 const sort=(x,y)=>x.rank-y.rank||x.offset-y.offset;
 const found=[];
 for(const sh of a.shapes){
    if(sh.kind==='line'&&sh.layer!==layer)continue;
    const pos=sh.kind==='line'?closest(p,sh.a,sh.b):sh.a;
    const delta=dist(p,pos),edge=sh.rect?C.apart(sh.bounds,[...p,...p]):delta-sh.r;
    if(edge>radius+C.EPS)continue;
    const rank=(net&&sh.net!==net?4:0)+(sh.kind==='line'?2:0)+(sh.kind==='pad'&&layer===1&&sh.layer!==2?1:0);
    found.push({shape:sh,net:sh.net,p:pos,key:sh.key,layer:sh.layer,rank,offset:delta});
 }
 return found.sort(sort)[0]||null;
}
function footprint(a,p,extra=.15){
 const body=a.bodies.find(t=>inside(p,t.bounds,extra));
 return body?'c.'+body.id:'';
}
function replacePart(d,s,id,pose,follow=true){
 const item=d.by[id];if(!item||item.lock)return 0;
 const before=item.pins.map(m=>({net:m.net,key:m.key,p:B.pin(d,s,m.key)}));
 s.parts[id]=B.legal(d,item,pose);
 let count=0;
 if(follow){
    for(const line of s.lines){
       for(const k of [0,line.pts.length-1]){
          const t=before.find(m=>m.net===line.net&&same(m.p,line.pts[k]));
          if(!t||line.layer&&!d.pins[t.key].drill)continue;
          line.pts[k]=B.pin(d,s,t.key);count++;
       }
       line.pts=path(line.pts);
    }
    s.lines=s.lines.filter(l=>l.pts.length>1);
 }
 return count;
}
const snapPoint=(d,p,pitch)=>[clamp(snap(p[0],pitch),0,d.w),clamp(snap(p[1],pitch),0,d.h)];
const dots=pts=>pts.map(t=>t.map(B.rounded));
function preview(a,net,layer,width,pts){
 const errors=new Set();
 for(let i=1;i<pts.length;i++){
    const sh=C.track(pts[i-1],pts[i],width,layer);
    const [l,t,r,b]=sh.bounds;
    if(l<B.edge||t<B.edge||r>a.d.w-B.edge||b>a.d.h-B.edge)errors.add('板边');
    for(const q of a.shapes){
       if(q.net===net||!C.common(q,sh)||C.apart(sh.bounds,q.bounds)>B.clearance)continue;
       if(C.gap(q,sh)<B.clearance-C.EPS)errors.add(q.net);
    }
 }
 return [...errors];
}
class Session{
 constructor(m){
    this.m=m;this.d=m.d;this.row=m.row;
    this.undo=[];this.redo=[];this.ver=0;this.mode='wire';this.layer=0;this.width=0;this.angle=0;
    this.grid=.25;this.follow=true;this.rats=true;this.labels=true;this.pour=true;
    this.hover=null;this.draft=null;this.place='';this.pick='';this.net='';
    this.overlay=null;this.measure=[];this.viaNext=false;this.note='';this.calc();
 }
 get s(){return this.row.s}
 get bend(){return ['直 → 斜','斜 → 直','横 → 竖','竖 → 横'][this.angle]}
 get widthNow(){
    if(this.width)return this.width;
    const n=this.draft?.net||this.net;
    if(this.d.id===1&&this.draft?.source?.startsWith('p.U1.')&&n!=='GND')return .25;
    if(this.d.id===2&&n==='GND')return 1.2;
    return this.d.nets[n]?.width||.4;
 }
 calc(){
    this.z=T.evaluate(this.d,this.s);this.a=this.z.a;
 }
 status(message,ok=false){this.note=message;return ok}
 cancel(full=false){
    this.draft=null;this.place='';this.viaNext=false;this.hover=null;this.overlay=null;
    if(full){this.pick='';this.net='';this.measure=[]}
    this.note='';
 }
 tool(mode){
    this.cancel();this.mode=mode;
    if(mode==='meter')this.measure=[];
 }
 commit(next,label){
    if(next.vias.length>B.maxVia||next.lines.length>B.maxLines||segmentCount(next)>B.maxSegments||next.lines.some(l=>l.pts.length>64)){
       return this.status('当前板达到编辑上限，请减少折点、重复走线或过孔。');
    }
    const clean=B.clean(this.d,next);
    if(JSON.stringify(clean)===JSON.stringify(this.s))return this.status('位置与原稿相同。');
    this.undo.push(this.s);if(this.undo.length>60)this.undo.shift();
    this.redo=[];this.row.s=clean;this.row.checked=false;this.ver++;
    this.cancel();this.pick='';this.calc();return this.status(label,true);
 }
 history(undo=true){
    const stack=undo?this.undo:this.redo,other=undo?this.redo:this.undo;
    this.cancel(true);
    if(!stack.length)return this.status(undo?'没有可撤销的更改。':'没有可恢复的更改。');
    other.push(this.s);this.row.s=stack.pop();this.ver++;this.row.checked=false;this.calc();
    return this.status(undo?'已撤销。':'已重做。',true);
 }
 choose(key){
    this.cancel();this.pick=key;
    if(!key){this.net='';return}
    const shape=this.a.byKey.get(key)?.[0];
    this.net=shape?.net||'';
    if(shape?.kind==='line')this.layer=shape.layer;
 }
 chooseNet(net){
    this.cancel(true);this.net=this.d.nets[net]?net:'';
 }
 remove(key=this.pick){
    const [type,n]=key.split('.'),j=+n,s=copy(this.s);
    if(type==='w'&&s.lines[j])s.lines.splice(j,1);
    else if(type==='v'&&s.vias[j])s.vias.splice(j,1);
    else return this.status('选中一根走线或一个过孔后再删除。器件保留在网表里。');
    return this.commit(s,type==='w'?'已删除这根走线。':'已删除这个过孔。');
 }
 resize(width){
    const [type,n]=this.pick.split('.'),s=copy(this.s);
    if(type!=='w'||!s.lines[n]||!B.widths.includes(width))return false;
    s.lines[n].width=width;
    const ok=this.commit(s,'这根走线已改为 '+width+' mm。');
    if(ok)this.pick='w.'+n;
    return ok;
 }
 clearNet(){
    if(!this.net)return false;
    const s=copy(this.s);s.lines=s.lines.filter(l=>l.net!==this.net);s.vias=s.vias.filter(v=>v.net!==this.net);
    return this.commit(s,'已撤掉 '+this.net+' 的走线和过孔。');
 }
 move(id,p,rotate=false){
    const q=this.d.by[id];if(!q||q.lock)return this.status('端子已固定在板边。');
    const s=copy(this.s),a=s.parts[id],[x,y]=p||[a.x,a.y];
    const n=replacePart(this.d,s,id,{x,y,r:(a.r+(rotate?1:0))%4},this.follow);
    const ok=this.commit(s,(rotate?'已旋转 ':'已移动 ')+id+(n?'，跟随了 '+n+' 个线端。':'。')+'请检查分支和间距。');
    this.pick='c.'+id;this.place='';this.net='';
    return ok;
 }
 setLayer(j){
    if(this.draft&&j!==this.layer){
       this.viaNext=true;return this.status('布线中换层需要过孔。点空白处放一个过孔，或接到已有通孔。');
    }
    this.layer=j;this.hover=null;this.viaNext=false;this.note='';
 }
 setPour(field){
    if(!['plane','slot'].includes(field)||field==='slot'&&!this.d.slot)return false;
    const s=copy(this.s);s[field]=!s[field];this.pour=true;
    return this.commit(s,field==='slot'?(s.slot?'已挖去局部参考铜。':'已补上参考铜。'):(s.plane?'已重新铺设底层 GND。':'已移除底层铺铜。'));
 }
 locate(p,touch=false,forceGrid=false){
    const key=footprint(this.a,p),near=target(this.a,p,this.layer,touch?.46:.24,this.draft?.net);
    let pos=snapPoint(this.d,p,this.grid);
    const hit=forceGrid||this.mode==='move'||this.viaNext?null:near;
    if(hit)pos=hit.p;
    return {p:pos,hit,key,raw:p};
 }
 keyPoint(key){
    const sh=this.a.byKey.get(key)?.[0];if(!sh)return;
    return {hit:{shape:sh,key,net:sh.net,layer:sh.layer,p:sh.a},p:sh.a,key:sh.part?'c.'+sh.part:'',raw:sh.a};
 }
 begin(hit){
    if(!hit)return this.status('从焊盘、过孔或现有走线上起笔。');
    this.cancel();this.mode='wire';this.pick=hit.key;
    if(hit.layer!==2)this.layer=hit.layer;
    this.net=hit.net;this.draft={source:hit.key,net:hit.net,pts:[hit.p],stops:[]};
    this.note='正在布 '+hit.net+'。点空白处折弯，点同网络焊盘或走线完成。';
    return true;
 }
 trace(p){
    if(!this.draft)return [];
    const pts=this.draft.pts;
    return p?path([...pts,...elbow(pts.at(-1),p,this.angle).slice(1)]):pts;
 }
 stepBack(){
    if(!this.draft)return this.history();
    if(!this.draft.stops.length){this.cancel(true);return this.status('已取消起笔。',true)}
    this.draft.pts=this.draft.stops.pop();this.viaNext=false;return this.status('已回退一个折点。',true);
 }
 drill(p){
    const draft=this.draft,net=draft?.net||this.net;
    if(!net)return this.status('先从焊盘起笔，或先在网络表选择网络。');
    const sh=C.disc(p,B.diameter);
    for(const t of this.a.shapes){
       if(t.kind==='line'&&t.net===net)continue;
       if(C.apart(t.bounds,sh.bounds)>B.clearance)continue;
       if(C.gap(t,sh)<(t.net===net?C.EPS:B.clearance-C.EPS)){
          return this.status('过孔太靠近 '+B.keyName(t)+'。请移到焊盘外的空白处。');
       }
    }
    const s=copy(this.s),width=this.widthNow,layer=this.layer;
    const pts=this.trace(p);
    if(pts.length>1)s.lines.push({net,width,layer,pts:dots(pts)});
    s.vias.push({net,p});
    if(!this.commit(s,'已放置 '+net+' 过孔。'))return false;
    this.pick='v.'+(s.vias.length-1);this.net=net;
    const via=this.a.vias.at(-1);
    if(draft&&net==='GND'&&this.a.plane?.viaRefs.get(via.i)?.has(this.a.plane.ref)){
       return this.status('此过孔已接入主地面，地线完成。',true);
    }
    if(draft){
       this.layer=1-layer;this.begin(this.keyPoint(this.pick).hit);
       this.note='已转到'+(this.layer?'底':'顶')+'层。继续走线，或结束在过孔上。';
    }
    return true;
 }
 finish(p,hit){
    if(!this.draft)return false;
    const net=this.draft.net,pts=this.trace(p);
    if(pts.length<2){this.cancel(true);return this.status('已结束，原有铜线保留。',true)}
    const s=copy(this.s),width=this.widthNow;
    s.lines.push({net,width,layer:this.layer,pts:dots(pts)});
    const err=preview(this.a,net,this.layer,width,pts);
    const ok=this.commit(s,err.length?'已绘制，检查与 '+err.join('、')+' 的间距。':'已绘制 '+net+' · '+Number(C.length(pts).toFixed(2))+' mm。');
    if(ok){
       this.pick='w.'+(s.lines.length-1);
       if(hit?.layer===2&&this.mode==='wire'&&hit.shape?.kind==='via')this.note+='可从这个过孔继续。';
    }
    return ok;
 }
 click(h){
    if(!h)return;
    const {p,hit,key}=h;
    if(this.mode==='meter'){
       if(this.measure.length>1)this.measure=[];
       this.measure.push(p);this.note=this.measure.length===1?'请点第二个测量点。':'已测量两点中心距。再点一次可重新测量。';
       return true;
    }
    if(this.mode==='move'){
       if(this.place)return this.move(this.place,p);
       const id=key.slice(2);
       if(!id||this.d.by[id]?.lock){this.cancel(true);return this.status(id?'端子已固定。':'选择一个可移动的器件。')}
       this.choose(key);this.place=id;return this.status('再点一次放置 '+id+'，或直接拖动器件。',true);
    }
    if(this.mode==='pick'){this.choose(hit?.key||key);return true}
    if(this.viaNext)return this.drill(p);
    if(!this.draft){
       if(!hit&&key){this.choose(key);return this.status('已选择 '+key.slice(2)+'。点焊盘起笔，或选择移动。',true)}
       if(!hit){this.cancel(true);return this.status('点焊盘或已有铜线开始。')}
       return this.begin(hit);
    }
    if(hit){
       if(hit.layer!==2&&hit.layer!==this.layer)return this.status('表贴焊盘在顶层。先经过过孔返回顶层。');
       if(hit.net!==this.draft.net)return this.status('这里是 '+hit.net+'。当前线属于 '+this.draft.net+'，请选择同网络终点。');
       if(same(p,this.draft.pts[0])){this.cancel(true);return this.status('已经取消了这一笔。',true)}
       return this.finish(p,hit);
    }
    if(same(p,this.draft.pts.at(-1)))return this.finish();
    const pts=this.trace(p);
    if(pts.length>=63||this.draft.stops.length>=50)return this.status('折点较多。请先收线，再从线端接着画。');
    this.draft.stops.push(this.draft.pts);this.draft.pts=pts;
    return this.status('已放置折点。继续点同网络终点，或在这里结束。',true);
 }
}
globalThis.LabRouter={Session,target,footprint,snapPoint,preview,replacePart,segmentCount};
})();
