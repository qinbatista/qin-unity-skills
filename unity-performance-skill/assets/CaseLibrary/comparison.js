// Keep raw observations, conditional examples and acceptance rules separate.
(function showComparison(){
  'use strict';
  const el = id=>document.getElementById(id);
  const id = document.body.dataset.case;
  const mark = el('mark').textContent;
  const input=el('input'), share=el('share');
  const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:7});
  // Open on a visible change where the first captured state is the reference.
  const initial=({hits:1,emit:2,floor:1,leases:1,tail:1,'first-use':1})[id]??0;
  let current=initial, unmount;
  const diagram=el('diagram');
  if(el('home'))el('home').hidden=window!==window.top;
  if(model.capture)document.body.classList.add('native-views');
  el('options').setAttribute('aria-label',model.pick);
  if(diagram){
    el('limit').textContent=model.limit;
    el('proof').textContent=model.source;
  }
  const buttons=model.items.map(([name],i)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>{current=i;render()};
    el('options').append(button);
    return button;
  });
  if(model.range){
    const [title,min,max,step,value]=model.range;
    el('factor').textContent=title;
    Object.assign(input,{min,max,step,value});
  }else el('range').hidden=true;
  // A changed input is a projection unless the selected observation was actually captured.
  function evidence(i,x){
    if(id==='leases'||id==='late')return model.player.label.replace('断言','记录');
    if(model.player)return model.player.label.replace('断言','验证');
    if(id==='saver')return '模拟';
    const observed={hud:x===1,pool:i===0&&x===8,active:!i,logs:!i&&x===128,passes:!i};
    if(id in observed)return observed[id]?'Unity 实测':'参数演算';
    if(id==='tint')return '断言 + 估算';
    if(id==='emit')return 'Unity 行为验证';
    if(mark==='WebGL 实测')return ['network','cache','cpu','first-use'].includes(id)?'浏览器单轮实测':'WebGL 构建实测';
    return mark.replace('Unity 记录 · ','Unity ');
  }
  function reading(i,x,choice,state){
    const {a,b,metric,label,verdict}=state;
    const delta=b-a;
    const signed=(delta===0?'相同':(delta<0?'−':'+')+number(Math.abs(delta))+' '+metric);
    const result = {label, captions:model.labels, units:[metric,metric], text:verdict||signed, warn:false, scale:true};
    function explain(label,text,captions,units){
      Object.assign(result,{label,text,scale:false});
      if(captions)result.captions=captions;
      if(units)result.units=units;
    }
    if(model.capture){
      const [,,,,left,right,,,changed]=model.items[i];
      result.captions=[left,right];
      result.warn=changed>0;
      if(changed)result.text='复核 · '+number(changed)+' 像素不同';
      else if(delta===0)result.text='提交不变';
      else result.text='少 '+number(-delta)+' 次 · 画面一致';
    }
    switch(id){
      case 'hud':
        if(i)explain('累计写入',b+' 次',['可见期间','含两次重挂']);
        else result.warn=delta>0;
        break;
      case 'alloc':
        if(i)explain('冷启动 · 一次筛选','首次分配 1 次',['空操作','首次筛选']);
        break;
      case 'logs':result.captions=['先拼接',i?'开关开启':'开关关闭'];break;
      case 'load':
        explain('',i ? '克隆后一起激活' : '保留句柄，复用预制体',
          i ? ['克隆两个','一起激活两个'] : ['包已卸载','持有源句柄']);
        break;
      case 'leases':explain('',['共用一份贴图','释放 A，保留 B','两个实例都已释放'][i]);break;
      case 'late':explain('',i?'显示新皮肤':'释放过期实例',['本次返回','本次保留']);break;
      case 'bundle':
        explain('',['未选中，不加载','进洞再加载','退出即释放'][i],
          [['直接引用','只存地址'],['进洞前','进洞后'],['退出前','退出后']][i],['个包','个包']);break;
      case 'tail':if(!i)explain('活跃区间中位数','低于计时分辨率');break;
      case 'hits':explain('蓝点可见性',['靠近右边缘','移至画面左侧','粒子已回收'][i],['初始蓝色像素',choice]);break;
      case 'emit':explain('当前存活粒子',b+' 个',['前两次爆发',choice]);break;
      case 'strip':result.captions=state.note.split(' → ');result.warn=delta>0;break;
      case 'first-use':if(i)result.captions=['进入游戏','拾取后'];break;
      case 'pacing':explain('连续三个一秒窗口',verdict,['过载阈值','模拟耗时']);result.warn=b>a&&Number(share.value)>=50;break;
      case 'saver':result.warn=delta>0;break;
      case 'budget':
        result.warn=/拦截|超出/.test(verdict);break;
    }
    return result;
  }
  // A lifecycle state, a different network, or a threshold is not an optimization.
  function costPair(i, state, report) {
    const {a,b,metric} = state;
    const condition = ['floor','versions','network','cpu','first-use'].includes(id);
    const measured = model.capture || ['pool','active','logs','tint','passes','water','strip','cache','saver','budget'].includes(id)
      || (['load','bundle','hud','alloc'].includes(id) && !i) || (id==='tail' && i>0);
    if (!measured && !condition) return null;
    const diff = costChange(a,b,report.units[0] || metric);
    const failed = model.capture && model.items[i][8]>0;
    const tags = condition || failed ? ['基准','对照'] : ['优化前','优化后'];
    if (condition || failed) diff.text = diff.text.replace('节省','减少');
    const keepVerdict = failed || id==='budget' || id==='load' || id==='bundle';
    if (!keepVerdict) report.text = diff.verb+' '+diff.amount;
    if (condition || failed) report.text = report.text.replace('节省','减少');
    report.warn = report.warn || diff.direction>0;
    return {diff,tags,keepVerdict};
  }
  function render(){
    if(typeof unmount==='function')unmount();
    const i=current, x=Number(input.value), choice=model.items[i][0];
    buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===i)));
    el('value').textContent=id==='load' ? (x ? '第 '+x+' 轮' : model.player.samples.length+' 轮中位数') : number(x)+(model.range?.[5]||'');
    const portion=share?Number(share.value):100;
    if(share)el('portion').textContent=portion+'%';
    const state=update(i,x,model.items[i],portion), {a,b,note,formula}=state;
    const report=reading(i,x,choice,state);
    const comparison = costPair(i,state,report);
    // Only a captured value reads as a result. A projection or made-up input says so beside the number.
    const tag=evidence(i,x);
    el('mark').textContent=/演算|合成|模拟|估算/.test(tag)?tag+' · 非实测':tag;
    el('metric').textContent=diagram || id==='first-use' ? report.label : '';
    // A measured pair reads like the Unity captures: change, amount, then both values on one scale.
    el('result').textContent=comparison&&!comparison.keepVerdict?'':report.text;
    el('result').hidden=!el('result').textContent;
    el('result').toggleAttribute('data-warn',report.warn);
    el('reading').querySelector('.cost-card')?.remove();
    if (comparison) {
      const card = costCard(a,b,report.units[0]||state.metric,comparison.tags);
      if (report.warn) card.dataset.direction = 1;
      // A changed condition is a difference, never a saving.
      const amount = card.querySelector('small');
      if (comparison.tags[0]==='基准') amount.textContent = amount.textContent.replace('节省','减少');
      el('result').after(card);
    }
    if(diagram){
      el('formula').textContent=formula;
      el('note').textContent=id==='strip'?['两组相机均关闭后处理，右侧剔除未用后处理变体。','DiskSizeLTO → DiskSizeMaxLTO','URP Unlit → 单 Pass 材质','只过滤确认未使用的变体。','开启显式异常，体积增加。'][i]:note;
      drawRule(diagram,id,i,x,a,b,choice,portion);
    }
    const demo={id,index:i,a,b,x,choice,portion};
    if(model.capture){
      const [,,,,,,left,right,changed] = model.items[i];
      demo.nativeViews = [left,right];
      demo.points = model.items[i][9];
      el('formula').textContent += ' RGB 差异 '+number(changed)+' 像素。';
    }
    let scenes;
    try {
      scenes=comparisonScenes(demo);
    } catch (error) {
      el('chart').textContent='演示加载失败，请检查离线文件。';
      throw error;
    }
    const pair=[a,b].map((v,j)=>{
      const figure=document.createElement('figure');
      figure.dataset.value=v;
      figure.toggleAttribute('data-warn',!!j&&report.warn);
      const caption=document.createElement('figcaption');
      caption.textContent=report.captions[j];
      if (comparison) {
        const side = document.createElement('span');
        side.className = 'cost-side';
        side.textContent = comparison.tags[j];
        caption.prepend(side);
      }
      figure.append(caption,scenes[j]);
      if (!comparison) {
        const count=document.createElement('b'),unit=document.createElement('small');
        unit.textContent=report.units[j];
        count.append(number(v),' ',unit);
        figure.append(count);
      }
      if(model.capture){
        const {setPass,triangles}=demo.nativeViews[j], meta=document.createElement('p');
        meta.className='counters';
        meta.textContent='SetPass '+setPass+' · '+triangles+' 三角形';
        figure.append(meta);
      }
      if(report.scale&&!comparison){
        const track=document.createElement('div'), fill=document.createElement('i');
        track.className='track';
        fill.style.width=(100*v/Math.max(a,b,1))+'%';
        track.append(fill);figure.append(track);
      }
      return figure;
    });
    el('chart').replaceChildren(...pair);
    unmount=window.qinCaseMounted?.(demo);
  }
  el('reset').onclick=()=>{current=initial;if(share)share.value=share.defaultValue;if(model.range)input.value=model.range[4];render()};
  if(share)share.oninput=render;
  input.oninput=render;
  render();
})();
