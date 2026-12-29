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
  const amount=query('article strong'), labels=document.querySelectorAll('article label');
  const current=query('#original img'), candidate=query('figure div:first-child img');
  const heading=query('article h2'), select=document.createElement('select');
  const toolbar=document.createElement('div'), hint=document.createElement('div');
  const choices=document.createElement('div');
  let index=0, clicked=false, metrics;
  document.body.dataset.capture=id;
  select.setAttribute('aria-label','选择对比指标');
  toolbar.className='capture-pick';
  choices.className='views';
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label',board?'图集配置':canvas?'屏幕方向':'相机角度');
  hint.className='capture-hint';
  hint.setAttribute('aria-live','polite');
  toolbar.append(choices);
  frame.before(toolbar);
  frame.after(hint);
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
  }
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
    setImages(index?alt:'before.png',index?alt:'after.png',canvas?'散图':'逐个',canvas?'图集':'合批');
    hint.textContent=view.pixels ? number(view.pixels)+' 像素不同' : '';
    const rows = [['每帧 Draw Call',view.draws,'次']];
    if (canvas) {
      rows.push(['实际纹理页',view.atlasPages,'页'],['射线目标',view.targets,'个']);
    } else {
      rows.push(['引用网格内存',view.meshBytes,'B']);
    }
    rows.push(['每帧 SetPass',view.passes,'次'],['三角形',view.triangles,'个']);
    return rows;
  }

  function badges() {
    const key=index?'ordinary':'tuned', target=data[key];
    const before=clicked?root+'current-selected.webp':'before.webp';
    const after=clicked?root+key+'-selected.webp':index?root+'ordinary.webp':'after.webp';
    setImages(before,after,'散图',index?'普通':'调优');
    tap.textContent=clicked?'还原徽章':'点击首枚';
    tap.setAttribute('aria-pressed',String(clicked));
    tap.setAttribute('aria-label',clicked?'还原第一枚橙色徽章':'回放点击第一枚橙色徽章');
    const change=target.download-data.current.download;
    hint.dataset.warn=String(change>0);
    hint.textContent=change>0 ? '压缩包 '+bytes(change) : '';
    return [
      ['每帧 Draw Call','draws','次'],['压缩 Build','download','B'],
      ['存活 2D 纹理','textures','张'],['2D 纹理存储','textureBytes','B']
    ].map(([name,field,unit])=>[name,[data.current[field],target[field]],unit]);
  }

  function chart() {
    const [,values,unit]=metrics[select.selectedIndex];
    const [a,b]=values, delta=b-a;
    const percent=(Math.abs(delta)*100/a).toFixed(1);
    amount.textContent=delta===0?'相同':unit==='B'?bytes(delta):(delta<0?'−':'+')+percent+'%';
    amount.dataset.warn=String(delta>0);
    labels.forEach((label,j)=>{
      label.lastChild.textContent=number(values[j])+' '+unit;
      label.querySelector('em').style.width=100*values[j]/Math.max(a,b,1)+'%';
    });
  }

  function render() {
    pickers.forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
    metrics=board?badges():fixture();
    if(!select.options.length) for(const [name] of metrics) select.add(new Option(name));
    const [a,b]=metrics[0][1];
    const pair=window.qinCaseDemo({id,index,a,b,x:0,choice:names[index],portion:100,layout:clicked});
    picture.innerHTML=pair.map(svg=>`<div>${svg}</div>`).join('');
    chart();
  }
  select.onchange=chart;
  render();
})();
