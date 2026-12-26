// Recorded endpoints come from RenderingCases.cs and QinWaterReuseReplay.cs.
// Timing between endpoints is an instructional replay, independent of Unity frames.
(() => {
  'use strict';

  if (typeof document !== 'undefined' && document.currentScript?.src) {
    const related = {hits:'24#chain-hit',emit:'25#impact-sparks',water:'32#water-ring'};
    const menu = document.createElement('nav');
    const link = document.createElement('a');
    menu.className = 'runtime-code';
    link.href = new URL('runtime.html?from='+related[document.body.dataset.case],document.currentScript.src);
    link.target = '_top';
    link.textContent = '查看特效代码';
    menu.append(link);
    document.querySelector('main').after(menu);
  }

  const ink = '#10192a', white = '#e7f2ff', gold = '#ffd589';
  const colors = ['#ff6067', '#55f1ae', '#4da4ff'];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = n => Math.round(n * 100) / 100;
  const ramp = (frame, from, to) => clamp((frame - from) / (to - from), 0, 1);
  function ease(t) {
    return t * t * (3 - 2 * t);
  }
  const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('');
  const text = (x, y, label, color = white, align = 'middle', size = 17) =>
    `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="600" text-anchor="${align}">${label}</text>`;
  const circle = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const line = (d, color, width = 1) =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  function scene(label, body) {
    return `<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${body}</svg>`;
  }

  function stage(key, columns, pan = 0) {
    return `<defs>
      <clipPath id="${key}-clip"><rect width="240" height="120" rx="10"/></clipPath>
      <linearGradient id="${key}-sky" x2="0" y2="1">
        <stop stop-color="#0c1425"/><stop offset=".61" stop-color="#162b48"/>
        <stop offset=".62" stop-color="#304866"/><stop offset="1" stop-color="#0f1b31"/>
      </linearGradient>
      ${colors.map((color, i) => `<radialGradient id="${key}-light${i}">
        <stop stop-color="${color}"/><stop offset=".4" stop-color="${color}" stop-opacity=".46"/>
        <stop offset="1" stop-color="${color}" stop-opacity="0"/>
      </radialGradient>`).join('')}
    </defs>
    <g clip-path="url(#${key}-clip)">
      <rect width="240" height="120" fill="url(#${key}-sky)"/>
      <g opacity=".46">${line('M0 76H240M0 83H240M0 94H240M0 111H240', '#466080')}</g>
      <g data-world="" transform="translate(${round(-240 * pan)} 0)">
        <g opacity=".5">${repeat(columns, j => {
          const x = j * 24 - 24;
          return line(`M${x} 76v-${j % 5 ? 9 : 22}m0 ${j % 5 ? 9 : 22}l-18 53`, '#577694');
        })}</g>`;
  }

  // Each glyph represents one particle. The glint and halo move with its core.
  function spark(key, i, x) {
    const c = colors[i], light = `url(#${key}-light${i})`;
    return `<g data-hit="${i}" transform="translate(${x} 60)">
      <g data-flash="">
        <ellipse cy="32" rx="31" ry="6" fill="${light}" opacity=".6"/>
        ${circle(0, 0, 36, light)}
        <g data-rays="">${repeat(10, j => {
          const length = 18 + ((j + i * 2) * 7 % 11);
          return `<path fill="${c}" transform="rotate(${36 * j + 7 * i})" d="M-1 -15L0 -${length}L1 -15Z"/>`;
        })}</g>
        <circle r="13" fill="none" stroke="${c}" stroke-width="1.5"/>
        ${circle(0, 0, 10, c)}
        <path d="M-17 0L-4 -3L0 -15L4 -3L17 0L4 3L0 15L-4 3Z" fill="#fff" opacity=".9"/>
        ${circle(0, 0, 4, '#fff')}
      </g>
    </g>`;
  }

  // The orthographic camera is one world unit wide. Keep the overview in world
  // space while the view moves 0.92 units to the right and returns before expiry.
  const positions = [-.25, .25, .485];
  function impactScene(side, index) {
    const key = `fx-hits-${side}`, pan = index === 1 ? .92 : 0, alive = index !== 2;
    const marks = positions.map((p, i) => spark(key, i, round(240 * (p + .5)))).join('');
    const dots = positions.map((p, i) => circle(round(10 + (p + .5) * 114), 138, 4.5, colors[i])).join('');
    return scene(`VFX 示意，${['同帧三色命中','镜头右移，蓝点移至左侧','粒子已回收'][index]}`,
      stage(key, 22, pan) + `<g data-live="" opacity="${+alive}">${marks}</g></g>
        <path d="M8 40V30h11M221 30h11v10M8 87v11h11M221 98h11V87" stroke="#a1c9ed" stroke-width="1.4" fill="none"/>
        ${text(12, 20, 'VFX 示意', white, 'start')}
        <g data-camera="">${text(228, 20, pan ? '镜头 +0.92' : '镜头 0', gold, 'end')}</g>
      </g>
      <rect x="3" y="124" width="234" height="28" rx="8" fill="${ink}"/>
      ${line('M10 138H230', '#42516a', 2)}
      <g data-field="" transform="translate(${round(pan * 114)} 0)">
        <rect x="10" y="128" width="114" height="20" rx="4" fill="#ffd589" fill-opacity=".09" stroke="${gold}" stroke-width="1.6"/>
      </g>
      <g data-dots="" opacity="${+alive}">${dots}</g>`);
  }

  // The host starts at 0 and moves to 4. Both bursts use absolute EmitParams,
  // including the final green particle at +1 after the first pair expires.
  const worldX = x => 72 + 35 * x;
  function emitterScene(side, index) {
    const key = `fx-emit-${side}`;
    const bursts = [-1, 1].map((x, i) =>
      `<g data-particle="${i}" opacity="${+(index === 0 || (index === 2 && i === 1))}">
        ${spark(key, i, worldX(x))}
      </g>`).join('');
    return scene(`World 示意，${['红绿粒子停在原位','两个粒子已过期','重新发射绿色粒子'][index]}`,
      stage(key, 13) + `${bursts}
        <path d="M72 105H202" stroke="${gold}" stroke-width="1.6" stroke-dasharray="4 5" fill="none"/>
        ${line('M187 99l8 6-8 6', gold, 2)}
        <g data-emitter="" transform="translate(${worldX(4)} 0)">
          <path fill="#7c5e37" d="M-15 106L-10 96H10L15 106V111H-15Z"/>
          <rect x="-9" y="89" width="18" height="12" rx="3" fill="#dea85d"/>
          <ellipse cy="90" rx="9" ry="3.2" fill="${gold}"/>
          <rect x="-15" y="103" width="30" height="5" rx="2" fill="${gold}"/>
          ${line('M-5 80L0 85L5 80', gold, 2)}
        </g>
      </g>
      ${text(12, 20, 'World 示意', white, 'start')}
      <g data-host="">${text(228, 20, '宿主 X 4', gold, 'end')}</g>
      </g>
      ${line('M10 126H230', '#89a4c4')}
      ${repeat(6, j => {
        const x = worldX(j - 1);
        return line(`M${x} 123v6`, '#bdd3ea') +
          text(x, 148, ['−1', '0', '+1', '', '', '4'][j], j === 5 ? gold : white);
      })}`);
  }

  // Both sides repeat the same RockImpact sample. WaterReuse.json separately
  // counts unique object identities across four casts. It contains no footage.
  // Source: unity-effects-skill/assets/fluid-subjects/RockImpact.mp4 (84 frames).
  // ffmpeg -i RockImpact.mp4 -vf 'crop=320:144:310:218,tile=12x7' -frames:v 1 sheet.png
  // cwebp -m 6 -q 91 sheet.png -o rock-impact.webp
  const framesPerCast = 84, impactFrame = 28;
  function filmView(frame) {
    return `${(frame % 12) * 320} ${Math.floor(frame / 12) * 144} 320 144`;
  }
  function resourceSymbol(index, c) {
    if (index === 0) return `<circle r="7" stroke="${c}" stroke-width="2" fill="none" stroke-dasharray="9 2"/>` + circle(0, 0, 3, c);
    if (index === 1) return `<rect x="-8" y="-7" width="16" height="14" rx="2" fill="none" stroke="${c}" stroke-width="1.6"/>` +
      line('M-7 2Q-4 -4 0 0T7 -2', c, 2);
    return repeat(6, j => circle(-6 + j % 3 * 6, j < 3 ? -3 : 3, 2.2, c));
  }
  function waterScene(side, index) {
    const kind = ['求解器', '液膜纹理', '粒子缓冲'][index], key = `fx-water-${side}`;
    const ids = side ? 'AAAA' : 'ABCD';
    const history = repeat(4, j => {
      const c = ['#8ce6d9', '#99c3ff', '#c6a5ff', '#ffcc82'][side ? 0 : j];
      return `<g data-allocation="${ids[j]}" transform="translate(${30 + j * 60} 134)">
        <rect x="-26" y="-16" width="52" height="32" rx="7" fill="${ink}" stroke="${c}" stroke-width="1.4"/>
        <g transform="translate(-10 0)">${resourceSymbol(index, c)}</g>
        ${text(11, 6, ids[j], c, 'middle', 18)}
      </g>`;
    });
    return scene(`Unity 水花片段，${kind}实例示意，${ids.split('').join('、')}`,
      `<desc>两侧同步重放同一段 RockImpact。字母表示每次使用的实例，相同字母代表复用。</desc>
      <defs>
        <clipPath id="${key}"><rect width="240" height="108" rx="10"/></clipPath>
        <linearGradient id="${key}-shade" x2="0" y2="1">
          <stop stop-color="#091825" stop-opacity=".95"/><stop offset="1" stop-color="#091825" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g clip-path="url(#${key})">
        <svg data-film="" width="240" height="108" viewBox="${filmView(impactFrame)}" overflow="hidden">
          <image href="../../demos/effects/rock-impact.webp" width="3840" height="1008"/>
        </svg>
        <rect width="240" height="30" fill="url(#${key}-shade)"/>
        ${text(10, 19, 'Unity 片段', white, 'start')}
        ${text(230, 19, kind, '#bfe5ff', 'end')}
      </g>
      ${history}
      <path data-cursor="" transform="translate(180 0)" d="M23 108h14l-7 7Z" fill="${gold}"/>`);
  }

  const timelines = {
    hits: {stops: [12, 60, 114], names: ['三色命中', '右移后', '已回收'], end: 114},
    emit: {stops: [40, 84, 114], leadIn: [0, 30], names: ['两处留存', '已过期', '再次发射'], end: 114},
    water: {stops: [0, 1, 2, 3].map(i => framesPerCast * i + impactFrame), end: framesPerCast * 4 - 1}
  };
  function demo({id, index}) {
    const draw = {hits: impactScene, emit: emitterScene, water: waterScene}[id];
    if (!draw) return;
    return [draw(0, id === 'water' ? index : 0), draw(1, index)];
  }

  function glint(g, age) {
    const live = age >= 0;
    g.setAttribute('opacity', live ? 1 : 0);
    if (!live) return;
    const burst = Math.max(0, 1 - age / 12);
    const scale = round(1 + .45 * burst * burst + .035 * Math.sin(age * .36));
    g.querySelector('[data-flash]').setAttribute('transform', `scale(${scale})`);
    g.querySelector('[data-rays]').setAttribute('transform', `rotate(${round(18 * (1 - burst))})`);
  }

  function drawHits(svg, t) {
    const pan = .92 * (ease(ramp(t, 22, 51)) - ease(ramp(t, 70, 94)));
    const live = t < 106;
    svg.querySelector('[data-world]').setAttribute('transform', `translate(${round(-240 * pan)} 0)`);
    svg.querySelector('[data-field]').setAttribute('transform', `translate(${round(114 * pan)} 0)`);
    svg.querySelector('[data-camera] text').textContent = pan ? '镜头 +' + round(pan) : '镜头 0';
    svg.querySelector('[data-live]').setAttribute('opacity', round(1 - ramp(t, 96, 106)));
    svg.querySelector('[data-dots]').setAttribute('opacity', +live);
    svg.querySelectorAll('[data-hit]').forEach(g => glint(g, t));
  }

  function drawEmitter(svg, t) {
    const x = 4 * ease(ramp(t, 8, 30));
    svg.querySelector('[data-emitter]').setAttribute('transform', `translate(${round(worldX(x))} 0)`);
    svg.querySelector('[data-host] text').textContent = '宿主 X ' + round(x);
    glint(svg.querySelector('[data-particle="0"]'), t < 72 ? t : -1);
    glint(svg.querySelector('[data-particle="1"]'), t >= 96 ? t - 96 : t < 72 ? t - 32 : -1);
  }

  function drawWater(pair, t, previous) {
    const cast = Math.floor(t / framesPerCast), frame = t % framesPerCast;
    for (const svg of pair) {
      svg.querySelector('[data-film]').setAttribute('viewBox', filmView(frame));
      if (cast === previous) continue;
      svg.querySelector('[data-cursor]').setAttribute('transform', `translate(${cast * 60} 0)`);
      svg.querySelectorAll('[data-allocation]').forEach((g, j) => {
        g.setAttribute('opacity', j > cast ? .32 : j === cast ? 1 : .77);
        g.querySelector('rect').setAttribute('stroke-width', j === cast ? 2.6 : 1.4);
      });
    }
    return cast;
  }

  // A null selection denotes an interpolated frame without a recorded reading.
  function phase(id, t) {
    if (id === 'water') {
      const cast = Math.floor(t / framesPerCast) + 1;
      return {label: t % framesPerCast < 81 ? `第 ${cast} 次` : cast < 4 ? '已停算' : '已释放'};
    }
    if (id === 'hits') {
      if (t > 22 && t < 51) return {index: null, label: '镜头右移'};
      if (t > 70 && t < 106) return {index: null, label: t < 94 ? '镜头归位' : '粒子消退'};
      return {index: t < 51 ? 0 : t < 106 ? 1 : 2};
    }
    if (t < 32) return {index: null, label: t < 8 ? '首次发射' : t < 30 ? '移动宿主' : '宿主到位'};
    return {index: t < 72 ? 0 : t < 96 ? 1 : 2};
  }

  // Keep this toolbar outside #chart. The shared selector replaces both figures
  // synchronously, including when the playhead reaches a recorded observation.
  function toolbar(chart, timeline) {
    const bar = document.createElement('div');
    bar.className = 'qin-fx-playback';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '特效回放');
    bar.style.cssText = 'display:flex;align-items:center;gap:clamp(4px,1.6vw,10px);padding:8px 10px;border-top:1px solid var(--line)';
    bar.innerHTML = `<button type="button" style="padding:0;min-width:40px;height:40px;line-height:1"></button>
      <input type="range" min="0" max="${timeline.end}" step="1" aria-label="定位回放" style="margin:0;min-width:0;flex:1;height:40px;cursor:pointer">
      <output style="font-size:14px;white-space:nowrap;text-align:center;min-width:${timeline === timelines.water ? 7.8 : 4.3}em"></output>
      <button type="button" aria-label="下一步" title="下一步" style="padding:0;min-width:40px;height:40px;line-height:1">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M3 2l10 7-10 7zm10 0h2v14h-2z"/></svg>
      </button>`;
    chart.after(bar);
    return bar;
  }

  let dispose, selecting = false;
  function mount({id, index}) {
    if (selecting) return;
    dispose?.();
    const timeline = timelines[id];
    if (!timeline || typeof document === 'undefined') return;
    const chart = document.getElementById('chart');
    if (!chart || chart.querySelectorAll('svg.scene').length !== 2) return;
    const bar = toolbar(chart, timeline);
    const [play, step] = bar.querySelectorAll('button');
    const slider = bar.querySelector('input'), status = bar.querySelector('output');
    const options = document.querySelectorAll('#options button');
    const water = id === 'water';
    const steps = [...(timeline.leadIn || []), ...timeline.stops];
    let t = timeline.stops[water ? 3 : index], selected = index;
    let animation = 0, initial = true, restore, previousCast;

    function playing(active) {
      const name = active ? '暂停' : (initial || t === timeline.end) ? '回放' : '继续';
      play.title = name;
      play.setAttribute('aria-label', name);
      play.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="${active ? 'M3 2h4v14H3zm8 0h4v14h-4z' : 'M4 2l12 7-12 7z'}"/></svg>`;
    }

    function pause() {
      if (animation) window.cancelAnimationFrame(animation);
      animation = 0;
      playing(false);
    }

    function select(i) {
      if (i === selected || !options[i]) return;
      selecting = true;
      try {
        options[i].click();
        selected = i;
      } finally {
        selecting = false;
      }
    }

    function seek(frame) {
      t = clamp(Math.round(frame), 0, timeline.end);
      slider.value = t;
      const point = phase(id, t);
      const label = point.label || timeline.names[point.index];
      const statusText = (water ? '编号示意 · ' : '') + label;
      if (status.textContent !== statusText) {
        status.textContent = statusText;
        slider.setAttribute('aria-valuetext', statusText);
      }
      if (!water && point.index != null) {
        restore?.();
        select(point.index);
      }
      const pair = chart.querySelectorAll('svg.scene');
      if (pair.length !== 2) return;
      if (water) {
        previousCast = drawWater(pair, t, previousCast);
        return;
      }
      // Never turn interpolation into a measured pixel count or particle sample.
      if (point.index === null) {
        const caption = pair[1].parentElement.querySelector('figcaption');
        const value = pair[1].parentElement.querySelector('b');
        if (caption && value && !restore) {
          const original = caption.textContent, nodes = Array.from(value.childNodes);
          const fields = ['mark','metric','result','note','formula'].map(key=>document.getElementById(key));
          const saved = fields.map(field=>field.textContent);
          fields[0].textContent = '过程示意';
          fields[1].textContent = '回放进度';
          fields[3].textContent = '过渡帧没有实测读数。停在记录点查看对应数据。';
          fields[4].textContent = '';
          options.forEach(button=>button.setAttribute('aria-pressed','false'));
          restore = () => {
            if (caption.isConnected!==false) {
              caption.textContent = original;
              value.replaceChildren(...nodes);
              fields.forEach((field,i)=>field.textContent=saved[i]);
              options[selected].setAttribute('aria-pressed','true');
            }
            restore = null;
          };
          value.textContent = '—';
          caption.textContent = '过程示意';
        }
        document.getElementById('result').textContent = label;
        pair[1].setAttribute('aria-label', '过程示意，' + label);
      } else {
        pair[1].setAttribute('aria-label', '示意，' + label);
      }
      if (id === 'hits') drawHits(pair[1], t);
      else drawEmitter(pair[1], t);
    }

    function manual(frame) {
      initial = false;
      seek(frame);
      pause();
    }
    slider.oninput = () => manual(Number(slider.value));
    step.onclick = () => manual(steps.find(stop => stop > t) ?? steps[0]);
    play.onclick = () => {
      if (animation) return pause();
      if (initial || t === timeline.end) seek(0);
      initial = false;
      const start = t;
      let epoch;
      function tick(now) {
        if (!bar.isConnected) return detach();
        epoch ??= now;
        const frame = start + Math.floor((now - epoch) * 30 / 1000);
        if (frame !== t) seek(frame);
        if (t === timeline.end) pause();
        else animation = window.requestAnimationFrame(tick);
      }
      playing(true);
      animation = window.requestAnimationFrame(tick);
    };

    function stopHidden() {
      if (document.hidden) pause();
    }
    document.addEventListener('visibilitychange', stopHidden);
    window.addEventListener('pagehide', pause);
    function detach() {
      pause();
      restore?.();
      document.removeEventListener('visibilitychange', stopHidden);
      window.removeEventListener('pagehide', pause);
      bar.remove();
      if (dispose === detach) dispose = undefined;
    }
    dispose = detach;
    seek(t);
    playing(false);
  }

  window.qinCaseDemo = demo;
  window.qinCaseMounted = mount;
})();
