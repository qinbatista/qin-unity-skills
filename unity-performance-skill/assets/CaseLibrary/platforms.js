// Shared by the seven asset lessons. The parent only remembers the selected platform.
(() => {
  'use strict';
  const id = location.pathname.split('/').at(-2);
  const targets = {
    base: ['原例', '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 4 4 4-4 5 5"/><circle cx="15" cy="8" r="1"/>'],
    web: ['WebGL', '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M3 9h18M3 15h18"/>'],
    android: ['Android', '<path d="m6 4 2.2 3.6M18 4l-2.2 3.6"/><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M1 17a11 11 0 0 1 22 0Z M7 11.4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5 M17 11.4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5"/>'],
    ios: ['iOS', '<rect x="5.3" y="1.5" width="13.4" height="21" rx="3.4"/><path d="M10.4 4h3.2M10 19.8h4"/>']
  };
  const profiles = {
    web: {
      rule: '桌面浏览器支持 S3TC 时用 DXT。移动浏览器需另查 ASTC 支持。',
      blocks: [['DXT5',4,16], ['DXT1 RGB',4,8], ['ASTC 6×6',6,16]]
    },
    android: {
      rule: 'GLES 3 用 ETC2。有透明度选 RGBA，无透明度选 RGB。支持 ASTC 时再比较画质。',
      blocks: [['ETC2 RGBA',4,16], ['ETC2 RGB',4,8], ['ASTC 6×6',6,16]]
    },
    ios: {
      rule: '支持 ASTC 的设备上，细线先试 4×4，大图从 6×6 开始比较。',
      blocks: [['ASTC 6×6',6,16], ['ASTC 4×4',4,16], ['ASTC 8×8',8,16]]
    }
  };
  const cues = {
    texture: '放大看树冠边缘',
    slice: '看九宫格的圆角',
    ripple: '看波纹的半透明边',
    atlas: '看旋转帧里的高光',
    gradient: '看渐变有无色带',
    caps: '看两端的细线'
  };
  const picker = document.createElement('nav');
  picker.id = 'platforms';
  picker.setAttribute('aria-label','素材平台');
  const query = s => document.querySelector(s);
  const embedded = window !== window.top;
  const isRule = id === 'blocks';
  const updateView = isRule ? calculator() : comparison();
  const params = new URLSearchParams(location.search);
  const start = params.get('target');
  (isRule ? query('h1') : query('main')).before(picker);
  for (const [os, [name, icon]] of Object.entries(targets)) {
    const plate = document.createElement('button');
    plate.dataset.os = os;
    plate.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' + icon + '</svg>' + name;
    plate.onclick = () => {
      if (plate.getAttribute('aria-pressed') === 'true') return;
      select(os);
      if (embedded) window.parent.postMessage({assetTarget:os}, '*');
    };
    picker.append(plate);
  }
  function select(os) {
    for (const plate of picker.children) {
      const active = plate.dataset.os === os;
      plate.setAttribute('aria-pressed', String(active));
      if (active) document.body.style.setProperty('--profile', getComputedStyle(plate).getPropertyValue('--plate'));
    }
    updateView(os);
  }
  select(Object.hasOwn(targets,start) ? start : 'base');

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
        home.onclick = base ? jump : () => { details.querySelector('details').open = true; };
        home.hash = base ? 'code' : 'format-view';
        home.textContent = base ? '查看源码' : '查看数据';
      }
      if (base) {
        if (error && !split.valueAsNumber) display(restoreCut);
        error = false;
        image(left, 'figure b', 'before.png', '优化前');
        image(right, 'figure b+b', 'after.png', '优化后');
        return;
      }
      const {codec, bytes, changed} = record.profiles[os];
      const file = '../../formats/' + id + '/' + codec;
      const label = codec.replace('ETC2_RGBA8','ETC2 RGBA').replace('ASTC_', 'ASTC ').replace('x','×');
      const target = os === 'web' ? '桌面 · S3TC' : os === 'android' ? 'GLES 3' : codec === 'ASTC_4x4' ? '保留细线' : '节省空间';
      const pct = bytes / (pixels*4) * 100;
      image(left, 'figure b', 'after.png', 'RGBA32');
      details.innerHTML = `
        <h1>${label}</h1><p>${target} · ${cues[id]}</p>
        <h2>样帧首层 · ${width} × ${height} px</h2>
        <strong>−${Number((100-pct).toFixed(1))}%</strong>
        <label>RGBA32<span><em></em></span>${size(pixels*4)}</label>
        <label>${label.split(' ')[0]}<span><em style="width:${pct}%"></em></span>${size(bytes)}</label>
        <div class="inspect"><button>差异 ×8</button><span>误差 &gt; 8 的像素 · ${(100*changed/pixels).toFixed(2)}%</span></div>
        <details><summary>怎么算</summary><p>${profiles[os].rule}</p>
        <p>Unity Editor 用 ${codec} 压缩同一张优化后样帧，解码后对比。首层 ${bytes.toLocaleString('en-US')} B，不含 mipmap。此处只测样帧，不代表原素材、下载量或真机内存。</p>
        <p>逐像素比较预乘 RGB 和透明度，取最大通道差。差值超过 8/255 的有 ${changed} 个。差异图放大 8 倍，越亮差别越大。</p></details>`;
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
