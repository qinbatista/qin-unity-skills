// The tree stays at its captured resolution. Only the square mip estimate is resized.
function blockInspector() {
  const node = id => document.getElementById(id);
  const formats = {
    base: ['ASTC_4x4', 'ASTC_6x6', 'ASTC_12x12'],
    web: ['DXT5', 'DXT1', 'ASTC_6x6'],
    android: ['ETC2_RGBA8', 'ETC2_RGB', 'ASTC_6x6'],
    ios: ['ASTC_6x6', 'ASTC_4x4', 'ASTC_8x8']
  };
  const name = codec => codec.replace('ASTC_', 'ASTC ').replace('x','×')
    .replace('ETC2_RGBA8','ETC2 RGBA').replace('ETC2_RGB','ETC2 RGB').replace('DXT1','DXT1 RGB');
  const src = codec => '../../samples/blocks/' + codec + '.png';
  const text = (id, value) => node(id).textContent = value;
  const number = n => n.toLocaleString('en-US');
  function size(bytes) {
    const unit = bytes >= 1048576 ? 1048576 : 1024;
    return Number((bytes / unit).toFixed(2)) + (unit === 1024 ? ' KiB' : ' MiB');
  }
  const tree = node('tree'), input = node('input');
  const patch = 48;
  const origin = 96, reset = node('reset');
  let x = origin, y = origin, codec;
  function showReset() {
    reset.hidden = x === origin && y === origin && input.value === input.defaultValue &&
      codec === options.firstElementChild.value;
  }
  // A 48 px window spans a whole number of blocks in every supported format.
  function position() {
    const {edge} = blockSamples[codec];
    x = Math.max(0, Math.min(256 - patch, Math.round(x)));
    y = Math.max(0, Math.min(192 - patch, Math.round(y)));
    showReset();
    const style = node('preview').style;
    style.setProperty('--x', x / 256 * 100 + '%');
    style.setProperty('--y', y / 192 * 100 + '%');
    style.setProperty('--u', x / (256 - patch) * 100 + '%');
    style.setProperty('--v', y / (192 - patch) * 100 + '%');
    style.setProperty('--tile', edge / patch * 100 + '%');
    style.setProperty('--offset-x', -(x % edge) / (patch - edge) * 100 + '%');
    style.setProperty('--offset-y', -(y % edge) / (patch - edge) * 100 + '%');
  }
  function sample(event) {
    const box = tree.getBoundingClientRect();
    x = (event.clientX - box.left) / box.width * 256 - patch / 2;
    y = (event.clientY - box.top) / box.height * 192 - patch / 2;
    position();
  }
  tree.onpointerdown = event => { tree.setPointerCapture(event.pointerId); sample(event); };
  tree.onpointermove = event => { if (tree.hasPointerCapture(event.pointerId)) sample(event); };
  tree.onkeydown = event => {
    const offset = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[event.key];
    if (!offset) return;
    event.preventDefault();
    x += offset[0] * 4;
    y += offset[1] * 4;
    position();
  };
  function estimate() {
    const {edge, stride} = blockSamples[codec];
    const n = input.valueAsNumber, count = Math.ceil(n / edge);
    const raw = n * n * 4, packed = count * count * stride;
    text('value', number(n) + ' × ' + number(n) + ' px');
    text('raw', size(raw));
    text('packed', size(packed));
    text('result', '省 ' + size(raw - packed));
    text('percent', Number((100 - packed / raw * 100).toFixed(1)) + '%');
    node('fill').style.width = packed / raw * 100 + '%';
    text('note', number(count) + ' × ' + number(count) + ' 块 × ' + stride + ' B');
    text('formula', '每边 ' + number(n) + ' ÷ ' + edge + ' 向上取整为 ' + number(count)
      + ' 块。共 ' + number(count * count) + ' 块，占 ' + number(packed) + ' B。');
  }
  input.oninput = () => { estimate(); showReset(); };
  const options = node('options');
  reset.onclick = () => {
    x = y = origin;
    input.value = input.defaultValue;
    choose(options.firstElementChild.value);
    tree.focus({preventScroll:true});
  };
  function choose(key) {
    codec = key;
    const {edge, stride} = blockSamples[key];
    for (const button of options.children) button.setAttribute('aria-pressed', String(button.value === key));
    node('decoded').src = src(key);
    text('target', name(key));
    text('codec', name(key) + ' · 局部放大');
    text('legend', '每格 ' + edge + ' × ' + edge + ' 像素 · ' + stride + ' B');
    text('insight', key.startsWith('ASTC_') ? '每块固定 16 B。块越大，越省空间，细枝越容易糊。'
      : stride === 8 ? '适合不透明贴图。看看树枝边缘。' : '保留透明度，适合需要柔和边缘的贴图。');
    position();
    estimate();
  }
  return os => {
    options.replaceChildren(...formats[os].map(key => {
      const button = document.createElement('button');
      button.value = key;
      const tile = document.createElement('span');
      tile.style.backgroundImage = 'url(' + src(key) + ')';
      button.append(tile, os === 'base' ? name(key).slice(5) : name(key));
      button.onclick = () => choose(key);
      return button;
    }));
    choose(formats[os][0]);
  };
}
