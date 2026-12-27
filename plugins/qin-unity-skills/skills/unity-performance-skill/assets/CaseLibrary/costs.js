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
