/* 示波器直接读取求解器的采样快照。时间轴显示 8 格，光标吸附到实际采样点。 */
(() => {
  'use strict';

  const canvas = document.getElementById('chart');
  const tip = document.getElementById('tip');
  const ctx = canvas.getContext('2d');
  const colors = ['#51e1ba', '#ffb451'];
  const prefixes = ['f','p','n','μ','m','','k','M','G','T'];
  const axes = new Map();
  let latest, cursor;

  function prefix(value, unit) {
    const max = unit === 's' ? 0 : 4;
    const power = value ? Math.min(max, Math.max(-5, Math.floor(Math.log10(Math.abs(value)) / 3 + 1e-10))) : 0;
    return {factor: 1000**power, unit: prefixes[5 + power] + unit};
  }

  function metric(value, unit, digits = 3) {
    if (!Number.isFinite(value)) return '—';
    const v = +value.toPrecision(digits);
    const p = prefix(v, unit);
    return +(v / p.factor).toPrecision(digits) + ' ' + p.unit;
  }

  const formatTime = (v, digits = 3) => metric(v, 's', digits);

  // 对每个量纲分别自动选档。收缩量程时留出回差，防止峰值附近反复换档。
  function makeAxis(channels, unit, sampleTime, steps, other) {
    const traces = channels.filter(t => t.unit === unit);
    const key = traces.map(t => t.index + '-' + t.id + '-' + t.mode).join(',');
    const peak = Math.max(...traces.map(t => t.peak));
    const prev = axes.get(unit);
    let limit = unit === 'V' ? 6 : .006;
    if (peak > 1e-13) {
      const need = peak * 1.065;
      const magnitude = 10 ** Math.floor(Math.log10(need));
      limit = [1,1.2,1.5,1.8,2.4,3,3.6,4.5,6,7.5,9,10].find(n => n * magnitude >= need) * magnitude;
    }
    if (prev && prev.key === key && sampleTime >= prev.sampleTime && peak > prev.limit * .61 && peak <= prev.limit * .964) {
      limit = prev.limit;
    }
    axes.set(unit, {limit, sampleTime, key});
    // 不同量纲的两条直流轨迹落在一起时，只调整右侧刻度，保留原始读数。
    if (other && peak > 0 && Math.abs(peak / limit - other.peak / other.limit) < .13 &&
        [other,traces[0]].every(t => t.values.every(v => Math.abs(v - t.values[0]) < t.peak * .001))) {
      limit *= 1.25;
    }
    const p = prefix(limit, unit);
    const label = i => +(limit * i / steps / p.factor).toPrecision(4) + ' ' + p.unit;
    let width = 0;
    for (let i = -steps; i <= steps; ++i) width = Math.max(width, ctx.measureText(label(i)).width);
    traces.forEach(t => t.limit = limit);
    return {label, width: Math.ceil(width), color: traces[0].color};
  }

  function draw(doc, samples) {
    latest = {doc, samples};
    const w = canvas.clientWidth, h = canvas.clientHeight;
    tip.hidden = true;
    if (w < 120 || h < 60) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = (w < 450 || h < 155 ? 11 : 12) + 'px Consolas, "SFMono-Regular", monospace';
    ctx.textBaseline = 'middle';
    const snap = x => (Math.round(x * dpr - .5) + .5) / dpr;
    const line = (a,b,c,d) => {
      ctx.moveTo(snap(a),snap(b));
      ctx.lineTo(snap(c),snap(d));
    };
    const span = 8 * doc.base, end = samples.at(-1)?.time || 0;
    const full = end >= span * (1 - 1e-8);
    const start = full ? end - span : 0;
    const rows = [];
    for (let j = 0; j < doc.channels.length; ++j) {
      const {id, mode, show} = doc.channels[j];
      if (!show || !id || (samples.length && !samples.at(-1).readings[id])) continue;
      const values = new Float64Array(samples.length);
      let peak = 0, lo = 0, hi = 0;
      for (let i = 0; i < samples.length; ++i) {
        const v = samples[i].readings[id]?.[mode];
        values[i] = v;
        if (Number.isFinite(v)) {lo = Math.min(lo, v);hi = Math.max(hi, v)}
      }
      peak = Math.max(-lo, hi);
      rows.push({id, mode, values, peak, lo, hi, unit: mode === 'i' ? 'A' : 'V', index: j, color: colors[j]});
    }

    const top = h < 155 ? 8 : 11;
    const bottom = h - (h < 155 ? 25 : 31);
    const steps = bottom - top >= 120 ? 3 : 2;
    const mid = (bottom + top) / 2, half = mid - top;
    const units = [...new Set(rows.map(t => t.unit))];
    // Gate drive and load current can be virtually coincident in a PWM circuit.
    // Give each its own zero line while sharing the exact same sampling times.
    const stacked=units.length===2 && bottom-top>=78 &&
      rows.some(t=>doc.parts.some(p=>p.id===t.id&&(p.type==='nmos'||p.type==='pmos')));
    const yAxes = units.map((u,k) => {
      if(!stacked)return makeAxis(rows,u,end,steps,k?rows[0]:null);
      const s=rows[k], min=s.lo < -1e-13, max=s.hi > 1e-13;
      const ticks=min&&max?1:steps;
      const axis=makeAxis(rows,u,end,ticks,null);
      const y0=k?mid+10:top,y1=k?bottom:mid-10;
      const start=min?-ticks:0,endTick=max||!min?ticks:0;
      const pitch=(y1-y0)/(endTick-start);
      s.center=y1+start*pitch;s.amplitude=ticks*pitch;
      axis.ticks=[];
      for(let i=start;i<=endTick;i++)axis.ticks.push([i,s.center-i*pitch]);
      return axis;
    });
    const time = prefix(span, 's');
    const timeLabel = i => +((i - (full ? 8 : 0)) * doc.base / time.factor).toPrecision(4) + ' ' + time.unit;
    const edge = w < 500 ? 8 : 15;
    const left = (yAxes[0]?.width || 28) + edge + 9;
    const right = w - (yAxes[1] ? yAxes[1].width + 9 + edge : Math.max(edge + 7, Math.ceil(ctx.measureText(timeLabel(8)).width / 2) + 4));
    const px = (right - left) / 8, py = half / steps;
    const toX = t => left + (t - start) / span * (right - left);
    const toY = (series, v) => (series.center??mid) - (series.amplitude??half) * v / series.limit;

    // 亮度按小格、整格、零轴递增。窄屏只减少刻度标签，保持每格时长不变。
    ctx.lineWidth = 1 / dpr;
    ctx.beginPath();
    for (let i = 1; i < 32; ++i) if (i % 4 !== 0)
      line(left + i * px / 4, top, left + i * px / 4, bottom);
    if(!stacked)for (let i = 1; i < steps * 4; i += 2)
      line(left, top + i * py / 2, right, top + i * py / 2);
    ctx.strokeStyle = '#ffffff0a';
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 8; ++i)
      line(left + i * px, top, left + i * px, bottom);
    if(stacked)for(const a of yAxes)for(const [,y] of a.ticks)line(left,y,right,y);
    else for (let i = -steps; i <= steps; ++i)
      line(left, mid - i * py, right, mid - i * py);
    ctx.strokeStyle = '#92a4bf33';
    ctx.stroke();
    ctx.beginPath();
    if(stacked)for(const s of rows)line(left,s.center,right,s.center);
    else line(left,mid,right,mid);
    ctx.strokeStyle = '#a1b4ca50';
    ctx.stroke();
    yAxes.forEach((a,k) => {
      ctx.textAlign = k ? 'left' : 'right';
      ctx.fillStyle = yAxes.length === 1 ? '#97a4b5' : a.color;
      if(stacked)for(const [i,y] of a.ticks)ctx.fillText(a.label(i),k?right+9:left-9,y);
      else for (let i = -steps; i <= steps; ++i)
        ctx.fillText(a.label(i), k ? right + 9 : left - 9, mid - i * py);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#97a4b5';
    let widest = 0;
    for (let i = 0; i <= 8; ++i) widest = Math.max(widest, ctx.measureText(timeLabel(i)).width);
    let stride = 1;
    while (stride < 8 && px * stride < widest + 12) stride *= 2;
    for (let i = 0; i <= 8; i += stride) ctx.fillText(timeLabel(i), left + i * px, (bottom + h) / 2 + 1);

    if (!rows.length || !samples.length) {
      if (!rows.length) {
        ctx.font = '13px system-ui';
        ctx.fillStyle = '#a0acbd';
        const inactive = doc.channels.some(c=>c.show&&c.id);
        ctx.fillText(inactive?'测量元件未连接到参考地':'请选择要显示的通道', (left + right) / 2, mid - 12);
      }
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 1,top - 1,right - left + 2,bottom - top + 2);
    ctx.clip();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const s of rows) {
      ctx.beginPath();
      let connected = false;
      for (let i = 0; i < samples.length; ++i) {
        if (!Number.isFinite(s.values[i])) {connected = false; continue}
        const x = toX(samples[i].time), y = toY(s, s.values[i]);
        if (connected) ctx.lineTo(x, y);
        else ctx.moveTo(x,y);
        connected = true;
      }
      if (samples.length === 1 && connected) ctx.lineTo(toX(samples[0].time) + 1, toY(s, s.values[0]));
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = .085;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = w < 500 ? 1.7 : 2;
      ctx.stroke();
    }
    ctx.restore();

    if (!cursor || cursor.x < left || cursor.x > right || cursor.y < top || cursor.y > bottom ||
        cursor.x > toX(end) + 1 || cursor.x < toX(samples[0].time) - 1) return;
    const t = start + span * (cursor.x - left) / (right - left);
    let first = 0, last = samples.length - 1;
    while (first < last) {
      const k = (first + last) >> 1;
      if (samples[k].time < t) first = k + 1;
      else last = k;
    }
    const i = first && t - samples[first - 1].time < samples[first].time - t ? first - 1 : first;
    const x = toX(samples[i].time);
    ctx.save();
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    line(x,top,x,bottom);
    line(left,cursor.y,right,cursor.y);
    ctx.strokeStyle = '#d9e8f980';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    let html = '<div>t = ' + formatTime(samples[i].time, 6) + '</div>';
    if (full && h >= 115) html += '<div>Δt = ' + formatTime(samples[i].time - end, 4) + '</div>';
    for (const s of rows) {
      const v = s.values[i];
      if (!Number.isFinite(v)) continue;
      ctx.beginPath();
      ctx.arc(x, toY(s, v), 4, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.strokeStyle = '#111821';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      html += '<div style="color:' + s.color + '">CH' + (s.index + 1) + ' &nbsp;' + metric(v, s.unit, 4) + '</div>';
    }
    tip.innerHTML = html;
    tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(2, x + tw + 18 < w ? x + 14 : x - tw - 14) + 'px';
    tip.style.top = Math.max(2, Math.min(cursor.y - th / 2, h - th - 2)) + 'px';
  }

  const paint = () => { if (latest) draw(latest.doc, latest.samples) };
  canvas.addEventListener('pointermove', e => {
    cursor = {x: e.offsetX, y: e.offsetY};
    paint();
  });
  canvas.addEventListener('pointerleave', () => {cursor = null; paint()});
  new ResizeObserver(paint).observe(canvas);
  globalThis.Scope = {draw, formatTime, metric};
})();
