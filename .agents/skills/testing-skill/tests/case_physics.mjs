// Use --evidence for SimulationCases and --probes for the Game Physics receiver.
// --dom additionally exercises the mounted player with jsdom installed in the task run.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';

const {values} = parseArgs({options: {evidence: {type: 'string'}, probes: {type: 'string'}, dom: {type: 'boolean'}}});
const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = file => readFileSync(new URL(file, library), 'utf8');
const source = read('demos/physics.js');
const compare = runInNewContext(read('costs.js')+';costChange',{document:{querySelector:()=>null,querySelectorAll:()=>[]}});
assert.equal(compare(30,60,'FPS').text,'提升 30 FPS · 100%');
assert.equal(compare(20,15,'个百分点').text,'减少 5 个百分点 · 25%');
assert.equal(compare(.7,.8,'ms').text,'增加 0.1 ms · 14.29%');
assert.equal(compare(68,68,'对').text,'持平 0 对 · 0%');
assert.equal(compare(8,0,'次').text,'节省 8 次 · 100%');
assert.equal(compare(0,0).direction,0);
assert.doesNotMatch(compare(0,2).text,/%|Infinity|NaN/);
assert.equal(compare(100000,99999).rate,'<0.01%');
assert.equal(compare(100000,1).rate,'>99.99%');
assert.throws(()=>compare(NaN,1),/finite/);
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
const traceSource = read('demos/physics/traces.js');
const tracks = JSON.parse(traceSource.slice('const physicsTrace = '.length).trim().slice(0,-1));
assert.equal(tracks.sourceSha256, createHash('sha256').update(read('../../../docs/local-cases/PhysicsScenes.cs').replaceAll('\r\n','\n')).digest('hex'));
assert.equal(tracks.fps, 15);
const shape = {lift:[55,6], coins:[43,24], pegs:[1,30], core:[49,20], classic:[49,20], mixed:[49,20]};
for (const lane of ['', 'Near', 'Far']) {
  for (const solver of ['rigid', 'ecs']) shape[solver+lane] = [40,22];
  assert.deepEqual(tracks['rigid'+lane][0], tracks['ecs'+lane][0]);
}
for (const [key,[count,width]] of Object.entries(shape)) {
  const series = tracks[key];
  assert.equal(series.length,count,key);
  for (const row of series) assert.ok(row.length===width && row.every(Number.isFinite),key);
  if (count>1) assert.notDeepEqual(series[0],series.at(-1));
}
assert.deepEqual(tracks.lift.at(-1).slice(0,4),[58,106,120,106]);
assert.ok(tracks.coins.at(-1).every((n,i)=>i%2===0 || n===5));
for (const key of ['core','classic','mixed']) {
  assert.deepEqual(tracks[key][0],tracks.core[0]);
  assert.equal(tracks[key].at(-1).filter((n,i)=>i%2 && n<0).length,key==='mixed'?7:0);
}
const catalog = JSON.parse(read('catalog.js').split(' = ')[1].trim().slice(0, -1));
const expected = {
  chunk: [[.7,.8],[4.7,2.3],[11.8,4.4],[26.9,9]],
  world: [[1,.3],[6.6,.75],[17.2,1.4],[41,3.7]],
  pickup: ['Awake','Sleeping','Fixed','Scan','Grid'].map(k=>[timings[24][k],timings[1024][k]]),
  depth: [['25%','命中'],['—','错过']],
  actors: [['固定','Static'],['受力','Dynamic'],['脚本','Kinematic']],
  grid: [[1378,70],[68,68]]
};
const JSDOM = values.dom && createRequire(resolve('package.json'))('jsdom').JSDOM;
for (const [id, readings] of Object.entries(expected)) {
  const card = catalog.find(item=>item.id===id);
  const page = read(card.path);
  const name = card.replay || card.relatedReplay;
  assert.match(name,/^SimulationCases\./);
  if (evidence) {
    const actual = evidence.cases[name];
    assert.equal(actual.result,'Passed');
    if (card.replay) assert.ok(page.includes(name));
    if (id==='grid') assert.equal(actual.observations[0],'All pairs=1378, candidates=70, confirmed=68.');
    if (id==='chunk') assert.match(actual.observations[0], /Actors=3000, chunks=24, ticks=3, player snapshots=2/);
  }
  if (card.probe) {
    assert.deepEqual(probes.cases[card.probe], recorded.cases[card.probe]);
    assert.equal(probes.cases[card.probe].result,'Passed');
  }
  const table = page.split('<tbody>')[1].split('</tbody>')[0];
  const rows = Array.from(table.matchAll(/<tr>(.*?)<\/tr>/g),m=>m[1]);
  const parseCell = s => /^[0-9.,]+$/.test(s) ? Number(s.replaceAll(',','')) : s;
  assert.deepEqual(rows.map(row=>Array.from(row.matchAll(/<td[^>]*>([^<]+)<\/td>/g),m=>parseCell(m[1]))),readings);
  if (id==='chunk'||id==='world') {
    assert.ok(card.source.endsWith('many-object-physics.md#measured-costs'));
    assert.ok(page.includes('M4 编辑器 · 毫秒 / 步'));
    assert.deepEqual(rows.map(row=>row.match(/<th[^>]*>([^<]+)/)[1]),['1,000','5,000','10,000','20,000']);
    for(const [i,row] of rows.entries())assert.equal(Number(row.match(/class="best">([^<]+)/)[1]),Math.min(...readings[i]));
    // The single-threaded WebGL Player rows share the four workloads and stay hidden until selected.
    const section = page.split('<tbody data-target="WebGL"')[1].split('</tbody>')[0];
    const open = section.slice(0, section.indexOf('>')), player = section.slice(open.length + 1);
    assert.equal(open, ' data-caption="单线程 · 毫秒 / 步" data-opening="多线程 · 毫秒 / 步" hidden');
    const webRows = Array.from(player.matchAll(/<tr>(.*?)<\/tr>/g),m=>m[1]);
    assert.deepEqual(webRows.map(row=>row.match(/<th[^>]*>([^<]+)/)[1]),['1,000','5,000','10,000','20,000']);
    const web = {chunk: [[1.1,2],[8.3,10.9],[20.5,23.2],[53.9,49]], world: [[1.1,.2],[9.1,1.5],[25.1,3.5],[53.5,7.4]]}[id];
    assert.deepEqual(webRows.map(row=>Array.from(row.matchAll(/<td[^>]*>([^<]+)<\/td>/g),m=>parseCell(m[1]))),web);
    for(const [i,row] of webRows.entries())assert.equal(Number(row.match(/class="best">([^<]+)/)[1]),Math.min(...web[i]));
    assert.match(source,/tbody:not\(\[data-target\]\) tr/);
  }
  if (id==='pickup') assert.ok(page.includes('M3 Max 编辑器 · 微秒 / 步'));
  assert.doesNotMatch(page, /comparison\.js|id="chart"|id="options"|__[A-Z]+__/);
  if (!values.dom) continue;
  // Exercise controls and geometry here. The gallery runner verifies pixels in the built-in browser.
  const dom = new JSDOM(page,{runScripts:'outside-only',pretendToBeVisual:true});
  const view = dom.window;
  try {
    const get = key=>view.document.getElementById(key);
    const gradient={addColorStop(){}};
    const context=new Proxy({}, {get(_,key){return (...args)=>{
      for (const arg of args) if (typeof arg==='number') assert.ok(Number.isFinite(arg),id+' '+key);
      if(String(key).endsWith('Gradient'))return gradient;
    }}});
    view.HTMLCanvasElement.prototype.getContext=()=>context;
    view.matchMedia=()=>({matches:true});
    view.eval([read('costs.js'),traceSource,read('demos/physics/forest.js'),source].join('\n'));
    assert.equal(get('time').valueAsNumber,400);
    assert.equal(get('play').getAttribute('aria-label'),'播放');
    const seek = n => {
      get('time').value=n;
      get('time').dispatchEvent(new view.Event('input'));
      assert.equal(get('time').valueAsNumber,n);
      return get('score').textContent;
    };
    const key = key=>get('playfield').dispatchEvent(new view.KeyboardEvent('keydown',{key}));
    key('ArrowRight');
    assert.equal(get('time').valueAsNumber,450);
    key('ArrowLeft');
    assert.equal(get('time').valueAsNumber,400);
    const totals = [];
    for(const option of get('mode')?.options||[null]) {
      if(option){option.selected=true;get('mode').dispatchEvent(new view.Event('change'))}
      const scores=[];
      for(let i=0;i<=1000;i+=20)scores.push(seek(i));
      assert.ok(scores.every(Boolean));
      const mid = seek(500);
      assert.equal(mid,scores[25]);
      if(id==='pickup'){
        totals.push(scores);
        // One card follows the picked count and the picked pickup method.
        const sizes = [...view.document.querySelectorAll('.cost-pick nav button')];
        assert.deepEqual(sizes.map(el=>el.textContent),['24 枚','1,024 枚']);
        const figure = text => Number(text.replace(/[^0-9.]/g,''));
        for(const [i,size] of [24,1024].entries()){
          sizes[i].click();
          assert.equal(sizes[i].getAttribute('aria-pressed'),'true');
          const base=timings[size].Awake, chosen=timings[size][option.value==='grid'?'Grid':'Scan'];
          const card=view.document.querySelector('.cost-pick .cost-card');
          assert.deepEqual([...card.querySelectorAll('label')].map(el=>figure(el.lastChild.textContent)),[base,chosen]);
          assert.ok(card.querySelector('small').textContent.startsWith('节省 '));
          assert.equal(figure(card.querySelector('small').textContent),Number((base-chosen).toFixed(3)));
          assert.equal(card.querySelector('strong').firstChild.textContent[0],'−');
          assert.equal(figure(card.querySelector('strong').firstChild.textContent),Number((100*(base-chosen)/base).toFixed(2)));
        }
      }
      if(id==='world')assert.ok(scores.at(-1).endsWith(option.value==='mixed'?'3 / 10':'10 / 10'));
      if(id==='chunk') {
        const side=option.value==='ecs'?6:8;
        for(const n of [side,side,10]){
          key('ArrowDown');
          assert.ok(seek(1000).endsWith(n+' / 10'));
        }
      }
    }
    if (id==='pickup') {
      assert.deepEqual(totals[0],totals[1]);
      assert.ok(totals[0].at(-1).endsWith('12 / 12'));
    }
    get('restart').click();
    assert.equal(get('time').valueAsNumber,0);
    assert.equal(get('play').getAttribute('aria-label'),'暂停');
    get('playfield').dispatchEvent(new view.KeyboardEvent('keydown',{key:' '}));
    assert.equal(get('play').getAttribute('aria-label'),'播放');
  } finally { view.close() }
}
console.log('Verified six physics scenes, native tracks, contact checks and all workload rows.' +
  (values.dom?' All playback modes passed.':''));
