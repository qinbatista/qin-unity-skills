// A page holds one row per case. The gallery asks for one case at a time.
for (const section of document.querySelectorAll('[data-case]')) {
  section.hidden = !!shown && section.dataset.case !== shown;
}

// Each filled cell is one cost. A number names the object in use, so a repeated number is the same object.
const enemy = n => n * 31 % 128;
const workloads = {
  hud: {columns:20, count:60, saved:n => n === 0 || n === 10},
  active: {columns:128, count:2048, saved:n => [0,1,2].some(age => age <= (n >> 7) && enemy((n >> 7) - age) === n % 128)},
  logs: {columns:32, count:128, saved:() => false},
  pool: {columns:8, count:16, reused:2},
  alloc: {columns:32, count:128, saved:() => false},
  emit: {columns:6, count:12, reused:1},
  water: {columns:4, count:4, reused:1}
};
for (const section of document.querySelectorAll('[data-case]')) {
  const {columns, count, saved, reused} = workloads[section.dataset.case];
  for (const [side, box] of section.querySelectorAll('.cells').entries()) {
    if (reused) {
      box.classList.add('objects');
      box.style.setProperty('--columns', columns);
      for (let n = 0; n < count; n++) {
        const object = document.createElement('i');
        object.textContent = side ? n % reused + 1 : n + 1;
        object.className = side && n >= reused ? 'again' : '';
        box.append(object);
      }
      continue;
    }
    const rows = count / columns, path = lit => Array.from({length:count}, (_, n) => n)
      .filter(n => lit === (!side || saved(n)))
      .map(n => `M${n % columns} ${Math.floor(n / columns)}h.8v.8h-.8z`).join('');
    box.innerHTML = `<svg viewBox="0 0 ${columns - .2} ${rows - .2}" aria-hidden="true"><path class="idle" d="${path(false)}"/><path d="${path(true)}"/></svg>`;
  }
}

const syntax = /"(?:[^"\\]|\\.)*"|\b(?:public|private|readonly|int|if|foreach|in|new|void|return)\b|\b[A-Z]\w*|\b\d+f?\b/g;
for (const code of document.querySelectorAll('.side code')) {
  const lines = code.textContent.split('\n').map(text => {
    const line = document.createElement('span');
    line.className = text.includes(code.dataset.focus) ? 'target' : '';
    let index = 0;
    for (const {0:word, index:at} of text.matchAll(syntax)) {
      const token = document.createElement('span');
      token.className = word[0] === '"' ? 'string' : /^\d/.test(word) ? 'number' : /^[A-Z]/.test(word) ? 'name' : 'keyword';
      token.textContent = word;
      line.append(text.slice(index, at), token);
      index = at + word.length;
    }
    line.append(text.slice(index), '\n');
    return line;
  });
  code.replaceChildren(...lines);
}
