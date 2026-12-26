// Compare the same game layout on both sides of the wipe. Only the frame changes.
(function mountSlicedScene() {
  const bag = location.pathname.split('/').at(-2) === 'slice';
  const scene = document.createElement('span');
  scene.className = bag ? 'inventory' : 'health';
  scene.setAttribute('role', 'img');
  scene.setAttribute('aria-label', bag ? '背包从 12 格扩到 24 格' : '小怪和首领的血条等高、长度不同');
  if (bag) {
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" aria-hidden="true" style="position:absolute">
  <symbol id="tonic" viewBox="0 0 24 24"><path fill="#ffc787" d="M9 2h6v5H9z"/><path fill="#c6edfa" d="M8 5h8v2h-1v3a7 7 0 1 1-6 0V7H8z"/><path fill="#ef5d73" d="M7 14h10a5.4 5.4 0 1 1-10 0"/><path stroke="#fff" stroke-width="1.6" d="M9 13l2-2"/></symbol>
  <symbol id="gem" viewBox="0 0 24 24"><path fill="#67d6ff" d="M2 9l5-6h10l5 6-10 12z"/><path fill="#b5f7ff" d="M2 9l5-6h5L9 9z"/><path fill="#3175d9" d="M22 9L12 21l3-12z"/><path fill="#4baffa" d="M2 9h7l3 12z"/></symbol>
  <symbol id="blade" viewBox="0 0 24 24"><path fill="#c8e6f8" d="M5 14L16 3l6-1-1 6-11 11z"/><path fill="#7c99d7" d="M8 16L22 2l-1 6-11 11z"/><path stroke="#f4b345" stroke-width="3" d="M4 12l8 8m-4-4-5 5"/></symbol>
  <symbol id="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#cd7b24"/><circle cx="12" cy="11" r="8" stroke="#ffdc84" stroke-width="2" fill="#f5aa35"/><path fill="#ffec99" d="M12 5l4 6-4 6-4-6z"/></symbol>
</svg>`);
    const loot = ['blade','tonic','gem','coin','tonic','gem','coin','blade','gem','tonic','coin','tonic'];
    for (const size of [12, 24]) {
      const grid = document.createElement('span');
      grid.innerHTML = '<strong>背包 · ' + size + ' 格</strong>';
      for (let i = 0; i < size; ++i) {
        const cell = document.createElement('span');
        if (loot[i]) cell.innerHTML = '<svg aria-hidden="true"><use href="#'+loot[i]+'"/></svg>';
        grid.append(cell);
      }
      scene.append(grid);
    }
  } else {
    for (const [name,hp] of [['小怪','36 / 60'],['首领','720 / 1,200']]) {
      const bar = document.createElement('span');
      bar.innerHTML = `<strong>${name}</strong><span>${hp}</span><em></em>`;
      scene.append(bar);
    }
  }

  const original = scene.cloneNode(true);
  original.setAttribute('aria-hidden','true');
  document.querySelector('figure > div').append(scene);
  document.querySelector('#original').append(original);
  document.querySelector('main').classList.add('sliced');
  document.querySelector('article h2').textContent = '边框贴图 · 首层';
})();
