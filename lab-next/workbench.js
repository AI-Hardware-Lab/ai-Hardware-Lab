/* Each lesson keeps its own live, in-memory workspace while this page stays open. */
(() => {
  'use strict';
  const simulator = new URL('../sim/index.html', document.currentScript.src);
  const guides = {
    loop: {
      title: '1.1　认识电阻 · 接回回线',
      measure: '单击 S1 通断回路。通道一看 R1 压降，通道二看 LED1 电流。把 330 Ω 改成 660 Ω，先预测电流再测量。',
      model: '试学把 LED 压降固定在 2 V，算得 3.94 mA。工作台采用 1.8 V 导通拐点和 3 Ω 斜率电阻，闭合时约 4.50 mA。用 R1 压降除以阻值复核。',
      task: '从空白页串联电源、开关、电阻和 LED，负端接地。也可以载入故障，查出灯为什么太暗。保持电源 3.3 V，恢复约 4.50 mA 和 1.49 V 的电阻压降。'
    },
    cap: {
      title: '1.2　电容充放电',
      measure: '从 0 V 充电。通道一看 C1 电压，通道二看 C1 电流。断开 S1，观察电压保持，再闭合 S2 通过 R2 放电，电流反向。',
      model: '两条支路各用 1 kΩ。这里手动切换开关。先断开 S2 再闭合 S1，点重新仿真可回看充电过程。两只开关同时闭合时，试测分压。',
      task: '从空白页搭一条充电支路。载入故障后，找出充电过慢的原因。保持 3.3 V 和 1 kΩ，恢复到 100 ms 时约 2.09 V。'
    },
    night: {
      title: '2.6　自动夜灯',
      measure: '通道一看 R1 分压，通道二看 LED1 电流。先在课程中调到 1.60 V，再载入参考电路。闭合再断开 S1 模拟变亮，随后对 S2 做同样操作模拟变暗。',
      model: 'RL1 为光敏电阻，U1 为反相施密特触发器。两只开关经电阻短暂拉高或拉低输入。断开后回到原分压，比较灯态。编辑参数会重新仿真。',
      task: '从空白页搭出光敏分压器。载入故障后检查 U1 的输入和输出。修复后回到 1.60 V，松开 S1 应灭，松开 S2 应亮。'
    }
  };
  const panel = document.createElement('dialog');
  panel.className = 'lab-work';
  panel.setAttribute('aria-labelledby', 'work-title');
  panel.innerHTML = `
    <div class="work-tools">
      <b id="work-title"></b>
      <button data-action="tips" aria-controls="work-guide" aria-expanded="true">测量与排错</button>
      <button data-action="ask">元件助手</button>
      <button data-action="blank">空白搭建</button>
      <button data-action="restore">参考电路</button>
      <button data-action="back" autofocus>返回课程</button>
    </div>
    <div class="work-info" id="work-guide">
      <p><strong>动手测量</strong><span></span></p>
      <p><strong>读数说明</strong><span></span></p>
      <p><strong>独立排错</strong><span></span></p>
      <div class="work-check">
        <button data-action="fault">载入故障</button>
        <button data-action="verify">复测电路</button>
        <span role="status" id="work-result"></span>
      </div>
      <p>返回后可继续编辑。点「参考电路」重新载入课程参数。切换可撤销，离开本页前请用「导出」保存工程。</p>
    </div>
    <p class="work-load" role="status">正在打开仿真工作台…</p>`;
  document.body.append(panel);
  const guide = panel.querySelector('.work-info');
  const status = panel.querySelector('.work-load');
  const result = panel.querySelector('#work-result');
  const sessions = new Map();
  let active;
  function send(action) {
    active.frame.contentWindow.postMessage({type:'pulselab-practice', action, settings:active.settings}, '*');
  }
  function toggleGuide(visible) {
    guide.hidden = !visible;
    panel.querySelector('[data-action="tips"]').setAttribute('aria-expanded', String(visible));
  }
  function showStatus() {
    const {ready, failed} = active;
    status.hidden = ready;
    status.textContent = failed
      ? '未能加载工作台。请解压完整项目，保留 lab-next、sim 和根目录脚本后重新打开。'
      : '正在打开仿真工作台…';
    for (const button of panel.querySelectorAll('button[data-action]')) {
      if (!['tips', 'back'].includes(button.dataset.action)) button.disabled = !ready;
    }
  }
  function start(lesson, settings) {
    const frame = document.createElement('iframe');
    frame.title = guides[lesson].title + '仿真工作台';
    const url = new URL(simulator);
    url.search = new URLSearchParams({practice:lesson, ...settings});
    frame.src = url.href;
    const session = {frame, ready:false, failed:false};
    sessions.set(lesson, session);
    panel.append(frame);
    session.timer = setTimeout(() => {
      if (session.ready) return;
      session.failed = true;
      if (active === session) showStatus();
    }, 8000);
    return session;
  }
  window.addEventListener('message', event => {
    if (event.data?.type === 'pulselab-practice-result' && event.source === active?.frame.contentWindow) {
      result.textContent = (event.data.pass ? '本次复测通过。' : '本次读数未达目标。') + event.data.text;
      if (panel.open && !guide.hidden) result.scrollIntoView({block:'nearest', inline:'nearest'});
      return;
    }
    if (event.data?.type !== 'pulselab-practice-ready') return;
    for (const session of sessions.values()) {
      if (session.frame.contentWindow !== event.source) continue;
      clearTimeout(session.timer);
      session.ready = true;
      session.failed = false;
      if (active === session) showStatus();
      if (session.frame.hidden) event.source.postMessage({type:'pulselab-practice', action:'hide'}, '*');
    }
  });
  panel.addEventListener('click', event => {
    const action = event.target.dataset.action;
    if (action === 'back') leave();
    else if (action === 'tips') toggleGuide(guide.hidden);
    else if (action && active.ready) {
      result.textContent = '';
      send(action);
    }
  });
  function leave() {
    if (!panel.open) return;
    if (active.ready) send('hide');
    active.frame.hidden = true;
    panel.close();
  }
  panel.addEventListener('cancel', event => {
    event.preventDefault();
    leave();
  });
  window.addEventListener('hashchange', leave);
  window.openLessonBench = (lesson, settings) => {
    const info = guides[lesson];
    panel.querySelector('#work-title').textContent = info.title;
    const fields = guide.querySelectorAll('p span');
    fields[0].textContent = info.measure;
    fields[1].textContent = info.model;
    fields[2].textContent = info.task;
    if (sessions.get(lesson)?.failed) {
      sessions.get(lesson).frame.remove();
      sessions.delete(lesson);
    }
    const previous = sessions.get(lesson);
    active = previous || start(lesson, settings);
    active.settings = settings;
    result.textContent = '';
    active.frame.hidden = false;
    if (previous?.ready) send('show');
    toggleGuide(!previous && innerHeight >= 600 && innerWidth >= 750);
    showStatus();
    panel.showModal();
  };
})();
