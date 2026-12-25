// Run with Node. Pass the pinned Qin Optimization Verification.json as an
// optional argument for a byte-for-byte comparison of the embedded observations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = file => readFileSync(new URL(file, library), 'utf8');
const cases = process.argv[2] && JSON.parse(readFileSync(process.argv[2], 'utf8')).cases;
const window = {};
const document = {};
runInNewContext(read('demos/assets.js'), {window, document});

const expected = {
  load: [[100.958, .379], [100.958, .468], [100.958, .062]],
  leases: [[2, 2], [2, 1], [2, 0]],
  late: [[1, 0], [1, 1]],
  bundle: [[1, 0], [1, 0], [1, 1]]
};
const records = {};
let options = 0;
for (const [id, pairs] of Object.entries(expected)) {
  const html = read(`rules/${id}/index.html`);
  const model = JSON.parse(html.match(/const model\s*=\s*({[\s\S]*?});/)[1]);
  const [, method, ...observations] = model.source.split('\n');
  if (cases) {
    assert.equal(cases[method].result, 'Passed');
    assert.deepEqual(observations, cases[method].observations);
  }
  assert.deepEqual(model.items.map(row => row.slice(1, 3)), pairs);
  records[id] = model.items.map(([choice, a, b], index) => {
    const state = Object.freeze({id, index, choice, a, b, x: 50, portion: 100});
    const pair = window.qinCaseDemo(state);
    assert.equal(pair.length, 2);
    for (const svg of pair) {
      assert.match(svg, /^<svg class="scene" viewBox="0 0 240 154"[^>]*aria-label="[^"]+"[^>]*>[\s\S]*<\/svg>$/);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|<script|\bhref=/);
    }
    assert.deepEqual(window.qinCaseDemo({...state, x: 0, portion: 0}), pair);
    assert.deepEqual(window.qinCaseDemo({...state, x: 100}), pair);
    options++;
    return {state, pair, proof: model.source};
  });
}

const {load, leases, late, bundle} = records;
assert.match(load[0].proof, /clone two=0\.468 ms, activate one=0\.062 ms/);
for (const {state, pair} of load) {
  assert.match(pair[0], /100\.958 ms/);
  assert.ok(pair[1].includes(state.b + ' ms'));
  assert.equal(pair[0], load[0].pair[0]);
}
assert.match(load[0].pair[1], /同键命中缓存/);
assert.equal(load[1].pair[1].match(/data-guard="idle"/g).length, 2);
assert.match(load[1].pair[1], /克隆 2 个的总耗时/);
assert.equal(load[2].pair[1].match(/data-guard="active"/g).length, 1);
assert.match(load[2].pair[1], /data-guard="idle"/);
for (const {state, pair} of leases) {
  assert.equal(pair[0].match(/data-guard=/g).length, 2);
  assert.equal((pair[1].match(/data-guard=/g) || []).length, state.b);
}
assert.match(leases[2].pair[1], /句柄归零 ≠ 内存归零/);
assert.match(late[0].pair[1], /旧释放 · 新仍在/);
assert.match(late[0].pair[1], /保留 0 个实例/);
assert.match(late[1].pair[1], /新实例已显示/);
for (const {state, pair} of bundle) {
  assert.match(pair[0], /data-mesh="loaded"/);
  assert.match(pair[1], /data-guard="active"/);
  assert.ok(pair[1].includes(state.index === 2 ? 'data-mesh="loaded"' : 'data-mesh="unloaded"'));
}
assert.match(bundle[0].pair[1], /首访/);
assert.match(bundle[1].pair[1], /回访/);
assert.match(bundle[2].pair[0], /硬依赖 1/);
assert.match(bundle[2].pair[1], /硬依赖 0/);
for (const svg of bundle[2].pair) assert.match(svg, /演算加载 1 个包/);

// Exercise the mount contract separately from rendering. The host owns these
// three slots and replaces their contents on each operation or reset.
const note = {querySelector: () => note.extra, append(node) {
  assert.equal(this.extra, undefined);
  this.extra = node;
  node.isConnected = true;
  node.remove = () => { node.isConnected = false; delete this.extra; };
}};
const proof = {};
const chart = {querySelectorAll: () => chart.figures};
document.getElementById = key => ({note, proof, chart})[key];
document.createElement = () => ({style: {}, dataset: {}, children: [], append(child) { this.children.push(child); }});
function mount(record) {
  proof.textContent = record.proof;
  chart.figures = Array.from(record.pair, outerHTML => ({outerHTML}));
  window.qinCaseMounted(record.state);
  return note.extra;
}
const right = () => chart.figures[1].outerHTML;
for (const record of load.slice(1)) {
  const retire = mount(record);
  retire.onclick();
  assert.match(right(), /模拟 · 保留源句柄/);
  assert.equal(right().match(/data-guard=/g).length, 1);
  retire.onclick();
  assert.match(right(), /模拟 · 释放源句柄/);
  assert.doesNotMatch(right(), /data-guard=/);
  retire.onclick();
  assert.equal(right(), record.pair[1]);
}
const reuse = mount(leases[1]);
reuse.onclick();
assert.match(right(), /B 已激活/);
assert.match(right(), /持有 1 个独立实例句柄/);
reuse.onclick();
assert.equal(right(), leases[1].pair[1]);
assert.equal(mount(leases[2]), undefined);
reuse.onclick();
assert.equal(right(), leases[2].pair[1]);
for (const record of late) {
  const swap = mount(record);
  swap.onclick();
  assert.match(chart.figures[0].outerHTML, /模拟 · 旧先回/);
  assert.match(right(), record.state.index ? /新实例已显示/ : /等待新请求/);
  swap.onclick();
  assert.equal(right(), record.pair[1]);
  swap.onclick();
  mount(record);
  assert.equal(right(), record.pair[1]);
}
const readings = record => mount(record).children.map(item => item.textContent);
assert.deepEqual(readings(bundle[0]), ['轻量目录与预制体 3.158 ms', '实例化与激活 0.589 ms']);
assert.deepEqual(readings(bundle[1]), ['轻量目录与预制体 1.106 ms', '实例化与激活 0.015 ms']);
assert.equal(mount(bundle[2]), undefined);
assert.equal(mount({...bundle[0], proof: ''}), undefined);
assert.equal(mount(load[0]), undefined);
console.log(`Resource loading: ${options} options, ${options * 2} SVGs, clone retirement, peer reuse, both callback orders, reset and ${cases ? 'pinned' : 'embedded'} evidence passed.`);
