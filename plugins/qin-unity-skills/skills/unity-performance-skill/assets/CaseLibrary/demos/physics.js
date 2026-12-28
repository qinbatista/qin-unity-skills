// Each route mounts one game, one clock and the matching reference table.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const id=document.body.dataset.case, canvas=$('playfield'), time=$('time');
  const play=$('play'), score=$('score'), mode=$('mode'), lane=$('lane');
  // Row highlights follow the opening table. A second body holds another target's rows.
  const rows=Array.from(document.querySelectorAll('tbody:not([data-target]) tr'));
  const {c,ink,dark,paper,honey,rect,line,oval,poly,glow,star,diamond,target,burst,start,shadow,fox}=forest(canvas,id);
  const {sin,cos,PI,max,min,abs,round}=Math;
  const clamp=u=>max(0,min(1,u));
  const ease=t=>clamp(t)**2*(3-2*clamp(t));
  const mix=(a,b,t)=>a+(b-a)*t;
  const mint='#72ffdc',crimson='#ff674c';
  const directions=['','Near','Far'];
  let direction=0, p=0, frame=0, before;
  function sample(name,t) {
    const values=physicsTrace[name], f=clamp(t)*(values.length-1), i=Math.floor(f);
    const next=values[min(i+1,values.length-1)];
    return values[i].map((a,j)=>mix(a,next[j],f-i));
  }
  function status(text,active=-1){
    if(score.textContent!==text)score.textContent=text;
    rows.forEach((row,i)=>{if(row.hasAttribute('data-current')!==(i===active))row.toggleAttribute('data-current',i===active)});
  }
  // Use the same measured rows for the live comparison and the full breakdown.
  function pickupCosts() {
    const table = document.querySelector('aside table');
    const report = document.createElement('div');
    report.className = 'drop-report';
    report.setAttribute('aria-live','polite');
    table.before(report);
    document.querySelector('details summary').after(table);
    table.tHead.rows[0].cells[0].textContent = '相对禁止休眠';
    const groups = [1,2].map(col => {
      const count = table.tHead.rows[0].cells[col].textContent;
      const amounts = rows.map(row => Number(row.cells[col].textContent));
      const [base,,,scan,grid] = amounts;
      rows.forEach((row,i) => {
        const hint = document.createElement('small');
        const saving = costChange(base, amounts[i]);
        hint.textContent = i ? saving.verb+' '+saving.amount+' · '+saving.rate : '优化前';
        row.cells[col].append(hint);
      });
      const section = document.createElement('section');
      section.className = 'cost-group';
      section.innerHTML = `
        <div class="cost-heading"><h2>${count}</h2><strong></strong></div>
        <div class="cost-line"><span>优化前</span><b>${rows[0].cells[0].textContent}</b><i><em></em></i><data>${base.toFixed(3)}</data></div>
        <div class="cost-line"><span>优化后</span><b></b><i><em></em></i><data></data></div>
        <div class="cost-note"><span></span><span></span></div>`;
      report.append(section);
      const note = section.querySelector('.cost-note');
      const gap = costChange(scan,grid,'μs');
      note.lastChild.textContent = gap.direction === 0 ? '两种拾取耗时相同' :
        (grid < scan ? '网格比遍历' : '遍历比网格') + '省 ' + gap.amount;
      const lines = section.querySelectorAll('.cost-line');
      return index => {
        const chosen = amounts[index], change = costChange(base,chosen,'μs');
        const peak = Math.max(base,chosen);
        section.dataset.direction = change.direction;
        section.querySelector('strong').textContent =
          (change.direction < 0 ? '耗时降低 ' : change.direction > 0 ? '耗时增加 ' : '耗时持平 ') + change.rate;
        lines[0].querySelector('em').style.width = 100*base/peak+'%';
        lines[1].querySelector('em').style.width = 100*chosen/peak+'%';
        lines[1].querySelector('b').textContent = rows[index].cells[0].textContent;
        lines[1].querySelector('data').textContent = chosen.toFixed(3);
        note.firstChild.textContent = '每步'+change.verb+' '+change.amount;
      };
    });
    const conditions = document.createElement('span');
    conditions.className = 'cost-unit';
    conditions.textContent = 'M3 Max 编辑器 · 每步耗时（μs）';
    report.prepend(conditions);
    function refresh() {
      const selected = mode.value === 'grid' ? 4 : 3;
      for (const render of groups) render(selected);
    }
    mode.addEventListener('change', refresh);
    refresh();
  }

  function physicsCosts() {
    if (id === 'pickup') return pickupCosts();
    if (!['chunk','world','grid'].includes(id)) return;
    const table = document.querySelector('aside table');
    table.classList.add('cost-table');
    const grid = id === 'grid';
    const headings = table.tHead.rows[0];
    const names = [1,2].map(i => headings.cells[i].textContent);
    const title = table.caption;
    const methods = document.createElement('span');
    methods.textContent = names.join(' → ');
    title.append(' ',methods);
    headings.cells[1].textContent = '优化前';
    headings.cells[2].textContent = '优化后';
    const head = document.createElement('th');
    head.scope = 'col';
    head.textContent = grid ? '数量变化' : '每步变化';
    headings.append(head);
    for (const row of table.querySelectorAll('tbody tr')) {
      const [before,after] = [1,2].map(i => Number(row.cells[i].textContent.replaceAll(',','')));
      const change = costChange(before,after,grid?'对':'ms');
      const cell = row.insertCell();
      cell.dataset.direction = change.direction;
      cell.textContent = change.verb+' '+change.amount;
      const pct = document.createElement('small');
      pct.textContent = change.rate;
      cell.append(pct);
    }
    // The same workloads on another target can reverse the result. Show one target at a time.
    const bodies = Array.from(table.tBodies);
    if (bodies.length < 2) return;
    // The buttons name the target, so the label keeps only what differs and the unit.
    const label = document.createElement('span');
    title.firstChild.replaceWith(label,' ');
    const picker = document.createElement('span');
    picker.className = 'targets';
    picker.setAttribute('role','group');
    picker.setAttribute('aria-label','测试平台');
    const buttons = bodies.map((body,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = body.dataset.target || '编辑器';
      button.onclick = () => show(i);
      picker.append(button);
      return button;
    });
    function show(target) {
      bodies.forEach((body,i) => {
        body.hidden = i !== target;
        buttons[i].setAttribute('aria-pressed',String(i === target));
      });
      label.textContent = target ? bodies[target].dataset.caption : bodies[1].dataset.opening;
    }
    title.prepend(picker);
    show(0);
  }
  physicsCosts();

  function chest(x,y) {
    shadow(x,y,29);
    rect(x-23,y-23,46,23,ink);rect(x-21,y-20,42,18,'#9f4631');
    for(let j=0;j<3;j++)rect(x-20,y-18+j*5,40,2,'#d57538');
    for(const dx of [-19,15]){rect(x+dx,y-21,4,19,honey);rect(x+dx,y-14,4,2,'#814233');}
    rect(x-25,y-26,50,7,ink);rect(x-24,y-25,48,4,honey);
    rect(x-6,y-23,12,12,ink);rect(x-5,y-22,10,9,honey);
    rect(x-1,y-19,3,4,ink);
    for(let i=0;i<9;i++)oval(x-18+i*4,y-26-(i*3%5),3,3,honey);
    rect(x-18,y-27,36,3,paper);
  }
  function box(x,y) {
    shadow(x,y+19,22);
    rect(x-20,y-20,40,40,ink);rect(x-18,y-18,36,36,'#844133');
    for(let n=0;n<4;n++){
      rect(x-16+8*n,y-15,7,29,'#bb652c');
      rect(x-15+8*n,y-11,2,14,'#d07c3b');
    }
    for(const s of [-1,1]){
      line(x+s*14-2,y-14,x-s*14-2,y+12,'#6d3831',5);
      line(x+s*14-1,y-14,x-s*14-1,y+12,'#ffb256',3);
      rect(x-18,y+s*16-2,36,4,'#f29d45');
      rect(x+s*16-2,y-17,4,33,'#db8038');
      for(const k of [-1,1]) {
        rect(x+s*16-3,y+k*16-3,7,7,dark);rect(x+s*16-2,y+k*16-2,5,5,honey);
        rect(x+s*16-1,y+k*16-1,2,2,paper);
      }
    }
    diamond(x,y,7,ink);diamond(x,y,5,mint);diamond(x,y,2,paper);
  }
  function lift(t) {
    const [ax,ay,bx,by,,ly]=sample('lift',t);
    const liftY=round(245-ly-9);
    rect(287,liftY,98,14,ink);rect(289,liftY+2,94,7,'#925335');rect(289,liftY+1,94,3,honey);
    for(let i=0;i<7;i++)rect(296+i*13,liftY+6,5,3,'#ffdb93');
    for(let i=0;i<3;i++){
      const y=liftY+23+i*13;
      poly([328,y,336,y-6,344,y,344,y+4,336,y-2,328,y+4],mint);
    }
    glow(336,liftY+15,27,'#18c6bc',.36);
    const px=240+ax,py=245-ay+16;
    fox(px-2,py,t<.56?t*3.6:0);
    box(240+bx,245-by);
    if(t>.76)burst(380,150,(t-.76)/.24,honey);
    if(t<.2){target(113,222,t*5);status('石桥 · 固定',0)}
    else if(t<.59){target(240+bx,245-by-29,t*5);status('货箱 · 推动',1)}
    else {target(295,liftY-13,t*5);status(t>.94?'送达城门':'平台 · 上升',2)}
  }
  function coin(x,y,a){
    const r=2+round(4*abs(cos(a)));
    oval(x,y,r+1,8,'#6e342c');oval(x,y,r,7,'#f59021');oval(x,y-1,r,6,'#ffda44');
    oval(x,y-1,max(1,r-2),4,'#ec8321');rect(x-1,y-5,2,7,'#ffed73');
    rect(x-2,y-6,4,2,paper);
  }
  // Reserve each resting coin once. Store the first pickup position so seeking is reversible.
  function reservations(grid) {
    const values=physicsTrace.coins.at(-1), coins=[], cells=new Map(), taken=[];
    for(let i=0;i<values.length;i+=2) {
      const x=240+values[i], cell=Math.floor(x/40);
      if(!cells.has(cell))cells.set(cell,[]);
      cells.get(cell).push(i);
      coins.push(i);
    }
    for(let x=55;x<=425;x++){
      const cell=Math.floor(x/40);
      const candidates=grid?[cell-1,cell,cell+1].flatMap(k=>cells.get(k)||[]):coins;
      for(const i of candidates) {
        if(taken[i]===undefined&&(240+values[i]-x)**2+(9-values[i+1])**2<=18**2)taken[i]=x;
      }
    }
    return taken;
  }
  const pickups=id==='pickup'?{grid:reservations(true),scan:reservations(false)}:null;
  function pickup(t) {
    const u=clamp(t/.56), values=sample('coins',u),walk=clamp((t-.51)/.47);
    const x=round(55+370*walk),grid=mode.value==='grid';
    chest(239,211);
    glow(239,181,58,honey,.44);
    if(grid&&t>=.56){
      const active=Math.floor(x/40);
      for(let i=1;i<=10;i++){
        if(abs(active-i)<=1)rect(40*i,216,39,30,'#54fada35');
        rect(40*i,215,1,30,'#78f5c580');
      }
    }
    let held=0;
    for(let i=0;i<values.length;i+=2){
      const a=240+values[i],y=243-values[i+1],pull=clamp((x-pickups[mode.value][i])/38);
      if(pull>=1){held++;continue}
      const b=mix(y,206,pull)-sin(pull*PI)*24, px=mix(a,x,pull);
      glow(px,b,12,honey,.35);
      coin(px,b,17*t+i);
      if((i+round(t*23))%9===0)star(px+4,b-6,3);
    }
    fox(x,244,walk*4);
    if(held&&walk<1)star(x+13,182,4);
    status('金币  '+held+' / 12',t<.56?-1:grid?4:3);
  }

  // Bumpers, marbles and the tinted contact floor use the same 24 px per unit.
  function marble(x,y,r,k,enemy=false) {
    const palettes=[['#183b63','#138a9a','#2bdbbb','#abffe6'],['#642542','#b4403e','#f5753b','#ffd374'],
      ['#391f64','#7952b9','#cb87fe','#ffe0ff'],['#512440','#c37326','#ffce42','#fff0a0'],
      ['#173267','#285ec2','#42b4ff','#a7eeff']];
    const color=palettes[k%palettes.length];
    oval(x,y,r+1,r+1,ink);
    oval(x,y,r,r,color[0]);oval(x,y-1,r-1,r-1,color[1]);
    oval(x-1,y-2,r-2,r-3,color[2]);oval(x-2,y-r*.51,r*.57,r*.32,color[3]);
    oval(x-r*.38,y-r*.54,2,2,'#fffdee');rect(x+r*.25,y-r*.63,2,1,paper);
    if(enemy) {
      rect(x-7,y-1,14,6,ink);rect(x-9,y,18,3,ink);
      rect(x-5,y,3,3,paper);rect(x+3,y,3,3,paper);
      rect(x-6,y-1,3,1,color[0]);rect(x+4,y-1,3,1,color[0]);
    } else diamond(x,y+2,3,paper);
  }
  function plinko(t) {
    const coords=sample(mode.value,t), pins=physicsTrace.pegs[0];
    let remaining=0;
    for(let i=0;i<pins.length;i+=2){
      const x=240+pins[i],y=248-pins[i+1];
      let lit=false;
      for(let n=0;n<coords.length;n+=2)
        if((coords[n]-pins[i])**2+(coords[n+1]-pins[i+1])**2<23**2)lit=true;
      if(lit)glow(x,y,28,'#64ffe2');
      oval(x,y,11,11,ink);oval(x,y-1,10,10,lit?mint:'#af77a3');
      oval(x,y-1,8,8,'#3c3457');diamond(x,y-1,6,lit?paper:'#db93d9');
      diamond(x,y-1,3,lit?mint:'#ffe5b2');
    }
    for(let n=0;n<coords.length;n+=2){
      const x=240+coords[n],y=248-coords[n+1];
      if(y<=248)remaining++;
      if(y>315)continue;
      if(y>242)glow(x,247,24,crimson,.8);
      marble(x,y,9,n/2);
    }
    status('场内  '+remaining+' / 10');
  }
  function project(x,z){
    const scale=1+z*.00109;
    return [round(240+x*scale),round(172+z*.68),round(13.5*scale)];
  }
  const contacts={};
  if(id==='chunk')for(const solver of ['rigid','ecs'])for(const lane of directions) {
    const key=solver+lane,path=physicsTrace[key];
    for(const [index,points] of path.entries()){
      for(let j=2;j<points.length;j+=2){
        if((points[j]-points[0])**2+(points[j+1]-points[1])**2>30**2)continue;
        const [x,y,r]=project((points[j]+points[0])/2,(points[j+1]+points[1])/2);
        contacts[key]={x,y:y-r,at:index/(path.length-1)};
        break;
      }
      if(contacts[key])break;
    }
  }
  function knock(t){
    const name=mode.value+directions[direction];
    const path=physicsTrace[name],points=sample(name,t),base=path[0];
    const cast=project(base[0],base[1]);
    const first=project(points[0],points[1]);
    for(let i=0;i<3;i++){
      const [x,y]=project(-183,[0,-38,38][i]);
      diamond(x,y,7,ink);diamond(x,y,5,direction===i?honey:'#6091a0');
    }
    if(t<.19)for(let x=cast[0];x<245;x+=8)rect(x,cast[1],4,2,'#ffedb3bc');
    const balls=[];
    let moves=0;
    for(let i=0;i<points.length;i+=2){
      const [x,y,r]=project(points[i],points[i+1]);
      const d=(base[i]-points[i])**2+(base[i+1]-points[i+1])**2;
      if(i&&d>=24**2)moves++;
      balls.push({i,x,y,r});
      if(x<465&&y<251&&y>91)shadow(x,y,r+3);
    }
    glow(first[0],first[1]-14,23,honey,.63);
    for(let j=1;j<=8;j++){
      const prev=sample(name,t-.006*j);
      const [x,y,r]=project(prev[0],prev[1]);
      oval(x,y-r,9-j,9-j,'#ffdb664a');
    }
    for(const {i,x,y,r} of balls.sort((a,b)=>a.y-b.y)){
      marble(x,y-r,r,i?((i/2)%2?0:2):3,!!i);
    }
    // Anchor the impact to the first recorded frame in contact, including the side lanes.
    const contact=contacts[name];
    if(contact)burst(contact.x,contact.y,(t-contact.at)*5,'#ffb23e');
    status('击退  '+moves+' / 10');
  }
  function arrow(x,y,sign,ice=false){
    const col=ice?'#58eaff':'#ff9030', v=n=>x-sign*n;
    glow(x,y,24,col,.66);
    for(let j=0;j<16;j++)rect(v(34+j*3),y+sin(j)*2,4,2,ice?'#86eeff91':'#ffc05d9a');
    rect(min(x,v(46)),y-2,46,5,ink);
    rect(min(x,v(46)),y-1,46,2,col);
    poly([x+sign*4,y,v(10),y-7,v(7),y,v(10),y+7],col);
    poly([x+sign*3,y,v(8),y-3,v(6),y+2],paper);
    for(const k of [-1,1])poly([v(33),y,v(42),y+k*6,v(50),y+k*6,v(45),y],col);
  }
  function bow(x,y,s,draw) {
    for(const k of [-1,1]){
      line(x,y,x-s*7,y+k*19,ink,4);line(x,y,x-s*7,y+k*19,honey,2);
      line(x-s*5,y+k*19,x-s*(6+draw*14),y,paper);
    }
  }
  function shots(t){
    const sweep=mode.value==='sweep';
    // The first two sweeps cross from -4 to +4 and back, each with radius 0.1.
    const radius=.1, span=8, cell=29, contact=(span-2*radius)/(2*span);
    const a=clamp((t-.13)/.72),x=240+span*cell*(a-.5);
    fox(60,215);fox(420,215,0,true,true);
    bow(79,191,1,a?0:1);bow(401,191,-1,a?0:1);
    for(let i=0;i<10;i++) {
      if(sweep||i<2||i>7){
        rect(95+29*i,171,28,40,'#98ffe51c');
        rect(95+29*i,171,28,1,'#aefff095');rect(95+29*i,211,28,1,'#aefff095');
        rect(95+29*i,171,1,40,'#aefff095');
      }
    }
    if(!sweep||a<contact){
      arrow(x,191,1);
      arrow(480-x,191,-1,true);
    }else{
      burst(240,191,(a-contact)/(1-contact),honey);
      glow(240,191,44,'#7dfce6',.54);
      star(240,191,10);
    }
    status(a<contact?'双箭齐发':sweep?'途中相撞':'漏判穿过',sweep&&a>=contact?1:-1);
  }
  function aim(t){
    // Orthographic X/Y view tilting towards X/Z. The box spans X ±1, Y ±0.5, Z ±0.1.
    const z=mode.value==='center'?0:.5, hit=abs(z)<=.1;
    const a=clamp((t-.25)/.56),angle=ease((t-.04)/.23)*1.34;
    const ox=82, scale=78, x=ox+scale, y=185, rail=round(y-z*scale*sin(angle));
    const height=cos(angle), depth=round(.2*scale*sin(angle));
    const top=round(y-39*height-depth/2);
    for(const u of [34,85,x+14,x+132]){
      rect(u,u<x?rail+25:y,11,245-(u<x?rail+25:y),ink);
      rect(u+2,u<x?rail+25:y,6,245-(u<x?rail+25:y),'#965b4a');
    }
    rect(25,rail+25,85,11,ink);rect(27,rail+27,81,5,'#c48a59');
    fox(63,rail+25);
    bow(82,rail,1,a?0:1);
    rect(x,top,156,depth+2,ink);
    rect(x+2,top+1,152,depth,'#c98e66');
    for(let j=0;j<7;j++)rect(x+4+j*21,top+2,19,max(0,depth-2),'#f3bc7b');
    c.save();
    c.translate(0,y+depth/2);
    c.scale(1,height);
    c.translate(0,-y);
    rect(x,y-39,156,78,ink);
    rect(x+3,y-36,150,72,'#7f3f32');
    for(let j=0;j<7;j++)rect(x+3+j*21,y-35,19,70,j%2?'#9d4d34':'#b05b37');
    for(let j=0;j<2;j++){
      rect(x+6,y-34+j*62,144,6,'#633740');
      for(let n=0;n<6;n++)rect(x+14+n*25,y-33+j*62,3,3,honey);
    }
    for(let j=0;j<5;j++)oval(238,y,32-j*6,32-j*6,[ink,paper,crimson,paper,crimson][j]);
    c.restore();
    if(!hit&&top-rail>6){
      line(x+165,top,x+165,rail,mint);
      rect(x+161,rail,9,2,mint);rect(x+161,top,9,2,mint);
      for(let j=0;j<312;j+=9)rect(ox+j,y,5,1,'#ffdfac80');
    }
    for(let j=0;j<312;j+=9)rect(ox+j,rail,5,1,hit?'#fff5ba':'#9efcff');
    const xx=ox+312*(hit?min(.25,a):a);
    arrow(xx,rail,1,!hit);
    if(hit)burst(x,y,(a-.25)*2.1,honey);
    status(a<.25?'弩箭出膛':hit?'命中 · 25%':'从靶后穿过',hit?0:1);
  }

  const scenes={actors:[lift,4.7],pickup:[pickup,5.4],world:[plinko,4.4],
    chunk:[knock,3.65],grid:[shots,3.7],depth:[aim,3.4]};
  const [paint,duration]=scenes[id];
  function draw(){
    start(p*duration);
    paint(p);
    time.value=String(round(p*1000));
    time.setAttribute('aria-valuetext',round(p*100)+'%');
  }
  function tick(now){
    const held=p>=1;
    if(before!==undefined)p+=Math.min(.07,(now-before)/1000)/duration;
    before=now;
    if(p>1.28)p=0;
    if(held&&p>=1){frame=requestAnimationFrame(tick);return}
    const current=p;
    p=min(1,p);
    draw();
    p=current;
    frame=requestAnimationFrame(tick);
  }
  function playing(on) {
    if(frame)cancelAnimationFrame(frame);
    before=undefined;
    if(on&&p>=1)p=0;
    const label=on?'暂停':'播放';
    play.setAttribute('aria-label',label);
    play.title=label;
    play.querySelector('path').setAttribute('d',on?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3L21 12 6 21Z');
    frame=on?requestAnimationFrame(tick):0;
  }
  function seek(value){playing(false);p=clamp(value);draw()}
  function replay(){p=0;draw();playing(true)}
  function fire(which) { direction=which;replay() }
  time.addEventListener('input',()=>seek(time.valueAsNumber/1000));
  play.onclick=()=>playing(!frame);
  $('restart').onclick=replay;
  if(mode)mode.onchange=replay;
  if(lane)lane.onclick=()=>fire((direction+1)%3);
  canvas.onclick=event=>{
    if(!lane) {play.click();return}
    const rect=canvas.getBoundingClientRect(), y=(event.clientY-rect.top)/rect.height;
    fire(y<.49?1:y>.65?2:0);
  };
  canvas.addEventListener('keydown',e=>{
    if(e.key===' '||e.key==='Enter')play.click();
    else if(e.key==='ArrowLeft')seek(min(1,p)-.05);
    else if(e.key==='ArrowRight')seek(p+.05);
    else if(lane&&['ArrowUp','ArrowDown'].includes(e.key))lane.click();
    else return;
    e.preventDefault();
  });
  if(lane)canvas.setAttribute('aria-label','浮岛撞球。点击球台选择发射路线，方向键上下换球道，左右调整进度。');
  p=matchMedia('(prefers-reduced-motion: reduce)').matches ? .4 : 0;
  draw();
  playing(!p);
  window.addEventListener('pagehide',()=>playing(false));
})();
