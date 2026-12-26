// Use the same local source as the comparison. Keep the wipe free of annotations.
(() => {
  const id = location.pathname.split('/').at(-2);
  const original = document.querySelector('article');
  const paint = (path, x, y, w, h) => `<image href="${path}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  const box = (x,y,w,h,style='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" ${style}/>`;
  const line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const arrow = line('M126 48h23m-6-6 6 6-6 6');
  const sequence = (length, draw) => Array.from({length}, (_,i) => draw(i)).join('');
  const grid = (x,y,cols,rows,step) => sequence(cols * rows, i =>
    box(x + i%cols*step, y + Math.floor(i/cols)*step, step, step, 'fill="none" stroke="#b5c9f433"'));
  function slicing(ends) {
    const w = ends ? 36 : 20, h = ends ? 88 : 20, scale = ends ? 1 : 4;
    const src = ends ? 'source/rounded-caps.png' : 'source/rounded-slice.png';
    const source = paint(src, 60 - w*scale/2, 48 - h*scale/2, w*scale, h*scale);
    const guides = ends ? 'M58 4v88M62 4v88M182 13v70M250 13v70' :
      'M56 8v80M64 8v80M20 44h80M20 52h80M176 13v70M256 13v70M166 23h100M166 73h100';
    const fixed = ends ? [[166,13,16,70],[250,13,16,70]] :
      [[166,13,10,10],[256,13,10,10],[166,73,10,10],[256,73,10,10]];
    return [w+' × '+h, ends ? '拉伸中间 4 px' : '拉伸边和中心',
      source + arrow + paint('after.png',166,13,100,70) +
      fixed.map(a=>box(...a,'fill="#ffce7466" stroke="#ffd28b"')).join('') +
      `<path d="${guides}" stroke="#ffda93" stroke-dasharray="3 2" opacity=".94"/>` +
      line('M193 48h46m-5-5 5 5-5 5M198 43l-5 5 5 5') +
      (ends ? '' : line('M216 31v34m-4-4 4 4 4-4M212 35l4-4 4 4'))];
  }
  function frames(ripple) {
    const sheet = '../../samples/';
    const left = paint(sheet + (ripple ? 'Ripple.png' : 'Full.png'), 16, 4, 88, 88);
    const right = ripple ?
      '<circle id="wave" cx="216" cy="48" fill="none" stroke="#52ddee" stroke-width="3"/>' + line('M216 48h31m-5-4 5 4-5 4') :
      paint(sheet+'Keys.png',172,26,88,44) + grid(172,26,4,2,22) +
      box(172,26,22,22,'id="key-frame" stroke="#9cf5cf" stroke-width="1.5" fill="#9cf5cf24"');
    return ['16 帧', ripple ? 'Shader 算半径' : '8 帧往返',
      left + grid(16,4,4,4,22) + arrow + right +
      box(16,4,22,22,'id="full-frame" stroke="#ffd491" stroke-width="1.5" fill="#ffd49120"')];
  }
  function batch(count, cols, atlas) {
    const rows = count/cols, step = 84/cols;
    const icons = (center, packed) => {
      const size = packed && atlas ? step*.86 : step;
      const x = center - cols*size/2, y = 48 - rows*size/2;
      const frame = packed ? box(x-4,y-4,cols*size+8,rows*size+8,'fill="#8effd811" stroke="#98edd7"') : '';
      return frame + sequence(count, i => {
        const color = id === 'draws' ? '#9bceec' : ['#6adab9','#f6ae7c','#68aeec','#be96ff'][i%4];
        const icon = id === 'sprites' ? '<path d="M0-6 6-2 4 5H-4L-6-2Z"/>' :
          id === 'draws' ? '<path d="M0-5 5-2v5L0 6l-5-3v-5Z"/><path d="m-5-2 5 3 5-3M0 1v5" stroke="#182535"/>' : '<rect x="-5" y="-5" width="10" height="10" rx="3"/>';
        return `<g transform="translate(${x+(i%cols+.5)*size} ${y+(Math.floor(i/cols)+.5)*size}) scale(${size/16})" fill="${color}">${icon}</g>`;
      });
    };
    return [atlas ? count + ' 张图' : '逐个提交', atlas ? '1 张图集' : '合并提交', icons(60,false)+arrow+icons(216,true)];
  }
  const drawings = {
    texture: () => ['768 × 576', '256 × 192',
      box(4,6,112,84,'fill="#172133" stroke="#7391b8"') + paint('before.png',4,6,112,84) + arrow +
      box(197,34,38,28,'fill="#172133" stroke="#9cf5cf"') + paint('after.png',197,34,38,28)],
    slice: () => slicing(false),
    caps: () => slicing(true),
    atlas: () => frames(false),
    ripple: () => frames(true),
    gradient: () => ['1 × 128','U Repeat · V Clamp',
      paint('source/column.png',58,6,4,84) + sequence(4,i => line('M'+(71+i*19)+' 43l6 5-6 5')) +
      paint('after.png',158,10,114,76) + line('M169 48h92m-6-6 6 6-6 6')],
    draws: () => batch(35,7,false),
    canvas: () => batch(24,6,true),
    sprites: () => batch(15,5,true)
  };
  const [from, to, shapes] = drawings[id]();
  const diagram = document.createElement('div');
  diagram.className = 'method-picture';
  diagram.innerHTML = `<svg viewBox="0 0 276 98" role="img" aria-label="${from} → ${to}">${shapes}</svg>
    <div><span>${from}</span><span>${to}</span></div>`;
  original.querySelector('h2').before(diagram);
  if (id === 'ripple' || id === 'atlas') {
    const focus = (node, frame, rows) => node.setAttribute('transform',
      'translate(' + frame%4*22 + ' ' + (rows-1-Math.floor(frame/4))*22 + ')');
    const ring = diagram.querySelector('#wave');
    let frame = 8;
    function advance() {
      focus(diagram.querySelector('#full-frame'), frame, 4);
      if (ring) {
        ring.setAttribute('r', (14 + frame*6)*88/256);
        ring.setAttribute('opacity', (255 - 12*frame)/255);
      } else focus(diagram.querySelector('#key-frame'), Math.min(frame, 15-frame), 2);
      frame = (frame + 1) % 16;
    }
    advance();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => {
      if (!original.hidden && !document.hidden) advance();
    }, 260);
  }
})();
