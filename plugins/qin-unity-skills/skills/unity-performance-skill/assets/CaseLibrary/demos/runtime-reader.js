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
  const comparisons = {hud:12,pool:13,alloc:14,active:15,logs:16};
  const from = Number(new URLSearchParams(location.search).get('from'));
  if (Object.values(comparisons).includes(from) || effectCode.rules.some(rule=>rule.number===from)) {
    el('back').href = '../index.html#case='+from;
    el('back').title = '返回案例 '+from;
    el('back').setAttribute('aria-label','返回案例 '+from);
  }
  const selectedGroup = id => groups.find(group=>group.id===id);
  // Open C# Style on the guard clause example.
  const style = selectedGroup('style').rules;
  style.unshift(...style.splice(style.findIndex(rule=>rule.id==='guard'),1));
  function addExample(group, id, details) {
    const target = selectedGroup(group).rules;
    details.forEach(([title,why],index)=>{
      target.push({
        id:index ? id+'-'+(index+1) : id,
        title,why,
        example:id,index,number:comparisons[id]
      });
    });
  }
  addExample('jobs','jobs',[
    ['任务完成后再发布状态','Manager 在 FixedUpdate 调度任务。Complete() 返回后，再把只读状态交给订阅者。'],
    ['Job 直接移动根节点','在 Execute 中通过 TransformAccess 写位置，再把当前对象的状态写回自己的槽位。'],
    ['Controller 只读自己的槽位','表现层读取分配给自己的状态，位置仍由移动任务负责。'],
    ['只在启用期间订阅','启用时订阅，停用时从同一来源退订。只读视图只在回调期间使用。'],
    ['销毁前释放原生容器','由 Manager 在任务完成后统一释放持有的 TransformAccessArray 和 NativeArray。']
  ]);
  addExample('pool','pool',[
    ['用对象池复用弹丸','这里的 GameObjectPool 用 UnityEngine.Pool.ObjectPool<Projectile> 实现。每枚弹丸持有一个 GameObject。'],
    ['预热并限制在用数量','先借满两枚再归还。maxSize 限制保留的闲置量，同时在用的数量要在 Get 前检查。'],
    ['每次发射更新编号','发射时递增 Generation，命中后清空目标。Reset 还原目标并停用对象。'],
    ['用旧回调验证复用安全','同一弹丸已被重新发射时，上一波的回调带着过期编号，应被拒绝。'],
    ['归还时清理单次状态','命中后每枚只归还一次。若有计时器、拖尾或事件，也要在归还路径清理。'],
    ['借用结束后再释放池','先归还所有弹丸，再在 finally 里释放池和测试场景对象。']
  ]);
  addExample('lifecycle','hud',[
    ['HUD 只接收实际变化','先比较弹药数，相同数值直接返回。真正变化时才通知界面。'],
    ['挂载时同步当前值','先订阅再读取当前弹药，避免界面关闭期间错过变化。'],
    ['更换数据源先解绑','从旧武器解除订阅，再挂到新武器。']
  ]);
  addExample('memory','alloc',[
    ['清空并复用筛选列表','调用方提供可重复使用的结果列表。Clear 移除旧项，保留已分配的容量。'],
    ['先消费结果再复用','先处理这一轮的结果，再用同一份列表执行下一次筛选。'],
    ['区分事件次数和字节数','ProfilerRecorder 在当前线程对目标操作采样。Count 统计 GC.Alloc 事件次数。']
  ]);
  addExample('memory','active',[
    ['增删时维护活跃集合','在遍历前增删成员，用 SortedSet<int> 保留升序。'],
    ['只访问参与更新的对象','按活跃集合里的 ID 更新对象，并与全量遍历结果逐项比较。']
  ]);
  addExample('memory','logs',[
    ['关闭日志仍可能格式化','这是原例中的对照写法。即使关闭输出，调用 Log 前仍然要计算参数。'],
    ['先检查日志级别再拼消息','同一个 logger 允许该级别时才调用 Describe。'],
    ['再验证开启日志的路径','恢复日志级别后，检查消息内容和接收次数。']
  ]);
  const entries = groups.flatMap(group=>group.rules.map(rule=>({...rule, group:group.id})));
  const byId = new Map(entries.map(rule=>[rule.id,rule]));
  let selected, snippet, timer;
  function example(rule) {
    if (!rule.example) return rule;
    const samples = rule.group==='jobs' ? runtimeSources.jobs[el('scene').value] : runtimeSources.examples[rule.example];
    return samples[rule.index];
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
    const step = el('step');
    step.value = rule.id;
    const index = step.selectedIndex;
    const list = el('steps');
    [...list.children].forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    for (const tab of el('topics').children) {
      if (tab.hash==='#'+rule.group) tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
    el('group').value = rule.group;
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
    el('language').textContent = rule.language || 'C#';
    const start = snippet.line || 1;
    const lines = snippet.code.split('\n');
    const code = el('code');
    code.replaceChildren(...lines.map((line,i)=>showLine(line,start+i,snippet.focus)));
    el('file').textContent = snippet.file ? snippet.file.split('/').pop() : rule.filename || '写法示例';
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
    if (selected?.group !== rule.group) {
      const list = el('steps');
      const step = el('step');
      list.replaceChildren();
      step.replaceChildren();
      selectedGroup(rule.group).rules.forEach((item,i)=>{
        const button = node('button',item.title);
        button.dataset.number = String(i+1).padStart(2,'0');
        button.onclick = ()=>{location.hash = item.id;};
        list.append(button);
        step.add(new Option(item.title,item.id));
      });
    }
    readRule(rule);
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
    el('topics').append(tab);
    el('group').add(new Option(zh+' · '+en,group.id));
  }
  const compactGroups = window.matchMedia('(max-width:374px)');
  function sizeGroupLabels() {
    for (const option of el('group').options) {
      option.label = compactGroups.matches ? labels[option.value][0] : option.text;
    }
  }
  compactGroups.addEventListener('change',sizeGroupLabels);
  sizeGroupLabels();
  for (const [id,[name]] of Object.entries(scenes)) el('scene').add(new Option(name,id));
  el('scene').onchange = ()=>readRule(selected);
  el('group').onchange = ()=>{location.hash = el('group').value;};
  el('step').onchange = ()=>{location.hash = el('step').value;};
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
