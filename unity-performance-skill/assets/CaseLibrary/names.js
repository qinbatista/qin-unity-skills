'use strict';

// Keep the case, its grouped method and the individual option separately addressable.
const caseNames = (() => {
  const labels = new Map(), routes = new Map();
  const compact = value => value.toLowerCase().replace(/[\s·]+/g, '');
  function register(topic, slot, original, id) {
    const value = topic.names[slot];
    const pair = Array.isArray(value) ? value : [original, value];
    labels.set(slot === 'module' ? 'module:' + topic.id : slot, pair);
    for (const name of [original, ...pair, pair.join(' ')]) routes.set(compact(name), id);
  }
  for (const topic of topics) {
    // A guide module opens its own page, so its names lead to no case.
    const first = topic.preview?.id || topic.items[0]?.[0];
    routes.set(topic.id, first);
    register(topic, 'module', topic.title, first);
    if (topic.preview) {
      const {id, title} = topic.preview;
      register(topic, id, title, id);
      routes.set(compact(id), id);
    }
    for (const alias of topic.aliases || []) routes.set(compact(alias), first);
    for (const [id, name] of topic.items) register(topic, id, name, id);
    for (const {id, title, cases} of topic.categories || []) {
      register(topic, 'category:' + id, title, cases[0]);
    }
    for (const group of topic.methodGroups || []) {
      const first = group.variants[0][0];
      register(topic, 'group:' + first, group.title, first);
      for (const [id, name] of group.variants) register(topic, 'option:' + id, name, id);
    }
  }
  for (const item of catalog) {
    for (const alias of [item.id, item.number, String(+item.number), item.title, ...(item.aliases || [])]) {
      routes.set(compact(alias), item.id);
    }
  }
  function label(key) {
    const node = document.createElement('b');
    node.className = 'case-name';
    for (const [i, text] of labels.get(key).entries()) {
      const part = document.createElement('span');
      part.lang = i ? 'en' : 'zh';
      part.textContent = text;
      if (i) node.append(' ');
      node.append(part);
    }
    return node;
  }
  return {label, text: key => labels.get(key).join(' · '), resolve: name => routes.get(compact(name || ''))};
})();
