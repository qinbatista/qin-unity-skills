// The pinned snippets stay embedded so the guide works from a local file.
(() => {
  'use strict';
  const runtimeSources = JSON.parse(document.getElementById('samples').textContent);
  // Each scene: name, movement and presentation, as Chinese and English pairs.
  const scenes = {
    FireballVolley: [["五连火球","Fireball Volley"],
      ["每个固定步的位移不超过剩余射程。","Each fixed step moves no farther than the remaining range."],
      ["射程归零时隐藏特效。","The effect is hidden when the range reaches zero."]],
    EnemyChase: [["敌人追击","Enemy Chase"],
      ["敌人向玩家移动并保持自身 Z 坐标。","Each enemy moves toward the player and keeps its own Z coordinate."],
      ["通过 IsChasing 切换追击动画。","IsChasing toggles the chase animation."]],
    CoinMagnet: [["金币吸附","Coin Magnet"],
      ["仅处理吸附范围内未收集的金币。","Only uncollected coins inside the magnet radius are moved."],
      ["按收集状态切换显示。","Visibility follows the collected state."]],
    PlatformPatrol: [["平台巡逻","Platform Patrol"],
      ["平台到达端点后等待并折返。","A platform waits at each end and then reverses."],
      ["停靠端点时切换动画。","The animation switches while the platform holds at an end."]],
    CompanionFormation: [["伙伴编队","Companion Formation"],
      ["根据领队的位置与朝向计算跟随点。","The follow point is computed from the leader's position and rotation."],
      ["通过 IsFollowing 切换跟随动画。","IsFollowing toggles the follow animation."]]
  };
  const el = id => document.getElementById(id);
  const node = (tag, text, cls) => {
    const item = document.createElement(tag);
    item.textContent = text;
    if (cls) item.className = cls;
    return item;
  };
  // Chinese first with English directly beneath it, each marked with its language.
  const pair = (zh, en) => {
    const title = node('span',zh), subtitle = node('small',en);
    title.lang = 'zh';
    subtitle.lang = 'en';
    return [title,subtitle];
  };
  const both = item => item.title+' · '+item.titleEn;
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
  // Each module lists its own sections. The optimization pages also lead back to the measured cases.
  const groups = topics.flatMap(topic=>(topic.sections || []).map(([id])=>({id,topic,rules:codeRules.find(group=>group.id===id).rules})));
  const comparisons = {hud:12,pool:13,alloc:14,active:15,logs:16};
  const from = Number(new URLSearchParams(location.search).get('from'));
  if (Object.values(comparisons).includes(from)) {
    el('back').href = '../index.html#case='+from;
    el('back').title = '返回案例 '+from;
    el('back').setAttribute('aria-label','返回案例 '+from);
  }
  const selectedGroup = id => groups.find(group=>group.id===id);
  // Open C# Style on the guard clause example.
  const style = selectedGroup('style').rules;
  style.unshift(...style.splice(style.findIndex(rule=>rule.id==='guard'),1));
  function addExample(group, id, details, start = 0) {
    // Each entry: Chinese title and description, then the English title and description.
    const examples = details.map(([title,why,titleEn,whyEn],i)=>({
      id:start+i ? id+'-'+(start+i+1) : id,
      title,why,titleEn,whyEn,
      example:id,index:start+i,number:comparisons[id]
    }));
    // A section named after its comparison opens on it.
    const {rules} = selectedGroup(group);
    rules.splice(group===id ? 0 : rules.length,0,...examples);
  }
  addExample('jobs','jobs',[
    ['Job 完成后发布状态','Manager 在 FixedUpdate 调度 Job，Complete() 返回后再向订阅者提供只读状态。',
      'Publish state after the job completes','The Manager schedules the job in FixedUpdate and gives subscribers a read-only view once Complete() returns.'],
    ['Job 内直接写入 Transform','Execute 通过 TransformAccess 更新位置，并将结果写回当前索引对应的状态槽位。',
      'Write Transforms inside the job','Execute moves the actor through TransformAccess and writes the result back to the state slot at the same index.'],
    ['Controller 只读取自身槽位','表现层按槽位索引读取状态，位移计算仅由 Job 执行。',
      "Read only the Controller's own slot",'The presentation reads its state by slot index. Movement is computed only in the job.'],
    ['启用期间订阅状态','OnEnable 订阅，OnDisable 从同一来源退订。只读视图仅在回调期间有效。',
      'Subscribe only while enabled','Subscribe in OnEnable and unsubscribe from the same source in OnDisable. The read-only view is valid only during the callback.'],
    ['统一释放原生容器','Manager 在 OnDestroy 中释放 TransformAccessArray 与 NativeArray，避免原生内存泄漏。',
      'Dispose native containers in one place','The Manager disposes the TransformAccessArray and the NativeArray in OnDestroy, which prevents a native memory leak.']
  ]);
  addExample('pool','pool',[
    ['使用 ObjectPool 复用弹丸','对象池使用 UnityEngine.Pool.ObjectPool<Projectile>，创建回调为每枚弹丸实例化一个 GameObject。',
      'Reuse projectiles with ObjectPool','The pool is a UnityEngine.Pool.ObjectPool<Projectile>. Its create callback instantiates one GameObject per projectile.'],
    ['预热并限制并发数量','启动时借出两枚并归还以完成预热。maxSize 仅限制闲置数量，并发上限需在 Get 前校验。',
      'Prewarm the pool and cap active use','Two projectiles are taken and released at startup to prewarm the pool. maxSize limits only idle entries, so the active count is checked before Get.'],
    ['发射时递增 Generation','每次发射递增 Generation。命中后清空目标，归还时由 Reset 停用对象。',
      'Increment Generation on every launch','Each launch increments Generation. A hit clears the target, and Reset deactivates the object on release.'],
    ['以过期回调验证复用安全','弹丸重新发射后，携带旧 Generation 的回调应被拒绝。',
      'Reject callbacks from an earlier use','After a projectile is launched again, a callback that carries the old Generation must be rejected.'],
    ['归还时重置单次状态','每枚弹丸命中后仅归还一次。计时器、拖尾与事件订阅应在归还路径中一并清理。',
      'Reset per-use state on release','Each projectile is released exactly once after its hit. Timers, trails and event subscriptions are cleared on the same release path.'],
    ['全部归还后释放对象池','先归还所有弹丸，再于 finally 中释放对象池与测试场景对象。',
      'Dispose the pool after every release','Every projectile is released first. The pool and the test fixture are then disposed in finally.']
  ]);
  addExample('frame','hud',[
    ['数值变更时才通知 HUD','弹药数未变化时直接返回，仅在实际变更时触发界面刷新。',
      'Notify the HUD only on change','Set returns when the ammo count is unchanged, so the UI refreshes only on a real change.']
  ]);
  addExample('lifecycle','hud',[
    ['订阅后同步当前值','先订阅变更事件，再读取当前弹药数，避免界面关闭期间的变更丢失。',
      'Sync the current value after subscribing','Subscribe to the change event, then draw the current ammo count, so a change made while the view was closed is not lost.'],
    ['切换数据源前解除订阅','先从旧武器退订，再绑定新武器，防止旧数据源继续触发更新。',
      'Unsubscribe before switching sources','Unsubscribe from the previous weapon before binding the new one, so the old source can no longer trigger updates.']
  ],1);
  addExample('memory','alloc',[
    ['清空并复用结果列表','结果列表由调用方提供。Clear 移除元素但保留容量，后续筛选不再重复分配。',
      'Clear and reuse the result list','The caller supplies the result list. Clear removes the elements but keeps the capacity, so later filters do not allocate again.'],
    ['复用前完成结果消费','本轮结果处理完毕后再执行下一次筛选，防止复用列表覆盖未消费的数据。',
      'Consume results before the next reuse','The current results are fully processed before the next filter runs, so the reused list never overwrites data that is still needed.'],
    ['区分分配次数与分配字节数','ProfilerRecorder 在当前线程采样目标操作，Count 表示 GC.Alloc 事件次数，不代表字节数。',
      'Distinguish allocation count from bytes','ProfilerRecorder samples the operation on the current thread. Count is the number of GC.Alloc events, not the number of bytes.']
  ]);
  addExample('frame','active',[
    ['维护活跃对象集合','对象激活或停用时更新集合，SortedSet<int> 保持升序，供后续遍历使用。',
      'Maintain a set of active objects','The set is updated when an object activates or deactivates. SortedSet<int> keeps the IDs in ascending order for the loop that follows.'],
    ['仅遍历活跃对象','按活跃集合中的 ID 更新对象，遍历量由总数降为活跃数，结果与全量遍历逐项比对。',
      'Iterate only the active objects','Objects are updated by the IDs in the active set, which cuts the visits from the total count to the active count. The result is compared item by item with a full scan.']
  ]);
  addExample('logs','logs',[
    ['日志关闭时的格式化开销','对照写法：日志输出已关闭，但调用 Log 前仍会对参数求值并构造字符串。',
      'Measure formatting with logging off','Baseline: logging is disabled, yet the argument is still evaluated and the string is built before Log is called.'],
    ['日志级别判断前置','仅当 logger 允许该级别时调用 Describe，日志关闭时不产生字符串分配。',
      'Check the log level first','Describe is called only when the logger allows that log type, so disabled logging allocates no string.'],
    ['验证日志开启路径','重新启用日志后，校验消息内容与接收次数，确认前置判断不影响正常输出。',
      'Verify the path with logging enabled','With logging enabled again, the message text and the receive count are asserted, which confirms the check does not change normal output.']
  ]);
  const entries = groups.flatMap(group=>group.rules.map(rule=>({...rule, group:group.id})));
  const byId = new Map(entries.map(rule=>[rule.id,rule]));
  let selected, snippet, timer;
  function example(rule) {
    if (!rule.example) return rule;
    const samples = rule.example==='jobs' ? runtimeSources.jobs[el('scene').value] : runtimeSources.examples[rule.example];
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
    const {topic} = selectedGroup(rule.group), nav = el('topics');
    for (const tab of nav.children) {
      if (tab.dataset.section===rule.group) {
        tab.setAttribute('aria-current','page');
        nav.scrollLeft = tab.offsetLeft - nav.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
      } else tab.removeAttribute('aria-current');
    }
    const job = rule.example==='jobs';
    el('scenes').hidden = !job;
    el('demo').hidden = !rule.number;
    if (rule.number) el('demo').href = '../index.html#case='+rule.number;
    document.title = both(rule)+' · '+topic.title;
    el('title').replaceChildren(...pair(rule.title,rule.titleEn));
    // A Job step also states what the chosen scene moves or shows.
    const [zh,en] = job ? scenes[el('scene').value][rule.index===2 ? 2 : 1] : ['',''];
    el('action').replaceChildren(...pair(rule.why+zh,rule.whyEn+(en && ' '+en)));
    el('language').textContent = rule.language || 'C#';
    const start = snippet.line || 1;
    const lines = snippet.code.split('\n');
    const code = el('code');
    // The longest line sets the size, so a statement stays on one row.
    code.style.setProperty('--chars',Math.max(...lines.map(line=>line.length)));
    code.replaceChildren(...lines.map((line,i)=>showLine(line,snippet.lines?.[i] ?? start+i,snippet.focus)));
    el('file').textContent = snippet.file ? snippet.file.split('/').pop() : rule.filename || '写法示例';
    clearTimeout(timer);
    el('copy').textContent = '复制代码';
    const pane = code.parentElement;
    pane.scrollTop = 0;
    reveal(pane, code.querySelector('.target'));
    reveal(list, list.children[index]);
  }
  function showTopic(topic) {
    const [zh,en] = el('module').children;
    zh.textContent = topic.title;
    en.textContent = topic.names.module;
    const tab = (href, zh, en, section) => {
      const link = node('a','');
      link.href = href;
      if (section) link.dataset.section = section;
      link.append(...pair(zh,en));
      return link;
    };
    el('topics').replaceChildren(
      ...(topic.categories || []).map(({id,title,cases})=>tab('../index.html#case='+comparisons[cases[0]],title,topic.names['category:'+id])),
      ...topic.sections.map(([id,zh,en])=>tab('#'+id,zh,en,id)));
  }
  function render() {
    const hash = location.hash.slice(1);
    const rule = byId.get(hash) || entries.find(item=>item.group===hash) || entries[0];
    if (selected?.group !== rule.group) {
      showTopic(selectedGroup(rule.group).topic);
      const list = el('steps');
      const step = el('step');
      list.replaceChildren();
      step.replaceChildren();
      selectedGroup(rule.group).rules.forEach((item,i)=>{
        const button = node('button','');
        button.append(...pair(item.title,item.titleEn));
        button.dataset.number = String(i+1).padStart(2,'0');
        button.onclick = ()=>{location.hash = item.id;};
        list.append(button);
        // A phone picker holds one line of text per rule.
        step.add(new Option(both(item),item.id));
      });
    }
    readRule(rule);
  }
  for (const [id,[name]] of Object.entries(scenes)) el('scene').add(new Option(name.join(' · '),id));
  el('scene').onchange = ()=>readRule(selected);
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
