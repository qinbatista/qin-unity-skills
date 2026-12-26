// Diagrams represent the Player observations. Extra what-if actions are labeled separately.
// The comparison host owns all readings, the selected operation and the reset.
(() => {
  'use strict';
  const ice = '#91caff', mint = '#78f2d1', gold = '#ffca75', coral = '#ff998d';
  const white = '#f1f8ff', steel = '#92aac7', ink = '#101d32';
  const place = (x, y, content, scale = 1) =>
    `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
  const text = (x, y, value, color = white, size = 21) =>
    `<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-size="${size}" font-weight="650">${value}</text>`;
  const wire = (d, color, dashed = false) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"
      stroke-linejoin="round"${dashed ? ' stroke-dasharray="5 7"' : ''}/>`;
  const light = (x, y, color, r = 4) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  const cross = (x, y) => place(x, y, light(0, 0, ink, 13) + wire('M-6-6 6 6M6-6-6 6', coral));

  function frame(label, drawing, footer) {
    return `<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg"
      role="img" aria-label="${label}" data-resource-scene="" font-family="system-ui,PingFang SC,Microsoft YaHei,sans-serif">
      <title>${label}</title>${footer ? drawing + text(120, 145, footer) : place(0, 12, drawing)}</svg>`;
  }

  // Keep one silhouette throughout. The visor and projection pad show activation.
  function guard(x, y, color, awake, scale = 1) {
    const shell = awake ? color : steel;
    return place(x, y, `<g data-guard="${awake ? 'active' : 'idle'}">
      <ellipse cy="39" rx="42" ry="9" fill="#091628" stroke="${shell}" stroke-width="2"/>
      <ellipse cy="38" rx="31" ry="5" fill="${shell}" opacity="${awake ? '.56' : '.14'}"/>
      <path fill="${shell}" d="M-19 18h13v17h-22v-6l9-4Zm38 0H6v17h22v-6l-9-4Z"/>
      <path fill="#314666" d="M-17 13h34l2 13-13 5H-6l-13-5Z"/>
      <path fill="${shell}" d="M-22 0h44l6 15-28 10-28-10Z"/>
      <path fill="${ink}" d="M0 9 7 15 0 21-7 15Z"/>
      <path fill="${awake ? gold : '#44546c'}" d="M0 11 4 15 0 19-4 15Z"/>
      <path fill="${shell}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"
        d="M-33-40-15-31Q0-35 15-31L33-40 30-18Q39 8 16 10H-16Q-39 8-30-18Z"/>
      <path fill="${white}" opacity=".7" d="M-29-34-17-27-26-20ZM27-20 17-27 29-34ZM-11-28Q0-31 11-28L7-24H-7Z"/>
      <rect x="-28" y="-20" width="56" height="26" rx="12" fill="${ink}"/>
      ${awake
        ? `<path d="M-12-11v8m24-8v8" stroke="${color}" stroke-width="7" stroke-linecap="round"/>
           <path d="M-42-30v14m-7-7h14M40 2v10m-5-5h10" stroke="${gold}" stroke-width="3"/>`
        : wire('M-18-4h11M7-4h11', steel)}
    </g>`, scale);
  }

  function key(x, y, scale = 1) {
    return place(x, y, `<path fill="${gold}" fill-rule="evenodd"
      d="M-5-6H20L28 2 21 9H16V4H10V9H4V5H-5A15 15 0 1 1-5-6ZM-23 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0Z"/>
      ${wire('M-3-2H18', '#fff0bd')}`, scale);
  }

  function disk() {
    return [78, 58, 38].map(y => place(48, y, `
      <path d="M-32 0h64v17c0 14-64 14-64 0Z" fill="#416599" stroke="${ice}" stroke-width="2"/>
      <ellipse rx="32" ry="10" fill="${ice}"/><ellipse rx="23" ry="6" fill="#5485ba"/>
      ${light(19, 15, mint, 3)}`)).join('');
  }

  function load({index, a, b}, retired) {
    const flow = wire('M88 65h29m-9-9 9 9-9 9', ice);
    if (index === 0) {
      return [
        frame(`包卸载后读取 ${a} ms，持有预制体句柄`,disk()+flow+guard(174,65,ice,false,1.12)),
        frame(`同键再次读取 ${b} ms，返回同一预制体`,key(49,65,1.12)+flow+guard(174,65,mint,false,1.12))
      ];
    }
    function pair(awake) {
      return wire('M87 19H61v18m88-18h30v18', gold) + key(121,19,.95)
        + guard(61,77,mint,awake,.9) + guard(179,77,mint,awake,.9);
    }
    const idle=frame(`克隆两个实例合计 ${a} ms`,pair(false));
    if (retired) {
      const last = retired === 2;
      const source = key(121, 19, .95) + (last ? cross(152, 19) : wire('M149 19h30v18', gold));
      const remaining = source + emptyPad(61) + (last ? emptyPad(179) : guard(179, 77, mint, false, .9));
      const caption = last ? '模拟 · 释放源句柄' : '模拟 · 保留源句柄';
      return [idle, frame(`${caption}，剩余 ${2 - retired} 个克隆。计时仍对应所选阶段`, remaining, caption)];
    }
    return [idle, frame(`一起激活两个实例合计 ${b} ms`,pair(true))];
  }

  function emptyPad(x) {
    return place(x, 76, `
      <ellipse cy="35" rx="39" ry="8" fill="none" stroke="${steel}" stroke-width="2" stroke-dasharray="5 6"/>
      ${wire('M-19-20 19 18M19-20-19 18', steel)}`);
  }

  function peer(x, name, live, awake) {
    const color = name === 'A' ? ice : mint;
    const marker = text(x, 25, name, live ? color : steel, 24);
    return marker + (live ? guard(x, 75, color, awake, .94) : emptyPad(x));
  }

  function leases({a, b}) {
    function peers(count) {
      const pair = peer(60, 'A', count === 2, true) + peer(180, 'B', count > 0, true);
      const caption = ['句柄归零 ≠ 内存归零','A 已回收 · B 仍可用','A 和 B 共用精灵'][count];
      return frame(`${caption}。持有 ${count} 个独立实例句柄`, pair);
    }
    return [peers(a), peers(b)];
  }

  // Completion order is illustrative. Only the request generation decides ownership.
  function late({index, b}, oldFirst) {
    const stale = index === 0;
    const order = oldFirst ? '旧先回' : '新先回';
    function lane(start, y, name, color, first, selected) {
      const finish = first ? 157 : 211;
      return `<g opacity="${selected ? 1 : .75}">
        ${text(34, y + 7, name, color)}${wire(`M${start} ${y}H${finish - 19}`, color)}
        ${light(start, y, color)}
        ${light(finish, y, color, 15)}${text(finish, y + 7, first ? '1' : '2', ink, 20)}
      </g>`;
    }
    const timeline = lane(64, 43, '旧', gold, oldFirst, stale) +
      lane(108, 99, '新', mint, !oldFirst, !stale) +
      cross(97, 43) + text(97, 19, '关页', coral, 20) +
      text(108, 80, '重开', mint, 20);
    const origin = oldFirst ? '模拟' : '实测';
    const incoming = frame(`${origin}，${order}。关闭旧页面并重开，本次为${stale ? '旧' : '新'}请求返回`,
      timeline, `${origin} · ${order}`);
    const waiting = stale && oldFirst;
    const panel = `<rect x="88" y="6" width="139" height="113" rx="15" fill="#102938" stroke="${mint}" stroke-width="2"/>
      ${waiting ? text(157, 70, '等待新请求', mint, 19) : guard(157, 59, mint, true, 1.1)}`;
    const status = stale ? (waiting ? '旧释放 · 新等待' : '旧释放 · 新仍在') : '新实例已显示';
    const result = key(36, 59, .84) + (stale ? cross(51, 75) : wire('M65 59h18l-7-7m7 7-7 7', mint)) + panel;
    return [incoming, frame(`${status}。本次返回保留 ${b} 个实例。过期结果只释放一次`, result, status)];
  }

  function folder() {
    return `<path d="M10 35Q10 28 18 28H44L53 37H86Q94 37 94 45V98H10Z" fill="#e6924e"/>
      <rect x="17" y="43" width="70" height="45" rx="4" fill="#ffedd0"/>
      <path d="M6 60Q5 53 12 53H92Q99 53 98 60L93 96Q92 102 85 102H19Q12 102 11 96Z" fill="${gold}"/>
      <path d="M34 71H70M34 83H58" stroke="#8c552f" stroke-width="5" stroke-linecap="round"/>`;
  }

  function caveMap(x, y, loaded) {
    const outline = '<rect x="-33" y="-30" width="66" height="60" rx="7" fill="#10213b"';
    const path = loaded
      ? outline + ' stroke="#81ddcb" stroke-width="3"/>' +
        '<path d="M-28 10-14-13 1 1 14-18 28 10V24H-28Z" fill="#35776f"/>' +
        '<path d="M-26 17H-14L-4 7H9L19-3" fill="none" stroke="#e9c178" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M10-7 19-16 28-7 19 3Z" fill="#78f2d1"/><path d="M10-7 19-16V-7Z" fill="#edfff8"/>'
      : outline + ' fill-opacity=".25" stroke="#92aac7" stroke-width="3" stroke-dasharray="5 6"/>';
    return place(x, y, `<g data-map="${loaded ? 'loaded' : 'unloaded'}">${path}</g>`);
  }

  function bundle({index, a, b}) {
    function catalog(hard, value) {
      const route = hard ? wire('M96 74H147', gold)
        : key(124, 86, .67) + wire('M97 47Q119 22 152 23', mint, true) +
          guard(186, 28, mint, true, .51);
      const caption = hard ? '直接引用，连带加载' : value ? '选中，包已加载' : index===2 ? '包已卸载，目录仍在' : '未选，包未加载';
      const view = folder() + route + caveMap(186,hard?70:91,value>0);
      return frame(`${caption}。硬依赖 ${Number(hard)}，已加载 ${value} 个目标包`,view);
    }
    return [catalog(index===0,a), catalog(false,b)];
  }

  // Network and cache examples share this renderer and the same mounting contract.
  const transfer = (() => {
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
      function download(original, lite) {
        const duplicate = original && lite;
        const result = duplicate ? '重复下载两份 data' : '一份 data';
        const label = original ? (lite ? '原档和精简档重复下载' : '仅下载原档') : '仅下载精简档';
        return scene('合成演算，' + label + '，' + result, text(120, 21, '外壳 ' + shell + ' B', dim, 17) +
          tierFile(44, '原档', original, full, ice) +
          tierFile(102, '精简', lite, full, duplicate ? coral : mint));
      }
      const original = index === 0 ? 0 : full;
      return [download(full, 0), download(original, b - shell - original)];
    }

    const draw = state => {
      switch (state.id) {
        case 'first-use': return firstUse(state);
        case 'saver': return saver(state);
      }
    };

    // Animate only the current pair after the host replaces both SVGs.
    const mount = () => {
      const pair = document.querySelectorAll('#chart svg.scene');
      if (pair.length !== 2) return;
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
    return {draw, mount};
  })();

  function scenes(state, step = 0) {
    switch (state.id) {
      case 'load': return load(state, step);
      case 'leases': return leases(state);
      case 'late': return late(state, step === 1);
      case 'bundle': return bundle(state);
      default: return transfer.draw(state);
    }
  }

  window.qinCaseDemo = state => scenes(state);

  // Each mount owns one optional control. The host resets the note and both figures.
  window.qinCaseMounted = state => {
    if (['first-use','saver'].includes(state.id)) return transfer.mount();
    const note = document.getElementById('note');
    if (!note) return;
    note.querySelector('[data-resource-extra]')?.remove();
    if (state.id === 'bundle' && state.index < 2) {
      // Both visits are part of the first launch. Entry and first selection have different scopes.
      const times = model.player.visits.slice(1).filter((row, i) => i % 2 === state.index)
        .map(row => Number(row.split('ms=')[1].split(' ')[0]));
      const chip = document.createElement('span');
      chip.dataset.resourceExtra = '';
      chip.textContent = '首次 ' + times[0].toFixed(2) + ' ms · 再次 ' + times[1].toFixed(2) + ' ms';
      note.append(chip);
      return;
    }
    let labels;
    if (state.id === 'load' && state.index > 0) labels = ['模拟销毁 1 个', '销毁最后 1 个', '回到计时画面'];

    if (state.id === 'late') labels = ['模拟旧请求先回', '模拟新请求先回'];
    if (!labels) return;
    const chart = document.getElementById('chart');
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.resourceExtra = '';
    button.textContent = labels[0];
    let step = 0;
    button.onclick = () => {
      if (!button.isConnected) return;
      step = (step + 1) % labels.length;
      const pair = scenes(state, step);
      chart.querySelectorAll('svg[data-resource-scene]').forEach((node, side) => {
        node.outerHTML = pair[side];
      });
      button.textContent = labels[step];
    };
    note.append(button);
  };
})();
