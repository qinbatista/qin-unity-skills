'use strict';

const lookup = new Map(catalog.map(item => [item.id, item]));
const groups = document.querySelector('#groups');
const expand = document.querySelector('#expand');
const progress = document.querySelector('progress');
const statuses = new Map();
const summary = new Map();
const evidence = {
  'Unity 记录 · 实测': ['test', 'Unity 实测记录'],
  'Unity 记录 · 断言': ['test', 'Unity 断言'],
  'Unity 记录 · 演算': ['test', 'Unity 记录＋演算'],
  'WebGL 实测': ['web', 'WebGL 实测'],
  '合成用例': ['model', '合成示例'],
  '规则演算': ['model', '规则演算']
};
const counts = {project:0, test:0, web:0, model:0};

function make(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function updateProgress() {
  let total = 0;
  for (const [topic, label] of summary) {
    const count = topic.items.filter(([id]) => statuses.get(id).value).length;
    label.textContent = count + ' / ' + topic.items.length;
    total += count;
  }
  progress.max = catalog.length;
  progress.value = total;
  document.querySelector('#counter').textContent = '已审 ' + total + ' / ' + catalog.length;
}
// Reviewer choices are private to this browser. Only the module manifest can award a star.
function decision(item, name) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', '审核 · ' + name);
  select.add(new Option('待审', ''));
  select.add(new Option('通过', 'pass'));
  select.add(new Option('需改', 'revise'));
  const slot = 'qin.unity.review.v1.' + item.id + '.' + (item.revision || item.mark);
  const warn = () => { document.querySelector('#warning').hidden = false; };
  try {
    const stored = localStorage.getItem(slot);
    if (stored === 'pass' || stored === 'revise') select.value = stored;
  } catch { warn(); }
  select.dataset.status = select.value;
  select.onchange = () => {
    select.dataset.status = select.value;
    try {
      if (select.value) localStorage.setItem(slot, select.value);
      else localStorage.removeItem(slot);
    } catch { warn(); }
    updateProgress();
  };
  statuses.set(item.id, select);
  return select;
}
function entry([id]) {
  const item = lookup.get(id);
  const [type, label] = item.repo
    ? ['project', item.shortcuts ? 'Unity 录屏' : 'Unity 工程实测']
    : evidence[item.mark];
  counts[type]++;
  const row = make('div', '', 'row');
  const link = make('a', '');
  link.href = 'index.html#case=' + item.number;
  const title = make('strong', '');
  title.append(make('span', item.number), caseNames.label(id));
  link.append(title, make('div', reviewNotes[id], 'detail'), make('span', label, type));
  row.append(link, decision(item, caseNames.text(id)));
  return row;
}
function addGroup(topic, open) {
  const list = document.createElement('details');
  list.open = open;
  const head = make('summary', '');
  head.append(caseNames.label('module:' + topic.id));
  const label = make('span', '');
  summary.set(topic, label);
  head.append(label);
  list.append(head, ...topic.items.map(entry));
  groups.append(list);
  list.ontoggle = syncExpand;
}
function syncExpand() {
  const allOpen = !groups.querySelector('details:not([open])');
  expand.textContent = allOpen ? '收起全部' : '展开全部';
}
expand.onclick = () => {
  const open = !!groups.querySelector('details:not([open])');
  for (const group of groups.children) group.open = open;
  syncExpand();
};
const requested = caseNames.resolve(new URLSearchParams('name=' + location.hash.slice(1).replaceAll('&', '%26')).get('name'));
const selected = topics.find(t => t.items.some(([id]) => id === requested)) || topics.find(t => t.id === 'texture');
addGroup(selected, true);
for (const topic of topics) {
  if (topic !== selected && topic.items.length) addGroup(topic, false);
}
document.querySelector('#counts').append(
  make('span', '独立工程 ' + counts.project, 'project'),
  make('span', 'Unity 测试 ' + counts.test, 'test'),
  make('span', 'WebGL 实测 ' + counts.web, 'web'),
  make('span', '合成或演算 ' + counts.model, 'model')
);
updateProgress();
