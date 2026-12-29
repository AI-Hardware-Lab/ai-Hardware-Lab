'use strict';
require('./load-track.cjs');
const assert=require('node:assert/strict'),C=LabCopper,B=LabLayout,T=LabBoard,R=LabRouter,A=LabFan;
const approx=(x,y,t=1e-6)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<t,x+' != '+y);
const fixture=(p,s)=>[p,T.evaluate(p,s)];
const tests={inspect:0,circuits:0,pins:0,sessions:0};
assert.equal(T.list.length,7);
function testBoard(d){
 const before=d.signature;
 assert.equal(d.id,d.id===7?7:LabDepth.lesson(d.lesson).board);
 if(d.id!==7)assert.equal(LabProduct.list[d.product-1].pcb,d.id);
 const z={};
 for(const mode of ['good','bad','start','practice','blank']){
    const s=d.make(mode),raw=JSON.stringify(s);tests.inspect++;
    assert.deepEqual(B.clean(d,s),s);
    const x=z[mode]=T.evaluate(d,s);
    assert.equal(JSON.stringify(s),raw);
    assert.equal(x.ok,mode==='good',d.title+' '+mode+' '+JSON.stringify(x.a.issues)+' '+x.checks.filter(r=>!r.ok).map(q=>q.name+q.value));
    assert.equal(x.a.ok,['good','bad'].includes(mode),d.title+' '+mode);
    assert.equal(x.a.rats.length,Object.values(x.a.nets).reduce((n,k)=>n+k.groups-1,0));
    assert.ok(!x.a.issues.some(t=>t.code!=='open'),d.title);
    assert.ok(!x.a.warn.length);
    assert.ok(x.checks.length>=3);
    for(const check of x.checks){
       assert.ok(check.name&&check.target&&check.why&&check.value&&!/NaN|Infinity|undefined/.test(check.value));
       for(const key of check.keys)assert.ok(x.a.byKey.has(key),key);
    }
    if(x.ok)assert.ok(x.a.plane.ref);
 }
 assert.equal(d.signature,before);
 return z;
}
const results=T.list.map(testBoard);
assert.match(results[0].bad.notes[0],/78.333 mV.*7.833 A/);
assert.match(results[0].good.notes[0],/40 mV.*4 A/);
assert.equal(results[1].good.checks[0].value,'20 mm²');
assert.equal(results[1].bad.checks[0].value,'52 mm²');
assert.equal(results[2].good.checks[2].value,'100 %');
assert.equal(results[2].bad.checks[2].value,'69.2 %');
assert.equal(results[3].bad.checks.at(-1).value,'6 mm');
assert.equal(results[4].good.checks[0].value,'36 mm²');
assert.equal(results[4].good.checks[1].value,'12 mm');
assert.equal(results[5].bad.checks[0].ok,false);
assert.equal(results[6].good.checks.length,10);
for(let n=1;n<=120;n++)assert.ok(T.list[LabDepth.lesson(n).board-1]?.title);
function testElectrical(){
 const a=T.list[0],s=a.make('good');
 const check=(d,st)=>{tests.inspect++;return B.inspect(d,st)};
 let z=check(a,s);
 approx(B.resistance(18,1.2),.0075);
 let v=B.voltage(z,'J1.1','RSH.1',4);approx(v.drop,.03);approx(v.read('U1.P'),0);
 assert.equal(v.read('J2.1'),null);
 assert.equal(B.route(z,'U1.P','U1.N'),null);
 const cut=B.copy(s);cut.lines.splice(0,1);assert.equal(B.voltage(check(a,cut),'J1.1','RSH.1'),null);
 const parallel=B.register({w:38,h:25,title:'并联与分接',parts:[T.terminal('A','端口',5,12,['V']),T.terminal('B','端口',33,12,['V']),
   T.terminal('C','测点',19,17,['V'])]});
 const t=B.fresh(parallel);T.wire(parallel,t,'V',.8,'A.1','B.1');
 T.wire(parallel,t,'V',.4,1,'A.1','B.1');
 T.wire(parallel,t,'V',.25,'C.1',[19,12]);
 z=check(parallel,t);assert.ok(z.ok);
 v=B.voltage(z,'A.1','B.1',6);
 approx(v.drop,B.resistance(28,1.2)*6);approx(v.read('C.1'),v.drop/2);
 approx(B.route(z,'A.1','C.1').len,19);
 approx(B.route(z,'B.1','C.1').len,19);
 assert.ok(v.currents.some(t=>Math.abs(Math.abs(t.i)-4)<1e-7));
 assert.ok(v.currents.some(t=>Math.abs(Math.abs(t.i)-2)<1e-7));
 approx(B.voltage(z,'B.1','A.1',-6).drop,-v.drop);
 // Same-layer copper must not reduce the effective R by being drawn twice.
 const copy=B.copy(t);T.wire(parallel,copy,'V',.6,[29,12],[8,12]);
 T.wire(parallel,copy,'V',.8,'B.1','A.1');
 const vc=B.voltage(check(parallel,copy),'A.1','B.1',6);
 approx(vc.drop,v.drop);approx(vc.read('C.1'),v.drop/2);
 t.lines[2].pts[1]=[19,8];z=check(parallel,t);
 approx(B.voltage(z,'A.1','B.1',6).read('C.1'),v.drop/2);
 // Pull the original sense taps along both traces. Compare each reading
 // against an independent closed-form model of the shared copper.
 for(let i=0;i<28;i++)for(const n of [0,1,2,3]){
    const w=B.widths[n+2],p=1.625+i*.45,r=14-i*.4;
    const tmp=a.make('bad');
    tmp.lines[0].width=tmp.lines[1].width=w;
    const ux=22-p,uy=28+r;
    tmp.lines[3].pts=[[20,20.5],[ux,20.5],[ux,10]];
    tmp.lines[4].pts=[[26,20.5],[uy,20.5],[uy,10]];
    z=check(a,tmp);
    const x=B.voltage(z,'J1.1','RSH.1',4),y=B.voltage(z,'RSH.2','J2.1',4);
    approx(x.read('U1.P')+y.drop-y.read('U1.N'),4*B.resistance(p+r,w));
 }
}
testElectrical();
function testDRC(){
 const d=T.list[2],initial=d.make('good');
 const probe=(s,reason,val=true)=>{
   tests.inspect++;const z=B.inspect(d,s);
   assert.equal(z.issues.some(t=>t.code===reason),val,reason+' '+JSON.stringify(z.issues));return z;
 };
 const change=(cb,code,val=true)=>{
    const s=B.copy(initial);cb(s);return probe(s,code,val);
 };
 change(s=>T.wire(d,s,'CLK',.25,[1,1],[.25,2]),'edge');
 change(s=>T.wire(d,s,'CLK',.25,[1,1],[2,2]),'orphan');
 change(s=>T.wire(d,s,'CLK',.25,[28,14],[18,14],[18,8]),'short');
 change(s=>T.wire(d,s,'CLK',.25,1,[28,14],[18,14],[18,8]),'short',false);
 change(s=>T.wire(d,s,'CLK',.25,1,[4,7],[4,18]),'short');
 change(s=>T.set(s,'U2',24,13),'body');
 change(s=>T.via(s,'CLK',28,14),'pads');
 change(s=>T.via(s,'VDD',28,14),'short');
 change(s=>T.via(s,'CLK',25,1),'orphan');
 change(s=>{s.plane=false},'open');
 change(s=>T.wire(d,s,'VDD',.25,[28,14.449],[35,14.449]),'short');
 change(s=>T.wire(d,s,'VDD',.25,[31,14.449],[36,14.449]),'gap');
 change(s=>T.wire(d,s,'VDD',.25,[31,14.45],[36,14.45]),'gap',false);
 const cut=change(s=>T.wire(d,s,'CLK',.25,1,[25,.6],[25,31.4]),'open');
 assert.ok(cut.plane.regions.length>=2);
 const island=change(s=>T.wire(d,s,'CLK',.25,1,[45,.6],[45,31.4]),'orphan');
 assert.ok(island.warn.some(t=>t.code==='island'));
 let x=change(s=>{s.slot=true},'open',false);
 approx(B.coverage(x,B.route(x,'U1.CK','U2.CK')),9/13);
 const s=d.make('good');s.slot=true;s.lines[1].pts=[[28,14],[28,4],[41,4],[41,14]];
 assert.ok(T.evaluate(d,s).ok,'A new route over continuous bottom GND is accepted');
 const narrow=T.list[1].make('good');narrow.lines.find(t=>t.net==='SW').width=.8;
 assert.ok(B.inspect(T.list[1],narrow).issues.some(v=>v.code==='narrow'));
 const f=LabBoard.list[5],t=f.make('good');
 t.lines.find(v=>v.net==='GND'&&v.pts[0][0]===10).width=.25;
 assert.equal(T.evaluate(f,t).ok,false);
 const bad={slot:true,plane:'no',parts:{J1:{x:13,y:11,r:2},U1:{x:Infinity,y:1,r:99}},
   lines:[null,{net:'GND',width:.125,pts:[[1,1],[2,2]],layer:0},{net:'constructor',width:.25,pts:[[1,1],[2,2]],layer:0}],
   vias:[{net:'CLK',p:[1,NaN]},{net:'__proto__',p:[1,2]},null]};
 assert.deepEqual(B.clean(d,bad),B.fresh(d));
 const row={net:'GND',layer:0,width:.25,pts:Array.from({length:64},(_,i)=>[i%2+3,i%3+4])};
 assert.ok(R.segmentCount(B.clean(d,{lines:Array(1000).fill(row)}))<=B.maxSegments);
}
testDRC();

function transfer(){
 for(const upper of [false,true])for(const supply of ['ldo','buck'])for(const protection of ['idealdiode','diode','schottky'])for(const flipped of [false,true])for(const alternate of [false,true]){
    const doc=A.example(upper,supply,protection);
    for(const W of doc.wires)for(const k of ['from','to']){
       const [name,i]=W[k].split(':');
       let a=name,j=+i;
       if(alternate&&['F1','D1'].includes(name))a=name==='F1'?'D1':'F1';
       if(flipped&&['R1','R2','R3','R4','RT1','F1','C1','C2'].includes(a))j=1-j;
       W[k]=(a==='U2'?'Cpu1':a)+':'+j;
    }
    doc.parts.find(p=>p.id==='U2').id='Cpu1';
    for(const ch of doc.channels)if(ch.id==='U2')ch.id='Cpu1';
    const valid=A.evaluate(doc);
    assert.ok(valid.ok,JSON.stringify(valid.errors)+' '+valid.rows.filter(r=>!r.ok).map(t=>t.title));
    const src=JSON.stringify(doc),d=T.transfer(doc),h=A.inspect(doc);
    assert.equal(JSON.stringify(doc),src);tests.circuits++;
    assert.equal(d.partial,false);assert.equal(d.parts.length,16);
    assert.ok(T.evaluate(d,d.make('good')).ok);assert.ok(!T.evaluate(d,d.make('bad')).ok);
    for(const q of doc.parts)if(!CircuitDoc.one(q)&&q.type!=='voltmeter'){
       assert.equal(d.by[q.id].type,q.type);
       for(const i of CircuitDoc.pins(q)){
          const pad=d.pins[q.id+'.'+(i+1)];
          assert.equal(pad.src,q.id+':'+i);assert.equal(h.named[pad.src],pad.net);tests.pins++;
       }
    }
 }
 const doc=A.example(),p=CircuitDoc.make('capacitor','C3',80,400,0);
 doc.parts.push(p);
 for(const j of [0,1])doc.wires.push(CircuitDoc.wire('C3:'+j,'C2:'+j,[]));
 assert.ok(A.evaluate(doc).ok);
 const d=T.transfer(doc);
 assert.ok(d.partial);assert.deepEqual(d.extras,['C3']);
 assert.equal(Object.keys(d.pins).length,38);
 assert.equal(d.pins['C3.1'].net,'3V3');assert.equal(d.pins['C3.2'].net,'GND');
 const z=T.evaluate(d,d.make('good'));
 assert.ok(z.a.issues.every(t=>t.code==='open'));assert.ok(z.a.rats.length);
}
transfer();
const g=LabGrowth.blank();
const create=i=>{tests.sessions++;return new R.Session(T.resolve(g,i))};
function editor(){
 const q=create(1),tap=(q,k)=>assert.ok(q.click(q.keyPoint('p.'+k)),k+' '+q.note);
 q.tool('move');q.click(q.locate([23,24]));assert.equal(q.place,'U1');
 q.click(q.locate([25,24]));assert.equal(q.s.parts.U1.x,25);
 assert.deepEqual(q.s.lines[2].pts[0],[25,27.5]);assert.deepEqual(q.s.vias[0].p,[23,29.5]);
 q.tool('wire');tap(q,'U1.P');assert.equal(q.widthNow,.25);
 assert.ok(!q.click(q.keyPoint('p.RSH.2')));assert.ok(q.draft);
 q.click(q.locate([19,14]));assert.ok(q.draft.pts.length>1);assert.ok(q.stepBack());
 assert.equal(q.draft.pts.length,1);tap(q,'RSH.1');tap(q,'U1.N');tap(q,'RSH.2');
 assert.ok(q.z.ok);q.history();assert.equal(q.z.ok,false);q.history(false);assert.ok(q.z.ok);
 q.choose('w.0');assert.ok(q.resize(.4));assert.ok(!q.z.ok);
 q.history();assert.ok(q.z.ok);
 q.choose('w.1');assert.ok(q.remove());assert.equal(q.z.a.rats.length,1);q.history();
 assert.ok(T.submit(g,q.m).ok);const old=LabPath.summary(g);
 T.submit(g,q.m);assert.deepEqual(LabPath.summary(g),old);
 assert.equal(q.row.attempts,2);q.row.memo='取样 40 mV';q.row.base=B.copy(q.s);
 const t=create(3);t.tool('wire');tap(t,'U1.CK');
 t.setLayer(1);assert.ok(t.viaNext);assert.ok(!t.click(t.locate([28,14])));
 assert.equal(t.s.vias.length,1);assert.ok(t.click(t.locate([28,10])));
 assert.equal(t.s.vias.length,2);assert.equal(t.layer,1);
 assert.ok(!t.click(t.keyPoint('p.U2.CK')));assert.ok(t.draft);
 t.setLayer(0);assert.ok(t.click(t.locate([41,10])));
 assert.equal(t.layer,0);assert.ok(t.draft);
 tap(t,'U2.CK');assert.equal(t.s.vias.length,3);
 assert.ok(t.s.lines.some(l=>l.layer===1&&l.net==='CLK'));
 assert.equal(t.a.issues.filter(i=>i.code!=='open').length,0);
 t.tool('pick');t.click(t.locate([5,13]));assert.equal(t.pick,'c.J1');assert.equal(t.move('J1',[25,15]),false);
 t.tool('meter');t.click(t.locate([28,14]));t.click(t.locate([41,14]));assert.equal(C.dist(...t.measure),13);
 assert.ok(t.setPour('slot'));assert.equal(t.s.slot,false);
 t.chooseNet('CLK');assert.ok(t.clearNet());assert.equal(t.a.nets.CLK.seg.length,0);t.history();
 const s=create(6);s.move('D1',[10,12]);tap(s,'J1.1');tap(s,'U1.IN');tap(s,'D1.2');s.viaNext=true;
 assert.ok(s.click(s.locate([10,16])));assert.equal(s.draft,null);assert.equal(s.layer,0);assert.ok(s.z.ok);
 assert.ok(!T.resolve(g,7).row.doc);
 A.put(g,A.example());A.submit(g);
 const f=T.resolve(g,7);assert.equal(f.code,'f0');f.row.s=f.d.make('good');
 assert.ok(T.submit(g,f).ok);f.row.memo='第一版';
 A.put(g,A.example(true));A.submit(g);const oldVersion=T.resolve(g,7);assert.ok(oldVersion.stale);
 const now=T.sync(g,oldVersion);assert.ok(!now.stale);now.row.memo='第二版';
 assert.equal(T.rows(g).f0.prior.memo,'第一版');assert.ok(!T.evaluate(now.d,now.row.s).ok);
 A.state(g).side=1;A.put(g,A.example(true,'ldo'));A.submit(g);const alt=T.resolve(g,7);
 assert.equal(alt.code,'f1');assert.notEqual(alt.row,now.row);
 const count=LabPath.summary(g,120).independent;T.hint(g,alt,4);alt.row.s=alt.d.make('good');assert.ok(T.submit(g,alt).ok);
 assert.ok(LabPath.lookup(g,120,'layoutplan','routef1').help);
 assert.equal(LabPath.summary(g,120).independent,count);
 g.path.boardwork.x={wrong:1};
 const restored=LabPath.clean(JSON.parse(JSON.stringify(g.path)));
 assert.ok(!restored.boardwork.x);
 for(const k of ['1','3','6','7','f0','f1'])assert.deepEqual(restored.boardwork[k],g.path.boardwork[k],k);
 assert.deepEqual(LabPath.clean(restored),restored);
 assert.equal(restored.boardwork[1].memo,'取样 40 mV');
 assert.ok(T.evaluate(q.d,restored.boardwork[1].s).ok);
 assert.equal(restored.boardwork.f0.prior.memo,'第一版');
 T.swap(g,'f0');const reverted=T.resolve(g,7,0);assert.ok(reverted.pending.previous);
 assert.equal(reverted.row.memo,'第一版');assert.equal(T.sync(g,reverted).row.memo,'第二版');
 const tiny=LabPath.clean({boardwork:{f0:{doc:{}},1:{s:{},memo:'A'.repeat(42000),hint:9000}}});
 assert.ok(!tiny.boardwork.f0);assert.equal(tiny.boardwork[1].memo.length,1400);
}
editor();
console.log('Two-layer DRC, nodal solver, editor, restored drafts and schematic transfer passed',tests);
