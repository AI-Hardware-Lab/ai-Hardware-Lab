/* Lesson 40. A read-only projection of the device and PCB views.
   Independent of the shared device controls, saved layouts and course parameters. */
(()=>{
'use strict';
const fmt=n=>Number(n.toFixed(4));
const button=(key,value,label,current)=>`<button type="button" data-pv="${key}" data-value="${value}" aria-pressed="${value===current}">${label}</button>`;
const arrow=(x,y,angle=0)=>`<path transform="translate(${x} ${y}) rotate(${angle})" d="M-8 -7L7 0L-8 7Z" fill="#c1ffcb" stroke="#124d48" stroke-width="1"/>`;
const flow=d=>`<path d="${d}" fill="none" stroke="#69ffdb" stroke-width="10" stroke-opacity=".24" stroke-linejoin="round"/>
 <path class="pvFlow" d="${d}" fill="none" stroke="#a2ffe4" stroke-width="4" stroke-dasharray="8 9" stroke-linejoin="round"/>`;
function device(r,c,low,pin){
 // run() restricts values to the generic card presets. Use the same continuous
 // model directly so parallel resistors and the temporary 220 pF case are exact.
 const id=15,m=LabInside.list[id-1].model(r,c);
 const z=m.read(low ? .5 : 2+Math.LN2*r*c/1000);
 const art=LabInside.art(id,m,z,[fmt(r),c],pin);
 const path=low?'M280 27V99H114V205':'M280 27V157';
 const heads=low?arrow(186,99,180)+arrow(114,161,90):arrow(280,136,90);
 return art.replace('</svg>',`<g pointer-events="none">
   ${flow(path)}${arrow(280,87,90)}${heads}
   <text x="392" y="89" font-size="16" font-weight="600" fill="#d6fffa" text-anchor="middle">SDA</text>
 </g></svg>`);
}
function board(r,low,pin){
 const text=(x,y,s,col='#f1fffa',size=22)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${col}" font-size="${size}" font-weight="600">${s}</text>`;
 const pad=(x,y)=>`<circle cx="${x}" cy="${y}" r="13" fill="#ffcf8c" stroke="#ffe9be" stroke-width="2"/><circle cx="${x}" cy="${y}" r="5" fill="#143d3b"/>`;
 const chip=(x,dir,id,name)=>`<g transform="translate(${x},0)">
   <path d="M0 148h${dir*84}M0 211h${dir*84}" stroke="#d6d4bb" stroke-width="18"/>
   <rect x="-62" y="115" width="124" height="128" rx="9" fill="#102d32" stroke="#79a69e" stroke-width="2"/>
   ${text(0,166,id,'#9fe2d3')}${text(0,203,name,undefined,24)}
 </g>`;
 const points=[[503,148,'接收端 SDA'],[503,252,'接收端本地 GND'],[341,252,'模块分支']];
 const paint=()=>`
   <path d="M216 211H219V252M544 211H503V252" fill="none" stroke="#73cdca" stroke-width="10"/>
   <path d="M216 148H544M266 54V148M341 148V252" stroke="#e7ac6b" stroke-width="10" fill="none"/>
   <rect x="251" y="74" width="30" height="53" rx="4" fill="#263a38" stroke="#e1dac6" stroke-width="4"/>
   ${pad(266,54)}${text(207,61,'3.3 V')}${text(368,109,fmt(r)+' kΩ','#ffe5bb')}
   ${chip(132,1,'U1','主控')}${chip(628,-1,'U2','接收端')}
   ${low?flow('M266 57V148H216')+arrow(236,148,180):flow('M266 57V148H503M341 148V242')+arrow(411,148)+arrow(341,196,90)}
   ${pad(219,252)}${pad(341,252)}${pad(503,148)}${pad(503,252)}
   ${text(135,291,'GND','#adede4')}${text(341,301,'模块分支')}${text(627,291,'本地 GND','#adede4')}
   ${text(504,75,'SDA','#ffebc4')}`;
 return LabPCB.draw({title:'第 40 课 · SDA 走线与参考地',points,paint},false,pin);
}
function html(c,ui={}){
 const {slowK}=LabPair.model(c),pcb=ui.tab==='pcb',low=ui.drive==='low';
 const pin=[0,1,2].includes(+ui.pin)?+ui.pin:0;
 const names=pcb?['A · SDA','B · GND','C · 分支']:['1 · 开漏','2 · 上拉','3 · 电容'];
 const detail=pcb?[
   '探头尖端接 U2 的 SDA 焊盘。把测试点留在接收端附近，避免额外拉出长支线。',
   '参考端接 U2 邻近的 GND，缩短探测回路。远端地的压降也可能出现在读数里。',
   '支线、连接器、输入脚和探头都会增加寄生电容。保持上拉不变，总电容越大，上升沿越慢。'
 ]:[
   low?'A 管导通，B 管关断。即使 A 释放，只要 B 还在拉低，SDA 就不能上升。':'A、B 都关断后，输出为高阻。上拉提供充电电流，电压升高时电流逐渐减小。',
   '同一 SDA 上的 '+c.count+' 只 '+c.rK+' kΩ 上拉用图中的一只等效电阻表示。各支路共用总线电容。',
   '引脚、走线和探头的电容合计 '+c.cPf+' pF，只计一次。相同上拉下，总电容越大，充到同一门限越慢。'
 ];
 const path=low?'3.3 V → 上拉 → SDA → 下拉管 → 地':'3.3 V → 上拉 → SDA → 总线电容充电';
 const note=pcb?'图示总电容 '+c.cPf+' pF 取自题设，未按几何尺寸提取寄生参数。':low?'图中下拉管按理想开关表示，验算灌电流用 VOL = 0.4 V。':'图示为释放后充至半电源的瞬间。';
 return `<section class="pairViews" aria-label="从开漏输出到接收端">
   <div class="pvToolbar">
     <div role="group" aria-label="观察视角">${button('tab','io','器件内部',ui.tab||'io')}${button('tab','pcb','PCB 测点',ui.tab)}</div>
     <div role="group" aria-label="开漏输出">${button('drive','low','拉低',ui.drive)}${button('drive','release','释放',ui.drive||'release')}</div>
   </div>
   <div class="pvDrawing">${pcb?board(slowK,low,pin):device(slowK,c.cPf,low,pin)}</div>
   <div class="pvPath">${path}</div>
   <div class="pvPins" role="group" aria-label="图中位置">${names.map((name,i)=>button('pin',i,name,pin)).join('')}</div>
   <p class="pvDetail">${detail[pin]}</p>
   <p class="pvNote">${c.tolPct?'图示采用 +'+c.tolPct+'% 的慢沿阻值。':''}${note}</p>
 </section>`;
}
globalThis.PairViews={html};
})();
