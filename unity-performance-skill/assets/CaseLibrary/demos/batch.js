// Offline illustrations. Only the fixture counters and readbacks are measurements.
(() => {
  'use strict';
  const mint = '#90f5ce', steel = '#6d839d';
  const repeat = (n, fn) => Array.from({length:n}, (_, j) => fn(j)).join('');
  const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
  const line = (d, stroke, width=2) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rect = (x,y,w,h,fill,r=3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const dot = (x,y,r,fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const label = (x,y,s,size=18,fill='#e6f4ff') => `<text x="${x}" y="${y}" text-anchor="middle" font-weight="650" font-size="${size}" fill="${fill}">${s}</text>`;
  const scene = (name, body, role='img') =>
    `<svg class="scene" viewBox="0 0 240 154" role="${role}" aria-label="${name}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

  // Keep the green actor and its material identity fixed across retirement.
  function actor(x, red, gone) {
    const tone = red ? '#ff756e' : '#52edaa', shade = red ? '#9e3146' : '#087854';
    const action = red ? (gone ? '让红色角色入场' : '移除红色角色') : '查看绿色角色材质';
    const suit = rect(-25,13,50,18,shade,5) + rect(-17,21,13,15,shade) + rect(4,21,13,15,shade) +
      rect(-19,31,15,7,tone) + rect(4,31,15,7,tone) + rect(-17,10,34,19,tone,5) +
      rect(-9,16,18,9,shade) + rect(-5,19,10,3,'#fffbc8') +
      rect(-30,-25,60,41,shade,14) + rect(-27,-28,54,39,tone,13) +
      line('M-18-21Q-16-24-9-24H4','#ffffffa0',3) + rect(-23,-18,46,24,'#112134',10) +
      shape('M-21-10Q-21-16-13-16H1L-10-1H-17Z','#425570') +
      rect(-10,-11,5,11,'#e9fdff') + rect(7,-11,5,11,'#e9fdff') +
      dot(-29,-5,4,tone) + dot(29,-5,4,tone);
    const symbol = red ? (gone ? 'M-9 0H9M0-9V9' : 'M-5-5 5 5M5-5-5 5') : 'M-5 0l4 4 7-8';
    return `<g class="binding" role="button" tabindex="0" aria-label="${action}" data-actor="${red?'red':'green'}" transform="translate(${x} 105)">
      <title>${action}</title>
      <rect class="hit" x="-48" y="-47" width="96" height="94" rx="17" fill="transparent"/>
      <ellipse cy="37" rx="35" ry="6" fill="#04132588"/>
      ${gone ? '<rect x="-31" y="-28" width="62" height="66" rx="16" fill="none" stroke="#8494aa" stroke-width="2" stroke-dasharray="5 5"/>' : suit}
      <g transform="translate(${gone?'0 4':'31 -27'})">${dot(0,0,gone?17:12,gone?'#b7c9de':tone)}${line(symbol,'#132033',3)}</g>
    </g>`;
  }

  function tint({index}, shared) {
    const link = (x, target) => line(`M${x} 73V65Q${x} 57 ${(target+x)/2} 57T${target} 49V41`,shared?mint:'#92bfff',3);
    const material = (x, name) => `<g data-material="${name}" transform="translate(${x} 26)">
      ${rect(-41,-20,82,40,'#061928',11)}${rect(-39,-18,78,36,shared?'#265b58':'#344b78',10)}
      ${dot(-21,0,11,'#afcadf')}${dot(-23,-2,8,'#e5f4ff')}${dot(-26,-4,3,'#ffffff')}${label(13,7,name,21)}
    </g>`;
    const links = (index ? '' : link(58, shared?120:58)) + link(182, shared?120:182);
    const bindings = shared ? material(120,'M') : (index?'':material(58,'M1'))+material(182,'M2');
    return scene((shared?'共享材质':'逐个克隆估算')+(index?'，红色已退场':'，两个角色'),
      links + bindings + actor(58,true,!!index) + actor(182,false,false),'group');
  }

  // Sample ImpactLayers.shader at pixel centers. Test overlap before quantizing for display.
  // The 16-center layout is an illustration, never a captured second run.
  const samples = new Map();
  function layerPreview(count, layer) {
    const key = count+'-'+layer;
    if (samples.has(key)) return samples.get(key);
    const centers = Array.from({length:count}, (_,i) => {
      const theta = i*Math.PI*2/count;
      return [.5+.08*Math.cos(theta), .5+.08*Math.sin(theta)];
    });
    let overlap = 0;
    const paints = new Map();
    const channel = v => Math.round(Math.sqrt(Math.min(1,v))*15).toString(16);
    for (let y=0; y<96; y++) for (let x=0; x<96; x++) {
      let core=0, ring=0;
      for (const [u,v] of centers) {
        const r = Math.hypot((x+.5)/96-u,(y+.5)/96-v);
        core += .15*Math.max(0,1-5*r);
        ring += .3*Math.max(0,1-20*Math.abs(r-.19));
      }
      if (!core && !ring) continue;
      const both = core>.15 && ring>.3;
      if (both) overlap++;
      const color = layer==='overlap' ? (both?'#fff390':'#293751') :
        '#' + channel(layer==='ring'?0:core) + channel(layer==='core'?0:ring) + '0';
      if (color==='#000') continue;
      paints.set(color,(paints.get(color)||'')+`M${x} ${y}h1v1h-1Z`);
    }
    const pixels = Array.from(paints, ([color,d])=>shape(d,color)).join('');
    const preview = {pixels,overlap};
    samples.set(key,preview);
    return preview;
  }

  function passes({a,b}, combined, layer='both') {
    const {pixels,overlap} = layerPreview(b,layer);
    const core = layer==='ring' ? steel : '#ff6c67', ring = layer==='core' ? steel : '#62ed98';
    const chip = (y,text,color) => rect(6,y-16,57,32,'#071523',7)+label(34,y+7,text,20,color);
    const arrow = (y,end) => line(`M64 ${y}H74L87 ${end}H96m-4-4 4 4-4 4`,steel,2);
    const path = combined ? chip(64,'R+G',mint)+arrow(64,64) :
      chip(36,'R',core)+chip(92,'G',ring)+arrow(36,55)+arrow(92,73);
    const slot = 224/b;
    const commands = repeat(b, j=>{
      const x = 8+j*slot;
      return combined ? rect(x,135,slot-3,11,mint,2) :
        rect(x,135,slot/2-2,11,core,1)+rect(x+slot/2-1,135,slot/2-2,11,ring,1);
    });
    return scene((combined?'合并':'分开')+'绘制，完整效果提交 '+(combined?b:a)+' 次',
      path+rect(102,2,125,125,'#060e18',12)+
      `<g data-layer="${layer}" data-overlap="${overlap}" transform="translate(73 -27) scale(1.9)" shape-rendering="crispEdges">${pixels}</g>`+
      `<g class="submissions">${commands}</g>`);
  }

  function bindActors({index}) {
    const chart = document.getElementById('chart');
    function select(actor, side) {
      if (actor==='red') {
        document.querySelectorAll('#options button')[index?0:1].click();
        chart.children[side].querySelector('[data-actor="red"]').focus({preventScroll:true});
        return;
      }
      chart.classList.toggle('inspect');
      document.getElementById('note').textContent = chart.classList.contains('inspect') ?
        '绿色角色 B 始终引用共享材质 M。左图的 M2 为克隆估算。' : model.items[index][3];
    }
    chart.classList.remove('inspect');
    [...chart.children].forEach((panel, side) => {
      panel.querySelectorAll('[data-actor]').forEach(node => {
        node.onclick = () => select(node.dataset.actor,side);
        node.onkeydown = event => {
          if (['Enter',' '].includes(event.key)) {
            event.preventDefault();
            node.onclick();
          }
        };
      });
    });
  }

  function bindLayers(state) {
    const chart = document.getElementById('chart'), note = document.getElementById('note');
    const bar = document.createElement('div');
    bar.className='layers';
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','光层演算');
    const choices = [['core','光核'],['ring','光环'],['both','合成'],['overlap','重叠区']];
    const reports = {
      core:'红通道保存光核亮度。左图单独提交，右图与光环共用半径。',
      ring:'绿通道保存光环亮度。合并后仍按原半径计算亮度。',
      both:state.index ? '16 个命中点均为演算，提交次数按每个 2 次与 1 次推算。' :
        '两种绘制结果对照了 836 个重叠像素。下方短条表示完整提交。',
      overlap:'亮区满足 R > 0.15 且 G > 0.30，按混合后的亮度筛选。'
    };
    function show(layer) {
      [...bar.querySelectorAll('button')].forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.layer===layer)));
      [...chart.children].forEach((panel,side) => {
        const current=panel.querySelector('svg.scene');
        if (current.querySelector('[data-layer]').dataset.layer!==layer) current.outerHTML=passes(state,side,layer);
      });
      const count=layerPreview(state.b,layer).overlap;
      note.textContent=(layer==='overlap'?(state.index?'演算 ':'实测 ') + count + ' px · ':'')+reports[layer];
    }
    const caption=document.createElement('span');
    caption.textContent='图示演算';
    bar.append(caption);
    for (const [key,name] of choices) {
      const button=document.createElement('button');
      button.textContent=name;
      button.dataset.layer=key;
      button.onclick=()=>show(key);
      bar.append(button);
    }
    note.before(bar);
    show('both');
    return () => bar.remove();
  }

  // PanelGrid uses HSV(0.43 + i/115, 0.72, 0.98). Emit explicit channels for offline SVG readers.
  function iconColor(i) {
    const h=6*(.43+i/115);
    const channel = k => {
      const v=(h+k)%6;
      const amount=Math.max(0,Math.min(1,v,4-v));
      return Math.round(255*.98*(1-.72*amount)).toString(16).padStart(2,'0');
    };
    return '#'+channel(5)+channel(3)+channel(1);
  }

  // These diagrams accompany the unmodified native image wipe.
  function capture({id,index,layout}, packed) {
    if (id==='sprites') {
      const page = index ? 'ordinary' : 'tuned';
      const board = layout ? '../../demos/batch/current-selected.webp' : 'before.webp';
      const image = packed ? `<image href="../../demos/batch/${page}-page.webp" x="0" y="17" width="240" height="120"/>` :
        `<svg x="2" y="10" width="236" height="134" viewBox="70 72 380 216"><image href="${board}" width="1280" height="720"/></svg>`;
      return scene(packed?'实际纹理页':'原始面板局部',image);
    }
    if (id==='canvas') {
      const atlas = packed ? rect(44,1,152,152,'#0b1623',1) : '';
      const icons = repeat(24, i=>{
        const x = packed ? 44+(4+(i%7)*72+32)*152/512 : 25+i%6*38;
        const y = packed ? 153-(4+Math.floor(i/7)*72+32)*152/512 : 22+Math.floor(i/6)*37;
        const r = packed ? 9 : 14;
        return dot(x,y,r,iconColor(i))+dot(x,y,r*Math.sqrt(45+(i%6)*46)/30,'white');
      });
      return scene(packed?'临时页排布示意':'画面中的 24 个图标',atlas+icons);
    }
    const grid=repeat(35,i=>{
      const x=6+i%7*33, y=6+Math.floor(i/7)*29;
      return (packed?'':rect(x,y,29,26,'#425c7e')) + `<g transform="translate(${x+14} ${y+13})">
        ${shape('M-10-6 0-10 10-6 10 6 0 11-10 6Z','#4ba8cc')}${shape('M-10-6 0-10 10-6 0-2Z','#90dfed')}
        ${shape('M0-2 10-6 10 6 0 11Z','#157898')}</g>`;
    });
    return scene(packed?'一组静态网格示意':'逐个提交示意',(packed?rect(3,3,234,148,'#23565b',8):'')+grid);
  }

  window.qinCaseDemo = state => [false,true].map(right=>{
    if (state.nativeViews) {
      const view = state.nativeViews[+right];
      const count = right ? state.b : state.a;
      // Keep captured pixels intact. Each tick below them represents one measured draw call.
      const w=232/Math.max(state.a,state.b);
      const ticks=repeat(count,j=>rect(4+j*w,141,w-1.8,8,right?mint:'#9cc3ff',1));
      // The source image is 800 by 450. Mark pixel centers in its 240 by 135 display area.
      const marks=state.points ? '<g class="pixel-locations">'+state.points.map(([x,y])=>
        dot((x+.5)*.3,(y+.5)*.3,2.8,'none')).join('')+'</g>' : '';
      return scene(state.choice+' · '+count+' 次提交',
        '<image width="240" height="135" href="../../demos/batch/course/'+view.image+'"/>'+ticks+marks);
    }
    if (state.id==='tint') return tint(state,right);
    if (state.id==='passes') return passes(state,right);
    return capture(state,right);
  });
  // Every lesson starts with an action the viewer can try in this particular scene.
  const trials = {
    frustum:'从正面转到画面边缘，再试「中心误判」。留意最后露在画面里的那截路障。',
    occlusion:'隔着墙看一次，再绕过墙。墙后的路障什么时候才需要画？',
    cameras:'关掉小地图，再把路障的显示距离从 8 米缩到 1.5 米。注意近处会不会撞上看不见的东西。',
    instances:'把终点的路桩从 24 根减到 1 根，看看把位置一次传给显卡还能省几次绘制。',
    combine:'先合并一条车道的路障，再把两旁的车道也合进来。对照两边的三角形数量。',
    lod:'把六块挡板换成一块。切到侧面，点「标出差异」检查接缝。',
    masks:'切到「滑动后」看背包栏，再切换到圆角窗口。观察四个角有没有露出不该显示的图标。',
    tint:'给两个角色穿上不同颜色的衣服。移除红色角色，检查绿色角色用的材质有没有变。',
    sorting:'把同贴图的精灵排到一起。切换「错误重排」和「保留遮挡」，看左下角的宝石。',
    tiles:'先合并两种地砖的贴图，再试试只换绘制模式。把格子放大到 50 像素检查接缝。',
    passes:'分别看红色光核和绿色光环，再看它们重叠的地方。合成一次绘制后，亮度还能对上吗？',
    casters:'把路障移到画面外。看跑道右边，路障的影子还在不在？',
    blit:'平时不用闪红，受击时才需要。切到「受击中」，看一直跳过这一步会丢掉什么。'
  };

  function showTrial({id, index, nativeViews}) {
    const chart=document.getElementById('chart'), note=document.getElementById('note');
    const steps=document.getElementById('diagram');
    if (!chart.parentNode.contains(note)) {
      const trial=document.createElement('p');
      trial.className='trial';
      trial.textContent=trials[id];
      document.getElementById('options').before(trial);
      // Keep the measured pictures on top. Only the lower strip is a schematic.
      chart.after(steps, note);
      document.querySelector('#more > summary').textContent='验证方法与数据来源';
      note.setAttribute('aria-live','polite');
    }
    if (nativeViews) {
      const pixels=model.items[index][8];
      steps.toggleAttribute('data-warn',pixels>0);
      const match=document.createElement('strong');
      match.textContent=pixels ? pixels.toLocaleString('en-US')+' 像素不同' : '画面一致';
      note.prepend(match);
    }
  }

  window.qinCaseMounted = state => {
    showTrial(state);
    if (state.points?.length) {
      const chart=document.getElementById('chart'), locate=document.createElement('button');
      locate.className='locate';
      locate.textContent='标出差异';
      locate.setAttribute('aria-pressed','false');
      locate.onclick=()=>locate.setAttribute('aria-pressed',String(chart.classList.toggle('locating')));
      document.getElementById('note').append(locate);
      return ()=>{chart.classList.remove('locating'); locate.remove();};
    }
    if (state.id==='tint') return bindActors(state);
    if (state.id==='passes') return bindLayers(state);
  };
})();
