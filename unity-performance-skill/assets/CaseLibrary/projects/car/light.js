'use strict';

const el = id => document.getElementById(id);
const film = el('film');
const wipe = el('wipe');
const time = el('time');
const panel = el('spec');
const play = el('play');
const layers = [el('leftFrame'),el('rightFrame')];
let method, sheet, tiles, frameCallback, animation;
let pendingClip = null, videoURL = null;
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let glow = false;
const canRun = () => running && !document.hidden && !panel.open;

function label(node, value) {
  const [en,zh] = value.split('|');
  node.textContent = en;
  if (zh) {
    const small = document.createElement('small');
    small.lang = 'zh-CN';
    small.textContent = zh;
    node.append(small);
  }
  node.setAttribute('aria-label',value.replace('|',' · '));
}

function navLink(id, name, active) {
  const link = document.createElement('a');
  link.href = '#study=' + id;
  const text = document.createElement('span');
  label(text, name);
  link.append(text);
  if (active) link.setAttribute('aria-current','page');
  return link;
}

function setSplit() {
  const single = tiles.length === 1;
  for (const key of ['wipe','cut','left','right','divider']) el(key).hidden = single;
  if (single) return;
  const value = wipe.valueAsNumber;
  el('left').hidden = value <= 3;
  el('right').hidden = value >= 97;
  el('pair').style.setProperty('--split',value+'%');
  wipe.setAttribute('aria-valuetext',el('left').getAttribute('aria-label')+' '+value+'%, '+el('right').getAttribute('aria-label')+' '+(100-value)+'%');
}

function showPlayback() {
  const title = running ? 'Pause · 暂停' : 'Play · 播放';
  play.classList.toggle('paused', !running);
  play.title = title;
  play.setAttribute('aria-label', title);
}

function progress(value) {
  time.value = value;
  time.style.setProperty('--at',time.valueAsNumber / time.max * 100 + '%');
}

// Both crops come from one decoded frame. The wipe only changes the CSS clip.
function drawPair(seconds) {
  if (!sheet || film.readyState < 2 || film.seeking) return;
  const w = sheet.width, h = w * 9 / 16;
  if (film.videoWidth !== w * sheet.columns || film.videoHeight !== h * sheet.ids.length / sheet.columns) return;
  tiles.forEach((tile,index) => {
    const canvas = layers[tiles.length === 1 ? 1 : index];
    canvas.getContext('2d',{alpha:false}).drawImage(film,
      tile % sheet.columns * w, Math.floor(tile / sheet.columns) * h, w, h, 0, 0, w, h);
    canvas.hidden = false;
  });
  progress(Math.min(time.max, Math.floor(seconds * lightingFPS + 0.0001)));
}

function stopClock() {
  if (frameCallback != null) film.cancelVideoFrameCallback(frameCallback);
  cancelAnimationFrame(animation);
  animation = frameCallback = null;
}

function nextFrame() {
  if (!canRun() || !sheet) return;
  if (film.requestVideoFrameCallback) {
    frameCallback = film.requestVideoFrameCallback((_, frame) => {
      frameCallback = null;
      drawPair(frame.mediaTime);
      nextFrame();
    });
  } else {
    animation = requestAnimationFrame(() => {
      drawPair(film.currentTime);
      nextFrame();
    });
  }
}

function playback() {
  stopClock();
  showPlayback();
  if (!canRun()) {
    film.pause();
    return;
  }
  if (pendingClip) return;
  const active = sheet;
  film.play().catch(error => {
    if (active !== sheet || error.name === 'AbortError' || !canRun()) return;
    running = false;
    stopClock();
    showPlayback();
  });
  nextFrame();
}

function releaseVideo() {
  if (pendingClip) pendingClip.abort();
  pendingClip = null;
  film.pause();
  film.removeAttribute('src');
  film.load();
  if (videoURL) URL.revokeObjectURL(videoURL);
  videoURL = null;
}

async function loadVideo(path) {
  time.disabled = true;
  if (location.protocol === 'file:') {
    film.src = path;
    return;
  }
  // A static localhost server may not support HTTP byte ranges. Each small,
  // same-origin video can still be scrubbed using a seekable local Blob.
  const controller = new AbortController();
  pendingClip = controller;
  try {
    const response = await fetch(path, {mode:'same-origin', signal:controller.signal});
    if (!response.ok) throw new Error(String(response.status));
    const clip = await response.blob();
    if (controller.signal.aborted) return;
    videoURL = URL.createObjectURL(clip);
    film.src = videoURL;
  } catch {
    if (controller.signal.aborted) return;
    film.src = path;
  }
  pendingClip = null;
  playback();
}

function showFrames() {
  const ids = method.clips.map(id => glow ? id + 'Glow' : id);
  sheet = lightingSheets.find(item => ids.every(id => item.ids.includes(id)));
  tiles = ids.map(id => sheet.ids.indexOf(id));
  const width = sheet.width;
  for (const canvas of layers) {
    canvas.hidden = true;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== width * 9 / 16) canvas.height = width * 9 / 16;
  }
  ids.forEach((id,i) => {
    const right = i === 1 || ids.length === 1;
    const image = el(right ? 'after' : 'before');
    const title = method.labels[i] || method.name + '|' + method.tab;
    image.src = 'motion/' + id + '.webp';
    image.alt = title.replace('|',' · ');
    label(el(right ? 'right' : 'left'),title);
  });
  setSplit();
  film.muted = true;
  const path = 'motion/' + sheet.file + '.mp4';
  if (film.dataset.path === path && !film.error) {
    drawPair(film.currentTime);
    return;
  }
  releaseVideo();
  film.dataset.path = path;
  loadVideo(path);
}

const groupPicker = el('group-picker');
for (const group of studies) {
  groupPicker.add(new Option(group.title+' · '+group.term,group.methods[0].id));
}
groupPicker.onchange = () => {location.hash = 'study=' + groupPicker.value;};

function showStudy() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.has('case')) {
    location.replace('experiments.html' + location.search + location.hash);
    return;
  }
  const id = params.get('study');
  const group = studies.find(g => g.methods.some(m => m.id === id)) || studies[0];
  const focus = document.activeElement.closest('nav,#methods');
  const toggled = document.activeElement.id === 'emit';
  method = group.methods.find(m => m.id === id) || group.methods[0];
  const indirect = group.id === 'indirect';
  glow = indirect && params.get('emission') !== '0';
  document.documentElement.style.setProperty('--tone',group.color);
  groupPicker.value = group.methods[0].id;
  el('groups').replaceChildren(...studies.map(g => {
    const link = navLink(g.methods[0].id,g.title+'|'+g.term,group === g);
    link.lang = 'zh';
    link.querySelector('small').lang = 'en';
    return link;
  }));
  const row = el('methods');
  row.replaceChildren(...group.methods.map(m => {
    const example = document.createElement('article');
    const heading = document.createElement('h2');
    const term = document.createElement('small');
    heading.textContent = m.tab;
    term.textContent = m.name;
    heading.append(term);
    const body = document.createElement('p');
    body.lang = heading.lang = 'zh';
    term.lang = 'en';
    body.textContent = [m.gain, m.cost].map(value => value.split('|').at(-1)).join(' ');
    example.append(heading, body);
    if (group.methods.length > 1) {
      const link = document.createElement('a');
      link.href = '#study=' + m.id + (indirect && !glow ? '&emission=0' : '');
      link.textContent = m === method ? '当前画面' : '对照画面 ↑';
      link.setAttribute('aria-label', m.tab + ' · ' + link.textContent);
      if (m === method) link.setAttribute('aria-current', 'page');
      link.onclick = () => window.scrollTo(0, 0);
      example.append(link);
    }
    return example;
  }));
  if (indirect) {
    const toggle = document.createElement('button');
    toggle.id = 'emit';
    toggle.setAttribute('role','switch');
    toggle.setAttribute('aria-checked',String(glow));
    const title = document.createElement('span');
    label(title,'Emission|门板自发光');
    toggle.append(title);
    toggle.onclick = () => { location.hash = 'study=' + method.id + (glow ? '&emission=0' : ''); };
    row.prepend(toggle);
  }
  if (toggled && indirect) el('emit').focus({preventScroll:true});
  else if (focus) focus.querySelector('[aria-current]')?.focus({preventScroll:true});
  stopClock();
  el('transport').hidden = false;
  el('fallback').hidden = true;
  showFrames();
  playback();
}

function showDetails() {
  label(el('name'),method.name + '|' + method.tab);
  for (const key of ['setting','gain','cost','math']) label(el(key),method[key]);
  el('note').href = directory.references.find(item => item.lightingNote === method.note).url;
  el('manual').href = directory.references.find(item => item.title === 'Unity 6.7 · ' + method.manual).url;
  panel.showModal();
  playback();
}

film.addEventListener('loadeddata',() => {
  time.disabled = false;
  if (time.valueAsNumber > 0) film.currentTime = (time.valueAsNumber + .25) / lightingFPS;
  else drawPair(film.currentTime);
});
film.addEventListener('seeked',() => drawPair(film.currentTime));
film.addEventListener('error',() => {
  if (!sheet || !film.error) return;
  stopClock();
  for (const layer of layers) layer.hidden = true;
  el('fallback').hidden = false;
  el('transport').hidden = true;
});
play.onclick = () => { running = !running; playback(); };
time.oninput = () => {
  running = false;
  playback();
  progress(time.valueAsNumber);
  film.currentTime = (time.valueAsNumber + 0.25) / lightingFPS;
};
el('inspect').onclick = showDetails;
el('close').onclick = () => panel.close();
panel.onclose = playback;
wipe.oninput = setSplit;
document.addEventListener('visibilitychange', playback);
window.addEventListener('hashchange',showStudy);
showStudy();
