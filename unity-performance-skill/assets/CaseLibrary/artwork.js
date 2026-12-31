'use strict';

// Small, decorative module icons. The lesson views own the actual Unity evidence.
function drawCover(root, id) {
  const colors = {
    texture: ['#153034','#35695e','#abe886','#53c39a','#17645d'],
    batch:   ['#142342','#384f84','#8df8ff','#38addf','#3850ac'],
    runtime: ['#221d40','#543d82','#dfb7ff','#9c77f4','#5531a7'],
    style:   ['#33203a','#7d3f68','#ffd9ec','#f48fc0','#a5427f'],
    assets:  ['#392432','#814a37','#ffefa0','#ffb04a','#b64721'],
    physics: ['#132b3b','#275468','#80ffdf','#2fb4cb','#186ca3'],
    build:   ['#322335','#784543','#ffe7a6','#fc9962','#b5493d'],
    web:     ['#132e45','#236566','#fff4b4','#ffc45d','#db6a27'],
    frames:  ['#252043','#513f83','#f4c8ff','#c685ff','#7244cb']
  };
  const [base,glow,light,mid,dark] = colors[id];
  root.style.setProperty('--base',base);
  root.style.setProperty('--glow',glow);
  const repeat = (n,f) => Array.from({length:n},(_,i)=>f(i)).join('');
  const linear = (name,a,b,c) => '<linearGradient id="'+id+name+'" x2=".3" y2="1"><stop stop-color="'+a+'"/><stop offset=".55" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>';
  const paint = name => 'url(#'+id+name+')';
  const face = paint('front'), edge = paint('edge'), pearl = paint('pearl');
  const path = (d,fill,stroke='none',w=1) => '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const line = (d,stroke=light,w=1.5) => path(d,'none',stroke,w);
  const circle = (x,y,r,fill,stroke='none',w=1) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const box = (x,y,w,h,r,fill,stroke='none',sw=1) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const group = (transform,contents) => '<g transform="'+transform+'">'+contents+'</g>';
  const fade = (opacity,contents) => '<g opacity="'+opacity+'">'+contents+'</g>';
  const sparkle = (x,y,s) => group('translate('+x+' '+y+') scale('+s+')',path('M0 -8Q1 -1 7 0Q1 1 0 8Q-1 1 -7 0Q-1 -1 0 -8',light));
  const cube = (x,y,s,top,side,front) => group('translate('+x+' '+y+') scale('+s+')',
    path('M-23 0 0-12 23 0 0 12Z',top)+path('M-23 0 0 12V38L-23 26Z',front)+path('M0 12 23 0V26L0 38Z',side)+line('M-23 0 0 12 23 0M0 12V38','#fff7',1));
  const grid = fade(.15,repeat(14,i=>line('M'+(i*22-60)+' 145l152 -80M'+(i*22-5)+' 145l-152 -80',mid,.7)));
  const orb = (x,y,r,name) => circle(x,y,r,paint(name))+circle(x-r*.35,y-r*.4,r*.16,'#fff9');
  const art = {
    texture() {
      return grid + group('translate(19 -4) rotate(12 126 70)',box(76,26,97,79,9,edge,mid)+
        repeat(4,i=>repeat(5,j=>box(83+j*17,32+i*17,15,15,2,(i+j)%2?dark:mid))))+
        group('rotate(-9 116 66)',box(61,23,112,90,10,dark)+box(61,18,112,90,10,'#164345',light,2)+
        repeat(5,i=>repeat(6,j=>box(66+j*17,22+i*16,17,16,0,(i+j)%2?'#235359':'#31645f')))+
        '<image href="projects/texture/after.png" x="52" y="11" width="131" height="98" style="image-rendering:pixelated"/>'+
        line('M69 36v-9h10M166 89v10h-10','#e1ffda',2))+sparkle(187,25,.88);
    },
    batch() {
      return '<image href="demos/batch/backpack.webp" width="248" height="132" preserveAspectRatio="xMidYMid slice"/>'+
        circle(35,89,15,'#091425dc','#fffb',1)+path('M31 82L42 89 31 96Z','#fff');
    },
    runtime() {
      const buses = repeat(5,i=> {
        const y=41+i*12, offset=8*Math.abs(2-i);
        return line('M94 '+y+'H'+(71-offset)+'l-11 '+(i-2)*6+'H'+(30-offset),mid,1.6)+
          circle(30-offset,y+(i-2)*6,2.4,light)+box(71,y-2,16,5,1,pearl);
      });
      return fade(.68,buses+group('translate(248) scale(-1 1)',buses))+
        repeat(2,i=>group(i?'translate(248 132) rotate(180)':'',repeat(7,j=>box(92+10*j,16,4,15,1.5,pearl))))+
        box(81,27,86,84,13,dark)+box(81,23,86,84,13,edge,light,1.4)+box(87,29,74,72,9,'#382665',mid)+
        box(94,35,60,60,6,face)+box(97,38,54,54,5,'#49327a')+
        line('M113 57l-8 8 8 8M135 57l8 8-8 8M128 51l-8 28','#fcf5ff',3.8)+circle(90,32,2,'white')+sparkle(167,24,.85);
    },
    style() {
      const bar = (x,y,w,fill) => box(x,y,w,5,2.5,fill);
      return grid + group('rotate(5 124 66)',box(66,24,122,88,10,dark,mid))+
        box(60,19,128,92,11,'#2a1a33',light,1.4)+path('M60 36V30Q60 19 71 19H177Q188 19 188 30V36Z',edge)+
        circle(71,28,2.6,'#fff')+circle(80,28,2.6,'#fffa')+circle(89,28,2.6,'#fff6')+
        line('M79 46q-6 0-6 6v13q0 6-5 6 5 0 5 6v13q0 6 6 6M169 46q6 0 6 6v13q0 6 5 6-5 0-5 6v13q0 6-6 6',light,3)+
        bar(86,49,42,light)+bar(94,61,60,mid)+bar(94,73,46,'#ffc58f')+bar(94,85,54,mid)+bar(86,97,24,light)+
        circle(181,104,14,face,'#fff',1.2)+line('M174 104l5 5 9-10','#4b1c3c',3)+sparkle(54,30,.95);
    },
    assets() {
      return group('rotate(-7 124 66)',path('M65 40Q65 32 74 32H104L114 42H175Q182 42 182 50V100Q182 107 173 107H74Q65 107 65 100Z',edge,mid)+
        group('rotate(13 128 74)',box(93,22,78,71,6,'#ffcdaa','#fff6c8'))+
        group('rotate(-6 122 63)',box(81,25,80,73,6,pearl,'#fff5d7')+circle(99,40,5,mid)+path('M84 68l22-19 12 9 15-17 25 27Z',dark))+
        path('M72 106Q65 105 67 98L77 59Q78 53 85 53H190Q196 53 194 60L184 100Q182 106 175 106Z',face,light,1.2)+
        line('M85 59h101','#fff7',1.7)+path('M114 88c-13 0-14-15-3-17 5-14 24-13 27 0 14-2 18 17 4 17Z',light)+
        path('M124 72h6v9h6l-9 10-9-10h6Z',dark))+sparkle(60,30,1);
    },
    physics() {
      return grid + fade(.72,line('M50 94L122 56 203 94 131 125Z',mid,1.3))+
        '<g stroke-dasharray="3 5">'+line('M32 81Q64 5 106 50T162 69Q182 38 214 57',light,2)+'</g>'+
        fade(.42,circle(78,91,24,'#0b2c4c')+circle(154,98,21,'#0b2c4c'))+
        orb(81,65,27,'ball')+orb(151,80,22,'warm')+orb(167,35,11,'ball')+
        line('M112 58l8 7 3-12M114 85l7 -4M131 48l5-8','#f7ffd0',2.9)+sparkle(57,36,.8);
    },
    build() {
      return grid + cube(124,41,1.94,light,edge,face)+
        path('M94 32l15-8 46 24v26l-15 8V56Z','#fff0bf')+
        path('M140 56l15-8v25l-7 1-8 7Z','#f9c984')+
        path('M86 69l24 12v15L86 84Z','#ffdeb0')+line('M90 75l11 6M90 80l15 8',dark,1.6)+
        line('M70 46l0 41 41 23M178 46v39l-41 24',mid,1.3)+sparkle(177,30,.9);
    },
    web() {
      const hills = path('M37 89L80 37 104 59 141 21 199 90Z','#397989','#b1ffe3',1.4)+
        path('M57 64L80 37 101 57 82 52 77 58 73 54Z M109 54L141 21 174 61 147 45 138 52 131 42Z','#defbf6');
      const pine = (x,y,s) => group('translate('+x+' '+y+') scale('+s+')',
        path('M0-45L-10-24H-6L-16-10H-10L-21 5H21L10-10H16L6-24H10Z','#124651','#83dfb9',1));
      return circle(105,43,26,face)+hills+pine(50,84,.67)+pine(68,85,.94)+pine(186,85,1)+
        path('M31 91Q113 73 209 90Q122 106 31 91','#78dbac')+
        path('M76 89L109 41 153 53 175 90Z',face,'#fff1b4',1.5)+
        path('M78 89L109 41 136 89Z','#ef8840','#fff1b4',1.5)+
        path('M93 89L108 58 121 89Z','#683d39')+line('M103 34L139 92M113 34L76 92','#fff1bb',2)+
        box(54,101,137,10,5,edge,'#88e3df')+box(56,103,95,6,3,face)+circle(151,106,4,'#fffbd8')+
        sparkle(68,29,1.1)+sparkle(183,38,.7);
    },
    frames() {
      return path('M55 100A69 69 0 0 1 193 100Z',edge,mid,1)+path('M60 100A64 64 0 0 1 188 100Z','#201e40')+
        repeat(23,i=>group('translate(124 98) rotate('+(-90+i*180/22)+')',
          line('M0-56V-'+(i%5===0?'39':'44'),i>17?'#ff9977':i>12?light:mid,4.6)))+
        path('M119 94L164 60 129 102Z','#ff977b','#ffe1b4',1.3)+
        circle(124,99,11,face,light,1.6)+circle(124,99,5,'white')+
        line('M73 22l8 9M182 22l-6 8M124 13v9',light,2.6)+sparkle(49,63,.8);
    }
  };
  const gradient = (suffix,a,b,c) => '<radialGradient id="'+id+suffix+'" cx=".3" cy=".23" r=".8"><stop stop-color="'+a+'"/><stop offset=".6" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></radialGradient>';
  const defs = linear('front',light,mid,dark)+linear('edge',mid,dark,base)+linear('pearl','#fff',light,mid)+
    gradient('ball','#eeffff',mid,dark)+gradient('warm','#fff4cc','#ffaa61','#b04752');
  const stars = repeat(34,i=>circle((7+i*53)%242,8+(13+i*73)%114,i%3===0?1.2:.65,light));
  root.innerHTML = '<svg viewBox="0 0 248 132" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><defs>'+
    defs+'</defs>'+fade(.52,stars)+art[id]()+'</svg>';
}
