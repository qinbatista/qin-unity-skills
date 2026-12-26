// Run with Node. An optional argument points to the pinned WebGL delivery README.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const root = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const window = {};
const document = {};
runInNewContext(read('demos/assets.js'), {window, document}, {filename: 'assets.js'});

const expected = {
  'first-use': [[4543714, 4601287], [4601287, 4605889], [4601287, 4601287]],
  saver: [[1200, 900], [1200, 1950], [1200, 1200]]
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
assert.match(lite[1], /一份 data.*原档.*未请求.*精简.*750 B/s);
assert.match(both[1], /重复下载两份 data.*1,050 B.*750 B/s);
assert.match(full[1], /一份 data.*1,050 B.*精简.*未请求/s);
assert.equal(both[0], full[0]);

const inventory = JSON.parse(read('catalog.js').split(' = ')[1].trim().slice(0,-1));
for (const id of ['parity','retry']) {
  assert.ok(!inventory.some(item => item.id === id));
  assert.match(read(`rules/${id}/index.html`), /http-equiv="refresh" content="0;url=\.\.\/\.\.\/index\.html#case=18"/);
  assert.equal(window.qinCaseDemo({id}), undefined);
}
console.log(`Delivery: ${choices} choices, ${choices * 2} SVGs and both legacy links passed.`);
