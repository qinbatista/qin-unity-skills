// Original 480 × 270 pixel art. Bake the scenery and the sprite sheet once, offline.
function flightArt(mission) {
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 1024;
  const sheet = atlas.getContext('2d'), sprites = {};
  let sx = 1, sy = 1, line = 0, seed = 1234;
  const random = () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296);
  function sprite(name,w,h,draw) {
    if (sx+w+1 > atlas.width) {sx=1;sy+=line+2;line=0;}
    if (sy+h > atlas.height) throw Error('Flight atlas full');
    const tile = document.createElement('canvas');
    tile.width=w;tile.height=h;
    const c=tile.getContext('2d');
    c.imageSmoothingEnabled=false;
    function r(x,y,a,b,color) {
      c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(b));
    }
    // Integer scanlines keep narrow fins and distant ridges sharp at 1×.
    function poly(points,color) {
      const ys=points.map(p=>p[1]);
      for(let y=Math.floor(Math.min(...ys));y<Math.max(...ys);y++) {
        const xs=[];
        points.forEach(([x0,y0],i)=>{
          const [x1,y1]=points[(i+1)%points.length];
          if ((y0<=y && y1>y)||(y1<=y && y0>y)) xs.push(Math.round(x0+(x1-x0)*(y-y0)/(y1-y0)));
        });
        xs.sort((a,b)=>a-b);
        for(let i=1;i<xs.length;i+=2)r(xs[i-1],y,xs[i]-xs[i-1],1,color);
      }
    }
    function disk(x,y,radius,color,aspect=1) {
      for(let t=-radius;t<=radius;t++){
        const d=Math.round(Math.sqrt(radius*radius-t*t)*aspect);
        r(x-d,y+t,d*2+1,1,color);
      }
    }
    function lineTo(x,y,u,v,color) {
      const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
      for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,1,1,color);
    }
    draw(r,poly,disk,c,lineTo);
    sheet.drawImage(tile,sx,sy);
    sprites[name]={sx,sy,w,h,source:tile};
    sx+=w+2;line=Math.max(line,h);
  }
  const ink='#122039', shadow='#223553', light='#ffeac1', red='#e14139', coral='#ff7541';
  // Each route flies at a different time of day. Only scenery uses the palette.
  const palette = {
    cull:['#182c62','#435a99','#b375a1','#e4a28d','#fed39a'],
    bridge:['#156294','#329fba','#7dcacf','#ffe1a5','#fff4c8'],
    lod:['#252055','#3d4279','#7167a2','#ad88ae','#ffb186'],
    hud:['#16485b','#338696','#93c9bc','#ffc87e','#ffce8d'],
    loot:['#303076','#875dac','#ef8d92','#ffb673','#ffde94']
  }[mission];
  const night=mission==='lod';
  sprite('sky',480,270,(r,p,d,c,l)=>{
    function gradient(y,h,colors){
      const g=c.createLinearGradient(0,y,0,y+h);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      r(0,y,480,h,g);
    }
    gradient(0,195,palette||['#243f71','#5b77a3','#d28391','#ffad73','#ffde94']);
    const sun=({cull:375,bridge:265,lod:309,hud:385,loot:182})[mission]||316;
    const halo=c.createRadialGradient(sun,112,17,sun,112,117);
    halo.addColorStop(0,'#fff2aecc');halo.addColorStop(.5,'#ffb05750');halo.addColorStop(1,'#ffb14a00');
    r(0,0,480,190,halo);
    for(let i=0;i<100;i++)r(random()*480,random()*68,1,1,'#fff0b87a');
    d(sun,109,33,'#ffe797');d(sun,108,31,night?'#fbf9ff':'#fff6c2');
    for(let i=0;i<28;i++) {
      const x=random()*550-55,y=20+random()*113;
      const large=i%4===0, size=large?15:6;
      for(let j=0;j<6;j++){
        const z=Math.floor(1+size*random());
        const a=x+random()*7*size;
        r(a-z,y-z,z*3,z,large?'#77608c8c':'#ffd69b56');
        r(a-z,y-z-1,z*2,1,'#ffc79899');
      }
      r(x,y,size*8,2,large?'#f5ab96':'#ffdc9aab');
      r(x+size*3,y+4,size*6,1,'#ffd09b');
    }
    for(let i=0;i<5;i++)r(sun-28+i*2,117+i*4,59-i*3,1,'#ffac6699');
    // Snow-lit mountain faces recede behind the shipping lane.
    for(let layer=0;layer<3;layer++){
      for(let x=-40;x<540;x+=25+random()*42){
        const foot=192, h=15+random()*45+(2-layer)*13+Math.min(23,Math.abs(sun-x)*.15);
        const y=foot-h+layer*10;
        const base=['#ac7087','#745d82','#454d70'][layer];
        const face=['#e99187','#ab7282','#795c78'][layer];
        const dir=x<sun?1:-1;
        p([[x-86,foot],[x-41,y+25],[x-33,y+24],[x-14,y+10],[x,y],[x+9,y+13],[x+17,y+16],[x+75,foot]],base);
        p([[x,y],[x+dir*14,y+13],[x+dir*39,y+28],[x+dir*23,y+25],[x+dir*29,y+36],[x+dir*6,y+17],[x+dir*6,y+23]],face);
        if(layer===0)p([[x-17,y+13],[x,y],[x+12,y+15],[x+3,y+9],[x-3,y+12],[x-3,y+7]],'#ffe4b3');
      }
    }
    for(let x=0;x<480;x+=4){
      const h=2+random()*12;
      r(x,188-h,6,h+6,'#544865');
      for(let j=2;j<h;j+=3) if(random()>.36)r(x+1,189-j,2,1,'#ffc481');
      if(random()<.15)r(x,179-h,1,12,'#574b6b');
    }
    for(const x of [24,83,382,439]){
      const y=x===439?142:160;
      r(x,y,3,189-y,'#343e5c');r(x-6,y,32,3,'#343e5c');
      l(x-3,y,x+3,y-10,shadow);l(x+3,y-10,x+24,y,shadow);r(x+20,y+2,1,13,shadow);
      r(x+2,y-11,1,1,light);
    }
    gradient(191,79,['#fcac80','#677595','#2b5879','#183951','#12293e']);
    for(let i=0;i<950;i++){
      const x=random()*480,y=191+random()*79;
      const bright=Math.abs(x-sun)<random()*(24+(y-191)*.65);
      r(x,y,random()*16+1,1,bright?'#ffcf87c2':i%3?'#abc2cb43':'#22375b80');
    }
    if(palette){
      r(0,0,480,270,night?'#17155755':palette[1]+'26');
      if(night)for(let j=0;j<90;j++)r(random()*480,random()*95,1,1,'#ffeed2');
    }
    for(let j=0;j<3;j++){
      const x=225+j*12,y=69-Math.sin(j)*6;
      l(x-3,y-1,x,y+1,shadow);l(x,y+1,x+3,y-1,shadow);
    }
  });
  sprite('island',105,54,(r,p,d,c,l)=>{
    p([[1,48],[12,43],[19,35],[32,34],[44,25],[55,29],[61,36],[81,39],[96,49]],shadow);
    p([[0,48],[11,45],[29,45],[41,37],[53,42],[78,43],[104,50],[85,52],[12,51]],ink);
    for(const [x,y,h] of [[17,43,22],[25,40,30],[32,35,16],[39,35,23],[58,38,28],[66,40,16],[72,41,24],[81,46,16]]){
      for(let i=0;i<3;i++)p([[x,y-h+i*5],[x-4-i,y-h+11+i*5],[x+5+i,y-h+11+i*5]],'#1d334b');
      r(x,y-h,1,h,shadow);
    }
    for(let x=5;x<90;x+=6)r(x,52+2*random(),random()*7,1,'#e5a280');
  });
  sprite('beacon',32,60,(r,p,d,c,l)=>{
    p([[5,60],[10,16],[22,16],[28,60]],ink);
    p([[8,58],[12,18],[21,18],[25,58]],'#bc8172');
    p([[16,58],[17,18],[21,18],[25,58]],light);
    for(const y of [25,42]){r(11,y,12,7,'#a24945');r(17,y,6,7,coral);}
    r(14,36,3,4,ink);r(14,51,4,8,ink);
    r(6,15,21,3,shadow);r(10,6,13,9,ink);r(12,8,9,6,'#ffc85b');r(16,7,4,6,'#fff8c1');
    p([[6,7],[16,1],[27,7]],'#832f48');r(16,0,1,4,ink);
    r(2,10,28,1,'#fff39a88');
  });
  sprite('beam',112,28,(r,p)=>{
    for(let x=0;x<112;x++){
      const h=1+Math.round(x*.115);
      r(x,14-h,1,h*2,'rgba(255,237,155,'+(.48*(1-x/112))+')');
    }
  });
  sprite('pier',24,32,(r,p,d,c,l)=>{
    r(0,7,24,5,ink);r(0,6,24,2,'#d08360');r(0,8,24,1,'#784560');
    r(1,1,4,24,ink);r(2,0,2,4,'#ffc16c');r(4,11,1,12,'#985c5e');
    for(let i=0;i<2;i++)l(4,23-i,22,11-i,shadow);
    r(0,26,12,1,'#171f3a88');r(6,28,6,1,'#ffdf9f80');
  });
  sprite('plane',60,36,(r,p,d,c,l)=>{
    // Twin wings, canopy, fin, contra-shaded fuselage and spinner.
    p([[18,18],[10,3],[22,3],[37,16]],ink);
    p([[19,15],[14,5],[21,5],[33,15]],'#1bc3c7');r(15,5,7,2,light);
    p([[22,16],[30,7],[39,7],[46,15]],ink);
    p([[26,15],[31,9],[38,9],[42,15]],'#2e7798');r(31,9,6,2,'#baffea');r(38,11,2,3,'#78e3e0');
    p([[3,21],[1,8],[8,8],[15,15],[43,13],[54,16],[56,21],[47,26],[22,25],[14,22]],ink);
    p([[5,19],[3,10],[8,10],[14,17],[43,15],[51,17],[50,22],[44,24],[20,22]],'#0e7997');
    p([[4,10],[8,10],[14,17],[40,15],[48,17],[24,19],[6,19]],'#40f5d9');
    r(4,11,5,3,coral);r(15,16,9,2,light);r(17,16,3,6,'#f8f5d8');
    r(41,15,7,9,red);r(41,15,6,3,'#ffb241');r(48,17,3,5,light);
    r(0,18,12,3,shadow);r(0,17,10,2,light);
    p([[29,19],[41,19],[25,35],[13,35]],ink);
    p([[30,20],[38,20],[24,33],[18,33]],'#15beba');
    p([[17,33],[20,29],[26,29],[23,33]],light);
    r(21,30,6,2,coral);r(33,20,5,2,'#98fff2');
    r(53,5,2,27,'#ffecc397');r(52,9,4,18,'#fffddd55');r(53,17,6,4,ink);r(54,17,4,2,'#ffb041');
  });
  sprite('drone',36,25,(r,p,d,c,l)=>{
    p([[3,14],[6,8],[12,8],[15,4],[25,4],[29,9],[35,10],[32,19],[23,22],[10,20]],ink);
    r(8,9,20,8,'#7f2c4b');r(11,8,18,6,red);r(14,6,10,3,coral);r(15,6,7,1,light);
    r(6,12,16,5,'#2c1638');r(8,13,9,2,'#ff5427');r(9,13,5,2,'#fff377');
    r(24,11,8,7,'#3c3554');r(25,11,6,2,'#ed765a');r(25,14,3,2,'#ffddb1');
    r(14,18,8,2,red);r(9,19,4,4,ink);r(24,20,4,3,ink);
    r(13,2,16,2,ink);r(7,1,26,1,'#271e4080');r(20,2,2,3,ink);
  });
  sprite('gem',13,15,(r,p)=>{
    p([[0,5],[3,1],[10,1],[13,5],[7,15],[5,15]],'#733442');
    p([[1,5],[4,2],[9,2],[12,5],[6,13]],'#ffac11');
    p([[4,5],[6,2],[9,5],[6,12]],'#fff28c');r(2,4,9,2,'#fffcc4');
  });
  for(const full of [0,1])sprite('heart'+full,15,14,(r,p)=>{
    p([[0,6],[0,2],[2,0],[6,0],[7,2],[10,0],[13,0],[15,2],[15,6],[8,14],[6,14]],'#120f28');
    p([[1,6],[1,3],[3,1],[5,1],[7,4],[10,1],[12,1],[14,3],[14,6],[7,12]],full?'#ff5456':'#46516b');
    if(full){r(3,2,3,2,'#fff4d4');r(2,4,2,2,'#ffd3be');r(6,9,3,2,'#cf2546');}
  });
  sprite('shadow',40,7,(r,p,d)=>d(20,3,3,'#10142d96',6));
  sprite('flame',26,9,(r,p)=>{p([[0,4],[26,0],[26,9]],'#ff7339');p([[10,4],[26,2],[26,7]],'#fff9a6');});
  sprite('bolt',17,5,(r,p,d)=>{r(0,1,15,3,'#8ffffe');r(5,0,10,5,'#38bdcd');r(6,1,11,3,'#eefff9');});
  sprite('bomb',14,9,(r,p,d)=>{r(3,3,11,3,red);d(5,4,4,'#c31d3d');d(4,4,3,'#ff9d2c');d(4,4,1,'#fff');});
  sprite('spark',4,4,r=>{r(0,0,4,4,'#ff722a');r(0,0,3,3,'#ffeb81');});
  sprite('core',24,24,(r,p,d)=>{d(12,12,8,'#f25217');d(12,12,6,'#ffda55');d(12,12,4,'#ffffdc');});
  sprite('ring',24,24,(r,p,d,c,l)=>{
    for(let a=0;a<36;a++){const t=a*Math.PI/18;r(11+10*Math.cos(t),11+10*Math.sin(t),2,2,'#fff5a1');}
  });
  sprite('hud',115,24,(r,p)=>{r(0,0,115,24,'#111d34db');r(0,23,115,1,'#98c9eb80');});
  sprite('score',79,24,r=>{r(0,0,79,24,'#111d34db');r(0,23,79,1,'#98c9eb80');});
  // A tiny hand-set numeric font keeps the HUD independent of font loading.
  ['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717','11244'].forEach((rows,n)=>
    sprite('num'+n,9,15,r=>[...rows].forEach((v,y)=>{
      for(let x=0;x<3;x++)if(+v&(4>>x))r(x*3,y*3,3,3,'#ffeed5');
    })));
  return {atlas,sprites};
}
