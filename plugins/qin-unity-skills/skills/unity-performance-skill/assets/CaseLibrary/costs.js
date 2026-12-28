// Compare like-for-like costs. A missing denominator cannot yield a percentage.
function costChange(before, after, unit = '') {
  if (![before, after].every(value => Number.isFinite(value) && value >= 0))
    throw new RangeError('Costs must be finite and nonnegative');
  const delta = Number((after - before).toPrecision(12));
  const direction = Math.sign(delta);
  const less = ['帧','对','粒','个百分点'].includes(unit) ? '减少' : '节省';
  const verb = !direction ? '持平' : unit === 'FPS' ? (direction > 0 ? '提升' : '下降') :
    direction < 0 ? less : '增加';
  const number = (n, digits) => n.toLocaleString('en-US', {maximumFractionDigits:digits});
  const ratio = before ? Math.abs(delta) / before * 100 : null;
  const rate = ratio === null ? '基准为 0，不计比例' : ratio && ratio < .01 ? '<0.01%' :
    ratio < 100 && ratio >= 99.995 ? '>99.99%' : number(ratio, 2) + '%';
  const amount = number(Math.abs(delta), 7) + (unit ? ' ' + unit : '');
  const text = verb + ' ' + amount + ' · ' + rate;
  return {direction, verb, amount, rate, text};
}

// One result card for every module: the change, the amount, then both values on one scale.
function costCard(before, after, unit = '', tags = ['优化前','优化后']) {
  const change = costChange(before, after, unit);
  const number = n => n.toLocaleString('en-US', {maximumFractionDigits:7});
  const card = document.createElement('div');
  card.className = 'cost-card';
  card.dataset.direction = change.direction;
  const headline = document.createElement('strong'), amount = document.createElement('small');
  headline.textContent = !before ? change.rate : !change.direction ? '持平 0%' :
    (change.direction > 0 ? '+' : '−') + change.rate;
  amount.textContent = change.verb + ' ' + change.amount;
  headline.append(amount);
  const top = Math.max(before, after);
  card.append(headline, ...[before, after].map((value, i) => {
    const row = document.createElement('label'), track = document.createElement('span'), fill = document.createElement('em');
    fill.style.width = (top ? 100 * value / top : 0) + '%';
    track.append(fill);
    row.append(tags[i], track, number(value) + (unit ? ' ' + unit : ''));
    return row;
  }));
  return card;
}

// Asset examples are generated from pinned Unity captures. Keep their source values intact.
function labelCaptureCosts(article) {
  if (!article) return;
  const rows = [...article.querySelectorAll(':scope > label')];
  if (rows.length !== 2) return;
  const values = rows.map(row => row.lastChild.textContent.trim().replaceAll(',', ''));
  const [before, after] = values.map(parseFloat);
  const unit = values[0].replace(/^[\d.]+\s*/, '');
  if (unit !== values[1].replace(/^[\d.]+\s*/, '') || ![before,after].every(Number.isFinite)) return;
  const change = costChange(before, after, unit);
  rows[0].firstChild.textContent = '优化前';
  rows[1].firstChild.textContent = '优化后';
  const headline = article.querySelector('strong');
  headline.textContent = !before ? change.rate : change.direction > 0 ? '+' + change.rate : change.direction < 0 ? '−' + change.rate : '持平 0%';
  headline.dataset.direction = change.direction;
  const saved = document.createElement('small');
  saved.textContent = change.verb + ' ' + change.amount;
  headline.append(saved);
}
labelCaptureCosts(document.querySelector('main > article'));

// A row of buttons picks which measured pair the card shows.
// Each entry is [button, before, after, unit, bar labels, caption].
function costPicker(host, label, entries, start = 0) {
  const nav = document.createElement('nav'), caption = document.createElement('h2'), slot = document.createElement('div');
  nav.setAttribute('aria-label', label);
  slot.setAttribute('aria-live', 'polite');
  const buttons = entries.map(([name], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.onclick = () => show(i);
    nav.append(button);
    return button;
  });
  function show(index) {
    const [name, before, after, unit, tags, title] = entries[index];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    caption.textContent = title || '';
    caption.hidden = !title;
    slot.replaceChildren(costCard(before, after, unit, tags));
  }
  host.classList.add('cost-pick');
  host.replaceChildren(nav, caption, slot);
  show(start);
  return show;
}

// Generated pages state a pair as before|after|unit|before label|after label.
function mountCostCards(root = document) {
  for (const slot of root.querySelectorAll('[data-cost]')) {
    const [before, after, unit, ...tags] = slot.dataset.cost.split('|');
    const card = costCard(Number(before), Number(after), unit, tags.length === 2 ? tags : undefined);
    if (slot.dataset.verb) card.querySelector('small').textContent =
      card.querySelector('small').textContent.replace('节省', slot.dataset.verb);
    slot.replaceWith(card);
  }
  // One row of buttons shows one result at a time.
  for (const picker of root.querySelectorAll('.cost-pick')) {
    const buttons = [...picker.querySelectorAll(':scope > nav button')];
    const panels = [...picker.querySelectorAll(':scope > [data-panel]')];
    if (!panels.length) continue;
    const show = index => {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      panels.forEach((panel, i) => panel.hidden = i !== index);
    };
    buttons.forEach((button, i) => button.onclick = () => show(i));
    show(0);
  }
}
mountCostCards();
