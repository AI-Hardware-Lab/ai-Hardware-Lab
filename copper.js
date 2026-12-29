/* Local two-layer layout, coordinates in millimetres. Pads use rectangles
   or circles. Tracks are capsules (round caps), including at elbows. */
(()=>{
'use strict';
const EPS=1e-7;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a,b)=>dist(a,b)<EPS;
const at=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const snap=(v,pitch=.25)=>Math.round(v/pitch)*pitch;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const rot=([x,y],r)=>[[x,y],[-y,x],[-x,-y],[y,-x]][(r+4)%4];
const target=(p,u)=>{const a=rot(u,p.r||0);return [a[0]+p.x,a[1]+p.y]};
function closest(p,a,b){
 const d=sub(b,a);
 return at(a,b,clamp(dot(sub(p,a),d)/(dot(d,d)||1),0,1));
}
const pointLine=(p,a,b)=>dist(p,closest(p,a,b));
function segment(a,b,c,d){
 const r=sub(b,a),s=sub(d,c),t=sub(c,a);
 const area=cross(r,s);
 if(Math.abs(area)>EPS){
   const x=cross(t,s)/area,y=cross(t,r)/area;
   if(x>=-EPS&&y>=-EPS&&x<=1+EPS&&y<=1+EPS)return 0;
 }
 return Math.min(pointLine(a,c,d),pointLine(b,c,d),pointLine(c,a,b),pointLine(d,a,b));
}
function box(x,y,w,h){
 return [x-w/2,y-h/2,x+w/2,y+h/2];
}
function apart(a,b){
 return Math.hypot(Math.max(a[0]-b[2],b[0]-a[2],0),Math.max(a[1]-b[3],b[1]-a[3],0));
}
function inside([x,y],[l,t,r,b],m=0){
 return x>=l-m&&x<=r+m&&y>=t-m&&y<=b+m;
}
function lineBox(a,b,rect){
 if(inside(a,rect)||inside(b,rect))return 0;
 const [l,t,r,d]=rect;
 const p=[l,t],q=[r,t],u=[l,d],v=[r,d];
 return Math.min(segment(a,b,p,q),segment(a,b,q,v),segment(a,b,v,u),segment(a,b,u,p));
}
const bounds=(a,b,r)=>[Math.min(a[0],b[0])-r,Math.min(a[1],b[1])-r,Math.max(a[0],b[0])+r,Math.max(a[1],b[1])+r];
const track=(a,b,width,layer=0)=>({a,b,r:width/2,layer,bounds:bounds(a,b,width/2)});
const disc=(pos,d,layer=2)=>track(pos,pos,d,layer);
const pad=(pos,w,h,layer=0)=>({a:pos,b:pos,r:0,layer,bounds:box(...pos,w,h),rect:true});
const common=(a,b)=>a.layer===2||b.layer===2||a.layer===b.layer;
function gap(a,b){
 if(a.rect&&b.rect)return apart(a.bounds,b.bounds);
 if(b.rect)return lineBox(a.a,a.b,b.bounds)-a.r;
 if(a.rect)return lineBox(b.a,b.b,a.bounds)-b.r;
 return segment(a.a,a.b,b.a,b.b)-a.r-b.r;
}
const touch=(a,b)=>common(a,b)&&apart(a.bounds,b.bounds)<EPS&&gap(a,b)<EPS;
const length=pts=>pts.slice(1).reduce((s,p,j)=>s+dist(p,pts[j]),0);
function area(pts){
 let s=0;
 for(let j=0;j<pts.length;j++)s+=cross(pts[j],pts[(j+1)%pts.length]);
 return Math.abs(s)/2;
}
function path(pts){
 const out=[];
 for(const p of pts){
   if(out.length&&same(out.at(-1),p))continue;
   if(out.length>=2){
      const u=sub(out.at(-1),out.at(-2)),v=sub(p,out.at(-1));
      if(Math.abs(cross(u,v))<EPS&&dot(u,v)>0)out.pop();
   }
   out.push(p);
 }
 return out;
}
function elbow(a,b,mode=0){
 const [dx,dy]=sub(b,a);
 const z=Math.min(Math.abs(dx),Math.abs(dy));
 const x=z*Math.sign(dx),y=z*Math.sign(dy);
 return path([a,mode===0?[b[0]-x,b[1]-y]:mode===1?[a[0]+x,a[1]+y]:mode===2?[b[0],a[1]]:[a[0],b[1]],b]);
}
globalThis.LabCopper={EPS,dist,same,at,clamp,snap,dot,sub,cross,rot,target,closest,pointLine,segment,box,apart,inside,lineBox,bounds,track,disc,pad,common,gap,touch,length,area,path,elbow};
})();
