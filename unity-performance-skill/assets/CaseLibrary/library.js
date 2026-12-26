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
  const cover = link(topic.landing || jump(start), '', 'cover');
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
  const label = make('span', null, 'caption');
  label.append(caseNames.label('module:' + topic.id));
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
  a.title = '继续上次 · ' + caseNames.text('module:' + byTopic.get(last.id).id) + ' · ' + caseNames.text(last.id);
  a.setAttribute('aria-label', a.title);
}
// Keep the inventory flat for deep links and independent review decisions.
function methodList(topic) {
  const groups = new Map();
  for (const group of topic.methodGroups || []) {
    for (const [id] of group.variants) groups.set(id, group);
  }
  const methods = [];
  for (const [id] of topic.items) {
    const group = groups.get(id);
    if (!group) methods.push({id, slot:id});
    else if (group.variants[0][0] === id) {
      // A flight is one playable lesson. Its records still resolve independently.
      const entry = topic.id === 'batch' ? {records:group.variants, id:id === 'passes' ? 'blit' : id}
        : {variants:group.variants, id};
      methods.push({...entry, slot:'group:' + id});
    }
  }
  return methods;
}
function selectLink(nav, index) {
  for (const tab of nav.children) tab.removeAttribute('aria-current');
  const active = nav.children[index];
  active.setAttribute('aria-current', 'page');
  if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = active.offsetLeft - nav.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
}
let methods, selectedMethod;
function tabLink(id, slot) {
  const tab = link(jump(lookup.get(id)), '');
  tab.append(caseNames.label(slot));
  return tab;
}
function functionsFor(item) {
  const topic = byTopic.get(item.id), nav = el('methods');
  if (selectedTopic !== topic) {
    selectedTopic = topic;
    methods = methodList(topic);
    const assets = topic.id === 'texture';
    el('reader').classList.toggle('flight', topic.id === 'batch');
    el('platforms').hidden = !assets;
    el('platforms').parentElement.classList.toggle('asset-controls', assets);
    if (assets) el('variants').before(nav);
    else el('platforms').after(nav);
    el('moduleTitle').replaceChildren(caseNames.label('module:' + topic.id));
    const count = methods.length;
    nav.hidden = count === 1 && !methods[0].variants;
    nav.style.setProperty('--method-count', count);
    nav.style.setProperty('--columns', count <= 4 ? count : Math.ceil(count / 2));
    if (topic.id === 'batch') {
      const picker = el('flight-topic');
      picker.replaceChildren(...methods.map(({id,slot}) => new Option(caseNames.text(slot), jump(lookup.get(id)))));
      picker.onchange = () => {location.hash = picker.value;};
    }
    nav.replaceChildren(...methods.map(({id, slot, variants}) => {
      const tab = tabLink(id, slot);
      if (variants) tab.setAttribute('aria-controls', 'variants');
      return tab;
    }));
  }
  const index = methods.findIndex(method => method.id === item.id ||
    (method.variants || method.records)?.some(([id]) => id === item.id));
  const method = methods[index], choices = el('variants');
  if (topic.id === 'batch') el('flight-topic').selectedIndex = index;
  selectLink(nav, index);
  if (selectedMethod !== method) {
    selectedMethod = method;
    choices.hidden = !method.variants;
    choices.setAttribute('aria-label', caseNames.text(method.slot));
    choices.replaceChildren(...(method.variants || []).map(([id]) => tabLink(id, 'option:' + id)));
  }
  if (method.variants) selectLink(choices, method.variants.findIndex(([id]) => id === item.id));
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
  target.dataset.mode = mode;
  function group(title, items, build, open=false) {
    const list = make('details');
    list.open = open;
    const summary = make('summary');
    summary.append(title, ' · ' + items.length);
    list.append(summary);
    for (const item of items) {
      const row = make('div', null, 'item');
      build(row, item);
      list.append(row);
    }
    target.append(list);
  }
  if (mode === 'cases') {
    const totals = make('p', topics.length + ' 个模块 · ' + catalog.length + ' 个案例', 'totals');
    totals.append(link('review.html', '逐项审核 →'));
    target.append(totals);
    for (const topic of topics) {
      group(caseNames.label('module:' + topic.id), topic.items, (row, [key]) => {
        const item = lookup.get(key);
        const button = make('button');
        button.append(caseNames.label(key));
        button.title = '#' + item.number + ' · ' + caseNames.text(key);
        button.onclick = () => {dialog.close();location.hash=jump(item);};
        const source = make('div');
        const owner = item.repo ? Object.keys(directory.owners).find(id =>
          directory.owners[id].repo === 'qinbatista/'+item.repo && directory.owners[id].ref === item.revision) : 'optimization';
        const evidence = item.local ? link(item.source, 'Unity 实测数据 ↓') : repoLink(owner, item.source);
        if (item.local) evidence.download = item.download || 'draw-calls.json';
        source.append(evidence, make('small', item.path));
        if (item.repo) source.append(make('small', item.revision.slice(0,12)));
        row.append(button, source);
      });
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
function move(event) {
  // Arrow keys stay in the focused group and otherwise follow the visible methods.
  const nav = event.target.closest?.('#variants') || el('methods');
  const active = nav.querySelector('[aria-current]');
  const next = event.key === 'ArrowRight' ? active.nextElementSibling : active.previousElementSibling;
  if (!next) return;
  event.preventDefault();
  if (nav.contains(document.activeElement)) next.focus({preventScroll:true});
  location.hash = next.hash;
}
function render() {
  const hash = location.hash.slice(1), url = new URLSearchParams(hash.replace(/&(?!(?:[\w-]+)=)/g, '%26'));
  const name = url.get('case') || url.get('module');
  const guide = topics.find(topic=>topic.landing && [topic.id,topic.title,topic.names.module,
    caseNames.text('module:'+topic.id),...(topic.aliases||[])].some(label=>label.toLowerCase()===name?.toLowerCase()));
  if (guide) {
    location.replace(guide.landing);
    return;
  }
  const id = caseNames.resolve(name);
  const index = catalog.findIndex(item => item.id === id);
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
      el('cards').children[topics.indexOf(selectedTopic)].focus({preventScroll:true});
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
  functionsFor(item);
  document.title = caseNames.text('module:' + selectedTopic.id) + ' · ' + caseNames.text(item.id);
  el('viewer').title = caseNames.text(item.id);
  const flight = selectedTopic.id === 'batch';
  const path = new URL(flight ? 'demos/batch/flight.html' : item.path+mode, location.href);
  if (flight) path.searchParams.set('case', item.id);
  path.searchParams.set('library','1');
  if (selectedTopic.id === 'texture') path.searchParams.set('target', assetTarget);
  el('viewer').src = path.href;
  window.scrollTo(0, 0);
}
for (const id of sourceModes) el(id).onclick = () => listSources(id);
el('back').onclick = () => {location.hash = 'all';};
el('sources').onclick = () => listSources();
window.addEventListener('hashchange', render);
window.addEventListener('keydown', event => {
  if (current < 0 || event.metaKey || event.ctrlKey || event.altKey) return;
  if (!el('platform-options').hidden || event.target === el('flight-topic')) return;
  if (event.key === 'Escape') location.hash = 'all';
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') move(event);
});
gallery();
render();
