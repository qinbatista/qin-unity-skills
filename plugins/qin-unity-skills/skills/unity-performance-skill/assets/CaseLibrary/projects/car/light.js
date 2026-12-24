'use strict';

const el = id => document.getElementById(id);
const dialog = document.getElementById('notebook');
const notes = [
  ['paths','直接光','指定主方向光，关掉补光，单独看主光投影。URP 只有一盏方向光能投实时阴影。'],
  ['shadow','阴影','先查阴影距离和分辨率，再微调 Bias。过小有条纹，过大会悬空。'],
  ['point','聚光灯与点光源','用 Range 和锥角限制范围。比较一个投影视角与最多六个视角。'],
  ['cookie','灯光遮罩','Cookie 改变灯发出的花纹。反射探针记录周围环境，二者都可以用六面图。'],
  ['live','实时全局光照','先看白墙直射，移动灯后再看反弹。间接光强度和反弹次数是两个参数。'],
  ['bake','烘焙全局光照','原第 6 场景关闭了 Baked GI，加载了 0 张贴图。检查贡献者、接收方式和 UV2，生成光照后重开确认。'],
  ['sky','环境光与反射','关闭场景灯，分别调天空漫反射和环境反射。用哑光球看明暗，用金属球看倒影。'],
  ['ao','环境遮蔽','分开看烘焙 AO 与屏幕空间 AO，重点检查接缝和屏幕边缘。'],
  ['area','面光源与自发光','URP 面光需烘焙。关闭 Bloom 后看邻墙受光，自发光没有统一的大于 1 的门槛。'],
  ['cube','Volume 与反射探针','原第 10 场景的全局 Volume 未启用。分开检查相机遮罩、效果覆盖和两张 128 像素探针贴图。'],
  ['mixed','静态物体与混合光','分别检查 Contribute GI、Receive GI、灯光层和 Shadowmask 的通道。'],
  ['probes','光探针','原第 12 场景有 17 个点。车库对照另用了 105 个点，移动接收物时检查锚点和漏光。']
];

function fillNotes() {
  const list = dialog.querySelector('ol');
  const sources = directory.references.filter(entry => entry.lightingNote);
  notes.forEach(([id,title,text],i) => {
    const row = document.createElement('li');
    const visit = document.createElement('a');
    visit.href = '#study=' + id;
    visit.textContent = String(i+1).padStart(2,'0') + '　' + title;
    visit.onclick = () => dialog.close();
    const note = document.createElement('p');
    note.textContent = text;
    const original = document.createElement('a');
    original.href = sources.find(entry => entry.lightingNote === i+1).url;
    original.target = '_blank';
    original.rel = 'noopener noreferrer';
    original.textContent = '原文 ↗';
    original.setAttribute('aria-label',title+' · GitHub 原文');
    row.append(visit,original,note);
    list.append(row);
  });
}

function navLink(id, name, active) {
  const link = document.createElement('a');
  link.href = '#study=' + id;
  link.textContent = name;
  if (active) link.setAttribute('aria-current','page');
  return link;
}

function setSplit() {
  const value = Number(el('wipe').value);
  el('left').hidden = value <= 3;
  el('right').hidden = value >= 97;
  el('pair').style.setProperty('--split',value+'%');
  el('wipe').setAttribute('aria-valuetext',el('left').textContent+' '+value+'%，'+el('right').textContent+' '+(100-value)+'%');
}

function showFrames(method) {
  const [left,right,experiment] = method.pair;
  const ids = [recordings[experiment].ref,experiment];
  if (method.reverse) ids.reverse();
  [left,right].forEach((title,i) => {
    const image = el(i ? 'after' : 'before');
    image.src = 'media/' + ids[i] + '.webp';
    image.alt = 'UnityCar · ' + title;
    el(i ? 'right' : 'left').textContent = title;
  });
  el('wipe').value = 50;
  setSplit();
  el('kind').textContent = 'Unity 实拍';
  el('diagram').innerHTML = drawRays(method.ray);
  el('details').href = 'experiments.html?from=' + method.id + '#case=' + experiment;
  el('details').textContent = '查看这组实测 →';
  if (method.id === 'each' || method.id === 'sliced') {
    const [a,b] = ids.map(id => recordings[id].gpuMs.toFixed(2));
    el('look').textContent = 'M4 · 整帧 GPU 均时 ' + a + ' → ' + b + ' ms。' + method.look;
  }
}

function showModel(method) {
  el('kind').textContent = '原理示意';
  el('parameter').textContent = method.slider;
  el('amount').value = 60;
  el('amount').oninput = () => {
    el('example').innerHTML = drawRays(method.ray,Number(el('amount').value));
  };
  el('amount').oninput();
}

function showStudy() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.has('case')) {
    location.replace('experiments.html' + location.search + location.hash);
    return;
  }
  const id = params.get('study');
  const group = studies.find(g => g.methods.some(m => m.id === id)) || studies[0];
  const method = group.methods.find(m => m.id === id) || group.methods[0];
  const focus = document.activeElement.closest('nav');
  document.documentElement.style.setProperty('--tone',group.color);
  el('groups').replaceChildren(...studies.map(g => {
    const item = navLink(g.methods[0].id,'',group === g);
    item.style.setProperty('--accent',g.color);
    item.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">'+symbols[g.id]+'</svg><span>'+g.title+'<small>'+g.term+'</small></span>';
    return item;
  }));
  el('methods').replaceChildren(...group.methods.map(m => navLink(m.id,m.tab,m === method)));
  if (focus) focus.querySelector('[aria-current]').focus({preventScroll:true});
  el('name').textContent = method.name;
  el('meaning').textContent = method.meaning || group.meaning;
  el('setupTitle').textContent = method.name + ' · Unity 6.7 URP';
  el('setup').querySelector('ol').replaceChildren(...method.steps.map((step,i) => {
    const row = document.createElement('li');
    row.textContent = (i+1) + '. ' + step;
    return row;
  }));
  for (const field of ['gain','cost','math','look']) el(field).textContent = method[field];
  el('pair').hidden = el('diagram').hidden = el('details').hidden = !method.pair;
  el('model').hidden = !!method.pair;
  if (method.pair) showFrames(method);
  else showModel(method);
}

el('home').hidden = window !== window.top;
el('steps').onclick = () => el('setup').showModal();
el('done').onclick = () => el('setup').close();
el('open').onclick = () => dialog.showModal();
el('close').onclick = () => dialog.close();
el('wipe').oninput = setSplit;
window.addEventListener('hashchange',showStudy);
fillNotes();
showStudy();
