/* Diagrams share the numbers of the sampled edge. No analytic substitute for a missing trace. */
(()=>{
'use strict';
function setup(c){
 const x=[[],[212],[148,276],[115,212,309]][c.count];
 const pieces=x.map((v,i)=>`<path d="M${v} 53v29m0 52v35"/><rect x="${v-10}" y="82" width="20" height="52" rx="2" fill="white"/>
 <text x="${v+19}" y="115">R${i+1}</text><circle cx="${v}" cy="169" r="4"/>`).join('');
 return `<svg class="p40diagram" viewBox="0 0 570 307" role="img" aria-label="上拉电阻并接在电源与 SDA 之间，开漏开关和总线电容共用参考地">
 <defs><pattern id="p40grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#d8e8e6"/></pattern></defs>
 <rect width="570" height="307" fill="url(#p40grid)"/>
 <g fill="none" stroke="#286364" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
 <path d="M85 53H340M85 169H476M85 169v27m0 42v30h390V201M85 234l-25-34"/>
 <circle cx="85" cy="196" r="4" fill="#fff"/><circle cx="85" cy="238" r="4" fill="#fff"/>
 ${pieces}<path d="M352 169v40m-19 0h38m-38 10h38m-19 0v49m-16 0h32m-28 6h24m-20 6h16"/>
 <circle cx="352" cy="169" r="4" fill="#196e63"/><rect x="429" y="125" rx="8" width="102" height="97" fill="#e7f3f0"/>
 <path d="M429 169h28v-14l26 14-26 14v-14m26 0h22"/>
 <text x="83" y="38">VDD　3.3 V</text><text x="340" y="39" text-anchor="end">每只 ${c.rK} kΩ</text>
 <text x="370" y="156">SDA</text><text x="104" y="222">开漏输出</text><text x="479" y="208" text-anchor="middle">接收器</text>
 <text x="324" y="205" text-anchor="end">C 总</text><text x="324" y="230" text-anchor="end">${c.cPf} pF</text>
 <text x="437" y="292">本地 GND</text></g></svg>`;
}
function trace(w,overlay){
 const xmax=Math.max(w.points.at(-1)[0],overlay?.points.at(-1)[0]||0),x=t=>52+485*t/xmax,y=v=>240-60*v;
 const line=points=>'M'+points.map(([t,v])=>x(t).toFixed(2)+' '+y(v).toFixed(2)).join('L');
 const grid=[0,1,2,3,4,5].map(i=>`<path d="M${x(i*xmax/5)} 22V240"/><text x="${x(i*xmax/5)}" y="264" text-anchor="middle">${+(xmax*i/5).toFixed(1)}</text>`).join('');
 const mark=(v,t,col,n)=>`<g stroke="${col}" fill="${col}"><path stroke-dasharray="6 4" stroke-width="1.4" d="M52 ${y(v)}H539M${x(t)} ${y(v)}V240"/>
 <circle cx="${x(t)}" cy="${y(v)}" r="6.4" stroke="white" stroke-width="2.5"/><text text-anchor="end" x="44" y="${y(v)+6}">${v}</text><text x="524" y="${y(v)-9}" text-anchor="end">${n}%</text></g>`;
 return `<svg class="p40trace" viewBox="0 0 570 302" aria-label="同一 SDA 释放沿。30% 在 ${w.t30.toFixed(2)} ns，70% 在 ${w.t70.toFixed(2)} ns" role="img">
 <rect x="52" y="22" width="485" height="218" fill="#f7fafb"/><rect x="${x(w.t30)}" y="22" width="${x(w.t70)-x(w.t30)}" height="218" fill="#d5f3ee"/>
 <g stroke="#dae6e8" fill="#546f79">${grid}<path d="M52 240H537M52 42H537" stroke="#aac4c4"/>
 <text x="43" y="47" text-anchor="end">3.3</text><text x="44" y="245" text-anchor="end">0</text>
 <text x="32" y="17">V</text><text x="294" y="291" text-anchor="middle">释放后的时间 / ns</text></g>
 ${overlay?`<path class="p40load" d="${line(overlay.points)}" stroke="#7858a5" stroke-width="3" stroke-dasharray="8 5" fill="none"/>`:''}
 <path d="${line(w.points)}" stroke="#007765" stroke-width="3.4" fill="none"/>
 ${mark(.99,w.t30,'#1c5eab',30)}${mark(2.31,w.t70,'#a55100',70)}</svg>`;
}
globalThis.PairPlots={setup,trace};
})();
