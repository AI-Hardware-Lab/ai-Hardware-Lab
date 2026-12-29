'use strict';
const {browser,installed}=require('./headless.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const skip=!installed()&&'需要 Edge 或 Chrome';
const file=process.env.TARGET_FILE;

function helpers({evaluate,send,click,center,pause}){
  const project=()=>evaluate("JSON.parse(localStorage.getItem('pulselab:workspace:1'))");
  const read=sel=>evaluate('document.querySelector('+JSON.stringify(sel)+').innerText');
  const set=async (sel,value)=>evaluate('(()=>{let e=document.querySelector('+JSON.stringify(sel)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change",{bubbles:true}));return e.value})()');
  const select=async (sel,value)=>{await set(sel,value);await pause(25)};
  const world=(x,y)=>evaluate('(()=>{const q=new DOMPoint('+x+','+y+').matrixTransform(document.querySelector("#world").getScreenCTM());return {x:q.x,y:q.y}})()');
  const transform=(id,k)=>evaluate('document.querySelector('+JSON.stringify('[data-part="'+id+'"]')+').transform.baseVal[0].matrix.'+k);
  const open=async i=>{
    await click('#project');await click('#menu [data-item="2"]');await click('[data-example="'+i+'"]');
  };
  const status=()=>read('#status');
  const part=id=>'[data-part="'+id+'"] > g > rect';
  const pin=key=>'[data-pin="'+key+'"]';
  const button=k=>'#tools button[data-act="'+k+'"]';
  const baseline=async()=>{
    assert.equal((await project()).name,'RC 低通滤波器');
    assert.equal(await status(),'仿真中');
    assert.equal(await evaluate('document.querySelectorAll(".device").length'),6);
    assert.equal(await evaluate('document.querySelectorAll(".conductor").length'),7);
    assert.equal(await evaluate('document.querySelectorAll(".probe").length'),2);
  };
  const newProject=async()=>{
    await click('#project');await click('#menu [data-item="0"]');await click('#modal [type=submit]');
    assert.equal((await project()).name,'未命名电路');
    assert.equal((await project()).parts.length,0);
  };
  return {project,read,set,select,world,transform,open,status,part,pin,button,baseline,newProject};
}


test('扩展元件 · 拖入放置、属性、引脚、旋转和恢复',{skip},()=>browser(async ui=>{
 const {click,drag,evaluate,load,key,pause}=ui;
 const {project,world,button,newProject,set}=helpers(ui);
 await newProject();
 const defs=await evaluate('Object.values(Devices.defs)');
 assert.equal(defs.length,89);
 for(const d of defs){
   const sel='[data-tile="'+d.type+'"]';
   await drag(sel,await world(0,0));
   const doc=await project();assert.equal(doc.parts.length,1,d.type);
   const p=doc.parts[0];assert.equal(p.type,d.type);
   assert.equal(await evaluate('document.querySelectorAll("#pins [data-pin]").length'),d.ports.length,d.type);
   assert.ok(await evaluate('document.querySelector("#portrait svg")!=null'),d.type);
   if(d.options){
     await set('#devMode',1);assert.equal((await project()).parts[0][d.options[0]],1,d.type);
   }
   if(d.type==='dmm'){
     await set('[data-key="rin"] input','1MΩ');assert.equal((await project()).parts[0].rin,1e6);
   }
   await click(button('rotate'));assert.equal((await project()).parts[0].rot,(p.rot+90)%360,d.type);
   if(d.type!==defs.at(-1).type)await click(button('trash'));
 }
 const before=await project();await load();await pause(250);assert.deepEqual(await project(),before);
},file));

test('三极管拖线构成开关 · 基极电流与饱和显示',{skip},()=>browser(async ui=>{
 const {click,drag}=ui;
 const {newProject,world,pin,read,part,set}=helpers(ui);
 await newProject();
 for(const [t,x,y] of [['dc',-240,0],['ground',0,120],['resistor',0,-120],['resistor',-40,0],['npn',180,0]])await drag('[data-tile="'+t+'"]',await world(x,y));
 await click(part('R2'));await set('[data-key="value"] input','10kΩ');
 for(const [a,b] of [['V1:1','GND1:0'],['V1:0','R1:0'],['V1:0','R2:0'],['R1:1','Q1:0'],['R2:1','Q1:2'],['Q1:1','GND1:0']])await drag(pin(a),pin(b));
 await click(part('Q1'));assert.match(await read('#extRead'),/饱和/);assert.match(await read('#extRead'),/基极电流/);
 await click(part('R2'));await set('[data-key="value"] input','100kΩ');
 await click(part('Q1'));assert.match(await read('#extRead'),/放大/);
},file));
