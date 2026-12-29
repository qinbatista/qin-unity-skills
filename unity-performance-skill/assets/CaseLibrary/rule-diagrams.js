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
      const x=outside?90:edge?75:41;
      const screen=rect(13,12,68,48,blue)+rect(15,14,64,44,ink);
      const large=Math.max(2,x-35);
      const prop=rect(x,26,16,21,gold)+rect(x+1,32,14,4,ink)+dot(x+8,37,2,red);
      const bounds=(left,width)=>'<rect x="'+left+'" y="22" width="'+width+'" height="29" fill="none" stroke="'+mint+'" stroke-width="1.5" stroke-dasharray="3 2"/>';
      return sequence([i===3?'中心已出屏':'包围盒过大',edge?'仍有一角可见':outside?'完全在画外':'仍在画面内',
        i===3?'误删了边缘':outside?'跳过这次绘制':'保留绘制'],
        [screen+prop+(i===3?'':bounds(large,Math.min(76,108-large))),
          screen+prop+bounds(x-2,20),i===3?stop:outside?chip('0',mint):pass]);
    }
    case 'occlusion': {
      const sight=around=>path(around?'M93 60V11H54':'M54 60V40',mint,2)+rect(24,33,60,7,blue)+
        dot(around?93:54,59,7,mint)+rect(46,5,16,14,gold);
      return sequence(['路障在墙后',i?'绕到墙边':'视线被挡住',i?'重新画路障':'省下 1 次'],
        [cube(gold),sight(!!i),i?cube(gold):chip('0',mint)]);
    }
    case 'cameras': {
      const lens=(x,y,c)=>rect(x,y,31,21,c,4)+dot(x+15,y+10,7,ink)+dot(x+15,y+10,3,c);
      return sequence([i?'主相机':'两台相机',i?choice:'停用小地图',i>2?'路障漏画':i===1?'远处不画':'主画面一致'],
        [lens(18,27,blue)+(i?rect(72,24,15,23,gold):lens(59,27,gold)),
          chip(['OFF','8 m','8 m','1.5 m','MASK'][i],gold),i>2?stop:pass]);
    }
    case 'lod':
      return sequence(['六块挡板','整块替换',i?'侧面查接缝':'正面一致'],
        [many(6,j=>rect(15+j*13,18,11,36,blue)),rect(15,18,76,36,mint),i?chip('2 px',gold):pass]);
    case 'instances': {
      const n=[24,6,1][i];
      const post=(x,y,c)=>rect(x,y,8,13,c,2)+rect(x,y+4,8,3,ink,0);
      const poles=many(n,j=>post(50-(Math.min(n,6)-1)*7+j%6*14,
        29-(Math.ceil(n/6)-1)*8+Math.floor(j/6)*16,blue));
      return sequence([n+' 根逐个画','同一模型 × '+n,'路桩只画 1 次'],
        [poles,move(34,3,post(0,0,gold),5),chip('×'+n,mint)]);
    }
    case 'combine': {
      const lane=(y,c,group)=>rect(6,y,96,16,group?c:dim)+many(8,j=>rect(9+11.5*j,y+3,9,10,group?ink:c,1));
      const merged=lane(28,mint,i!==1)+(i===2?lane(8,gold,true)+lane(48,gold,true):'');
      return sequence([i===2?'只合一车道':'8 块路障',i===1?'留 8 个子网格':i===2?'三车道全合':'合成一个网格',
        i===2?'多交 192 个三角形':a===b?'次数不变':'少 '+(a-b)+' 次'],
        [lane(28,blue,i===2),merged,chip(i===2?'+192':b+' 次',a===b?gold:mint)]);
    }
    case 'sorting': {
      const row=colors=>colors.map((c,j)=>rect(8+16*j,22,13,28,c)).join('');
      const gem='<path d="M46 38 61 24 76 38 61 54Z" fill="'+mint+'"/>';
      const block=rect(28,16,29,38,red);
      return sequence(['交替画两种图',i===2?'先画被挡的宝石':'同图排一起',i===1?'宝石挡住路障':'遮挡关系不变'],
        [row([red,mint,red,mint,red,mint]),row(i===2?[mint,red,red,red,mint,mint]:[red,red,red,mint,mint,mint]),
          i===1?block+gem:i===2?gem+block:block+move(16,0,gem)]);
    }
    case 'masks': {
      const bar=(rounded,c)=>rect(9,12,90,48,c,rounded?18:1)+many(3,j=>dot(30+24*j,36,10,ink));
      const corners=many(4,j=>dot(14+j%2*80,17+Math.floor(j/2)*38,4,red));
      return sequence([i===2?'圆角背包栏':'矩形背包栏','按矩形裁剪',i===2?'四角漏图':'边界一致'],
        [bar(i===2,blue),bar(false,mint),i===2?bar(false,dim)+corners:pass]);
    }
    case 'casters': {
      const x=[9,49,94][i], shadow=i?x-18:2;
      const road=rect(28,6,55,60,dim)+path('M55 9v9m0 12v9m0 12v9',blue,2);
      return sequence([i===2?'路障在画外':'路障投影',i?'影子落在路面':'影子在场外',i?'保留投影':'可关闭投影'],
        [cube(gold),road+rect(shadow,36,21,13,'#060e19')+rect(x,18,12,23,gold),i?stop:pass]);
    }
    case 'blit':
      return sequence([i?'受击闪红 75%':'闪红强度为 0','省掉拷贝和叠色',i?'受击反馈丢失':'保留相机原图'],
        [tile(i?red:blue),path('M16 36h76m-16-14 16 14-16 14',gold,5),i?stop:tile(blue)]);
    case 'tiles': {
      const sheet=(x,w,c)=>rect(x,10,w,52,c)+many(2,j=>rect(x+4,15+j*23,w-8,19,ink));
      const one=sheet(27,54,mint),two=sheet(15,36,blue)+sheet(57,36,gold);
      const mode=i===1||i===2;
      return sequence([mode?'逐格排序':'两张贴图',mode?'按块绘制':'两种砖放一页',i===3?'放大后有差异':a===b?'次数不变':'少画 1 次'],
        [i===2?one:two,i===1?two:one,i===3?stop:chip(b+' 次',a===b?gold:mint)]);
    }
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
    case 'budget':
      return sequence(['总量上限','检查总量',i?'Wasm 增长':x<b?'超出预算':'预算内'],[chip(x,gold),bar(b/x,x<b?red:mint),i||x<b?stop:pass]);
    case 'pacing':
      return sequence(['目标帧率',portion+'% × 3 秒',b>a&&portion>=50?'触发过载':'未触发'],[chip(choice.split(' ')[0]),many(3,j=>rect(22+23*j,52-Math.min(46,b/a*22),17,Math.min(46,b/a*22),b>a&&portion>=50?red:mint))+path('M16 30h76',gold,2),clock(b>a&&portion>=50?red:mint)]);
    default: throw Error('Missing illustration for ' + id);
  }
}
