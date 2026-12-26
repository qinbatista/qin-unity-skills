// The clock uses illustrative units. Each row starts only when its own prerequisites succeed.
const goldPlan = (() => {
  'use strict';
  const pages = {
    arrival: {
      kind:'本地优先',
      options:{normal:'正常联网',slow:'弱网登录',strict:'必须联网',offline:'登录超时',partial:'进度超时',switch:'切换账号',conflict:'存档冲突'},
      rules:[
        '启动配置就绪后并行读设备档、载入营地和登录。先验证本机档的归属，普通淘金不等云端。',
        '同一账号只恢复一次，金币与进度并行。必须联网的玩法等身份和必需数据就绪再放行，支付另验钱包。',
        '首次无有效档时，按产品规则建本地档或等重连。超时保留已验证的本机档。联网专属操作保持锁定，恢复网络后只重试失败项。冲突先保留两份记录，禁止直接覆盖。',
        '切换账号先撤销旧绑定。按账号和请求代次接收回包，旧结果不得写入新档。'
      ]
    },
    distribution: {
      kind:'远程接入方案',
      options:{fresh:'首次下载',cached:'缓存命中',bad:'资源包损坏',metered:'流量受限'},
      rules:[
        '当前游戏分组走本地路径。接入远程分发时，启动配置、营地、转场和重试界面留在安装包里。',
        '先核对客户端与目录版本，再查选中河段的缺失字节。共用依赖只取一次，零字节直接复用。',
        '受限网络先征得同意。文件校验成功再发布缓存，失败保留可用版本。下载到磁盘后仍要加载和绑定。',
        '商店、活动和其他河段按需取。退出场景释放实例及句柄，保留可复用的磁盘缓存。'
      ]
    },
    preload: {
      kind:'选河预载方案',
      options:{normal:'确认出发',cancel:'取消出发',blocked:'准入未通过',failed:'场景加载失败'},
      rules:[
        '预取共用配置与本河段依赖。取消或改选时撤销旧请求，释放临时句柄，不动当前营地。',
        '点出发时复查 CanEnterRiver、体力与装备。进度和资源就绪、账号匹配才能通过，重复点击只受理一次。',
        '先盖住营地，再加载并激活目标场景。确认河谷界面已绑定、首帧可见并能响应输入，再交还控制权。',
        '加载失败保留转场恢复入口。只重试本次目标，不重复扣费。退回营地时释放河谷场景与临时资源。'
      ]
    }
  };

  function build(page,mode,recovery=false) {
    if (!Object.hasOwn(pages,page) || !Object.hasOwn(pages[page].options,mode)) throw Error('Unknown startup example');
    const rows=[];
    function add(id,name,duration,deps=[],end='完成',recover=false) {
      const parents=deps.map(key=>rows.find(row=>row.id===key));
      if(parents.includes(undefined)) throw Error('Unknown prerequisite '+id);
      const start=parents.some(r=>!r.ok&&!recover)?Infinity:Math.max(0,...parents.map(r=>r.end));
      const ok=Number.isFinite(start)&&!['超时','损坏','冲突','拒绝','失败','取消','已作废','待同意'].includes(end);
      rows.push({id,name,start,end:start+duration,ok,label:end,deps});
    }
    if(page==='arrival') {
      add('base','启动配置',1);
      add('device','本机存档',1.6,['base']);
      add('camp','营地界面',2.5,['base'],'可浏览');
      if(mode==='switch'){
        add('old','原账号请求',6.4,['base'],'已作废');
        add('bind','新档绑定',2.7,['device'],'新账号');
      }else if(mode==='offline'){
        add('timeout','平台登录',4,['base'],'超时');
        if(recovery)add('bind','重试登录',1.6,['timeout'],'已恢复',true);
      }else add('bind','平台登录',mode==='slow'||mode==='strict'?7:2.4,['base'],'已登录');
      const binding=mode==='offline'&&!recovery?'timeout':'bind';
      add('coins','金币同步',2.2,[binding,'device']);
      add('progress','进度同步',3.6,[binding,'device'],mode==='conflict'?'冲突':mode==='partial'?'超时':'完成');
      if(mode==='partial'&&recovery)add('resume','重试进度',2,['progress'],'已恢复',true);
    } else if(page==='distribution') {
      add('base','随包营地',1.8,[],'可浏览');
      add('catalog','目录匹配',1.3);
      add('cache','河段缓存',1,['catalog'],mode==='cached'?'命中':'缺包');
      if(mode==='cached')add('ready','河段依赖',1.1,['cache'],'已复用');
      else {
        if(mode==='metered')add('consent','流量确认',1,['cache'],recovery?'同意':'待同意');
        add('fetch','河段下载',3.8,mode==='metered'?['consent']:['cache']);
        add('verify','文件校验',1,['fetch'],mode==='bad'?'损坏':'通过');
        if(mode==='bad'&&recovery)add('repair','重取并校验',4.8,['verify'],'通过',true);
        add('ready','写入缓存',.6,mode==='bad'&&recovery?['repair']:['verify'],'可加载');
      }
    } else {
      add('pick','选择河段',1);
      add('prefetch','预取依赖',2.8,['pick'],mode==='cancel'||mode==='blocked'?'取消':'完成');
      add('gate','出发检查',2,['pick'],mode==='blocked'?'拒绝':mode==='cancel'?'取消':'通过');
      add('scene','切换场景',2.5,['prefetch','gate'],mode==='failed'?'失败':'已激活');
      if(mode==='failed'&&recovery)add('retry','重试切换',2.5,['scene'],'已激活',true);
      add('ui','河谷交互',1.4,mode==='failed'&&recovery?['retry']:['scene'],'可操作');
    }
    const duration=Math.max(...rows.map(r=>Number.isFinite(r.end)?r.end:0));
    return {page,mode,recovery,rows,duration};
  }
  function state(plan,time) {
    const {page,mode,recovery,rows,duration}=plan;
    const now=Math.min(duration,Math.max(0,time));
    const by=id=>rows.find(r=>r.id===id);
    const done=id=>by(id)?.end<=now;
    const passed=id=>done(id)&&by(id).ok;
    const progress=rows.map(r=>now>=r.end?1:now<=r.start?0:(now-r.start)/(r.end-r.start));
    const result=(place,action,button,river=false)=>({place,action,button,river,progress});
    if(page==='arrival'){
      if(!passed('camp')||!passed('device'))return result('启动中','','准备营地');
      if(mode==='switch'&&!passed('bind'))return result('换号中','','切换存档');
      if(done('timeout')&&!recovery)return result('营地 · 离线','next','离线选河');
      if(mode==='conflict'&&done('progress'))return result('保留本机档','inspect','查看冲突');
      if(mode==='partial'&&done('progress')&&!recovery)return result('进度待同步','next','选择河段');
      if(!passed('coins')||!(passed('progress')||passed('resume'))){
        if(mode==='strict')return result('仅可浏览','',passed('bind')?'等待在线数据':'等待登录');
        return result('营地 · 本机档','next','选择河段');
      }
      return result('营地 · 已同步','next','选择河段');
    }
    if(page==='distribution'){
      if(passed('ready'))return result('河段已缓存','next','准备出发');
      if(done('consent')&&!recovery)return result('等待许可','retry','允许下载');
      if(done('verify')&&!recovery&&mode==='bad')return result('校验失败','retry','重取坏包');
      return result(passed('base')?'营地 · 可浏览':'启动中','','准备河段');
    }
    if(mode==='cancel'&&done('gate'))return result(done('prefetch')?'已释放预载':'撤销中',done('prefetch')?'reset':'','重新选河');
    if(mode==='blocked'&&done('gate'))return result('留在营地','inspect','查看条件');
    if(mode==='failed'&&done('scene')&&!recovery)return result('加载失败','retry','重试进场');
    if(passed('ui'))return result('河谷 · 可操作','pan','淘一盘金',true);
    if(passed('prefetch')&&passed('gate'))return result('转场中','','准备河谷',passed('scene')||passed('retry'));
    return result('营地 · 选河','','预载中');
  }
  return {pages,build,state};
})();

if (typeof document !== 'undefined') {
  mountStartup();
}

function mountStartup() {
  'use strict';
  const get=id=>document.getElementById(id);
  const key=new URLSearchParams(location.search).get('case');
  const page=Object.hasOwn(goldPlan.pages,key)?key:'arrival';
  const intro=get(page).content.cloneNode(true);
  document.body.dataset.case=page;
  document.querySelector('p.check').replaceWith(intro.querySelector('p.check'));
  get('intro').append(intro);
  document.title=document.querySelector('h1').textContent+' · Gold Panner';
  const spec=goldPlan.pages[page], select=get('scenario'), clock=get('clock'), toggle=get('toggle');
  const game=get('game'), action=get('act'), badge=get('place');
  const extra=get('extra');
  const travel={arrival:'58',distribution:'59'};
  let plan,rows,view,time=0,previous=0,frame=0,browsing=false,won=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  get('kind').textContent=spec.kind;
  get('valley').innerHTML=goldCreek(page);
  for(const [id,label] of Object.entries(spec.options))select.add(new Option(label,id));
  for(const text of spec.rules){
    const li=document.createElement('li');
    li.textContent=text;
    get('rules').append(li);
  }
  function show(){
    view=goldPlan.state(plan,time);
    clock.value=Math.round(1000*time/plan.duration);
    clock.setAttribute('aria-valuetext',Math.round(time*100/plan.duration)+'%');
    game.classList.toggle('river',view.river);
    game.classList.toggle('curtain',view.place==='转场中');
    game.classList.toggle('won',won);
    const retry=view.place==='营地 · 离线'||view.place==='进度待同步';
    if(retry)browsing=false;
    game.classList.toggle('bag',browsing);
    extra.hidden=page!=='arrival'||(!view.action&&plan.mode!=='strict')||view.progress[2]!==1;
    const label=retry?(plan.mode==='partial'?'重试进度':'重试登录'):browsing?'收起背包':'查看背包';
    if(extra.textContent!==label)extra.textContent=label;
    const button=won?'返回营地':view.button;
    const place=won?'金砂 +1':browsing?'背包 · 本机档':view.place;
    if(badge.textContent!==place)badge.textContent=place;
    if(action.textContent!==button)action.textContent=button;
    action.disabled=!view.action;
    rows.forEach(({node,span,state},i)=>{
      const r=plan.rows[i],fraction=view.progress[i];
      const pending=time<r.start;
      const status=fraction===1?(r.ok?'done':'failed'):pending?'pending':'running';
      const label=fraction===1?r.label:pending?'等待':'进行中';
      if(state.textContent!==label)state.textContent=label;
      if(node.dataset.state!==status)node.dataset.state=status;
      span.style.transform='scaleX('+fraction+')';
    });
  }
  function tick(now){
    if(previous)time=Math.min(plan.duration,time+Math.min(now-previous,150)/890);
    previous=now;
    show();
    if(time>=plan.duration)playing(false);
    else frame=requestAnimationFrame(tick);
  }
  function playing(on){
    cancelAnimationFrame(frame);
    previous=0;
    const label=on?'暂停':'播放';
    toggle.setAttribute('aria-label',label);
    toggle.title=label;
    toggle.querySelector('path').setAttribute('d',on?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3L21 12 6 21Z');
    frame=on?requestAnimationFrame(tick):0;
    game.classList.toggle('paused',!on);
  }
  function load(recover=false){
    const elapsed=time;
    plan=goldPlan.build(page,select.value,recover);
    time=reduced?plan.duration:recover?elapsed:0;
    won=false;
    browsing=false;
    get('tracks').replaceChildren();
    rows=plan.rows.map(r=>{
      const node=document.createElement('div');
      node.innerHTML='<b></b><div class="axis"><div class="bar"><i></i></div></div><span></span>';
      node.querySelector('b').textContent=r.name;
      const span=node.querySelector('i');
      const right=Number.isFinite(r.end)?r.end:plan.duration;
      const left=Number.isFinite(r.start)?r.start:0;
      span.parentElement.style.marginLeft=(left/plan.duration*100)+'%';
      span.parentElement.style.width=((right-left)/plan.duration*100)+'%';
      get('tracks').append(node);
      return {node,span,state:node.querySelector('span')};
    });
    show();
    playing(!reduced);
  }
  select.onchange=()=>load();
  get('restart').onclick=()=>{load();time=0;show();playing(true)};
  toggle.onclick=()=>{
    if(time>=plan.duration){get('restart').click();return}
    playing(!frame);
  };
  clock.oninput=()=>{
    playing(false);
    won=browsing=false;
    time=plan.duration*clock.valueAsNumber/1000;
    show();
  };
  function go(number){
    const link=document.createElement('a');
    link.target='_top';
    link.href='../../index.html#case='+number;
    link.click();
  }
  extra.onclick=()=>{
    if(view.place==='营地 · 离线'||view.place==='进度待同步'){load(true);return}
    browsing=!browsing;
    show();
  };
  action.onclick=()=>{
    if(won){go('57');return}
    if(view.action==='next')go(view.place==='营地 · 离线'?'59':travel[page]);
    else if(view.action==='retry')load(true);
    else if(view.action==='reset'){select.selectedIndex=0;load()}
    else if(view.action==='inspect'){
      const details=document.querySelector('details');
      details.open=true;
      details.querySelector('li:nth-child('+(page==='arrival'?3:2)+')').scrollIntoView({block:'nearest'});
    } else if(view.action==='pan'){won=true;show()}
  };
  window.addEventListener('pagehide',()=>playing(false));
  load();
}
