// Offline, seekable illustrations of RuntimeCases.cs and AdjacentCostCases.cs.
// The figures below the SVGs remain the whole-run readings from the case page.
(() => {
  'use strict';
  // Keep the original case IDs and evidence while making the code examples directly discoverable.
  if (typeof document !== 'undefined' && document.currentScript?.src) {
    const current = document.body.dataset.case;
    const routes = {hud:'12',pool:'13',alloc:'14',active:'15',logs:'16'};
    const reader = new URL('runtime.html',document.currentScript.src);
    reader.searchParams.set('from',routes[current]);
    const menu = document.createElement('nav');
    menu.className = 'runtime-code';
    menu.setAttribute('aria-label','C# 写法');
    const css = document.createElement('style');
    css.textContent = `
.runtime-code{display:flex;align-items:center;flex-wrap:nowrap;gap:10px;margin:0 0 16px;font-size:14px}
.runtime-code b{font:600 14px system-ui,sans-serif;color:var(--sub);white-space:nowrap}
.runtime-code a{padding:7px 13px;white-space:nowrap;line-height:1.5;font-weight:600;border:1px solid #91d6d14d;border-radius:9px;background:#5ba39f17;color:#b8f5e9}
.runtime-code a:hover,.runtime-code a:focus-visible{color:white;background:#3e616b}
@media(max-width:500px){
 .runtime-code{justify-content:start;gap:6px;font-size:clamp(12px,3.3vw,14px);margin-bottom:12px}
 .runtime-code b{font-size:12px}
 .runtime-code a{padding:8px 7px}
}
@media(max-width:396px){
 .runtime-code b{font-size:0}
 .runtime-code b:before{content:"C#";font-size:13px}
}
@media(max-width:335px){
 .runtime-code{gap:4px}
 .runtime-code a{padding:8px 5px}
}
`;
    document.head.append(css);
    const title = document.createElement('b');
    title.textContent = 'C# 写法';
    menu.append(title);
    const entries = [['jobs','Job System'],['pool','GameObjectPool']];
    if (current !== 'pool') entries.push([current,'本例代码']);
    for (const [key, title] of entries) {
      const item = document.createElement('a');
      reader.hash = key;
      item.href = reader.href;
      item.target = '_top';
      item.textContent = title;
      menu.append(item);
    }
    document.querySelector('.method').after(menu);
  }

  const ink = '#091626', white = '#f3f9ff', muted = '#becfe4', steel = '#425675';
  const mint = '#88f2d0', gold = '#ffce7d', coral = '#ffa28c', blue = '#9ac9ff';
  const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
  const rect = (x,y,w,h,fill,r=3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const disk = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const path = (d,fill) => `<path d="${d}" fill="${fill}"/>`;
  const line = (d,c,w=2) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`;
  const label = (x,y,s,c=white,size=19,anchor='middle') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}" font-weight="650">${s}</text>`;
  const group = (x,y,body,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
  const digits = n => String(n).padStart(2,'0');
  const panel = rect(1,1,238,152,ink,13);
  const fields = obj => Object.entries(obj).map(([key,v]) => `data-${key}="${v}"`).join(' ');
  function scene(body, title, data) {
    return `<svg class="scene" viewBox="0 0 240 154" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="模拟 · ${title}" ${fields(data)}>${panel}${body}</svg>`;
  }

  // The first sync precedes frame zero. A duplicate setter is not a change.
  function ammoTrace({x, index}) {
    const changes = [];
    const sources={A:7,B:12}, steps=[];
    let bound=null, displayed=0, writes=0, syncs=0;
    function attach(source) {
      bound=source;
      displayed=sources[source];
      syncs++;
      writes++;
    }
    function set(source,value) {
      if (value===sources[source]) return;
      sources[source]=value;
      if (bound===source) { displayed=value; writes++; }
    }
    function save(frame,action,note,key=true) {
      steps.push({ammo:displayed,frame,action,note,key,writes,syncs,hidden:!bound,swapped:bound==='B'});
    }
    attach('A');
    save(0,'挂载','首次同步 7 发');
    for (let f = 0; f < 60; f++) {
      const change = x === 1 ? f === 10 : Math.floor((f+1)*x/60) !== Math.floor(f*x/60);
      const before=sources.A;
      const sameSet = !change && f === 11 && x <= 1;
      if (change || sameSet) set('A',change?13-before:before);
      if (before!==displayed) changes.push(f);
      const action = change ? '改变弹药' : sameSet ? '重复设置' : '跳至末帧';
      const note = change ? `弹药 ${before} → ${displayed}` : sameSet ? `再设 ${displayed}，事件未触发` : '弹药未变';
      save(f+1,action,`第 ${f+1} 帧 · ${note}`,change || sameSet || f===59);
    }
    if (index) {
      bound=null;
      set('A',5);
      save(60,'卸载','卸载后弹药变为 5，HUD 未写入');
      attach('A');
      save(60,'重新挂载','重挂时读取 5 发');
      attach('B');
      save(60,'切换武器','新武器同步 12 发');
      set('A',4);
      save(60,'触发旧源','旧源变为 4，当前仍为 '+displayed+' 发');
    }
    return {
      steps,
      next(t) {
        const key = steps.findIndex((s,j)=>j>t && s.key);
        return key < 0 ? 0 : key;
      },
      draw(t,right) {
        const s = steps[index && !right ? Math.min(t,60) : t];
        const poll = !index && !right, hue = right ? mint : blue;
        const writes = poll ? s.frame : s.writes;
        const weapon = s.swapped
          ? path('M1 13H10L17 6H80L89 11V24H44L36 34H16L11 43H2L9 24H1Z',hue)+
            path('M11 19H80V25H44L37 32H24V23H11Z',steel)+rect(29,0,27,5,gold,1)+rect(70,10,12,4,white)
          : path('M1 8H20L28 4H64V9H81V20H45L39 28H23L18 39H6L13 20H1Z',hue)+
            path('M3 14H64V20H44L39 26H23L18 37H9L15 20H3Z',steel)+rect(11,9,19,3,gold)+rect(72,7,6,15,white,1);
        let art = group(14,12,weapon+
          path('M24 27H39L36 33H23Z',steel)+path('M26 27H35L34 30H26Z',ink)+
          line('M11 23l7 1m-8 3 7 1m-8 3 7 1',ink,1.5)+line('M33 11H56',white,2)+
          repeat(3,j=>line('M'+(47+4*j)+' 15l-1 4',ink,1.4)))+label(168,50,s.hidden?'—':digits(s.ammo),s.hidden?muted:white,42)
          + label(213,46,'发',muted,20);
        art += repeat(12,j=>rect(13+18*j,62,15,10,!s.hidden && j<s.ammo?hue:'#25354c',2));
        art += repeat(60,j=>{
          const written = j < s.frame && (poll || changes.includes(j));
          return rect(12+(j%20)*10.9,84+Math.floor(j/20)*9,8.5,6,written?hue:j<s.frame?steel:'#203046',1);
        });
        const extra = poll ? '逐帧' : s.hidden ? '已卸载' : '同步 '+s.syncs;
        art += label(13,138,extra,poll?muted:gold,19,'start')+label(227,138,`写入 ${writes} 次`,hue,19,'end');
        return scene(art,`${s.frame} 帧，${s.hidden?'已卸载':s.ammo+' 发'}，写入 ${writes} 次`,
          {frame:s.frame, ammo:s.ammo, writes, attached:!s.hidden, source:s.swapped?'B':'A'});
      }
    };
  }

  // One ledger cell represents one creation over the entire selected run.
  // The range above the ledger shows only the current wave.
  function projectileTrace({a, b:capacity, x:waves}) {
    const slots = Array.from({length:capacity},()=>({generation:0, active:false, target:-1}));
    const steps = [];
    let hits = 0, wave = 0;
    function save(phase,action,note) {
      steps.push({phase,action,note:wave ? `第 ${wave} 波 · ${note}` : note, wave,hits,
        busy:slots.filter(s=>s.active).length, targets:slots.filter(s=>s.target>=0).length,
        generation:slots[0].generation});
    }
    function acquire(target) {
      const s = slots.find(slot=>!slot.active);
      if (!s) return false;
      s.active=true;
      s.target=target;
      s.generation++;
      return true;
    }
    function hit(slot,generation) {
      if (!slot.active || slot.generation!==generation || slot.target<0) return false;
      slot.target=-1;
      hits++;
      return true;
    }
    save('ready','预热',`已预热 ${capacity} 枚，等待发射`);
    for (wave=1; wave<=waves; wave++) {
      const previous = slots[0].generation;
      slots.forEach((_,j)=>acquire((wave-1)*capacity+j));
      save('launch',wave===1?'发射':'再发射',wave===1?'同时发射，达到峰值':`复用原槽位，第 ${wave} 代`);
      const full = !acquire(wave*capacity);
      save('full','加发一枚',full?`池满，拒绝第 ${capacity+1} 枚`:'超出上限');
      if (previous) {
        const stale = hit(slots[0],previous);
        save('stale','上波回调',stale?'误命中':'旧回调失效，保留本波目标');
      }
      slots.forEach(s=>hit(s,s.generation));
      save('hit','命中',`命中 ${capacity} 枚，目标已清空`);
      const duplicate = hit(slots[0],slots[0].generation);
      save('duplicate','重复命中',duplicate?'重复计数':'重复回调未计入命中');
      slots.forEach(s=>{ s.target=-1; s.active=false; });
      save('return','归还',`归还 ${capacity} 枚，全部空闲`);
    }
    function ledger(s,right,hue) {
      const n = right ? capacity : a, rows = right ? 1 : capacity;
      const cols = n/rows;
      const dx = Math.min(30,(right?142:214)/cols), dy = Math.min(23,54/rows);
      const scale = Math.min(dx/13,dy/15,1.6);
      return repeat(n,j=>{
        const col = j%cols, row = Math.floor(j/cols);
        const shade = right ? hue : col===s.wave-1 ? gold : col<s.wave ? hue : '#30445c';
        return group((right?115:120)+(col-(cols-1)/2)*dx,121+(row-(rows-1)/2)*dy,
          `<g class="projectile">${path('M-4 4V-2L0-7L4-2V4Z',shade)}${rect(-4,5,8,2,shade,0)}</g>`,scale);
      });
    }
    return {
      steps,
      start:steps.findLastIndex(s=>s.phase==='hit'),
      draw(t,right) {
        const s=steps[t], hue=right?mint:blue;
        const inFlight = s.targets, shots = right?capacity:s.wave*capacity;
        const impact = s.phase==='hit' || s.phase==='duplicate';
        let art = label(12,23,right?`占用 ${s.busy}/${capacity}`:`新建 ${shots}`,hue,19,'start')+
          label(227,23,'命中 '+s.hits,white,19,'end');
        art += path('M1 79L40 55L60 66L97 45L149 68L197 39L239 58V87H1Z','#152a42');
        art += line('M1 87H239','#36516d')+repeat(7,j=>line(`M${13+j*33} 82l13 -13`,'#26405b'));
        art += repeat(capacity,j=>{
          const cx=120+(j-(capacity-1)/2)*Math.min(72,212/capacity);
          const target = disk(0,0,10,steel)+disk(0,0,7,ink)+disk(0,0,4,coral);
          const spark = repeat(8,k=>`<g transform="rotate(${45*k})">${line('M0-5V-12',k%2?gold:white,2.5)}</g>`)+disk(0,0,4,white);
          const missile = path('M-4 4V-3L0-10L4-3V4Z',hue)+path('M-3 6H3L0 17Z',gold)+rect(-1,-3,2,6,white);
          return group(cx,44,impact?spark:target,capacity===8 ? .82 : 1)+
            group(cx,79,path('M-12 6L-8-3H8L12 6Z','#617c9a')+rect(-4,-8,8,10,inFlight?hue:steel,1))+
            (inFlight ? group(cx,s.phase==='launch'?62:57,missile,.8):'');
        });
        if (right) {
          const rejected=['full','stale','duplicate'].includes(s.phase);
          art+=rejected ? disk(23,121,14,coral)+line('M17 115L29 127M17 127L29 115',ink,4)
            : line('M36 119a13 13 0 1 1-8-10l-1-7m1 7-8 1',mint,2.5);
          art+=label(213,128,'×'+s.wave,gold,18);
        }
        art+=ledger(s,right,hue);
        return scene(art,`${s.note}，创建 ${shots}，命中 ${s.hits}`,
          {phase:s.phase,wave:s.wave,created:shots,hits:s.hits,active:right?s.busy:inFlight,targets:s.targets,generation:right?s.generation:1});
      }
    };
  }

  // Capacity and intermediate counts illustrate the list mechanics. The
  // ProfilerRecorder samples cover either one cold call or 64 complete filters.
  function filterTrace({index:cold}) {
    const values = [-3,2,5,0,8,13], steps = [];
    let sum=0, events=0;
    const result = [];
    for (let i=0; i<(cold?1:64); i++) {
      const threshold = cold?4:i%6;
      result.length=0;
      let room=0;
      function snapshot(scanned,action,note) {
        steps.push({i,threshold,scanned,action,note,room,events,sum,result:result.slice()});
      }
      if (!cold) events++;
      snapshot(0,i?'清空列表':'准备列表',cold?'已有空列表，初始容量为 0':`第 ${i+1} 轮 · 新建列表与清空旧列表`);
      values.forEach((v,j)=>{
        const accepted = v>threshold;
        const expand = accepted && result.length===room;
        if (expand) { room=4; events++; }
        if (accepted) { result.push(v); sum+=v; }
        if (cold) snapshot(j+1,'检查 '+v,expand?'首次写入 5，容量扩至 4 格':`${accepted?'保留':'跳过'} ${v} · 已检查 ${j+1}/6`);
      });
      if (!cold) snapshot(values.length,'执行筛选',`第 ${i+1}/64 轮 · 累计校验和 ${sum.toLocaleString('en-US')}`);
    }
    return {
      steps,
      draw(t,right) {
        const s=steps[t], idle=cold && !right, warm=right && !cold, hue=right?mint:blue;
        const room=idle?0:warm?4:s.room, entries=idle?[]:s.result;
        const events=idle || warm ? 0 : s.events;
        let art = label(12,23,idle?'未筛选':`数值 > ${s.threshold}`,white,19,'start')+
          label(228,23,idle?'对照':cold?'冷启动':warm?'复用 #1':'新建 #'+(s.i+1),hue,18,'end');
        art += repeat(6,j=>{
          const read = !idle && j<s.scanned, take=read && values[j]>s.threshold;
          const x=26+j*37.6;
          return rect(x-16,34,32,28,take?hue:read?'#1b2b43':'#273d57',5)+
            label(x,54,values[j],take?ink:read?'#9eb0c8':white,20)+
            (take?line(`M${x} 65V70L${63+38*entries.indexOf(values[j])} 82`,hue,2):'');
        });
        if (room) {
          art+=repeat(room,j=>{
            const x=63+38*j;
            return rect(x-17,85,34,29,j<entries.length?hue:steel,5)+
              (j<entries.length?label(x,106,entries[j],ink,19):rect(x-15,87,30,25,ink));
          });
        } else {
          art+=`<rect x="45" y="83" width="150" height="32" rx="6" fill="none" stroke="${steel}" stroke-width="2" stroke-dasharray="5 4"/>`;
          art+=label(120,105,idle?'空操作':'尚未扩容',muted,18);
        }
        art+=label(12,140,idle?'—':`容量 ${room}`,hue,19,'start')+
          label(228,140,`事件 ${events} 次`,events?gold:white,19,'end');
        return scene(art,`${idle?'空操作':s.note}，容量 ${room}，分配事件 ${events} 次`,
          {events,capacity:room,values:entries.join(','),checksum:idle?0:s.sum,threshold:s.threshold,round:idle?0:s.i+1});
      }
    };
  }

  // Reproduce the exact joining and retirement sequence. Both iterators
  // independently accumulate positions so an ordering error stays observable.
  function actorTrace({index:full}) {
    const ids=Array.from({length:128},(_,j)=>j);
    const active=new Set(full?ids:[]), pending=ids.map(()=>!!full);
    const positions=[ids.map(()=>0),ids.map(()=>0)];
    let visits=0;
    const steps=Array.from({length:16},(_,j)=>{
      const join=(31*j)%128, leave=j<3?-1:(j-3)*31%128;
      if (!full) {
        pending[join]=true;
        active.add(join);
        if (leave>=0) { pending[leave]=false; active.delete(leave); }
      }
      const orders=[ids.filter(id=>pending[id]),[...active].sort((a,b)=>a-b)];
      visits+=orders[1].length;
      const paths=orders.map((order,k)=>{
        order.forEach(id=>{ positions[k][id]+=j+1; });
        return {order,positions:positions[k].slice(),visits:k?visits:(j+1)*128};
      });
      const change=full?'全部在场':`加入 ${join}`+(leave>=0?`，移出 ${leave}`:'');
      return {paths,action:'下一轮',note:`第 ${j+1}/16 轮 · ${change}`,join,leave};
    });
    return {
      steps,
      draw(t,right) {
        const {order,visits,positions}=steps[t].paths[Number(right)], hue=right?mint:blue;
        const cx=id=>18+(id%16)*13.6, cy=id=>36+Math.floor(id/16)*8;
        let art=label(12,21,`第 ${t+1} 轮`,white,19,'start')+
          label(228,21,`已访问 ${visits} 次`,hue,18,'end');
        art+=repeat(128,id=>{
          const active=full || order.includes(id), fresh=!full && id===steps[t].join;
          return rect(cx(id)-5.5,cy(id)-3,11,6,fresh?gold:active?hue:right?'#1e2e44':'#567da9',1.5);
        });
        if (!full) {
          art+=line('M'+order.map(id=>cx(id)+' '+cy(id)).join('L'),hue,1.6);
          order.forEach(id=>{ art+=disk(cx(id),cy(id),4,id===steps[t].join?gold:hue); });
        }
        const pos=order.map(id=>positions[id]);
        art+=label(12,118,'顺序',muted,18,'start')+
          label(146,118,full?'0 → 1 … → 127':order.join(' → '),hue,19)+
          label(12,142,'位置',muted,18,'start')+
          label(146,142,full?`全部 ${pos[0]}`:pos.join(' · '),white,19);
        return scene(art,`${steps[t].note}，累计访问 ${visits} 次`,
          {tick:t+1,visits,order:order.join(','),positions:positions.join(',')});
      }
    };
  }

  function logTrace({index,x}) {
    const enabled=!!index;
    const steps=Array.from({length:x+1},(_,count)=>({
      action:count?'下一位':'从头模拟',
      note:count===0?'等待第一条日志':`角色 ${count-1} · ${enabled?'两侧都送达':'两侧都未送达'}`
    }));
    return {
      steps,
      draw(count,right) {
        const hue=right?mint:blue;
        const format=count>0 && (!right || enabled);
        const message=format?'actor '+(count-1):'';
        const received=enabled?count:0, formats=format?count:0;
        const badge = enabled?mint:coral;
        const toggle = y => rect(11,y,218,31,'#203249',6)+
          rect(21,y+6,36,19,badge,10)+disk(enabled?47:31,y+15.5,7,ink)+
          label(71,y+22,enabled?'允许日志':'关闭日志',badge,19,'start');
        const compose = y => rect(11,y,218,31,format?'#253e55':'#1c293b',6)+
          label(20,y+22,format?'拼接':count?'跳过':'待命',format?hue:muted,19,'start')+
          label(217,y+22,format?message:'—',white,20,'end');
        let art=toggle(right?9:49)+compose(right?49:9);
        art+=line('M38 40V48M34 44L38 48L42 44',right && !enabled?steel:hue,2);
        art+=label(12,105,`格式化 ${formats}`,hue,19,'start')+
          label(227,105,`送达 ${received}`,white,19,'end');
        art+=rect(11,113,218,32,'#142638',5)+line('M22 123l6 6-6 6m10 0h8',mint,2.5)+
          label(57,136,received?message:'无输出',received?mint:muted,19,'start');
        return scene(art,`${steps[count].note}，格式化 ${formats} 次，送达 ${received} 条`,
          {formats,received,actor:count-1,formatted:message,output:received?message:''});
      }
    };
  }

  const traces={hud:ammoTrace,pool:projectileTrace,alloc:filterTrace,active:actorTrace,logs:logTrace};
  function playback(state) {
    const trace=traces[state.id](state);
    const end=trace.steps.length-1;
    const start=Math.max(0,Math.min(end,state.runtimeStep ?? trace.start ?? end));
    function images(t) {
      return [false,true].map(right=>trace.draw(t,right));
    }
    return {trace,start,end,images};
  }
  window.qinCaseDemo = state => {
    if (!Object.hasOwn(traces,state.id)) return null;
    const run=playback(state);
    return run.images(run.start);
  };

  // Controls are owned by this mount. Replacing the rail retires all listeners.
  window.qinCaseMounted = state => {
    if (typeof document==='undefined') return;
    const chart=document.getElementById('chart');
    document.getElementById('runtime-playback')?.remove();
    if (!chart || !Object.hasOwn(traces,state.id)) return;
    const run=playback(state), {trace,start,end}=run;
    const rail=document.createElement('div');
    rail.id='runtime-playback';
    rail.innerHTML=`<style>
      #runtime-playback{padding:10px clamp(10px,3%,22px) 12px;border-top:1px solid var(--line);background:#0c1728;font-size:14px}
      #runtime-playback .rt-state{display:flex;gap:9px;align-items:baseline;line-height:1.55}
      #runtime-playback .rt-state span{color:#ffda98;white-space:nowrap}
      #runtime-playback output{color:#dfecfc;font-weight:520;overflow-wrap:anywhere}
      #runtime-playback .rt-controls{display:flex;gap:10px;align-items:center;margin-top:6px}
      #runtime-playback input{flex:1;min-width:0;width:auto;cursor:pointer;margin:0;min-height:38px;accent-color:#8de8ce}
      #runtime-playback button{min-height:40px;min-width:40px;padding:6px 9px;line-height:1.25}
      #runtime-playback button:last-child{background:#a4edd9;color:#112b32;min-width:6em}
      #runtime-playback button:disabled{opacity:.4;cursor:default}
      #runtime-playback :focus-visible{outline:2px solid #ffe0a6;outline-offset:2px}
      #runtime-playback button:enabled:hover{filter:brightness(1.13)}
    </style>
    <div class="rt-state"><span>过程模拟</span><output for="runtime-step" aria-live="polite"></output></div>
    <div class="rt-controls">
      <button type="button" aria-label="上一步" title="上一步">←</button>
      <input id="runtime-step" type="range" min="0" step="1" max="${end}" value="${start}" aria-label="拖动查看每一步">
      <button type="button"></button>
    </div>`;
    chart.after(rail);
    const [back,forward]=rail.querySelectorAll('button');
    // The pictured switch toggles the existing case option, keeping its label,
    // provenance and whole-run count in sync with both scenes.
    function bindSwitches() {
      if (state.id!=='logs') return;
      const buttons=document.getElementById('options')?.querySelectorAll('button');
      if (!buttons?.length) return;
      const selector='figure svg.scene';
      chart.querySelectorAll(selector).forEach((svg,j)=>{
        svg.style.cursor='pointer';
        svg.setAttribute('role','button');
        svg.setAttribute('tabindex','0');
        svg.setAttribute('aria-pressed',String(!!state.index));
        svg.setAttribute('aria-label',(state.index?'关闭':'开启')+'日志。'+svg.getAttribute('aria-label'));
        svg.onclick=()=>buttons[state.index?0:1].click();
        svg.onkeydown=event=>{
          if (event.key!=='Enter' && event.key!==' ') return;
          event.preventDefault();
          svg.onclick();
          chart.querySelectorAll(selector)[j]?.focus();
        };
      });
    }
    const input=rail.querySelector('input'), status=rail.querySelector('output');
    function seek(t,redraw=true) {
      if (!rail.isConnected) return;
      const note=trace.steps[t].note;
      const next=trace.next ? trace.next(t) : t===end ? 0 : t+1;
      input.value=t;
      input.setAttribute('aria-valuetext',note);
      status.textContent=note;
      back.disabled=t===0;
      back.onclick=()=>seek(Math.max(0,t-1));
      forward.textContent=next ? trace.steps[next].action : '从头模拟';
      forward.onclick=()=>seek(next);
      if (redraw) {
        const pair=run.images(t);
        chart.querySelectorAll('figure svg.scene').forEach((svg,j)=>{ svg.outerHTML=pair[j]; });
      }
      bindSwitches();
    }
    input.oninput=()=>seek(Number(input.value));
    seek(start,false);
  };
})();
