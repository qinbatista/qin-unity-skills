// Run with Node. An optional argument points to the pinned WebGL delivery README.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const root = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const window = {};
const document = {};
runInNewContext(read('demos/delivery.js'), {window, document}, {filename: 'delivery.js'});

const expected = {
  'first-use': [[4543714, 4601287], [4601287, 4605889], [4601287, 4601287]],
  saver: [[1200, 900], [1200, 1950], [1200, 1200]],
  parity: [[900, 800], [900, 700]],
  retry: [[1000, 600], [1000, 1000], [1000, 1000]]
};
const cases = {};
let choices = 0;
for (const [id, values] of Object.entries(expected)) {
  const html = read(`rules/${id}/index.html`);
  const model = JSON.parse(html.match(/const model\s*=\s*({[\s\S]*?});/)[1]);
  assert.deepEqual(model.items.map(item => item.slice(1, 3)), values);
  cases[id] = model.items.map(([choice, a, b], index) => {
    const state = {id, index, a, b, x: 0, choice, portion: 100};
    const pair = window.qinCaseDemo(state);
    assert.equal(pair.length, 2);
    for (const svg of pair) {
      assert.match(svg, /^<svg class="scene" viewBox="0 0 240 154" [^>]*aria-label="[^"]+">[\s\S]+<\/svg>$/);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script|href=|onload=|<foreignObject/);
      assert.equal((svg.match(/<g /g) || []).length, (svg.match(/<\/g>/g) || []).length);
    }
    assert.deepEqual(window.qinCaseDemo({...state, choice: 'other label', portion: 0}), pair);
    choices++;
    return pair;
  });
  assert.equal(new Set(cases[id].map(pair => pair[1])).size, values.length);
}

const [shell, enhanced, resident] = cases['first-use'];
assert.match(shell[0], /data.*Wasm.*JS/s);
assert.match(shell[1], /HTML \+ 加载器.*\+57,573 B/s);
assert.match(enhanced[0], /4,543,714 B.*57,573 B/s);
assert.equal(resident[0], enhanced[0]);
assert.match(enhanced[1], /配置.*269 B.*事件包.*4,333 B/s);
assert.match(resident[1], /常驻粒子.*新增 0 B/s);
assert.doesNotMatch(resident[1], /事件包/);
if (process.argv[2]) {
  const evidence = readFileSync(process.argv[2], 'utf8');
  const capture = pattern => Number(evidence.match(pattern)[1].replaceAll(',', ''));
  const core = capture(/runtime bodies totaled ([\d,]+) bytes/);
  const first = capture(/([\d,]+) initial body bytes/);
  const extra = capture(/optional profile \(([\d,]+) bytes\)/) + capture(/Addressables content \(([\d,]+) bytes\)/);
  assert.deepEqual([[core, first], [first, first + extra], [first, first]], expected['first-use']);
  assert.equal(capture(/enhanced route to ([\d,]+) bytes/), first + extra);
  for (const [name, bytes] of Object.entries({wifi: 4602, wifiSlowCpu: 4602, threeGNative: 0, threeG: 0})) {
    const row = evidence.split('\n').find(line => line.startsWith(`| ${name} |`));
    assert.equal(Number(row.split('|').at(-2)), bytes);
  }
}

const [lite, both, full] = cases.saver;
assert.match(lite[0], /外壳 150 B.*原档.*1,050 B.*精简.*未请求/s);
assert.match(lite[1], /原档.*未请求.*精简.*750 B.*一份 data/s);
assert.match(both[1], /1,050 B.*750 B.*拦截 · 两份 data/s);
assert.match(full[1], /1,050 B.*精简.*未请求.*一份 data/s);
assert.equal(both[0], full[0]);

const [same, shifted] = cases.parity;
for (const svg of [...same, shifted[0]]) assert.match(svg, /128×64.*关键帧 2/s);
assert.match(shifted[1], /scale\(0\.5 1\).*64×64.*关键帧 3/s);
assert.equal((shifted[1].match(/data-arm=/g) || []).length, 5);

const [short, restored, corrupt] = cases.retry;
const segments = svg => (svg.match(/data-transfer=/g) || []).length;
assert.equal(segments(short[0]), 10);
assert.equal(segments(short[1]), 6);
assert.match(short[1], /少 400 B.*拦截/s);
assert.equal(segments(restored[1]), 10);
assert.equal(segments(corrupt[1]), 10);
assert.match(restored[1], /重试收齐.*内容一致 · 可启动/s);
assert.match(corrupt[1], /长度一致.*第 7 段损坏/s);
assert.doesNotMatch(corrupt[1], /可启动/);
for (const b of [0, 999, 1001]) {
  const [, received] = window.qinCaseDemo({id: 'retry', a: 1000, b, index: 1});
  assert.match(received, /拦截 · 长度不符/);
  assert.doesNotMatch(received, /可启动/);
}

// Exercise the mounted synchronizer separately from the real SVG output above.
function panel(svg) {
  const node = () => ({setAttribute(key, value) { this[key] = String(value); }});
  const arm = node();
  const preview = {dataset: {key: svg.match(/data-key="(\d+)"/)[1]}, querySelector: () => arm};
  const head = node();
  return {...node(), style: {}, arm, head,
    querySelector: selector => selector === '[data-key]' ? preview : head,
    getBoundingClientRect: () => ({left: 10, width: 160}),
    setPointerCapture(id) { this.capture = id; },
    hasPointerCapture(id) { return this.capture === id; }
  };
}
let panels = shifted.map(panel);
document.querySelectorAll = selector => {
  assert.equal(selector, '#chart svg.scene');
  return panels;
};
const mount = () => window.qinCaseMounted({id: 'parity', index: 1});
const atFrame = n => {
  for (const svg of panels) {
    assert.equal(svg['aria-valuenow'], String(n));
    assert.equal(svg.head.x, String(5 + 59 * (n - 1)));
  }
};
mount();
atFrame(2);
const [left, right] = panels;
const raised = left.arm.transform;
assert.notEqual(raised, right.arm.transform);
right.onpointerdown({button: 0, pointerId: 3, clientX: 108});
atFrame(3);
assert.equal(right.arm.transform, raised);
assert.notEqual(left.arm.transform, raised);
right.onpointermove({pointerId: 7, clientX: 200});
atFrame(3);
right.onpointermove({pointerId: 3, clientX: 200});
atFrame(4);
right.onpointermove({pointerId: 3, clientX: -20});
atFrame(1);
const key = key => left.onkeydown({key, preventDefault() {}});
key('ArrowLeft');
atFrame(1);
key('ArrowRight');
atFrame(2);
key('End');
atFrame(4);
panels = same.map(panel);
mount();
atFrame(2);
assert.equal(panels[0].arm.transform, panels[1].arm.transform);
assert.equal(left['aria-valuenow'], '4');
console.log(`Delivery: ${choices} choices, ${choices * 2} SVGs, byte boundaries and paired frame controls passed.`);
