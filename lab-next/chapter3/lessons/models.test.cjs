'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {inspect} = require('./scenarios.test.cjs');
const near = (text, expected, tolerance = 0.005001) => {
  const x = parseFloat(text.replace('−','-'));
  assert.ok(Math.abs(x-expected)<=tolerance, text+' 与预期 '+expected+' 不符');
};

test('3.3 去耦、RC 复位与时钟读数按 SI 单位复算', () => {
  for (const pulse of ['20','30']) {
    const r = inspect('mcu-cap',{pulse});
    const derivative = pulse / 1000 / 5e-9;
    near(r.normal.drop, derivative*3e-9*1000);
    near(r.bad.drop, derivative*40e-9*1000);
    assert.ok(parseFloat(r.normal.drop)<50 && parseFloat(r.bad.drop)>50);
  }
  for (const cap of ['100','220']) {
    const {normal,bad,answers} = inspect('mcu-reset',{cap});
    const tau = 1e4 * cap * 1e-9;
    const v = t => -3.30 * Math.expm1(-t/tau);
    near(normal.early,v(.002));
    near(normal.late,v(.005));
    assert.ok(v(.005)>2.31);
    assert.equal(answers.predict,v(.002)>=2.31?'已经跨过':'还没跨过');
    near(bad.late,0);
  }
  for (const divider of ['4','8']) {
    const {normal,bad} = inspect('mcu-clock',{divider});
    assert.equal(parseFloat(normal.freq)*divider,16);
    assert.equal(parseFloat(bad.freq)*divider,8);
  }
});

test('3.3 采样时刻与稳态区分，下载参考缺失与时钟断路分开', () => {
  for (const target of ['app','loader']) {
    const {normal,bad} = inspect('mcu-boot',{target});
    assert.equal(normal.after,bad.after);
    assert.notEqual(normal.edge,bad.edge);
    assert.equal(normal.mode,target==='app'?'夜灯程序':'维护程序');
  }
  const a = inspect('mcu-swd',{cable:'sense'}).bad;
  const b = inspect('mcu-swd',{cable:'clock'}).bad;
  near(a.rail,3.30); near(a.ref,0);
  near(b.ref,3.30); near(b.tx,1);
  assert.equal(a.rx,b.rx);
  assert.notEqual(a.tx,b.tx);
});

test('3.4 明暗和三档门限上下共 15 组，按实际阻值而非屏幕舍入值核对', () => {
  for (const threshold of ['1.40','1.65','1.90']) {
    const t = Math.round(1000 * +threshold);
    for (const [light,mv] of Object.entries({dark:1100,bright:2200,below:t-50,edge:t,above:t+50})) {
      const {normal,bad,answers} = inspect('adc-divider',{threshold,light});
      const topOhms = (3300-mv) / mv * 10000;
      const badMV = 3300/(topOhms+4700)*4700;
      near(normal.sense,mv/1000); near(bad.sense,badMV/1000);
      assert.equal(parseInt(normal.code),Math.floor(0.5 + mv * 4095/3300));
      assert.equal(parseInt(bad.code),Math.round(badMV / 3300 * 4095));
      assert.equal(answers.predict,normal.decision);
      assert.equal(normal.decision.includes('关灯'),mv>=t);
      assert.equal(bad.decision.includes('关灯'),badMV>=t);
    }
  }
});

test('3.4 放大器限幅、滤波、独立参考与采样保持误差', () => {
  for(const signal of ['1.10','1.65']) {
    const {normal,bad} = inspect('adc-gain',{signal});
    near(normal.out,signal*1.5,.00051);
    near(bad.out,3);
    assert.equal(parseInt(bad.code),3723);
  }
  for (const cap of ['100','200']) {
    const {normal,bad} = inspect('adc-filter',{cap});
    const at = t => 2.2-1.1*Math.exp(-t/(10000*cap*1e-9));
    near(normal.flash,at(.0001)); near(normal.hold,at(.005));
    near(bad.flash,2.20);
    assert.ok(parseFloat(normal.flash)<1.65 && parseFloat(normal.hold)>1.65);
  }
  for (const vin of ['1.10','2.20']) {
    const {normal,bad} = inspect('adc-reference',{vin});
    assert.equal(parseInt(normal.code), vin==='1.10'?1365:2730);
    assert.equal(parseInt(bad.code),Math.round(4095*vin/2.5));
  }
  for(const rs of ['10','47']) for(const window of ['10','20']) {
    const {normal,bad} = inspect('adc-time',{rs,window});
    for(const [r,t] of [[normal,+window],[bad,.25]]) {
      const tau = (rs*1000+1000)*20e-12;
      const delta = 2.20*Math.exp(-t*1e-6/tau);
      near(r.hold,2.2-delta,.00000501);
      assert.equal(parseInt(r.code),Math.round((2.2-delta)*4095/3.30));
      assert.equal(delta<3.30/8190,r===normal);
    }
  }
});

test('3.5 A 各接口分开核对位宽、阈值穿越与采样沿', () => {
  for (const baud of ['9600','115200']) {
    const rate = inspect('serial-uart',{baud,fixture:'rate'});
    const wire = inspect('serial-uart',{baud,fixture:'wire'});
    near(rate.normal.tx,1e6/baud,.00051);
    near(rate.bad.tx,5e5/baud,.00051);
    near(rate.answers.predict,1e7/baud,.00051);
    assert.equal(wire.normal.tx,wire.bad.tx);
    assert.equal(wire.bad.frame,'无起始位');
  }
  for (const speed of ['100','400']) for (const bus of ['100','150']) {
    const {normal,bad,answers} = inspect('serial-i2c',{speed,bus});
    const cross = (r,x) => -r*bus*1e-12*Math.log(1-x)*1e9;
    near(normal.sda,cross(2200,.7)-cross(2200,.3),.051);
    near(bad.sda,cross(15000,.7)-cross(15000,.3),.051);
    assert.equal(parseInt(answers.predict,16),0x48<<1);
    const limit = speed==='100'?1000:300;
    assert.ok(parseFloat(normal.sda)<=limit && parseFloat(bad.sda)>limit);
    assert.equal(normal.scl,bad.scl);
  }
  for (const mode of ['0','1']) for (const mhz of ['1','4']) {
    const {normal,bad} = inspect('serial-spi',{mode,mhz});
    assert.equal(normal.edge,mode==='0'?'上升沿':'下降沿');
    assert.notEqual(normal.edge,bad.edge);
    near(normal.setup,1e9/(mhz*1e6)/2);
    near(bad.setup,0);
  }
});

test('3.5 B 双端端接、偏置、线对极性和最后停止位的换向窗口', () => {
  for (const pattern of ['mark','space']) {
    const {normal,bad} = inspect('rs485-pair',{pattern});
    near(normal.far,pattern==='mark'?1.5:-1.5);
    near(bad.far,pattern==='mark'?-1.5:1.5);
    assert.equal(normal.near,bad.near);
  }
  for(const id of ['rs485-term','can-physical']) for(const term of ['missing','extra']){
    const {normal,bad} = inspect(id,{term});
    near(normal.term,1/(1/120+1/120));
    near(bad.term,term==='extra'?120/3:120);
  }
  for(const rail of ['5','3.3']){
    const {normal,bad} = inspect('rs485-bias',{rail});
    const delta = r => 1000*rail/(1+2*r*(1/120+1/120));
    near(normal.diff,delta(rail==='5'?470:330),.051);
    near(bad.diff,delta(10000),.051);
    assert.ok(parseFloat(normal.diff)>200 && parseFloat(bad.diff)<200);
  }
  for (const baud of ['9600','115200']) for (const capture of ['early','late']) {
    const {normal,bad,answers} = inspect('rs485-turn',{baud,capture});
    near(normal.stop,1e7/baud,.00051);
    near(normal.reply,12e6/baud,.00051);
    near(normal.de,11e6/baud,.00051);
    near(bad.de,(capture==='early'?8.5e6:13e6)/baud,.00051);
    assert.equal(answers.diagnose,capture==='early'?'过早释放':'过晚释放');
  }
});

test('3.5 C 按位异或求第一处分歧，另验无 ACK、时钟与采样位置', () => {
  const samples = [['near',0x123,0x127],['far',0x310,0x105],['last',0x080,0x081]];
  for(const [pair,a,b] of samples) {
    const r=inspect('can-arbitration',{pair});
    for(const [x,obj] of [[a,r.normal],[a<b?0x456:0x080,r.bad]]){
      const first = 31-Math.clz32(x^b);
      assert.ok(obj.diff.startsWith('ID'+first+' '));
      assert.ok(obj.winner.startsWith(x<b?'甲':'乙'));
      assert.ok(obj.bus.endsWith('总线 '+(Math.min(x,b)>>first).toString(2).padStart(11-first,'0')));
    }
    assert.notEqual(r.normal.winner,r.bad.winner);
  }
  for (const peer of ['silent','standby']) {
    const {normal,bad} = inspect('can-ack',{peer});
    assert.match(normal.ack,/1 \/ 0/);assert.match(bad.ack,/1 \/ 1/);
    assert.equal(normal.peer===bad.peer,peer==='silent');
  }
  for(const rate of ['250','500']) for (const timing of ['segment','prescale']) {
    const {normal,bad} = inspect('can-timing',{rate,timing});
    near(normal.period,1000/rate); near(normal.sample,(1+12)*100/16);
    near(bad.sample,timing==='segment'?7/16*100:81.25);
    near(bad.period,timing==='segment'?1000/rate:2000/rate);
  }
});
