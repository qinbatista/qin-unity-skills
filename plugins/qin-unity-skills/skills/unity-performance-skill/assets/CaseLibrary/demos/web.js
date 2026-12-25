// WebGL captures have one endpoint per visit or press. The shared clock only
// compares those times. No intermediate loads, frames or rewards are inferred.
(function webComparisons() {
  'use strict';

  const colors = ['#9fcaff', '#90f1d1'];
  const amber = '#ffcf83';
  const time = ms => ms.toLocaleString('en-US') + ' ms';
  const position = (ms, end) => 7 + 226 * ms / end;
  const labelsFor = id => id === 'cpu' ? ['等待受理', '点击已受理'] : ['等待首屏', '首屏可见'];

  function conditions(id, index, side) {
    const slowLink = id === 'cache' ? index >= 2 : index === 1;
    const link = slowLink ? '3G' : 'Wi-Fi';
    const cpu = index % 2 ? 'CPU 降速 4×' : 'CPU 原速';
    switch (id) {
      case 'network':
        return {fixed: cpu, header: side ? '1.2 Mbps · 400 ms' : '20 Mbps · 40 ms',
          detail: side ? '模拟 3G' : '模拟 Wi-Fi'};
      case 'cpu':
        return {fixed: link, header: '按住 180 ms',
          detail: (side ? '模拟 CPU 降速 4×' : 'CPU 原速') + '，从按下计至 game.started'};
      case 'cache':
        return {fixed: link + ' · ' + (index % 2 ? '降速 4×' : '原速'),
          header: side ? '压缩运行文件 ×3 · 0 B' : '压缩运行文件 ×3',
          detail: '压缩运行文件为 Data、Wasm 和 Framework JS' + (side
            ? '，回访传输共 0 B。' + (slowLink ? '另取配置 269 B，含开销 569 B' : '配置也已缓存')
            : '，首访和回访使用同一浏览器会话')};
    }
  }

  // A tiny illustrative game viewport, drawn locally even on a fresh offline install.
  function landscape(sky) {
    return `<path fill="url(#${sky})" d="M7 32H233V105H7Z"/>
      <circle cx="187" cy="59" r="23" fill="#ffce96" opacity=".16"/>
      <circle cx="187" cy="59" r="16" fill="#ffe6a4"/>
      <path fill="#b5b3f5" d="M7 82 51 49 71 69 109 42 162 86 207 62 233 80V105H7Z"/>
      <path fill="#655db4" d="M7 82 51 49 40 72 71 69 109 42 96 67 117 62 162 86 207 62 190 92 233 80V105H7Z"/>
      <path fill="#ffe7e0" d="M84 60 109 42 130 60 111 54 102 59 100 54Z"/>
      <path fill="#33457f" d="M7 62 48 81 80 75 130 95 174 76 202 89 233 64V105H7Z"/>
      <path fill="#132d4d" d="M7 90 24 59 21 76 28 68 34 85 46 72 61 92H190L205 71 211 80 221 55 233 87V105H7Z"/>
      <path fill="#3cbdaf" d="M7 90 32 93H64L71 88H165L174 93H208L233 88V105H7Z"/>
      <path fill="#1c4964" d="M7 96 61 98 72 93H164L172 98 233 94V105H7Z"/>
      <path fill="#ccffe1" d="M70 88H165L168 91H67Z"/>
      <path fill="#ffeec3" d="M38 37l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5ZM148 46l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>`;
  }

  function sceneArtwork(id, ready, sky) {
    if (id === 'cpu') {
      // The check marks acceptance, not a completed round.
      return landscape(sky) + `<rect x="81" y="47" width="78" height="41" rx="13" fill="#122842"/>
        <rect x="85" y="50" width="70" height="33" rx="10" fill="${ready ? '#8df0d0' : amber}"/>
        ${ready ? '<path d="M106 67l9 8 18-18" stroke="#133e44" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<path d="M114 56l17 10-17 10Z" fill="#643727"/>'}
        <path d="M139 71l3 26 6-7 7 9 5-4-7-9 9-3Z" stroke="#152948" stroke-width="2" fill="white" stroke-linejoin="round"/>`;
    }
    if (!ready) {
      if (id === 'cache') {
        return ['Data','Wasm','JS'].map((label, i) => `<g transform="translate(${30 + i * 63} 42)">
          <path d="M0 0H41L54 13V53H0Z" fill="#264263" stroke="#91bdef" stroke-width="1.6"/>
          <path d="M41 0V13H54" fill="#91bdef"/>
          <text x="27" y="36" fill="#f0f6ff" font-size="16">${label}</text></g>`).join('');
      }
      return `<circle cx="120" cy="69" r="30" fill="#213750"/>
        <path d="M106 49h28v8l-10 12 10 12v8h-28v-8l10-12-10-12Z" stroke="#daeaff" stroke-width="3" stroke-linejoin="round" fill="none"/>
        <path d="M111 56h18l-9 10ZM110 85l10-9 10 9Z" fill="${amber}"/>`;
    }
    return landscape(sky) + `<g stroke="#183151" stroke-width="2.5" stroke-linejoin="round">
      <path fill="#f06d54" d="M99 69 75 60 80 69 71 75 97 77Z"/>
      <path fill="#ffbf68" d="M94 87V73L89 68V52L94 46 102 52H113L121 46V72L115 76V87H107V82H102V87Z"/>
      <rect x="96" y="57" width="24" height="14" rx="6" fill="#163451"/>
      <path d="M103 62v5m10-5v5" stroke="#c7ffe5" stroke-width="3"/>
      </g><path fill="#fff5ad" d="M155 58l10 10-10 12-10-12Z"/>
      <path fill="#ff9e43" d="M155 62l6 6-6 8-6-8Z"/>`;
  }

  function renderSide(state, side) {
    const {id, index, a, b} = state;
    const {fixed, header, detail} = conditions(id, index, side);
    const hue = colors[side];
    const sky = 'web-sky-' + side;
    const endpoint = side ? b : a;
    const elapsed = Math.min(a, b);
    const end = Math.max(a, b);
    const labels = labelsFor(id);
    const stages = labels.map((label, i) => {
      const visible = Number(elapsed >= endpoint) === i;
      return `<g data-web-state="${i}" opacity="${visible ? 1 : 0}" aria-hidden="true">
        ${sceneArtwork(id, i, sky)}
        <text x="120" y="136" font-size="21" fill="${i ? hue : amber}">${label}</text>
      </g>`;
    });
    return `<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg"
      role="img" data-web-ms="${endpoint}" text-anchor="middle" font-weight="600">
      <title>${fixed}，${header}，${labels[1]} ${time(endpoint)}。${detail}。画面为示意。</title>
      <defs><linearGradient id="${sky}" x2="0" y2="1">
        <stop stop-color="#384894"/><stop offset="1" stop-color="#ff9f92"/>
      </linearGradient></defs>
      <rect x="6" y="3" width="228" height="145" rx="13" fill="#0c192d" stroke="${hue}" stroke-opacity=".42" stroke-width="2"/>
      <g fill="${hue}"><circle cx="19" cy="18" r="3"/><circle cx="29" cy="18" r="3" opacity=".65"/>
        <circle cx="39" cy="18" r="3" opacity=".4"/></g>
      <text fill="#e5f0ff" x="136" y="24" font-size="18">${header}</text>
      ${stages.join('')}
      <path d="M7 105H233" stroke="#506985" stroke-width="2"/>
      <path d="M7 105H${position(endpoint, end)}" stroke="${hue}" stroke-width="3.5"/>
      <circle data-web-cursor="" cx="${position(elapsed, end)}" cy="105" r="4.5" fill="white" stroke="#223455" stroke-width="1.5"/>
    </svg>`;
  }

  window.qinCaseDemo = state => [renderSide(state, 0), renderSide(state, 1)];

  window.qinCaseMounted = state => {
    const {id, index, a, b} = state;
    const chart = document.getElementById('chart');
    const scenes = chart.querySelectorAll('svg[data-web-ms]');
    document.getElementById('web-clock')?.remove();
    if (scenes.length !== 2) return;

    // Only the new range owns a handler. Option changes and reset replace it.
    const {fixed} = conditions(id, index, 0);
    const labels = labelsFor(id);
    const end = Math.max(a, b);
    const clock = document.createElement('div');
    clock.id = 'web-clock';
    clock.style.cssText = 'padding:10px 14px 8px;font-size:14px;border-top:1px solid var(--line)';
    clock.innerHTML = `<div class="row"><label for="web-time">时间轴示意 · ${fixed}</label>
        <output for="web-time" style="white-space:nowrap"></output></div>
      <input id="web-time" type="range" min="0" max="${end}" step="1" value="${Math.min(a, b)}"
        style="margin:0;width:100%;display:block;min-height:32px">
      <div class="row" style="color:var(--sub)"><span>${id === 'cpu' ? '按下' : '打开'} · 0 ms</span>
        <span>${time(end)}</span></div>`;
    chart.after(clock);
    const range = clock.querySelector('input');
    const output = clock.querySelector('output');
    const views = Array.from(scenes, svg => ({
      endpoint: Number(svg.dataset.webMs),
      stages: svg.querySelectorAll('[data-web-state]'),
      cursor: svg.querySelector('[data-web-cursor]')
    }));
    function seek() {
      const now = Number(range.value);
      output.textContent = time(now);
      const status = [];
      for (const {endpoint, stages, cursor} of views) {
        const active = Number(now >= endpoint);
        status.push(labels[active]);
        for (const stage of stages) {
          stage.setAttribute('opacity', Number(stage.dataset.webState) === active ? 1 : 0);
        }
        cursor.setAttribute('cx', position(now, end));
      }
      range.setAttribute('aria-valuetext', time(now) + '，左侧' + status[0] + '，右侧' + status[1]);
    }
    range.oninput = seek;
    seek();
  };
})();
