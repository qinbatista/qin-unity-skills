// Offline illustrations for the delivery records. The host owns all totals and choices.
(() => {
  'use strict';
  const ink = '#0e192d', paper = '#eef7ff', ice = '#a4cbff', mint = '#8ef0d6';
  const dim = '#a7bcd4', gold = '#ffda87', coral = '#ff9c88';
  const count = n => n.toLocaleString('en-US');
  const repeat = (length, draw) => Array.from({length}, (_, i) => draw(i)).join('');
  const rect = (x, y, w, h, fill, r = 4) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
  const text = (x, y, value, color = paper, size = 18, anchor = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-size="${size}" font-weight="640">${value}</text>`;
  const group = (x, y, body) => `<g transform="translate(${x} ${y})">${body}</g>`;
  const scene = (label, body) =>
    `<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${body}</svg>`;

  // A stylized game view illustrates the recorded route. No timing is replayed.
  function crystal(effect) {
    const bright = effect === 'enhanced';
    const light = bright ? gold : mint;
    const sparks = effect ? repeat(bright ? 18 : 6, i => {
      const radius = 22 + (i * 17) % (bright ? 50 : 12);
      const y = Math.round(Math.sin(i * 2.4) * 26);
      const x = i % 2 ? radius : -radius;
      return group(x, y, path('M0 -5 1 -1 5 0 1 1 0 5 -1 1 -5 0 -1 -1Z', i % 3 ? light : paper));
    }) : '';
    return rect(4, 3, 232, 85, '#101c38', 11) +
      path('M4 68 32 47 55 60 91 30 133 65 187 27 236 65V76H4Z', '#253c61') +
      path('M4 66 47 55 68 69 105 50 164 64 199 45 236 63V78H4Z', '#182d4b') +
      repeat(14, i => rect(62 + (i * 47) % 163, 10 + (i * 11) % 38, 2, 2, ice, 1)) +
      text(31, 25, '示意', dim, 16) +
      group(120, 45, `<ellipse cy="27" rx="59" ry="9" fill="#070f22" stroke="#496581" stroke-width="2"/>
        <ellipse cy="26" rx="39" ry="5" fill="none" stroke="${light}" stroke-width="2"/>
        <g data-pulse=""><circle r="${bright ? 37 : 26}" fill="${light}" opacity=".13"/>
        ${bright ? path('M-98 3 -33 -5 -43 -22 -12 -11 0 -40 11 -10 52 -28 34 -5 99 2 32 8 44 23 0 12 -48 23 -29 8Z', '#e48f35') : ''}
        ${sparks}</g>` +
        path('M-19 -7 -10 -21H10L19 -7 0 19Z', light) +
        path('M-19 -7H19L0 19Z', bright ? '#ffad40' : '#22a4ce') +
        path('M-9 -7 0 -21 9 -7 0 19Z', light) +
        path('M-9 -7 0 -21 9 -7Z', paper));
  }

  function files() {
    return rect(4, 3, 232, 85, ink, 11) +
      ['data', 'Wasm', 'JS'].map((name, i) => group(47 + i * 73, 43,
        path('M-28 -30H12L28 -14V30H-28Z', [ice, mint, gold][i]) +
        path('M12 -30V-14H28Z', paper) + text(0, 12, name, ink, 17))).join('');
  }

  function receipt(name, value, y, color) {
    return `<g data-transfer="">${text(10, y, name, dim, 17, 'start')}${text(230, y, count(value) + ' B', color, 18, 'end')}</g>`;
  }

  // Qin Optimization, examples/webgl-delivery/README.md, recorded response bodies only.
  function firstUse({index, a, b}) {
    const added = b - a;
    const shell = index === 0 ? added : 57573;
    const initial = index === 0
      ? scene('实测响应体，三个 Brotli 运行文件', files() +
          text(120, 115, '3 个运行文件', ice) + text(120, 143, 'Brotli 压缩', dim, 17))
      : scene('首屏响应体，运行文件和页面外壳', crystal() +
          receipt('运行文件', a - shell, 114, ice) + receipt('首屏外壳', shell, 143, ice));

    let after;
    if (index === 0) {
      after = scene(`首屏增加 HTML 和加载器，${added} 字节`, crystal() +
        text(120, 114, 'HTML + 加载器') + text(120, 144, '+' + count(added) + ' B', mint, 21));
    } else if (index === 1) {
      const profile = 269;
      after = scene(`强化特效示意，配置与事件包实测增加 ${added} 字节`, crystal('enhanced') +
        receipt('配置', profile, 114, mint) + receipt('事件包', added - profile, 143, mint));
    } else {
      after = scene('3G 冷启动使用常驻粒子，首次操作无下载', crystal('resident') +
        text(120, 114, '3G · 常驻粒子') + text(120, 144, '新增 ' + count(added) + ' B', mint, 21));
    }
    return [initial, after];
  }

  // The paired-tier example models one shared HTML (50 B) and code (100 B) response set.
  function tierFile(y, name, bytes, fullSize, color) {
    const tone = bytes ? color : dim;
    const mark = path('M0 0H19L29 10V34H0Z', bytes ? tone : '#465b73') +
      path('M19 0V10H29Z', bytes ? paper : dim) + path('M6 15H22V18H6ZM6 22H18V25H6Z', ink);
    const progress = bytes ? rect(42, 25, 176 * bytes / fullSize, 6, tone, 3) : '';
    return group(11, y, mark + text(42, 17, name, tone, 18, 'start') +
      text(218, 17, bytes ? count(bytes) + ' B' : '未请求', tone, 17, 'end') +
      rect(42, 25, 176, 6, '#41546c', 3) + `<g data-transfer="">${progress}</g>`);
  }

  function saver({index, a, b}) {
    const shell = 50 + 100;
    const full = a - shell;
    function download(original, lite, reference) {
      const duplicate = original && lite;
      const result = duplicate ? '拦截 · 两份 data' : '一份 data';
      const label = original ? (lite ? '原档和精简档重复下载' : '仅下载原档') : '仅下载精简档';
      return scene('合成演算，' + label, text(120, 21, '演算 · 外壳 ' + shell + ' B', dim, 17) +
        tierFile(34, '原档', original, full, ice) +
        tierFile(81, '精简', lite, full, duplicate ? coral : mint) +
        text(120, 145, result, duplicate ? coral : reference ? ice : mint, 19));
    }
    const original = index === 0 ? 0 : full;
    return [download(full, 0, true), download(original, b - shell - original, false)];
  }

  // The fixture has a single arm key. The poses and the texture artwork are schematic.
  function armPose(frame, key) {
    const angle = frame === key ? -54 : frame < key ? 44 : 16;
    return `translate(10 6) rotate(${angle})`;
  }

  function pilot(frame, key) {
    return rect(-11, 11, 9, 9, '#729ed6', 2) + rect(2, 11, 9, 9, '#729ed6', 2) +
      rect(-13, -1, 25, 16, ice, 5) + rect(-6, 5, 10, 4, ink, 2) +
      path('M-10 3 -23 7 -20 -1 -6 -4Z', '#f68546') +
      rect(-15, -19, 30, 23, '#e3f4ff', 8) + rect(-9, -15, 25, 15, '#1c3657', 6) +
      rect(-3, -11, 4, 7, mint, 2) + rect(7, -11, 4, 7, mint, 2) +
      `<g data-arm="" transform="${armPose(frame, key)}">${rect(0, -3, 16, 7, ice)}${rect(12, -5, 10, 11, gold)}</g>`;
  }

  function filmstrip(key, color) {
    return repeat(4, i => {
      const frame = i + 1;
      const peak = frame === key;
      const pose = `<g transform="translate(24 23) scale(.84)">${pilot(frame, key)}</g>`;
      const diamond = peak ? path('M12 52 18 58 12 64 6 58Z', gold) : '';
      return group(4 + 59 * i, 82, rect(0, 0, 55, 45, ink, 6) + pose + diamond +
        text(27, 66, frame, peak ? gold : color, 18));
    });
  }

  function parity({index}) {
    function sample(changed, candidate) {
      const width = changed ? 64 : 128;
      const key = changed ? 3 : 2;
      const color = changed ? coral : candidate ? mint : ice;
      const art = rect(0, 0, 128, 64, '#3964a0', 1) +
        path('M0 43 23 16 41 37 80 28 102 10 128 45V64H0Z', '#82c5e7') +
        path('M0 32 28 47 73 43 128 26V64H0Z', '#204b66') +
        rect(0, 53, 128, 11, ink, 0) + rect(0, 51, 128, 3, '#6fcbb3', 0) +
        `<g data-key="${key}" transform="translate(62 31)">${pilot(2, key)}</g>` +
        path('M106 33 111 39 106 46 101 39Z', gold);
      const bounds = `<rect x="5" y="4" width="132" height="68" rx="3" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
      const image = `<g transform="translate(7 6) scale(${width / 128} 1)">${art}</g>`;
      return scene(`合成示意，贴图 ${width} × 64，手臂关键帧在第 ${key} 帧，滑动对照动作`,
        bounds + image + text(189, 19, '模拟 · 滑动', dim, 16) +
        text(189, 44, width + '×64', color, 19) + text(189, 68, '关键帧 ' + key, color, 17) +
        filmstrip(key, dim) +
        `<rect data-playhead="" x="64" y="83" width="53" height="43" rx="5" fill="none" stroke="${paper}" stroke-width="2.5"/>`);
    }
    return [sample(false, false), sample(index === 1, true)];
  }

  // Show ten slices of an example response. The seventh slice illustrates an
  // equal-length content mismatch, not a byte position from a captured fault.
  function packetStrip(expected, received, corrupt, color) {
    return repeat(10, i => {
      const amount = Math.max(0, Math.min(1, received * 10 / expected - i));
      const damaged = corrupt && i === 6;
      const tone = damaged ? coral : color;
      const tile = rect(0, 0, 19, 59, '#34435b', 3);
      if (!amount) return group(6 + i * 23, 30, tile + rect(4, 29, 11, 2, dim));
      const bits = repeat(7, j => {
        const on = (i * 13 + j * 17 + i * j) % 7 < 4;
        return rect(3, 6 + j * 7, on !== damaged ? 13 : 6, 4, ink, 1);
      });
      return group(6 + i * 23, 30, tile + `<g data-transfer="">${rect(0, 0, 19 * amount, 59, tone, 3)}${bits}</g>` +
        (damaged ? path('M4 66 9 60 15 66Z', coral) : ''));
    });
  }

  function retry({index, a, b}) {
    const complete = a === b;
    const corrupt = index === 2;
    const accepted = complete && !corrupt;
    const tone = accepted ? mint : coral;
    const missing = a - b;
    const difference = (missing > 0 ? '少 ' : '多 ') + count(Math.abs(missing)) + ' B';
    const length = complete ? (corrupt ? '长度一致' : '重试收齐') : difference;
    const result = !complete ? '拦截 · 长度不符' : corrupt ? '拦截 · 第 7 段损坏' : '内容一致 · 可启动';
    const scale = text(120, 22, '模拟 · 每段 ' + count(a / 10) + ' B', dim, 17);
    return [
      scene('模拟响应，十段完整的基准内容', scale + packetStrip(a, a, false, ice) +
        text(120, 118, '10 段完整', ice) + text(120, 145, '核对长度和内容', paper, 17)),
      scene(`模拟响应，${length}，${result}`, scale + packetStrip(a, b, corrupt, complete ? mint : coral) +
        text(120, 118, length, complete ? mint : tone) + text(120, 145, result, tone))
    ];
  }

  window.qinCaseDemo = state => {
    switch (state.id) {
      case 'first-use': return firstUse(state);
      case 'saver': return saver(state);
      case 'parity': return parity(state);
      case 'retry': return retry(state);
    }
  };

  // The host replaces both SVGs on every selection and reset. Keep input and
  // one-shot animations on the current elements, with no document listeners.
  function bindFrames(pair) {
    let frame = 2;
    function seek(value) {
      frame = Math.max(1, Math.min(4, value));
      for (const svg of pair) {
        const preview = svg.querySelector('[data-key]');
        preview.querySelector('[data-arm]').setAttribute('transform', armPose(frame, Number(preview.dataset.key)));
        svg.querySelector('[data-playhead]').setAttribute('x', 5 + (frame - 1) * 59);
        svg.setAttribute('aria-valuenow', frame);
        svg.setAttribute('aria-valuetext', `第 ${frame} 帧`);
      }
    }
    for (const svg of pair) {
      svg.style.touchAction = 'pan-y';
      svg.style.cursor = 'ew-resize';
      svg.setAttribute('role', 'slider');
      svg.setAttribute('tabindex', '0');
      svg.setAttribute('aria-valuemin', 1);
      svg.setAttribute('aria-valuemax', 4);
      const scrub = event => {
        const bounds = svg.getBoundingClientRect();
        seek(1 + Math.floor((event.clientX - bounds.left) * 4 / bounds.width));
      };
      svg.onpointerdown = event => {
        if (event.button !== 0) return;
        svg.setPointerCapture(event.pointerId);
        scrub(event);
      };
      svg.onpointermove = event => {
        if (svg.hasPointerCapture(event.pointerId)) scrub(event);
      };
      svg.onkeydown = event => {
        const move = {ArrowLeft: frame - 1, ArrowRight: frame + 1, ArrowDown: frame - 1, ArrowUp: frame + 1, Home: 1, End: 4};
        if (!Object.hasOwn(move, event.key)) return;
        event.preventDefault();
        seek(move[event.key]);
      };
    }
    seek(2);
  }

  window.qinCaseMounted = ({id}) => {
    const pair = document.querySelectorAll('#chart svg.scene');
    if (pair.length !== 2) return;
    if (id === 'parity') {
      bindFrames(pair);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = pair[1];
    target.querySelectorAll('[data-transfer]').forEach((part, i) => {
      part.animate([{opacity: .2, transform: 'translateY(-5px)'}, {opacity: 1, transform: 'none'}],
        {duration: 240, delay: i * 50, fill: 'backwards', easing: 'ease-out'});
    });
    const pulse = target.querySelector('[data-pulse]');
    if (pulse) {
      pulse.style.transformBox = 'fill-box';
      pulse.style.transformOrigin = 'center';
      pulse.animate([{opacity: 0, transform: 'scale(.5)'}, {opacity: 1, transform: 'scale(1.05)'}, {transform: 'none'}],
        {duration: 540, easing: 'ease-out'});
    }
  };
})();
