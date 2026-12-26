// All gameplay lives outside the rendering comparison. The two passes never advance the clock.
function newFlight() {
  return {
    x:95,y:134,tx:95,ty:134,time:0,hp:5,kills:0,gems:0,hit:0,cool:0,fire:.24,enemyFire:1.9,
    ammo:[{x:184,y:133},{x:236,y:133}],bombs:[{x:293,y:96}],
    effects:[],coins:[],foes:[],end:'',running:false,near:false,compact:false,reinforce:false
  };
}

function squadron(s) {
  // Enemies outside the viewport still move, shoot when in range and enter the next wave.
  s.foes=Array.from({length:12},(_,i)=>({
    x:[245,337,407,448][i]??(506+(i-4)*78),
    y:[70,131,91,169,142,102,73,150,115,140,75,160][i],phase:i*2.1
  }));
  s.coins=Array.from({length:8},(_,i)=>({x:148+i*22,y:99-Math.sin(i*.66)*16}));
}

function explode(s,x,y,n=1) {
  for(let j=0;j<n;j++) {
    const a=Math.PI*2*j/n;
    s.effects.push({x:x+(n>1?Math.cos(a)*29:0),y:y+(n>1?Math.sin(a)*19:0),t:0});
  }
}
function damage(s) {
  if(s.cool>0||s.end)return;
  s.hp--;s.hit=1;s.cool=1.5;
  explode(s,s.x+17,s.y);
  if(!s.hp){s.running=false;s.end='战机坠毁';}
}

function tickFlight(s,dt,keys) {
  s.hit=Math.max(0,s.hit-dt);
  s.cool=Math.max(0,s.cool-dt);
  for(const effect of s.effects)effect.t+=dt;
  s.effects=s.effects.filter(e=>e.t<.65);
  if(!s.running)return;
  s.time+=dt;
  const axis=(plus,minus)=>Number(keys.has(plus))-Number(keys.has(minus));
  const dx=axis('ArrowRight','ArrowLeft')+axis('d','a'),dy=axis('ArrowDown','ArrowUp')+axis('s','w');
  const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  if(dx||dy) {s.tx=s.x+dx*dt*175;s.ty=s.y+dy*dt*175;}
  s.x+=clamp(clamp(s.tx,32,420)-s.x,-dt*310,dt*310);
  s.y+=clamp(clamp(s.ty,42,198)-s.y,-dt*310,dt*310);
  s.fire-=dt;
  if(s.fire<=0){s.ammo.push({x:s.x+27,y:s.y});s.fire=.17;}
  for(const bullet of s.ammo)bullet.x+=dt*282;
  s.enemyFire-=dt;
  if(s.enemyFire<=0) {
    const enemy=s.foes.find(f=>f.x>s.x+110&&f.x<470);
    if(enemy) s.bombs.push({x:enemy.x-15,y:enemy.y,vy:(s.y-enemy.y)*119/(enemy.x-s.x)});
    s.enemyFire=enemy?1.65:.24;
  }
  for(const bomb of s.bombs){
    bomb.x-=dt*119;bomb.y+=dt*(bomb.vy||0);
    if(Math.abs(s.x-bomb.x)<22 && Math.abs(s.y-bomb.y)<12){bomb.used=true;damage(s);}
  }
  s.bombs=s.bombs.filter(b=>!b.used&&b.x>-10);
  if(s.end)return;
  for(const gem of s.coins) {
    gem.x-=dt*42;
    if(Math.abs(s.x-gem.x)<23&&Math.abs(s.y-gem.y)<17) {
      s.gems++;gem.x=-20;
      if(s.gems%3===0)s.hp=Math.min(5,s.hp+1);
    }
    if(gem.x<-10){gem.x+=515;gem.y=110+Math.sin(s.time*2+gem.x)*56;}
  }
  for(const enemy of s.foes) {
    enemy.x-=dt*(48+s.kills*3);
    enemy.y+=dt*19*Math.sin(s.time*2+enemy.phase);
    const shot=s.ammo.find(b=>!b.used&&Math.abs(b.x-enemy.x)<19&&Math.abs(b.y-enemy.y)<14);
    if(shot) {
      shot.used=true;enemy.dead=true;s.kills++;
      explode(s,enemy.x,enemy.y);
    } else if(Math.abs(enemy.x-s.x)<31&&Math.abs(enemy.y-s.y)<17) {
      damage(s);enemy.dead=true;
    }
    if(enemy.x<-26||enemy.dead) {
      enemy.x=Math.max(...s.foes.map(e=>e.x))+73;
      enemy.dead=false;
    }
    if(!s.hp)break;
    if(s.kills>=6){s.end='空域已清理';s.running=false;break;}
  }
  s.ammo=s.ammo.filter(b=>!b.used&&b.x<500);
}

function flightFrame(s,key,optimized) {
  const groups=[];
  const watchPost=key==='blit';
  const post=s.hit>0||(!optimized&&watchPost);
  const sprite=(name,x,y,...rest)=>[name,Math.round(x),Math.round(y),...rest];
  function group(images,watch=false) {
    if(images.length)groups.push({images,watch});
  }
  function submit(subject,images){
    const watch=key===subject;
    if(!watch||optimized)group(images,watch);
    else for(const image of images)group([image],watch);
  }
  group([['sky',0,0]]);
  const drift=Math.round(s.time*7)%610;
  const towerX=key==='lod'?160:32-drift+(drift>91?610:0);
  group([sprite('island',towerX-48,143),sprite('island',375-drift%290,153,84,43)]);
  const tower=sprite('beacon',towerX-16,119);
  const watchTower=key==='lod';
  if(!watchTower||(optimized&&!s.near))group([tower],watchTower);
  else {
    const scale=s.near?2:1;
    for(let i=0;i<6;i++)group([sprite('beacon',s.near?towerX-32:tower[1],(s.near?69:119)+i*10*scale,32*scale,10*scale,i*10,10)],true);
  }
  if(watchTower)group([sprite('beam',towerX+(s.near?9:4),s.near?75:115)]);
  const count=s.compact?6:20;
  const posts=Array.from({length:count},(_,i)=>sprite('pier',i*24,218));
  submit('bridge',posts);
  const opponents=s.foes.map(e=>sprite('drone',e.x-18,e.y-12));
  const onscreen=img=>img[1]+36>0&&img[1]<480;
  const shadows=s.foes.map(e=>sprite('shadow',e.x-24,207+(e.y-40)*.17));
  if(key==='shadow'){
    for(const img of shadows)if(!optimized||(img[1]+40>0&&img[1]<480))group([img],true);
  } else group(shadows);
  // Moving loot and enemies share a texture. Append in painter order, including overlaps.
  const gems=s.coins.map(g=>sprite('gem',g.x-6,g.y-7));
  if(key==='cull') {
    group(gems);
    for(const img of opponents)if(!optimized||onscreen(img))group([img],true);
  } else submit('loot',[...gems,...opponents.filter(onscreen)]);
  const bullets=s.ammo.map(b=>sprite('bolt',b.x-8,b.y-2));
  group([...bullets,...s.bombs.map(b=>sprite('bomb',b.x-7,b.y-4))]);
  group([sprite('shadow',s.x-38,237,51,7),
    sprite('flame',s.x-47,s.y-4,19+Math.round(4*Math.sin(s.time*42)),8),
    sprite('plane',s.x-30,s.y-18)]);
  for(const e of s.effects){
    const size=Math.round(14+Math.min(1,e.t*4)*21);
    const pair=['core','ring'].map(name=>sprite(name,e.x-size/2,e.y-size/2,size,size));
    submit('impact',pair);
    group(Array.from({length:6},(_,i)=>{
      const a=i*Math.PI/3;
      return sprite('spark',e.x+Math.cos(a)*e.t*65,e.y+Math.sin(a)*e.t*65+e.t*e.t*51);
    }));
  }
  const hud=[sprite('hud',10,9),sprite('score',391,9)];
  const digit=(n,x)=>sprite('num'+n,x,13);
  hud.push(...Array.from({length:5},(_,i)=>sprite('heart'+Number(i<s.hp),15+17*i,14)),
    sprite('gem',100,13),digit(s.gems%3,114),
    sprite('drone',396,12,24,17),digit(s.kills,426),digit(10,439),digit(6,452));
  submit('hud',hud);
  return {groups,watchPost,post,flash:.36*Math.min(1,s.hit*2.5)};
}
