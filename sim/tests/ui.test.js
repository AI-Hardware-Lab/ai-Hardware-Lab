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

test('MOS 元件库检索、手工接三端、栅极悬空、选择探头、旋转和改名后恢复',{skip},()=>browser(async ui=>{
  const {click,drag,evaluate,load}=ui;
  const {newProject,project,read,world,part,pin,select,button,set}=helpers(ui);
  await newProject();
  await drag('[data-tile="dc"]',await world(-180,0));
  await drag('[data-tile="resistor"]',await world(-40,-100));
  await drag('[data-tile="ground"]',await world(-40,120));
  const search=async s=>evaluate('(()=>{let e=document.getElementById("search");e.value='+JSON.stringify(s)+';e.dispatchEvent(new Event("input"));return Array.from(document.querySelectorAll("[data-tile]"),b=>b.dataset.tile)})()');
  assert.deepEqual(await search('MOS 管'),['nmos','pmos']);
  assert.deepEqual(await search('P 沟道'),['pmos']);
  assert.deepEqual(await search('场效应管'),['nmos','pmos']);
  await drag('[data-tile="nmos"]',await world(140,20));
  assert.equal(await evaluate('document.querySelectorAll(\'[data-pin^="M1:"]\').length'),3);
  await drag(pin('V1:0'),pin('R1:0'));
  await drag(pin('V1:1'),pin('GND1:0'));
  await drag(pin('M1:0'),pin('R1:1'));
  await drag(pin('M1:1'),pin('GND1:0'));
  assert.match(await read('#notice'),/栅极悬空/);
  await click(part('M1'));assert.equal(await read('#mosState'),'栅极悬空');
  await drag(pin('M1:2'),pin('V1:0'));
  assert.equal(await read('#notice'),'');
  await click(part('M1'));assert.equal(await read('#mosState'),'线性区');
  assert.equal(await read('#meter0'),'5 V');
  assert.match(await read('#meter2'),/4\.999|5 mA/);
  await click(pin('M1:2'),'right');await click('#menu button[data-item="3"]');
  assert.deepEqual((await project()).channels[0],{id:'M1',mode:'vgs',show:true});
  assert.match(await read('#legend'),/VGS\(M1\)/);
  await select('[data-probe="0"]','R1');assert.equal((await project()).channels[0].mode,'v');
  await select('[data-probe="0"]','M1');await select('[data-mode="0"]','vgs');
  await click(button('rotate'));
  assert.equal((await project()).parts.at(-1).rot,90);
  assert.equal(await read('#meter0'),'5 V');
  await click('#rename');await set('#modal input','Q1');await click('dialog [type=submit]');
  const saved=await project();
  assert.equal(saved.channels[0].id,'Q1');
  assert.equal(saved.wires.filter(w=>w.from.startsWith('Q1:')||w.to.startsWith('Q1:')).length,3);
  await load();assert.deepEqual(await project(),saved);
  assert.equal(await read('#mosState'),'线性区');
  await click(pin('Q1:2'),'right');await click('#menu button[data-item="2"]');
  assert.match(await read('#notice'),/栅极悬空/);
  await click(button('undo'));assert.deepEqual(await project(),saved);
},file));

test('MOS 实验入口、开关方向、带单位的参数、极性校验、工作点和体二极管',{skip},()=>browser(async ui=>{
  const {click,evaluate,load}=ui;
  const {project,read,open,part,set}=helpers(ui);
  await click('#mosLab');assert.equal(await evaluate('document.querySelectorAll("[data-example]").length'),5);
  await click('[data-example="9"]');
  assert.equal(await read('#meter0'),'5 V');assert.equal(await read('#meter2'),'49.95 mA');
  await set('[data-key="vth"] input','6 V');assert.equal(await read('#mosState'),'截止');
  await set('[data-key="vth"] input','1.5 V');assert.equal(await read('#mosState'),'线性区');
  await set('[data-key="rOn"] input','500mΩ');
  await set('[data-key="bodyVf"] input','0.6V');
  const saved=await project(),m=saved.parts.find(p=>p.id==='M1');
  assert.deepEqual([m.rOn,m.vth,m.bodyVf],[.5,1.5,.6]);
  await load();assert.deepEqual(await project(),saved);
  await click(part('S1'));await click(part('M1'));
  assert.equal(await read('#mosState'),'截止');assert.equal(await read('#meter0'),'0 V');
  assert.equal(await evaluate('document.querySelector(\'[data-part="B1"]\').classList.contains("hot")'),false);
  await open(10);
  assert.equal(await read('#meter0'),'-5 V');assert.equal(await read('#meter2'),'-49.95 mA');
  await set('[data-key="vth"] input','2V');
  assert.equal((await project()).parts.find(p=>p.id==='M1').vth,-2);
  assert.match(await read('#toast'),/有效范围/);
  await click(part('S1'));await click(part('M1'));
  assert.equal(await read('#meter0'),'0 V');assert.equal(await read('#mosState'),'截止');
  await open(12);assert.equal(await read('#mosState'),'体二极管导通');
  assert.equal(await read('#meter2'),'-19.31 mA');assert.equal(await read('#meter3'),'-19.31 mA');
  await set('[data-key="bodyVf"] input','500mV');assert.equal(await read('#meter3'),'-20.45 mA');
},file));

test('PWM 拖动和预设、LED 平均电流和亮度、MOS 探头数据导出与工程再导入',{skip},()=>browser(async ui=>{
  const {click,evaluate,send,profile,pause,drag,center}=ui;
  const {project,read,open,newProject,set,select}=helpers(ui);
  await open(11);
  const mean=()=>read('[data-mean-led="LED1"]');
  const brightness=()=>evaluate('Number(document.querySelector(\'[data-part="LED1"]\').style.getPropertyValue("--ledLight"))');
  assert.equal(await mean(),'7.172 mA');
  const half=await brightness();
  await click('[data-duty="0"]');assert.equal(await brightness(),0);assert.match(await mean(),/pA|0 A/);
  await click('[data-duty="25"]');assert.equal(await mean(),'3.586 mA');
  assert.ok((await brightness())<half);
  await set('[data-key="duty"] input','33%');assert.equal(await mean(),'4.733 mA');
  await click('[data-duty="100"]');assert.equal(await mean(),'14.34 mA');assert.ok((await brightness())>half);
  const slider=await center('#dutySlider');
  await drag({x:slider.x+100,y:slider.y},slider);
  assert.equal((await project()).parts.find(p=>p.id==='V2').duty,50);
  await set('[data-key="duty"] input','75%');assert.equal(await mean(),'10.76 mA');
  await set('[data-key="duty"] input','101');assert.equal(await mean(),'10.76 mA');
  await select('[data-probe="1"]','M1');await select('[data-mode="1"]','i');
  await click('#play');
  const d=await project(),folder=path.join(profile,'mos');
  fs.mkdirSync(folder,{recursive:true});
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder});
  for(let i=0;i<4;i++){await click('#export');await click('#menu button[data-item="'+i+'"]')}
  for(let n=0;n<60&&fs.readdirSync(folder).filter(f=>!f.endsWith('.crdownload')).length<4;n++)await pause(80);
  const files=fs.readdirSync(folder);
  assert.deepEqual(files.map(f=>path.extname(f)).sort(),['.csv','.json','.png','.svg']);
  const local=ext=>path.join(folder,files.find(f=>f.endsWith(ext)));
  const csv=fs.readFileSync(local('csv'),'utf8').trim().split(/\r?\n/);
  assert.match(csv[0],/VGS\(M1\).*ID\(M1\)/);assert.equal(csv.length,961);
  const rows=csv.slice(1).map(line=>line.split(',').map(Number));
  assert.equal(rows.filter(([,v])=>v>2).length,720);
  for(const [,v,i] of rows)assert.ok(Math.abs(i-(v>2?.01434334:0))<1e-8);
  const xml=fs.readFileSync(local('svg'),'utf8');
  assert.match(xml,/NMOS/);assert.match(xml,/75%/);assert.match(xml,/>G<\/text>/);
  assert.equal(await evaluate('new DOMParser().parseFromString('+JSON.stringify(xml)+',"image/svg+xml").querySelector("parsererror")===null'),true);
  const png=fs.readFileSync(local('png'));assert.equal(png.readUInt32BE(0),0x89504e47);
  await newProject();
  const {root}=await send('DOM.getDocument');
  const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'#file'});
  await send('DOM.setFileInputFiles',{nodeId,files:[local('json')]});await pause(200);
  assert.deepEqual(await project(),d);assert.equal(await mean(),'10.76 mA');
},file));

test('默认示例、暂停、单步、复位、波形读数、通道切换与全部示例',{skip},()=>browser(async ui=>{
  const {click,pause,mouse,center,evaluate,key}=ui;
  const {baseline,read,status,select,project,open,part}=helpers(ui);
  await baseline();
  await click('#play');assert.equal(await status(),'已暂停');
  const time=await read('#timer');await pause(180);assert.equal(await read('#timer'),time);
  await click('#next');assert.notEqual(await read('#timer'),time);
  await click('#restart');assert.equal(await read('#timer'),'t = 0 s');
  await click('#next');assert.match(await read('#timer'),/4\.16.*μs/);
  await click('#play');assert.equal(await status(),'仿真中');
  await open(0);await click('#play');await mouse('mouseMoved',await center('#chart'),'none',0,0);
  assert.match(await read('#tip'),/CH1.*\nCH2/);
  await click('#legend button[data-show="0"]');assert.equal((await project()).channels[0].show,false);
  await select('[data-probe="0"]','R1');await select('[data-mode="0"]','i');
  assert.deepEqual((await project()).channels[0],{id:'R1',mode:'i',show:true});
  await click('#expand');assert.equal(await evaluate('document.getElementById("board").clientHeight'),0);
  await click('#expand');await click('#collapse');assert.equal(await evaluate('document.getElementById("chart").clientHeight'),0);
  await click('#collapse');
  for(let i=0;i<await evaluate('CircuitDoc.examples.length');i++){
    await open(i);assert.equal(await status(),'仿真中','示例 '+i);assert.notEqual(await read('#meter0'),'—');
  }
  await open(2);await click(part('R2'));assert.match(await read('#meter0'),/3\.333 V/);
  await open(5);assert.match(await read('#meter1'),/9\.61 mA/);
  await click(part('S1'));assert.equal((await project()).parts.find(p=>p.id==='S1').closed,false);
  await click(part('R1'));assert.equal(await read('#meter1'),'0 A');
  await click(part('S1'));await click(part('R1'));assert.match(await read('#meter1'),/9\.61 mA/);
  await key(' ');assert.equal(await status(),'已暂停');
},file));

test('交流扫频、半功率点应用、非线性提示及开关保留时间',{skip},()=>browser(async ui=>{
  const {click,evaluate,pause}=ui;
  const {part,project,open,read,set}=helpers(ui);
  await click('#frequency');
  assert.equal(await read('#acDb'),'-3.219 dB');assert.equal(await read('#acPhase'),'-40.59°');
  await click('#acCutoffs button');assert.match(await read('#acPhase'),/-45/);
  await click('#acApply');
  assert.ok(Math.abs((await project()).parts[0].freq-1167.137)<.01);
  await open(6);await click('#frequency');
  assert.equal(await evaluate('document.querySelectorAll("#acCutoffs button").length'),3);
  await set('#acMarker','2 kHz');assert.equal(await evaluate('document.querySelector("#acMarker").value'),'2 kHz');
  await click('#modal [data-close]');
  await open(5);await click('#frequency');assert.match(await read('#acError'),/线性/);
  await click('#modal [data-close]');await open(7);
  const initial=parseFloat((await read('#timer')).split('=')[1]);
  await click(part('S1'));await pause(350);await click(part('S1'));
  assert.ok(parseFloat((await read('#timer')).split('=')[1])>initial);
  await click(part('C1'));assert.ok(!['0 V','—'].includes(await read('#meter0')));
},file));

test('多选框、成组移动与旋转、复制保留内部连线、逐步撤销和重做',{skip},()=>browser(async ui=>{
  const {send,drag,click,key,evaluate}=ui;
  const {part,project,world,button,read}=helpers(ui);
  const prior=await project();
  const a=await world(-145,-140),b=await world(110,-85);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,modifiers:8,clickCount:1,...a});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',buttons:1,modifiers:8,...b});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,modifiers:8,...b});
  assert.equal(await read('#inspectorTitle'),'批量编辑');
  assert.equal(await evaluate('document.querySelectorAll(".device.chosen").length'),2);
  await drag(part('R1'),await world(-60,-80));
  const after=await project();
  for(const p of after.parts)assert.equal(p.y,prior.parts.find(q=>q.id===p.id).y+(['R1','J1'].includes(p.id)?20:0));
  await click(button('rotate'));await click(button('copy'));
  const twice=await project();
  assert.equal(twice.parts.length,8);assert.equal(twice.wires.length,8);
  assert.deepEqual(twice.wires.at(-1),{from:'R3:1',to:'J2:0',via:[]});
  await key('Delete');assert.equal((await project()).parts.length,6);
  await click(button('undo'));assert.deepEqual(await project(),twice);
  for(let j=0;j<3;j++)await key('z',2);
  assert.deepEqual(await project(),prior);
  await key('a',2);assert.equal(await evaluate('document.querySelectorAll(".device.chosen").length'),6);
  await key('ArrowRight');assert.equal((await project()).parts[0].x,prior.parts[0].x+20);
  await key('z',2);assert.deepEqual(await project(),prior);
},file));

test('参数、单位、改名、位置、旋转、复制、删除、撤销、重做与刷新恢复',{skip},()=>browser(async ui=>{
  const {click,drag,evaluate,key,load}=ui;
  const {baseline,read,set,select,project,part,button,world}=helpers(ui);
  await baseline();
  const getR=async()=> (await project()).parts.find(p=>p.id==='R1');
  await click('[data-value="10000"]');assert.equal((await getR()).value,10000);
  await set('[data-key="value"] input','2.2');assert.equal((await getR()).value,2200);
  await set('[data-key="value"] input','-4');assert.equal((await getR()).value,2200);
  await select('[data-key="value"] select','1');assert.equal((await getR()).value,2.2);
  await click(button('rotate'));assert.equal((await getR()).rot,90);
  await drag(part('R1'),await world(-40,-20));
  assert.deepEqual([(await getR()).x,(await getR()).y],[-40,-20]);
  await click(button('copy'));assert.ok((await project()).parts.some(p=>p.id==='R3'));
  await click(button('trash'));assert.ok(!(await project()).parts.some(p=>p.id==='R3'));
  await click(button('undo'));assert.ok((await project()).parts.some(p=>p.id==='R3'));
  await click(button('redo'));assert.ok(!(await project()).parts.some(p=>p.id==='R3'));
  await click(part('R1'));await click('#rename');await set('#modal input','Rin');await click('dialog [type=submit]');
  assert.ok((await project()).wires.some(w=>w.to==='Rin:0'));
  await load();assert.ok((await project()).parts.some(p=>p.id==='Rin'));
  await click(part('V1'));await set('[data-key="freq"] input','2');
  assert.equal((await project()).base,.00025);
  await click('#viewBar button[data-act="grid"]');assert.equal(await evaluate("getComputedStyle(document.getElementById('dots')).display"),'none');
  await click('#zoomBar button[data-act="plus"]');assert.equal(await read('#zoom'),'120%');
  await key('f');assert.equal(await read('#zoom'),'100%');
},file));

test('从空白搭建直流回路，拖线、接地、导线分支、取消、短路及恢复',{skip},()=>browser(async ui=>{
  const {click,drag,key,mouse}=ui;
  const {newProject,read,project,part,pin,button,world,status}=helpers(ui);
  await newProject();
  await drag('[data-tile="dc"]',await world(-180,0));
  await click('[data-tile="resistor"]');await click(await world(180,0));await click(button('rotate'));
  await drag('[data-tile="ground"]',await world(0,120));
  assert.deepEqual((await project()).parts.map(p=>[p.id,p.x,p.y,p.rot]),[['V1',-180,0,90],['R1',180,0,90],['GND1',0,120,0]]);
  await click(pin('V1:0'));await click(await world(-180,-120));await click(pin('R1:0'));
  assert.match(await read('#notice'),/接地/);
  await drag(pin('V1:1'),pin('GND1:0'));
  await click(pin('R1:1'));await click(pin('GND1:0'));assert.equal(await status(),'仿真中');
  await click(part('R1'));assert.equal(await read('#meter0'),'5 V');assert.equal(await read('#meter1'),'5 mA');
  await click(button('wire'));await click(await world(0,-120));await key('Escape');
  assert.equal((await project()).parts.length,3);
  await click(button('wire'));await click(await world(0,-120));await click(pin('GND1:0'));await key('v');
  assert.match(await read('#notice'),/短路/);assert.ok((await project()).parts.some(p=>p.type==='junction'));
  await click(button('undo'));assert.equal((await project()).parts.length,3);assert.equal(await status(),'仿真中');
  await click(await world(-80,-120));await click(button('trash'));
  assert.equal((await project()).wires.length,2);
  await key('z',2);assert.equal((await project()).wires.length,3);
  await key('y',2);assert.equal((await project()).wires.length,2);
},file));

test('直线串入电阻不被原导线旁路，最近电路跨刷新恢复',{skip},()=>browser(async ui=>{
  const {click,drag,load,evaluate}=ui;
  const {newProject,project,open,read,world,button}=helpers(ui);
  await open(2);const prior=await project();
  await drag('[data-tile="resistor"]',await world(-100,100));
  const after=await project();
  assert.equal(after.parts.length,5);assert.equal(after.wires.length,5);
  assert.equal(after.wires.some(w=>w.from==='V1:1'&&w.to==='GND1:0'),false);
  assert.equal(await read('#meter1'),'1.25 mA');
  await click(button('undo'));assert.deepEqual(await project(),prior);
  await click(button('redo'));assert.deepEqual(await project(),after);
  await newProject();await load();await click('#project');
  await click('#menu [data-item="4"]');await click('[data-restore="0"]');
  assert.deepEqual(await project(),after);
},file));

test('电压表、电流表画布读数更新，端点悬空后撤销恢复',{skip},()=>browser(async ui=>{
  const {click,evaluate,pause}=ui;
  const {open,read,button,part}=helpers(ui);
  await open(8);
  const meter=id=>evaluate('document.querySelector(\'[data-gauge="'+id+'"]\').textContent');
  assert.equal(await meter('VM1'),'6 V');assert.equal(await meter('AM1'),'6 mA');
  await click('[data-value="10000"]');
  assert.equal(await meter('AM1'),'600 μA');
  assert.equal(await meter('VM1'),'6 V');
  await click('[data-pin="VM1:1"]','right');
  await click('#menu button[data-item="2"]');await pause(130);
  assert.equal(await meter('VM1'),'—');
  await click(button('undo'));assert.equal(await meter('VM1'),'6 V');
},file));

test('窄屏触摸操作、双指缩放、元件库点选放置及属性面板',{skip},()=>browser(async ui=>{
  const {send,resize,center,click,pause,evaluate}=ui;
  const {project,read,world}=helpers(ui);
  await resize(390,844);
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  async function touch(type,points){
    await send('Input.dispatchTouchEvent',{type,touchPoints:points.map((p,id)=>({...p,id}))});await pause(55);
  }
  async function tap(target){
    const p=typeof target==='string'?await center(target):target;
    await touch('touchStart',[p]);await touch('touchEnd',[]);
  }
  await touch('touchStart',[{x:140,y:180},{x:250,y:180}]);
  await touch('touchMove',[{x:85,y:180},{x:305,y:180}]);
  await touch('touchEnd',[]);
  assert.equal(await read('#zoom'),'200%');
  await tap('#zoom');assert.equal(await read('#zoom'),'100%');
  await tap('#openLib');await tap('[data-tile="resistor"]');
  await tap(await world(0,220));
  assert.equal((await project()).parts.length,7);
  await tap('[data-part="R3"] rect');
  assert.ok(await evaluate('document.querySelector("#inspector").clientWidth>0'));
  assert.equal(await read('#rename'),'R3');
},file));

test('双击编辑、工程输入法和未接地元件不会污染示波器',{skip},()=>browser(async ui=>{
  const {click,drag,center,mouse,evaluate}=ui;
  const {project,read,status,part,set,world}=helpers(ui);
  const pos=await center(part('C1'));
  await click(pos);await mouse('mousePressed',pos,'left',1,2);await mouse('mouseReleased',pos,'left',0,2);
  assert.equal(await evaluate('document.activeElement.getAttribute("aria-label")'),'电容量');
  await set('[data-key="value"] input','0.22 uF');
  assert.equal((await project()).parts.find(p=>p.id==='C1').value,220e-9);
  await drag('[data-tile="sine"]',await world(-60,20));
  assert.equal(await read('#meter0'),'—');
  assert.equal(await read('#floating'),'1 个元件未接地');
  await set('[data-key="freq"] input','1MHz');
  assert.equal((await project()).base,.0005);
  assert.equal(await status(),'仿真中');
},file));

test('本地导出、导入原工程、错误文件保护及不同显示尺寸',{skip},()=>browser(async ui=>{
  const {send,click,evaluate,profile,pause,resize}=ui;
  const {project,newProject,read,baseline}=helpers(ui);
  await baseline();await click('#play');
  const doc=await project();
  const folder=path.join(profile,'downloads');fs.mkdirSync(folder,{recursive:true});
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder});
  for(let i=0;i<4;i++){
    await click('#export');await click('#menu button[data-item="'+i+'"]');
  }
  for(let n=0;n<50&&fs.readdirSync(folder).filter(f=>!f.endsWith('.crdownload')).length<4;n++)await pause(80);
  const files=fs.readdirSync(folder);
  assert.deepEqual(files.map(f=>path.extname(f)).sort(),['.csv','.json','.png','.svg']);
  const local=ext=>path.join(folder,files.find(f=>f.endsWith(ext)));
  assert.deepEqual(JSON.parse(fs.readFileSync(local('json'),'utf8')),doc);
  const lines=fs.readFileSync(local('csv'),'utf8').split(/\r?\n/);
  assert.equal(lines.length,961);assert.match(lines[0],/V1.*C1/);
  const peak=Math.max(...lines.slice(-240).map(s=>+s.split(',')[2]));
  assert.ok(Math.abs(peak-3.452)<.002,'电容输出峰值为 '+peak);
  const xml=fs.readFileSync(local('svg'),'utf8');
  assert.match(xml,/R1/);assert.match(xml,/150 nF/);assert.equal(await evaluate('new DOMParser().parseFromString('+JSON.stringify(xml)+',"image/svg+xml").querySelector("parsererror")===null'),true);
  const png=fs.readFileSync(local('png'));assert.equal(png.readUInt32BE(0),0x89504e47);assert.ok(png.length>5000);
  await newProject();
  async function input(files){
    const {root}=await send('DOM.getDocument');
    const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'#file'});
    await send('DOM.setFileInputFiles',{nodeId,files});await pause(180);
  }
  await input([local('json')]);assert.deepEqual(await project(),doc);
  await input([local('csv')]);assert.deepEqual(await project(),doc);
  assert.match(await read('#toast'),/无法读取/);
  for(const [w,h] of [[1920,1080],[1280,720],[960,720],[390,844],[320,568]]){
    await resize(w,h);
    assert.ok(await evaluate("document.body.scrollWidth<=innerWidth && document.querySelector('#scope').scrollWidth<=document.querySelector('#scope').clientWidth+1"),'尺寸 '+w+'×'+h);
  }
  await click('#openLib');assert.ok(await evaluate('document.querySelector("#library").clientWidth>0'));
  await click('#library [data-act="library"]');await click('#openInfo');
  assert.ok(await evaluate('document.querySelector("#inspector").clientWidth>0'));
},file));
