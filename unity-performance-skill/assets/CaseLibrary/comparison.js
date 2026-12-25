// Keep raw observations, conditional examples and acceptance rules separate.
(function showComparison(){
  'use strict';
  const el = id=>document.getElementById(id);
  const id = document.body.dataset.case;
  const mark = el('mark').textContent;
  const input=el('input'), share=el('share');
  const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:7});
  // Open on a visible change where the first captured state is the reference.
  const initial=({hits:1,emit:2,floor:1,leases:1,tail:1,'first-use':1,world:1,depth:1})[id]??0;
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
    const observed={hud:x===1,pool:i===0&&x===8,active:!i,logs:!i&&x===128,passes:!i,bundle:i<2};
    if(id in observed)return observed[id]?'Unity 实测':'参数演算';
    if(id==='tint')return '断言 + 估算';
    if(['emit','leases','late'].includes(id))return 'Unity 行为验证';
    if(id==='chunk')return i?'记录 + 演算':'Unity 实测';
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
      case 'load':explain('本次操作', ['命中同一资源','克隆两份','激活一份'][i],['首次读取',choice]);break;
      case 'leases':explain('存活句柄','剩余 '+b+' 个');break;
      case 'late':explain('回调处理',i?'保留新实例':'释放旧实例',['本次返回','本次保留']);break;
      case 'bundle':if(i===2)explain('按需加载','各加载 1 个包');break;
      case 'tail':if(!i)explain('活跃区间中位数','低于计时分辨率');break;
      case 'hits':explain('蓝点可见性',['靠近右边缘','移至画面左侧','粒子已回收'][i],['初始蓝色像素',choice]);break;
      case 'emit':explain('当前存活粒子',b+' 个',['前两次爆发',choice]);break;
      case 'chunk':
        if(!i)explain('分块调度','仍更新 3,000 人',['角色数量','调度分块'],['人','块']);
        else explain('两轮跟随','共享 2 次快照',['逐人读取 · 估算','共享目标']);
        break;
      case 'world':explain('同坐标点查询',i?'跨世界隔离':'找到支撑物',['已知支撑物',choice]);break;
      case 'pickup':explain('当前归属',['仅一人认领','认领已撤销','新编号生效'][i],['参与角色','有效认领'],['人','份']);break;
      case 'depth':explain('射线检测',i?'深度错开':'命中 · 25%',['发出射线',choice]);break;
      case 'actors':explain('角色状态',i?'两人均启用':'仅领队启用');break;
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
    el('value').textContent=number(x)+(model.range?.[5]||'');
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
