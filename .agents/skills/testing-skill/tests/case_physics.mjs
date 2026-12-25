// Use --evidence for SimulationCases and --probes for the Game Physics receiver.
// --dom additionally exercises the mounted player with jsdom installed in the task run.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {runInNewContext} from 'node:vm';

const {values} = parseArgs({options: {evidence: {type: 'string'}, probes: {type: 'string'}, dom: {type: 'boolean'}}});
const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = file => readFileSync(new URL(file, library), 'utf8');
const source = read('demos/physics.js');
const evidence = values.evidence && JSON.parse(readFileSync(values.evidence, 'utf8'));
const recorded = JSON.parse(read('../../../unity-code-skill/assets/GamePhysics/Verification.json'));
const probes = values.probes ? JSON.parse(readFileSync(values.probes, 'utf8')) : recorded;
assert.equal(probes.fixtureSha256, recorded.fixtureSha256);
// Derive the displayed medians from the captured ticks. New replays must pass all
// queries and provide the same workloads, but timings vary with each host.
function costs(receipt) {
  const run = receipt.cases['GamePhysics.DropStepCosts'];
  assert.equal(run.result, 'Passed');
  const output = {};
  const rows = run.observations;
  assert.match(rows.at(-1), /^CPU .+/);
  for (const record of rows.slice(0, -1)) {
    const [prefix, size, policy, count, frequency, values] = record.split(' ');
    assert.equal(prefix, 'DROP');
    assert.equal(count, '256');
    assert.ok(Number(frequency) > 0);
    const ticks = values.split(',').map(Number).sort((a, b) => a - b);
    assert.equal(ticks.length, 10);
    assert.ok(ticks.every(t => Number.isSafeInteger(t) && t > 0));
    const group = output[size] ??= {};
    assert.ok(!Object.hasOwn(group, policy));
    group[policy] = Number(((ticks[4] + ticks[5]) * 500000 / (frequency * count)).toFixed(3));
  }
  assert.deepEqual(Object.keys(output), ['24', '1024']);
  for (const group of Object.values(output))
    assert.deepEqual(Object.keys(group).sort(), ['Awake', 'Fixed', 'Grid', 'Scan', 'Sleeping']);
  return output;
}
costs(probes);
const timings = costs(recorded);
const pairs = row => [[row.Sleeping, row.Scan], [row.Sleeping, row.Grid],
  [row.Sleeping, row.Fixed], [row.Awake, row.Sleeping]];
const catalog = JSON.parse(read('catalog.js').split(' = ')[1].trim().slice(0, -1));
const window = {};
runInNewContext(source, {window});
const expected = {
  chunk: [[.7, .8], [4.7, 2.3], [11.8, 4.4], [26.9, 9]],
  world: [[1, .3], [6.6, .75], [17.2, 1.4], [41, 3.7]],
  pickup: pairs(timings[1024]),
  depth: [[1, 1], [1, 0]],
  actors: [[24, 0], [24, 1], [24, 0]],
  grid: [[1378, 70], [68, 68]]
};
const states = [];
for (const [id, readings] of Object.entries(expected)) {
  const page = read(`rules/${id}/index.html`);
  const script = page.match(/<script>\s*('use strict';[\s\S]*?function update[\s\S]*?)<\/script>/)[1];
  const {model, update} = runInNewContext(script + '\n({model, update})');
  assert.equal(model.items.length, readings.length);
  const card = catalog.find(item => item.id === id);
  const name = card.replay || card.relatedReplay;
  assert.match(name, /^SimulationCases\./);
  if (evidence) {
    const actual = evidence.cases[name];
    assert.equal(actual.result, 'Passed');
    if (card.replay) assert.equal(model.source.trim().split('\n').slice(1).join('\n'), [name, ...actual.observations].join('\n'));
    if (id === 'grid') assert.equal(actual.observations[0], 'All pairs=1378, candidates=70, confirmed=68.');
    if (id === 'chunk') assert.match(actual.observations[0], /Actors=3000, chunks=24, ticks=3, player snapshots=2/);
  }
  if (card.probe) {
    assert.deepEqual(probes.cases[card.probe], recorded.cases[card.probe]);
    assert.equal(probes.cases[card.probe].result, 'Passed');
    assert.ok(model.source.endsWith([card.probe, ...probes.cases[card.probe].observations].join('\n')));
  }
  if (id === 'chunk' || id === 'world') {
    assert.ok(model.source.includes('many-object-physics.md#measured-costs'));
    assert.equal(model.unit, 'ms/步');
    assert.equal(model.items.map(row => row[0]).join('/'), '1,000/5,000/10,000/20,000');
  }
  const variants = new Set();
  for (const [index, row] of model.items.entries()) {
    const x = model.range?.[4] ?? 50;
    const {a, b} = update(index, x, row, 100);
    if (id === 'pickup') {
      assert.equal(model.unit, 'µs/步');
      assert.match(model.source, /GamePhysics\.DropStepCosts/);
      assert.deepEqual(Array.from(model.range.slice(1, 5)), [24, 1024, 1000, 1024]);
      const small = update(index, 24, row, 100);
      assert.deepEqual([small.a, small.b], pairs(timings[24])[index]);
    }
    assert.deepEqual([a, b], readings[index]);
    const state = {id, index, a, b, x, portion: 100, choice: row[0]};
    states.push(state);
    const pair = window.qinCaseDemo(state);
    assert.equal(pair.length, 2);
    const ids = new Set();
    for (const [side, svg] of pair.entries()) {
      assert.match(svg, /^<svg class="scene" viewBox="0 0 240 154"[\s\S]*<\/svg>$/);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script|href="[^#]/);
      assert.ok(svg.includes(`data-reading="${readings[index][side]}"`));
      assert.match(svg, /<title>模拟/);
      for (const [, key] of svg.matchAll(/ id="([^"]+)"/g)) {
        assert.ok(!ids.has(key), 'Duplicate paint ID ' + key);
        ids.add(key);
      }
      if (id === 'grid') {
        const objects = [...svg.matchAll(/data-body="(\d+)"/g)].map(match => Number(match[1]));
        assert.deepEqual(objects.sort((x, y) => x - y), Array.from({length: 53}, (_, i) => i));
        const stage = index ? '逐对一致' : side ? '去重候选' : '全量配对';
        assert.ok(svg.includes(`<desc>${stage} · ${readings[index][side]} 对`));
        if (side) {
          assert.match(svg, />66 对</);
          assert.match(svg, index ? />1 对</ : />3 对</);
          assert.match(svg, index ? />排除 2 对</ : />交叉 1 对</);
        }
      }
    }
    variants.add(pair[1]);
  }
  assert.equal(variants.size, readings.length);
}
console.log(`Verified ${states.length} options, ${states.length * 2} SVGs, 53 grid objects, 1378/70 pairs and 68/68 hits.${evidence ? ' Matched six ' + evidence.editor + ' records.' : ''}`);

if (values.dom) {
  const {JSDOM} = createRequire(resolve('case_physics.mjs'))('jsdom');
  for (const id of Object.keys(expected)) {
    const lesson = new JSDOM(read(`rules/${id}/index.html`), {runScripts: 'outside-only', pretendToBeVisual: true});
    try {
      const {window: view} = lesson;
      const {document} = view;
      const scripts = ['rule-diagrams.js', 'comparison-scenes.js', 'demos/physics.js', 'comparison.js'];
      view.eval(document.querySelector('script:not([src])').textContent + '\n' + scripts.map(read).join('\n'));
      const options = [...document.querySelectorAll('#options button')];
      assert.equal(options.length, expected[id].length);
      for (const [i, option] of options.entries()) {
        option.click();
        assert.equal(option.getAttribute('aria-pressed'), 'true');
        assert.deepEqual([...document.querySelectorAll('figure')].map(node => Number(node.dataset.value)), expected[id][i]);
        assert.equal(document.querySelectorAll('[data-physics-player]').length, 1);
        assert.equal(document.querySelectorAll('#diagram svg').length, 3);
        if (id === 'pickup') {
          const slider = document.getElementById('input');
          assert.match(document.getElementById('mark').textContent, /M3 Max/);
          for (const count of [24, 1024]) {
            slider.value = String(count);
            slider.dispatchEvent(new view.Event('input'));
            const pair = pairs(timings[count])[i];
            assert.deepEqual([...document.querySelectorAll('figure')].map(node => Number(node.dataset.value)), pair);
            assert.equal(document.getElementById('result').hasAttribute('data-warn'), pair[1] > pair[0]);
            assert.equal(document.querySelectorAll('[data-physics-player]').length, 1);
            assert.ok(document.getElementById('result').textContent.includes('µs/步'));
            const playback = document.querySelector('[data-physics-player] input');
            playback.value = '80';
            playback.dispatchEvent(new view.Event('input'));
            assert.equal(document.querySelectorAll('[data-lookup="grid"]').length, i === 1 ? 1 : 0);
          }
        }
        if (['world', 'chunk'].includes(id)) {
          assert.equal(document.getElementById('result').hasAttribute('data-warn'), id === 'chunk' && i === 0);
          assert.match(document.getElementById('mark').textContent, /M4/);
        }
      }
      if (id === 'pickup') document.getElementById('input').value = '24';
      document.getElementById('reset').click();
      if (id === 'pickup') assert.equal(document.getElementById('input').valueAsNumber, 1024);
      assert.equal(options[id === 'depth' ? 1 : 0].getAttribute('aria-pressed'), 'true');
    } finally {
      lesson.window.close();
    }
  }
  const dom = new JSDOM('<main><section><div id="chart"></div></section></main>', {
    runScripts: 'outside-only', pretendToBeVisual: true
  });
  const browser = dom.window;
  try {
    browser.eval(source);
    const chart = browser.document.getElementById('chart');
    let previous;
    for (const state of states) {
      const {id, index} = state;
      const pair = browser.qinCaseDemo(state);
      chart.innerHTML = pair.map(svg => `<figure>${svg}</figure>`).join('');
      browser.qinCaseMounted(state);
      const controls = browser.document.querySelectorAll('[data-physics-player]');
      assert.equal(controls.length, 1);
      const button = controls[0].querySelector('button');
      const slider = controls[0].querySelector('input');
      const [left, right] = chart.querySelectorAll('svg');
      const seek = (position, input = slider) => {
        input.value = String(position);
        input.dispatchEvent(new browser.Event('input', {bubbles: true}));
      };
      seek(0);
      const start = chart.innerHTML;
      seek(100);
      assert.notEqual(start, chart.innerHTML);
      if (previous) {
        const end = chart.innerHTML;
        seek(0, previous);
        assert.equal(chart.innerHTML, end);
      }
      previous = slider;
      button.click();
      assert.equal(button.textContent, '暂停');
      button.click();
      assert.equal(button.textContent, '播放');
      for (const t of [0, 19, 20, 33, 34, 40, 48, 49, 50, 51, 52, 55, 60, 66, 67, 74, 75, 80, 89, 90, 100]) {
        seek(t);
        const live = right.querySelector('[data-frame]');
        assert.doesNotMatch(chart.innerHTML, /NaN|undefined|Infinity/);
        assert.equal(slider.valueAsNumber, t);
        if (id === 'grid') {
          const bodies = svg => [...svg.querySelectorAll('[data-body] circle')].map(dot => dot.getAttribute('cx'));
          assert.deepEqual(bodies(left), bodies(right));
          assert.equal(live.firstElementChild.dataset.crossing, String(t >= 49 && t <= 51));
          assert.equal(live.firstElementChild.dataset.hit, String(t >= 49));
          if (t === 50) assert.deepEqual(bodies(right).slice(-2), ['120', '120']);
        } else if (id === 'chunk' || id === 'world') {
          const xs = svg => [...svg.querySelectorAll('[data-ball]')].map(node => Number(node.dataset.ball));
          assert.deepEqual(xs(left), xs(right));
          assert.equal(xs(right).length, 2 * (2 + index) ** 2);
          assert.equal(live.textContent.includes('球体'), id === 'chunk');
          if (t === 100) assert.ok(xs(right).every((x, j, arr) => j % 2 || x < arr[j + 1]));
        } else if (id === 'depth') {
          assert.equal(live.textContent.includes('25%'), !index && t >= 20);
        } else if (id === 'actors') {
          assert.equal(right.querySelectorAll('[data-role]').length, 24);
          assert.equal(right.querySelectorAll('[data-role="Dynamic"]').length, state.b);
          assert.equal(left.querySelectorAll('[data-role="Dynamic"]').length, state.a);
          assert.equal(live.querySelector('[data-role]').dataset.role, ['Static', 'Dynamic', 'Kinematic'][index]);
        } else if (id === 'pickup') {
          const rings = svg => svg.querySelectorAll('[data-frame] circle[stroke-dasharray]').length;
          assert.equal(rings(left), 3);
          assert.equal(rings(right), index < 2 && t >= 40 ? 0 : 3);
          assert.equal(live.textContent.includes('+1'), index < 2 && t >= 84);
          assert.equal(live.textContent.includes('唤醒'), index === 3 && t >= 75);
          assert.equal(live.textContent.includes('静态'), index === 2 && t >= 40);
        }
      }
      seek(0);
      assert.equal(chart.innerHTML, start);
      button.click();
    }
    const last = browser.document.querySelector('[data-physics-player]');
    await new Promise(done => browser.setTimeout(done, 3400));
    assert.equal(last.querySelector('input').valueAsNumber, 100);
    assert.equal(last.querySelector('button').textContent, '重播');
    console.log('Verified mounted scrubbing, contact boundaries, reuse, remount and playback.');
  } finally {
    browser.close();
  }
}
