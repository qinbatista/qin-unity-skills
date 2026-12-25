// Run with Node. Optionally pass the pinned Qin Optimization root for a direct evidence check.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = name => readFileSync(new URL(name, library), 'utf8');
const context = { window: {} };
runInNewContext(read('demos/build.js'), context);
const { qinCaseDemo, qinCaseMounted } = context.window;
assert.equal(typeof qinCaseMounted, 'function');

const probes = {
  floor: [
    ['67b-empty', '67u-pruneempty', 2178782, 3270307, '仅清屏'],
    ['67b-lean', '67u-prune', 2179850, 3270601, '单网格'],
    ['67b-canvas', '67u-canvas', 3127560, 3777639, 'Canvas']
  ],
  versions: [
    ['63b-oz', '67b-lean', 2079030, 2179850, 'Built-in'],
    ['63u-oz', '67u-prune', 4716879, 3270601, 'URP']
  ],
  strip: [
    ['67u-nopoststrip', '67u-lean', 4655859, 3289108, '胶片颗粒', '剔除 10 张'],
    ['67u-lto', '67u-lean', 3382059, 3289108, 'DiskSizeLTO', 'DiskSizeMaxLTO'],
    ['67u-stock', '67u-lean', 3291336, 3289108, 'URP Unlit', 'Qin/SinglePass'],
    ['67u-lean', '67u-prune', 3289108, 3271104, '深度金字塔'],
    ['67u-lean', '67u-safe', 3289108, 3289457, '不支持异常', '仅显式抛出']
  ]
};

function readPage(id) {
  const html = read('rules/' + id + '/index.html');
  const script = html.match(/<script>\s*['"]use strict['"];\s*const model = [\s\S]*?<\/script>/)[0];
  const source = script.slice('<script>'.length, -'</script>'.length);
  return runInNewContext(source + '\n;({model,update})');
}

function render(page, id, index, x = 0) {
  const row = page.model.items[index];
  const { a, b, verdict } = page.update(index, x, row, 100);
  const pair = qinCaseDemo({ id, index, x, choice: row[0], a, b, portion: 100 });
  assert.equal(pair.length, 2);
  for (const svg of pair) {
    assert.match(svg, /^<svg class="scene" viewBox="0 0 240 154"[\s\S]*<\/svg>$/);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|<image|\bhref=/);
    assert.match(svg, /data-face="summary"/);
    assert.match(svg, /data-face="detail" opacity="0"/);
  }
  return { pair, a, b, verdict };
}

const number = n => n.toLocaleString('en-US');

// Drive the mount contract with the actual two faces. Browser layout is checked by the gallery.
function checkToggle(pair) {
  function element(children) {
    const attributes = new Map();
    return {
      setAttribute: (name, value) => attributes.set(name, value),
      getAttribute: name => attributes.get(name),
      querySelectorAll: () => children
    };
  }
  const nodes = pair.map(svg => element(svg.split('<g data-face=').slice(1).map(face =>
    element([...face.matchAll(/<text [^>]*>([^<]+)<\/text>/g)].map(m => ({textContent: m[1]}))))));
  context.document = {querySelectorAll: () => nodes};
  const verify = details => {
    for (const svg of nodes) {
      assert.equal(svg.getAttribute('aria-pressed'), String(details));
      assert.ok(svg.getAttribute('aria-label').includes(details ? '返回' : '查看'));
      const [front, back] = svg.querySelectorAll('[data-face]');
      assert.equal(front.getAttribute('opacity'), details ? '0' : '1');
      assert.equal(back.getAttribute('opacity'), details ? '1' : '0');
    }
  };
  qinCaseMounted();
  verify(false);
  nodes[0].onclick();
  verify(true);
  nodes[1].onkeydown({key: ' ', preventDefault() {}});
  verify(false);
  nodes[0].onkeydown({key: 'Enter', preventDefault() {}});
  verify(true);
  qinCaseMounted();
  verify(false);
}

for (const [id, entries] of Object.entries(probes)) {
  const page = readPage(id);
  assert.equal(page.model.items.length, entries.length);
  const pictures = new Set();
  for (const [index, [left, right, base, next, first, second = first]] of entries.entries()) {
    const { pair, a, b } = render(page, id, index);
    checkToggle(pair);
    assert.deepEqual([a, b], [base, next]);
    const delta = (b > a ? '+' : '−') + number(Math.abs(b - a)) + ' B';
    assert.ok(pair[1].includes(delta), id + ' must use its own pair');
    for (const [side, svg] of pair.entries()) {
      const [summary, detail] = svg.split('<g data-face="detail"');
      assert.ok(summary.includes(side ? second : first));
      assert.ok(detail.includes(side ? right : left));
      const digits = [...detail.matchAll(/<text [^>]*>([0-9])<\/text>/g)].map(m => m[1]).join('');
      assert.equal(digits, String(side ? b : a));
      if (id === 'versions') {
        assert.ok(summary.includes(side ? '6000.7.0f1' : '6000.3.6f1'));
        assert.ok(detail.includes(side ? 'Wasm 2023 开' : 'Wasm 2023 关'));
      }
      if (id === 'floor') assert.equal(summary.includes('#59ebc8'), index !== 0);
    }
    pictures.add(pair.map(s => s.split('<g data-face="detail"')[0]).join(''));
  }
  assert.equal(pictures.size, entries.length);
}

const budget = readPage('budget');
assert.equal(budget.model.items.length, 2);
const [, min, max, step, initial] = budget.model.range;
assert.deepEqual([min, max, step, initial], [1000, 1800, 1, 1200]);
for (const index of [0, 1]) {
  for (let x = min; x <= max; x += step) {
    const { pair: [base, candidate], a, b, verdict } = render(budget, 'budget', index, x);
    if (x === initial || x === b) checkToggle([base, candidate]);
    assert.deepEqual([a, b], [500 + 900 + 100, 430 + 910 + 100]);
    for (const bytes of [500, 900, 100]) assert.ok(base.includes('>' + bytes + ' B<'));
    for (const bytes of [430, 910, 100]) assert.ok(candidate.includes('>' + bytes + ' B<'));
    const margin = (x < b ? '超出 ' : '剩余 ') + number(Math.abs(x - b)) + ' B';
    assert.ok(base.includes('上限 ' + number(x) + ' B'));
    assert.ok(candidate.includes(margin) && candidate.includes('−70') && candidate.includes('+10'));
    assert.ok(candidate.includes('扣除 Data 余 ' + number(x - 430) + ' B'));
    assert.equal(candidate.includes('Wasm +10 B 未说明'), index === 1);
    assert.equal(verdict, index ? (x < b ? '总量与增量均拦截' : '拦截 · Wasm +10 B') : margin);
  }
}
console.log('Verified 10 WebGL build pairs and both policies at all 801 integer byte caps.');

if (process.argv[2]) {
  const evidence = readFileSync(join(process.argv[2], 'examples/webgl-floor/README.md'), 'utf8');
  for (const [left, right, a, b] of probes.strip) {
    const keys = [left.slice(4), number(a), right.slice(4), number(b)];
    assert.ok(evidence.replaceAll(String.fromCharCode(96), '').includes('| ' + keys.join(' | ') + ' |'));
  }
  const rows = ['Lowest observed clear', 'Lowest observed single pass', 'Canvas, UI/Default, explicit exceptions'];
  for (const [i, name] of rows.entries()) {
    const line = evidence.split('\n').find(s => s.startsWith('| ' + name + ' |'));
    const bytes = line.split('|').slice(2, 6).map(s => Number(s.replaceAll(',', '')));
    assert.deepEqual(bytes.slice(2), probes.floor[i].slice(2, 4));
    if (i === 1) assert.deepEqual(bytes.slice(0, 2), probes.versions.map(x => x[2]));
  }
  console.log('Matched WebGL response bytes and build keys against the supplied Qin Optimization evidence.');
}
