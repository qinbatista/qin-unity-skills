// Offline illustrations of the Game Physics checks. The outer comparison owns the recorded totals.
(() => {
  'use strict';

  const blue = '#7fc2ff', mint = '#72efd0', gold = '#ffcb70', coral = '#ff937e';
  const white = '#effaff', ink = '#0c172b', slate = '#536d8d';
  const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('');
  const clamp = x => Math.min(1, Math.max(0, x));
  const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const round = n => Math.round(n * 100) / 100;
  const group = (x, y, body, scale = 1) =>
    `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})">${body}</g>`;
  const circle = (x, y, r, color) =>
    `<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${color}"/>`;
  const rect = (x, y, w, h, color, r = 3) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
  const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
  const line = (d, color, width = 2, dash = '') =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linejoin="round" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const text = (x, y, s, color = white, size = 17) =>
    `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="650" text-anchor="middle">${s}</text>`;
  const label = (s, color) => text(120, 145, s, color);
  const sparkle = (x, y, scale, color = white) => group(x, y,
    shape('M0 -11 Q1 -1 9 0 Q1 1 0 11 Q-1 1 -9 0 Q-1 -1 0 -11', color), scale);
  const shadow = (x, y, w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="4" fill="#030d208c"/>`;

  // Each pane has local paint IDs so the pair can also be exported as two complete SVGs.
  function paintKit(name) {
    const paint = id => `url(#${name}-${id})`;
    const gradient = (id, colors) =>
      `<linearGradient id="${name}-${id}" x2="0" y2="1">` +
      colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join('') +
      '</linearGradient>';
    const fills = gradient('midnight', ['#0e1931', '#1a3247', '#101c32']) +
      gradient('glass', ['#346180', '#13263d', '#071426']) +
      gradient('ice', ['#ddf6ff', '#67bcff', '#3577be']) +
      gradient('sun', ['#fff3c2', '#ffc064', '#d86c32']) +
      gradient('sea', ['#9df9e5', '#3ed2be', '#237981']);
    function pilot(id, tint) {
      const coat = paint(id);
      return `<g id="${name}-pilot-${id}">` +
        line('M-9 -20l-4 -9', slate, 3) + circle(-13, -29, 3.2, tint) +
        rect(-14, 16, 11, 10, ink, 4) + rect(3, 16, 11, 10, ink, 4) +
        rect(-15, 19, 12, 6, coat) + rect(4, 19, 12, 6, coat) +
        rect(-21, 3, 8, 14, coat, 4) + rect(13, 3, 8, 14, coat, 4) +
        rect(-13, -2, 26, 22, coat, 7) + rect(-7, 8, 14, 7, ink) + circle(1, 11, 2.4, tint) +
        rect(-20, -23, 40, 30, coat, 12) + rect(-16, -16, 33, 18, paint('glass'), 8) +
        rect(-6, -11, 4, 8, white) + rect(6, -11, 4, 8, white) +
        line('M-11 -18h11', '#ffffffb5', 2.5) + '</g>';
    }
    const pilots = pilot('ice', blue) + pilot('sun', gold);
    const robot = (x, y, id, scale = 1, facing = 1) =>
      `<use href="#${name}-pilot-${id}" transform="translate(${round(x)} ${round(y)}) scale(${scale * facing} ${scale})"/>`;
    return {paint, robot, defs: `<defs>${fills}${pilots}</defs>`};
  }

  function deck(y) {
    return shape(`M2 ${y}l52 -22h132l52 22v22H2Z`, '#1e354c') +
      line(`M3 ${y}h234M25 ${y - 10}h190M54 ${y - 22}h132`, '#46617d', 1) +
      repeat(9, j => line(`M${56 + j * 16} ${y - 22}l${(j - 4) * 12} 40`, '#47668380', 1)) +
      rect(3, y + 9, 234, 14, '#0d192a') + line(`M5 ${y + 9}h230`, '#7097b8', 1.4) +
      repeat(6, j => rect(13 + j * 39, y + 14, 17, 2, '#436480'));
  }

  // Draw the same sample on both sides. Only the chart reports measured step times.
  function batch({id, index}, right, {paint}) {
    const volume = id === 'chunk', rows = 2 + index, pairs = 2 + index;
    const accent = right ? mint : blue;
    const still = volume ?
      shape('M26 19H214L233 119H7Z', '#142941') +
      line('M26 19H214L233 119H7ZM7 119V105M233 119V105M26 19V7H214V19', slate) +
      repeat(7, i => line(`M${26 + i * 31.33} 19L${7 + i * 37.67} 119`, '#31485f', 1)) :
      rect(7, 10, 226, 113, '#0f2037', 6) + line('M12 11H228M12 122H228', slate);
    return {still, frame(t) {
      const groups = repeat(rows, row => {
        const depth = (row + .5) / rows, factor = volume ? .82 + .18 * depth : 1;
        const lane = 216 * factor / pairs, radius = Math.min(18, 42 / rows) * factor;
        const y = 12 + 105 * depth;
        return repeat(pairs, pair => {
          const center = 120 + (pair + .5 - pairs / 2) * lane;
          const time = clamp(t * 1.5 - ((pair + row) % 3) * .18);
          const distance = radius + (lane / 2 - 2 * radius - 1) * (1 - time);
          const disk = (x, warm) => {
            const body = volume ? shadow(x, y + radius * .92, radius * .9) +
              circle(x, y, radius, paint(warm ? 'sun' : right ? 'sea' : 'ice')) +
              circle(x - radius * .32, y - radius * .38, radius * .21, '#ffffffb0') :
              circle(x, y, radius, warm ? gold : accent) + circle(x, y, radius * .68, warm ? '#975327' : '#194260') +
              line(`M${x - radius * .33} ${y}h${radius * .66}`, warm ? gold : accent, 1.8);
            return `<g data-ball="${round(x)}">${body}</g>`;
          };
          return disk(center - distance, false) + disk(center + distance, true) +
            (time === 1 ? sparkle(center, y, radius / 19) : '');
        });
      });
      return groups + label(volume ? '3D · 球体示意' : '2D · 圆盘示意', accent);
    }};
  }

  function actors({index}, right, {paint}) {
    const accent = right ? mint : blue;
    const mode = right ? ['Static', 'Dynamic', 'Kinematic'][index] : 'Dynamic';
    const fixed = right ? '#6696aa' : blue;
    const still = deck(101) + repeat(23, j => {
      const x = 12 + (j % 12) * 18 + (j >= 12 ? 9 : 0), y = j < 12 ? 94 : 109;
      return `<g data-role="${right ? 'Static' : 'Dynamic'}">` +
        rect(x, y, 16, 13, fixed, 2) + rect(x + 1, y + 2, 14, 10, '#233953', 2) +
        line(`M${x + 4} ${y + 9}l7 -5`, fixed, 1.6) + '</g>';
    });
    return {still, frame(t) {
      const progress = ease(2 * t - .4);
      const x = mode === 'Dynamic' ? 88 + progress * 69 : 88;
      const y = mode === 'Kinematic' ? 74 - progress * 44 : 74;
      const cue = mode === 'Kinematic' ?
        line('M88 72V28m-7 8 7-8 7 8', gold, 2, '3 4') + line('M59 91V16M117 91V16', slate, 3) :
        line(`M${x - 66} ${y}h40l-8 -7m8 7-8 7`, gold, 3);
      const object = mode === 'Kinematic' ?
        rect(-37, -4, 74, 14, paint('sea')) + repeat(5, i => rect(i * 13 - 30, 0, 7, 5, ink)) :
        rect(-20, -20, 40, 40, paint(right ? 'sea' : 'ice'), 5) +
        rect(-15, -15, 30, 30, '#22445e') +
        line('M-11 -11L11 11M-11 11L11 -11', accent, 4);
      const note = !right ? '全为动态' : ['固定不动', '冲量推动', '脚本驱动'][index];
      return cue + shadow(x, 92, 23) + `<g data-role="${mode}">` + group(x, y, object) + '</g>' +
        text(179, 34, note, accent, 16) + label(mode, accent);
    }};
  }

  function pickup({index}, right, {paint, robot}) {
    const still = deck(98) + text(120, 22, '局部示意 · 碰撞圈', white, 15);
    return {still, frame(t) {
      const fallen = t >= .4;
      const distance = right && index < 2 && fallen;
      const wake = right && index === 3 && t >= .75;
      const bounce = t < .34 ? 46 * (1 - (t / .34) ** 2) : t < .4 ? 4 * Math.sin((t - .34) * Math.PI / .06) : 0;
      const player = 30 + (distance ? 54 * ease((t - .5) * 3) : 0);
      const award = distance && t >= .84;
      const lift = wake ? 14 * Math.sin(Math.PI * (t - .75) / .25) : 0;
      const visitor = right && index === 2 && t >= .5 ?
        circle(155, 35 + 22 * clamp((t - .5) * 3) ** 2, 13, paint('ice')) : '';
      const coins = repeat(3, j => {
        const x = 103 + j * 52, y = 84 - bounce - lift;
        const ring = distance ? '' : `<circle cx="${x}" cy="${round(y)}" r="18" fill="none" stroke="${right && fallen ? mint : blue}" stroke-width="2" stroke-dasharray="4 3"/>`;
        if (award && !j) return text(105, 55, '+1', gold, 25) + sparkle(124, 40, .72);
        return shadow(x, 99, 16) + ring + circle(x, y, 13, paint('sun')) + circle(x, y, 9, '#bf702c') +
          rect(x - 2.5, y - 6, 5, 12, gold) +
          (wake ? line(`M${x} 46v-10m-4 4 4-4 4 4`, gold, 2) : '');
      });
      const playerRange = distance ?
        `<circle cx="${round(player)}" cy="83" r="24" fill="#72efd027" stroke="${mint}" stroke-width="1.5"/>` : '';
      const grid = distance && index === 1;
      const cell = player < 77 ? 25 : 77;
      const lookup = grid ? '<g data-lookup="grid">' + rect(cell, 49, 52, 49, '#72efd02b', 0) +
        line('M25 49H233M25 49V98M77 49V98M129 49V98M181 49V98M233 49V98', mint, 1.25) + '</g>' :
        distance && !award ? repeat(3, j => line('M' + round(player) + ' 83L' + (103 + j * 52) + ' 84', gold, 2, '3 4')) : '';
      const mode = !fallen ? '下落中' : !right ? (index === 3 ? '持续模拟' : '休眠 · 可查') :
        distance ? (award ? '拾取一次' : grid ? '只查所在格' : '逐个比距离') :
        index === 2 ? '静态 · 可查' : wake ? '唤醒 · 可查' : '休眠 · 可查';
      return lookup + playerRange + coins + visitor + shadow(player, 99, 22) + robot(player, 75, 'ice', .9) +
        label(mode, right ? mint : blue);
    }};
  }

  function depth({index}, right, {paint}) {
    const offset = index ? .5 : 0;
    const fraction = Math.abs(offset) <= .1 ? .25 : 1;
    const wall = right ? rect(70, 80, 100, 10, paint('sea'), 2) :
      rect(70, 60, 100, 50, paint('sea'), 3) +
      repeat(4, i => line(`M${80 + i * 24} 64v42`, '#18445588', 2)) +
      line('M73 63h94', '#d8fff4', 2);
    const y = right ? 85 - 50 * offset : 85;
    const still = text(120, 24, `${right ? '侧面' : '正面'} · Z = ${offset}`, right ? mint : blue) +
      line('M20 85H220M20 79V92M220 79V92', slate, 1.5) + wall +
      line(`M20 ${y}H220`, '#c6dbed90', 1.5, '3 5') +
      text(20, 114, '−2', white, 15) + text(220, 114, '2', white, 15);
    return {still, frame(t) {
      const stop = right ? fraction : 1;
      const distance = Math.min(stop, t * 1.25);
      const end = round(20 + 200 * distance);
      const hit = right && !index && distance === stop;
      const ray = line(`M20 ${y}H${end}`, '#ffb95b56', 9) +
        line(`M20 ${y}H${end}`, gold, 3) + circle(20, y, 5, gold) +
        (hit ? circle(end, y, 16, '#ffc97b55') + sparkle(end, y, 1.55) :
          shape(`M${end + 5} ${y}l-11 -6v12Z`, white));
      const caption = right ? (hit ? '命中 · 25%' : distance === 1 ? '越过薄墙' : '发射中') : '相同投影';
      return ray + label(caption, hit ? gold : white);
    }};
  }

  // SweptGridMatchesAllPairsAcrossCellBoundaries, Qin Optimization 8a7058a.
  // Coordinates are exact in the solver. The 12 clustered and 36 distant points
  // use separate scales in the illustration so individual objects stay visible.
  const radius = .1;
  function collisionPairs() {
    const paths = [[-4, 2, 4, 2], [4, 2, -4, 2]];
    const fixed = (x, y) => paths.push([x, y, x, y]);
    fixed(-.05, 0);
    fixed(.05, 0);
    fixed(.8, .7);
    for (let i = 0; i < 48; i++) {
      if (i < 12) fixed(5 + i * .01, 8);
      else fixed(i * 2, 4);
    }
    const all = new Set(), candidates = new Set(), cells = new Map();
    paths.forEach(([x0, y0, x1, y1], b) => {
      for (let a = 0; a < b; a++) all.add(a * paths.length + b);
      const minX = Math.floor(Math.min(x0, x1) - radius);
      const maxX = Math.floor(Math.max(x0, x1) + radius);
      const minY = Math.floor(Math.min(y0, y1) - radius);
      const maxY = Math.floor(Math.max(y0, y1) + radius);
      for (let x = minX; x <= maxX; x++) {
        for (let y = minY; y <= maxY; y++) {
          const key = `${x},${y}`;
          if (!cells.has(key)) cells.set(key, []);
          const occupants = cells.get(key);
          for (const a of occupants) candidates.add(a * paths.length + b);
          occupants.push(b);
        }
      }
    });
    function touches(pair) {
      const [ax, ay, ax1, ay1] = paths[Math.floor(pair / paths.length)];
      const [bx, by, bx1, by1] = paths[pair % paths.length];
      const dx = ax - bx, dy = ay - by;
      const vx = ax1 - bx1 - dx, vy = ay1 - by1 - dy;
      const speed2 = vx * vx + vy * vy;
      const time = speed2 ? clamp(-(dx * vx + dy * vy) / speed2) : 0;
      return (dx + time * vx) ** 2 + (dy + time * vy) ** 2 <= (2 * radius) ** 2;
    }
    const reference = [...all].filter(touches);
    const hits = [...candidates].filter(touches);
    const confirmed = new Set(hits);
    const equal = reference.length === hits.length && reference.every(pair => confirmed.has(pair));
    const missed = [...candidates].filter(pair => !confirmed.has(pair));
    return {paths, all, candidates, reference, hits, equal, missed};
  }

  let sweep;
  function grid({index}, right, {paint}) {
    sweep ??= collisionPairs();
    const {paths, all, candidates, reference, hits, equal, missed} = sweep;
    const verify = index === 1;
    const pairs = verify ? (right ? hits : reference) : (right ? candidates : all);
    const color = right ? mint : blue;
    const count = verify ? pairs.length : pairs.size;
    const stage = verify ? (equal ? '逐对一致' : '集合有差异') : (right ? '去重候选' : '全量配对');
    const actor = (id, x, y, size, fill) =>
      `<g data-body="${id}">${circle(x, y, size, fill)}</g>`;
    const demo = `<desc>${stage} · ${count} 对。2 动 51 静，分区放大</desc>`;
    const distant = repeat(36, j => actor(17 + j, 15 + 6 * j, 13, 2.25, right || verify ? slate : blue));
    const broad = !right && !verify;
    const lanes = right ? '' : line('M10 28H230M10 70H230', '#4a7086', 1);
    // A fan of example checks on the full-scan side. The path at y=2 crosses ten columns.
    const fan = broad ? repeat(36, j => line(`M${15 + 6 * j} 13L120 49`, '#91c6ff33', 1)) : '';
    const cluster = Array.from({length: 12}, (_, j) => {
      const theta = j * Math.PI / 6;
      return [round(32 + 20 * Math.cos(theta)), round(107 + 20 * Math.sin(theta))];
    });
    const links = cluster.map(([x, y], i) => repeat(i, j =>
      line(`M${x} ${y}L${cluster[j][0]} ${cluster[j][1]}`, color + '54', 1))).join('');
    const densePairs = Array.from(pairs).filter(pair => Math.floor(pair / paths.length) >= 5 && pair % paths.length < 17);
    const nearPairs = Array.from(pairs).filter(pair => Math.floor(pair / paths.length) >= 2 && pair % paths.length < 5);
    const packed = links + cluster.map(([x, y], j) => actor(5 + j, x, y, 3.2, color)).join('') +
      text(84, 113, broad ? '12 个' : densePairs.length + ' 对', color);
    const near = line('M145 83v46', '#8ba7c7', 1.5, '4 4') +
      line('M138 115L164 91 152 115', verify ? '#ff9e8480' : gold, 1.8, '3 4') +
      actor(2, 138, 115, 8, color) + actor(3, 152, 115, 8, color) + actor(4, 164, 91, 7, verify ? slate : gold) +
      (verify ? line('M159 86l10 10m0 -10l-10 10', coral, 2.4) : '') +
      text(205, 113, broad ? '3 个' : nearPairs.length + ' 对', verify ? color : gold);
    const still = demo + distant + lanes + fan + line('M32 49H208', '#d5eeee80', 1.6, '4 4') +
      packed + near + text(58, 148, '密集组', white, 15) + text(177, 148, '跨格组', white, 15);
    return {still, frame(t) {
      const position = id => paths[id][0] * (1 - t) + paths[id][2] * t;
      const x = id => round(120 + 22 * position(id));
      const swept = right ? repeat(10, j => {
        const column = j - 5;
        const fromLeft = column <= Math.floor(position(0) + radius);
        const fromRight = column >= Math.floor(position(1) - radius);
        const tint = fromLeft && fromRight ? '#296169' : fromLeft ? '#2d567f' : fromRight ? '#715437' : '#263c54';
        return rect(10 + j * 22, 28, 20, 20, tint, 2) + rect(10 + j * 22, 50, 20, 20, tint, 2);
      }) : '';
      const travel = line(`M32 45H${x(0)}`, '#88c6ffbb', 3) + line(`M208 53H${x(1)}`, '#ffd383bb', 3);
      const bodies = actor(0, x(0), 49, 9, paint('ice')) + actor(1, x(1), 49, 9, paint('sun'));
      const crossing = Math.abs(position(0) - position(1)) <= 2 * radius;
      const hit = t >= .5 || crossing;
      const contact = hit ? circle(120, 49, crossing ? 21 : 12, '#ffc86848') +
        sparkle(120, 49, crossing ? 1.95 : .81, white) : circle(120, 49, 3.2, white);
      const total = broad ? '2 动 51 静' : verify && right ? `排除 ${missed.length} 对` : hit ? '交叉 1 对' : '相向穿越';
      return `<g data-crossing="${crossing}" data-hit="${hit}">${swept}${travel}${bodies}${contact}</g>` +
        rect(72, 63, 96, 20, '#102039', 8) + text(120, 78, total, verify && right ? gold : white, 15);
    }};
  }

  const cases = {chunk: batch, world: batch, pickup, depth, actors, grid};

  function panes(state) {
    return [false, true].map(right => {
      const name = `physics-${state.id}-${Number(right)}`;
      const kit = paintKit(name);
      const {still, frame} = cases[state.id](state, right, kit);
      const value = right ? state.b : state.a;
      const backdrop = rect(0, 0, 240, 154, kit.paint('midnight'), 12);
      const svg = `<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg"` +
        ` data-physics="${state.id}" data-reading="${value}" role="img" font-family="system-ui, sans-serif">` +
        `<title>模拟 · ${documentTitle(state, right)}</title>${kit.defs}${backdrop}${still}` +
        `<g data-frame="">${frame(1)}</g></svg>`;
      return {svg, frame};
    });
  }

  function documentTitle({id, index}, right) {
    switch (id) {
      case 'chunk': return right ? 'ECS Unity Physics 球体碰撞' : 'Rigidbody 球体碰撞';
      case 'world': return right ? 'PhysicsCore2D 圆盘接触' : 'Rigidbody2D 圆盘接触';
      case 'pickup': return right ? ['停算后逐个按距离拾取', '停算后只检查所在格', '转为静态保留碰撞', '休眠后再次唤醒'][index] :
        index === 3 ? '禁止休眠' : '落稳休眠仍可查询';
      case 'depth': return right ? (index ? '侧面深度错开' : '射线在四分之一处命中') : '相同的 XY 投影';
      case 'actors': return right ? ['固定墙块', '可推动的箱子', '脚本控制升降台'][index] : '全部使用动态刚体';
      case 'grid': return '高速穿越和跨格接触，密集组与远端分区放大';
    }
  }

  let dispose, current;
  window.qinCaseDemo = state => {
    dispose?.();
    current = panes(state);
    return current.map(pane => pane.svg);
  };

  // Both pictures share a single scrubbable, one-shot clock. No document-level input handlers.
  window.qinCaseMounted = state => {
    dispose?.();
    const chart = document.getElementById('chart');
    const pictures = [...chart.querySelectorAll(`svg[data-physics="${state.id}"]`)];
    if (pictures.length !== 2) return;
    const layers = pictures.map(svg => svg.querySelector('[data-frame]'));
    const frames = current.map(pane => pane.frame);
    const controller = new AbortController();
    const listen = (node, event, fn) => node.addEventListener(event, fn, {signal: controller.signal});
    const controls = document.createElement('div');
    controls.dataset.physicsPlayer = state.id;
    controls.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 11px;background:#111d30;color:#c3d4e7;font-size:14px';
    controls.innerHTML = '<button type="button" style="min-width:4.2em;padding:7px 10px;min-height:38px">重播</button>' +
      '<input type="range" min="0" max="100" value="100" aria-label="拖动查看模拟过程" style="min-width:0;flex:1;width:auto;margin:0;min-height:36px">' +
      '<span style="text-align:right;flex:none;width:8.1em;white-space:nowrap"></span>';
    chart.after(controls);
    const button = controls.querySelector('button'), slider = controls.querySelector('input');
    const status = controls.querySelector('span');
    const duration = state.id === 'pickup' ? 3800 :
      state.id === 'world' || state.id === 'chunk' ? 3600 : 2600;
    let request = 0, progress = 1, lastTime = null;
    function seek(t) {
      progress = clamp(t);
      slider.value = String(Math.round(progress * 100));
      let stage = slider.value + '%';
      if (state.id === 'chunk' || state.id === 'world')
        stage = progress < .67 ? '相向运动' : progress < .91 ? '接触' : '停止';
      if (state.id === 'pickup') stage = progress < .4 ? '下落' : progress < .5 ? '落稳' : state.choice;
      if (state.id === 'grid') {
        const separation = Math.abs(8 - 16 * progress);
        stage = separation <= radius * 2 ? '高速交叉' : '相距 ' + separation.toFixed(2);
      }
      status.textContent = '模拟 · ' + stage;
      slider.setAttribute('aria-valuetext', status.textContent);
      layers.forEach((layer, i) => { layer.innerHTML = frames[i](progress); });
      button.textContent = request ? '暂停' : progress === 1 ? '重播' : '播放';
    }
    function pause() {
      if (request) cancelAnimationFrame(request);
      request = 0;
      button.textContent = progress === 1 ? '重播' : '播放';
    }
    function play() {
      const start = progress === 1 ? 0 : progress;
      // Dwell at closest approach to make a single high-speed contact inspectable.
      const hold = state.id === 'grid' && start < .5 ? 540 : 0;
      let origin;
      function advance(now) {
        if (!chart.isConnected || !pictures[0].isConnected) return dispose();
        origin ??= now;
        const elapsed = now - origin + start * duration;
        let t = elapsed / duration;
        if (t >= .5 && hold) t = Math.max(.5, (elapsed - hold) / duration);
        if (lastTime === null || now - lastTime >= 1000 / 30 || t >= 1) {
          if (t !== progress) seek(t);
          lastTime = now;
        }
        if (t < 1) request = requestAnimationFrame(advance);
        else pause();
      }
      lastTime = null;
      request = requestAnimationFrame(advance);
      seek(start);
    }
    listen(button, 'click', () => request ? pause() : play());
    listen(slider, 'input', () => { pause(); seek(slider.valueAsNumber / 100); });
    listen(slider, 'keydown', event => {
      if (event.key.startsWith('Arrow')) event.stopPropagation();
    });
    for (const picture of pictures) {
      picture.style.cssText = 'cursor:ew-resize;touch-action:pan-y;user-select:none';
      const scrub = event => {
        const bounds = picture.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width;
        const fraction = state.id === 'grid' ? (x * 240 - 32) / 176 : x;
        seek(state.id === 'grid' && Math.abs(fraction - .5) < .025 ? .5 : fraction);
      };
      listen(picture, 'pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        pause();
        picture.setPointerCapture(event.pointerId);
        scrub(event);
      });
      listen(picture, 'pointermove', event => {
        if (picture.hasPointerCapture(event.pointerId)) scrub(event);
      });
    }
    dispose = () => {
      pause();
      controller.abort();
      controls.remove();
      dispose = null;
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) seek(1);
    else play();
  };
})();
