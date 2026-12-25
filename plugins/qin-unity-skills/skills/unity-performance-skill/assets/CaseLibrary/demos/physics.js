// Offline illustrations of SimulationCases.cs. The outer comparison owns the recorded totals.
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

  // Project a sample of entity IDs onto four lanes. A tile represents a chunk, not its capacity.
  function chunk({index}, right, {robot}) {
    const snapshotMode = index === 1;
    const rows = snapshotMode ? 1 : 4;
    const members = Array.from({length: snapshotMode ? 5 : 24}, (_, i) => {
      const id = snapshotMode ? 7 * i : Math.floor(i / 6) * 32 + (i % 6) * 6;
      const x = id % 32, first = x + 1 + id % 3;
      const second = first + Math.sign(12 - first);
      return [x, first, second, second + Math.sign(24 - second)];
    });
    const project = n => round(16 + n * 6.3);
    const still = repeat(rows, j => line(`M9 ${snapshotMode ? 108 : 52 + j * 22}h222`, '#7192b343', 1));
    return {still, frame(t) {
      const tick = Math.min(2, Math.floor(t * 3));
      const step = ease(t * 3 - tick);
      const target = tick === 2 ? 24 : 12;
      const goal = project(target);
      const tint = right ? mint : blue;
      const positions = members.map(xs => project(xs[tick] + (xs[tick + 1] - xs[tick]) * step));
      let result = line(`M${goal} 25V119`, '#ffce685e', 1.5, '3 5') +
        group(goal, 15, shape('M0 11L-8 1 0 -9 8 1Z', gold) + circle(0, 1, 3, '#a95521')) +
        text(goal + (target === 12 ? 37 : -37), 21, `X ${target}`, gold, 16);
      if (snapshotMode && tick) {
        // One player Transform is sampled per follower tick, never once per chunk.
        const wires = positions.map(x => line(`M${x} 78V57L${right ? goal : x} 41`, tint, 1.8)).join('');
        result += wires + (right ? line(`M${goal} 23v18`, gold) + circle(goal, 41, 6, gold) :
          positions.map(x => line(`M${goal} 23L${x} 42`, '#ffc67580', 1.5) + circle(x, 42, 5, gold)).join(''));
      }
      result += positions.map((x, i) => {
        const y = snapshotMode ? 94 : 42 + 22 * Math.floor(i / 6);
        if (snapshotMode) return robot(x, y, 'ice', .59, goal < x ? -1 : 1);
        if (!right) return robot(x, y, 'ice', .35, goal < x ? -1 : 1);
        return group(x, y, rect(-11, -9, 22, 18, '#286269', 4) +
          line('M-8 -8h16', mint, 1.4) + repeat(3, k => circle(-6 + k * 6, 1, 2.25, mint)));
      }).join('');
      const title = snapshotMode ? (!tick ? '首轮独立移动' : right ? '每轮共用一份' : '逐人读取 · 演算') :
        (right ? '分为 24 块' : '角色抽样');
      return result + label(title, tint);
    }};
  }

  function world({index}, right, {paint}) {
    const cross = right && index === 1;
    const still = line('M14 87H226M64 81v12m112 -12v12', '#708fad', 1.5, '4 4') +
      text(64, 119, '−10', blue, 16) + text(176, 119, '+10', mint, 16);
    return {still, frame(t) {
      const lowTarget = t >= .5;
      const lowWorld = lowTarget !== cross;
      const local = lowTarget ? (t - .5) * 2 : t * 2;
      const x = lowWorld ? 176 : 64, probe = lowTarget ? 176 : 64;
      const tint = lowWorld ? mint : blue;
      const y = (lowWorld ? 57 : 65) - 29 * (1 - ease(local * 2.3));
      const support = lowWorld ? circle(x, 87, 19, paint('sea')) + circle(x, 87, 13, '#1f5d68') :
        rect(13, 76, 102, 22, paint('ice'), 5) + repeat(6, j => rect(21 + 15 * j, 84, 10, 7, '#2d6595'));
      const cursor = group(probe, 87, circle(0, 0, 12, '#071728bc') +
        line('M-18 0h8M10 0h8M0 -18v8M0 10v8', gold, 2.3) +
        line('M-11 0a11 11 0 1 1 22 0a11 11 0 1 1 -22 0', gold, 1.8) +
        (cross ? line('M-4 -4l8 8m0 -8l-8 8', coral, 2.6) : circle(0, 0, 4.4, white)));
      return text(120, 22, lowWorld ? '底层 2D' : 'Physics2D', tint) +
        support + circle(x, y, 11, paint('sun')) + circle(x - 3, y - 4, 2.8, white) +
        cursor + label(right ? (cross ? '查询为空' : '找到支撑物') : (lowTarget ? '圆台中心' : '地板中心'), cross ? gold : white);
    }};
  }

  function pickup({index}, right, {paint, robot}) {
    const still = deck(102) + shadow(42, 99, 23) + shadow(198, 99, 23);
    const coin = (x, y, amount) => group(x, y, circle(0, 0, 23, '#ffd06919') +
      circle(0, 2, 16, '#b76223') + circle(0, 0, 16, paint('sun')) +
      circle(0, 0, 12, '#e58a30') + circle(0, 1, 11, '#ffe098') +
      text(0, 7, amount, '#85410f', 19) + sparkle(-12, -11, .65));

    // Drop -> A claims -> target lost -> B claims -> slot reused -> B claims again.
    // These are visual checkpoints, not a second source of wallet credits.
    return {still, frame(t) {
      const time = right ? t * [1, 2, 5][index] : 0;
      const lost = time >= 1.25, reused = time >= 3;
      const settled = time >= 4.5;
      const height = 31 * ease((time - 3.5) * 1.4);
      let x = 120, y = 74, caption = '两人靠近', trail = '';
      if (right) {
        if (time < 1.25) {
          x += 78 * ease(Math.min(.5, time * .5));
          trail = line('M120 74H198', blue, 2, '4 5');
          caption = time < .12 ? '掉落 5 枚' : time < .6 ? '黄方未抢到' : '蓝方认领 #2';
        } else if (time <= 2) {
          x += 39 * (1 - ease((time - 1.25) * 2));
          caption = '撤销 · 退回原位';
        } else if (!reused) {
          x -= 78 * ease((time - 2) * .5);
          caption = '黄方认领 #4';
        } else {
          const progress = ease(time - 3.5);
          x -= 78 * progress;
          y -= height * progress;
          trail = line(`M120 74L42 ${round(74 - height)}`, gold, 2, '4 5');
          caption = time < 3.55 ? '复用 · #4 失效' : settled ? '#6 仅入账一次' : '黄方认领 #6';
        }
      }
      const figures = robot(42, 74 - height, 'sun', .89) +
        (lost ? line('M181 96h34', slate, 2, '3 5') : robot(198, 74, 'ice', .89, -1));
      const award = settled ? text(120, 66, '+7', gold, 31) +
        sparkle(92, 44, .75, gold) + sparkle(148, 72, .55, gold) : coin(x, y, reused ? 7 : 5);
      return trail + figures + award + label(caption, right ? (lost && !reused ? white : gold) : blue);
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

  function actors({index}, right, {robot}) {
    const still = deck(104) + line('M29 104h182M29 70h182', '#85acd455', 1.5, '4 6');
    return {still, frame(t) {
      const moving = right ? ease(t * (index ? 1.3 : 1.8)) : 0;
      const off = right && !index && t >= .75;
      const leader = round(33 + 57 * moving), peer = leader + 114;
      const travel = right ? line(`M33 101H${leader}M147 67H${peer}`, '#95ddf490', 3, '3 6') : '';
      const active = shadow(leader, 102, 21) +
        robot(leader, 79 - Math.abs(Math.sin(t * 3 * Math.PI)) * (moving && moving < 1 ? 5 : 2), 'ice', .89);
      const companion = off ? group(peer, 48, circle(0, 0, 16, '#182b42') +
        line('M0 -9v9m-6 -5a9 9 0 1 0 12 0', slate, 3)) :
        shadow(peer, 68, 21) + robot(peer, 46, 'sun', .84) +
        line(`M${peer - 27} 46a27 27 0 1 1 54 0a27 27 0 1 1 -54 0`, mint, 1.7, '5 4') +
        rect(peer - 38, 16, 5, 15, gold, 1) + rect(peer - 30, 16, 5, 15, gold, 1);
      const caption = !right ? '停动画 · 留碰撞' : off ? '同伴已停用' : '各自右移 1 格';
      return travel + active + companion + label(caption, right ? mint : white);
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

  const cases = {chunk, world, pickup, depth, actors, grid};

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
      case 'chunk': return index ? (right ? '每轮共享一个玩家快照' : '每个角色读取玩家位置') :
        (right ? '24 块处理全部角色' : '抽样显示角色的三个移动周期');
      case 'world': return right ? (index ? '跨世界查询为空' : '找到同一世界的支撑物') : '地板和圆台分别属于两个世界';
      case 'pickup': return right ? ['先认领，不结算', '目标消失，金币退回', '旧认领失效，只入账七枚'][index] : '两人争抢金币';
      case 'depth': return right ? (index ? '侧面深度错开' : '射线在四分之一处命中') : '相同的 XY 投影';
      case 'actors': return right ? (index ? '两个角色分别右移一格' : '停用同伴，领队仍在场') : '关闭同伴动画，保留碰撞体';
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
    const duration = state.id === 'pickup' && state.index === 2 ? 5100 :
      state.id === 'world' || state.id === 'chunk' ? 3600 : 2600;
    let request = 0, progress = 1, lastTime = null;
    function seek(t) {
      progress = clamp(t);
      slider.value = String(Math.round(progress * 100));
      let stage = slider.value + '%';
      if (state.id === 'chunk') stage = ['独立移动', '跟随一轮', '跟随二轮'][Math.min(2, Math.floor(progress * 3))];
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
