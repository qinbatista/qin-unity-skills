// The pinned snippets stay embedded so the guide works from a local file.
(() => {
  'use strict';
  const runtimeSources = JSON.parse(document.getElementById('samples').textContent);
  const scenes = {
    FireballVolley: ["五连火球","火球每步最多飞完剩余射程。","火球射程归零时隐藏特效。"],
    EnemyChase: ["敌人追击","敌人向玩家靠近，保持自己的 Z 坐标。","用 IsChasing 切换追击动画。"],
    CoinMagnet: ["金币吸附","吸附范围内的未收集金币。","按收集状态切换显示。"],
    PlatformPatrol: ["平台巡逻","平台到达端点后等待、折返。","停在端点时切换动画。"],
    CompanionFormation: ["伙伴编队","根据领队的位置和朝向计算跟随点。","用 IsFollowing 切换跟随动画。"]
  };
  const el = id => document.getElementById(id);
  const node = (tag, text, cls) => {
    const item = document.createElement(tag);
    item.textContent = text;
    if (cls) item.className = cls;
    return item;
  };
  const syntax = /"(?:[^"\\]|\\.)*"|\b(?:public|private|static|int|bool|if|else|foreach|for|in|new|void|return|var|float[234]?|half[234]?|dot|abs|length|lerp|smoothstep|saturate|struct|switch|break|case|true|false|using|finally|null|ref|event|delegate|async|await|throw|class|sealed|catch|try|def|with|as|raise|string|readonly|const|override|out|protected|this|base|double|enum)\b|\b[A-Z]\w*|\b\d+(?:\.\d+)?f?\b/g;
  function showLine(text, number, focus) {
    const row = node('span','',text.includes(focus) ? 'line target' : 'line');
    row.dataset.n = number;
    let index = 0;
    for (const match of text.matchAll(syntax)) {
      const value = match[0];
      const token = value[0] === '"' ? 'string' : /^\d/.test(value) ? 'number' : /^[A-Z]/.test(value) ? 'name' : 'keyword';
      row.append(text.slice(index,match.index),node('span',value,token));
      index = match.index + value.length;
    }
    row.append(text.slice(index));
    return row;
  }
  // The same numbered comparisons keep their own deep links and measurements.
  const groups = [...codeRules, {id:'jobs',title:'Job System',rules:[]}, {id:'pool',title:'GameObjectPool',rules:[]},effectCode];
  const refs = 'https://github.com/qinbatista/';
  const unity = refs+'qin-unity-skills/blob/e0624c5ef7ff66fcb52d595df529a4e215169ffd/';
  const optimization = refs+'qin-optimization-skill/blob/'+runtimeSources.optimization+'/';
  const comparisons = {hud:12,pool:13,alloc:14,active:15,logs:16};
  const from = Number(new URLSearchParams(location.search).get('from'));
  if (Object.values(comparisons).includes(from) || effectCode.rules.some(rule=>rule.number===from)) {
    el('back').href = '../index.html#case='+from;
    el('back').title = '返回案例 '+from;
    el('back').setAttribute('aria-label','返回案例 '+from);
  }
  const selectedGroup = id => groups.find(group=>group.id===id);
  // Present the rule before its evidence, one step at a time.
  const style = selectedGroup('style').rules;
  style.unshift(...style.splice(style.findIndex(rule=>rule.id==='guard'),1));
  function addExample(group, id, guide, details) {
    const target = selectedGroup(group).rules;
    details.forEach(([title,why,check],index)=>{
      target.push({
        id:index ? id+'-'+(index+1) : id,
        title,why,check,guide,
        example:id,index,number:comparisons[id]
      });
    });
  }
  addExample('jobs','jobs','unity-game-code-structure-design.md#completed-job-batches',[
    ['任务完成后再发布状态','Manager 在 FixedUpdate 调度任务。Complete() 返回后，再把只读状态交给订阅者。','小批量先测调度和等待开销。示例中的同一步等待不保证提速。'],
    ['Job 直接移动根节点','在 Execute 中通过 TransformAccess 写位置，再把当前对象的状态写回自己的槽位。','关闭表现订阅，根节点仍应移动。检查移动量、边界和最终状态。'],
    ['Controller 只读自己的槽位','表现层读取分配给自己的状态，位置仍由移动任务负责。','用两个状态不同的对象对照，确认不会读取相邻对象或再次写位置。'],
    ['只在启用期间订阅','启用时订阅，停用时从同一来源退订。只读视图只在回调期间使用。','重复启停后，每批完成只通知一次。晚加入时按场景需要同步当前值。'],
    ['销毁前释放原生容器','由 Manager 在任务完成后统一释放持有的 TransformAccessArray 和 NativeArray。','确认最后一个任务已完成。部分初始化或重复销毁不能导致二次释放。']
  ]);
  addExample('pool','pool','runtime-resources-and-gc.md#schedule-data-and-bound-reuse',[
    ['用对象池复用弹丸','这里的 GameObjectPool 用 UnityEngine.Pool.ObjectPool<Projectile> 实现。每枚弹丸持有一个 GameObject。','八波各两枚，原例创建数从 16 降到 2，两组都命中 16 次。低频或长驻对象需单独评估。'],
    ['预热并限制在用数量','先借满两枚再归还。maxSize 限制保留的闲置量，同时在用的数量要在 Get 前检查。','第三次借用返回空。仅设置 defaultCapacity 不会创建两枚弹丸。'],
    ['每次发射更新编号','发射时递增 Generation，命中后清空目标。Reset 还原目标并停用对象。','同一发弹丸不能重复命中，下一次借出时也不能沿用旧目标。'],
    ['用旧回调验证复用安全','同一弹丸已被重新发射时，上一波的回调带着过期编号，应被拒绝。','对象仍处于激活状态，旧回调也不能影响新目标。'],
    ['归还时清理单次状态','命中后每枚只归还一次。若有计时器、拖尾或事件，也要在归还路径清理。','下一帧检查空闲数恢复到 2。重复命中不能再计分。'],
    ['借用结束后再释放池','先归还所有弹丸，再在 finally 里释放池和测试场景对象。','等待一帧后检查对象引用，避免把延迟销毁当成立即完成。']
  ]);
  addExample('lifecycle','hud','unity-lifecycle-and-serialization.md#frame-callbacks',[
    ['HUD 只接收实际变化','先比较弹药数，相同数值直接返回。真正变化时才通知界面。','原例 60 帧只有初始同步和弹药 7 变为 6 两次写入。'],
    ['挂载时同步当前值','先订阅再读取当前弹药，避免界面关闭期间错过变化。','重新打开界面时应立即显示正确数量。'],
    ['更换数据源先解绑','从旧武器解除订阅，再挂到新武器。','改动旧武器的弹药数，当前 HUD 保持不变。']
  ]);
  addExample('memory','alloc','allocation-and-ownership-patterns.md#recurring-managed-work',[
    ['清空并复用筛选列表','调用方提供可重复使用的结果列表。Clear 移除旧项，保留已分配的容量。','原例 64 次筛选，新建列表记录 128 次分配，预热后复用 0 次。首次扩容 1 次另计。'],
    ['先消费结果再复用','先处理这一轮的结果，再用同一份列表执行下一次筛选。','比较每轮结果和顺序。嵌套调用需要独立的可写缓冲区。'],
    ['区分事件次数和字节数','ProfilerRecorder 在当前线程对目标操作采样。Count 统计 GC.Alloc 事件次数。','次数不能直接换算为字节或耗时。分开检查冷启动和稳定循环。']
  ]);
  addExample('memory','active','unity-lifecycle-and-serialization.md#frame-callbacks',[
    ['增删时维护活跃集合','在遍历前增删成员，用 SortedSet<int> 保留升序。','增删、重复加入和移除后都要与全量遍历比较，尤其关注顺序。'],
    ['只访问参与更新的对象','按活跃集合里的 ID 更新对象，并与全量遍历结果逐项比较。','原例 16 轮只访问 45 个活跃槽位，全量访问 2,048 个。全部活跃时还需计算维护成本。']
  ]);
  addExample('memory','logs','allocation-and-ownership-patterns.md#recurring-managed-work',[
    ['关闭日志仍可能格式化','这是原例中的对照写法。即使关闭输出，调用 Log 前仍然要计算参数。','关闭输出后 Describe 仍执行 128 次。下一条展示如何避免这部分开销。'],
    ['先检查日志级别再拼消息','同一个 logger 允许该级别时才调用 Describe。','关闭时格式化次数和接收次数都应为 0。'],
    ['再验证开启日志的路径','恢复日志级别后，检查消息内容和接收次数。','测试消息 actor 127 应恰好收到一次。']
  ]);
  const entries = groups.flatMap(group=>group.rules.map(rule=>({...rule, group:group.id})));
  const byId = new Map(entries.map(rule=>[rule.id,rule]));
  const address = rule => '#'+rule.id;
  let selected, visible, snippet, timer;
  const compact = text => text.toLowerCase().replace(/\s+/g,'');
  function example(rule) {
    if (!rule.example) return rule;
    const samples = rule.group==='jobs' ? runtimeSources.jobs[el('scene').value] : runtimeSources.examples[rule.example];
    return samples[rule.index];
  }
  function searchable(rule) {
    const sample = example(rule);
    const names = rule.group==='jobs' ? scenes[el('scene').value].join(' ') : '';
    return compact([rule.title,rule.why,rule.check,labels[rule.group].join(' '),
                    sample.file||'',rule.filename||'',rule.context||'',sample.code,rule.language||'C#',names].join(' '));
  }
  // Reveal the selection inside its own pane without moving the page.
  function reveal(pane, row) {
    if (!row || pane.scrollHeight <= pane.clientHeight) return;
    const top = row.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    if (top < 0 || top+row.offsetHeight > pane.clientHeight) {
      pane.scrollTop += top - pane.clientHeight/3;
    }
  }
  function readRule(rule) {
    selected = rule;
    snippet = example(rule);
    const index = visible.indexOf(rule);
    el('step').value = rule.id;
    el('prev').disabled = index===0;
    el('next').disabled = index===visible.length-1;
    const list = el('steps');
    [...list.children].forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    for (const tab of el('topics').children) {
      if (tab.hash==='#'+rule.group) tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
    el('group').value = rule.group;
    el('position').textContent = (index+1)+' / '+visible.length;
    const job = rule.group==='jobs';
    el('scenes').hidden = !job;
    const fx = rule.group==='effects';
    showEffect(fx ? rule : null);
    el('demo').textContent = fx ? '相关案例 ↗' : '交互案例 ↗';
    el('demo').hidden = !rule.number;
    if (rule.number) el('demo').href = '../index.html#case='+rule.number;
    document.title = rule.title+' · 代码优化';
    el('title').textContent = rule.title;
    const scene = scenes[el('scene').value];
    el('action').textContent = rule.why+(job ? scene[rule.index===2 ? 2 : 1] : '');
    el('check').textContent = rule.check;
    el('language').textContent = rule.language || 'C#';
    const start = snippet.line || 1;
    const lines = snippet.code.split('\n');
    const end = start+lines.length-1;
    const code = el('code');
    code.replaceChildren(...lines.map((line,i)=>showLine(line,start+i,snippet.focus)));
    el('guide').hidden = fx;
    if (fx) el('guide').removeAttribute('href');
    else el('guide').href = rule.guide==='casebook' ? unity+'examples/charge-pulse/CASEBOOK.md#c13'
      : unity+'unity-code-skill/references/'+rule.guide;
    el('file').textContent = snippet.file ? snippet.file.split('/').pop() : rule.filename || '写法示例';
    el('lines').textContent = snippet.file ? '原文 L'+start+(end>start ? '–'+end : '') : fx ? rule.context : '按规范编写';
    el('source').hidden = !snippet.file;
    if (snippet.file) {
      const repo = job ? refs+'qin-unity-skills/blob/'+runtimeSources.unity+'/' : rule.example ? optimization : unity;
      el('source').href = repo+snippet.file+'#L'+start+'-L'+end;
    } else el('source').removeAttribute('href');
    clearTimeout(timer);
    el('copy').textContent = '复制代码';
    const pane = code.parentElement;
    pane.scrollTop = 0;
    reveal(pane, code.querySelector('.target'));
    reveal(list, list.children[index]);
  }
  function render() {
    const hash = location.hash.slice(1);
    const rule = byId.get(hash) || entries.find(item=>item.group===hash) || entries[0];
    const query = compact(el('search').value);
    visible = entries.filter(item=>query ? searchable(item).includes(query) : item.group===rule.group);
    el('matches').textContent = query ? '搜索结果' : '本组规则';
    if (!visible.length) showEffect(null);
    el('detail').hidden = !visible.length;
    el('empty').hidden = !!visible.length;
    el('pager').hidden = !visible.length;
    el('steps').replaceChildren();
    el('step').replaceChildren();
    visible.forEach((item,i)=>{
      const button = node('button',item.title);
      button.dataset.number = String(i+1).padStart(2,'0');
      button.onclick = ()=>go(item);
      el('steps').append(button);
      el('step').add(new Option((i+1)+' / '+visible.length+'　'+item.title,item.id));
    });
    if (visible.length) readRule(visible.includes(rule) ? rule : visible[0]);
  }
  function go(rule) {
    if (!rule) return;
    if (location.hash===address(rule)) readRule(rule);
    else location.hash=rule.id;
  }
  function openGroup(id) {
    el('search').value='';
    if (location.hash==='#'+id) render();
    else location.hash=id;
  }
  const labels = {
    style:['C# 写法','C# Style'], structure:['职责与结构','Structure'], lifecycle:['生命周期','Lifecycle'],
    memory:['内存与 GC','Memory & GC'], data:['数据与存档','Save Data'], async:['异步与资源','Async Assets'],
    sql:['本地数据库','SQLite'], jobs:['并行任务','Job System'], pool:['对象池','GameObjectPool'],
    effects:['特效代码','Shader & VFX']
  };
  const concise = {memory:'Memory',async:'Async',jobs:'Jobs',pool:'Pool',effects:'Shader / VFX'};
  for (const group of groups) {
    const [zh,en] = labels[group.id];
    const tab = node('a','');
    const title = node('span',zh);
    title.lang = 'zh';
    const subtitle = node('small',en);
    if (concise[group.id]) {
      subtitle.dataset.short = concise[group.id];
      tab.title = zh+' · '+en;
    }
    subtitle.lang = 'en';
    tab.append(title,subtitle);
    tab.href = '#'+group.id;
    tab.onclick = event=>{
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openGroup(group.id);
    };
    el('topics').append(tab);
    el('group').add(new Option(zh+' · '+en,group.id));
  }
  for (const [id,[name]] of Object.entries(scenes)) el('scene').add(new Option(name,id));
  el('scene').onchange = ()=>{
    if (el('search').value) {
      el('search').value = '';
      if (location.hash===address(selected)) render();
      else go(selected);
    } else readRule(selected);
  };
  el('search').placeholder = '搜索 '+entries.length+' 条规则';
  el('search').oninput = ()=>{
    const query = compact(el('search').value);
    const scene = Object.keys(scenes).find(id=>query && (compact(id).includes(query) || scenes[id][0].includes(query)));
    if (scene) el('scene').value = scene;
    render();
  };
  el('reset').onclick = ()=>{el('search').value='';render();el('search').focus();};
  el('group').onchange = ()=>openGroup(el('group').value);
  el('step').onchange = ()=>go(byId.get(el('step').value));
  el('prev').onclick = ()=>go(visible[visible.indexOf(selected)-1]);
  el('next').onclick = ()=>go(visible[visible.indexOf(selected)+1]);
  el('copy').onclick = async ()=>{
    const item = snippet;
    try {
      await navigator.clipboard.writeText(item.code);
      if (item!==snippet) return;
      el('copy').textContent = '已复制';
      clearTimeout(timer);
      timer = setTimeout(()=>el('copy').textContent='复制代码',1800);
    } catch {
      if (item!==snippet) return;
      const manual = node('textarea',item.code,'manual');
      manual.readOnly = true;
      manual.setAttribute('aria-label','手动复制代码');
      manual.onblur = ()=>{if (item===snippet) readRule(selected);};
      el('code').replaceChildren(manual);
      manual.focus();
      manual.select();
      el('copy').textContent = '请手动复制';
    }
  };
  window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
  render();
})();
