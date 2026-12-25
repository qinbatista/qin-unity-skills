// Run with Node. Optionally pass the Qin Optimization checkout to verify the upstream receipt.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const source = path => readFileSync(new URL(path, library), 'utf8');
const host = {window: {}};
runInNewContext(source('demos/frames.js'), host);
const {qinCaseDemo} = host.window;
assert.equal(typeof host.window.qinCaseMounted, 'function');

function lesson(id) {
  const html = source('rules/' + id + '/index.html');
  const body = html.match(/<script>\s*([\s\S]*?function update\([\s\S]*?)<\/script>/)[1];
  const {model, update} = runInNewContext(body + '\n;({model, update})');
  function draw(index, x = 0, portion = 50) {
    const row = model.items[index];
    const {a, b, verdict} = update(index, x, row, portion);
    const pair = qinCaseDemo({id, index, a, b, choice: row[0], x, portion});
    assert.equal(pair.length, 2);
    for (const svg of pair) {
      assert.match(svg, /^<svg class="scene" viewBox="0 0 240 154"[^>]*aria-label="[^"]+"[^>]*>.*<\/svg>$/s);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|<foreignObject|href=/);
    }
    return {pair, a, b, verdict};
  }
  return {draw, model};
}

const tail = lesson('tail');
const [path, method, ...observations] = tail.model.source.split('\n');
assert.equal(method, 'MeasurementCases.MatchedTicksReportTailCostAndPreserveEveryOutcome');
if (process.argv[2]) {
  const receipt = JSON.parse(readFileSync(join(process.argv[2], path), 'utf8')).cases[method];
  assert.equal(receipt.result, 'Passed');
  assert.deepEqual(receipt.observations, observations);
}

const records = observations.map(row => Object.fromEntries(
  Array.from(row.matchAll(/(\w+)=([\d.]+)/g), m => [m[1], Number(m[2])])));
const keys = ['median_us', 'p95_us', 'max_us'];
assert.deepEqual(records.map(r => r.visits), [128 * 4096, 16 * 4096 + 112 * 4]);
assert.deepEqual(records.map(r => r.worst_tick), [43, 80]);
assert.equal(tail.model.items.length, 3);
const views = new Set();
keys.forEach((key, i) => {
  const {pair, a, b} = tail.draw(i);
  assert.deepEqual([a, b], records.map(r => r[key]));
  pair.forEach((svg, side) => {
    const r = records[side];
    assert.equal(r.samples, 128);
    assert.ok(svg.includes(r.visits.toLocaleString('en-US')));
    assert.deepEqual(Array.from(svg.matchAll(/data-us="([\d.]+)"/g), m => +m[1]), keys.map(k => r[k]));
    if (side) assert.match(svg, /低于计时分辨率/);
  });
  views.add(pair.join(''));
});
assert.equal(views.size, 3);

const pacing = lesson('pacing');
assert.deepEqual(Array.from(pacing.model.range.slice(1, 5)), [5, 65, 1, 25]);
assert.equal(pacing.model.items.length, 3);
const series = svg => Array.from(svg.matchAll(/data-streak="(\d)"/g), m => +m[1]);
let runs = 0;
for (const [i, fps] of [30, 60, 120].entries()) {
  const threshold = 1200 / fps;
  for (let ms = 5; ms <= 65; ms++) {
    for (const share of [0, 49, 50, 51, 100]) {
      const {pair, a, b, verdict} = pacing.draw(i, ms, share);
      assert.deepEqual([a, b], [threshold, ms]);
      const slow = ms > threshold && share >= 50;
      assert.equal(verdict, slow ? '触发过载' : '未触发');
      assert.deepEqual(series(pair[1]), slow ? [1, 2, 3] : [0, 0, 0]);
      assert.ok(pair[0].includes(ms + (ms === threshold ? ' = ' : ms > threshold ? ' &gt; ' : ' &lt; ') + threshold + ' ms'));
      runs++;
    }
  }
}

// Feed the two optional controls independently. The host owns the first slider.
const sliders = {'frame-split': {checked: true}, 'frame-share-2': {value: 50}, 'frame-share-3': {value: 50}};
host.document = {getElementById: id => sliders[id]};
for (const [first, second, third, expected] of [
  [49, 50, 50, [0, 1, 2]], [50, 49, 50, [1, 0, 1]], [50, 50, 49, [1, 2, 0]],
  [50, 50, 50, [1, 2, 3]], [51, 100, 50, [1, 2, 3]]
]) {
  sliders['frame-share-2'].value = second;
  sliders['frame-share-3'].value = third;
  const svg = pacing.draw(1, 21, first).pair[1];
  assert.deepEqual(series(svg), expected);
  assert.ok(svg.includes(expected[2] === 3 ? '触发过载' : '未触发'));
  assert.deepEqual(series(pacing.draw(1, 20, first).pair[1]), [0, 0, 0]);
}
sliders['frame-split'].checked = false;
assert.deepEqual(series(pacing.draw(1, 25, 49).pair[1]), [0, 0, 0]);
console.log('Frames OK. Three recorded statistics, ' + runs + ' pacing inputs and independent interruption/recovery.');
