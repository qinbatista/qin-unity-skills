'use strict';

const el = id => document.getElementById(id);
const film = el('film');
const wipe = el('wipe');
const time = el('time');
const amount = el('amount');
const panel = el('spec');
const play = el('play');
const layers = [el('leftFrame'),el('rightFrame')];
let method, sheet, tiles, frameCallback, animation, lastTick = 0;
let pendingClip = null, videoURL = null;
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let diagramPhase = 0;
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
  layers.forEach((canvas,index) => {
    const tile = tiles[index];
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
  lastTick = 0;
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

function drawModel() {
  el('example').innerHTML = drawRays(method.ray,amount.valueAsNumber);
}

function animateModel(now) {
  if (!canRun() || sheet) return;
  if (!lastTick) lastTick = now;
  if (now - lastTick >= 40) {
    diagramPhase += (now - lastTick) * Math.PI / 2800;
    lastTick = now;
    amount.value = Math.round(50 + 50 * Math.sin(diagramPhase));
    drawModel();
  }
  animation = requestAnimationFrame(animateModel);
}

function playback() {
  stopClock();
  showPlayback();
  if (!canRun()) {
    film.pause();
    return;
  }
  if (!sheet) {
    animation = requestAnimationFrame(animateModel);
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
  const [left,right,experiment] = method.pair;
  const ids = [recordings[experiment].ref,experiment];
  if (method.reverse) ids.reverse();
  sheet = lightingSheets.find(item => ids.every(id => item.ids.includes(id)));
  tiles = ids.map(id => sheet.ids.indexOf(id));
  [left,right].forEach((title,i) => {
    const image = el(i ? 'after' : 'before');
    image.hidden = true;
    image.src = 'media/' + ids[i] + '.webp';
    image.alt = title.replace('|',' · ');
    label(el(i ? 'right' : 'left'),title);
    layers[i].hidden = true;
    layers[i].width = sheet.width;
    layers[i].height = sheet.width * 9 / 16;
  });
  wipe.value = 50;
  setSplit();
  progress(0);
  film.muted = true;
  loadVideo('motion/' + sheet.file + '.mp4');
  el('details').href = 'experiments.html?from=' + method.id + '#case=' + experiment;
  el('gpu').textContent = ids.map(id => recordings[id].gpuMs.toFixed(2) + ' ms').join(' → ');
}

function showStudy() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.has('case')) {
    location.replace('experiments.html' + location.search + location.hash);
    return;
  }
  const id = params.get('study');
  const group = studies.find(g => g.methods.some(m => m.id === id)) || studies[0];
  method = group.methods.find(m => m.id === id) || group.methods[0];
  const focus = document.activeElement.closest('nav');
  document.documentElement.style.setProperty('--tone',group.color);
  el('groups').replaceChildren(...studies.map(g => {
    const link = navLink(g.methods[0].id,g.term+'|'+g.title,group === g);
    link.style.setProperty('--accent',g.color);
    link.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 48 48" aria-hidden="true">'+symbols[g.id]+'</svg>');
    return link;
  }));
  el('methods').style.setProperty('--count',group.methods.length);
  el('methods').replaceChildren(...group.methods.map(m => navLink(m.id,m.name+'|'+m.tab,m === method)));
  if (focus) focus.querySelector('[aria-current]').focus({preventScroll:true});
  stopClock();
  releaseVideo();
  sheet = null;
  el('transport').hidden = false;
  el('fallback').hidden = true;
  for (const key of ['pair','time','gpuLabel','gpu','details','diagram']) el(key).hidden = !method.pair;
  el('model').hidden = !!method.pair;
  if (method.pair) showFrames();
  else {
    label(el('parameter'),method.slider);
    diagramPhase = 0;
    amount.value = 50;
    drawModel();
  }
  playback();
}

function showDetails() {
  label(el('name'),method.name + '|' + method.tab);
  for (const key of ['setting','gain','cost','math']) label(el(key),method[key]);
  el('diagram').innerHTML = method.pair ? drawRays(method.ray) : '';
  el('note').href = directory.references.find(item => item.lightingNote === method.note).url;
  panel.showModal();
  playback();
}

film.addEventListener('loadeddata',() => {
  time.disabled = false;
  drawPair(film.currentTime);
});
film.addEventListener('seeked',() => drawPair(film.currentTime));
film.addEventListener('error',() => {
  if (!sheet || !film.error) return;
  stopClock();
  for (const layer of layers) layer.hidden = true;
  el('before').hidden = el('after').hidden = false;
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
amount.oninput = () => {
  running = false;
  playback();
  diagramPhase = Math.asin(amount.valueAsNumber / 50 - 1);
  drawModel();
};
el('inspect').onclick = showDetails;
el('close').onclick = () => panel.close();
panel.onclose = playback;
wipe.oninput = setSplit;
document.addEventListener('visibilitychange', playback);
window.addEventListener('hashchange',showStudy);
showStudy();
