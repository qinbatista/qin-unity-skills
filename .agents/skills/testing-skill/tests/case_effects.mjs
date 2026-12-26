// Run with node --test .agents/skills/testing-skill/tests/case_effects.mjs.
// This checks the real offline renderer and playhead. Browser layout is a separate gate.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {getEventListeners} from 'node:events';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const script = readFileSync(new URL('demos/effects.js', library), 'utf8');
const observations = {
  hits: [[160, 160], [160, 240], [160, 0]],
  emit: [[2, 2], [2, 0], [2, 1]],
  water: [[4, 1], [4, 1], [4, 1]]
};
const states = {};
for (const [id, pairs] of Object.entries(observations)) {
  const source = readFileSync(new URL(`rules/${id}/index.html`, library), 'utf8');
  const {items} = JSON.parse(source.match(/const model\s*=\s*(\{[\s\S]*?\});/)[1]);
  assert.deepEqual(items.map(([, a, b]) => [a, b]), pairs);
  states[id] = items.map(([choice, a, b], index) => ({id, choice, a, b, index, x: 0, portion: 100}));
}

const window = {};
runInNewContext(script, {window});
for (const [id, cases] of Object.entries(states)) {
  test(`${id} renders every recorded option offline`, () => {
    const unique = new Set();
    for (const state of cases) {
      const pair = window.qinCaseDemo(state);
      assert.equal(pair.length, 2);
      const ids = new Set();
      for (const svg of pair) {
        assert.match(svg, /^<svg class="scene" viewBox="0 0 240 154"/);
        assert.match(svg, /示意/);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|<foreignObject|href="(?:http|file):/);
        for (const [, name] of svg.matchAll(/ id="([^"]+)"/g)) {
          assert.ok(!ids.has(name), name);
          ids.add(name);
        }
        for (const [, name] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(name), name);
      }
      unique.add(pair[1]);
      if (id === 'water') {
        for (const [side, svg] of pair.entries()) {
          const names = [...svg.matchAll(/data-allocation="(.)"/g)].map(match => match[1]);
          assert.equal(names.join(''), side ? 'AAAA' : 'ABCD');
          assert.equal(new Set(names).size, side ? state.b : state.a);
          assert.match(svg, /Unity 片段/);
          const sheet = new URL(svg.match(/<image href="([^"]+)"/)[1], new URL('rules/water/index.html', library));
          const bytes = readFileSync(sheet);
          assert.equal(createHash('sha256').update(bytes).digest('hex'),
            '757bd3e41d93e85d2921f753487672c9918cc1347b9569ecff34d25cd488ab3f');
        }
      } else {
        assert.equal(pair[0], window.qinCaseDemo(cases[0])[0]);
        if (id === 'hits') {
          const [dx, blue] = [/data-world="" transform="translate\(([-.\d]+)/, /data-hit="2" transform="translate\(([-.\d]+)/]
            .map(re => Number(pair[1].match(re)[1]));
          assert.ok(Math.abs(dx + blue - (state.index === 1 ? 15.6 : 236.4)) < .01);
          assert.equal(Number(pair[1].match(/data-live="" opacity="(.)"/)[1]), +(state.b !== 0));
        } else {
          assert.match(pair[1], /data-emitter="" transform="translate\(212 0\)"/);
          const live = [...pair[1].matchAll(/data-particle="(.)" opacity="1"/g)].map(m => m[1]);
          assert.deepEqual(live, [['0', '1'], [], ['1']][state.index]);
          assert.equal(live.length, state.b);
        }
      }
    }
    assert.equal(unique.size, cases.length);
  });
}

// Implement just the shared chart's mount contract for a deterministic frame clock.
function playback(id) {
  const document = new EventTarget(), window = new EventTarget();
  const callbacks = new Map();
  let counter = 0, pair, bar, selected;
  function element() {
    const children = new Map();
    return {
      attributes: {}, style: {}, childNodes: [],
      setAttribute(name, value) { this.attributes[name] = String(value); },
      querySelector(name) {
        if (!children.has(name)) children.set(name, element());
        return children.get(name);
      },
      querySelectorAll(name) {
        const count = {button: 2, '[data-hit]': 3, '[data-allocation]': 4}[name];
        return Array.from({length: count}, (_, j) => this.querySelector(name + j));
      },
      replaceChildren(...nodes) { this.childNodes = nodes; },
      remove() { this.isConnected = false; }
    };
  }
  const chart = {querySelectorAll: () => pair, after(node) {
    assert.ok(!bar?.isConnected);
    bar = node;
    bar.isConnected = true;
  }};
  const options = states[id].map((state, i) => ({...element(),click() {
    selected = i;
    pair = window.qinCaseDemo(state).map(() => ({...element(), parentElement: element()}));
    window.qinCaseMounted(state);
  }}));
  document.createElement = element;
  const fields = element();
  document.getElementById = key => key==='chart' ? chart : fields.querySelector(key);
  document.querySelectorAll = () => options;
  window.requestAnimationFrame = callback => (callbacks.set(++counter, callback), counter);
  window.cancelAnimationFrame = key => callbacks.delete(key);
  runInNewContext(script, {window, document});
  const reset = () => options[id === 'hits' ? 1 : 0].click();
  reset();
  return {
    document, window, callbacks, reset, options,
    get bar() { return bar; }, get pair() { return pair; }, get selected() { return selected; },
    seek(t) {
      const slider = bar.querySelector('input');
      slider.value = t;
      slider.oninput();
    },
    tick(now) {
      assert.equal(callbacks.size, 1);
      const [key, fn] = callbacks.entries().next().value;
      callbacks.delete(key);
      fn(now);
    }
  };
}

test('camera sweeps right, returns, then retires all three points', () => {
  const p = playback('hits');
  const field = () => p.pair[1].querySelector('[data-world]').attributes.transform;
  assert.equal(field(), 'translate(-220.8 0)');
  p.seek(-1);
  assert.equal(field(), 'translate(0 0)');
  p.seek(37);
  assert.equal(p.pair[1].parentElement.querySelector('b').textContent, '—');
  assert.ok(!['translate(0 0)', 'translate(-220.8 0)'].includes(field()));
  p.seek(60);
  assert.equal(p.selected, 1);
  p.seek(115);
  assert.equal(field(), 'translate(0 0)');
  assert.equal(p.pair[1].querySelector('[data-dots]').attributes.opacity, '0');
  assert.equal(p.selected, 2);
  p.seek(94);
  assert.equal(p.document.getElementById('result').textContent,'粒子消退');
  assert.equal(p.pair[1].parentElement.querySelector('b').textContent,'—');
  assert.ok(p.options.every(option=>option.attributes['aria-pressed']==='false'));
  p.seek(114);
  assert.equal(p.options[2].attributes['aria-pressed'],'true');
});
test('the red burst persists during emitter travel and only green is emitted again', () => {
  const p = playback('emit');
  for (const [t, host, red, green] of [[0, 72, 1, 0], [19, 142, 1, 0], [40, 212, 1, 1], [84, 212, 0, 0], [114, 212, 0, 1]]) {
    p.seek(t);
    const svg = p.pair[1];
    assert.equal(svg.querySelector('[data-emitter]').attributes.transform, `translate(${host} 0)`);
    assert.equal(svg.querySelector('[data-particle="0"]').attributes.opacity, String(red));
    assert.equal(svg.querySelector('[data-particle="1"]').attributes.opacity, String(green));
  }
  for (const t of [0, 30, 40, 84, 114]) {
    p.bar.querySelectorAll('button')[1].onclick();
    assert.equal(p.bar.querySelector('input').value, t);
  }
});
test('both water views seek every frame of every cast for all three resource types', () => {
  const p = playback('water');
  for (const [i, option] of p.options.entries()) {
    option.click();
    for (let t = 0; t < 336; t++) {
      p.seek(t);
      const frame = t % 84;
      for (const svg of p.pair) {
        assert.equal(svg.querySelector('[data-film]').attributes.viewBox,
          `${320 * (frame % 12)} ${144 * Math.floor(frame / 12)} 320 144`);
        assert.equal(svg.querySelector('[data-cursor]').attributes.transform, `translate(${60 * Math.floor(t / 84)} 0)`);
      }
      assert.equal(p.selected, i);
    }
  }
});
test('step, play, pause, scrub, finish, reset and teardown keep a single clock', () => {
  for (const id of Object.keys(states)) {
    const p = playback(id);
    const [play, step] = p.bar.querySelectorAll('button');
    const slider = p.bar.querySelector('input'), first = slider.value;
    step.onclick();
    assert.notEqual(slider.value, first);
    play.onclick();
    p.tick(0);
    play.onclick();
    assert.equal(p.callbacks.size, 0);
    play.onclick();
    p.seek(0);
    assert.equal(p.callbacks.size, 0);
    play.onclick();
    for (let t = 0; t <= (id === 'water' ? 11200 : 3800); t += 100) p.tick(t);
    assert.equal(p.callbacks.size, 0);
    assert.equal(slider.value, id === 'water' ? 335 : 114);
    play.onclick();
    p.document.hidden = true;
    p.document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(p.callbacks.size, 0);
    p.document.hidden = false;
    play.onclick();
    p.reset();
    assert.equal(p.callbacks.size, 0);
    assert.equal(p.bar.querySelector('input').value, first);
    assert.equal(getEventListeners(p.document, 'visibilitychange').length, 1);
    p.window.qinCaseMounted({id: 'other'});
    assert.equal(p.bar.isConnected, false);
    assert.equal(getEventListeners(p.window, 'pagehide').length, 0);
    assert.equal(getEventListeners(p.document, 'visibilitychange').length, 0);
  }
});
