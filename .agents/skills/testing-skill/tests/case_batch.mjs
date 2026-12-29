// Run with Node. Pass the optional Qin Optimization root to check the original PNGs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const gallery = new URL('../../../../unity-performance-skill/assets/CaseLibrary/',import.meta.url);
const bytes = relative => readFileSync(new URL(relative,gallery));
const text = relative => bytes(relative).toString('utf8');
const json = relative => JSON.parse(text(relative));
const window = {}, document = {};
const demo={window,document};
runInNewContext(text('demos/batch.js'),demo);
const hits = (svg,pattern) => [...svg.matchAll(pattern)].length;

function compare(id,index,a,b,layout=false) {
  const pair = window.qinCaseDemo({id,index,a,b,layout,choice:'',portion:100,x:0});
  assert.equal(pair.length,2);
  assert.notEqual(pair[0],pair[1]);
  for (const frame of pair) {
    assert.match(frame,/^<svg class="scene" viewBox="0 0 240 154"[\s\S]+<\/svg>$/);
    assert.doesNotMatch(frame,/undefined|NaN|Infinity/);
  }
  return pair;
}

function record(id) {
  const html=text('projects/'+id+'/index.html');
  assert.match(html,/aria-label="对比分界线"/);
  assert.match(html,/src="\.\.\/\.\.\/demos\/batch\/captures.js"/);
  return JSON.parse(html.match(/id="batch-source">([^<]+)<\/script>/)[1]);
}

function grid(id,secondImage) {
  const views=record(id);
  const original=json('projects/'+id+'/source/comparison.json').results[0].views;
  assert.equal(views.length,2);
  for (const [index,view] of views.entries()) {
    const raw=original[index];
    assert.equal(view.pixels,0);
    for (const key of Object.keys(view).filter(key=>key!=='pixels')) {
      const values=[raw.current,raw.candidate].map(row=>row[key].median??row[key]);
      assert.deepEqual(view[key],values);
    }
    const [left,right]=compare(id,index,...view.draws);
    if (id==='draws') {
      assert.deepEqual(view.meshBytes,[5912,103976]);
      assert.equal(hits(left,/<rect /g),35);
      assert.equal(hits(right,/<rect /g),1);
    } else {
      assert.deepEqual(view.atlasPages,[24,1]);
      assert.deepEqual(view.targets,[8,8]);
      assert.equal(hits(right,/<circle /g),48);
      assert.deepEqual(raw.current.controls,raw.candidate.controls);
    }
  }
  const image=bytes('demos/batch/'+secondImage);
  assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],
    id==='draws'?[1280,720]:[720,1280]);
}

grid('draws','turned.png');
grid('canvas','portrait.png');
const players=record('sprites');
const source=json('projects/sprites/source/evidence.json');
for (const [role,player] of Object.entries(players)) {
  for (const [key,value] of Object.entries(player)) assert.deepEqual(value,source.players[role][key]);
  for (const round of source.players[role].rounds) {
    for (const stage of ['board','click']) assert.deepEqual(Object.keys(round[stage]),[String(player.draws)]);
  }
}
for (const [index,role] of ['tuned','ordinary'].entries()) {
  const player=players[role];
  assert.equal(player.download-players.current.download,index?18252:-1868);
  for (const clicked of [false,true]) {
    const [before,after]=compare('sprites',index,players.current.draws,player.draws,clicked);
    assert.ok(before.includes(clicked?'current-selected.webp':'before.webp'));
    assert.ok(after.includes(role+'-page.webp'));
  }
}
for (const name of ['current','tuned','ordinary','ordinary-page','tuned-page','current-selected',
                    'ordinary-selected','tuned-selected']) {
  const file=name+'.png';
  assert.match(source.files[file],/^[a-f0-9]{64}$/);
  if (process.argv[2]) {
    const original=readFileSync(join(process.argv[2],'examples/draw-calls/sprites',file));
    assert.equal(createHash('sha256').update(original).digest('hex'),source.files[file],file);
  }
  const boards={current:'projects/sprites/before.webp',tuned:'projects/sprites/after.webp'};
  const display=bytes(boards[name]||'demos/batch/'+name+'.webp');
  assert.equal(display.toString('ascii',8,16),'WEBPVP8L',name);
}

for(const id of ['tint','passes']) {
  const page=text('rules/'+id+'/index.html');
  assert.match(page,/src="\.\.\/\.\.\/demos\/batch.js"/);
  const model=JSON.parse(page.match(/const model = (\{[\s\S]*?\n\});/)[1]);
  assert.equal(model.items.length,2);
  for(const [index,[,a,b]] of model.items.entries()) {
    const [left,right]=compare(id,index,a,b);
    if (id==='tint') {
      assert.equal(hits(left,/data-material=/g),a);
      assert.equal(hits(right,/data-material=/g),b);
      assert.match(right,/data-material="M"/);
      assert.match(right,/data-actor="green"/);
      assert.equal(left.includes('data-material="M1"'),!index);
      assert.equal(left.includes('让红色角色入场'),!!index);
      continue;
    }
    assert.deepEqual([a,b],index?[32,16]:[16,8]);
    for (const [j,svg] of [left,right].entries()) {
      const commands=svg.split('class="submissions">')[1];
      assert.equal(hits(commands,/<rect /g),j?b:a);
      const overlap=Number(svg.match(/data-overlap="(\d+)"/)[1]);
      if (!index) assert.ok(model.source.includes(overlap+' overlapping pixels'));
      assert.equal(overlap,index?1272:836);
    }
  }
}
console.log('Batch cases passed: two views, both layouts, loose and packed badges, tint lifecycle and pass counts.');

const course=json('demos/batch/course/records.json');
let checks=0;
for(const [id,records] of Object.entries(course.cases)) {
  const html=text('rules/'+id+'/index.html');
  const model=JSON.parse(html.match(/const model = (\{[\s\S]*?\n\});/)[1]);
  assert.equal(model.items.length,records.length);
  demo.model=model;
  for(const [index,[choice,a,b,note,left,right,l,r,changed,points]] of model.items.entries()) {
    const state={id,index,choice,a,b,nativeViews:[l,r],points};
    const scenes=window.qinCaseDemo(state);
    assert.ok(note&&left&&right);
    assert.equal(records[index].changed,changed);
    assert.equal(scenes.length,2);
    for (const [j,frame] of scenes.entries()) {
      assert.equal(hits(frame,/<rect /g),j?b:a);
      assert.ok(frame.includes('/course/'+state.nativeViews[j].image));
      assert.doesNotMatch(frame,/undefined|NaN|Infinity/);
    }
    assert.equal(l.image===r.image,changed===0);
    const flags=new Set();
    let toggle, result, warning, noteWarning;
    const chart={
      parentNode:{contains:()=>false},
      after(description){assert.equal(description,nodes.note);},
      classList:{
        toggle(name){ if(flags.delete(name))return false; flags.add(name); return true; },
        remove(name){flags.delete(name);}
      }
    };
    const nodes={
      chart,
      diagram:{toggleAttribute(name,v){assert.equal(name,'data-warn');warning=v;}},
      note:{setAttribute(){}, toggleAttribute(name,v){assert.equal(name,'data-warn');noteWarning=v;},
        prepend(node){result=node.textContent;},append(button){toggle=button;}}
    };
    const method={}, summary={after(node){assert.equal(node,method);}};
    document.querySelector=selector=>selector==='#more > summary'?summary:method;
    document.createElement=()=>({setAttribute(key,v){this[key]=v;},remove(){toggle=null;}});
    document.getElementById=key=>nodes[key];
    const dispose=window.qinCaseMounted(state);
    assert.ok(note.length<=26, id+' · keep one short finding per pose');
    assert.equal(summary.textContent,'原理与数据');
    assert.equal(noteWarning,changed>0);
    assert.equal(warning,changed>0);
    assert.equal(result,changed?changed.toLocaleString('en-US')+' 像素不同':'画面一致');
    if (points) {
      assert.equal(points.length,changed);
      for(const frame of scenes) assert.equal(hits(frame,/<circle /g),points.length);
      assert.equal(toggle['aria-pressed'],'false');
      toggle.onclick();
      assert.equal(toggle['aria-pressed'],'true');
      assert.ok(flags.has('locating'));
      dispose();
      assert.equal(toggle,null);
      assert.equal(flags.size,0);
    } else assert.equal(dispose,undefined);
    ++checks;
  }
}
assert.equal(checks,37);
console.log('Checked 37 draw-call course pairs including negative controls.');

// Test the shipped simulation, including a winnable intercept and a deterministic defeat.
const flight = {};
runInNewContext(text('demos/batch/flight-world.js'),flight);
const {newFlight, squadron, tickFlight, damage, flightFrame} = flight;
const flightState = newFlight();
squadron(flightState);
const countCalls = frame => frame.groups.filter(g=>g.watch).length+(frame.post&&frame.watchPost?2:0);
for(const [key,expected] of Object.entries({blit:[2,0],hud:[13,1],cull:[12,4],bridge:[20,1],loot:[12,1],lod:[6,1]})){
  const start=JSON.stringify(flightState);
  assert.deepEqual([false,true].map(mode=>countCalls(flightFrame(flightState,key,mode))),expected);
  assert.equal(JSON.stringify(flightState),start);
}
flightState.foes[4].x=497;
assert.equal(countCalls(flightFrame(flightState,'cull',true)),5);
flightState.foes[4].x=498;
assert.equal(countCalls(flightFrame(flightState,'cull',true)),4);
for(let i=0;i<5;i++){
  damage(flightState);damage(flightState);
  assert.equal(flightState.hp,4-i);
  assert.equal(countCalls(flightFrame(flightState,'blit',true)),2);
  tickFlight(flightState,1.6,new Set());
  assert.equal(countCalls(flightFrame(flightState,'blit',true)),0);
}
assert.ok(flightState.end);
const hit=newFlight();
squadron(hit);
hit.running=true;hit.hp=1;hit.gems=2;
hit.bombs=[{x:hit.x,y:hit.y}];
Object.assign(hit.coins[0],hit.bombs[0]);
tickFlight(hit,1/60,new Set());
assert.ok(hit.end && hit.hp===0 && hit.gems===2);
const sortie=newFlight();
squadron(sortie);
sortie.running=true;
for(let i=0;i<3600&&sortie.running;i++){
  const target=sortie.foes.filter(e=>e.x>sortie.x+35).sort((a,b)=>a.x-b.x)[0];
  if(target)sortie.ty=target.y;
  tickFlight(sortie,1/60,new Set());
}
assert.ok(sortie.hp>0 && sortie.end && !sortie.running);
assert.equal(sortie.kills,6);
console.log('Flight: unmodified snapshots, edge culling, hit recovery, defeat and six kills');
