'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {modes}=require('../lab-next/chapter1/models.js');
const lessons=require('../lab-next/chapter1/lessons.js');
const pack=require('../lab-next/chapter1/pack.cjs');
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);
const get=(i,m,x,y)=>modes[i][m].calc(x,y).traces.map(t=>t[3]);
test('chapter 1 · seven lessons, distinct attainable evidence pairs and bounded data',()=>{
  assert.equal(lessons.length,7);
  assert.deepEqual(modes.map(x=>x.length),[2,3,3,1,2,2,3]);
  lessons.forEach((l,i)=>{
    assert.ok(l.uses.length>=3);
    assert.notDeepEqual(l.task[4],l.task[5]);
    for(const [m,x,y] of l.task.slice(4,6)){
      const v=modes[i][m];
      for(const [ctrl,input] of [[v.x,x],[v.y,y]]){
        if(!ctrl){assert.equal(input,undefined);continue}
        assert.ok(ctrl.min<=input&&input<=ctrl.max);
        const n=(input-ctrl.min)/ctrl.step;
        near(n,Math.round(n));
      }
    }
    for(const q of [l.pick,l.test])assert.ok(q[1][q[2]]&&q[3]);
    for(const v of modes[i]){
      for(const y of v.y?[v.y.min,v.y.start,v.y.max]:[undefined]){
        const n=Math.round((v.x.max-v.x.min)/v.x.step);
        for(let j=0;j<=n;j++){
          const r=v.calc(v.x.min+j*v.x.step,y);
          assert.ok(r.level>=0&&r.level<=1+1e-10);
          r.traces.forEach(([, ,full,val],k)=>{
            assert.ok(Number.isFinite(val)&&Math.abs(val)<=full+1e-9,v.name+' '+val+' / '+full);
            if(k<2)assert.ok(val>=-1e-10);
          });
        }
      }
    }
  });
});
test('chapter 1 · resistor power changes in opposite directions',()=>{
  for(let r=100;r<=250;r+=10){
    near(get(0,0,r)[0],2*get(0,0,r*2)[0]);
    near(2*get(0,1,r)[0],get(0,1,r*2)[0]);
  }
});
test('chapter 1 · charge conservation and complementary RC solutions',()=>{
  for(const c of [40,80,120]){
    near(get(1,0,c,c)[0],3.3*(1-1/Math.E));
    near(get(1,1,c,c)[0],3.3/Math.E);
    near(get(1,2,1,c)[1]*c,20);
    near(get(1,0,300,c)[1]+get(1,1,300,c)[1],3.3*c);
  }
});
test('chapter 1 · all diode modes obey KVL and block reverse bias',()=>{
  for(let m=0;m<3;m++)for(let v=-33;v<=33;v++){
    const [i,u,d]=get(2,m,v/10);
    near(i*.33,u);near(u+d,v/10);
    if(v<=0)near(i,0);
  }
  near(get(2,0,3.3)[0],1500/333);
  near(get(2,2,3.3)[0],2950/330.2);
});
test('chapter 1 · NPN load line, cutoff, forward active and saturation',()=>{
  for(const r of [470,680,1000])for(let ib=0;ib<=160;ib++){
    const [ic,,vce,p]=get(3,0,ib,r);
    near(ic*r/1e3+vce,5);
    near(p,ic*vce);
    if(vce>.2+1e-8)near(ic,ib/10);
    else near(ic,4800/r);
  }
  assert.deepEqual([0,40,120].map(x=>modes[3][0].calc(x,470).state),['截止','放大区','饱和近似']);
});
test('chapter 1 · complementary gate charge, load voltage and channel losses',()=>{
  for(const v of [1,1.3,2.5,3.3])for(let j=0;j<=80;j++){
    const [g,i,u,p]=get(4,0,j/10,v);
    near(g+get(4,1,j/10,v)[0],v);near(5*i+u,5);near(i*u*1000,p);
    if(g<=1.2)near(i,0);
  }
  assert.ok(get(4,0,5,1.3)[3]>get(4,0,5,2.5)[3]);
});
test('chapter 1 · freewheel current continuity and magnetic energy balance',()=>{
  for(const r of [100,150,200]){
    const [i,energy]=get(5,1,0,r);
    near(i,5000/r);near(energy,0.05*i*i);
    let loss=0;
    for(let j=0;j<5000;j++){
      const [ma,,v,mw]=get(5,1,(j+.5)/1000,r);
      if(ma>0)near(v+.7+r*ma/1000,0);
      loss+=(mw+.7*ma)/1000;
    }
    near(loss,energy,.001);near(get(5,1,5,r)[0],0);
  }
});
test('chapter 1 · bounce boundaries, NTC reference point and sensor orientation',()=>{
  for(let t=0;t<=20;t+=.5){
    const [raw,out]=get(6,0,t,5);
    near(out,t<12?3.3:0);near(raw,get(6,0,t,0)[1]);
  }
  for(const [m,mid] of [[1,100],[2,25]]){
    near(get(6,m,mid,10)[0],1.65);
    assert.ok(get(6,m,mid*2,10)[0]>1.65);
  }
});
test('chapter 1 · reproducible offline core does not require unpublished branches',()=>{
  const html=pack();
  assert.ok(html.includes('function wiring(')&&html.includes('const Lessons'));
  assert.doesNotMatch(html,/<script src=|<link rel="stylesheet"/);
  assert.equal(html,pack());
});
test('chapter 1 · directory maps all seven experiments and the exam without changing original bench routes',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const read=file=>fs.readFileSync(path.join(__dirname,'../lab-next',file),'utf8');
  const html=read('directory/index.html');
  const rows=[...html.matchAll(/<li class="lesson lesson--open" data-lesson="([^"]+)">([\s\S]*?)<\/li>/g)];
  const byId=new Map(rows.map(m=>[m[1],m[2]]));
  assert.deepEqual(rows.map(m=>m[1]).filter(id=>id.startsWith('1.')),['1.1','1.2','1.3','1.4','1.5','1.6','1.7']);
  for(let n=1;n<=7;n++)assert.ok(byId.get('1.'+n).includes('href="../chapter1/index.html#'+n+'"'));
  assert.ok(html.includes('href="../chapter1/index.html#8"'));
  for(const [id,target] of [['1.1','index.html#loop'],['1.2','teaching/capacitor.html'],['2.6','index.html#night']]){
    assert.ok(byId.get(id).includes('href="../'+target+'"'));
  }
  assert.ok(read('diode/index.html').includes('断开后归零用时'));
  assert.ok(lessons[5].task[6].includes('13.97 mA')&&lessons[5].task[6].includes('13.80 mA'));
});
