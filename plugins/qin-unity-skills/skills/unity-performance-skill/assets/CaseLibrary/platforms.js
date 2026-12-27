// The gallery owns its platform row. Standalone pages mount their own.
(() => {
  'use strict';
  const id = location.pathname.split('/').at(-2);
  const query = s => document.querySelector(s);
  const embedded = window !== window.top;
  let updateView;
  if (id === 'shape') updateView = shapePreview();
  else if (id === 'blocks') updateView = blockInspector();
  else updateView = comparison();
  const start = new URLSearchParams(location.search).get('target');
  document.body.classList.add('asset-page');
  if (embedded) {
    document.body.classList.add('embedded');
    query('header').hidden = true;
  }
  function select(os) {
    if (!Object.hasOwn(assetTargets, os) || document.body.dataset.os === os) return;
    document.body.dataset.os = os;
    updateView(os);
  }
  select(Object.hasOwn(assetTargets, start) ? start : 'base');
  if (embedded && new URLSearchParams(location.search).has('library')) {
    window.addEventListener('message', event => {
      if (event.source === window.parent && typeof event.data?.assetTarget === 'string') {
        select(event.data.assetTarget);
      }
    });
  } else {
    const picker = document.createElement('nav');
    picker.id = 'platforms';
    picker.setAttribute('aria-label','素材平台');
    query('main').before(picker);
    mountPlatformPicker(picker, document.body.dataset.os, select);
  }

  function comparison() {
    const record = assetFormats[id];
    const {width, height} = record;
    const pixels = width * height;
    const size = bytes => Number((bytes/1024).toFixed(2)) + ' KiB';
    const left = query('#original img'), right = query('figure img');
    const original = query('article');
    const sliced = id === 'slice' || id === 'caps';
    query('#center').onclick = () => display(50);
    const details = document.createElement('article');
    details.id = 'format-view';
    details.setAttribute('aria-live','polite');
    original.after(details);
    let error = false, restoreCut = 50;
    function image(side, tag, src, label) {
      side.src = src;
      if (sliced) side.parentElement.style.setProperty('--frame', `url("${side.src}")`);
      side.alt = query(tag).textContent = label;
    }
    return os => {
      const base = os === 'base';
      original.hidden = !base;
      details.hidden = base;
      if (base) {
        if (error && !split.valueAsNumber) display(restoreCut);
        error = false;
        image(left, 'figure b', 'before.png', sliced ? '整图拉伸' : '优化前');
        image(right, 'figure b+b', 'after.png', sliced ? '切片拉伸' : '优化后');
        return;
      }
      const {codec, bytes} = record.profiles[os];
      const file = '../../formats/' + id + '/' + codec;
      const label = codec.replace('ETC2_RGBA8','ETC2 RGBA').replace('ASTC_', 'ASTC ').replace('x','×');
      const pct = bytes / (pixels*4) * 100;
      const saving = costChange(pixels*4,bytes);
      image(left, 'figure b', 'after.png', 'RGBA32');
      details.innerHTML = `
        <h1>${label}</h1>
        <h2>${width} × ${height} · 样帧首层</h2>
        <strong>−${saving.rate}<small>节省 ${size(pixels*4-bytes)}</small></strong>
        <label>优化前 · RGBA32<span><em></em></span>${size(pixels*4)}</label>
        <label>优化后 · ${label.split(' ')[0]}<span><em style="width:${pct}%"></em></span>${size(bytes)}</label>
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
