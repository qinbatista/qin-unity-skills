'use strict';
(() => {
  const get=id=>document.getElementById(id);
  const topic=topics.find(t=>t.id==='batch');
  const selected=new URLSearchParams(location.search).get('case');
  const id=topic.items.some(([k])=>k===selected)?selected:'blit';
  const family=topic.methodGroups.find(g=>g.variants.some(([k])=>k===id));
  const members=family?.variants.map(([k])=>k)||[id];
  const key=({frustum:'cull',draws:'bridge',lod:'lod',canvas:'hud',tint:'loot',
    passes:id==='casters'?'shadow':id==='passes'?'impact':'blit'})[members[0]];
  const lessons={
    blit:['战机中弹时，才画全屏红闪','试着挨一炮。掉一颗心时，画面闪红一秒。红光一退，就可以省掉整屏复制和叠色。','全屏绘制','试着挨一炮',
      s=>s.hit>0?['中弹','保留两遍绘制。先复制当前画面，再把红光叠上去。否则玩家只看见血量变少。']:
        ['巡航','没有红光，原画面可以直接显示。跳过一次复制和一次叠色，画面不变。']],
    cull:['敌机还没飞进来，先别画它','雷达追踪着 12 架敌机。让后排增援进场，看看机头刚露出来时，绘制次数怎么变。','敌机绘制','呼叫增援',
      (s,a,b)=>['可见 '+b+' 架','12 架敌机照常移动。只跳过机身完全在屏幕外的 '+(a-b)+' 架，露出机头的也要画。']],
    bridge:['把栈桥的一排桥墩一起画','看海面上那排带灯的桥墩。每根桥墩都用同一张图，可以把它们的顶点一次交给显卡。','桥墩绘制','切换短桥',
      s=>[s.compact?'短桥':'长桥','把这段桥的桥墩合成一批。战机、炮弹和敌机会各自移动，仍然单独更新。']],
    lod:['远处的灯塔，一张图就够了','拉近左边的灯塔。靠近时保留六层结构，飞远后用一张完整的灯塔图替换它们。','灯塔绘制','飞近灯塔',
      s=>s.near?['近景','近处仍画六段，灯室和塔身可以分别变化。飞远后再换成整图。']:
        ['远景','整座灯塔只有 32 像素宽。把六段拼好的远景一次画完，顶灯和红白条纹都留着。']],
    hud:['掉一颗心，血条仍然只画一批','看左上角的血量和右上角的击落数。把图标、底板和数字放进同一张图集，挨一炮试试。','仪表绘制','扣一颗心',
      s=>['剩 '+s.hp+' 颗心','空心和满心都从同一张图取。掉血时只换取图位置，不用为每颗心再发一次绘制指令。']],
    loot:['晶石和敌机一起画，也别挡错了','看红色敌机挡住了哪颗晶石。按先晶石、后敌机的顺序把顶点放进同一批，机翼照样能挡住晶石。','精灵绘制','飞过晶石',
      s=>[s.reinforce?'交叠':'编队','飞到机翼后面的晶石应被遮住。共用图集后保留前后顺序，就能合在一批里画。']],
    impact:['一次命中，火球和光环一起画','打出一轮齐射。每个爆点都有亮芯和外圈，按原顺序把这两块精灵放进同一批。','爆点绘制','齐射八发',
      s=>s.effects.length?['命中','亮芯和光环都有，用同一张图集、同一种混合方式。这里合并精灵，下面的 Unity 例子合并着色器通道。']:
        ['待机','没有爆点时两边都不画。再来一轮齐射，看八个爆点同时出现。']],
    shadow:['敌机飞出屏幕，影子还在吗？','看海面上跟着敌机移动的影子。让敌机飞到右边界，机身消失后，水面上仍可能有影子。','倒影绘制','飞到边界',
      (s,a,b)=>['可见 '+b+' 处','逐个检查倒影的范围。只跳过完全落在画面外的倒影，不能跟着机身一起关。']]
  };
  const [title,intro,metric,action,explain]=lessons[key];
  document.title=title+' · 落日巡航';
  get('title').textContent=title;
  document.querySelector('.console').setAttribute('aria-description',intro);
  get('metric').textContent=metric;
  get('action').textContent=action;
  const tips={
    blit:['受击闪红','角色没受伤时，别给相机挂上复制和染红的命令。受伤时保留两步。Unity 里把 75% 强度的红闪也关掉，会丢失 268,806 个像素的反馈。','空闲帧 4 → 2 次'],
    passes:['炮弹爆炸','八颗炮弹同时命中，把光核和外圈的加法混合写进同一个着色器通道。对比亮光重叠的 836 个像素，防止中心过曝。','光效 16 → 8 次'],
    casters:['桥边投影','桥外没有地面接住影子时，可以关掉投影。路障移回桥面就要恢复，即使路障本身已经出屏，也要看桥上还有没有影子。','无接收面 18 → 16 次'],
    frustum:['飞入镜头','让精灵的包围盒贴合轮廓。机头刚进画面时要保留整架飞机，等机尾也飞出去才跳过绘制。','画外精灵 2 → 1 次'],
    occlusion:['躲进机库','不透明墙体完全挡住路障时，烘焙遮挡可以省一次绘制。走到门口要重新画出路障，墙后的碰撞也要一直生效。','墙后 13 → 12 次'],
    cameras:['关闭小地图','收起小地图，先确认没有其他界面在看同一画面，再停掉副相机。把路障所在层从主相机移除会撞上隐形障碍。','小地图 8 → 7 次'],
    draws:['固定桥墩','用 StaticBatchingUtility.Combine 合并共用材质的静态物体。35 个方块的网格内存从 5,912 增到 103,976 字节，先确认设备放得下。','静态合批 36 → 2 次'],
    instances:['重复路灯','24 根同款灯柱用相同网格和材质，给每根传一个位置，一次实例化绘制。只剩一根时，两种做法都是 8 次。','24 根灯柱 31 → 8 次'],
    combine:['按桥段合并','同一车道的八个路障合在一起。跨三条车道全合也要画 8 次，还会多送 192 个看不见的三角形。','本车道 15 → 8 次'],
    lod:['远近切换','给 LODGroup 配近景和远景。六块挡板换成一个简化模型后，正面像素相同，侧面有两个像素不同。绕到侧面检查缝隙，再确定切换距离。','正面 12 → 7 次'],
    canvas:['仪表图标','把一起显示的 24 个图标放进同一张图集，保持遮挡顺序。横竖屏都要点一遍，确认八个按钮仍能命中。','界面 25 → 2 次'],
    sprites:['勋章列表','120 个勋章按钮复用 15 张图。直接打包多下载了 18,252 字节。保留橙边图的 128 像素版本，再压缩其余图。','勋章 16 → 2 次'],
    masks:['横滑背包','方形列表用 RectMask2D 裁剪，滚动后再测边缘点击。圆角窗口仍要保留原遮罩，否则四角会漏出图标。','矩形列表 6 → 4 次'],
    tint:['敌我涂装','红队和绿队共用材质，用 SpriteRenderer.color 分别染色。击落红机后确认绿机仍引用原材质。这里只验证了材质引用。','共用 1 份材质'],
    sorting:['晶石遮挡','晶石与护栏交错时，先画被挡的那颗，再画护栏和剩下的晶石。硬把所有晶石放在最前面，会画错 3,542 个像素。','保留遮挡 13 → 4 次'],
    tiles:['跑道地砖','把两种地砖放进同一张贴图，按区块画。每格 48 像素时画面一致，改成 50 像素出现 54 个差异点，要检查接缝。','同图地砖 3 → 2 次']
  };
  const ordered=[id,...members.filter(k=>k!==id)];
  function add(parent,tag,text) {
    const node=document.createElement(tag);
    node.textContent=text;parent.append(node);
    return node;
  }
  for(const k of ordered) {
    const [name,how,result]=tips[k];
    const row=add(get('tips'),'div','');
    row.className='tip';
    add(row,'b',name);
    // Each Unity pair reads like the headline: the view, the change, then both counts.
    const values = result.match(/^(.+?) (\d+) → (\d+) 次$/);
    if (values) {
      add(row,'h3',values[1]);
      row.append(costCard(Number(values[2]),Number(values[3]),'次'));
    } else add(row,'span',result);
    add(row,'p',how);
  }
  get('proof').ontoggle=()=>{
    const list=get('originals');
    if(!get('proof').open){list.replaceChildren();return;}
    if(s.running)pause();
    for(const k of ordered){
      const item=catalog.find(item=>item.id===k);
      const section=add(list,'section','');
      add(section,'h3',tips[k][0]+' · '+item.number);
      const frame=add(section,'iframe','');
      frame.title=tips[k][0]+'原始对照';
      frame.loading='lazy';
      frame.src='../../'+item.path+'?library=1';
    }
  };

  const canvas=document.querySelector('canvas');
  const renderer=flightRenderer(canvas,flightArt(key));
  const keys=new Set();
  let s,last=0,raf=0,lastSignature='',drag=null;
  get('scope').textContent=renderer.webgl?'WebGL 实测 · 只统计本项，每次对比使用同一帧。':'Canvas 2D 兼容模式 · 显示分组数，未测 GPU 调用。';
  function closePair() {
    get('pair').hidden=true;
    get('verify').textContent='对比当前帧';
    get('verify').setAttribute('aria-expanded','false');
  }
  function compare(before,after) {
    const a=renderer.render(before),left=renderer.read();
    const views=get('pair').querySelectorAll('canvas');
    if(!get('pair').hidden)views[0].getContext('2d').drawImage(canvas,0,0);
    const b=renderer.render(after),right=renderer.read();
    if(!get('pair').hidden)views[1].getContext('2d').drawImage(canvas,0,0);
    let changed=0;
    for(let i=0;i<left.length;i+=4){
      if(left[i]!==right[i]||left[i+1]!==right[i+1]||left[i+2]!==right[i+2])changed++;
    }
    const [state,why]=explain(s,a,b);
    get('state').textContent=state;
    // Redraw the card only when a count moves, so the bars stay still between frames.
    const reading=a+'|'+b;
    if(get('cost').dataset.reading!==reading){
      get('cost').dataset.reading=reading;
      get('cost').replaceChildren(costCard(a,b,renderer.webgl?'次':'组'));
    }
    get('why').textContent=why;
    get('pixels').toggleAttribute('data-warn',!!changed);
    get('pixels').textContent=changed?changed.toLocaleString()+' 个像素不同':'同帧像素一致';
  }
  function paint(force=false){
    const after=flightFrame(s,key,true);
    // Do not force a synchronous GPU readback on every animation frame.
    const signature=[s.hp,s.hit>0,s.near,s.compact,s.reinforce,s.effects.length,
      ...after.groups.filter(g=>g.watch).map(g=>g.images.length)].join('/');
    if(force||signature!==lastSignature) {
      compare(flightFrame(s,key,false),after);
      lastSignature=signature;
    }else renderer.render(after);
    if(get('outcome').hidden===!!s.end)get('outcome').hidden=!s.end;
    get('action').disabled=!!s.end||(s.cool>0&&['hud','blit'].includes(key));
    if(s.end)get('outcome').firstElementChild.textContent=s.end;
  }
  function controls() {
    get('play').lastElementChild.textContent=s.end?'再飞一次':s.running?'暂停飞行':s.time?'继续飞行':'开始飞行';
    get('play').querySelector('path').setAttribute('d',s.running?'M4 3h4v14H4zM12 3h4v14h-4z':'M4 2 18 10 4 18Z');
  }
  function animate(now) {
    raf=0;
    const dt=Math.min(.05,(now-last)*.001);
    last=now;
    tickFlight(s,dt,keys);
    paint();
    if(s.end)controls();
    if(s.running||s.effects.length||s.cool>0)raf=requestAnimationFrame(animate);
  }
  function wake(){
    if(raf)return;
    last=performance.now();
    raf=requestAnimationFrame(animate);
  }
  function pause(){
    s.running=false;keys.clear();controls();
  }
  function start(){
    closePair();
    if(s.end)reset();
    s.running=true;
    controls();wake();
    canvas.focus({preventScroll:true});
  }
  function reset(){
    cancelAnimationFrame(raf);raf=0;keys.clear();
    closePair();
    s=newFlight();squadron(s);
    if(key==='bridge')s.y=s.ty=161;
    if(key==='lod')s.y=s.ty=92;
    if(key==='loot'){s.reinforce=true;Object.assign(s.foes[0],s.coins[3]);}
    if(key==='impact')explode(s,s.foes[1].x,s.foes[1].y,8);
    get('action').textContent=key==='loot'?'散开编队':action;
    controls();paint(true);
  }
  function toggle(){if(s.running)pause();else start();}
  get('play').onclick=toggle;
  get('reset').onclick=reset;
  get('again').onclick=start;
  get('verify').onclick=()=>{
    if(!get('pair').hidden){closePair();wake();return;}
    pause();cancelAnimationFrame(raf);raf=0;
    get('pair').hidden=false;
    get('verify').textContent='收起对比';
    get('verify').setAttribute('aria-expanded','true');
    paint(true);
    get('pair').scrollIntoView({block:'nearest'});
  };
  get('action').onclick=()=>{
    closePair();
    switch(key) {
      case 'hud':case 'blit':damage(s);break;
      case 'impact': {
        const target=s.foes.find(e=>e.x>50&&e.x<440);
        s.effects=[];
        explode(s,target?.x??325,target?.y??126,8);
        break;
      }
      case 'bridge':s.compact=!s.compact;get('action').textContent=s.compact?'切换长桥':action;break;
      case 'lod':s.near=!s.near;get('action').textContent=s.near?'飞离灯塔':action;break;
      case 'cull':case 'loot':case 'shadow':
        s.reinforce=!s.reinforce;squadron(s);
        if(s.reinforce){
          if(key==='cull')for(let i=4;i<=7;i++)s.foes[i].x=495-(i-4)*49;
          if(key==='loot')Object.assign(s.foes[0],s.coins[3]);
          if(key==='shadow')s.foes[3].x=500;
        }
        get('action').textContent=s.reinforce?(key==='loot'?'散开编队':'恢复编队'):action;break;
    }
    paint(true);controls();wake();
  };
  function aim(event){
    const box=canvas.getBoundingClientRect();
    s.tx=(event.clientX-box.left)*480/box.width;
    s.ty=(event.clientY-box.top)*270/box.height;
  }
  canvas.onpointerdown=event=>{
    if(s.end||drag!==null)return;
    drag=event.pointerId;canvas.setPointerCapture(drag);aim(event);start();
  };
  canvas.onpointermove=event=>{if(drag===event.pointerId)aim(event);};
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onkeydown=event=>{
    if(event.code==='Space'){event.preventDefault();if(!event.repeat)toggle();return;}
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(event.key)){
      event.preventDefault();keys.add(event.key);
      if(!s.running&&!s.end)start();
    }
  };
  window.addEventListener('keyup',event=>keys.delete(event.key));
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pause();cancelAnimationFrame(raf);get('pixels').textContent='画面中断，正在恢复';});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  reset();
})();
