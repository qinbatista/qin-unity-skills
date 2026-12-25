// The gallery owns its platform row. Standalone pages mount their own.
(() => {
  'use strict';
  const id = location.pathname.split('/').at(-2);
  const profiles = {
    web: {
      rule: '桌面用 DXT，移动端先查 ASTC 支持。',
      blocks: [['DXT5',4,16], ['DXT1 RGB',4,8], ['ASTC 6×6',6,16]]
    },
    android: {
      rule: 'ETC2 透明图选 RGBA，不透明选 RGB。',
      blocks: [['ETC2 RGBA',4,16], ['ETC2 RGB',4,8], ['ASTC 6×6',6,16]]
    },
    ios: {
      rule: 'ASTC 细线试 4×4，大图试 6×6。',
      blocks: [['ASTC 6×6',6,16], ['ASTC 4×4',4,16], ['ASTC 8×8',8,16]]
    }
  };
  const query = s => document.querySelector(s);
  const embedded = window !== window.top;
  const isRule = id === 'blocks';
  const updateView = isRule ? calculator() : comparison();
  const start = new URLSearchParams(location.search).get('target');
  document.body.classList.add('asset-page');
  if (embedded) document.body.classList.add('embedded');
  function select(os) {
    if (!Object.hasOwn(assetTargets, os) || document.body.dataset.os === os) return;
    document.body.dataset.os = os;
    updateView(os);
  }
  select(Object.hasOwn(assetTargets, start) ? start : 'base');
  if (embedded && start) {
    window.addEventListener('message', event => {
      if (event.source === window.parent && typeof event.data?.assetTarget === 'string') {
        select(event.data.assetTarget);
      }
    });
  } else {
    const picker = document.createElement('nav');
    picker.id = 'platforms';
    picker.setAttribute('aria-label','素材平台');
    (isRule ? query('h1') : query('main')).before(picker);
    mountPlatformPicker(picker, document.body.dataset.os, select);
  }

  // Reuse the original calculator's slider, chart, option handlers and reset.
  function calculator() {
    if (embedded) query('header').hidden = true;
    const defaults = {items:model.items, label:model.labels[1], tip:query('.method').textContent};
    return os => {
      const profile = profiles[os];
      model.items = profile ? profile.blocks.map(([label,block,size]) => [label,0,0,'',block,size]) : defaults.items;
      model.labels[1] = defaults.label;
      query('.method').textContent = profile?.rule || defaults.tip;
      byId('pick').textContent = profile ? '压缩格式' : model.pick;
      choices.forEach((button,i) => button.textContent = model.items[i][0]);
      selected = 0;
      render();
    };
  }

  function comparison() {
    const record = assetFormats[id];
    const {width, height} = record;
    const pixels = width * height;
    const size = bytes => Number((bytes/1024).toFixed(2)) + ' KiB';
    const left = query('#original img'), right = query('figure img');
    const original = query('article');
    const home = query('#home');
    const jump = home.onclick;
    query('#center').onclick = () => display(50);
    const details = document.createElement('article');
    details.id = 'format-view';
    details.setAttribute('aria-live','polite');
    original.after(details);
    let error = false, restoreCut = 50;
    function image(side, tag, src, label) {
      side.src = src;
      side.alt = query(tag).textContent = label;
    }
    return os => {
      const base = os === 'base';
      original.hidden = !base;
      details.hidden = base;
      if (jump) {
        home.onclick = base ? jump : null;
        home.href = base ? '#code' : '../../index.html';
        home.textContent = base ? '查看源码' : '‹ 案例库';
      }
      if (base) {
        if (error && !split.valueAsNumber) display(restoreCut);
        error = false;
        image(left, 'figure b', 'before.png', '优化前');
        image(right, 'figure b+b', 'after.png', '优化后');
        return;
      }
      const {codec, bytes} = record.profiles[os];
      const file = '../../formats/' + id + '/' + codec;
      const label = codec.replace('ETC2_RGBA8','ETC2 RGBA').replace('ASTC_', 'ASTC ').replace('x','×');
      const pct = bytes / (pixels*4) * 100;
      image(left, 'figure b', 'after.png', 'RGBA32');
      details.innerHTML = `
        <h1>${label}</h1>
        <h2>${width} × ${height} · 样帧首层</h2>
        <strong>−${Number((100-pct).toFixed(1))}%</strong>
        <label>RGBA32<span><em></em></span>${size(pixels*4)}</label>
        <label>${label.split(' ')[0]}<span><em style="width:${pct}%"></em></span>${size(bytes)}</label>
        <button class="inspect" title="越亮的地方差异越大">差异 ×8</button>`;
      const inspect = details.querySelector('button');
      function show() {
        inspect.setAttribute('aria-pressed', String(error));
        image(right, 'figure b+b', file + (error ? '-error.png' : '.png'), error ? '差异 ×8' : label);
      }
      inspect.onclick = () => {
        error = !error;
        if (error) {
          restoreCut = split.valueAsNumber;
          display(0);
        } else if (!split.valueAsNumber) display(restoreCut);
        show();
      };
      show();
    };
  }
})();
