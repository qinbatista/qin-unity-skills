// Geometry sketches only. Recorded Unity frames never pass through this renderer.
const symbols = {
  direct: '<circle cx="24" cy="22" r="8"/><path d="M24 5v5m0 24v5M7 22h5m24 0h5M12 10l4 4m16 16 4 4M12 34l4-4m16-16 4-4"/>',
  indirect: '<path d="M6 9v29h35M13 13l11 17 14-21m-10 2 10-2 1 10"/><circle cx="13" cy="13" r="3"/>',
  reflection: '<path d="M24 4 42 14v20L24 44 6 34V14ZM6 14l18 10 18-10M24 24v20"/><path d="m15 9 18 10v9" opacity=".55"/>',
  baking: '<path d="m24 6 19 10-19 10L5 16ZM5 24l19 10 19-10M5 32l19 10 19-10"/>'
};

function drawRays(mode, value = 60) {
  const n = value / 100;
  const id = 'ray-' + mode;
  const fill = key => 'url(#' + id + key + ')';
  const path = (d, color='currentColor', extra='') =>
    `<path d="${d}" stroke="${color}" stroke-width="1.5" fill="none" ${extra}/>`;
  const line = d => path(d,'currentColor',`marker-end="${fill('arrow')}"`);
  const dot = (x,y,r=4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
  const glow = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill('glow')}"/>`;
  const light = (x,y) => glow(x,y,36) + dot(x,y,6) + `<circle cx="${x}" cy="${y}" r="3" fill="white"/>`;
  const grid = Array.from({length:13},(_,i) => path(`M${i*30} 93l${(i-6)*9} 40`,'#93a9c125')).join('');
  const shadow = (width,blur) => `<ellipse cx="${202+width/2}" cy="108" rx="${width/2+12}" ry="5" fill="#040918" opacity=".87" style="filter:blur(${blur}px)"/>`;
  const ball = (brightness=1) => `<circle cx="202" cy="81" r="27" fill="#121a28"/>
    <circle cx="202" cy="81" r="27" fill="${fill('ball')}" opacity="${brightness}"/>`;
  let scene = shadow(86,2) + ball();
  if (mode === 'spot' || mode === 'shadow') {
    scene = `<path d="M65 24 319 108H122Z" fill="${fill('beam')}"/>` +
      path('M122 108 65 24 319 108','currentColor','opacity=".4"') +
      shadow(86,mode==='shadow'?1:3) + ball() + line('M65 24 172 68') + light(65,24);
  } else if (mode === 'point') {
    const rays = Array.from({length:8},(_,i)=>line(`M100 59l${42*Math.cos(i*Math.PI/4)} ${42*Math.sin(i*Math.PI/4)}`)).join('');
    scene += glow(100,59,75) + rays + light(100,59);
  } else if (mode === 'sun') {
    scene += [45,91,137,183,229].map((x,i)=>line(`M${x} 15l${i===2?40:83} ${i===2?40:83}`)).join('');
  } else if (['paths','bounce','mixed'].includes(mode)) {
    scene = `<path d="M294 16v95l33 16V30Z" fill="currentColor" opacity=".3"/>` +
      path('M294 16v95') + scene + glow(294,53,36) + light(86,19) +
      `<g color="#8ddeda">${line('M86 19 292 53') + line('M292 53 235 77') + dot(294,53)}</g>` +
      (mode!=='bounce' ? line('M86 19 173 68') : path('M86 19 173 68','#b2cdec88','stroke-dasharray="4 5"'));
  } else if (mode === 'probes') {
    scene = '';
    for (const y of [25,61,97]) for (const x of [43,93,143,193,243,293]) {
      scene += dot(x,y,2.6) + path(`M${x} ${y}l20 12`,'#94aece66') + dot(x+20,y+12,1.5);
    }
    scene += shadow(36,3) + ball() + path('M143 61 202 81 243 61M143 97 202 81 243 97') + dot(202,81);
  } else if (mode === 'cube' || mode === 'box') {
    scene = path('M67 53 101 34 135 53V91L101 110 67 91ZM67 53l34 19 34-19M101 72v38') +
      `<path d="M67 53l34 19v38L67 91Z" fill="currentColor" opacity=".23"/>` +
      glow(101,72,46) + dot(101,72) + shadow(45,3) + ball() +
      path('M135 67 182 63','currentColor','stroke-dasharray="4 4"') + line('M161 14 199 50') +
      line('M201 50 273 23') + path('M268 23q16-18 32 0-16 18-32 0Z') + dot(284,23);
    if (mode==='box') scene += path('M35 106V10H325V106','currentColor','opacity=".6"');
  } else if (mode === 'bake') {
    const cells = Array.from({length:49},(_,i)=> {
      const x=i%7, y=Math.floor(i/7), a=1-Math.hypot(x-1,y-2)/8;
      return `<rect x="${54+x*11}" y="${23+y*11}" width="10" height="10" rx="1" fill="currentColor" opacity="${a}"/>`;
    }).join('');
    scene += cells + line('M138 63 172 74') + path('M196 54q-17 23 0 53M208 54q17 23 0 53M175 81h54M180 66q22 8 44 0M180 97q22-8 44 0','#e7d2ff7f');
  } else if (mode === 'area') {
    const w=8+n*114;
    scene = shadow(90,0.3+n*8) + ball() + glow(104,22,30+n*54) +
      `<rect x="${104-w/2}" y="20" width="${w}" height="6" rx="3" fill="#fff5df"/>` +
      [0,.25,.5,.75,1].map(p=>line(`M${104-w/2+w*p} 27 179 ${77-p*19}`)).join('');
  } else if (mode === 'cookie') {
    scene = glow(67,65,46)+light(67,65);
    for(let i=-3;i<=3;i++){
      const y=65+i*10, h=1+n*8;
      scene += `<path d="M67 65 142 ${y-h/2} 275 ${y-h/2}v${h}H142Z" fill="currentColor" opacity=".34"/>
        <rect x="275" y="${y-h/2}" width="7" height="${h}" fill="currentColor"/>
        <rect x="137" y="${y+h/2}" width="7" height="${10-h}" fill="#93a5bc"/>`;
    }
  } else if (mode === 'sky') {
    scene = `<g opacity="${n}">${glow(186,0,143)+path('M54 85Q175 -52 306 85')+line('M126 33l47 31')+line('M202 19v29')+line('M270 53l-40 17')}</g>` + shadow(26,6) + ball(.14+n*.86);
  } else if (mode === 'emission') {
    scene = path('M64 20V107H312','#8298aa') + ball(.18+.82*n) +
      `<g opacity="${n}">${glow(95,61,96)+glow(70,61,58)}<rect x="91" y="25" width="9" height="75" rx="3" fill="currentColor"/></g>`;
  } else if (mode === 'ao') {
    scene = shadow(26,4)+ball()+path('M133 106Q149 58 180 103M226 103Q255 60 278 106','currentColor','stroke-dasharray="3 4"')+dot(167,107)+dot(238,107);
  }
  return `<svg viewBox="0 0 360 132" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <marker id="${id}arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 8 4 0 8 2 4Z" fill="currentColor"/></marker>
      <radialGradient id="${id}glow"><stop stop-color="currentColor" stop-opacity=".54"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}ball" cx=".24" cy=".18" r=".86"><stop stop-color="#fff"/><stop offset=".23" stop-color="currentColor"/><stop offset=".8" stop-color="#243045"/><stop offset=".93" stop-color="#182132"/><stop offset="1" stop-color="#4b5c70"/></radialGradient>
      <linearGradient id="${id}beam" x2="1" y2=".5"><stop stop-color="currentColor" stop-opacity=".56"/><stop offset="1" stop-color="currentColor" stop-opacity=".05"/></linearGradient>
    </defs>${grid}${path('M0 93H360M0 101H360M0 113H360M0 130H360','#93a9c125')}${scene}</svg>`;
}
