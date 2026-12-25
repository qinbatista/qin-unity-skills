'use strict';

// Both the offline reader and a directly opened example use the same controls.
const assetTargets = {
  base: ['原例', '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 4 4 4-4 5 5"/><circle cx="15" cy="8" r="1"/>'],
  web: ['WebGL', '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M3 9h18M3 15h18"/>'],
  android: ['Android', '<path d="m6 4 2.2 3.6M18 4l-2.2 3.6"/><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M1 17a11 11 0 0 1 22 0Z M7 11.4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5 M17 11.4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5"/>'],
  ios: ['iOS', '<rect x="5.3" y="1.5" width="13.4" height="21" rx="3.4"/><path d="M10.4 4h3.2M10 19.8h4"/>']
};

function mountPlatformPicker(picker, current, onChange) {
  const toggle = document.createElement('button');
  toggle.id = 'platform-toggle';
  toggle.setAttribute('aria-controls','platform-options');
  toggle.setAttribute('aria-expanded','false');
  const menu = document.createElement('div');
  menu.id = 'platform-options';
  menu.hidden = true;
  picker.append(toggle, menu);

  function showChoice(os) {
    current = os;
    const choice = menu.querySelector('[data-os="' + os + '"]');
    toggle.dataset.os = os;
    toggle.setAttribute('aria-label', '平台 · ' + assetTargets[os][0]);
    toggle.replaceChildren(choice.firstElementChild.cloneNode(true), assetTargets[os][0]);
    for (const option of menu.children) {
      option.setAttribute('aria-pressed', String(option === choice));
    }
  }
  function close(restoreFocus = false) {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded','false');
    if (restoreFocus) toggle.focus({preventScroll:true});
  }
  function open() {
    menu.hidden = false;
    toggle.setAttribute('aria-expanded','true');
    menu.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  for (const [os, [name, icon]] of Object.entries(assetTargets)) {
    const option = document.createElement('button');
    option.dataset.os = os;
    option.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' + icon + '</svg>' + name;
    option.onclick = () => {
      close(true);
      if (os === current) return;
      showChoice(os);
      onChange(os);
    };
    menu.append(option);
  }
  showChoice(current);
  toggle.onclick = () => menu.hidden ? open() : close();
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      event.stopPropagation();
      close(true);
    } else if (['ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
      event.preventDefault();
      if (menu.hidden) return open();
      const items = [...menu.children];
      const step = event.key === 'ArrowUp' ? -1 : 1;
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
        (items.indexOf(document.activeElement) + step + items.length) % items.length;
      items[index].focus({preventScroll:true});
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !picker.contains(event.target)) close();
  });
  document.addEventListener('focusin', event => {
    if (!menu.hidden && !picker.contains(event.target)) close();
  });
  window.addEventListener('blur', () => close());
  window.addEventListener('hashchange', () => close());
}
