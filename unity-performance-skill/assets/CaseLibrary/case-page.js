// Direct files own their navigation. The gallery supplies it once for embedded cases.
(() => {
  const params = new URLSearchParams(location.search);
  const body = document.body;
  if (window === top || !params.has('library')) {
    const {zh, en} = document.currentScript.dataset;
    const bar = document.createElement('div');
    bar.className = 'site-bar';
    bar.setAttribute('role','banner');
    bar.innerHTML = '<a class="site-home" href="../../index.html#all" target="_top" aria-label="返回画廊" title="返回画廊">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span>返回</span></a>';
    const picker = body.querySelector('#platforms');
    if (picker) {
      bar.classList.add('asset-controls');
      bar.prepend(picker);
    } else {
      const name = document.createElement('span');
      name.className = 'case-name site-title';
      name.innerHTML = '<span lang="zh"></span><span lang="en"></span>';
      name.firstChild.textContent = zh;
      name.lastChild.textContent = en;
      bar.prepend(name);
    }
    const header = body.querySelector(':scope > header');
    if (header?.querySelector('h1')) header.querySelector('#home').hidden = true;
    else if (header) header.hidden = true;
    body.classList.add('standalone-case');
    body.prepend(bar);
    return;
  }

  // File URLs can have opaque origins. The parent checks both the sender and the case ID.
  const id = params.get('example');
  if (!id) return;
  body.classList.add('inline-example');
  let previous;
  const observer = new ResizeObserver(() => {
    const height = Math.ceil(body.getBoundingClientRect().height);
    if (height === previous) return;
    previous = height;
    parent.postMessage({example:id, height}, '*');
  });
  observer.observe(body, {box:'border-box'});
})();
