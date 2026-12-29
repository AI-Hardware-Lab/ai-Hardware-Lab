/* Optional worked solutions. Grading uses only the specification and netlist. */
(()=>{
'use strict';
const A=LabOpen,C=CircuitDoc;
function example(q,alt=false){
 if(q.id>=9)return LabOpenPower.example(q,alt);
 const d=A.blank(q),add=(type,id,x,y,rot=0,v)=>{const p=C.make(type,id,x,y,rot,v);d.parts.push(p);return p};
 const join=(x,y,...points)=>d.wires.push(C.wire(x,y,points.map(([x,y])=>({x,y}))));
 const gnd=(x,y,id='GND1')=>add('ground',id,x,y);
 const dc=(x,y,v,id='V1')=>add('dc',id,x,y,90,v);
 const vm=(x,y)=>add('voltmeter','VM1',x,y,90);
 const R=(i,x,y,r,rot=0)=>add('resistor','R'+i,x,y,rot,+r.toPrecision(9));
 const v=q.variant;
 let explanation='';
 if(q.id===1||q.id===3){
    const total=alt?8200:10000;
    const up=q.id===3?(alt?2200:1000):total*(1-q.ratio);
    dc(-340,20,q.rail);R(1,-120,-120,up);gnd(100,180);vm(360,20);
    if(q.id===3){
       add('capacitor','C1',100,20,90,q.tau/up);
       explanation='把上电电流限制换算成串阻的下限，再用目标时间常数除以串阻。单级低通在拐点处幅度比约为 0.707。';
    }else{
       R(2,100,20,total*q.ratio,90);
       explanation='先让下臂占总电阻的 '+A.fmt(q.ratio*100,'%')+'，再试 '+A.fmt(total/1000,'kΩ')+' 总阻值。带载后下臂变小，比较含偏差的最坏结果。';
    }
    join('V1:0','R1:0',[-340,-120]);
    const second=q.id===3?'C1':'R2';
    join('R1:1',second+':0',[100,-120]);
    join(second+':0','VM1:0');
    join('V1:1','GND1:0',[-340,180]);join(second+':1','GND1:0');
    join('VM1:1','GND1:0',[360,180]);
 }else if(q.id===2){
    dc(-260,0,q.rail);gnd(240,160);
    const r=[330,150,750][v];
    if(alt){
       R(1,-130,-140,r*.5);R(2,90,-140,r*.5);join('R1:1','R2:0');
    }else R(1,0,-140,r);
    add('led','LED1',240,0,90);
    join('V1:0','R1:0',[-260,-140]);join(alt?'R2:1':'R1:1','LED1:0',[240,-140]);
    join('LED1:1','GND1:0');join('V1:1','GND1:0',[-260,160]);
    explanation='按 10 mA 与约 1.83 V 正向压降挑选电阻，再把电源提高和降低 5%。也可以用两只串联电阻分摊功耗。';
 }else if(q.id===4){
    dc(-260,0,q.rail);gnd(240,160);vm(240,0);
    R(1,-20,-140,[2200,1300,2200][v]*(alt?1.1:1));
    join('V1:0','R1:0',[-260,-140]);join('R1:1','VM1:0',[240,-140]);
    join('VM1:1','GND1:0');join('V1:1','GND1:0',[-260,160]);
    explanation='电压表正端作为总线，夹具会分别模拟电容和下拉。先估算最大电容下的上升时间，再检查拉低电流。';
 }else if(q.id===5){
    dc(360,-120,q.rail);dc(-380,120,q.control,'V2');gnd(100,260);R(1,-140,60,alt?1800:1500);
    add('npn','Q1',100,60);R(2,100,-140,q.rl,90);
    join('V1:0','R2:0',[360,-260],[100,-260]);
    join('R2:1','Q1:0');join('Q1:1','GND1:0');join('V1:1','GND1:0',[360,260]);
    join('V2:0','R1:0');join('R1:1','Q1:2');join('V2:1','GND1:0',[-380,260]);
    explanation='R2 作为可替换的负载，夹具用更小的阻值加重负载。R1 需要同时满足控制端限流和强迫 β 的约束。';
 }else if(q.id===6){
    const rg=alt?4700:10000;
    dc(-400,40,q.control,'V2');dc(-160,-180,q.rail);gnd(0,320);gnd(-260,-100,'GND2');
    add('opamp','U1',0,0);
    R(1,220,180,rg*(q.gain-1));R(2,-200,200,rg,90);vm(440,80);
    join('V1:0','U1:4',[0,-240]);join('V1:1','GND2:0',[-260,-120]);
    join('V2:0','U1:2');join('V2:1','GND1:0',[-400,320]);
    join('U1:1','GND1:0');join('U1:0','VM1:0',[440,0]);join('VM1:1','GND1:0',[440,320]);
    join('U1:3','R2:0',[-200,20]);join('R2:0','R1:0',[-200,100],[-100,100],[-100,180]);
    join('R1:1','U1:0',[340,180],[340,0]);join('R2:1','GND1:0',[-200,320]);
    explanation='R1 从输出回到反相输入，R2 从反相输入回地。负反馈让反相脚接近信号电压，目标增益由两者的比值确定。';
 }else if(q.id===7){
    dc(-380,-40,q.rail);gnd(0,300);add('pmos','M1',100,0);R(1,-120,-120,alt?15000:10000,90);
    add('switch','S1',-120,140,90);vm(360,140);
    join('V1:0','M1:1',[-380,-240],[100,-240]);join('R1:0','M1:1',[-120,-240],[100,-240]);
    join('R1:1','S1:0');join('R1:1','M1:2',[-120,0]);
    join('M1:0','VM1:0',[360,60]);join('VM1:1','GND1:0',[360,300]);
    join('S1:1','GND1:0',[-120,300]);join('V1:1','GND1:0',[-380,300]);
    explanation='开关断开时栅源通过 R1 回到同一电位。闭合时栅极拉低，负载电流由 PMOS 沟道承担。';
 }
 d.channels=[C.channel(q.id===2?'LED1':q.id===5?'Q1':'VM1',q.id===2?'i':'v'),C.channel('V1','i')];
 d.name=q.title+' · 示范';
 return {doc:C.validate(d),explanation};
}
A.example=example;
})();
