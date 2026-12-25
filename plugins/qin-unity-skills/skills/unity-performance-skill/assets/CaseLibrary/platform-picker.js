'use strict';

// Both the offline reader and a directly opened example use the same controls.
const assetTargets = {
  base: ['原例', '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 4 4 4-4 5 5"/><circle cx="15" cy="8" r="1"/>'],
  web: ['WebGL', '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M3 9h18M3 15h18"/>'],
  android: ['Android', '<path d="m6 4 2.2 3.6M18 4l-2.2 3.6"/><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M1 17a11 11 0 0 1 22 0Z M7 11.4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5 M17 11.4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 1 0 0-2.5"/>'],
  ios: ['iOS', '<rect x="5.3" y="1.5" width="13.4" height="21" rx="3.4"/><path d="M10.4 4h3.2M10 19.8h4"/>']
};

function mountPlatformPicker(picker, current, onChange) {
  for (const [os, [name, icon]] of Object.entries(assetTargets)) {
    const plate = document.createElement('button');
    plate.dataset.os = os;
    plate.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' + icon + '</svg>' + name;
    plate.setAttribute('aria-pressed', String(os === current));
    plate.onclick = () => {
      if (plate.getAttribute('aria-pressed') === 'true') return;
      for (const item of picker.children) item.setAttribute('aria-pressed', String(item === plate));
      onChange(os);
    };
    picker.append(plate);
  }
}
