// Scrubbable illustrations for the code reader. No simulation timings are inferred.
const showEffect = (() => {
  const el = id => document.getElementById(id);
  const box = el('fx'), play = el('fxPlay'), clock = el('fxTime');
  const surface = box.querySelector('canvas'), ctx = surface.getContext('2d');
  const {width:w,height:h} = surface;
  const clamp = n => Math.min(1,Math.max(n,0));
  const smooth = x => clamp(x)**2 * (3 - 2*clamp(x));
  function rect(x,y,a,b,color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x),Math.round(y),a,b);
  }
  function disc(x,y,r,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  function glow(x,y,r,color) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,'transparent');
    disc(x,y,r,g);
  }
  function stage(wet) {
    const sky = ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#141833');sky.addColorStop(.67,'#52699b');sky.addColorStop(1,'#8fa9bf');
    rect(0,0,w,h,sky);
    glow(264,25,54,'#73f4ff58');
    disc(264,25,13,'#fae8c0'); disc(258,20,12,'#354572');
    for(let i=0;i<55;i++) rect((i*71)%w, (i*i*47)%58, i%7?1:2, 1,'#c4f2ffb8');
    for(let layer=0;layer<2;layer++) {
      const hue = layer ? '#1b324d' : '#344872';
      for(let i=0;i<30;i++) {
        const x = (i*83+layer*19)%330-6;
        const y = 41+layer*18+(i*17)%21;
        rect(x-1,y,3,47,hue);
        for(let k=1;k<9;k++) rect(x-k,y+3*k,k*2,5,hue);
      }
    }
    rect(0,85,w,29,wet?'#156184':'#1b2135');
    for(let i=0;i<46;i++) {
      const x=i*7;
      if(wet) rect(x,86+i*7%26,3+i%6,1,i%2?'#7fe9fe99':'#103951');
      else {
        rect(x,85,7,4+i%4,'#286556');
        rect(x,84,7,2,'#72ce95');
        rect(x,92+i%6,5,4,'#282e48');
        if(i%3===0) rect(x,80-i%4,2,6,'#7fcb8f');
      }
    }
  }
  function sprite(picture,palette,x,y,s) {
    picture.forEach((line,row)=>{
      for(let i=0;i<line.length;i++) if(line[i]!=='.')
        rect(x+(i-line.length/2)*s,y+(row-picture.length)*s,s,s,palette[line[i]]);
    });
  }
  function wizard(x,y) {
    sprite(['.....aa....','....abb....','...abba....','...bcccb...','.abbbbbbbb.',
      '..addddd...','..addebe...','..addede...','...cccc....','..abbbaa...',
      '.abbbbba...','aaaabbbaa..','..dd.dd....'],
      {a:'#6049ab',b:'#ab87fb',c:'#ffe995',d:'#241e41',e:'#fbdebf'},x,y,3);
    rect(x+14,y-30,3,27,'#db9459');
    glow(x+16,y-31,12,'#ffe18fbf');disc(x+16,y-31,3,'#fcf4a9');
  }
  function slime(x,flash=0) {
    const tint = rgb=>'rgb('+rgb.map(a=>Math.round(a+(255-a)*flash)).join(',')+')';
    const colors={a:tint([18,117,149]),b:tint([44,218,185]),c:tint([179,255,218]),d:tint([15,40,64])};
    sprite(['....aaa....','..abbbba...','.abcccbbba.','.abbbbbbbba','abdbbdbbbba',
      'abdbbdbbbba','abbbbbbbbba','abbbbbbbbaa','.aaaaaaaaa.'],colors,x,85,3);
  }
  function burst(x,y,age,n,dust=false) {
    if(age<0||age>=1)return;
    ctx.globalAlpha=1-age*age;
    if(!dust)glow(x,y,27*(1-age),'#ffaf3b');
    for(let i=0;i<n;i++) {
      const angle=(dust?-.9:2)*Math.PI*(i+.5)/n;
      const radius=(11+age*(15+7*(i%3)));
      const px=x+Math.cos(angle)*radius, py=y+Math.sin(angle)*radius*(dust ? .38 : 1)+age*age*12;
      if(dust) disc(px,py,3+age*4,'#ffd099');
      else {
        ctx.save();ctx.translate(px,py);ctx.rotate(angle);
        rect(-4,-1,9,3,i%2?'#ff933e':'#fff3a2');rect(1,-1,4,2,'#fffce9');
        ctx.restore();
      }
    }
    ctx.globalAlpha=1;
  }
  function render(rule,t) {
    const wet=rule==='water-ring', moving=wet||rule==='step-dust';
    stage(wet);
    wizard(moving?46+212*t:47,85-(moving?Math.abs(Math.sin((t-.2)*Math.PI/.37))*5:0));
    if(moving) {
      for(const start of [.2,.57,.94]) {
        const u=(t-start)/.59, x=46+start*212;
        if(u<0||u>=1)continue;
        if(!wet) {burst(x,84,u,4,true);continue}
        ctx.strokeStyle='rgba(171,245,255,'+(1-u)+')';
        ctx.lineWidth=2;
        ctx.beginPath(); ctx.ellipse(x,88,6+u*48,1.8+u*14.4,0,0,Math.PI*2);ctx.stroke();
      }
      return;
    }
    if(rule==='chain-hit') {
      [130,197,264].forEach((x,i)=>{
        slime(x);
        burst(x,62,(t-.24-.16*i)/.54,8);
      });
      return;
    }
    const flash=rule==='hit-flash';
    const hit=clamp((t-.4)/.35);
    slime(249,flash && t>=.4 ? 1-hit : 0);
    const orb=rule==='orb-light';
    const x=63+182*clamp(t/(orb ? .84 : .4));
    if(orb) {
      // The same shared squared radius, rendered into the preview in additive RGB.
      const pixels=ctx.getImageData(Math.round(x)-25,29,50,50);
      const fade=clamp((1-t)/.16);
      for(let i=0;i<2500;i++){
        const r2=((i%50-24.5)**2+(Math.floor(i/50)-24.5)**2)/625;
        const glow=clamp(1-r2)**2, core=1-smooth((r2-.02)/.14);
        pixels.data[4*i]+=255*fade*(glow+.35*core);
        pixels.data[4*i+1]+=255*fade*(.24*glow+.7*core);
        pixels.data[4*i+2]+=255*fade*(.04*glow+.52*core);
      }
      ctx.putImageData(pixels,Math.round(x)-25,29);
    } else if(t<.4) {
      rect(x-17,61,17,2,'#ffd67f');rect(x-3,60,4,4,'#fffcd8');
    } else if(!flash) burst(239,62,(t-.4)/.58,8);
  }
  let selected,animation,preview;
  const paint=()=>render(selected.id,Number(clock.value)/100);
  function stop() {
    cancelAnimationFrame(animation); animation=0; play.textContent='播放';
  }
  clock.oninput=()=>{stop();preview=false;paint()};
  play.onclick=()=>{
    if(animation)return stop();
    play.textContent='暂停';
    const offset=preview || Number(clock.value)===100 ? 0 : Number(clock.value);
    preview=false;
    const start=performance.now()-offset*20;
    function tick(now) {
      clock.value=Math.round((now-start)/20);
      paint();
      if(Number(clock.value)===100)stop();
      else animation=requestAnimationFrame(tick);
    }
    animation=requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
  return rule=>{
    if (selected===rule) return;
    stop();
    selected=rule;
    box.hidden=!rule;
    if (!rule) return;
    surface.setAttribute('aria-label',rule.title+' · 画面示意');
    preview=true;
    clock.value=rule.time;
    paint();
  };
})();
