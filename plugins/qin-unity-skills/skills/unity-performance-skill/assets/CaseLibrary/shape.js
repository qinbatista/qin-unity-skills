// A single edge sprite supplies the whole open spline. The sky, fill and props
// are shared by both representations and excluded from the texture estimate.
function shapePreview() {
  'use strict';
  const $ = id => document.getElementById(id);
  const scene = $('playfield'), edge = $('edge'), input = $('rise'), play = $('play');
  const {c,ink,paper,honey,rect,line,poly,star,diamond,glow,burst,fox,start} = forest(scene,'shape');
  const {round, floor, ceil, hypot} = Math;
  const width = scene.width, peak = 240, ground = 232, finish = 428;
  const gems = [119,177,303,365];
  const heights = new Float64Array(width), lengths = new Float64Array(width);
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = scene.height;
  const groundArt = layer.getContext('2d');
  let distance = 0, running = false, lastTime = 0, codec;

  function makeEdge() {
    const g = edge.getContext('2d');
    function box(x,y,w,h,colour) {
      g.fillStyle = colour;
      g.fillRect(x,y,w,h);
    }
    box(0,7,64,25,'#37263c');
    box(0,9,64,16,'#75434b');
    for (let i=0; i<23; i++) {
      const x = i*23%64, y = 15+i*11%12, w = 3+i%6;
      box(x,y,w,4,'#502e43');
      box(x,y,w-1,2,'#9d5546');
      box(x+1,y,w-3,1,'#cb774b');
    }
    for (let x=0; x<64; x+=2) {
      const skirt = Math.round(3*Math.cos(x*Math.PI/16)+Math.sin(x*Math.PI/4));
      box(x,13,2,5+skirt,'#30233c');
      box(x,8,2,8+skirt,'#215449');
      box(x,8,2,5+skirt,'#4e913d');
      box(x,7,2,3+x%3,'#94c849');
      box(x,7,2,1,'#ffeb88');
      if (x%10 === 4) box(x,5,1,3,'#e6dc58');
    }
    for (const x of [8,22,49,52]) {
      box(x,3,1,5,'#69993b');
      box(x-1,2,3,2,x===22?paper:honey);
      box(x-2,5,2,1,'#b1d952');
    }
  }

  function estimate() {
    const [name, block, bytes] = codec;
    const size = (w,h) => ceil(w/block)*ceil(h/block)*bytes;
    const label = n => Number((n/1024).toFixed(2))+' KiB';
    const h = edge.height + Number(input.value);
    const whole = size(width,h), single = size(edge.width,edge.height);
    $('height').textContent = input.value+' px';
    $('extent').textContent = '整图 '+width+' × '+h;
    $('repeats').textContent = '沿坡铺 '+(lengths[width-1]/edge.width).toFixed(1)+' 段';
    $('codec').textContent = name;
    $('whole').textContent = label(whole);
    $('single').textContent = label(single);
    const change = costChange(whole,single);
    const amount = document.createElement('small');
    amount.textContent = '节省 '+label(whole-single);
    $('saving').replaceChildren('−'+change.rate,amount);
    $('fill').style.width = 100*single/whole+'%';
  }

  function buildTerrain() {
    // Horizontal tangents at the knots of a piecewise cubic Hermite curve.
    const rise = Number(input.value);
    const knots = [[0,0],[64,0],[peak,rise],[389,.26*rise],[479,.26*rise]];
    let segment = 0;
    groundArt.clearRect(0,0,width,scene.height);
    for (let x=0; x<width; x++) {
      if (x > knots[segment+1][0]) segment++;
      const [a,u] = knots[segment], [b,v] = knots[segment+1];
      const t = (x-a)/(b-a);
      heights[x] = ground-u-(v-u)*t*t*(3-2*t);
      if (x) lengths[x] = lengths[x-1]+hypot(1,heights[x]-heights[x-1]);
      const y = round(heights[x]);
      groundArt.fillStyle = '#37263c';
      groundArt.fillRect(x,y,1,scene.height-y);
      groundArt.fillStyle = '#251f36';
      groundArt.fillRect(x,y+33+round(3*Math.sin(x*.18)),1,scene.height-y);
      // Wrap texture coordinates by distance along the path, even on steep sections.
      groundArt.drawImage(edge,floor(lengths[x])%edge.width,0,1,edge.height,x,y-7,1,edge.height);
    }
    for (let i=0; i<190; i++) {
      const x = i*89%width, y = round(heights[x])+30+(i*47%157);
      groundArt.fillStyle = ['#513246','#3c283b','#17192c'][i%3];
      groundArt.fillRect(x,y,2+(i*7%10),1+i%4);
    }
    $('handle').style.top = (heights[peak]/scene.height*100)+'%';
    estimate();
    draw();
  }

  function draw() {
    const time = distance/115;
    start(time);
    handle.hidden = running;
    c.drawImage(layer,0,0);
    const bottom = round(heights[finish]);
    rect(finish-2,bottom-62,5,63,ink);
    rect(finish-1,bottom-62,2,62,'#f1bf68');
    poly([finish+1,bottom-59,finish+30,bottom-59,finish+22,bottom-49,finish+30,bottom-40,finish+1,bottom-40],'#d94249');
    rect(finish+1,bottom-59,29,3,'#ff9453');
    star(finish+12,bottom-50,5);
    diamond(finish,bottom-63,4,honey);
    for (const x of gems) {
      const y = round(heights[x])-31;
      const delta = distance+lengths[57]-lengths[x];
      if (delta>=0) { burst(x,y,delta/45,'#77ffe1'); continue; }
      glow(x,y,18,'#5de8ce',.48);
      diamond(x,y,10,ink);
      diamond(x,y,8,'#42c8cc');
      poly([x,y-8,x-8,y,x,y+3],'#b7ffe4');
      poly([x,y+8,x+8,y,x,y+3],'#3e82db');
      star(x-3,y-4,3);
    }
    let x = 57;
    while (x<finish && lengths[x]-lengths[57]<distance) x++;
    c.save();
    c.translate(x,round(heights[x]));
    c.rotate(Math.atan((heights[x+1]-heights[x-1])/2));
    fox(0,0,running?time:0);
    c.restore();
    if (x===finish) burst(finish,bottom-48,.5,honey);
  }

  function tick(now) {
    if (!running) return;
    distance = Math.min(lengths[finish]-lengths[57],distance+Math.min(50,now-lastTime)*.115);
    lastTime = now;
    running = distance < lengths[finish]-lengths[57];
    draw();
    if (running) frame = requestAnimationFrame(tick);
    else play.textContent = '再跑一趟';
  }
  let frame;
  play.onclick = () => {
    if (running) {
      cancelAnimationFrame(frame);
      running = false;
      handle.hidden = false;
      play.textContent = '继续';
      return;
    }
    if (distance >= lengths[finish]-lengths[57]) distance = 0;
    running = true;
    play.textContent = '暂停';
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  };
  input.oninput = () => {
    distance = 0;
    if (!running) play.textContent = '跑一趟';
    buildTerrain();
  };
  const handle = $('handle');
  let origin;
  handle.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    origin = [event.clientY,Number(input.value)];
  };
  handle.onpointermove = event => {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    input.value = round(origin[1]+(origin[0]-event.clientY)*scene.height/scene.clientHeight);
    input.oninput();
  };
  makeEdge();
  const formats = {base:['RGBA32',1,4], web:['DXT5',4,16], android:['ETC2 RGBA',4,16], ios:['ASTC 6×6',6,16]};
  return os => {
    codec = formats[os];
    buildTerrain();
  };
}
