// Run from the tagged MaskReplay working directory. stdout is the silent RGBA stream.
import {createCanvas, loadImage} from '@napi-rs/canvas';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {readFileSync, writeFileSync} from 'node:fs';

const width = 1440, height = 810, fps = 30, frames = 360;
const canvas = createCanvas(width, height), ctx = canvas.getContext('2d');
const roles = ['mask', 'rect'];
const readings = {}, digests = [];
for (const role of roles) {
  const r = readings[role] = JSON.parse(readFileSync('frames/' + role + '.json'));
  assert.equal(r.pageCount, 1);
  assert.equal(r.popMaterials, role === 'mask' ? 1 : 0);
  assert.deepEqual(r.draws, Array(97).fill(role === 'mask' ? 6 : 4));
  assert.equal(r.empty, role === 'mask' ? 5 : 3);
  assert.equal(r.offsets.length, 97);
  assert.equal(r.offsets[0], 0);
  assert.equal(r.offsets[96], 552);
}
assert.deepEqual(readings.mask.offsets, readings.rect.offsets);
const source = (role, id) => readFileSync('frames/' + role + '-' + id + '.png');
for (const id of [...Array(97).keys(), 'empty']) {
  const left = source('mask', id);
  assert.ok(left.equals(source('rect', id)), 'Different captures at ' + id);
  digests.push(createHash('sha256').update(left).digest('hex'));
}
assert.ok(new Set(digests).size > 90, 'Missing scroll motion');
writeFileSync('scroll-record.json', JSON.stringify({width, height, fps, frames, warmup:16, readings, digests}, null, 2)+'\n');

const white = '#f4f7ff', gold = '#ffcc78', mint = '#6af0c6';
const unit = v => Math.max(0, Math.min(1, v));
const ease = v => (v=unit(v), v*v*(3-2*v));
function box(x,y,w,h,r,fill,line,stroke=2) {
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
  if (fill) { ctx.fillStyle=fill; ctx.fill(); }
  if (line) { ctx.lineWidth=stroke; ctx.strokeStyle=line; ctx.stroke(); }
}
function text(s,x,y,size,color,align='center',latin=false) {
  ctx.font='bold '+size+'px "'+(latin?'Avenir Next':'Hiragino Sans GB')+'"';
  ctx.textAlign=align;
  ctx.textBaseline='middle';
  ctx.fillStyle=color;
  ctx.fillText(s,x,y);
}
function stroke(points,color,width=4) {
  ctx.beginPath();
  for (const [x,y] of points) ctx.lineTo(x,y);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
}
function corners(x,y,w,h,c,l=22) {
  for (const i of [-1,1]) for (const j of [-1,1]) {
    const a=x+(i>0?w:0), b=y+(j>0?h:0);
    stroke([[a-i*l,b],[a,b],[a,b-j*l]],c,5);
  }
}
function band(start,end) {
  if (end <= start) return;
  ctx.save();
  const top=108+414*start, bottom=108+414*end;
  ctx.beginPath();
  ctx.rect(68,top,552,bottom-top);
  ctx.clip();
  ctx.fillStyle='#ffb84945';
  ctx.fillRect(68,108,552,414);
  for (let x=-400;x<630;x+=28) stroke([[x,522],[x+414,108]],'#ffca6585',5);
  ctx.restore();
  if (start>0 || end<1) {
    const y=start>0?top:bottom;
    stroke([[68,y],[620,y]],'#fff0bf',6);
  }
}
// Amber hatching visualizes stencil state. The actual hidden stencil has no color output.
function explain(right,t) {
  if (t<4 || t>=8.25) return;
  const write=ease((t-4.15)/.86), clear=ease((t-6.95)/.95);
  if (!right) band(clear,write);
  ctx.save();
  ctx.globalAlpha=unit((t-4)*6)*unit((8.25-t)*5);
  const c=right?mint:gold;
  if (!right) ctx.globalAlpha*=1-clear;
  box(68,108,552,414,0,null,c+'aa',2);
  corners(68,108,552,414,c,30);
  ctx.restore();
  if (right) return;
  const age=t<6.87?t-4.15:t-6.95;
  if (age>0 && age<1.19) {
    ctx.save();
    ctx.globalAlpha=ease(age/.18)*ease((1.19-age)/.23);
    const y=313+25*(1-ease(age/.55));
    box(282,y-44,124,88,44,'#251b0bf5',gold,4);
    text('+1',344,y+1,60,gold,'center',true);
    ctx.restore();
  }
}
function step(x,w,title,extra,on,focus) {
  const c=extra?gold:white;
  ctx.save();
  ctx.globalAlpha=on?1:.43;
  box(x,674,w,66,15,focus?(extra?'#654725':'#324961'):(extra?'#352e27':'#202e43'),focus?c:(extra?'#816040':'#40536b'),focus?3:1.5);
  text(title,x+w/2-(extra?28:0),707,29,c);
  if (extra) {
    box(x+w-64,685,52,44,11,gold);
    text('+1',x+w-38,708,26,'#302014','center',true);
  }
  ctx.restore();
}
function flow(right,t) {
  const stage=t<3.92 || t>=8.25 ? 3 : t<5.43 ? 0 : t<6.87 ? 1 : 2;
  if (right) {
    box(38,674,612,66,15,stage===1?'#134d45':'#113332',stage===1?mint:'#337868',stage===1?3:1.5);
    corners(74,694,34,26,mint,9);
    text('直接按矩形坐标裁剪',355,707,31,mint);
    return;
  }
  step(4,211,'写入遮罩',true,true,stage===0);
  step(256,176,'绘制物品',false,stage>=1,stage===1);
  step(473,211,'清除遮罩',true,stage>=2,stage===2);
  for (const x of [235,452]) stroke([[x-4,698],[x+4,707],[x-4,716]],'#98adca',4);
}
const empty=await Promise.all(roles.map(role=>loadImage(source(role,'empty'))));
const bg=ctx.createLinearGradient(0,0,0,height);
bg.addColorStop(0,'#142237');
bg.addColorStop(1,'#0b1423');
ctx.lineJoin=ctx.lineCap='round';
const preview=process.argv.includes('--preview');
for (let f=0; f<frames; f++) {
  if (preview && ![0,48,142,181,218,285,359].includes(f)) continue;
  const t=f/fps;
  const id=Math.min(96,Math.max(0,Math.min(f-10,347-f)));
  ctx.fillStyle=bg;
  ctx.fillRect(0,0,width,height);
  stroke([[720,18],[720,742]],'#35435a',2);
  for (const [i,role] of roles.entries()) {
    const c=i?mint:gold;
    const picture=await loadImage(source(role,id));
    ctx.save();
    ctx.translate(24+i*704,0);
    box(9,20,7,39,3,c);
    text(i?'RectMask2D':'Mask',35,41,43,c,'left',true);
    text(String(readings[role].draws[id]),555,41,54,c,'right',true);
    text('次 / 帧',569,41,31,white,'left');
    ctx.save();
    ctx.translate(0,76);
    box(0,0,688,584,20,null);
    ctx.clip();
    ctx.drawImage(empty[i],0,0);
    ctx.globalAlpha=1-ease((t-3.73)/.23)+ease((t-5.48)/.35);
    ctx.drawImage(picture,0,0);
    ctx.globalAlpha=1;
    explain(i,t);
    // This narrow rail is an orientation aid, outside the measured viewport.
    box(631,109,8,412,4,'#0a0810bd');
    box(631,109+300*readings[role].offsets[id]/552,8,112,4,'#ffe1a5');
    ctx.restore();
    box(0,76,688,584,20,null,'#40516d',1.5);
    flow(i,t);
    ctx.restore();
  }
  if (t>=3.73 && t<8.25) text('单帧示意',720,776,28,'#c3d0e5');
  else text('画面相同  ·  每帧少 2 次绘制',720,776,31,mint);
  if (f===48) writeFileSync('scroll.webp',canvas.toBuffer('image/webp',88));
  if (preview) writeFileSync('preview-'+f+'.png',canvas.toBuffer('image/png'));
  else if (!process.stdout.write(canvas.data())) await once(process.stdout,'drain');
}
