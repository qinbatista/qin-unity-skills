(function buildComparisons() {
  'use strict';

  // WebGL probes and pair names follow examples/webgl-floor at 8a7058a.
  // Only the current pair is passed to the byte inspector. Rebuilds can differ.
  const ink = '#f3f8ff', muted = '#bfd1e2', blue = '#9dcaff', mint = '#86f1cf';
  const amber = '#ffca85', coral = '#ffab9c', dark = '#101b2a';
  const num = n => n.toLocaleString('en-US');
  const signed = n => (n < 0 ? '−' : n > 0 ? '+' : '') + num(Math.abs(n));
  const text = (x, y, value, size = 19, color = ink, anchor = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${color}">${value}</text>`;
  const path = (d, color, width = 2) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rect = (x, y, w, h, color, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
  const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;

  // FloorBuild.cs and verify.cjs: 1280 × 720, 504 × 338 green pixels at 1:8.
  // Vertex edges and UI anchors are annotations on a schematic, never a capture.
  function viewport(kind, hue) {
    const frame = rect(36, 24, 168, 98, dark, 6) + rect(40, 28, 160, 90, '#4b6586') +
      path('M28 44V28h6m178 16V28h-6M28 102v16h6m178-16v16h-6', hue, 2.5);
    if (kind === 0) return frame;
    const shape = rect(88.5, 51.875, 63, 42.25, '#59ebc8');
    if (kind === 1) {
      const corners = [[88.5, 52], [151.5, 52], [151.5, 94], [88.5, 94]];
      return frame + shape + path('M88.5 94L151.5 52', '#146f67', 1.7) +
        corners.map(([x, y]) => dot(x, y, 4, dark) + dot(x, y, 2.2, ink)).join('');
    }
    return frame + shape +
      path('M81 56v-12h12m54 0h12v12M81 90v12h12m54 0h12V90M69 73h12m78 0h12M120 35v9m0 58v9', ink, 2.2);
  }

  function probe(id, index, side, hue) {
    const versions = id === 'versions';
    const pipeline = versions ? index : side;
    const scene = versions ? 1 : index;
    const old = versions && !side;
    const variant = old ? 'oz' : [
      ['empty', 'pruneempty'], ['lean', 'prune'], ['canvas', 'canvas']
    ][scene][pipeline];
    const key = (old ? '63' : '67') + (pipeline ? 'u-' : 'b-') + variant;
    const heading = versions ? ['Built-in', old ? 'URP 17.3.0' : 'URP 17.7.0'][pipeline] :
      ['仅清屏', '单网格', 'Canvas'][scene];
    const screen = viewport(scene, hue);
    const diagram = text(120, 19, heading + ' · 示意', 19, hue) + (versions ?
      '<g transform="translate(24 4) scale(.8)">' + screen + '</g>' +
        text(120, 122, old ? '6000.3.6f1' : '6000.7.0f1', 18) : screen);
    const settings = versions ? (old ? 'LTO -Oz · Wasm 2023 关' : 'MaxLTO · Wasm 2023 开') :
      ['清屏 · 无网格', '单 Pass · 4 顶点', 'UI/Default · 显式异常'][scene];
    return {diagram, key, settings};
  }

  function grain(stripped, hue) {
    // A repeatable texture swatch illustrates membership, not packed texture bytes.
    const specks = Array.from({length: 90}, (_, n) =>
      dot((n * 11) % 32, (n * n * 7 + n * 5) % 23, .5 + n % 3 * .32, n % 2 ? ink : '#21384b')).join('');
    let art = stripped ? '' : `<defs><pattern id="build-grain" width="32" height="23" patternUnits="userSpaceOnUse">
      ${rect(0, 0, 32, 23, '#829bac')}${specks}</pattern></defs>`;
    for (let n = 0; n < 10; n++) {
      const x = 18 + n % 5 * 42, y = 32 + Math.floor(n / 5) * 34;
      art += stripped ? `<g stroke="#7ba5ae" stroke-dasharray="3 4">${rect(x, y, 36, 28, 'none', 4)}</g>` +
        path(`M${x+10} ${y+21}l16 -14`, muted) : rect(x, y, 36, 28, 'url(#build-grain)', 4);
    }
    return text(120, 19, stripped ? '剔除 10 张 · 示意' : '胶片颗粒 × 10 · 示意', 19, hue) + art +
      text(120, 116, 'data  ' + (stripped ? '775,123' : '2,141,874') + ' B');
  }

  function compiler(side, hue) {
    const symbol = side ? '-Oz' : '-Os';
    return text(120, 20, side ? 'DiskSizeMaxLTO' : 'DiskSizeLTO', 19, hue) +
      path('M59 39H45v47h14m122-47h14v47h-14', hue, 3) +
      text(120, 77, symbol, 43) + text(120, 114, '链接参数', 19, muted);
  }

  function variants(filtered, hue) {
    const branches = ['单 Pass', '调试', '深度金字塔'];
    return text(120, 18, '过滤规则示意', 19, hue) +
      branches.map((name, row) => {
        const y = 40 + 31 * row;
        const drop = filtered && row > 0;
        return path(`M25 71C58 71 48 ${y} 78 ${y}H94`, drop ? '#7792a1' : hue, 2.5) +
          dot(94, y, 9, drop ? coral : hue) +
          path(drop ? `M91 ${y-3}l6 6m0 -6l-6 6` : `M90 ${y}l3 3 5 -6`, dark, 2) +
          text(115, y + 6, name, 19, drop ? muted : ink, 'start');
      }).join('') + dot(25, 71, 7, hue);
  }

  function exceptions(enabled, hue) {
    return text(120, 19, '异常支持示意', 19, hue) +
      text(58, 63, 'throw', 21) + path('M94 56h31', muted, 2.5) +
      (enabled ? path('M125 56h20m-7-7 7 7-7 7', mint, 3) + text(184, 63, 'catch', 21, mint) :
        dot(134, 56, 13, coral) + path('M128 56h12', dark, 3)) +
      text(120, 107, enabled ? '仅显式抛出' : '不支持异常', 19);
  }

  function experiment(index, side, hue) {
    const [from, to, before, after] = [
      ['nopoststrip', 'lean', '保留后处理变体', '剔除未用后处理变体'],
      ['lto', 'lean', 'DiskSizeLTO', 'DiskSizeMaxLTO'],
      ['stock', 'lean', 'URP Unlit', 'Qin/SinglePass'],
      ['lean', 'prune', '默认变体裁剪', '额外过滤未用路径'],
      ['lean', 'safe', '关闭异常支持', '仅显式抛出']
    ][index];
    const settings = side ? after : before;
    const diagram = [
      grain, compiler, () => text(120, 19, settings + ' · 示意', 19, hue) + viewport(1, hue),
      variants, exceptions
    ][index](side, hue);
    return {diagram, key: '67u-' + (side ? to : from), settings};
  }

  // Keep decimal places aligned even for a 349-byte change on a 3 MB build.
  function inspector({key, settings}, a, b, side) {
    const color = !side ? blue : b > a ? amber : mint;
    const digits = String(side ? b : a);
    const other = String(side ? a : b);
    const places = Array.from(digits, (digit, j) => {
      const x = 120 + (j - (digits.length - 1) / 2) * 28;
      const changed = digit !== other[j];
      return text(x, 82, digit, 29, changed ? color : muted) +
        (changed ? path(`M${x-8} 89h16`, color, 3) : '');
    }).join('');
    return text(120, 18, key, 18, color) + text(120, 42, settings, 17) + places +
      text(120, 116, side ? signed(b - a) + ' B' : '基准字节', 19, color);
  }

  // Synthetic CI listing in webgl-size.md. The cap applies to the gzip triple.
  function budget({index, a, b, x}, side, hue) {
    const total = side ? b : a;
    const gap = x - total;
    const flags = side && index === 1;
    const rows = [['Data', 500, 430], ['Wasm', 900, 910], ['框架', 100, 100]];
    const data = rows[0][side + 1];
    const files = rows.map(([name, old, next], i) => {
      // Leave the descenders clear of each bar, and each bar clear of the next name.
      const y = 16 + i * 28, n = side ? next : old;
      const delta = next - old;
      const growth = side && delta > 0;
      const tone = growth ? (flags ? coral : amber) : hue;
      return text(10, y, name, 17, tone, 'start') + text(side ? 126 : 229, y, n + ' B', 17, ink, 'end') +
        (side ? text(232, y, signed(delta) + (flags && growth ? ' 未说明' : ''), 17, tone, 'end') : '') +
        rect(10, y + 7, 219, 3, dark, 1.5) + rect(10, y + 7, n * .219, 3, tone, 1.5);
    }).join('');
    const status = !side ? '上限 ' + num(x) : gap < 0 ? '超出 ' + num(-gap) : '剩余 ' + num(gap);
    const over = side && gap < 0;
    const scale = 212 / 1800;
    const pointer = 14 + x * scale;
    const ruler = rect(14, 90, 212, 9, dark, 3) +
      rect(14, 90, (over ? x : total) * scale, 9, hue, 2) +
      (over ? rect(pointer, 90, -gap * scale, 9, coral) : '') +
      path(`M${pointer} 87v15`, ink, 2.5);
    const result = !side ? 'gzip 三文件合计' : flags ? 'Wasm +10 B 未说明' : '仅核对总量';
    return {
      diagram: files + ruler + text(120, 121, status + ' B', 18, over ? coral : hue),
      detail: text(120, 18, '扣除 Data 余 ' + num(x - data) + ' B', 19, muted) +
        text(120, 47, 'Wasm + JS  ' + num(total - data) + ' B', 18) +
        text(120, 75, result, 19, flags ? coral : muted) +
        ruler + text(120, 121, status + ' B', 18, over ? coral : hue)
    };
  }

  function scene(state, side) {
    const {id, index, a, b} = state;
    const hue = side ? mint : blue;
    const isBudget = id === 'budget';
    const item = isBudget ? budget(state, side, hue) : id === 'strip' ?
      experiment(index, side, hue) : probe(id, index, side, hue);
    const detail = isBudget ? item.detail : inspector(item, a, b, side);
    const action = isBudget ? '查看预算' : '查看差异';
    const back = isBudget ? '返回文件' : '返回图示';
    const toggle = (title, icon) => path(icon, hue) + text(128, 147, title, 18, hue);
    return `<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg"
      data-build="${id}" font-family="system-ui, sans-serif" font-weight="600" style="cursor:pointer">
      <g data-face="summary">${item.diagram}${toggle(action, 'M76 139a5 5 0 1 1-10 0 5 5 0 1 1 10 0m-1 4 5 5')}</g>
      <g data-face="detail" opacity="0">${detail}${toggle(back, 'M71 134l-6 6 6 6m-6-6h15')}</g>
    </svg>`;
  }

  window.qinCaseDemo = state => [scene(state, 0), scene(state, 1)];

  // Bind to these two nodes only. Reset and option changes replace them together.
  window.qinCaseMounted = () => {
    const pair = document.querySelectorAll('#chart svg[data-build]');
    function show(details) {
      pair.forEach(svg => {
        const faces = svg.querySelectorAll('[data-face]');
        faces.forEach((face, i) => face.setAttribute('opacity', i === Number(details) ? '1' : '0'));
        svg.setAttribute('aria-pressed', String(details));
        const labels = faces[Number(details)].querySelectorAll('text');
        svg.setAttribute('aria-label', Array.from(labels, node => node.textContent).join(' '));
      });
    }
    pair.forEach(svg => {
      svg.setAttribute('role', 'button');
      svg.setAttribute('tabindex', '0');
      svg.onclick = () => show(svg.getAttribute('aria-pressed') !== 'true');
      svg.onkeydown = event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (!event.repeat) svg.onclick();
      };
    });
    show(false);
  };
})();
