// Render from the Play Mode captures in <run>/frames. stdout is a 30 fps RGBA stream.
import {createCanvas, loadImage} from '@napi-rs/canvas';
import {readFileSync, writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';

const width = 1440, height = 810, fps = 30;
const scene = createCanvas(width, height);
const ctx = scene.getContext('2d');
const gold = '#ffca71', mint = '#65f5c7', white = '#fffafa';
const frames = {}, readings = {}, digests = {};
const stills = ['base','ready','used'];
const sequence = (name, n) => Array.from({length:n}, (_,i) => name+'-'+i);
for (const id of [...stills,...sequence('open',16),...sequence('heal',19)]) {
  const a = readFileSync('frames/loose-'+id+'.png'), b = readFileSync('frames/atlas-'+id+'.png');
  assert.ok(a.equals(b), 'Capture mismatch '+id);
  digests[id] = createHash('sha256').update(a).digest('hex');
}
const metric = {};
for (const version of ['loose','atlas']) {
  const counts = {};
  for (const state of stills) {
    const name = version+'-'+state;
    const result = JSON.parse(readFileSync('frames/'+name+'.json'));
    assert.deepEqual([result.health,result.potions],state==='used'?[3,1]:[2,2]);
    assert.equal(result.iconTextures,state==='base'?0:version==='loose'?12:1);
    assert.equal(result.draws.length,24);
    assert.equal(new Set(result.draws).size,1);
    readings[name] = result;
    counts[state] = result.draws[0];
  }
  assert.equal(counts.used,counts.ready);
  metric[version] = counts.ready - counts.base;
}
assert.deepEqual(metric,{loose:12,atlas:1});
assert.equal(readings['loose-base'].draws[0],readings['atlas-base'].draws[0]);
writeFileSync('record.json', JSON.stringify({width,height,fps,frames:330,warmup:12,metric,readings,digests},null,2)+'\n');

async function load(key) {
  if (!frames[key]) frames[key] = await loadImage(readFileSync('frames/'+key+'.png'));
  return frames[key];
}
const page = await load('page');
const clamp = t => Math.max(0,Math.min(1,t));
const ease = t => (t=clamp(t), t*t*(3-2*t));
const mix = (a,b,t) => a+(b-a)*t;
const fade = (k,paint) => { if (k<=0) return; ctx.save(); ctx.globalAlpha*=clamp(k); paint(); ctx.restore(); };
function box(x,y,w,h,r,fill,line,lw=2) {
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
  if (fill) { ctx.fillStyle=fill; ctx.fill(); }
  if (line) { ctx.lineWidth=lw; ctx.strokeStyle=line; ctx.stroke(); }
}
function label(s,x,y,size,color,align='left',latin=false) {
  ctx.font='bold '+size+'px "'+(latin?'Avenir Next':'Hiragino Sans GB')+'"';
  ctx.textBaseline='middle'; ctx.textAlign=align; ctx.fillStyle=color;
  ctx.fillText(s,x,y);
}
function star(x,y,size,color) {
  ctx.save(); ctx.translate(x,y); ctx.scale(size,size);
  ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(0,-1);
  ctx.quadraticCurveTo(.08,-.1,.75,0); ctx.quadraticCurveTo(.08,.1,0,1);
  ctx.quadraticCurveTo(-.08,.1,-.75,0); ctx.quadraticCurveTo(-.08,-.1,0,-1);
  ctx.fill(); ctx.restore();
}
function ring(x,y,r,color) {
  ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);ctx.lineWidth=5;ctx.strokeStyle=color;ctx.stroke();
}
function tag(num, x,y, color) {
  box(x-19,y-18,38,36,11,color,'#141317',2);
  label(String(num),x,y+1,23,'#10242b','center',true);
}
function counter(value,color,y) {
  const n=String(value);
  label(n,77,y,132,color,'left',true);
  const end=77+ctx.measureText(n).width;
  label('次绘制',end+14,y+12,44,white);
}
function focus(t) {
  const progress = ease((t-3.42)/.78);
  const sheet = ease((t-3.14)/.34)*(1-ease((t-5.05)/.38));
  const alpha = ease((t-.35)/.26);
  // Annotate the actual frame, then assemble its twelve texture regions into the one source page.
  fade(alpha,()=>{
    const grad=ctx.createLinearGradient(0,270,704,270);
    grad.addColorStop(0,'#061423ee');grad.addColorStop(.68,'#071924ba');grad.addColorStop(1,'#04132600');
    ctx.fillStyle=grad;ctx.fillRect(0,0,770,height);
    const rise=(1-alpha)*24;
    ctx.save();ctx.translate(0,rise);
    label('背包图标',80,220,34,white);
    label('DRAW CALLS',242,221,25,'#bbcedb','left',true);
    const swap=ease((t-3.77)/.29);
    fade(1-swap*2,()=>{
      label('12 张散图',81,303-18*swap,55,white);
      counter(metric.loose,gold,416-18*swap);
    });
    fade(2*swap-1,()=>{
      label('1 张图集',81,303+18*(1-swap),55,white);
      counter(metric.atlas,mint,416+18*(1-swap));
    });
    const fill=clamp((t-.63)/1.76);
    for(let i=0;i<12;i++){
      const x=80+i*(24-5*progress);
      box(x,503,18+progress,10,5-4*progress,'#eee8ff36');
      fade(ease((fill*12-i)*2),()=>box(x,503,18+progress,10,5-4*progress,progress>.6?mint:gold));
    }
    ctx.restore();
  });
  // Sequential highlights show grouping, not the elapsed time of individual GPU calls.
  for (let i=0;i<12;i++) {
    const x=850+i%4*138, y=277+Math.floor(i/4)*138;
    const pulse=(t-.63-i*.147)/.32;
    fade(ease(pulse*2)*(1-ease((t-3.11)/.31)),()=>{
      box(x-63,y-63,126,126,18,null,gold,3.4);
      tag(i+1,x-46,y-46,gold);
      fade(1-ease(pulse),()=>box(x-61,y-61,122,122,17,'#ffda8377'));
    });
  }
  fade(sheet,()=>{
    box(739,103,636,567,44,'#081725');
    const tile=mix(111,128,progress);
    const step=mix(144,128,progress);
    for(let i=0;i<12;i++){
      const col=i%4, row=Math.floor(i/4);
      const x=1057+(col-1.5)*step, y=395+(row-1)*step;
      box(x-tile/2,y-tile/2,tile,tile,16*(1-progress),'#203442');
      fade(1-progress,()=>box(x-tile/2,y-tile/2,tile,tile,16*(1-progress),null,gold,3));
      ctx.drawImage(page,col*128,row*128,128,128,x-tile/2,y-tile/2,tile,tile);
    }
    fade(progress,()=>{box(799,201,516,388,5,null,mint,5);star(1312,201,23,white);});
  });
  fade(ease((t-5.1)/.36),()=>{
    box(782,208,550,414,26,null,mint,5);
    tag(1,801,224,mint);
  });
}
function pointer(t) {
  const dt=t-8.1;
  const u=ease((t-6.88)/1.14);
  const x=mix(1190,851,u),y=mix(595,275,u)-73*Math.sin(Math.PI*u);
  fade(ease((t-6.78)/.26)*(1-ease(dt/.38)),()=>{
    ctx.save();ctx.translate(x,y);ctx.scale(1-.25*ease((dt+.12)/.1),1-.25*ease((dt+.12)/.1));
    ctx.lineWidth=5;ctx.strokeStyle='#281612';ctx.fillStyle=white;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(13,79);ctx.lineTo(31,57);ctx.lineTo(53,92);ctx.lineTo(70,82);ctx.lineTo(48,48);ctx.lineTo(77,42);
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  });
  fade((1-ease(dt/.49))*(dt>=0),()=>ring(850,277,18+ease(dt/.49)*88,white));
  fade(ease(dt/.12)*(1-ease((dt-1.45)/.46)),()=>{
    ctx.save();ctx.shadowBlur=9;ctx.shadowColor='#071320';
    label('+1',325,120-40*ease(dt/.54),70,mint,'left',true);ctx.restore();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,r=54+ease(dt/.66)*56;
      star(224+Math.cos(a)*r,83+Math.sin(a)*r,19*(1-ease((dt-.35)/.53)),i%2?mint:gold);
    }
  });
}
async function pair(t) {
  const frameId = t<8.1 ? 'ready' : 'heal-'+Math.min(18,Math.round((t-8.1)*30));
  const art=[await load('loose-'+frameId),await load('atlas-'+frameId)];
  const bg=ctx.createLinearGradient(0,0,width,height);
  bg.addColorStop(0,'#182434');bg.addColorStop(.6,'#0a1321');bg.addColorStop(1,'#0c2b2c');
  ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
  label('背包图标',700,85,39,white,'right');
  label('DRAW CALLS',739,87,33,'#bdd1e2','left',true);
  for(let i=0;i<2;i++){
    const x=28+700*i,w=684,h=w*9/16,y=216;
    const color=i?mint:gold;
    const center=x+w/2;
    label(i?'优化后  ·  1 张图集':'优化前  ·  12 张散图',center,162,35,color,'center');
    ctx.save();
    box(x,y,w,h,16,null,color,4);ctx.clip();
    ctx.translate(x,y);ctx.scale(w/width,w/width);ctx.drawImage(art[i],0,0);pointer(t);ctx.restore();
    const n=String(i?metric.atlas:metric.loose);
    const end = center-67+(i?29:58);
    label(n,end,677,93,color,'right',true);
    label('次绘制',end+12,684,38,white);
  }
}
for (let frame=0;frame<330;frame++) {
  const t=frame/fps;
  if(t<6.4){
    const role=t<4.1?'loose':'atlas';
    const id=frame<16?'open-'+frame:'ready';
    ctx.drawImage(await load(role+'-'+id),0,0);
    focus(t);
  }
  if(t>=6.4){
    await pair(t);
  }
  if (!process.stdout.write(scene.data())) await once(process.stdout,'drain');
}
