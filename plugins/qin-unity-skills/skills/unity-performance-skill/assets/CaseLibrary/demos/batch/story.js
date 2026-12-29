'use strict';
// Fill the pictures of both stories from one sheet of items.
const art = {
  item(n) {
    const icon = document.createElement('i');
    icon.className = 'item';
    icon.style.backgroundPosition = `${n % 4 * 100 / 3}% ${Math.floor(n / 4) * 50}%`;
    return icon;
  },
  fill(selector, build) {
    for (const box of document.querySelectorAll(selector)) box.replaceChildren(...build(box));
  }
};
