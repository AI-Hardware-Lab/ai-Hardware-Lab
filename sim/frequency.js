/* 线性电路的频率响应。对话框独立计算，只有“应用”会改变原电路。 */
(() => {
  'use strict';
  const color=['#51e1ba','#ffb451'];
  const $=id=>document.getElementById(id);
  const {config,fmt,source,one,parseValue}=CircuitDoc;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const rounded=(v,n=3)=>Number.isFinite(v)?+v.toFixed(n):'—';
  const formatDB=x=>x===-Infinity?'−∞ dB':rounded(x)+' dB';
  function open(doc,{dialog,download,apply,option}){
    const inputs=doc.parts.filter(p=>source(p)||p.type==='dc');
    const outputs=doc.parts.filter(p=>!one(p));
    if(!inputs.length||!doc.wires.length){
      dialog('频率响应','<p>先接入一个电压源、负载和接地端，再进行扫频。也可以打开 RC 低通滤波器示例体验。</p>');return;
    }
    const input=inputs.find(p=>p.id===doc.channels[0].id)||inputs.find(source)||inputs[0];
    const output=outputs.find(p=>p.id===doc.channels[1].id&&p!==input)||outputs.find(p=>p!==input)||input;
    const label=p=>p.id+' · '+config[p.type].name;
    const ranges=[[1,1e6],[10,1e5],[100,1e4],[1,1e3],[1e3,1e6]];
    const select=(id,title,options)=>'<label>'+title+'<select id="'+id+'">'+options+'</select></label>';
    dialog('频率响应',
      '<div class="acFields">'+
      select('acInput','输入电压源',inputs.map(p=>option(p.id,label(p),p===input)).join(''))+
      select('acOutput','输出元件',outputs.map(p=>option(p.id,label(p),p===output)).join(''))+
      select('acRange','扫频范围',ranges.map(([a,b],i)=>option(i,fmt(a,'Hz')+' – '+fmt(b,'Hz'),!i)).join(''))+'</div>'+
      '<div id="acError" class="invalid" role="alert" hidden></div>'+
      '<section id="acResults"><div class="acNumbers">'+
      '<label>读数频率<input id="acMarker" aria-label="读数频率"></label>'+
      '<div><label>电压增益</label><strong id="acDb"></strong></div>'+
      '<div><label>幅值比</label><strong id="acRatio"></strong></div>'+
      '<div><label>相位差</label><strong id="acPhase"></strong></div></div>'+
      '<canvas id="acGraph" tabindex="0" aria-label="幅频与相频特性，可点击读数或用左右方向键调节频率"></canvas>'+
      '<div id="acCutoffs"></div><p>以所选电压源的 1 V 正弦信号作为输入，其他独立源交流量为零。半功率点相对扫频范围内的峰值计算。</p>'+
      '<div class="row"><button id="acCsv" class="outline">'+Art.ico('download',16)+'导出 CSV</button><div class="spacer"></div><button id="acApply" class="primary"></button></div></section>',true);
    const modal=$('modal'),canvas=$('acGraph'),ctx=canvas.getContext('2d');
    modal.classList.add('analysis');
    let result,f=input.freq||1000,lo,hi,sweepWidth,left,right;
    const ratio=x=>Math.log(x/lo)/sweepWidth;
    const frequency=t=>lo*Math.exp(t*sweepWidth);
    function draw(){
      if(!result||!modal.open||!canvas.isConnected)return;
      const w=canvas.clientWidth,h=canvas.clientHeight,dpr=devicePixelRatio||1;
      if(!w||!h)return;
      if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr);
      if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      const slim=w<500;
      left=slim?39:57;right=w-(slim?37:55);
      const top=31,bottom=h-34;
      const maxDB=Math.max(0,result.peak.db);
      const lowDB=Math.min(...result.points.map(p=>p.db));
      const minDB=Math.min(-5,Math.max(maxDB-160,lowDB));
      let step=1;
      while((Math.ceil(maxDB/step)-Math.floor(minDB/step))>6){
        const mag=10**Math.floor(Math.log10(step));
        step=step/mag<1.5?2*mag:step/mag<4?5*mag:10*mag;
      }
      const high=Math.ceil(maxDB/step)*step,low=Math.floor(minDB/step)*step;
      const x=v=>left+ratio(v)*(right-left);
      const y=db=>top+(high-Math.max(low,db))/(high-low)*(bottom-top);
      const ph=v=>top+(180-v)/360*(bottom-top);
      const line=(x1,y1,x2,y2,stroke)=>{
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineWidth=1;ctx.strokeStyle=stroke;ctx.stroke();
      };
      const text=(s,x1,y1,c,align='center')=>{ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(s,x1,y1)};
      ctx.font=(slim?'10.5':'12')+'px Consolas,monospace';ctx.textBaseline='middle';
      text('dB',left-8,14,color[0],'right');text('°',right+10,14,color[1],'left');
      for(let d=low;d<=high;d+=step){
        line(left,y(d),right,y(d),d===0?'#51606d':'#303945');
        text(d,left-9,y(d),color[0],'right');
      }
      for(let phase=-180;phase<=180;phase+=90){
        text(phase,right+7,ph(phase),color[1],'left');
        line(right-6,ph(phase),right,ph(phase),'#ffb45199');
      }
      const decades=Math.round(Math.log10(hi/lo));
      const skip=decades*(slim?44:57)>right-left?2:1;
      for(let i=0;i<=decades;i++){
        const base=lo*10**i;
        if(i<decades)for(const mult of [2,3,4,5,6,7,8,9]){
          line(x(base*mult),top,x(base*mult),bottom,'#ffffff08');
        }
        line(x(base),top,x(base),bottom,'#303945');
        if(i%skip===0||i===decades)text(fmt(base,'Hz'),x(base),bottom+17,'#a8b7c6');
      }
      ctx.save();ctx.beginPath();ctx.rect(left-2,top-2,right-left+4,bottom-top+4);ctx.clip();
      for(const [j,key] of ['db','phase'].entries()){
        ctx.beginPath();ctx.lineJoin='round';ctx.lineWidth=2.2;ctx.strokeStyle=color[j];
        let prev;
        for(const p of result.points){
          const v=p[key];
          if(v==null){prev=null;continue}
          const py=j?ph(v):y(v);
          if(prev==null||(j&&Math.abs(prev-v)>180))ctx.moveTo(x(p.frequency),py);
          else ctx.lineTo(x(p.frequency),py);
          prev=v;
        }
        ctx.stroke();
      }
      ctx.setLineDash([4,4]);
      for(const pt of result.cutoffs){
        line(x(pt.frequency),top,x(pt.frequency),bottom,'#aebcce70');
      }
      ctx.restore();
      const p=result.at(f),px=x(f);
      line(px,top-5,px,bottom,'#ebf3fe99');
      for(const [j,py] of [y(p.db),ph(p.phase)].entries()){
        if(j&&p.phase==null)continue;
        ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.fillStyle=color[j];ctx.fill();
        ctx.lineWidth=1.8;ctx.strokeStyle='#142029';ctx.stroke();
      }
      if(document.activeElement!==$('acMarker'))$('acMarker').value=fmt(f,'Hz');
      $('acDb').textContent=formatDB(p.db);$('acRatio').textContent=+p.gain.toPrecision(5)+'×';
      $('acPhase').textContent=p.phase==null?'—':rounded(p.phase,2)+'°';
    }
    function recompute(){
      [lo,hi]=ranges[+$('acRange').value];
      f=clamp(f,lo,hi);sweepWidth=Math.log(hi/lo);
      const src=inputs.find(p=>p.id===$('acInput').value);
      $('acApply').hidden=!source(src);$('acApply').textContent='将频率应用到 '+src.id;
      $('acError').hidden=true;
      try{
        result=CircuitEngine.sweep(doc,src.id,$('acOutput').value,lo,hi);
        $('acResults').hidden=false;
        const half=result.cutoffs;
        $('acCutoffs').innerHTML='<span>半功率点</span>'+(half.length?half.map(p=>'<button data-freq="'+p.frequency+'">'+fmt(p.frequency,'Hz')+'</button>').join(''):'<span>此范围内无交点</span>')+
          (ratio(result.peak.frequency)>.001&&ratio(result.peak.frequency)<.999?'<span>峰值频率</span><button data-freq="'+result.peak.frequency+'">'+fmt(result.peak.frequency,'Hz')+'</button>':'');
        $('acCutoffs').querySelectorAll('button').forEach(b=>b.onclick=()=>{f=+b.dataset.freq;draw()});
        draw();
      }catch(err){
        result=null;$('acResults').hidden=true;$('acError').hidden=false;$('acError').textContent=err.message;
      }
    }
    const update=e=>{
      const r=canvas.getBoundingClientRect();
      f=clamp(frequency(clamp((e.clientX-r.x-left)/(right-left),0,1)),lo,hi);draw();
    };
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);update(e)};
    canvas.onpointermove=e=>{if(e.buttons||e.pointerType==='touch')update(e)};
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      f=clamp(f*(e.key==='ArrowRight'?1.025:1/1.025),lo,hi);draw();e.preventDefault();
    };
    $('acMarker').onfocus=e=>e.target.select();
    $('acMarker').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
    $('acMarker').onchange=e=>{
      const v=parseValue(e.target.value,'Hz')?.value;
      if(Number.isFinite(v)&&v>0)f=clamp(v,lo,hi);
      e.target.value=fmt(f,'Hz');draw();
    };
    $('acInput').onchange=()=>{f=inputs.find(p=>p.id===$('acInput').value).freq||f;recompute()};
    $('acOutput').onchange=$('acRange').onchange=recompute;
    $('acCsv').onclick=()=>{
      const rows=[['频率 (Hz)','电压幅值比','增益 (dB)','相位差 (°)'],...result.points.map(p=>[p.frequency,p.gain,p.db,p.phase])];
      download('\ufeff'+rows.map(r=>r.join(',')).join('\r\n'),' - 频率响应.csv','text/csv;charset=utf-8');
    };
    $('acApply').onclick=()=>{modal.close();apply($('acInput').value,+f.toPrecision(8))};
    recompute();
    const observer=new ResizeObserver(draw);observer.observe(canvas);
    modal.addEventListener('close',()=>{observer.disconnect();modal.classList.remove('analysis')},{once:true});
  }
  globalThis.Frequency={open};
})();
