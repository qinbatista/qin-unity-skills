// Run with node case_runtime.mjs [path/to/examples/performance-cases/Verification.json].
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';

const library = new URL('../../../../unity-performance-skill/assets/CaseLibrary/',import.meta.url);
const read = path => readFileSync(new URL(path,library),'utf8');
const ids=['hud','pool','alloc','active','logs'];
const scope={window:{}};
runInNewContext(read('demos/runtime.js'),scope);
const demo=scope.window.qinCaseDemo;

// Use the live rule and slider data shipped to the user instead of duplicating
// the formulas in this test.
const lessons = Object.fromEntries(ids.map(id=>{
  const page=read('rules/'+id+'/index.html');
  const inline=page.match(/<script>\s*['"]use strict['"];\s*(const model = [\s\S]*?)<\/script>/)[1];
  return [id,runInNewContext(inline+'\n;({model,update})')];
}));
function state(id,index=0,value) {
  const {model,update}=lessons[id],row=model.items[index];
  const x=value ?? model.range?.[4] ?? 0;
  return {id,index,x,choice:row[0],portion:100,...update(index,x,row,100)};
}
function attrs(svg) {
  return Object.fromEntries([...svg.matchAll(/data-([a-z]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
}
function inspect(s,runtimeStep) {
  return Array.from(demo({...s,runtimeStep}),attrs);
}
test('all 11 options and every selectable slider value produce paired, count-matched scenes',()=>{
  let n=0;
  for(const id of ids) {
    const {model}=lessons[id];
    const [,min,max,step]=model.range ?? ['',0,0,1];
    for(let i=0;i<model.items.length;i++) for(let x=min;x<=max;x+=step) {
      const s=state(id,i,x), pair=demo(s);
      const field={hud:'writes',pool:'created',alloc:'events',active:'visits',logs:'formats'}[id];
      assert.equal(pair.length,2);
      pair.forEach((svg,j)=>{
        assert.match(svg,/^<svg class="scene" viewBox="0 0 240 154".*模拟.*<\/svg>$/);
        assert.doesNotMatch(svg,/NaN|Infinity|undefined|<script|<image|foreignObject/i);
        assert.equal(Number(attrs(svg)[field]),j?s.b:s.a);
        if(id==='pool')assert.equal((svg.match(/class="projectile"/g)||[]).length,j?s.b:s.a);
      });
      n++;
    }
  }
  assert.equal(n,1210);
});

test('ammo sync, duplicate setter, detach, reattach, replacement and stale source',()=>{
  const s=state('hud');
  for(const [step,ammo,writes] of [[0,7,1],[10,7,1],[11,6,2],[12,6,2],[60,6,2]]) {
    const [poll,event]=inspect(s,step);
    assert.equal(+poll.writes,step);
    assert.equal(+event.ammo,ammo);
    assert.equal(+event.writes,writes);
  }
  for(const [step,ammo,writes,source] of [[61,6,2,'A'],[62,5,3,'A'],[63,12,4,'B'],[64,12,4,'B']]) {
    const [visible,all]=inspect(state('hud',1),step);
    assert.equal(+visible.writes,2);
    assert.deepEqual([+all.ammo,+all.writes,all.source,all.attached],[ammo,writes,source,String(step!==61)]);
  }
  assert.deepEqual(inspect(state('hud',0,0)).map(v=>+v.writes),[60,1]);
  assert.deepEqual(inspect(state('hud',0,60)).map(v=>+v.writes),[60,61]);
  assert.deepEqual(inspect(state('hud',1,60)).map(v=>+v.writes),[61,63]);
});

test('pool caps live slots, rejects duplicate and stale hits, then reuses every slot',()=>{
  for (const [index,waves] of [[0,8],[1,1],[2,20]]) {
    const s=state('pool',index,waves), capacity=s.b;
    let step=0;
    for(let wave=1;wave<=waves;wave++) {
      const phases=['launch','full',...(wave===1?[]:['stale']),'hit','duplicate','return'];
      for(const phase of phases) {
        const [normal,pooled]=inspect(s,++step);
        const hit=['hit','duplicate','return'].includes(phase);
        assert.equal(pooled.phase,phase);
        assert.equal(+pooled.generation,wave);
        assert.equal(+pooled.active,phase==='return'?0:capacity);
        assert.equal(+pooled.targets,hit?0:capacity);
        assert.equal(+pooled.hits,(wave-1+Number(hit))*capacity);
        assert.equal(+pooled.created,capacity);
        assert.equal(+normal.created,wave*capacity);
        assert.equal(normal.hits,pooled.hits);
      }
    }
  }
});

test('cold growth is sampled alone and each warmed filter preserves list capacity and order',()=>{
  const cold=state('alloc',1);
  assert.equal(+inspect(cold,2)[1].capacity,0);
  assert.equal(+inspect(cold,3)[1].capacity,4);
  assert.deepEqual(inspect(cold).map(v=>[+v.events,v.values]),[[0,''],[1,'5,8,13']]);
  const warm=state('alloc');
  for(let i=0;i<64;i++) {
    const [fresh,kept]=inspect(warm,2*i);
    assert.equal(+fresh.capacity,0);
    assert.equal(+kept.capacity,4);
    assert.equal(kept.values,'');
    const [a,b]=inspect(warm,2*i+1);
    assert.equal(a.values,b.values);
    assert.equal(a.checksum,b.checksum);
    assert.equal(+b.events,0);
    assert.equal(+a.events,2*(i+1));
  }
  for (const side of inspect(warm)) {
    assert.equal(side.values,'5,8,13');
    assert.equal(+side.checksum,1658);
  }
});

test('every actor position and ordered update matches the reference scan on all ticks',()=>{
  for (const full of [0,1]) for(let tick=1;tick<=16;tick++) {
    const [scan,set]=inspect(state('active',full),tick-1);
    assert.equal(scan.order,set.order);
    assert.equal(scan.positions,set.positions);
    assert.equal(+scan.visits,128*tick);
    const ids=set.order.split(',').map(Number);
    assert.deepEqual(ids,[...ids].sort((a,b)=>a-b));
    assert.equal(ids.length,full?128:Math.min(3,tick));
    assert.equal(+set.visits,full?128*tick:tick===1?1:3*tick-3);
    if(!full && tick===16) {
      assert.equal(set.order,'19,50,81');
      assert.deepEqual(ids.map(id=>Number(set.positions.split(',')[id])),[45,31,16]);
    }
  }
});

test('logging separates formats from deliveries, including the actor 127 message',()=>{
  for(const on of [0,1]) for(const n of [0,1,128,512]) {
    const [eager,guard]=inspect(state('logs',on,512),n);
    assert.equal(+eager.formats,n);
    assert.equal(+guard.formats,on?n:0);
    for (const result of [eager,guard]) {
      assert.equal(+result.received,on?n:0);
      assert.equal(result.output,on&&n?'actor '+(n-1):'');
    }
  }
  assert.equal(inspect(state('logs',1))[1].output,'actor 127');
});

if(process.argv[2]) test('all five packaged observations agree with the pinned Unity receipt',()=>{
  const evidence=JSON.parse(readFileSync(process.argv[2],'utf8'));
  assert.equal(evidence.editor,'6000.6.7f1');
  for (const id of ids) {
    const [path,key,...observations]=lessons[id].model.source.split('\n');
    assert.equal(path,'examples/performance-cases/Verification.json');
    assert.equal(evidence.cases[key].result,'Passed');
    assert.deepEqual(observations,evidence.cases[key].observations);
  }
});

// Exercise event binding against the gallery's two-figure mount contract.
// Layout and real pointer interaction are covered separately by the gallery.
test('manual seek, restart, remount and keyboard log toggling stay local to the mounted pair',()=>{
  let rail,scenes,focused;
  const chart={after(node) {
    assert.equal(rail,undefined);
    rail=node;
    node.isConnected=true;
  },querySelectorAll:()=>scenes};
  const options={querySelectorAll:()=>[0,1].map(i=>({click:()=>mount(state('logs',i))}))};
  function node() {
    return {style:{},setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];},
      focus(){focused=this;},remove(){this.isConnected=false;rail=undefined;}};
  }
  scope.document={
    getElementById:id=>({chart,options,'runtime-playback':rail})[id],
    createElement() {
      const input=node(),output=node(),buttons=[node(),node()];
      return {...node(),input,output,buttons,querySelector:k=>({input,output})[k],querySelectorAll:()=>buttons};
    }
  };
  function mount(s) {
    scenes=Array.from(demo(s),outerHTML=>({...node(),outerHTML}));
    scope.window.qinCaseMounted(s);
  }
  for(const id of ids) {
    const s=state(id);
    mount(s);
    const old=rail;
    rail.input.value=0;
    rail.input.oninput();
    assert.equal(rail.buttons[0].disabled,true);
    assert.equal(scenes[1].outerHTML,demo({...s,runtimeStep:0})[1]);
    rail.buttons[1].onclick();
    assert.ok(rail.input.value>0);
    assert.equal(scenes[1].outerHTML,demo({...s,runtimeStep:rail.input.value})[1]);
    const next=rail.input.value;
    rail.buttons[0].onclick();
    assert.equal(rail.input.value,next-1);
    mount(s);
    old.input.oninput();
    assert.equal(old.isConnected,false);
    assert.equal(scenes[1].outerHTML,demo(s)[1]);
  }
  scenes[1].onkeydown({key:'Enter',preventDefault(){}});
  assert.equal(focused,scenes[1]);
  assert.equal(attrs(scenes[1].outerHTML).output,'actor 127');
  scenes[0].onclick();
  assert.equal(+attrs(scenes[1].outerHTML).formats,0);
  scope.window.qinCaseMounted({id:'outside'});
  assert.equal(rail,undefined);
  delete scope.document;
});

// An operator, an argument or a lone body at the start of a row continues the row above it.
function wrapped(code) {
  const rows=code.split('\n').map(row=>row.trim());
  return rows.filter((row,i)=>{
    const above=rows[i-1] ?? '';
    if(!row||!above||/^(\/\/|#|{|})/.test(row)||/=>.*,$|^_ =>/.test(row))return false;
    return /^(\?|:(?!:)|&&|\|\||\.|\+|=|\*)/.test(row)||/[(,=+&|?]$|=>$/.test(above)&&!/^(\/\/|{)/.test(above)||
      /^((else )?if|foreach|for|while)\b.*\)$|^else$/.test(above);
  });
}
test('no case breaks a statement over two rows',()=>{
  const rules=runInNewContext(read('demos/code-rules.js')+'\ncodeRules');
  const data=JSON.parse(read('demos/runtime.html').match(/<script id="samples"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const codes=[...rules.flatMap(group=>group.rules),...Object.values({...data.jobs,...data.examples}).flat()].map(row=>row.code);
  const costs=[...read('demos/code/costs.html').matchAll(/<code data-focus="[^"]+">([\s\S]*?)<\/code>/g)].map(m=>
    m[1].replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'));
  assert.equal(costs.length,10);
  // Update holds no loop and joins no string on the improved side.
  for(const [side,code] of costs.entries())if(side%2)assert.doesNotMatch(code,/void Update/);
  assert.ok(codes.length>100);
  for(const code of [...codes,...costs])assert.deepEqual(wrapped(code),[],code);
  for(const broken of ['foreach (int n in all)\n    Add(n);','Call(\n    a);','Call(a,\n    b);','x = a\n    * b;','if (a)\n    if (b) Go();'])
    assert.ok(wrapped(broken).length,broken);
});

test('rules that lower a runtime cost stay out of Code Style',()=>{
  const rules=runInNewContext(read('demos/code-rules.js')+'\ncodeRules');
  const modules=runInNewContext(read('modules.js')+'\ntopics').filter(topic=>topic.sections);
  assert.deepEqual([...modules.map(topic=>topic.id)],['runtime','style']);
  const listed=id=>modules.find(topic=>topic.id===id).sections.flatMap(([section])=>rules.find(group=>group.id===section).rules.map(rule=>rule.id));
  assert.equal(modules.flatMap(topic=>topic.sections).length,rules.length);
  assert.deepEqual([...listed('runtime')].sort(),['admission','array-property','awake','boxing','builder','burst','capacity','component','controls',
    'cooldown','countdown','ecs','find','hash','late','lazy','log-failure','log-loop','material','native','nearby','params','query','reflection',
    'renderer-material','share-load','snapshot','sort','stagger','tag','try-loop','try-parse','typed-scan','update','wait','wait-seconds']);
  assert.equal(listed('style').length,60);
  // Per-frame code holds no exception handler.
  for(const {id,code} of rules.flatMap(group=>group.rules))if(/void (?:Fixed|Late)?Update\b/.test(code))assert.doesNotMatch(code,/\bcatch\b/,id);
});

test('Job and comparison excerpts match the original source lines',()=>{
  const page=read('demos/runtime.html');
  const data=JSON.parse(page.match(/<script id="samples"[^>]*>([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(Object.keys(data.examples).sort(),[...ids].sort());
  assert.equal(Object.keys(data.jobs).length,5);
  assert.equal(data.examples.pool.length,6);
  for(const [key,steps] of Object.entries({...data.jobs,...data.examples})){
    const reader=read('demos/runtime-reader.js');
    assert.ok(reader.includes(key+': [') || reader.includes(",'"+key+"',"));
    const job=key in data.jobs;
    if(job)assert.equal(steps.length,5);
    for(const {file,line,code,focus,lines:numbers} of steps){
      assert.ok(code.includes(focus),file);
      if(!job&&!process.argv[2])continue;
      const source=job?read('../../../'+file):readFileSync(resolve(process.argv[2],'../../..',file),'utf8');
      if(!job){
        // The pinned companion wraps some statements. The page joins them and keeps every source line number.
        const flat=text=>text.replace(/\s/g,''), rows=source.split(/\r?\n/);
        assert.ok(flat(rows.slice(line-1).join('')).startsWith(flat(code)),file);
        for(const [i,row] of code.split('\n').entries())
          assert.ok(flat(row).startsWith(flat(rows[(numbers?.[i] ?? line+i)-1])),file+':'+(numbers?.[i] ?? line+i));
        continue;
      }
      const lines=source.split(/\r?\n/).slice(line-1,line-1+code.split('\n').length);
      const indent=Math.min(...lines.filter(Boolean).map(s=>s.search(/\S/)));
      assert.equal(lines.map(s=>s.slice(indent)).join('\n'),code,file);
    }
  }
});

test('every tab, rule, measured example and Job scene reads in Chinese and in English',()=>{
  const chinese=/[\u4e00-\u9fff]/, english=/^[\x20-\x7e]+$/;
  const pair=(zh,en,owner)=>{
    assert.equal(typeof zh,'string',owner);
    assert.equal(typeof en,'string',owner);
    assert.match(zh.trim(),chinese,owner);
    assert.match(en,english,owner);
    assert.equal(en,en.trim(),owner);
  };
  // A title is a short imperative phrase. A description is one or two full sentences.
  const entry=({title,why,titleEn,whyEn},owner)=>{
    pair(title,titleEn,owner);
    pair(why,whyEn,owner);
    assert.match(titleEn,/^[A-Z].{3,38}[^.]$/,owner);
    assert.match(whyEn,/^[A-Z_].{30,}\.$/,owner);
    assert.ok(whyEn.split(/\. (?=[A-Z_])/).length<=2,owner);
  };
  const rules=runInNewContext(read('demos/code-rules.js')+'\ncodeRules').flatMap(group=>group.rules);
  for(const rule of rules)entry(rule,rule.id);
  assert.equal(rules.length,96);
  const reader=read('demos/runtime-reader.js');
  const examples=[...reader.matchAll(/addExample\('\w+','(\w+)',(\[[\s\S]*?\n  \])(?:,\d+)?\);/g)].flatMap(([,id,list])=>
    runInNewContext('('+list+')').map(row=>({id,row})));
  assert.equal(examples.length,22);
  for(const {id,row:[title,why,titleEn,whyEn,...more]} of examples){
    assert.deepEqual(more,[],id);
    entry({title,why,titleEn,whyEn},id+' '+titleEn);
  }
  const scenes=Object.entries(runInNewContext('('+reader.match(/const scenes = ({[\s\S]*?\n  });/)[1]+')'));
  assert.equal(scenes.length,5);
  for(const [id,texts] of scenes){
    assert.equal(texts.length,3,id);
    for(const [zh,en,...more] of texts){
      assert.deepEqual(more,[],id);
      pair(zh,en,id);
    }
    for(const [,en] of texts.slice(1))assert.match(en,/^[A-Z].*\.$/,id);
  }
  const tabs=runInNewContext(read('modules.js')+'\ntopics').filter(topic=>topic.sections).flatMap(topic=>topic.sections);
  assert.equal(tabs.length,13);
  for(const [id,zh,en] of tabs)pair(zh,en,id);
  // The page shows both languages wherever it shows a rule.
  for(const use of ['pair(rule.title,rule.titleEn)','pair(item.title,item.titleEn)','rule.whyEn'])assert.ok(reader.includes(use),use);
});

test('each code rule has an example, a concrete check and an existing reference',()=>{
  const rules=runInNewContext(read('demos/code-rules.js')+'\ncodeRules');
  const keys=new Set();
  for(const group of rules){
    assert.ok(group.rules.length>0);
    for(const rule of group.rules){
      const {id,code,focus,title,why,check,file,line,guide,language}=rule;
      assert.ok(!keys.has(id)&&title&&why&&check&&code.includes(focus),id);
      keys.add(id);
      if(guide==='casebook')assert.match(read('../../../examples/charge-pulse/CASEBOOK.md'),/id="c13"/);
      else {
        const [doc,anchor]=guide.split('#');
        const headings=read('../../../unity-code-skill/references/'+doc).split('\n')
          .filter(row=>row.startsWith('## ')).map(row=>row.slice(3).toLowerCase().replace(/[^\w -]/g,'').replaceAll(' ','-'));
        assert.ok(headings.includes(anchor),guide);
      }
      if(!file)continue;
      const span=read('../../../'+file).split(/\r?\n/).slice(line-1,line-1+code.split('\n').length);
      if(language==='SQL')assert.ok(span[0].includes('"'+code+'"'),id);
      else {
        const indent=Math.min(...span.filter(s=>s.trim()).map(s=>s.search(/\S/)));
        assert.equal(span.map(s=>s.slice(indent)).join('\n'),code,id);
      }
    }
  }
  for(const id of ['guard','switch','own-results','one-writer','fixed','snapshot','rename','identity','conflict'])
    assert.ok(keys.has(id),id);
});
