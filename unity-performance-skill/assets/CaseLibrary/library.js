'use strict';

const el = id => document.getElementById(id);
const galleryTitle = document.title;
const storageKey = 'qin.unity.offline.views.v1';
const lookup = new Map(catalog.map(item => [item.id, item]));
const byTopic = new Map(topics.flatMap(topic => topic.items.map(([id]) => [id, topic])));
let last, current = -1, offset = 0, selectedTopic;
try { last = lookup.get(JSON.parse(localStorage.getItem(storageKey))?.last); } catch {}

function make(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function link(url, title, cls) {
  const a = make('a', title, cls);
  a.href = url;
  return a;
}
// file:// does not guarantee a shared origin. Only send a known preset to the viewer.
let assetTarget = 'base';
function sendTarget() {
  if (selectedTopic?.id === 'texture') el('viewer').contentWindow.postMessage({assetTarget}, '*');
}
mountPlatformPicker(el('platforms'), assetTarget, os => {
  assetTarget = os;
  sendTarget();
});
el('viewer').addEventListener('load', sendTarget);
function jump(item) { return '#case=' + item.number; }
function moduleCover(topic) {
  const start = lookup.get(topic.items[0][0]);
  const cover = link(jump(start), '', 'cover');
  const art = make('div', null, 'art');
  art.setAttribute('aria-hidden','true');
  if (start.shortcuts) {
    const img = make('img');
    img.alt = '';
    img.src = start.cover;
    art.append(img);
  } else {
    drawCover(art, topic.id);
  }
  const label = make('span', topic.title, 'caption');
  label.insertAdjacentHTML('beforeend','<svg aria-hidden="true"><use href="#arrow"/></svg>');
  cover.append(art, label);
  if (topic.ownerApproved === true) {
    cover.insertAdjacentHTML('beforeend', `<svg class="review-star" viewBox="0 0 24 24"
      role="img" aria-label="Qin 已审核通过" focusable="false">
      <path d="M12 2 15 8.5 22 9.4 16.8 14.3 18.2 21.3 12 17.8 5.8 21.3 7.2 14.3 2 9.4 9 8.5Z"/>
    </svg>`);
  }
  return cover;
}
function gallery() {
  el('cards').replaceChildren(...topics.map(moduleCover));
}
function track() {
  const a = el('resume');
  a.hidden = !last;
  if (!last) return;
  a.href = jump(last);
  a.title = '继续上次 · ' + last.number + ' ' + last.title;
  a.setAttribute('aria-label', a.title);
}
function functionsFor(item) {
  const topic = byTopic.get(item.id), nav = el('methods');
  if (selectedTopic !== topic) {
    selectedTopic = topic;
    const assets = topic.id === 'texture';
    el('platforms').hidden = !assets;
    el('platforms').parentElement.classList.toggle('asset-controls', assets);
    if (assets) el('viewer').before(nav);
    else el('platforms').after(nav);
    el('moduleTitle').textContent = topic.title;
    nav.hidden = topic.items.length === 1;
    const count = topic.items.length;
    nav.style.setProperty('--columns', count <= 4 ? count : Math.ceil(count / 2));
    nav.replaceChildren(...topic.items.map(([key, name]) => link(jump(lookup.get(key)), name)));
  }
  for (const tab of nav.children) {
    if (tab.hash === jump(item)) {
      tab.setAttribute('aria-current', 'page');
      if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = tab.offsetLeft - nav.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
    } else tab.removeAttribute('aria-current');
  }
}
function external(url, title) {
  const a = link(url, title + ' ↗');
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function repoLink(id, file) {
  if (!id) return external(file, file);
  const {repo, ref} = directory.owners[id];
  const kind = file.endsWith('/') ? 'tree' : 'blob';
  return external('https://github.com/'+repo+'/'+kind+'/'+ref+'/'+file, repo.split('/')[1]+'/'+file);
}
const sourceModes = ['cases','web','paths'];
function listSources(mode='cases') {
  const dialog = el('projects'), target = el('listing');
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  for (const id of sourceModes) el(id).setAttribute('aria-pressed', String(id === mode));
  target.replaceChildren();
  function group(title, items, build, open=false) {
    const list = make('details');
    list.open = open;
    list.append(make('summary', title + ' · ' + items.length));
    for (const item of items) {
      const row = make('div', null, 'item');
      build(row, item);
      list.append(row);
    }
    target.append(list);
  }
  if (mode === 'cases') {
    for (const [key,label] of [['projects','独立项目'],['runtime','运行时'],['deploy','部署']]) {
      const entries = catalog.filter(c => key === 'projects' ? c.repo : c.group === key);
      group(label, entries, (row,item) => {
        const button = make('button', item.number + '  ' + item.title);
        button.onclick = () => {dialog.close();location.hash=jump(item);};
        const source = make('div');
        const owner = item.repo ? Object.keys(directory.owners).find(id =>
          directory.owners[id].repo === 'qinbatista/'+item.repo && directory.owners[id].ref === item.revision) : 'optimization';
        source.append(repoLink(owner, item.source), make('small', item.path));
        if (item.repo) source.append(make('small', item.revision.slice(0,12)));
        row.append(button, source);
      }, key === 'projects');
    }
    return;
  }
  const sites = mode === 'web', groups = new Map();
  for (const ref of sites ? directory.references : directory.paths) {
    const key = sites ? new URL(ref.url).host : directory.owners[ref[0]].repo;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(ref);
  }
  for (const [key,refs] of groups) group(key, refs, (row,ref) => {
    if (sites) {
      const files = make('div');
      for (const path of ref.used) files.append(make('small', path));
      row.append(external(ref.url, ref.title || ref.url), files);
    } else {
      const [a,path,b,used] = ref;
      row.append(repoLink(a,path), make('span','→','arrow'), repoLink(b,used));
    }
  });
}
function move(step) {
  const next = catalog[current+step];
  if (next) location.hash = jump(next);
}
function render() {
  const hash = location.hash.slice(1), url = new URLSearchParams(hash);
  const index = catalog.findIndex(item => item.number === url.get('case') || item.id === url.get('case'));
  if (el('projects').open) el('projects').close();
  if (index < 0) {
    if (['deploy','runtime','render','art'].includes(hash)) {
      location.replace(jump(catalog.find(c => c.group === hash)));
      return;
    }
    const returning = current >= 0;
    el('reader').hidden = true;
    el('viewer').removeAttribute('src');
    el('library').hidden = false;
    current = -1;
    document.title = galleryTitle;
    track();
    if (returning) {
      window.scrollTo(0,offset);
      el('cards').children[topics.indexOf(selectedTopic)]?.focus({preventScroll:true});
    }
    if (hash === 'sources') listSources();
    return;
  }
  if (current === -1) offset = scrollY;
  current = index;
  const item = catalog[current];
  const mode = item.shortcuts?.find(([,suffix]) => suffix === url.get('mode'))?.[1] || '';
  last = item;
  try { localStorage.setItem(storageKey, JSON.stringify({last:last.id})); } catch {}
  el('library').hidden = true;
  el('reader').hidden = false;
  el('prev').disabled = current === 0;
  el('next').disabled = current === catalog.length-1;
  el('jump').value = item.number;
  el('counter').replaceChildren(item.number, make('span', ' / ' + catalog.length));
  functionsFor(item);
  document.title = item.number + ' · ' + item.title;
  el('viewer').title = item.title;
  const path = new URL(item.path+mode, location.href);
  path.searchParams.set('library','1');
  if (selectedTopic.id === 'texture') path.searchParams.set('target', assetTarget);
  el('viewer').src = path.href;
  window.scrollTo(0, 0);
}
for (const item of catalog) {
  const option = make('option', item.number + ' / ' + catalog.length + '   ' + item.title);
  option.value = item.number;
  el('jump').append(option);
}
for (const id of sourceModes) el(id).onclick = () => listSources(id);
el('jump').onchange = () => {location.hash = 'case=' + el('jump').value;};
el('back').onclick = () => {location.hash = 'all';};
el('prev').onclick = () => move(-1);
el('next').onclick = () => move(1);
el('sources').onclick = () => listSources();
window.addEventListener('hashchange', render);
window.addEventListener('keydown', event => {
  if (current < 0 || event.target === el('jump') || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Escape') location.hash = 'all';
  if (event.key === 'ArrowRight') move(1);
  if (event.key === 'ArrowLeft') move(-1);
});
gallery();
render();
