// Case 22 uses recorded inventory operations. Case 45 models three one-second windows.
(function frameCases() {
  'use strict';

  const blue = '#99c9ff', mint = '#86efce', coral = '#ff997d', gold = '#ffda87';
  const white = '#f4f8ff', muted = '#bbcce1', dark = '#0a1527';
  const el = id => document.getElementById(id);
  const number = n => n.toLocaleString('en-US');

  function scene(title, content) {
    return '<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
      title + '" font-family="system-ui, PingFang SC, Microsoft YaHei, sans-serif">' + content + '</svg>';
  }

  function text(x, y, value, size, fill = white, anchor = 'middle') {
    return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + anchor +
      '" font-weight="650" fill="' + fill + '">' + value + '</text>';
  }

  // The replay alternates the order of the two scans. Only the three summaries
  // and the indices of the maxima survive in Verification.json, never a trace.
  const scans = [
    { name: '全量扫描', visits: 524288, times: [3.2, 4, 8.1], worst: 43, color: blue },
    { name: '活跃区间', visits: 65984, times: [0, 2.8, 3.6], worst: 80, color: mint }
  ];
  const measures = ['中位数', 'P95', '最慢'];

  function satchel(color) {
    return '<g transform="translate(5 1)" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M15 9Q15 1 23 2Q31 1 31 9" stroke="' + gold + '" stroke-width="3.5" fill="none"/>' +
      '<rect x="1" y="17" width="44" height="24" rx="6" fill="#425475" stroke="' + dark + '" stroke-width="2"/>' +
      '<rect x="6" y="7" width="34" height="36" rx="8" fill="' + color + '" stroke="' + dark + '" stroke-width="2"/>' +
      '<path d="M7 16H39V34Q39 42 31 42H15Q7 42 7 34Z" fill="#0c2941" opacity=".58"/>' +
      '<path d="M5 15Q5 7 13 7H33Q41 7 41 15V20L23 26L5 20Z" fill="' + color + '" stroke="' + dark + '" stroke-width="2"/>' +
      '<path d="M10 14Q11 11 15 11H31" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>' +
      '<path d="M10 30H36V38H10Z" fill="' + color + '" opacity=".65"/>' +
      '<path d="M23 15L30 23L23 31L16 23Z" fill="' + gold + '" stroke="' + dark + '" stroke-width="2"/>' +
      '<path d="M23 17V28L18 23Z" fill="#fff7d5"/></g>';
  }

  function inventory(scan, selected, reading) {
    const values = scan.times.map((value, i) => selected === i ? reading : value);
    const rows = values.map((value, i) => {
      const on = selected === i, color = on ? scan.color : muted;
      const width = 82 * value / scans[0].times[2];
      const bar = value > 0
        ? '<rect x="76" y="12" width="' + width + '" height="10" rx="5" fill="' + color + '" opacity="' + (on ? 1 : .63) + '"/>'
        : '<circle cx="76" cy="17" r="4" fill="' + dark + '" stroke="' + color + '" stroke-width="2"/>';
      return '<g transform="translate(0 ' + (49 + i * 35) + ')" data-us="' + value + '">' +
        (on ? '<rect x="1" width="238" height="33" rx="9" fill="' + scan.color + '" fill-opacity=".13"/>' : '') +
        text(8, 23, measures[i], 19, on ? white : muted, 'start') +
        '<rect x="76" y="12" width="82" height="10" rx="5" fill="' + dark + '" opacity=".74"/>' + bar +
        text(232, 23, (value ? value.toFixed(1) : '0') + ' μs', 19, color, 'end') + '</g>';
    }).join('');
    return scene(scan.name + '，总访问 ' + number(scan.visits) + ' 次，' +
      measures.map((m, i) => m + ' ' + values[i] + ' 微秒').join('，') + (values[0] ? '' : '，零读数低于计时分辨率'),
      satchel(scan.color) + text(61, 30, number(scan.visits), 25, scan.color, 'start') +
      text(232, 29, '次访问', 19, white, 'end') + rows);
  }

  // A common 0–65 ms dial keeps the needle stationary when only FPS changes.
  function dial(threshold, ms) {
    const angle = v => v / 65 * 180 - 90;
    const rotation = v => 'rotate(' + angle(v) + ' 120 108)';
    const ticks = Array.from({length: 14}, (_, i) =>
      '<path d="M120 26v' + (i % 2 ? 6 : 11) + '" stroke="' + muted + '" stroke-width="2" transform="' +
      rotation(i * 5) + '"/>').join('');
    const op = ms === threshold ? '=' : ms > threshold ? '&gt;' : '&lt;';
    const color = ms === threshold ? gold : ms > threshold ? coral : mint;
    const comparison = ms + ' ' + op + ' ' + threshold + ' ms';
    return scene('模拟耗时 ' + ms + ' 毫秒，过载阈值 ' + threshold + ' 毫秒',
      '<path d="M17 108a103 103 0 0 1 206 0" fill="' + dark + '" opacity=".7"/>' +
      '<path d="M27 108a93 93 0 0 1 186 0" fill="none" stroke="' + coral + '" stroke-width="10"/>' +
      '<path d="M27 108a93 93 0 0 1 186 0" fill="none" stroke="' + blue + '" stroke-width="10" stroke-dasharray="' + (93 * Math.PI * threshold / 65) + ' 300"/>' +
      ticks + '<path d="M115 5h10v14l-5 8-5-8Z" fill="' + gold + '" stroke="' + dark + '" stroke-width="1.5" transform="' + rotation(threshold) + '"/>' +
      '<path d="M114 108L120 33L126 108Z" fill="' + color + '" transform="' + rotation(ms) + '"/>' +
      '<circle cx="120" cy="108" r="10" fill="' + dark + '" stroke="' + color + '" stroke-width="4"/>' +
      '<circle cx="120" cy="108" r="3" fill="' + white + '"/>' +
      text(26, 133, 0, 17, muted) + text(213, 133, 65, 17, muted) + text(120, 147, comparison, 23, color));
  }

  function windows({a, b, portion}) {
    const split = typeof document !== 'undefined' && el('frame-split')?.checked;
    const shares = split ? [portion, +el('frame-share-2').value, +el('frame-share-3').value] : [portion, portion, portion];
    let streak = 0;
    const seconds = shares.map(share => {
      const slow = b > a ? share : 0;
      streak = slow >= 50 ? streak + 1 : 0;
      return {share, slow, streak};
    });
    return {seconds, streak, overload: streak === 3};
  }

  function windowChart({seconds, overload}) {
    const columns = seconds.map(({share, streak}, i) => {
      const x = 72 + 65 * i, height = share * .88;
      const color = streak ? coral : mint;
      return '<g data-streak="' + streak + '" data-share="' + share + '">' +
        '<rect x="' + (x - 22) + '" y="32" width="44" height="88" rx="7" fill="' + dark + '" opacity=".75"/>' +
        '<rect x="' + (x - 22) + '" y="' + (120 - height) + '" width="44" height="' + height + '" rx="5" fill="' + color + '" opacity="' + (streak ? .94 : .52) + '"/>' +
        text(x, 23, share + '%', 19, streak ? coral : white) +
        text(x, 146, (i + 1) + ' s', 19, muted) + '</g>';
    }).join('');
    const desc = seconds.map(({share, slow}, i) => '第' + (i + 1) + '秒，模拟占比' + share + '%，慢帧' + slow + '%');
    return scene(desc.join('，') + (overload ? '，触发过载' : '，未触发'),
      columns + '<path d="M47 76H229" stroke="' + dark + '" stroke-width="4" stroke-dasharray="5 4"/>' +
      '<path d="M47 76H229" stroke="' + gold + '" stroke-width="2" stroke-dasharray="5 4"/>' +
      text(42, 82, '50%', 17, gold, 'end'));
  }

  function setupTraversal() {
    if (el('frame-tick')) return;
    const block = document.createElement('div');
    block.innerHTML = '<div class="row"><label for="frame-tick">扫描格数演示</label>' +
      '<output for="frame-tick" id="frame-round"></output></div>' +
      '<input type="range" id="frame-tick" min="0" max="127" value="1">' +
      '<div id="frame-cycle" aria-hidden="true" style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin-bottom:7px"></div>' +
      '<div class="row" style="margin:0 0 14px;font-size:14px;flex-wrap:wrap;gap:4px">' +
      '<span style="color:' + blue + '">全量扫描 4,096 格</span>' +
      '<span style="color:' + mint + '" id="frame-active"></span></div>';
    el('reading').before(block);
    const tick = el('frame-tick');
    const cycle = Array.from({length: 8}, (_, i) => {
      const cell = document.createElement('span');
      cell.textContent = i === 0 ? '全' : '4';
      cell.style.cssText = 'text-align:center;font-size:14px;line-height:1.8;border-radius:5px';
      el('frame-cycle').append(cell);
      return cell;
    });
    // Scrubbing changes only the known workload. Statistics remain for all 128 sums.
    function inspect() {
      const slot = +tick.value % 8;
      const active = slot === 0 ? '4,096' : '4';
      cycle.forEach((cell, i) => {
        cell.style.background = i === slot ? mint : 'var(--tint)';
        cell.style.color = i === slot ? dark : muted;
      });
      el('frame-round').textContent = '第 ' + (+tick.value + 1) + ' / 128 轮';
      el('frame-active').textContent = '活跃区间 ' + active + ' 格';
      tick.setAttribute('aria-valuetext', el('frame-round').textContent + '，活跃区间 ' + active + ' 格');
    }
    tick.oninput = inspect;
    el('reset').addEventListener('click', () => { tick.value = tick.defaultValue; inspect(); }, true);
    inspect();
  }

  function setupWindows() {
    if (el('frame-split')) return;
    const first = el('share');
    const label = document.querySelector('label[for="share"]');
    const toggle = document.createElement('label');
    toggle.style.cssText = 'display:flex;align-items:center;gap:6px;min-height:34px;cursor:pointer;font-size:14px';
    toggle.innerHTML = '<input type="checkbox" id="frame-split" style="width:17px;margin:0">逐秒调整';
    label.after(toggle);
    const split = el('frame-split');
    const extras = document.createElement('div');
    extras.innerHTML = [2, 3].map(i =>
      '<div class="row"><label for="frame-share-' + i + '">第 ' + i + ' 秒占比</label>' +
      '<output for="frame-share-' + i + '" id="frame-ratio-' + i + '"></output></div>' +
      '<input type="range" id="frame-share-' + i + '" min="0" max="100" step="1">').join('');
    first.after(extras);
    // The host owns its sliders and render cycle. Listen only on this case's controls.
    const render = () => first.dispatchEvent(new Event('input', {bubbles: true}));
    function sync(value) {
      label.textContent = split.checked ? '第 1 秒占比' : '该耗时帧占比';
      extras.hidden = !split.checked;
      for (const slider of extras.querySelectorAll('input')) slider.value = value;
    }
    split.onchange = () => { sync(first.value); render(); };
    for (const slider of extras.querySelectorAll('input')) slider.oninput = render;
    el('reset').addEventListener('click', () => { split.checked = false; sync(first.defaultValue); }, true);
    sync(first.value);
  }

  // The ring measures actual slow frames in the model. The three marks show
  // the running streak, including a reset when a window falls below half.
  function windowStep({slow, streak}, index) {
    const color = streak ? coral : mint;
    const length = 2 * Math.PI * 34 * slow / 100;
    const marks = [1, 2, 3].map(n =>
      '<rect x="' + (10 + (n - 1) * 26) + '" y="82" width="22" height="6" rx="3" fill="' +
      (n <= streak ? color : '#455772') + '"/>').join('');
    return '<div><svg viewBox="0 0 94 92" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<circle cx="47" cy="40" r="34" fill="' + dark + '" stroke="#394c68" stroke-width="8"/>' +
      '<circle cx="47" cy="40" r="34" fill="none" stroke="' + color + '" stroke-width="8" ' +
      'stroke-dasharray="' + length + ' 220" transform="rotate(-90 47 40)"/>' +
      text(47, 47, slow + '%', 21, color) + marks + '</svg>' +
      '<span>第 ' + (index + 1) + ' 秒</span><span>连续 ' + streak + ' 秒</span></div>';
  }

  function showWindows(state) {
    setupWindows();
    const {seconds, streak, overload} = windows(state);
    const {a, b} = state;
    for (const i of [2, 3]) el('frame-ratio-' + i).textContent = seconds[i - 1].share + '%';
    el('metric').textContent = '连续超标窗口 · ' + streak + ' / 3';
    el('result').textContent = overload ? '触发过载' : '未触发';
    el('result').toggleAttribute('data-warn', overload);
    el('chart').lastElementChild.toggleAttribute('data-warn', overload);
    const lastBreak = seconds.map(s => s.streak).lastIndexOf(0);
    let note;
    if (b <= a) note = '模拟耗时' + (b === a ? '等于阈值' : '低于阈值') + '，三秒内均无慢帧。';
    else if (overload) note = '连续三秒慢帧占比均 ≥ 50%，恰好一半也计入。';
    else if (seconds.every(s => !s.streak)) note = '三秒的慢帧占比均不足 50%。';
    else note = '第 ' + (lastBreak + 1) + ' 秒慢帧不足一半，连续计数清零。' +
      (streak ? '随后重新累计 ' + streak + ' 秒。' : '');
    el('note').textContent = note;
    el('limit').textContent = '柱高表示每秒采用模拟耗时的帧占比，虚线为 50%。其余帧均在预算内。设备实际预算还受屏幕刷新率影响。';
    // Keep the expanded explanation consistent when the three shares differ.
    const diagram = el('diagram');
    const labels = seconds.map(({slow, streak}, i) => '第 ' + (i + 1) + ' 秒慢帧 ' + slow + '%，连续 ' + streak + ' 秒');
    diagram.setAttribute('role', 'img');
    diagram.setAttribute('aria-label', labels.join(' → '));
    diagram.innerHTML = seconds.map(windowStep).join('');
    el('formula').textContent = '圆环显示慢帧占比，亮格记录连续超标秒数。慢帧占比 = 超过 ' + a + ' ms 的帧数 ÷ 本秒总帧数。阈值 = 1,000 ÷ 目标帧率 × 1.2。';
  }

  window.qinCaseMounted = state => {
    if (state.id === 'tail') {
      setupTraversal();
      el('note').textContent = [
        '中位数取排序后第 64 项。0 μs 表示低于计时分辨率。',
        '128 次求和逐次一致。P95 取耗时从小到大排列后的第 122 项。',
        '最慢样本分别在第 ' + (scans[0].worst + 1) + ' 轮和第 ' + (scans[1].worst + 1) +
          ' 轮，对应从 0 计数的 tick ' + scans[0].worst + ' 和 ' + scans[1].worst + '。'
      ][state.index];
      el('limit').textContent = '每 8 轮有 1 轮全查。全量扫描访问 128 × 4,096 格，活跃区间访问 16 × 4,096 + 112 × 4 格。逐轮演示只还原格数。';
    } else if (state.id === 'pacing') showWindows(state);
  };

  window.qinCaseDemo = state => {
    if (state.id === 'tail') return [inventory(scans[0], state.index, state.a), inventory(scans[1], state.index, state.b)];
    if (state.id === 'pacing') return [dial(state.a, state.b), windowChart(windows(state))];
  };
})();
