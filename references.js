/* Reading links only. The offline labs never fetch a remote resource. */
(()=>{
'use strict';
const sources=[["https://www.ti.com/lit/ml/slua618a/slua618a.pdf","TI SLUA618A · MOSFET 与 IGBT 栅极驱动","5 6 7","13 14 15 46 48"],
 ["https://www.infineon.com/assets/row/public/documents/24/42/infineon-discrete-igbt-datasheet-explanation-applicationnotes-en.pdf","Infineon · 分立 IGBT 手册参数与开关能量","7","15"],
 ["https://www.ti.com/lit/an/slva689/slva689.pdf","TI SLVA689 · 两线总线上拉电阻计算","15","6 40 41 93"],
 ["https://www.st.com/resource/en/application_note/an2867-oscillator-design-guide-for-stm8afals-stm32-mcus-and-mpus-stmicroelectronics.pdf","ST AN2867 · 晶体负载与起振裕量","23","36"],
 ["https://www.analog.com/en/resources/technical-articles/2017/11/01/12/43/ltspice-simulating-sar-adc-analog-inputs.html","ADI · SAR 输入网络与采样仿真","14","21 25 30 67 86"],
 ["https://www.st.com/resource/en/application_note/an302-thyristors-and-triacs-holding-current--an-important-parameter-stmicroelectronics.pdf","ST AN302 · 晶闸管维持电流","20","104 105"],
 ["https://www.st.com/resource/en/application_note/an303-thyristors-and-triacs-latching-current-stmicroelectronics.pdf","ST AN303 · 锁定电流","20","104 105"],
 ["https://toshiba.semicon-storage.com/eu/semiconductor/knowledge/faq/opto/opto-015.html","东芝 · 光耦电流传输比","16","39 107 108"],
 ["https://www.ti.com/lit/an/sdaa284/sdaa284.pdf","TI SDAA284 · Type-C 的 CC 通道","","43"],
 ["https://toshiba.semicon-storage.com/ap-en/semiconductor/knowledge/faq/mosfet/how-much-gate-source-voltage-should-be-applied-to-drive-the-mosf.html","东芝 · 驱动电压与阈值","5 6","13 44 46 75"],
 ["https://www.ti.com/lit/ml/slup239a/slup239a.pdf","TI SLUP239A · LDO 工作区与压差","11","17 33 76"],
 ["https://www.ti.com/lit/an/slva372d/slva372d.pdf","TI SLVA372D · 升压功率级计算","13","19 81"],
 ["https://www.ti.com/lit/an/slva477c/slva477c.pdf","TI SLVA477C · 降压功率级计算","12","18 31"],
 ["https://www.murata.com/en-eu/support/faqs/capacitor/ceramiccapacitor/char/0036","村田 · 电容阻抗与频率","2","5 9 31 34 53 82 111"],
 ["https://www.analog.com/en/resources/analog-dialogue/articles/staying-well-grounded.html","ADI · 接地与回流","22","23 27 34 51 109 110 111 112"],
 ["https://www.ti.com/lit/an/slla272d/slla272d.pdf","TI SLLA272D · RS-485 设计","18","42 49 61 95"],
 ["https://www.analog.com/media/en/training-seminars/design-handbooks/temperature_sensors_chapter7.pdf","ADI · 温度传感器与补偿","17","24 60 97 99 120"],
 ["https://www.vishay.com/docs/30405/whitepapertcr.pdf","Vishay · 电阻温度系数","1","2 8 27 33 52"],
 ["https://toshiba.semicon-storage.com/eu/semiconductor/knowledge/faq/mosfet_bipoler-transistors/what-is-the-relation-between-base-emitter-current-and-collector.html","东芝 · 基极与集电极电流","4","12 103"],
 ["https://toshiba.semicon-storage.com/us/semiconductor/knowledge/e-learning/discrete/chap1/chap1-6.html","东芝 · PN 结与耗尽层","3","8 11 45 100"],
 ["https://www.ti.com/document-viewer/lit/html/SNVAA45","TI SNVAA45 · 感性负载退磁","8","16 84"],
 ["https://www.analog.com/media/en/training-seminars/design-handbooks/Basic-Linear-Design/Chapter1.pdf","ADI · 运算放大器原理","9","7 29 61 62 63 64 66 70 72"],
 ["https://www.ti.com/document-viewer/lit/html/SNOA997","TI SNOA997 · 比较器迟滞","10","10 35 37 65 77 83 91 92 119 120"],
 ["https://www.ti.com/document-viewer/lit/html/SLLA527A/GUID-3D65928A-C1E9-4054-8C76-F10EBDCA581E","TI SLLA527A · 电机反电动势","19","60 106 120"],
 ["https://www.ti.com/lit/ds/symlink/sn74hc74-ep.pdf","TI · 74HC74 上升沿 D 触发器","21","57 87 88 89"],
 ["https://www.analog.com/media/en/training-seminars/tutorials/MT-101.pdf","ADI MT-101 · 电源去耦","2 22","34 53 82 111 9 31"],
 ["https://www.infineon.com/assets/row/public/documents/60/42/infineon-characterization-of-igbts-an-en.pdf","Infineon · IGBT 载流子与关断过程","7","15"],
 ["https://www.analog.com/en/resources/analog-dialogue/articles/thermistor-temperature-sensing-system-part-1.html","ADI · 热敏电阻测温与换算","17","24 60 120"]];
function list(n,device=false){
 return sources.filter(s=>s[device?2:3].split(' ').includes(String(n)));
}
function view(n,device=false){
 const items=list(n,device);
 if(!items.length)return '';
 return '<details class="ppCard inRefs"><summary>延伸阅读 · 厂商资料（联网打开）</summary><p class="ppFine">示意图与练习数值为本实验室编写，以下资料可用于核对原理和适用条件。</p>'+
 items.map(([url,label])=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>').join('')+'</details>';
}
globalThis.LabRefs={list,sources,view};
})();
