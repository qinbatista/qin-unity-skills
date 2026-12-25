// Paired illustrations explain the selected condition. Exact units come from the record or model below each drawing.
function comparisonScene(id, index, value, side, x, portion) {
  const left = !side, i = index, cyan='#8deedb', blue='#85bdff', amber='#ffd188', red='#ff9583';
  const dark='#111e32', steel='#456484', white='#f3fcff', hue='var(--hue)';
  const repeat = (n, fn) => Array.from({length:n}, (_,j)=>fn(j)).join('');
  const dot = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const box = (x,y,w,h,c,r=4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const line = (d,c,w=3) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const flat = (d,c) => `<path d="${d}" fill="${c}"/>`;
  const group = (x,y,shape,k=1) => `<g transform="translate(${x} ${y}) scale(${k})">${shape}</g>`;
  const word = (x,y,s,c=white,size=20) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="680" fill="${c}">${s}</text>`;
  const grid = (cols,rows,fn) => repeat(cols*rows, j=>fn(j%cols,Math.floor(j/cols),j));
  const arrow = (x,y,w,c=hue) => line(`M${x} ${y}h${w}m-7 -7 7 7-7 7`,c,4);
  const rack = (n,c,cols=8,rows=4) => grid(cols,rows,(u,v,j)=>box(120-cols*11+u*22,78-rows*11+v*22,18,18,j<n?c:steel));
  const unit = (x,y,c,k=1) => group(x,y,
    box(-20,22,40,7,'#08142799')+box(-13,11,10,15,c)+box(4,11,10,15,c)+
    box(-18,-3,36,20,c,6)+box(-23,-22,46,27,c,10)+box(-18,-15,36,14,dark,5)+
    box(-11,-12,6,8,white)+box(5,-12,6,8,white)+line('M-15-17h18',white,2)+box(-6,7,12,5,dark),k);
  const crate = (x,y,c,k=1) => group(x,y,
    flat('M0-33 36-15V21L0 39-36 21V-15Z',c)+flat('M0 3 36-15V21L0 39Z','#0c19404a')+
    flat('M-36-15 0-33 36-15 0 3Z','#ffffff3a')+line('M-36-15 0 3 36-15M0 3V38M-18-24 18-6V7',dark),k);
  const burst = (x,y,c,k=1) => group(x,y,dot(0,0,31,c+'22')+dot(0,0,18,c+'60')+
    repeat(8,j=>`<g transform="rotate(${j*45})">${flat('M-4 -8 0 -32 4 -8Z',c)}</g>`)+dot(0,0,10,c)+dot(0,0,5,white),k);
  const pane = (x,y,w,h,c=steel) => box(x,y,w,h,c,9)+box(x+3,y+3,w-6,h-6,dark,7);
  const screen = content => pane(23,18,194,118)+content;
  const ticks = (n,fill,c) => repeat(n,j=>box(24+j*192/n,116,192/n-3,12,j<fill?c:steel,2));
  const stamp = (yes,x=184,y=107) => dot(x,y,20,yes?cyan:red) +
    line(yes?`M${x-9} ${y}l6 6 12-13`:`M${x-7} ${y-7}l14 14m0 -14-14 14`,dark,4);
  const file = (x,y,c,k=1) => group(x,y,flat('M-23-30H6L23-13V30H-23Z',c)+flat('M6-30V-13H23Z',white)
    +line('M-13-5h22M-13 5h26M-13 15h16',dark,4),k);
  const token = (x,y,c) => dot(x,y,20,c)+dot(x,y,15,dark)+flat(`M${x} ${y-11}l8 11-8 11-8-11Z`,c);
  const dial = (v,limit,c) => {
    const angle = -Math.PI+Math.PI*Math.min(v/limit,1);
    return line('M47 103a73 73 0 0 1 146 0',steel,13)+
      repeat(11,j=>`<g transform="rotate(${j*18} 120 103)">${line('M45 103h10',white,2)}</g>`)+
      line(`M120 103l${63*Math.cos(angle)} ${63*Math.sin(angle)}`,c,6)+dot(120,103,10,c)+dot(120,103,4,dark);
  };
  const chip = (label,c) => repeat(5,j=>line('M61 '+(43+j*17)+'h12m94 0h12',steel,6))+
    pane(71,26,98,102,c)+word(120,85,label,c,22);
  function paint() {
    switch(id) {
      case 'hud': {
        const slots=!i&&left?60:x;
        return pane(22,17,196,118)+grid(12,5,(u,v,j)=>box(33+u*15,31+v*14,10,10,
          Math.floor((j+1)*slots/60)>Math.floor(j*slots/60)?hue:steel,2))+
          word(120,121,slots===value?'60 FRAMES':'+'+(value-slots)+' SYNC',amber,15);
      }
      case 'pool': {
        const count=[2,4,8][i], groups=left&&x>10?2:1, rows=left?Math.ceil(x/groups):1;
        const scale=Math.min(1.15,7.2/rows,9/(groups*count));
        return repeat(left?x:1,r=>repeat(count,j=>group(
          120+((j-(count-1)*.5)*21+(groups>1?(r%2-.5)*(count*21+14):0))*scale,
          75+(Math.floor(r/groups)-(rows-1)*.5)*18*scale,
          '<g class="projectile">'+flat('M0-8 6-1V5H-6V-1Z',hue)+box(-5,6,10,2,amber)+'</g>',scale)))+
          (left?'':line('M46 50Q122-2 194 49l-13 1m13-1-1-13M194 102Q122 154 46 103l13-1m-13 1 1 13',cyan,4));
      }
      case 'alloc':
        return i ? pane(36,51,168,47)+(left?'':repeat(4,j=>box(46+j*38,60,32,28,hue))) :
          left?repeat(4,j=>file(52+j*44,65+j*7,blue,.95)):pane(21,47,198,58,cyan)+
            repeat(6,j=>box(31+30*j,59,26,34,j<4?cyan:steel))+line('M81 116q39 31 78 0l-11-1m11 1-2 10',cyan);
      case 'active': return rack((left||i)?32:4,hue);
      case 'logs':
        return (left||i?file(59,77,amber):file(59,77,steel)) + (left||i?arrow(96,76,34):stamp(false,113,76)) +
          pane(143,42,74,68)+word(180,83,i?'ON':'OFF',i?cyan:red,18);
      case 'tint':
        return repeat(i?1:2,j=>unit(i?120:62+116*j,102,i||j?'#61e999':red,.94)+
          line(`M${i?120:62+116*j} 75  ${left&&!i?62+116*j:120} 37`,steel))+
          (left&&!i?dot(62,34,17,white)+dot(178,34,17,white):dot(120,34,17,white));
      case 'passes':
        return left?dot(63,76,29,amber)+dot(175,76,39,blue)+dot(175,76,31,dark)+word(118,83,'+'):
          dot(120,76,46,blue)+dot(120,76,38,dark)+burst(120,76,amber,1.32);
      case 'load':
        return left?repeat(3,j=>box(62,35+30*j,116,26,blue)+dot(160,48+30*j,5,dark)+box(72,45+30*j,32,6,dark)) :
          [chip('HIT',cyan),crate(77,76,cyan,.94)+crate(165,76,cyan,.94),unit(120,73,cyan,1.65)][i];
      case 'leases': return repeat(2,j=>{
        const c=j>=2-value?(j?amber:blue):steel;
        return unit(64+112*j,62,c,1.24)+word(64+112*j,122,j?'B':'A',c);
      });
      case 'late': return crate(111,74,left?blue:i?cyan:steel,1.45)+(left?'':stamp(!!i));
      case 'bundle': return file(53,76,amber)+line('M87 76h37',value?hue:steel)+crate(166,73,value?hue:steel)+
        (value?'':line('M93 65l22 22m-22 0 22-22',amber));
      case 'tail': return repeat(8,j=>box(33,12+j*15,174,10,steel)+
          box(33,12+j*15,left||j===0?174:1,10,hue))+word(120,151,['P50','P95','MAX'][i],white,15);
      case 'hits':
        return screen(left||!i?burst(58,85,red,.82)+burst(132,60,cyan,.86)+burst(199,94,blue,.6):
          i===1?burst(52,94,blue,.77):'');
      case 'emit':
        return line('M28 113h186',steel)+box(left?86:183,98,30,15,amber)+
          (left?'':arrow(107,105,61,amber))+
          (value===2?burst(59,63,red):'')+(value?burst(value===2?142:197,65,value===2?cyan:blue):'');
      case 'water': return repeat(value,j=>{
        const x=120+(j-(value-1)/2)*49;
        return i===0?crate(x,76,hue,.61):i===1?pane(x-21,51,42,50,hue)+line(`M${x-16} 83q8-13 16 0t16 0`,hue):
          grid(3,4,(u,v)=>dot(x-13+13*u,55+14*v,5,hue));
      })+(!left?line('M78 51q41-45 84 0l-12-1m12 1 0-12M162 102q-41 45-84 0l12 1m-12-1 0 12',cyan):'');
      case 'chunk':
        return i ? repeat(5,j=>line(`M${39+40*j} 101L${left?39+40*j:120} 43`,steel)+unit(39+40*j,107,hue,.64))+
          (left?repeat(5,j=>dot(39+40*j,41,10,amber)):token(120,39,amber)) :
          grid(6,4,(u,v)=>group(40+u*32,32+v*29,(left?'':box(-14,-12,28,24,'#3e867f'))+
            grid(2,2,(c,r)=>dot(-5+10*c,-5+10*r,4,hue))));
      case 'world': {
        const y=left||!i?48:108;
        return pane(17,21,206,52)+pane(17,82,206,52)+box(72,51,96,9,amber)+
          dot(120,y,11,dark)+dot(120,y,6,hue)+line('M120 '+(y-14)+'v28M106 '+y+'h28',hue,2);
      }
      case 'depth':
        return box(78,78,84,24,amber)+arrow(36,side&&i?42:90,168,hue)+
          (left?'':i?line('M111 34l18 16m-18 0 18-16',red):dot(78,90,7,white));
      case 'pickup': return unit(45,81,!left&&i?steel:blue)+unit(195,81,!left&&i!==2?steel:amber)+
        (left||value?token(120,76,amber):stamp(false,120,76))+
        (left||!i?arrow(66,77,27):'')+(left||i===2?line('M172 77h-25l7-7m-7 7 7 7',amber):'');
      case 'actors':
        return unit(56+(i&&side?33:0),92,blue,1.12)+
          (left||i?unit(150+(i&&side?33:0),55,amber,1.12):'')+
          (side&&i?arrow(39,133,43)+arrow(133,96,43):'');
      case 'grid':
        return grid(7,4,(u,v)=>box(29+u*26,23+v*26,24,24,side&&v===1?'#386566':dark,2))+
          (left?repeat(7,j=>line(`M42 61L${42+j*26} 113M42 61L${42+j*26} 35`,steel,1.6)):arrow(42,61,150,cyan))+
          repeat(14,j=>dot(42+(j%7)*26,35+Math.floor(j/7)*78,5,hue))+dot(42,61,7,amber)+dot(198,61,7,amber)+(i?burst(125,61,amber,.7):'');
      case 'floor': return screen(box(32,26,176,102,'#324860')+(i?box(92,49,56,56,cyan,0):''));
      case 'versions': return chip(left?'6.3':'6.7',hue);
      case 'strip': return crate(120,72,hue,1.6)+box(80,64,80,28,hue)+word(120,84,(left?['POST','LTO','BASE','LEAN','LEAN']:['LEAN','LEAN','LEAN','PRUNE','SAFE'])[i],dark,16);
      case 'network': return dial(value,34000,hue)+word(120,130,(value/1000).toFixed(2)+' s',white,17);
      case 'cpu': return chip(left?'1×':'4×',hue);
      case 'cache': return repeat(3,j=>file(57+63*j,65,hue,.96)+(left?line(`M${57+63*j} 103v24m-7-7 7 7 7-7`,blue):stamp(true,57+63*j,114)));
      case 'first-use': return crate(90,74,hue,1.43)+(i===0?file(177,74,left?steel:amber,.86):
        (left||i===2?burst(177,75,steel,.78):burst(177,75,amber,.96)));
      case 'saver': return left||i===2?crate(120,73,blue,1.49): i===1?crate(72,69,blue,1.2)+crate(166,77,amber):crate(120,73,cyan);
      case 'parity': return '<g transform="translate(120 55) scale('+(left||!i?1:.5)+' 1)">'+unit(0,0,hue,1.35)+'</g>'+ticks(8,0,hue)+repeat(3,j=>dot(34+(j===1&&i&&side?5:3*j)*24,122,8,amber));
      case 'budget': return crate(120,69,hue,1.4)+box(87,58,66,28,hue)+word(120,78,'Wasm',dark,17)+(left?'':stamp(!i&&x>=value));
      case 'retry': return ticks(10,value/100,hue)+file(120,64,hue,1.24)+(left?'':stamp(i===1));
      case 'pacing': {
        const threshold=[40,20,10][i], h=1.6*value, signal=value>threshold&&portion>=50;
        return repeat(3,j=>box(48+j*52,126-h,40,h,left?blue:signal?red:cyan))+
          line(`M29 ${126-1.6*threshold}h182`,amber,3)+repeat(3,j=>word(68+j*52,145,(j+1)+'s',white,15));
      }
      default: throw Error('Missing comparison scene for '+id);
    }
  }
  return `<svg class="scene" viewBox="0 0 240 154" aria-hidden="true">
   <path d="M0 110 120 146 240 110M0 128 120 92 240 128" stroke="#a7c8ff17" fill="none"/>
   <ellipse cx="120" cy="118" rx="88" ry="14" fill="#03162838"/>${paint()}</svg>`;
}
