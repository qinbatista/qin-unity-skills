'use strict';

const el = id => document.getElementById(id);
const galleryTitle = document.title;
const historySlot = 'qin.unity.offline.views.v1';
const lookup = new Map(catalog.map(item => [item.id, item]));
const byTopic = new Map(topics.flatMap(topic => topic.items.map(([id]) => [id, topic])));
// A preview shares the method bar and history without taking a numbered case's place.
for (const topic of topics) {
  if (!topic.preview) continue;
  lookup.set(topic.preview.id, topic.preview);
  byTopic.set(topic.preview.id, topic);
}
let last, current, offset = 0, selectedTopic, playing = false;
try {
  const saved = JSON.parse(localStorage.getItem(historySlot));
  last = lookup.get(caseNames.resolve(saved?.last));
  playing = saved?.playing === true;
} catch {}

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
  if (selectedTopic?.id !== 'texture') return;
  for (const frame of el('lessons').querySelectorAll('iframe')) {
    frame.contentWindow.postMessage({assetTarget}, '*');
  }
}
mountPlatformPicker(el('platforms'), assetTarget, os => {
  assetTarget = os;
  sendTarget();
});
el('viewer').addEventListener('load', sendTarget);
function jump(item) { return '#case=' + (item.number || item.id); }
const isApproved = topic => topic.ownerApproved === true;
// Only the home grid moves. Preserve registry order within each group and in the directory.
const galleryTopics = [...topics.filter(isApproved), ...topics.filter(topic => !isApproved(topic))];
function moduleCover(topic) {
  const start = lookup.get(topic.items[0][0]);
  const cover = link(topic.landing || jump(topic.preview || start), '', 'cover');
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
  if (topic.preview) {
    cover.append(make('span', topic.names[topic.preview.id] + ' 短片', 'preview-tag'));
  }
  if (isApproved(topic)) {
    cover.insertAdjacentHTML('beforeend', `<svg class="review-star" viewBox="0 0 24 24"
      role="img" aria-label="Qin 已审核通过" focusable="false">
      <path d="M12 2 15 8.5 22 9.4 16.8 14.3 18.2 21.3 12 17.8 5.8 21.3 7.2 14.3 2 9.4 9 8.5Z"/>
    </svg>`);
  }
  return cover;
}
function gallery() {
  el('cards').replaceChildren(...galleryTopics.map(moduleCover));
}
function track() {
  const a = el('resume');
  a.hidden = !last;
  if (!last) return;
  a.href = jump(last) + (playing ? '&view=flight' : '');
  a.title = '继续上次 · ' + caseNames.text('module:' + byTopic.get(last.id).id) + ' · ' + caseNames.text(last.id);
  a.setAttribute('aria-label', a.title);
}
// Keep the inventory flat for deep links and independent review decisions.
function methodList(topic) {
  if (topic.categories) {
    return topic.categories.map(({id, cases, records}) => ({id:cases[0], slot:'category:' + id, cases, records}));
  }
  const groups = new Map();
  for (const group of topic.methodGroups || []) {
    for (const [id] of group.variants) groups.set(id, group);
  }
  const methods = [];
  for (const [id] of topic.items) {
    const group = groups.get(id);
    if (!group) methods.push({id, slot:id});
    else if (group.variants[0][0] === id) {
      methods.push({id, variants:group.variants, slot:'group:' + id});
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
let methods;
const narrow = window.matchMedia('(max-width:600px)');
function sizePickerLabels() {
  for (const option of el('method-picker').options) {
    const short = option.value === '#case=44' ? '按块估算大小' : option.text.split(' · ')[0];
    option.label = narrow.matches ? short : option.text;
  }
}
narrow.addEventListener('change', sizePickerLabels);
function tabLink(id, slot) {
  const tab = link(jump(lookup.get(id)), '');
  tab.append(caseNames.label(slot));
  if (slot.startsWith('category:')) tab.title=caseNames.text(slot);
  return tab;
}
// The film stands for the method. Keep the full bilingual title for assistive technology.
function exampleLink(id) {
  const tab=tabLink(id,id);
  tab.title=caseNames.text(id);
  tab.setAttribute('aria-label',tab.title);
  if (id === selectedTopic.preview?.id) tab.textContent = tab.querySelector('[lang=en]').textContent;
  return tab;
}
function functionsFor(item, film) {
  const topic = byTopic.get(item.id), nav = el('methods');
  if (selectedTopic !== topic) {
    selectedTopic = topic;
    methods = methodList(topic);
    const assets = topic.id === 'texture';
    el('platforms').hidden = !assets;
    el('platforms').parentElement.classList.toggle('asset-controls', assets);
    el('moduleTitle').replaceChildren(caseNames.label('module:' + topic.id));
    const count = methods.length;
    nav.hidden = count === 1;
    const picker = el('method-picker');
    picker.hidden = nav.hidden;
    picker.replaceChildren(...methods.map(({id,slot}) => new Option(caseNames.text(slot), jump(lookup.get(id)))));
    sizePickerLabels();
    picker.onchange = () => {location.hash = picker.value;};
    nav.replaceChildren(...methods.map(({id, slot}) => tabLink(id, slot)));
  }
  const index = methods.findIndex(method => method.id === item.id ||
    method.cases?.includes(item.id) || method.records?.[item.id] || method.variants?.some(([id]) => id === item.id));
  el('method-picker').selectedIndex = index;
  selectLink(nav, index);
  const method = methods[index];
  const examples = el('examples');
  el('case-bar').hidden = !method.cases;
  if (method.cases) {
    if (examples.dataset.category !== method.slot) {
      examples.dataset.category = method.slot;
      examples.replaceChildren(...method.cases.map(exampleLink));
    }
    selectLink(examples, method.cases.indexOf(method.records?.[item.id] || item.id));
    const flight = el('flight');
    flight.hidden = !item.number;
    if (topic.films?.[item.id]) {
      flight.href = jump(item) + (film ? '&view=original' : '');
      flight.textContent = film ? '静态对比' : '返回短片';
    } else {
      flight.href = jump(item) + (playing ? '' : '&view=flight');
      flight.textContent = playing ? '返回案例' : '飞行演示';
    }
  }
  return method;
}

// A bookmark leads with the requested example. Its siblings follow in reading order.
function showExamples(item, method, mode, film) {
  const lessons = el('lessons');
  const ids = [item.id, ...(method.variants || []).map(([id]) => id).filter(id => id !== item.id)];
  for (const [index, id] of ids.entries()) {
    const entry = lookup.get(id);
    const frame = index ? make('iframe') : el('viewer');
    const path = new URL(playing ? 'demos/batch/flight.html' : film || entry.path + mode, location.href);
    frame.toggleAttribute('data-film', !!film || id === selectedTopic.preview?.id);
    if (playing || entry.group === 'startup') path.searchParams.set('case', id);
    path.searchParams.set('library','1');
    if (selectedTopic.id === 'texture') path.searchParams.set('target', assetTarget);
    if (method.variants) path.searchParams.set('example', id);
    frame.title = caseNames.text(id);
    frame.dataset.example = id;
    frame.src = path.href;
    if (index) {
      frame.addEventListener('load', sendTarget);
      lessons.append(frame);
    }
  }
}
window.addEventListener('message', event => {
  const {example, height} = event.data || {};
  if (!example || !Number.isInteger(height) || height < 1 || height > 32000) return;
  for (const frame of el('lessons').querySelectorAll('iframe')) {
    if (event.source === frame.contentWindow && example === frame.dataset.example) {
      frame.style.height = height + 'px';
    }
  }
});
function clearExamples() {
  const viewer = el('viewer');
  while (viewer.nextElementSibling) viewer.nextElementSibling.remove();
  viewer.style.removeProperty('height');
  delete viewer.dataset.example;
  viewer.removeAttribute('data-film');
  el('lessons').scrollTop = 0;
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
        const sourceOwner = item.probe || ['startup','diagnosis'].includes(item.group) ? 'library' : owner;
        const evidence = item.local ? link(item.source, 'Unity 实测数据 ↓') : repoLink(item.sourceOwner || sourceOwner, item.source);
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
  const nav = el('examples').contains(document.activeElement) ? el('examples') : el('methods');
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
  const compact = text => text.toLowerCase().replace(/\s+/g,'');
  for (const topic of topics) {
    for (const section of topic.sections || []) {
      const keys = [section.id,section.title,section.en,section.title+' · '+section.en,...section.aliases];
      if (keys.some(key => compact(key)===compact(name || hash))) {
        location.replace(topic.landing+'#'+section.id);
        return;
      }
    }
  }
  const guide = topics.find(topic=>topic.landing && [topic.id,topic.title,topic.names.module,
    caseNames.text('module:'+topic.id),...(topic.aliases||[])].some(label=>label.toLowerCase()===name?.toLowerCase()));
  if (guide) {
    location.replace(guide.landing);
    return;
  }
  const id = caseNames.resolve(name);
  const item = lookup.get(id);
  if (el('projects').open) el('projects').close();
  clearExamples();
  if (!item) {
    if (['deploy','runtime','render','art'].includes(hash)) {
      location.replace(jump(catalog.find(c => c.group === hash)));
      return;
    }
    const returning = current;
    el('reader').hidden = true;
    el('viewer').removeAttribute('src');
    el('library').hidden = false;
    current = null;
    document.title = galleryTitle;
    track();
    if (returning) {
      window.scrollTo(0,offset);
      el('cards').children[galleryTopics.indexOf(selectedTopic)].focus({preventScroll:true});
    }
    if (hash === 'sources') listSources();
    return;
  }
  // Replace a retired numeric bookmark before mounting any lesson.
  if (item.number && /^\d+$/.test(name) && Number(name) !== Number(item.number)) {
    location.replace(jump(item));
    return;
  }
  if (!current) offset = scrollY;
  current = item;
  playing = !!item.number && byTopic.get(id).id === 'batch' && url.get('view') === 'flight';
  const mode = item.shortcuts?.find(([,suffix]) => suffix === url.get('mode'))?.[1] || '';
  last = item;
  try { localStorage.setItem(historySlot, JSON.stringify({last:last.id, playing})); } catch {}
  el('library').hidden = true;
  el('reader').hidden = false;
  const film = !playing && url.get('view') !== 'original' && byTopic.get(id).films?.[id];
  const method = functionsFor(item, film);
  document.title = caseNames.text('module:' + selectedTopic.id) + ' · ' + caseNames.text(item.id);
  showExamples(item, method, mode, film);
  window.scrollTo(0, 0);
}
for (const id of sourceModes) el(id).onclick = () => listSources(id);
el('methods').addEventListener('click', event => {
  if (event.target.closest('a')?.hash === location.hash) el('lessons').scrollTop = 0;
});
el('back').onclick = () => {location.hash = 'all';};
el('sources').onclick = () => listSources();
window.addEventListener('hashchange', render);
window.addEventListener('keydown', event => {
  if (!current || event.metaKey || event.ctrlKey || event.altKey) return;
  if (!el('platform-options').hidden || event.target === el('method-picker')) return;
  if (event.key === 'Escape') location.hash = 'all';
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') move(event);
});
gallery();
render();
