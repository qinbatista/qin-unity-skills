// Keep raw observations, conditional examples and acceptance rules separate.
(function showComparison(){
  'use strict';
  const el = id=>document.getElementById(id);
  const id = document.body.dataset.case;
  const mark = el('mark').textContent;
  const input=el('input'), share=el('share');
  const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:7});
  // Open on a visible change where the first captured state is the reference.
  const initial=({hits:1,emit:2,floor:1,leases:1,tail:1,'first-use':1,depth:1})[id]??0;
  let current=initial, unmount;
  el('home').hidden=window!==window.top;
  if(model.capture)document.body.classList.add('native-views');
  el('pick').textContent=model.pick;
  el('limit').textContent=model.limit;
  el('proof').textContent=model.source;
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
    if(model.player)return model.player.label;
    const observed={hud:x===1,pool:i===0&&x===8,active:!i,logs:!i&&x===128,passes:!i};
    if(id in observed)return observed[id]?'Unity 实测':'参数演算';
    if(id==='pickup')return 'M3 Max 编辑器实测';
    if(id==='tint')return '断言 + 估算';
    if(id==='emit')return 'Unity 行为验证';
    if(id==='chunk'||id==='world')return 'M4 编辑器实测';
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
        explain(x ? '第 '+x+' 轮 · 同一预制体' : model.player.samples.length+' 轮中位数 · 同一预制体',
          i ? '同时激活两个实例' : '复用同一预制体',
          i ? ['克隆两个','一起激活两个'] : ['包已卸载','持有源句柄']);
        break;
      case 'leases':explain('实例句柄','剩余 '+b+' 个');break;
      case 'late':
        explain(i===2?'修正资源键':'回调处理',['释放旧实例','保留新实例','重试成功'][i],
          i===2?['首次取得','重试取得']:['本次返回','本次保留']);break;
      case 'bundle':
        explain('这个可选包的加载状态',['未选时不加载','选中后才加载','保留目录，释放包'][i],
          [['直接引用','只存资源键'],['选中前','选中后'],['释放前','释放后']][i]);break;
      case 'tail':if(!i)explain('活跃区间中位数','低于计时分辨率');break;
      case 'hits':explain('蓝点可见性',['靠近右边缘','移至画面左侧','粒子已回收'][i],['初始蓝色像素',choice]);break;
      case 'emit':explain('当前存活粒子',b+' 个',['前两次爆发',choice]);break;
      case 'chunk':case 'world':result.warn=b>a;break;
      case 'pickup':
        result.captions=[i===3?'禁止休眠':'休眠 · 点查询',['停算 · 遍历','停算 · 网格','Static · 点查询','允许休眠'][i]];
        result.warn=b>a;
        break;
      case 'depth':explain('射线检测',i?'深度错开':'命中 · 25%',['发出射线',choice]);break;
      case 'actors':result.text=['全部固定','仅 1 个受力','平台由脚本驱动'][i];break;
      case 'grid':if(i)explain('逐对验证','命中集合一致',['全量命中','网格命中']);break;
      case 'strip':result.captions=state.note.split(' → ');result.warn=delta>0;break;
      case 'first-use':if(i)result.captions=['首屏累计','首次使用累计'];break;
      case 'pacing':explain('连续三个一秒窗口',verdict,['过载阈值','模拟耗时']);result.warn=b>a&&Number(share.value)>=50;break;
      case 'parity':case 'saver':case 'budget':case 'retry':
        result.warn=/拦截|超出/.test(verdict);break;
    }
    return result;
  }
  function render(){
    if(typeof unmount==='function')unmount();
    const i=current, x=Number(input.value), choice=model.items[i][0];
    buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===i)));
    el('value').textContent=id==='load' ? (x ? '第 '+x+' 轮' : '中位数') : number(x)+(model.range?.[5]||'');
    const portion=share?Number(share.value):100;
    if(share)el('portion').textContent=portion+'%';
    const state=update(i,x,model.items[i],portion), {a,b,note,formula}=state;
    const report=reading(i,x,choice,state);
    el('mark').textContent=evidence(i,x);
    el('metric').textContent=report.label;
    el('result').textContent=report.text;
    el('result').toggleAttribute('data-warn',report.warn);
    el('formula').textContent=formula;
    el('note').textContent=id==='strip'?['两组相机均关闭后处理，右侧剔除未用后处理变体。','DiskSizeLTO → DiskSizeMaxLTO','URP Unlit → 单 Pass 材质','只过滤确认未使用的变体。','开启显式异常，体积增加。'][i]:note;
    drawRule(el('diagram'),id,i,x,a,b,choice,portion);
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
      const count=document.createElement('b'),unit=document.createElement('small');
      unit.textContent=report.units[j];
      count.append(number(v),' ',unit);
      figure.append(caption,scenes[j],count);
      if(model.capture){
        const {setPass,triangles}=demo.nativeViews[j], meta=document.createElement('p');
        meta.className='counters';
        meta.textContent='SetPass '+setPass+' · '+triangles+' 三角形';
        figure.append(meta);
      }
      if(report.scale){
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
