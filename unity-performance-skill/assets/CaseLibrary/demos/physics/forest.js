// Original game art. Bake the distant terrain once, then draw moving props at replay coordinates.
function forest(canvas, id) {
  'use strict';
  const w = 480, h = 300;
  const plate = document.createElement('canvas');
  plate.width = w;
  plate.height = h;
  let c = plate.getContext('2d');
  c.imageSmoothingEnabled = false;
  const {PI, sin, cos, floor, round, max, abs} = Math;
  let seed = 283 + id.length;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const rand = (lo, hi) => lo + floor(random() * (hi - lo + 1));
  const ink = '#161931', dark = '#24243c', paper = '#fff6c8', honey = '#ffbc44';
  function rect(x,y,a,b,color) {
    c.fillStyle = color;
    c.fillRect(round(x),round(y),round(a),round(b));
  }
  function poly(points,color) {
    c.beginPath();
    for(let i=0;i<points.length;i+=2) c.lineTo(round(points[i]),round(points[i+1]));
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function line(x,y,u,v,col,width=1) {
    const count=max(1,abs(round(u-x)),abs(round(v-y)));
    for(let i=0;i<=count;i++) rect(x+(u-x)*i/count,y+(v-y)*i/count,width,width,col);
  }
  function oval(x,y,a,b,col) {
    a=max(1,round(a));
    b=max(1,round(b));
    for(let i=-b;i<=b;i++) {
      const d=round(a*Math.sqrt(1-i*i/(b*b)));
      rect(x-d,y+i,2*d+1,1,col);
    }
  }
  function glow(x,y,size,color,amount=.8) {
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,color+'ed');
    g.addColorStop(.42,color+'66');
    g.addColorStop(1,color+'00');
    c.save();
    c.globalCompositeOperation='lighter';
    c.globalAlpha=amount;
    rect(x-size,y-size,size*2,size*2,g);
    c.restore();
  }
  function star(x,y,s,color=paper) {
    poly([x-s,y,x-1,y-1,x,y-s*1.4,x+1,y-1,x+s,y,x+1,y+1,x,y+s*1.4,x-1,y+1],color);
    rect(x-1,y-1,3,3,color);
  }
  const palettes={
    shape:['#235584','#ffb784','#fff5bd','#ae6f72','#735576','#4c496c','#243250','#317052','#7fb954','#f9dc73'],
    actors:['#365891','#faac86','#ffe8a2','#bc787f','#805678','#513e61','#293353','#2c7463','#89ba51','#f9db65'],
    chunk:['#30569c','#80dbeb','#fff7cd','#6499c2','#4b72a1','#354f83','#253757','#23735c','#71bc68','#e1f478'],
    world:['#0a1634','#36467a','#bf93c8','#4c497e','#31325d','#1d2853','#121e39','#15545c','#189e88','#8de1a5'],
    pickup:['#1c4e79','#70cec8','#ffe4a0','#6196a0','#42758a','#2b536a','#153549','#127260','#5cb55c','#def379'],
    grid:['#392658','#c35272','#ffb665','#ac536c','#704261','#433258','#252046','#783c55','#cb5144','#ffb441'],
    depth:['#131b46','#525588','#e7998e','#725883','#4b426d','#2d3256','#1d2544','#2e5b71','#268485','#90d8a9']
  };
  const [top,haze,sun,far,mid,near,shade,moss,leaf,edge]=palettes[id];
  function pine(x,y,s,col,lit) {
    rect(x-s*.025,y-s*.8,max(1,s*.06),s*.82,col);
    for(let row=0;row<6;row++) {
      const dy=y-s+row*s*.112,r=(.064+row*.021)*s;
      for(let i=0;i<4;i++) {
        const a=r*(i+1)/4;
        const level=dy+i*s*.045;
        poly([x,level-s*.05,x+a+rand(0,2),level+s*.1,x,level+s*.06,x-a,level+s*.09],col);
        if(lit)line(x+a*.2,level,x+a,level+s*.075,lit);
      }
    }
  }
  function tower(x,y,s,body) {
    const r=floor(s*.185);
    rect(x-r,y-s,r*2,s,body);
    for(let a=-r;a<r;a+=5) rect(x+a,y-s-3,3,4,body);
    for(let i=0;i<2;i++) {
      rect(x-r-2,y-s+i*11,2*r+4,3,body);
      rect(x-r,y-s+3+i*11,r,1,sun+'66');
    }
    poly([x-r-3,y-s-2,x+r+3,y-s-2,x,y-s-r*2.2],body);
    line(x,y-s-r*2.2,x,y-s-r*3.3,body);
    poly([x,y-s-r*3.3,x+10,y-s-r*3.3+2,x,y-s-r*3.3+5],haze);
    for(let a=0;a<3;a++)rect(x-3+a*3,y-s+6,1,3,paper+'a3');
  }
  function lantern(x,y) {
    rect(x-1,y-16,2,14,ink);
    rect(x-5,y-8,11,15,ink);
    rect(x-4,y-7,9,12,'#d85a23');
    rect(x-3,y-6,7,9,honey);
    rect(x-1,y-5,3,7,paper);
    rect(x-6,y-9,13,2,'#926047');
    rect(x-4,y+6,9,2,'#d17f43');
    glow(x,y-2,25,'#ffa328',.75);
  }
  function pillar(x,y,n) {
    rect(x-11,y-n,22,n,ink);
    for(let i=0;i<n-4;i+=12) {
      rect(x-10,y-n+i,20,11,'#46405b');
      rect(x-8,y-n+i,15,9,'#745878');
      rect(x-10,y-n+i,20,2,'#bc8d79');
      rect(x-9,y-n+i,2,10,'#ab847d');
    }
    rect(x-14,y-n-3,28,7,ink);
    rect(x-13,y-n-2,26,4,'#a08175');
    rect(x-14,y-n-4,28,2,'#ffdd91');
    rect(x-2,y-n-32,4,30,ink);
    rect(x-11,y-n-33,23,3,ink);
    lantern(x+8,y-n-16);
  }
  function platform(x,y,width,height=70) {
    rect(x,y,width,height,ink);
    for(let r=0;r<height-7;r+=12) {
      for(let a=x+(r%24?-12:0);a<x+width;a+=24) {
        const l=max(a,x)+1, b=Math.min(a+24,x+width)-l;
        const paint=['#3f3b55','#34334b','#4e4661','#2f3048'][rand(0,3)];
        rect(l,y+r+2,b,10,paint);
        rect(l+1,y+r+2,b-2,1,'#857186');
        rect(l,y+r+3,2,4,'#67576a');
        rect(l+3,y+r+9,b-3,2,'#252940');
        rect(l+b*.52,y+r+5,3,1,'#2c2b48');
      }
    }
    for(let i=1;i<width-1;i+=rand(2,6)) {
      const a=rand(2,7);
      rect(x+i,y,3,a,moss);
      if(a===7)rect(x+i+1,y+6,1,rand(2,10),moss);
      rect(x+i,y-2,2,rand(2,4),leaf);
      if(random()<.25) {
        line(x+i,y,x+i+rand(-4,3),y-rand(3,9),leaf);
        rect(x+i,y-rand(2,5),2,2,edge);
      }
    }
    rect(x,y-2,width,2,leaf);
    rect(x,y-3,width,1,edge);
  }
  function ground(x,y,s,col,bright) {
    for(let n=0;n<16;n++) {
      const dx=rand(-s,s),dy=rand(-s*.48,2),a=rand(3,8);
      oval(x+dx,y+dy,a,a*.72,col);
      rect(x+dx-2,y+dy-a*.55,4,2,bright);
    }
  }

  const sky=c.createLinearGradient(0,0,0,187);
  sky.addColorStop(0,top);sky.addColorStop(.57,haze);sky.addColorStop(1,sun);
  rect(0,0,w,h,sky);
  const moon=id==='world'||id==='depth';
  const sx={shape:153,actors:172,grid:249,chunk:331,pickup:289,world:339,depth:368}[id];
  glow(sx,72,110,moon?'#ffdac2':'#ffe8a8',.58);
  oval(sx,72,27,27,paper);
  if(moon) {
    for(let i=0;i<10;i++)oval(sx+rand(-15,15),rand(60,85),rand(2,5),3,'#eec8ae77');
  }
  for(let i=0;i<85;i++) {
    const x=rand(0,w),y=rand(2,84);
    if(i%16===0)star(x,y,2);else rect(x,y,1,1,'#ffeccf94');
  }
  for(let i=0;i<23;i++) {
    const x=rand(-10,490),y=rand(8,113);
    const col=moon?'#c9beee33':'#fff3d574';
    rect(x-29,y,rand(44,91),2,col);
    for(let a=0;a<6;a++){
      const dx=x+rand(-25,14),d=rand(2,7);
      rect(dx,y-d,d*4,d,col);
    }
    rect(x+17,y+5,23,1,'#ffecbb8a');
  }
  const tx=id==='grid'?332:100;
  for(let i=-2;i<=2;i++)tower(tx+i*14,137,[24,41,62,30,27][i+2],far);
  for(let z=0;z<4;z++) {
    const color=[far,mid,near,shade][z];
    let noise=0;
    for(let x=0;x<w;x++) {
      noise=.97*noise+(random()-.49)*3;
      const f=125+z*29+sin(x*.023+z*4)*14+sin(x*.047-z)*7+noise-abs(x-240)*.1;
      rect(x,f,1,320-f,color);
      if(x%5===0 && z>0)pine(x,f+6,rand(8,27)+z*3,color);
      if(z===0&&x%3===0)rect(x,f-1,3,1,sun+'66');
    }
    const fog=c.createLinearGradient(0,102+z*28,0,179+z*28);
    fog.addColorStop(0,haze+'00');fog.addColorStop(1,sun+'55');
    if(z<3)rect(0,100+z*28,w,110,fog);
  }
  for(const side of [-1,1]) {
    for(let i=0;i<9;i++) pine(240+side*(146+rand(0,101)),225,rand(61,152),near,mid);
    for(let i=0;i<6;i++) pine(240+side*(202+rand(0,49)),250,rand(88,214),shade,near);
  }
  rect(0,223,w,77,shade);
  for(let i=0;i<270;i++)rect(rand(0,480),rand(223,299),rand(2,23),rand(1,2),i%4?near:moss);
  // Hanging branches frame the play area.
  for(const side of [-1,1]) {
    const x=side<0?0:480;
    const inward=-side;
    poly([x,255,x+inward*21,241,x+inward*15,112,x+inward*26,63,x+inward*90,0,x,0],ink);
    for(let i=0;i<16;i++){
      const a=rand(0,99),b=rand(-8,42)-a*.24;
      ground(x+inward*a,b,rand(15,27),shade,near);
      if(i%3===0) {
        const height=rand(15,37);
        for(let j=0;j<height;j++) {
          const xx=x+inward*a+sin(j*.21)*2;
          rect(xx,b+j,1,2,moss);
          if(j%6===0)rect(xx-(j%12?3:0),b+j,4,2,leaf);
        }
      }
    }
  }
  if(id==='chunk') {
    // Project the XZ arena with the same foreshortening as the marbles.
    for(let i=0;i<2;i++)pillar(i?446:34,160,55);
    for(let n=0;n<3;n++){
      const y=13-n*6;
      poly([55,91+y,425,91+y,472,254+y,8,254+y],['#171831','#604061','#b98352'][n]);
    }
    poly([55,91,425,91,472,254,8,254],'#272544');
    poly([59,95,421,95,466,250,14,250],'#37556a');
    for(let i=0;i<8;i++)for(let j=0;j<14;j++) {
      const cell=(a,b)=>[240+(a-7)*(25.8+b*.79),96+b*19];
      poly([...cell(j,i),...cell(j+1,i),...cell(j+1,i+1),...cell(j,i+1)],(i+j)%2?'#336474':'#326070');
    }
    for(const [a,b] of [[57,94],[16,250],[424,94],[464,250]]){
      oval(a,b,7,6,ink);
      oval(a,b-2,5,4,honey);
      oval(a,b-4,3,2,paper);
    }
    for(let i=0;i<360;i++) {
      const a=i*PI/180;
      rect(240+65*cos(a),172+45*sin(a),2,1,'#95dbcc91');
    }
    for(let y=103;y<248;y+=5)rect(239,y,2,3,'#b0ede5a6');
    for(let i=0;i<100;i++)rect(rand(64,414),rand(99,243),rand(1,4),1,'#7cb4bd40');
    for(let i=0;i<2;i++)line(60-i*3,97,420+i*3,97,'#e4b965',2);
    ground(49,292,33,shade,moss);ground(438,297,38,shade,moss);
  } else if(id==='world') {
    rect(65,23,350,227,'#0a1837a3');
    for(let i=0;i<2;i++){
      const x=i?413:51;
      rect(x,26,16,227,ink);
      rect(x+3,27,10,224,'#4b4360');
      rect(x+5,27,3,224,'#b37e65');
      for(let y=34;y<=248;y+=24){
        rect(x-2,y,20,6,ink);rect(x-1,y+1,18,3,'#d59250');
      }
      pillar(i?446:34,251,118);
    }
    platform(48,251,384,52);
    for(let i=0;i<7;i++) {
      rect(76+48*i,259,40,5,ink);
      rect(78+48*i,260,36,2,'#64f6cd');
    }
  } else if(id==='grid') {
    platform(0,218,111,90);platform(369,218,111,90);
    pillar(19,216,95);pillar(461,216,95);
    for(const x of [93,386])ground(x,212,13,moss,leaf);
  } else if(id==='actors'){
    platform(0,245,288);platform(384,159,96,150);
    for(const x of [292,377]) {
      rect(x-3,74,7,224,ink);rect(x,75,2,220,'#ac7757');
      for(let y=80;y<297;y+=11)rect(x-2,y,5,1,'#d2a265');
    }
    rect(282,68,106,11,ink);rect(283,70,104,4,'#bb7450');rect(290,69,86,2,'#ffce76');
    for(const x of [291,378]){oval(x,77,8,8,dark);oval(x,77,5,5,'#ce995b');oval(x,77,2,2,ink);}
    pillar(30,244,92);pillar(451,158,78);
    ground(65,242,22,moss,leaf);
  } else if(id!=='shape') {
    platform(0,247,w);
    pillar(22,245,103);pillar(457,245,103);
    for(const x of [41,439])ground(x,245,19,moss,leaf);
  }
  for(const x of [4,474]) {
    ground(x,294,42,ink,shade);
    ground(x,309,60,shade,moss);
    for(let k=0;k<13;k++){
      const a=x+rand(-35,35),b=rand(267,304);
      line(a,b,a+2,b-9,moss,2);
      rect(a,b-10,3,3,k%3?leaf:honey);
    }
  }
  c=canvas.getContext('2d',{alpha:false});
  c.imageSmoothingEnabled=false;
  function start(time){
    c.drawImage(plate,0,0);
    for(let i=0;i<33;i++){
      const x=(i*71+time*12+sin(i+time)*4)%w, y=(i*23+time*6)%h;
      if(i%6===0)glow(x,y,8,'#ffca42',.32);
      rect(x,y,i%3?1:2,1,'#fff8bfcc');
    }
  }
  function diamond(x,y,r,col) {
    poly([x,y-r,x+r,y,x,y+r,x-r,y],col);
  }
  function target(x,y,frame){
    y+=2*sin(frame*6);
    poly([x-7,y-4,x+7,y-4,x,y+3],ink);
    poly([x-6,y-6,x+6,y-6,x,y],honey);
    rect(x-5,y-6,10,2,paper);
  }
  function burst(x,y,t,col){
    if(t<0||t>1)return;
    for(let n=0;n<12;n++){
      const angle=PI*n/6, r=8+(n%3+2)*13*t;
      const a=x+cos(angle)*r,b=y+sin(angle)*r+20*t*t;
      if(t<.76||n%2)star(a,b,max(1,round((1-t)*4)),n%3?col:paper);
    }
    glow(x,y,46,col,.9*(1-t));
  }
  function shadow(x,y,r){
    oval(x,y,r,max(2,r*.23),'#070f24a6');
  }
  function fox(x,y,run=0,flip=false,blue=false) {
    const fur=blue?'#5e9fe5':'#e0662c',light=blue?'#98e6ff':'#ffa445';
    const cape=blue?'#8649ab':'#098184',bright=blue?'#fe9aea':'#45ede1';
    c.save();
    c.translate(round(x),round(y));
    if(flip)c.scale(-1,1);
    shadow(0,-1,18);
    const step=sin(run*12);
    for(const side of [-1,1]) {
      const leg=side*(6+round(4*step)),up=run?max(0,round(3*side*step)):0;
      rect(leg-4,-13-up,9,14,ink);rect(leg-2,-11-up,6,9,'#6a3d38');rect(leg-2,-9-up,6,2,honey);
      rect(leg+2,-5-up,6,6,ink);rect(leg+2,-4-up,4,2,'#a95833');
    }
    c.translate(0,round(abs(step)*-2));
    // White-tipped brush and folded travel cloak.
    poly([-7,-10,-25,-7,-36,-14,-43,-28,-31,-24,-25,-26,-9,-21],ink);
    poly([-9,-12,-25,-9,-34,-14,-40,-25,-31,-22,-25,-24,-9,-20],fur);
    poly([-34,-14,-40,-25,-31,-22,-25,-24,-29,-19,-25,-18,-31,-17,-30,-13],paper);
    poly([-13,-26,-19,-10,6,-8,13,-14,9,-30],ink);
    poly([-11,-25,-16,-12,4,-11,10,-15,8,-26],cape);
    rect(-9,-23,14,12,'#955238');line(-6,-24,6,-12,honey,2);
    rect(-13,-17,22,3,'#512e34');rect(-1,-18,5,5,honey);
    rect(-16,-24,10,11,ink);rect(-15,-23,8,8,'#b45a38');rect(-14,-22,6,2,honey);
    // Two ears, muzzle and one visible eye in profile.
    poly([-14,-26,-21,-34,-16,-33,-18,-53,-6,-46,3,-47,15,-54,15,-37,22,-34,18,-27,8,-23,-5,-23],ink);
    poly([-13,-27,-17,-32,-13,-32,-16,-50,-6,-43,4,-45,13,-51,13,-36,20,-33,16,-29,7,-25,-4,-25],fur);
    poly([-14,-47,-7,-42,-12,-39],dark);
    poly([8,-44,12,-49,12,-42],paper);
    poly([-9,-37,-5,-43,6,-44,10,-41,2,-40,1,-37],light);
    poly([-13,-32,-5,-33,1,-30,7,-34,19,-34,15,-29,6,-25,-5,-26],paper);
    rect(5,-40,4,7,ink);rect(5,-39,2,2,'white');rect(17,-35,5,4,ink);
    rect(-13,-27,22,4,cape);rect(-9,-27,16,2,bright);rect(6,-25,4,4,honey);
    const wave=round(step*3);
    poly([-13,-26,-22,-30,-38,-29+wave,-32,-26+wave,-37,-23+wave,-21,-24,-13,-21],cape);
    line(-30,-28+wave,-20,-28,bright,2);
    rect(7,-20,9,7,ink);rect(8,-19,7,4,fur);rect(13,-20,4,4,paper);
    c.restore();
  }
  return {c,ink,dark,paper,honey,rect,line,oval,poly,glow,star,diamond,target,burst,start,shadow,fox};
}
