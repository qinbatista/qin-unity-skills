// All display statistics use the captured intervals, including stalls and waiting.
const frameStats = (() => {
  function read(text) {
    const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    const names = lines.shift().split(',').map(name=>name.trim());
    if (!names.includes('frame') || !names.includes('frame_ms') || new Set(names).size !== names.length ||
        !lines.length || lines.length > 120000) throw Error('请导入含 frame、frame_ms 的逐帧 CSV，最多 12 万帧。');
    let last = -1;
    const fields=['frame','frame_ms','physics_ms','gc_pause_ms','gc_alloc_bytes','gc_collections','checkpoint',
      'live_objects','managed_used_bytes','run','grains','target','tier','thermal','power','memory','awake'];
    const keep = fields.map(key=>[key,names.indexOf(key)]).filter(([,i])=>i>=0);
    return lines.map((line,row)=>{
      const values = line.split(','), data={};
      const fail = ()=>{throw Error('第 '+(row+2)+' 行数据无效，请检查列数、数值和帧序。')};
      if (names.length!==values.length) fail();
      for(const [key,i] of keep) {
        const value=values[i].trim();
        if(!value) continue;
        const x=Number(value);
        if(!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(x) ||
           x<(key==='target'?-1:0) || (!key.endsWith('_ms')&&!Number.isSafeInteger(x)) ||
           (key==='checkpoint' && x>1)) fail();
        data[key]=x;
      }
      if(!(data.frame>last) || !(data.frame_ms>0)) fail();
      last=data.frame;
      return data;
    });
  }
  function summary(rows,fps){
    if (!(fps>0 && fps<=1000) || !rows.length) throw Error('请输入 1 到 1000 之间的有效帧率。');
    const times=rows.map(r=>r.frame_ms).sort((a,b)=>a-b);
    const cost=rows.map(r=>r.physics_ms).filter(Number.isFinite).sort((a,b)=>a-b);
    const n=times.length, budget=1000/fps;
    const rank=(xs,q)=>xs[Math.ceil(xs.length*q)-1];
    const max=rows.reduce((a,b)=>a.frame_ms>=b.frame_ms?a:b);
    const missed=rows.filter(r=>r.frame_ms>budget), long=rows.filter(r=>r.frame_ms>1.2*budget);
    const pct=group=>{
      const observed=group.filter(r=>Number.isFinite(r.gc_pause_ms));
      return observed.length ? observed.filter(r=>r.gc_pause_ms>0).length+'/'+observed.length : '未知';
    };
    return {n,rate:1000*n/times.reduce((s,v)=>s+v,0),budget,p95:rank(times,.95),p99:rank(times,.99),
      cost:rank(cost,.95),missed:missed.length,long:long.length,max,gc:pct(missed),base:pct(rows.filter(r=>r.frame_ms<=budget))};
  }
  return {read,summary};
})();

function showTrace(raw) {
  const get=id=>document.getElementById(id), heat=document.body.dataset.trace==='heat';
  const data=frameStats.read(raw);
  const groups=Array.from({length:8},(_,i)=>data.filter(r=>r.run===i));
  const before=groups[0],after=groups[1],a=frameStats.summary(before,60),b=frameStats.summary(after,60);
  const fixed=x=>x.toFixed(2);
  const rows=values=>values.map(([key,value])=>'<div><dt>'+key+'</dt><dd>'+value+'</dd></div>').join('');
  const src=URL.createObjectURL(new Blob([raw],{type:'text/csv'}));
  get('csv').href=src;
  window.addEventListener('pagehide',event=>{if(!event.persisted) URL.revokeObjectURL(src)});
  get('art').innerHTML=goldCreek('preload');
  const plot=get('plot'),next=get('next');
  function report(phone,action,finding,values,scope){
    get('phone').textContent=phone;
    get('action').textContent=action;
    get('finding').textContent=finding;
    // A measured pair reads as one card. A record without a pair stays a list.
    if(values.every(row=>row.length>2))costPicker(get('metrics'),'对比指标',values);
    else get('metrics').innerHTML='<dl>'+rows(values)+'</dl>';
    get('scope').textContent=scope;
  }
  function costRow(first,last,unit){
    const before=Number(fixed(first)),after=Number(fixed(last));
    const change=costChange(before,after,unit);
    return before+' → '+after+' '+unit+'<small class="trace-delta" data-direction="'+change.direction+'">'+change.text+'</small>';
  }
  function comparison(){
    report('iPhone Air · 实测','淘金盘 · 300 粒',
      '没有控制器接管时锁在 30 帧。恢复原组件后，目标回到 60，物理耗时没有变。',
      [['帧间隔 P95',...[a.p95,b.p95].map(v=>Number(fixed(v))),'ms',['未接管','恢复后']],
      ['物理步 P95',...[a.cost,b.cost].map(v=>Number(fixed(v))),'ms',['未接管','恢复后']],
      ['超过 20 ms',a.long,b.long,'帧',['未接管','恢复后']]],
      '独立 Unity 6000.7.0f1 测试场景，iOS 27.3，IL2CPP。三次独立启动均复现。图示第一次，主动停用控制器，再恢复同一实例。每组 300 粒加 12 颗矿石，预热 60 步，各测 '+a.n+' 帧。按总帧数除以总秒数计算 Update 频率，含等待，不等于屏幕呈现率。P95 取排序后第 ⌈0.95 × 样本数⌉ 项。');
    const fps=costChange(Number(a.rate.toFixed(1)),Number(b.rate.toFixed(1)),'FPS');
    plot.innerHTML='<div class="series"><span>优化前 <b class="warm">'+a.rate.toFixed(1)+' FPS</b></span>'+
      '<span>优化后 <b class="cool">'+b.rate.toFixed(1)+' FPS</b></span>'+
      '<span class="rate" data-direction="'+fps.direction+'">'+fps.text+'</span></div>'+
      '<div class="graph"><div class="scale" id="scale"></div><canvas aria-label="同一步骤的两组实测帧间隔"></canvas></div>'+
      '<div class="readout"><span id="step"></span><output id="point"></output></div>'+
      '<input type="range" aria-label="逐帧对照" id="seek" min="1" max="'+a.n+'" value="1">';
    const seek=get('seek'), canvas=plot.querySelector('canvas');
    const peak=Math.max(a.max.frame_ms,b.max.frame_ms);
    const top=Math.max(40, Math.ceil(peak/10)*10);
    get('scale').innerHTML='<span>'+top+' ms</span><span>'+top/2+'</span><span>0</span>';
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight,ratio=window.devicePixelRatio||1;
      if (!w || !h) return;
      canvas.width=w*ratio; canvas.height=h*ratio;
      const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
      const x=i=>5+i*(w-10)/(a.n-1), y=t=>h-1-t*(h-2)/top;
      function line(points,color,width=1){
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
        for(const p of points)ctx.lineTo(...p);
        ctx.stroke();
      }
      for (const t of [0,top*.25,top*.5,top*.75,top])line([[0,y(t)],[w,y(t)]],'#38485d');
      const idx=seek.value-1;
      line([[x(idx),0],[x(idx),h]],'#e2ecff99');
      for (const [series,color] of [[before,'#ffca95'],[after,'#a2ead3']]) {
        line(series.map((s,i)=>[x(i),y(s.frame_ms)]),color,2);
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(idx),y(series[idx].frame_ms),4,0,Math.PI*2);ctx.fill();
      }
      get('step').textContent='第 '+(idx+1)+' / '+a.n+' 步';
      get('point').innerHTML=costRow(before[idx].frame_ms,after[idx].frame_ms,'ms');
      seek.setAttribute('aria-valuetext',get('step').textContent+'，'+get('point').innerText);
    }
    seek.oninput=draw;
    const scrub=e=>{seek.value=1+Math.round((e.offsetX-5)/(canvas.clientWidth-10)*(a.n-1));draw()};
    canvas.onpointerdown=scrub;
    canvas.onpointermove=e=>{if(e.buttons===1)scrub(e)};
    new ResizeObserver(draw).observe(canvas); draw();
  }
  function heating(){
    report('iPhone 13 mini · 历史','淘金热 · 洗沙',
      '连续转盘六分钟。300 粒两轮都正常，325 粒有一轮在第 196 秒升到轻度。',
      [['300 粒 · 两轮','43,198 帧'],['间隔 ≥ 25 ms','8 帧 · '+(8/43198*100).toFixed(3)+'%'],
      ['488 粒 · 另一次长测','306 秒到严重']],
      '淘金热历史真机记录，iOS 27.2，Debug，PhysicsCore2D 三个工作线程，全屏，目标 60 FPS，省电关闭，另有 12 个动态物体。轻度与严重是系统状态。不同轮次不能拼成一条升温曲线。300 粒只在这组测试中两轮通过，不能当成通用上限。');
    const bar=(count,t,label,cls,second)=>'<div class="bar"><span>'+count+' 粒</span>'+
      '<div class="track '+cls+'"><i style="width:'+100*t/360+'%"></i>'+
      (second?'<em style="left:'+100*t/360+'%;width:'+100*(second-t)/360+'%"></em>':'')+
      '</div><strong class="'+cls+'">'+label+'</strong></div>';
    plot.innerHTML='<div class="head"><h3>记录到热状态的时间</h3><small>每格 180 秒</small></div>'+
      '<div class="timeline">'+bar(300,360,'正常 360 s','cool')+bar(325,196,'轻度 196 s','warm')+
      bar(350,275,'轻度 275–334 s','warm',334)+bar(488,306,'严重 306 s','hot')+'</div>'+
      '<small>350 粒两轮都升到轻度。斜线标出两次出现时间的差距。</small>';
    const samples=groups.slice(2);
    const heavy=samples.filter(g=>g[0].grains===488);
    const light=samples.filter(g=>g[0].grains===300);
    const x=frameStats.summary(heavy.flat(),60),y=frameStats.summary(light.flat(),60);
    const avg=(v)=>v.toFixed(2);
    const grains=costChange(heavy[0][0].grains,light[0][0].grains,'粒');
    const signal=[...new Set(data.map(s=>['正常','轻度','严重','危急'][s.thermal]))].join('、');
    next.className='pair load';
    next.innerHTML='<figure class="padded"><div class="head"><h2>下一盘减少沙粒</h2><small>iPhone Air · 本次实测</small></div>'+
      '<table><thead><tr><th>每盘粒数</th><th>物理 P95</th><th>帧间隔 P99</th><th>超 20 ms</th></tr></thead><tbody>'+
      [x,y].map((m,i)=>'<tr><th class="'+(i?'cool':'warm')+'">'+(i?'优化后<br>300':'优化前<br>488')+' 粒</th><td>'+avg(m.cost)+' ms</td><td>'+avg(m.p99)+' ms</td><td>'+m.long+' 帧</td></tr>').join('')+
      '</tbody></table><p>首次启动交替跑三组，每档 '+x.n+' 帧。两档都保留 12 颗矿石。</p>'+
      '<details><summary>逐轮复查</summary><div><table><thead><tr><th>轮次</th><th>粒数</th><th>物理 P95</th><th>帧间隔 P99</th></tr></thead><tbody>'+
      samples.map((s,i)=>{const v=frameStats.summary(s,60);return '<tr><td>'+(i+1)+'</td><td>'+s[0].grains+'</td><td>'+avg(v.cost)+' ms</td><td>'+avg(v.p99)+' ms</td></tr>'}).join('')+
      '</tbody></table>Unity 6000.7.0f1 · iOS 27.3 · IL2CPP。系统热状态为'+signal+'，省电关闭。每轮先预热 60 步。每帧旋转重力，手动推进一次 1/60 秒的 Physics2D，只计 Simulate 调用，帧间隔含等待。另两次启动的物理 P95 分别为 '+costRow(5.35,3.95,'ms')+costRow(5.21,3.88,'ms')+'</div></details></figure>'+
      '<aside><h2>'+grains.verb+' '+grains.amount+'后的变化</h2><div id="load"></div>'+
      '<p>两档都约 60 帧，减少沙粒没有减少超时帧。</p>'+
      '<p class="decision">这是独立 Physics2D 短测。它验证负载变化，无法证明原游戏的长期温升改善。</p></aside>';
    const sizes=[heavy[0][0].grains+' 粒',light[0][0].grains+' 粒'];
    costPicker(get('load'),'对比指标',[['物理 P95',Number(avg(x.cost)),Number(avg(y.cost)),'ms',sizes],
      ['帧间隔 P99',Number(avg(x.p99)),Number(avg(y.p99)),'ms',sizes],['超过 20 ms',x.long,y.long,'帧',sizes]]);
  }

  function importTrace(){
    next.innerHTML='<figure class="padded"><div class="head"><h2>检查自己的掉帧记录</h2><small>本地计算 · 文件不上传</small></div>'+
      '<div class="tools"><label>目标 FPS <input type="number" value="60" min="1" max="1000" id="fps" step="any"></label>'+
      '<label class="choose">导入逐帧 CSV<input id="file" type="file" accept=".csv,text/csv" aria-label="导入逐帧 CSV"></label>'+
      '<button id="example">用恢复后的实测帧</button></div><div id="result" role="status"></div>'+
      '<details><summary>采集方法和字段</summary><div>用下方模板在预热后录制一段固定档位的 Update。必填递增帧号 frame 和间隔 frame_ms。可选 gc_pause_ms 为实测停顿，gc_alloc_bytes 为分配量。只读同设备的数字表，最多 12 万帧。按 run 分开计算，每轮固定档位和负载。</div></details></figure>';
    const file=get('file'),fps=get('fps'),result=get('result');
    let current=null, version=0;
    const error=message=>{result.textContent=message};
    function calculate(){
      if(!current)return;
      const hz=fps.valueAsNumber;
      if(!fps.validity.valid||!(hz>=1))return error('请输入有效帧率。');
      if (current.length>1) {
        result.innerHTML='<p>共 '+current.length+' 轮，统一按 '+fixed(1000/hz)+' ms 预算核对。耗时单位为毫秒。</p>'+
          '<table><thead><tr><th>轮次</th><th>更新 / 秒</th><th>P95</th><th>P99</th><th>超预算 / 总帧</th></tr></thead><tbody>'+
          current.map(group=>{
            const m=frameStats.summary(group,hz);
            const label=group[0].run+(group[0].grains==null?'':'<br>'+group[0].grains+' 粒');
            return '<tr><th>'+label+'</th><td>'+fixed(m.rate)+'</td><td>'+fixed(m.p95)+'</td><td>'+fixed(m.p99)+'</td><td>'+m.missed+' / '+m.n+'</td></tr>';
          }).join('')+'</tbody></table><p>每轮分别统计。要查最慢帧和 GC 停顿，单独导入该轮。</p>';
        return;
      }
      const m=frameStats.summary(current[0],hz);
      const gcKnown=m.gc!=='未知';
      const advice=m.missed===0?'这段没有超预算，换到卡顿发生时再录。':
        gcKnown?'对比两组停顿比例，再到 Timeline 查最慢帧的主线程。':'没有超预算帧的 GC 停顿证据，先对齐最慢帧的 CPU、GPU 和等待时间。';
      result.innerHTML='<dl>'+rows([['样本 / 预算',m.n+' 帧 / '+fixed(m.budget)+' ms'],
        ['P95 / P99',fixed(m.p95)+' / '+fixed(m.p99)+' ms'],
        ['最慢帧','#'+m.max.frame+' · '+fixed(m.max.frame_ms)+' ms'],
        ['超预算 / 超过预算的 120%',m.missed+' / '+m.long+' 帧'],
        ['有 GC 停顿的帧 · 超预算 / 预算内',m.gc+' ／ '+m.base]])+'</dl><p>'+advice+'</p>';
    }
    file.onchange=async()=>{
      const selected=file.files[0],token=++version;
      current=null;result.textContent='';
      if(!selected)return;
      if(selected.size>16*1024*1024)return error('请截取小于 16 MiB 的同档位记录。');
      try{
        const text=await selected.text();
        if(token!==version)return;
        const sample=frameStats.read(text);
        const batches=new Map();
        for(const row of sample) {
          if(!batches.has(row.run)) batches.set(row.run,[]);
          const batch=batches.get(row.run);
          if(batch.length && ['target','tier','grains'].some(k=>batch[0][k]!==row[k]))
            throw Error('同一轮内有不同档位或负载，请分轮录制。');
          batch.push(row);
        }
        if(batches.size>128 || (batches.size>1 && batches.has(undefined)))
          throw Error('请检查 run 列，单个文件最多 128 轮，每帧都要有轮次。');
        current=Array.from(batches.values());calculate();
      }catch(e){error(e.message)}
    };
    fps.oninput=calculate;
    get('example').onclick=()=>{version++;file.value='';current=[after];fps.value=60;calculate()};
  }
  const cases=heat?[
    ['刚进河谷就固定 30 帧','先核对目标、当前档位、省电开关和热状态。','目标 −1 且无有效档位，才恢复原控制器。若主动限到 30，查选档原因。'],
    ['温度升了，帧数还没掉','淘金热把轻度升温单独记录。高温、缺内存和省电是不同信号。','持续高压 3 秒才逐档保护。30 帧稳定 8 秒后试回 60，短期再掉档时延长等待，最多 60 秒。'],
    ['内存警告后长时间锁帧','淘金热在 iOS 可操作的 60 / 30 档，还会检查进程可分配余量。','原游戏用 320 MiB 覆盖返营地峰值。其他游戏按自己的转场峰值定，不能照搬。'],
    ['降档后当前一盘突然少沙','按下淘金时已确定本盘数量。换场和恢复试探都不能改掉本盘。','只调整下一次已获准减少的工作量。复测产出、奖励、手感和实际同屏数量。']
  ]:[
    ['一开局就锁在 30 帧','核对目标帧率、实际刷新率、档位和省电状态。','已有 30 帧目标就查谁设的。不要再写一个每帧抢设 60 的脚本。'],
    ['第一次下河卡一下','对比冷进和第二次进入。按帧号找资源读取、解压、着色器或场景激活。','只预取已确认阻塞的依赖，分批实例化。重测首次可操作时间和内存峰值。'],
    ['每隔几秒卡一次','对齐分配堆栈、回收停顿和主线程。对比慢帧与正常帧各自的停顿比例。','复用确认高频分配的集合。用相同操作重测 P99，分配减少不能单独证明卡顿消失。'],
    ['沙粒越多越慢','分开统计每帧物理步数、单步耗时和活跃刚体。慢帧后可能连续补步。','先减少无效碰撞对，核对漏碰与奖励。单步变快后复查整帧，保留原固定步长。'],
    ['开灯或满屏特效时掉帧','固定镜头，只改一次渲染分辨率。对齐 GPU 时间、透明叠绘和 CPU 等待。','GPU 同步变快时再查全屏通道与叠绘。CPU 等待呈现不能当成脚本耗时。'],
    ['背包越开越慢','预热后开关三轮。在同一清理点看存活对象、句柄和回调数。','用快照追到引用者，解除订阅或释放句柄。池容量稳定时别只凭预留内存判泄漏。'],
    ['玩几分钟才慢','同设备对齐系统热状态、低电量模式和主动降档时间。','先复测同一负载。高温保护与负载优化分别验收，下一盘再试减量。']
  ];
  if (heat)heating();else{comparison();importTrace()}
  // The symptom list is a reference. It opens on request so the measured pair leads.
  get('pitfalls').innerHTML='<details><summary>'+(heat?'淘金热的保护规则':'按症状排查')+' · '+cases.length+' 条</summary>'+
    cases.map(([title,where,action])=>'<article class="row"><div><h3>'+title+'</h3><p>'+where+'</p></div><p>'+action+'</p></article>').join('')+'</details>';
}
if (typeof document!=='undefined') showTrace(panCsv);
