// Bind the packaged measurements to the original Unity captures, including file:// use.
(() => {
  'use strict';
  const query = selector => document.querySelector(selector);
  const data = JSON.parse(query('#batch-source').textContent);
  const id = location.pathname.split('/').at(-2);
  const board = id==='sprites', canvas = id==='canvas';
  const root = '../../demos/batch/';
  const number = n => n.toLocaleString('en-US');
  const bytes = n => (n>0?'+':'')+number(n)+' B';
  const frame=query('figure'), picture=query('.method-picture');
  const article=query('article'), proof=article.querySelector('details');
  const check=query('.scene-check');
  const amount=query('article strong'), labels=article.querySelectorAll('label');
  const current=query('#original img'), candidate=query('figure div:first-child img');
  const heading=query('article h2'), select=document.createElement('select');
  const toolbar=document.createElement('div'), hint=document.createElement('div');
  const stats=document.createElement('div'), choices=document.createElement('div');
  let index=0, clicked=false, metrics;
  document.body.dataset.capture=id;
  select.setAttribute('aria-label','选择对比指标');
  toolbar.className='capture-pick';
  choices.className='views';
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label',board?'图集配置':canvas?'屏幕方向':'相机角度');
  hint.className='capture-hint';
  hint.setAttribute('aria-live','polite');
  stats.className='capture-cost';
  stats.setAttribute('aria-live','polite');
  toolbar.append(choices);
  frame.before(toolbar);
  frame.after(hint);
  // The film explains the shared atlas. Each wipe focuses on its own difference.
  const method=query('article > p');
  heading.replaceChildren(select);
  amount.setAttribute('aria-live','polite');
  const names = board ? ['调优图集','普通图集'] : canvas ? ['横屏','竖屏'] : ['原机位','旋转 25°'];
  const pickers = names.map((name,i)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>{index=i; render()};
    choices.append(button);
    return button;
  });
  const tap=document.createElement('button');
  if(board){
    tap.onclick=()=>{clicked=!clicked;render()};
    toolbar.append(tap);
    query('header small').textContent='WebGL 实测';
  }
  const dimensions=document.createElement('small');
  if(!board) toolbar.append(dimensions);
  const reset=document.createElement('button');
  reset.textContent='重置';
  reset.className='capture-reset';
  reset.onclick=()=>{
    index=0;
    clicked=false;
    select.selectedIndex=0;
    document.querySelector('[data-cut="50"]').click();
    const minus=query('#minus');
    for(let n=0;n<3 && !minus.disabled;n++) minus.click();
    render();
  };
  query('.tools').append(reset);

  function setImages(left,right,raw,trial) {
    current.src=left;
    candidate.src=right;
    current.alt=raw+' · '+names[index];
    candidate.alt=trial+' · '+names[index];
    frame.querySelector('b').textContent=raw;
    frame.querySelector('b+b').textContent=trial;
    labels[0].firstChild.textContent=raw;
    labels[1].firstChild.textContent=trial;
  }

  // The second captures are byte-identical within each pair. Store each such pair once.
  function fixture() {
    const view=data[index];
    const alt=root+(canvas?'portrait.png':'turned.png');
    frame.classList.toggle('portrait',canvas&&!!index);
    dimensions.textContent=canvas&&index?'720 × 1280':'1280 × 720';
    setImages(index?alt:'before.png',index?alt:'after.png',canvas?'散图':'逐个',canvas?'图集':'合批');
    hint.textContent=view.pixels ? number(view.pixels)+' 像素不同' :
      canvas ? '画面一致 · '+view.targets[1]+' 个点击目标' : '画面一致 · 网格内存增加 '+number(view.meshBytes[1]-view.meshBytes[0])+' B';
    const rows = [['每帧 Draw Call',view.draws,'次']];
    if (canvas) {
      rows.push(['实际纹理页',view.atlasPages,'页'],['射线目标',view.targets,'个']);
      stats.textContent='临时页 512 × 512，图标占 37.5%。原图 393,216 B，另加临时页 1,048,576 B。';
    } else {
      rows.push(['引用网格内存',view.meshBytes,'B']);
      stats.textContent='35 个方块共用 1 份材质，合批后仍保留 35 个渲染器。';
    }
    rows.push(['每帧 SetPass',view.passes,'次'],['三角形',view.triangles,'个']);
    return rows;
  }

  function badges() {
    const key=index?'ordinary':'tuned', target=data[key], page=target.page;
    const before=clicked?root+'current-selected.webp':'before.webp';
    const after=clicked?root+key+'-selected.webp':index?root+'ordinary.webp':'after.webp';
    setImages(before,after,'散图',index?'普通':'调优');
    tap.textContent=clicked?'还原徽章':'点击首枚';
    tap.setAttribute('aria-pressed',String(clicked));
    tap.setAttribute('aria-label',clicked?'还原第一枚橙色徽章':'回放点击第一枚橙色徽章');
    const error=clicked?target.selectedRGB:target.meanRGB;
    hint.textContent=clicked ? '首枚旋转 18°，缩至 76%' : '120 个按钮 · 15 种徽章';
    const change=target.download-data.current.download;
    hint.dataset.warn=String(change>0);
    if(change>0)hint.textContent+=' · 压缩包 '+bytes(change);
    stats.dataset.warn=String(change>0);
    stats.textContent=`平均 RGB 差 ${error.toFixed(3)}/255 · ${page.format.replace('_',' ').replace('x','×')} · 图集占用 ${(page.fill*100).toFixed(2)}% · 压缩包 ${bytes(change)}`;
    return [
      ['每帧 Draw Call','draws','次'],['压缩 Build','download','B'],
      ['存活 2D 纹理','textures','张'],['2D 纹理存储','textureBytes','B']
    ].map(([name,field,unit])=>[name,[data.current[field],target[field]],unit]);
  }

  function chart() {
    const [name,values,unit]=metrics[select.selectedIndex];
    const [a,b]=values, delta=b-a;
    const percent=(Math.abs(delta)*100/a).toFixed(1);
    amount.textContent=delta===0?'相同':unit==='B'?bytes(delta):(delta<0?'−':'+')+percent+'%';
    amount.dataset.warn=String(delta>0);
    labels.forEach((label,j)=>{
      label.lastChild.textContent=number(values[j])+' '+unit;
      label.querySelector('em').style.width=100*values[j]/Math.max(a,b,1)+'%';
    });
    proof.querySelector('p').textContent=`${name} · ${number(b)} − ${number(a)} = ${number(delta)} ${unit}`;
  }

  function render() {
    pickers.forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
    metrics=board?badges():fixture();
    if(!select.options.length) for(const [name] of metrics) select.add(new Option(name));
    const [a,b]=metrics[0][1];
    const pair=window.qinCaseDemo({id,index,a,b,x:0,choice:names[index],portion:100,layout:clicked});
    const captions=board?['原图局部','512 × 256 实际页']:canvas?['图标位置','图集排布 · 示意']:['方块 35 次 · 示意','合批 1 次 · 示意'];
    picture.innerHTML=pair.map((svg,i)=>`<div>${svg}<span>${captions[i]}</span></div>`).join('');
    proof.innerHTML='<summary>原理与数据</summary><p></p><dl>'+
      metrics.map(([name,[a,b]])=>`<dt>${name}</dt><dd>${number(a)} → ${number(b)}</dd>`).join('')+
      '</dl><p>'+(board?
        (index?'240 px 原图打包后增大。':'仅橙色徽章缩至 128 px，其他 14 种仍为 60 px。')+
        '压缩 Build 与纹理存储分别计量。测于 WebGL 2，未测手机。':
        canvas?'临时页按 RGBA32 首层计算，横竖屏计数均含相机。射线目标是配置记录。':
        '每帧总数包含方块之外的绘制。内存只统计被引用的网格对象。')+'</p>';
    if (!board) stats.textContent+=' 预热 12 帧，采样 24 帧。';
    proof.append(stats,method,check);
    chart();
  }
  select.onchange=chart;
  render();
})();
