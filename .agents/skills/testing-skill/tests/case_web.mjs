// Run with Node, optionally passing the Qin Optimization checkout to check the capture.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = path => readFileSync(new URL(path, library), 'utf8');

// examples/webgl-delivery/README.md at 8a7058a, in the order used by the generator.
// Each row has the configured link and CPU, cold draw, warm draw and click acceptance.
const records = [
  ['wifi', 20, 40, '1×', 2522, 460, 222],
  ['wifiSlowCpu', 20, 40, '4×', 3278, 879, 362],
  ['threeGNative', 1.2, 400, '1×', 32327, 907, 213],
  ['threeG', 1.2, 400, '4×', 33327, 1390, 291]
];
if (process.argv[2]) {
  const evidence = readFileSync(join(process.argv[2], 'examples/webgl-delivery/README.md'), 'utf8');
  for (const row of records) assert.ok(evidence.includes('| ' + row.join(' | ') + ' |'));
  assert.match(evidence, /three compressed runtime files transferred zero bytes on each revisit/);
  assert.match(evidence, /269-byte profile and recorded 569 transfer bytes/);
}
const pairs = {
  network: [0, 1].map(i => [records[i][4], records[i + 2][4]]),
  cpu: [0, 2].map(i => [records[i][6], records[i + 1][6]]),
  cache: records.map(row => row.slice(4, 6))
};

// Expose only the mounted SVG attributes and range consumed by the module.
// Layout and native pointer behavior belong to the gallery's browser run.
function attributes() {
  return {setAttribute(key, value) { this[key] = String(value); }};
}
function figure(svg) {
  assert.match(svg, /^<svg class="scene" viewBox="0 0 240 154"/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script|<image/);
  const states = Array.from(svg.matchAll(/data-web-state="(\d)" opacity="(\d)"/g),
    ([, webState, opacity]) => ({...attributes(), dataset: {webState}, opacity}));
  assert.equal(states.length, 2);
  const cursor = attributes();
  const webMs = svg.match(/data-web-ms="(\d+)"/)[1];
  return {dataset: {webMs}, states, cursor,
    querySelectorAll: () => states, querySelector: () => cursor};
}

let clock;
const chart = {
  querySelectorAll: () => chart.scenes,
  after(element) { assert.equal(clock, undefined, 'duplicate timeline'); clock = element; }
};
const document = {
  getElementById: id => id === 'chart' ? chart : clock,
  createElement: () => ({
    style: {}, input: attributes(), output: {},
    remove() { clock = undefined; },
    set innerHTML(html) {
      assert.match(html, /示意/);
      const [, max, value] = html.match(/type="range" min="0" max="(\d+)" step="1" value="(\d+)"/);
      Object.assign(this.input, {max, value});
    },
    querySelector(tag) { return this[tag]; }
  })
};
const window = {};
runInNewContext(read('demos/web.js'), {window, document});
let checks = 0;
for (const [id, expected] of Object.entries(pairs)) {
  const html = read('rules/' + (id === 'cache' ? 'webgl-cache' : id) + '/index.html');
  const page = runInNewContext(html.match(/<script>([\s\S]*?const model = [\s\S]*?)<\/script>/)[1] + '\n({model, update})');
  assert.equal(page.model.items.length, expected.length);
  assert.equal(page.model.unit, 'ms');
  for (const [index, row] of page.model.items.entries()) {
    const {a, b} = page.update(index, 0, row, 100);
    assert.deepEqual([a, b], expected[index]);
    const state = {id, index, a, b, choice: row[0], portion: 100, x: 0};
    const start = Math.min(a, b), end = Math.max(a, b);
    const pair = window.qinCaseDemo(state);
    if (id === 'network') {
      assert.match(pair[0], /20 Mbps · 40 ms/);
      assert.match(pair[1], /1\.2 Mbps · 400 ms/);
    } else if (id === 'cpu') {
      for (const svg of pair) assert.match(svg, /按住 180 ms.*game\.started/);
    } else {
      assert.doesNotMatch(pair[0], /0 B/);
      assert.match(pair[1], /压缩运行文件 ×3 · 0 B/);
      assert.equal(pair[1].includes('含开销 569 B'), index >= 2);
    }
    chart.scenes = Array.from(pair, figure);
    assert.deepEqual(chart.scenes.map(svg => Number(svg.dataset.webMs)), [a, b]);
    const labels = id === 'cpu' ? ['等待受理', '点击已受理'] : ['等待首屏', '首屏可见'];
    for (const svg of chart.scenes) {
      const first = Number(svg.dataset.webMs) === start;
      assert.deepEqual(svg.states.map(s => s.opacity), first ? ['0', '1'] : ['1', '0']);
    }
    window.qinCaseMounted(state);
    assert.equal(Number(clock.input.max), end);
    assert.equal(Number(clock.input.value), start);
    for (const ms of [0, start - 1, start, start + 1, end - 1, end, 0]) {
      clock.input.value = String(ms);
      clock.input.oninput();
      assert.equal(clock.output.textContent, ms.toLocaleString('en-US') + ' ms');
      for (const [side, svg] of chart.scenes.entries()) {
        const done = ms >= Number(svg.dataset.webMs);
        assert.deepEqual(svg.states.map(s => s.opacity), done ? ['0', '1'] : ['1', '0']);
        assert.equal(Number(svg.cursor.cx), 7 + 226 * ms / end);
        assert.ok(clock.input['aria-valuetext'].includes((side ? '右侧' : '左侧') + labels[Number(done)]));
      }
      checks++;
    }
    window.qinCaseMounted(state);
    assert.equal(Number(clock.input.value), start, 'reset must restore the first event');
  }
}
console.log('WebGL timelines passed: 8 pairs, ' + checks + ' clock positions, 8 resets.');

// The cross-platform startup diagrams share the module, but never use the capture timings.
const plan = runInNewContext(read('demos/startup.js')+'\ngoldPlan');
for (const [page, spec] of Object.entries(plan.pages)) {
  for (const mode of Object.keys(spec.options)) {
    const first = plan.build(page,mode);
    const reach = (s,t=s.duration) => plan.state(s,t);
    assert.equal(reach(first,0).action,'');
    for (const row of first.rows) {
      const parents = row.deps.map(key=>first.rows.find(r=>r.id===key));
      assert.ok(parents.every(p=>row.start>=p.end));
      if (parents.some(r=>!r.ok)) assert.equal(row.start,Infinity);
    }
    if(page==='arrival'){
      const get = key=>first.rows.find(r=>r.id===key);
      assert.equal(get('camp').start,get('device').start);
      assert.equal(get('coins').start,get('progress').start);
      if(mode==='slow'||mode==='strict')assert.equal(reach(first,4).action,mode==='slow'?'next':'');
      if(mode==='switch')assert.ok(get('old').end>get('bind').end && !get('old').ok);
    }
    if(['partial','offline','bad','failed','metered'].includes(mode)) {
      const retry=plan.build(page,mode,true);
      const settled=first.rows.filter(r=>r.ok);
      for(const r of settled)assert.deepEqual(retry.rows.filter(a=>a.id===r.id).map(a=>a.end).join(),String(r.end));
      assert.ok(retry.duration>first.duration);
      assert.equal(reach(retry).action,page==='preload'?'pan':'next');
    }
    if(page==='preload'){
      assert.equal(reach(first).river,mode==='normal');
      assert.notEqual(reach(first,first.duration-.01).action,'pan');
    }
    if(mode==='cached')assert.ok(first.rows.every(r=>r.id!=='fetch'));
    for(let i=0;i<=50;i++)assert.ok(reach(first,i*first.duration/50).progress.every(p=>p>=0&&p<=1));
  }
}
console.log('Gold Panner admission, parallel restoration, delivery, preload and recovery passed.');
