// Run with Node. --evidence <Verification.json> checks the Qin Optimization receiver.
// --dom additionally exercises the mounted player with jsdom installed in the task run.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {runInNewContext} from 'node:vm';

const {values} = parseArgs({options: {evidence: {type: 'string'}, dom: {type: 'boolean'}}});
const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = file => readFileSync(new URL(file, library), 'utf8');
const source = read('demos/physics.js');
const evidence = values.evidence && JSON.parse(readFileSync(values.evidence, 'utf8'));
const window = {};
runInNewContext(source, {window});
const expected = {
  chunk: [[3000, 24], [6000, 2]],
  world: [[1, 1], [1, 0]],
  pickup: [[2, 1], [2, 0], [2, 1]],
  depth: [[1, 1], [1, 0]],
  actors: [[2, 1], [2, 2]],
  grid: [[1378, 70], [68, 68]]
};
const states = [];
for (const [id, readings] of Object.entries(expected)) {
  const page = read(`rules/${id}/index.html`);
  const script = page.match(/<script>\s*('use strict';[\s\S]*?function update[\s\S]*?)<\/script>/)[1];
  const {model, update} = runInNewContext(script + '\n({model, update})');
  assert.equal(model.items.length, readings.length);
  const [file, name, observation = ''] = model.source.split('\n');
  assert.equal(file, 'examples/performance-cases/Verification.json');
  assert.match(name, /^SimulationCases\./);
  if (evidence) {
    assert.equal(evidence.cases[name].result, 'Passed');
    assert.equal(evidence.cases[name].observations.join('\n'), observation);
  }
  if (id === 'grid') assert.equal(observation, 'All pairs=1378, candidates=70, confirmed=68.');
  if (id === 'chunk') assert.match(observation, /Actors=3000, chunks=24, ticks=3, player snapshots=2/);
  const variants = new Set();
  for (const [index, row] of model.items.entries()) {
    const {a, b} = update(index, 50, row, 100);
    assert.deepEqual([a, b], readings[index]);
    const state = {id, index, a, b, x: 50, portion: 100, choice: row[0]};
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
console.log(`Verified ${states.length} options, 26 SVGs, 53 grid objects, 1378/70 pairs and 68/68 hits.${evidence ? ' Matched six ' + evidence.editor + ' records.' : ''}`);

if (values.dom) {
  const {JSDOM} = createRequire(resolve('case_physics.mjs'))('jsdom');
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
        } else if (id === 'chunk') {
          assert.ok(live.textContent.includes(t < 67 ? 'X 12' : 'X 24'));
          assert.equal(left.querySelectorAll('use').length, index ? 5 : 24);
        } else if (id === 'world') {
          assert.ok(live.textContent.includes((t >= 50) !== Boolean(index) ? '底层 2D' : 'Physics2D'));
          assert.ok(live.textContent.includes(index ? '查询为空' : '找到支撑物'));
        } else if (id === 'depth') {
          assert.equal(live.textContent.includes('25%'), !index && t >= 20);
        } else if (id === 'actors') {
          assert.equal(live.querySelectorAll('use').length, !index && t >= 75 ? 1 : 2);
        } else if (id === 'pickup') {
          if (index === 1 && t === 100) assert.match(live.textContent, /撤销/);
          if (index === 2 && t === 60) assert.match(live.textContent, /#4 失效/);
          assert.equal(live.textContent.includes('+7'), index === 2 && t >= 90);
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
