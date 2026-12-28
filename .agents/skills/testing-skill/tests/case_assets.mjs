// Run with Node. The optional argument is the pinned Editor Verification.json.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/', import.meta.url);
const read = file => readFileSync(new URL(file, library), 'utf8');

function checkVault() {
  const receipt = JSON.parse(read('demos/assets/vault.json'));
  const html = read('rules/load/index.html');
  const sha = url => createHash('sha256').update(readFileSync(url)).digest('hex');
  for (const name of ['VaultBuilder.cs','VaultMemory.mm','VaultTrial.cs']) {
    assert.equal(sha(new URL('fixtures/addressables/'+name,import.meta.url)),receipt.sourceSha256[name],name);
  }
  assert.equal(sha(new URL('demos/assets/vault-map.png',library)),receipt.mapSha256);
  assert.equal(sha(new URL('demos/assets/vault-player.webp',library)),receipt.playerImageSha256);
  const routes = ['local','mini','direct','download','cached'];
  const all = receipt.runs.flat();
  assert.equal(receipt.runs.length,3);
  for (const run of receipt.runs) {
    assert.deepEqual(run.map(v=>[v.round,v.route]),[1,2,3].flatMap(n=>routes.map(r=>[n,r])));
  }
  assert.equal(receipt.serverResponseBodyBytes.length,18);
  assert.deepEqual(all.filter(v=>v.received).map(v=>v.received),receipt.serverResponseBodyBytes);
  for (const v of all) {
    const transfer = ['direct','download'].includes(v.route) ? receipt.bundleBytes.remote : 0;
    assert.deepEqual([v.needed,v.received,v.pendingAfter],[transfer,transfer,0]);
    assert.equal(v.downloadMs>0,v.route==='download');
    assert.equal(v.size,v.route==='mini'?1024:2048);
    assert.ok(v.openMs>0 && v.reuseMs>=0 && v.same && v.pickups===3);
    assert.ok(v.releaseFrames>0 && v.releaseFrames<=120);
    const stages = [v.before,v.disk,v.visible,v.held,v.retired];
    for (const key of ['textures','bundles']) assert.deepEqual(stages.map(s=>s[key]),[0,0,1,1,0]);
    const bytes = v.size===1024 ? 4227072 : 16908288;
    assert.deepEqual(stages.map(s=>s.textureBytes),[0,0,bytes,bytes,0]);
    assert.ok(stages.every(s=>s.footprint>s.textureBytes));
  }
  const shown = {};
  for (const route of routes) {
    const rows = all.filter(v=>v.route===route);
    const middle = fn => rows.map(fn).sort((a,b)=>a-b)[4];
    shown[route] = {fetched:(rows[0].received/1024).toFixed(1),opened:middle(v=>v.openMs).toFixed(1),
                    texture:(rows[0].visible.textureBytes/2**20).toFixed(3)};
    const footprint = ['before','visible','held','retired'].map(k=>middle(v=>v[k].footprint));
    assert.ok(footprint.every(bytes=>Number.isFinite(bytes) && bytes>0),route);
    if(route==='download') assert.ok(html.includes(middle(v=>v.downloadMs).toFixed(1)+' ms'));
    if(route==='cached') assert.ok(middle(v=>v.reuseMs) < middle(v=>v.openMs));
  }
  // Each card states one pair of medians from the receipt. The page computes the change.
  assert.deepEqual([...html.matchAll(/data-cost="([^"]+)"/g)].map(m=>m[1]),[
    shown.direct.opened+'|'+shown.download.opened+'|ms|远程直载|大厅预下载',
    shown.direct.fetched+'|0|KiB|首次进图|缓存回访',
    shown.local.texture+'|'+shown.mini.texture+'|MiB|2048|1024']);
  assert.equal(shown.cached.fetched,'0.0');
  assert.equal(Number(shown.mini.texture)/Number(shown.local.texture)<.26,true);
  assert.doesNotMatch(html,/vault-links|<details|download=|<pre>/);
  console.log('Crystal Vault: 45 physical visits, 18 responses, hashes, release and map benchmark passed.');
}
checkVault();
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
  late: [[1,0], [1,1]],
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
  assert.equal(card.download,id==='load'?'vault.json':'addressables.json');
  assert.equal(card.source,'demos/assets/'+card.download);
  const html=read(card.path);
  const model=JSON.parse(html.match(/const model\s*=\s*({[\s\S]*?});/)[1]);
  assert.match(html,/<main class="loading"/);
  assert.doesNotMatch(html,/图解与验证|查看 C# 示例|下载实测记录|<details|download=|id="implementation"/);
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
      assert.doesNotMatch(html, /重试|错误键/);
      assert.match(pair[0],/实测 · 新先回/);
      orphan=note.extra;
      orphan.onclick();assert.match(chart.figures[0].outerHTML,/模拟 · 旧先回/);
      orphan.onclick();assert.equal(chart.figures[0].outerHTML,pair[0]);
    }
    if(id==='bundle') {
      for(const [n,value] of [a,b].entries()){
        assert.ok(pair[n].includes('data-map="'+(value?'loaded':'unloaded')+'"'));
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
