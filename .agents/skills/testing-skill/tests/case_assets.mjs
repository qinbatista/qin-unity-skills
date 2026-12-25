// Run with Node. The optional argument is the pinned Editor Verification.json.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = file => readFileSync(new URL(file, library), 'utf8');
const editor = process.argv[2] && JSON.parse(readFileSync(process.argv[2], 'utf8')).cases;
const catalog = JSON.parse(read('catalog.js').slice('const catalog = '.length).trim().slice(0,-1));
const proof = JSON.parse(read('demos/assets/addressables.json'));
const platform = proof.phone ?? proof;
const samples = platform.runs.flatMap(run => run.samples);
const median = col => samples.map(row => row[col]).sort((a,b)=>a-b)[Math.floor(samples.length/2)];
assert.equal(samples.length, 9 * platform.runs.length);
assert.equal(proof.runs.length, 3);
assert.deepEqual(proof.behavior.pickupSteps, [68,199,318]);
assert.equal(proof.behavior.dockedAt,409);
assert.equal(proof.behavior.resetSeconds,40);
for(const run of proof.runs) {
  assert.deepEqual(run.stages,['original','baselineRestart','shared','reopen']);
  for(const frameSet of [run.frames.shared,run.frames.reopen]) {
    assert.deepEqual(frameSet.map(v=>v[0]),[1,150,300,409]);
    assert.equal(Math.max(...frameSet.map(v=>v[2])),4);
  }
}
for(const run of [...proof.runs, ...(proof.phone?.runs || [])]) {
  assert.equal(run.samples.length, 9);
  for (const row of run.samples) {
    assert.equal(row.length,4);
    assert.ok(row.every(ms => Number.isFinite(ms) && ms > 0));
  }
  assert.match(run.proofSha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(run.events.slice(0,3), [
    'peer live=2,1 a=False b=True cell=True sprite=True',
    'peer live=0 cell=False a=False b=False',
    'late order=21 staleReleased=1 kept=Cell(Clone) oldDestroyed=True'
  ]);
  assert.ok(run.events.includes('retry missing=Failed corrected=Succeeded sameSource=True'));
  assert.equal(run.events.at(-1),'PASS released=True');
  assert.match(run.catalog[0],/^catalog direct ms=[.\d]+ direct=True cell=True$/);
  for(const j of [1,3]) {
    assert.match(run.catalog[j],/^catalog key ms=[.\d]+ direct=False cell=False$/);
    assert.match(run.catalog[j+1],/^select ms=[.\d]+ cell=True released=True catalogLive=True$/);
  }
}
const expected = {
  load: [[median(0), median(1)], [median(2), median(3)]],
  leases: [[2,2], [2,1], [2,0]],
  late: [[1,0], [1,1], [0,1]],
  bundle: [[1,0], [0,1], [1,0]]
};
const chart = {querySelectorAll: () => chart.figures};
const note = {querySelector: () => note.extra, append(node) {
  assert.equal(this.extra, undefined);
  this.extra = node;
  node.isConnected = true;
  node.remove = () => { node.isConnected = false; delete this.extra; };
}};
const document = {
  getElementById: key => ({note,chart})[key],
  createElement: () => ({style:{},dataset:{}})
};
let options = 0;
for (const [id,pairs] of Object.entries(expected)) {
  const card=catalog.find(row => row.id===id);
  if (editor) assert.equal(editor[card.replay].result,'Passed');
  assert.equal(card.local,true);
  assert.equal(card.source,'demos/assets/addressables.json');
  const html=read(card.path);
  const model=JSON.parse(html.match(/const model\s*=\s*({[\s\S]*?});/)[1]);
  assert.match(html,/查看 C# 示例/);
  assert.ok(html.includes('download="addressables.json"'));
  assert.ok(model.source.includes(platform.target) && model.source.includes(card.replay));
  assert.ok(model.source.includes('第 '+proof.behavior.dockedAt+' 步') && model.source.includes('4/255'));
  assert.deepEqual(model.items.map(row=>row.slice(1,3)),pairs);
  const ctx={window:{},document};
  runInNewContext(html.match(/<script>\s*([\s\S]*?)<\/script>/)[1],ctx);
  runInNewContext(read('demos/assets.js'),ctx);
  const {qinCaseDemo, qinCaseMounted}=ctx.window;
  let orphan;
  for (const [index,[a,b]] of pairs.entries()) {
    const row=model.items[index];
    const state=Object.freeze({id,index,a,b,x:0,choice:row[0],portion:100});
    const pair=qinCaseDemo(state);
    assert.equal(pair.length,2);
    for (const svg of pair) {
      assert.match(svg,/^<svg class="scene" viewBox="0 0 240 154"[^>]*aria-label="[^"]+"[^>]*>[\s\S]*<\/svg>$/);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity|<script|\bhref=/);
    }
    chart.figures=Array.from(pair,outerHTML=>({outerHTML}));
    qinCaseMounted(state);
    if(orphan) {
      orphan.onclick();
      assert.equal(chart.figures[1].outerHTML,pair[1]);
    }
    if(id==='load') {
      assert.deepEqual(model.player.samples,samples);
      assert.equal(model.range[2],samples.length);
      for (const [i,entry] of [pairs[index], ...samples.map(s=>s.slice(2*index,2*index+2))].entries()) {
        const v=ctx.update(index,i,row,100);
        assert.deepEqual([v.a,v.b],entry);
        const svg=qinCaseDemo({...state,x:i,a:v.a,b:v.b});
        for(const j of [0,1]) assert.ok(svg[j].includes(entry[j]+' ms'));
      }
      if(index===1) {
        assert.equal(pair[0].match(/data-guard="idle"/g).length,2);
        assert.equal(pair[1].match(/data-guard="active"/g).length,2);
        const button=note.extra;
        button.onclick(); assert.match(chart.figures[1].outerHTML,/保留源句柄/);
        button.onclick(); assert.match(chart.figures[1].outerHTML,/释放源句柄/);
        button.onclick(); assert.equal(chart.figures[1].outerHTML,pair[1]);
      }
    }
    if(id==='leases') {
      assert.equal((pair[1].match(/data-guard="active"/g)||[]).length,b);
      if(index===2)assert.match(pair[1],/句柄归零 ≠ 内存归零/);
    }
    if(id==='late') {
      if(index<2) {
        assert.match(pair[0],/实测 · 新先回/);
        orphan=note.extra;
        orphan.onclick();assert.match(chart.figures[0].outerHTML,/模拟 · 旧先回/);
        orphan.onclick();assert.equal(chart.figures[0].outerHTML,pair[0]);
      } else {
        assert.match(pair[0],/错误键/);
        assert.match(pair[1],/加载成功/);
        assert.equal(note.extra,undefined);
      }
    }
    if(id==='bundle') {
      for(const [n,value] of [a,b].entries()){
        assert.ok(pair[n].includes('data-mesh="'+(value?'loaded':'unloaded')+'"'));
        assert.ok(pair[n].includes('硬依赖 '+Number(index===0 && n===0)));
      }
      assert.deepEqual(model.player.visits,platform.runs[0].catalog);
      if(index<2)assert.match(note.extra.textContent,/首次 [\d.]+ ms · 再次 [\d.]+ ms/);
      else assert.equal(note.extra,undefined);
    }
    options++;
  }
}
console.log('Addressables:',samples.length,'paired observations,',options,'choices,',2*options,'diagrams, disposal, stale callbacks, retry and bundles passed.');
