// Offline illustrations. Counts and timing evidence stay in the measured chart.
function drawRule(target, id, i, x, a, b, choice, portion) {
  const mint='#77e7ca', blue='#81b9ff', gold='#ffd291', red='#ff8d80', dim='#526683', ink='#132034';
  const many = (count, fn) => Array.from({length:count}, (_,j) => fn(j)).join('');
  const path = (d, color=mint, width=3) => `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rect = (x,y,w,h,c,r=3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const dot = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const move = (x,y,shape,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})">${shape}</g>`;
  const label = (x,y,s,c=mint,n=15) => `<text text-anchor="middle" fill="${c}" font-size="${n}" x="${x}" y="${y}">${s}</text>`;
  const mark = ok => dot(54,36,23,ok?mint:red) + path(ok?'M42 36l8 8 16-17':'M45 27l18 18m0-18L45 45',ink,5);
  const chip = (what,c=blue) => rect(27,10,54,52,c,9)+rect(32,15,44,42,ink,6)+
    many(4,j=>path('M21 '+(21+10*j)+'h5m56 0h5',c,4))+label(54,41,what,c,13);
  const cube = (c=blue) => `<path d="M54 8 82 21V51L54 65 26 51V21Z" fill="${c}"/>
    <path d="M54 35 82 21V51L54 65Z" fill="#192740" opacity=".28"/>`+path('M26 21l28 14 28-14M54 35v30M40 15l28 13',ink,2);
  const boxes = (n, c=mint) => many(n,j=>move(54-(n*32)/2+j*32,19,cube(c),.52));
  const tile = (c=blue) => rect(23,13,62,46,c,6)+dot(67,26,6,ink)+path('M29 50l15-17 12 12 8-6 13 11',ink,4);
  const sheet = (c=blue) => rect(33,10,42,52,c,5)+many(4,j=>rect(40,20+j*9,j===3?16:28,4,ink));
  const clock = c => dot(54,36,24,c)+dot(54,36,19,ink)+path('M54 22v15l11 6',c,4)+dot(54,36,3,c);
  const bar = (ratio,c) => rect(11,25,86,22,dim,6)+rect(14,28,80*Math.max(0,Math.min(1,ratio)),16,c,4);
  const disk = c => many(3,j=>rect(24,12+j*17,60,14,c,4)+dot(71,19+j*17,3,ink));
  const tool = c => path('M27 40v16h54V40M54 11v30L42 29M54 41l12-12',c,5);
  const loop = path('M31 18Q61-1 82 26l1-10M82 26l-12-1M77 54Q47 73 26 46l-1 10M26 46l12 1',mint,3);
  const actor = (x,y,c) => dot(x,y-8,7,c)+rect(x-10,y+1,20,13,c,5)+dot(x+2,y-9,1.8,ink);
  const actors = n => actor(36,36,blue)+(n>1?actor(72,36,gold):'');
  const burst = (x,y,c) => dot(x,y,5,c) + many(8,j=>{
    const angle=Math.PI*j/4;return dot(x+Math.cos(angle)*12,y+Math.sin(angle)*12,2.6,c);
  });
  const plane = (z,c) => path('M13 '+z+'h82',c,2)+dot(34,z,4,c);
  const slots = (n,c,cols=6,rows=3) => many(rows*cols,j=>rect(54-cols*7+(j%cols)*14,36-rows*7+Math.floor(j/cols)*14,11,11,j<n?c:dim,2));
  const bullets = (count,c) => many(count,j=>dot(54-(Math.min(count,4)-1)*10+(j%4)*20, count>4?25+Math.floor(j/4)*22:36,7,c));
  const sequence = (names, icons) => {
    const children = names.map((name,j)=>{
      const part=document.createElement('div');
      part.innerHTML='<svg viewBox="0 0 108 72" aria-hidden="true">'+icons[j]+'</svg>';
      part.append(name);
      return part;
    });
    target.setAttribute('role','img');
    target.setAttribute('aria-label','示意 · '+names.join(' → '));
    target.replaceChildren(...children);
  };
  const stop = mark(false), pass=mark(true);
  const expired = rect(21,12,66,48,ink,7)+path('M43 36h22',dim,4);
  switch(id) {
    case 'frustum': {
      const edge=i===2||i===3||i===5, outside=i===0||i===4;
      const frame=x=>rect(18,12,72,48,blue)+rect(20,14,68,44,ink)+rect(x,27,16,18,gold);
      return sequence(['包围盒',edge?'部分可见':outside?'完全在外':'可见',i===3?'误剔':outside?'剔除':'保留'],
        [frame(46),frame(edge?82:outside?92:46),i===3?stop:outside?chip('0',mint):pass]);
    }
    case 'occlusion':
      return sequence(['路障',i?'绕过墙':'墙挡住',i?'恢复绘制':'剔除'],
        [cube(gold),rect(15,34,65,6,blue)+dot(i?91:48,57,5,mint)+dot(48,14,8,gold),i?cube(gold):chip('0',mint)]);
    case 'cameras':
      return sequence(['相机',choice,i>2?'漏画':'核对主画面'],
        [rect(24,16,60,40,blue)+dot(54,36,11,ink),chip(['OFF','8 m','8 m','1.5 m','MASK'][i],gold),i>2?stop:pass]);
    case 'lod':
      return sequence(['六块挡板','一块替身',i?'查接缝':'正面一致'],
        [many(6,j=>rect(15+j*13,18,11,36,blue)),rect(15,18,76,36,mint),i?chip('2 px',gold):pass]);
    case 'instances': {
      const n=[24,6,1][i];
      return sequence([n+' 根','共享网格','路桩 1 次'],[slots(n,blue),cube(gold),chip('×'+n,mint)]);
    }
    case 'combine':
      return sequence([i===2?'三条车道':'8 块路障',i===1?'留子网格':'合并网格',i===2?'多交 192 面':a===b?'提交不变':'少 '+(a-b)+' 次'],
        [slots(i===2?24:8,blue),cube(i===1?gold:mint),i===2?chip('+192',gold):chip(b+' 次',a===b?gold:mint)]);
    case 'sorting': {
      const row=colors=>colors.map((c,j)=>rect(8+16*j,22,13,28,c)).join('');
      return sequence(['交替纹理',i===2?'保留层次':'同图相邻',i===1?'前后颠倒':'遮挡一致'],
        [row([red,mint,red,mint,red,mint]),row(i===2?[mint,red,red,red,mint,mint]:[red,red,red,mint,mint,mint]),i===1?stop:pass]);
    }
    case 'masks':
      return sequence([i===2?'圆角视口':'矩形视口','矩形裁剪',i===2?'四角溢出':'边界一致'],
        [rect(15,12,78,48,blue,i===2?20:0),rect(15,12,78,48,mint,0)+slots(6,ink,3,2),i===2?stop:pass]);
    case 'casters':
      return sequence([i===2?'画外路障':'路障投影',i?'落在路面':'落在场外',i?'保留投影':'可关闭'],
        [cube(gold),rect(18,14,72,44,blue)+rect(i?55:1,20,16,20,ink),i?stop:pass]);
    case 'blit':
      return sequence([i?'正在受击':'强度为零','跳过两遍',i?'反馈消失':'画面一致'],
        [tile(i?red:blue),path('M17 36h74m-16-14 16 14-16 14',gold,5),i?stop:pass]);
    case 'tiles':
      return sequence(['56 块地砖',i===1||i===2?'换模式':'合为一页',i===3?'有像素差':a===b?'提交不变':'少一次'],
        [move(22,2,slots(56,blue,8,7),.6),i===1?sheet(gold):sheet(mint),i===3?stop:chip(b+' 次',a===b?gold:mint)]);
    case 'hud': {
      const timeline = changes => many(60,j=>rect(10+j%12*7.5,14+Math.floor(j/12)*9,5,6,
        Math.floor(changes*(j+1)/60)>Math.floor(changes*j/60)?gold:dim,1));
      return sequence(['60 帧',x+' 次变化','写入 '+b+' 次'],[timeline(0),timeline(x),bar(.65,mint)+label(54,41,'AMMO',ink,12)]);
    }
    case 'pool':
      return sequence(['预热 '+b+' 发','发射 '+x+' 波','归还复用'],[bullets(b,blue),loop+dot(54,36,7,mint),bullets(b,mint)]);
    case 'alloc':
      return sequence([i?'空操作':'临时列表',i?'首次扩容':'清空复用',b+' 次事件'],[slots(9,gold),i?slots(12,blue):loop+rect(36,31,36,10,blue),slots(9,mint)]);
    case 'active':
      return sequence(['全部角色','维护列表','访问 '+b+' 次'],[slots(18,dim),slots(i?18:3,gold),i?slots(18,mint):slots(3,mint)]);
    case 'logs':
      return sequence(['日志开关',i?'格式化':'跳过拼接','格式化 '+b+' 次'],[rect(22,21,64,30,i?mint:dim,15)+dot(i?71:37,36,11,'white'),i?sheet(gold):stop,chip(i?'LOG':'0',i?mint:dim)]);
    case 'tint':
      return sequence(['共享材质','独立着色',i?'保留一个':'共用一份'],[dot(54,36,24,'#dae7ff'),dot(37,36,13,red)+dot(71,36,13,mint),(i?'':actor(36,36,red))+actor(72,36,mint)]);
    case 'load':
      return sequence(i?['持有源句柄','克隆两份','一起激活']:['卸载后读取','保留源句柄','同键命中'],i?[chip('ID',gold),boxes(2),actors(2)]:[disk(blue),chip('ID',gold),tile(mint)]);
    case 'leases':
      return sequence(['实例 A / B','独立句柄','剩余 '+b+' 个'],[actors(2),label(34,42,'A',i?dim:blue,22)+label(74,42,'B',i>1?dim:gold,22),b?boxes(b):label(54,46,'0',mint,32)]);
    case 'late':
      if(i===2)return sequence(['键无效','释放失败句柄','改键重试'],[stop,chip('0',gold),cube(mint)]);
      return sequence(['发起加载','核对标识',i?'接收新资源':'释放旧资源'],[tool(blue),chip(i?'ID 2':'ID 1',i?mint:red),i?cube(mint):stop]);
    case 'bundle':
      return sequence([choice,'资源键',b?'已加载':i===2?'已卸载':'暂不加载'],[sheet(),chip('ID',gold),cube(b?mint:dim)]);
    case 'tail':
      return sequence(['4,096 格','每八轮全查',choice],[slots(18,blue),slots(5,mint),clock(i===2?red:mint)]);
    case 'passes':
      return sequence(['光核','光环',b+' 次提交'],[dot(54,36,13,gold),dot(54,36,24,blue)+dot(54,36,18,ink),dot(54,36,24,blue)+dot(54,36,18,ink)+dot(54,36,13,gold)]);
    case 'hits':
      return sequence(['一个宿主','三个命中点',choice],[chip('VFX'),burst(25,43,red)+burst(55,25,mint)+burst(84,45,blue),
        i===2?expired:i===1?burst(23,45,blue):burst(25,43,red)+burst(55,25,mint)+burst(84,45,blue)]);
    case 'emit':
      return sequence(['第一次爆发','移动发射器',b+' 处存活'],[burst(28,40,red),path('M26 36h56l-8-8m8 8-8 8',blue),
        (b===2?burst(28,40,red):'')+(b?burst(79,27,b===2?mint:blue):expired)]);
    case 'water':
      return sequence(['4 次水花',choice,'复用 1 份'],[many(4,j=>burst(35+j%2*38,19+Math.floor(j/2)*34,blue)),[loop+dot(54,36,9,gold),tile(),slots(18,blue)][i],loop+dot(54,36,9,blue)]);
    case 'chunk':case 'world':
      return sequence([choice+' 个','相同步长',b>a?'右侧更慢':'右侧更快'],[slots(6+6*i,blue,6,4),chip('1/60'),rect(19,14,70*a/Math.max(a,b),16,blue)+rect(19,41,70*b/Math.max(a,b),16,b>a?red:mint)]);
    case 'pickup':
      return sequence(['落稳',choice,['逐个比距离','格内比距离','可查询','可唤醒'][i]],[dot(54,43,14,gold)+path('M18 58h72'),[stop,slots(6,mint,3,2),cube(),chip('Zzz')][i],i>1?pass:actor(43,37,blue)+label(78,38,'+1',gold,20)]);
    case 'depth':
      return sequence(['相同 XY 路径',choice,b?'命中':'错过'],[plane(36,blue),plane(i?18:43,mint)+dot(38,43,11,gold),b?pass:stop]);
    case 'actors':
      return sequence(['24 个动态',choice,['Static','Dynamic','Kinematic'][i]],[slots(24,blue,6,4),cube(gold),[path('M22 46h64')+boxes(1),cube()+path('M9 36h28l-6 -5m6 5-6 5',gold),rect(21,45,66,9,mint)+path('M54 39V12l-8 8m8 -8 8 8',gold)][i]]);
    case 'grid':
      return sequence(['扫过范围','候选去重',i?'命中一致':'精确检测'],[slots(18,blue),slots(0,dim)+rect(39,27,30,19,gold,3),i?burst(54,36,mint):bullets(3,mint)]);
    case 'floor':
      return sequence([choice,'两条管线','比较首载'],[[rect(22,14,64,44,dim),cube(),tile()][i],boxes(2,gold),tool(mint)]);
    case 'versions':
      return sequence(['Unity 6.3',choice,'Unity 6.7'],[chip('6.3'),cube(gold),chip('6.7',mint)]);
    case 'strip':
      return sequence(['原始包',choice,b>a?'体积增加':'体积减少'],[cube(),path('M28 21h51M28 36h40M28 51h51',gold,6)+path('M64 30l18 12M64 42l18-12',red),cube(mint)]);
    case 'network':
      return sequence(['固定 CPU','Wi-Fi / 3G','首屏可见'],[chip(i?'4×':'1×'),path('M20 27Q54-1 88 27M30 38Q54 19 78 38M42 49Q54 40 66 49',gold,5)+dot(54,57,4,gold),tile(mint)]);
    case 'cpu':
      return sequence([choice+' 点击','CPU 降速','响应延时'],[path('M31 12l11 47 9-15 15 16 8-8-15-15 16-5Z',blue),chip('4×',gold),clock(mint)]);
    case 'cache':
      return sequence([choice,'本地缓存','运行文件命中'],[tool(blue),disk(gold),tile(mint)]);
    case 'first-use':
      return sequence(['运行文件','含首屏外壳',['首屏可见','强化特效','常驻特效'][i]],[cube(),tile(gold),burst(54,36,i===1?mint:dim)]);
    case 'saver':
      return sequence(['选择档位',['精简档','双档下载','原档'][i],i===1?'重复请求':'单档下载'],[disk(blue),boxes(i===1?2:1,gold),i===1?stop:pass]);
    case 'parity':
      return sequence(['原始素材','尺寸与曲线',i?'内容有变':'内容一致'],[tile(),move(i?24:0,i?16:0,tile(gold),i ? .55 : 1),i?stop:pass]);
    case 'budget':
      return sequence(['总量上限','检查总量',i?'Wasm 增长':x<b?'超出预算':'预算内'],[chip(x,gold),bar(b/x,x<b?red:mint),i||x<b?stop:pass]);
    case 'retry':
      return sequence(['下载数据',['长度不足','内容匹配','内容损坏'][i],i===1?'允许启动':'拦截'],[tool(blue),bar(b/a,i===2?red:gold),i===1?pass:stop]);
    case 'pacing':
      return sequence(['目标帧率',portion+'% × 3 秒',b>a&&portion>=50?'触发过载':'未触发'],[chip(choice.split(' ')[0]),many(3,j=>rect(22+23*j,52-Math.min(46,b/a*22),17,Math.min(46,b/a*22),b>a&&portion>=50?red:mint))+path('M16 30h76',gold,2),clock(b>a&&portion>=50?red:mint)]);
    default: throw Error('Missing illustration for ' + id);
  }
}
