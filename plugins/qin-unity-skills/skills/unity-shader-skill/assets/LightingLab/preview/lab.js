"use strict";

const $ = id => document.getElementById(id);
const pair = (en, cn) => en + '<small lang="zh-CN">' + cn + '</small>';
const query = new URLSearchParams(location.search);
const embedded = window !== window.top || query.has("library");
const standalone = location.pathname.startsWith("/LightingLab/");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const parts = atlas.parts, find = id => parts.find(part => part.id === id);
const film = $("film"), screenBox = $("screen");
const labels = {
  base: ["Base Map","原图","_MainTex","RGB sets color. Alpha cuts the silhouette.","RGB 是原色，Alpha 控制透明度。"],
  point: ["Point Light","点光源"],
  normal: ["Normal Map","法线","_NormalMap","RGB sets surface direction.","表面朝向决定受光明暗。"],
  mask: ["Mask Map","遮罩","_MaskTex","White catches the flash. Black blocks it.","白色接收闪光，黑色挡住闪光。"],
  emission: ["Emission","自发光","_EmissionMap","RGB adds light after shading.","RGB 在受光后叠加，黑色不发光。"],
  final: ["Final","最终效果","","Bloom spreads bright highlights.","Bloom 让高亮向周围扩散。"]
};
const settings = {
  base:["Sprite (sRGB) → SpriteRenderer → Base Map. Enable Receive 2D Lights.","原图保留透明通道。打开 Receive 2D Lights 接收场景灯光。"],
  point:["Courier → Grip → Lantern → Point Light 2D. The two recordings share one swing and a fixed night light.","提灯随手柄摆动，灯光跟着灯芯移动。两侧只有点光源开关不同。"],
  normal:["Import as Normal Map. Enable Normal Map on the material and Accurate normals on Light 2D.","法线贴图与原图对齐，开启材质法线和 Light 2D 的 Accurate。"],
  mask:["Default · sRGB Off → Light Mask. Additive with Mask reads R on the white storm light.","遮罩关闭 sRGB。闪光读取红通道，照亮狐狸和左灯上沿。天空闪电是独立精灵。"],
  emission:["Default · sRGB Off → Emission Texture. Enable HDR Emission on the shop. Intensity 0–6.","茶屋开启 HDR 自发光，强度从 0 到 6。只点亮圆窗、门灯和石缝。"],
  final:["Lantern + three house lights · Bloom 0.75. The storm fades over 1.2 s.","叠加四张贴图后开启泛光。提灯摆动，闪光和闪电一起衰减。"]
};
// Every chapter comes from the same Play Mode scene. The legacy rig mixer is independent.
const states = {
  base:[null,"off","fox"], point:["off","point","fox"], normal:["point","normal","fox"],
  mask:["normal","mask","fox"], emission:["mask","emission","window"], final:["emission","final","window"]
};
const captions = [
  ["Original","原画"], ["Night","夜间底光"], ["Point Light","提灯点光源"], ["+ Normal","加入法线"],
  ["+ Mask","加入闪光遮罩"], ["+ Emission","加入自发光"], ["Final","最终效果"]
];
const frame = n => n===null ? "../BaseMap.jpg" : typeof n==="number" ? "all-"+n+".webp" : "plates/"+n+".webp";
const steps = Object.keys(states);
const cache = new Map();
let step, part, zoomed=false, comparing=false, movieURL, version=0, resume=false;
let tileKey=0, dialogKey=0;
const original = p => atlas.texture(p,"base");

function resource(src) {
  if (!cache.has(src)) {
    const img=new Image();
    img.src=src;
    cache.set(src,img.decode().then(()=>img).catch(err=>{cache.delete(src); throw err;}));
  }
  return cache.get(src);
}
async function crop(p,channel) {
  const [image,alpha]=await Promise.all([resource(atlas.texture(p,channel)),resource(original(p))]);
  return atlas.slice(p,image,alpha);
}
function explain(p,channel) {
  if(p.id==="bolt") return ["Sprite · Alpha","An independent sky sprite.","闪电单独绘制，遮罩只选受光面。"];
  if(channel==="emission" && p.id==="fox") return ["HDR Off","The fox reflects light.","狐狸只受光，不自发光。"];
  if(channel==="mask" && !["fox","bell"].includes(p.id)) return ["_MaskTex · R","Black blocks the flash.","黑色区域不接收闪光。"];
  if(channel==="emission" && !["window","path","lantern"].includes(p.id)) return ["_EmissionMap","Black adds no light.","黑色区域不发光。"];
  if(channel==="mask") return ["_MaskTex · R","White catches the flash. Black blocks it.","白色接收闪光，黑色不接收。"];
  if(channel==="base") return ["_MainTex","RGB color · Alpha opacity","RGB 原色 · Alpha 不透明度"];
  if(channel==="emission") return ["_EmissionMap","RGB × HDR intensity","颜色乘强度，叠加在受光之后。"];
  return labels[channel].slice(2);
}

function issue(text="") {
  $("notice").hidden=!text;
  $("notice").textContent=text;
}
function renderPiece() {
  const id=++tileKey, p=part;
  const key=p.id==="bolt"?"base":step;
  const [slot,en,cn]=explain(p,key);
  $("pieceName").textContent=p.title+" · "+p.cn;
  $("slot").textContent=slot;
  $("meaning").innerHTML=pair(en,cn);
  const area=$("sample");
  area.className="tile layer-"+key;area.dataset.part=p.id;
  area.replaceChildren();
  if(!atlas.texture(p,key)) {
    area.innerHTML='<span class="empty">Off · 关闭</span>';
  } else {
    crop(p,key).then(tile=>{if (id===tileKey) area.replaceChildren(tile);}).catch(()=>issue("Missing texture · 贴图未载入"));
  }
  for (const b of $("strip").children) {
    b.toggleAttribute("aria-current",b.dataset.id===p.id);
    b.toggleAttribute("data-muted",!receives(b.dataset.id,step));
  }
}
function receives(id,key) {
  if(key==="mask") return ["fox","bell","bolt"].includes(id);
  if(key==="emission") return ["path","window","lantern"].includes(id);
  return id!=="bolt";
}
function spotlight() {
  const layer=$("isolate"), p=part;
  layer.hidden=step!=="base" || !zoomed || comparing;
  layer.replaceChildren();
  if(layer.hidden) return;
  crop(p,"base").then(tile=>{
    if(layer.hidden || part!==p) return;
    const [x,y,w,h]=p.rect;
    Object.assign(tile.style,{left:100*x/1672+"%",top:100*y/941+"%",width:100*w/1672+"%",height:100*h/941+"%"});
    layer.replaceChildren(tile);
  }).catch(()=>issue("Missing layer · 素材未载入"));
}
function setFocus(on) {
  zoomed=on;spotlight();
  screenBox.classList.toggle("closeup",step==="point" && on);
  const [x,y,w]=step==="point"?[604,652,920]:part.focus;
  const scale=on?1672/w:1;
  const center=v=>scale===1?50:Math.max(0,Math.min(100,100*(v*scale-.5)/(scale-1)));
  const px=center(x/1672), py=center(y/941);
  $("art").style.setProperty("--scale",scale);
  $("art").style.setProperty("--point",px+"% "+py+"%");
  $("focus").querySelector("use").setAttribute("href",on?"#expand":"#zoom");
  $("focus").title=on?"Full scene · 全景":"Zoom to part · 放大部件";
  $("focus").setAttribute("aria-label",$("focus").title);
  $("wipe").oninput=()=>{
    const value=Number($("wipe").value);
    screenBox.style.setProperty("--split",value+"%");
    // On phones the close-up crops each side of the same 16:9 frame.
    const ratio=screenBox.clientWidth/($("art").getBoundingClientRect().width || 1);
    const inFrame=50+(value-50)*ratio;
    edge=Math.max(0,Math.min(1,((inFrame-px)/scale+px)/100));
    screenBox.style.setProperty("--edge",100*edge+"%");
    if(step==="point") paintPair();
  };
  $("wipe").oninput();
}
function buildStrip() {
  for (const p of parts) {
    const b=document.createElement("button");
    b.dataset.id=p.id;
    b.innerHTML='<span class="thumb"></span>'+pair(p.title,p.cn);
    b.onclick=()=>{
      const same=p===part;
      if(p.id==="bolt" && step!=="mask") activate("mask");
      part=p; renderPiece();setFocus(!same || !zoomed);
    };
    $("strip").append(b);
    crop(p,"base").then(tile=>b.firstChild.append(tile)).catch(()=>issue("Missing layer · 素材未载入"));
  }
}
// Off and On occupy opposite halves of one decoded movie. A wipe only
// changes which camera pixels are shown. Both sides always have the same pose.
const pairCanvas=$("paired"), ctx=pairCanvas.getContext("2d",{alpha:false});
let pointView="on", edge=.5, handle;
function paintPair() {
  if(step!=="point" || film.readyState<2 || !film.videoWidth) return;
  const width=film.videoWidth/2, height=film.videoHeight;
  if(pairCanvas.width!==width || pairCanvas.height!==height) {
    pairCanvas.width=width;pairCanvas.height=height;
  }
  const left=pointView==="off"?width:pointView==="on"?0:Math.round(width*edge);
  if(left>0) ctx.drawImage(film,0,0,left,height,0,0,left,height);
  if(left<width) ctx.drawImage(film,width+left,0,width-left,height,left,0,width-left,height);
  pairCanvas.hidden=false;
}
function stopPair() {
  if(handle!=null) {
    if(film.cancelVideoFrameCallback) film.cancelVideoFrameCallback(handle);
    else cancelAnimationFrame(handle);
  }
  handle=null;
}
function drawPair() {
  handle=null;
  if(step!=="point") return;
  paintPair();
  if(!film.paused) handle=film.requestVideoFrameCallback?film.requestVideoFrameCallback(drawPair):requestAnimationFrame(drawPair);
}
function selectLight(view) {
  pointView=view;
  const split=view==="split";
  for(const b of $("power").children) b.setAttribute("aria-pressed",b.dataset.view===view);
  $("result").src=frame(view==="off"?"off":"point");
  $("before").src=frame("off");
  $("comparison").hidden=!split;
  $("before").hidden=!split || !pairCanvas.hidden;
  $("tools").hidden=split;
  $("left").innerHTML=pair("Light Off","关灯");
  $("right").innerHTML=pair("Light On","开灯");
  $("wipe").value=50;$("wipe").oninput();
  if(!pairCanvas.hidden) $("before").hidden=true;
}
new ResizeObserver(()=>{if(step==="point") $("wipe").oninput();}).observe($("art"));
for(const b of $("power").children) b.onclick=()=>selectLight(b.dataset.view);
function movieControls() {
  const action=film.paused?"Play · 播放":"Pause · 暂停";
  $("motion").setAttribute("aria-label",action);
  $("motion").querySelector("use").setAttribute("href",film.paused?"#play":"#pause");
}
function tick() {
  const n=film.duration?film.currentTime/film.duration:0;
  $("time").value=1000*n;
  $("time").style.setProperty("--t",100*n+"%");
}
async function loadMovie(key) {
  const id=++version;
  stopPair();pairCanvas.hidden=true;
  film.onloadeddata=film.onerror=null;
  film.pause();film.hidden=true;film.removeAttribute("src");film.load();
  if(movieURL) { URL.revokeObjectURL(movieURL);movieURL=null; }
  $("transport").hidden=true;
  if(key==="base") return;
  try {
    let url=key+".mp4";
    if (location.protocol!=="file:") {
      // Both loopback launchers serve whole files, including on browsers that require ranges.
      const response=await fetch(url);
      if(!response.ok) throw Error(response.status);
      const bytes=await response.blob();
      if(id!==version) return;
      url=movieURL=URL.createObjectURL(bytes);
    }
    if(id!==version) return;
    film.onloadeddata=()=>{
      if(id!==version) return;
      film.hidden=comparing || key==="point";
      if(key==="point") {paintPair();$("before").hidden=true;}
      $("transport").hidden=comparing;
      tick();
      if(!comparing && !reduced.matches && !$("textures").open && !$("details").open) film.play().catch(movieControls);
    };
    film.onerror=()=>{if(id===version && film.hasAttribute("src")) {
      film.hidden=true;$("transport").hidden=true;issue("Still · 静帧");
    }};
    film.src=url;
  } catch { if(id===version) issue("Still · 静帧"); }
}
function compare(on) {
  comparing=on;spotlight();
  const [a,b]=states[step], i=steps.indexOf(step);
  $("compare").setAttribute("aria-pressed",on);
  $("compare").querySelector("span").textContent=on?"Return · 返回":"Compare · 对比";
  $("comparison").hidden=$("before").hidden=!on;
  if(on){
    resume=!film.paused;
    film.pause();film.hidden=$("transport").hidden=true;
    $("before").src=frame(a);$("result").src=frame(b);
    $("left").innerHTML=pair(...captions[i]);
    $("right").innerHTML=pair(...captions[i+1]);
    $("wipe").value=50;$("wipe").oninput();
  } else {
    $("result").src=frame(step==="base"?null:b);
    const ready=step!=="base" && film.readyState>=2 && !film.error;
    $("transport").hidden=film.hidden=!ready;
    if(ready && resume) film.play().catch(movieControls);
  }
}
function activate(key, updateURL=true) {
  const keep=key!=="point" && zoomed && part && receives(part.id,key) && key!=="final" && key!==step;
  step=key;if(!keep) part=find(states[key][2]);comparing=resume=false;
  document.querySelector("main").dataset.step=step;
  for(const id of steps) $("tab-"+id).toggleAttribute("aria-current",step===id);
  $("strip").hidden=$("mapCard").hidden=$("tools").hidden=step==="final";
  issue();
  const point=step==="point";
  $("power").hidden=!point;
  $("compare").hidden=point;
  $("compare").setAttribute("aria-pressed","false");
  if(point) $("strip").hidden=$("mapCard").hidden=true;
  else if(step!=="final") renderPiece();
  loadMovie(step);
  setFocus(point || Boolean(keep));
  if(point) selectLight("on");else compare(false);
  if(!embedded && location.protocol!=="file:" && updateURL){
    const url=new URL(location.href);url.searchParams.set("case",step);
    history.replaceState(null,"",url);
  }
}
$("gallery").href=standalone?"index.html?case=base":"../../../../unity-performance-skill/assets/CaseLibrary/index.html#all";
if(standalone) $("gallery").setAttribute("aria-label",$("gallery").title="Base Map · 原图");
$("motion").onclick=()=>film.paused?film.play().catch(movieControls):film.pause();
film.onplaying=()=>{movieControls();stopPair();drawPair();};
film.onpause=()=>{movieControls();stopPair();paintPair();};
film.onseeked=paintPair;
film.ontimeupdate=tick;
$("time").oninput=()=>{if(film.duration){film.currentTime=film.duration*Number($("time").value)/1000;tick();}};
$("focus").onclick=()=>setFocus(!zoomed);
$("compare").onclick=()=>compare(!comparing);
for(const key of steps) $("tab-"+key).onclick=()=>activate(key);
buildStrip();

// A selected object keeps its original UVs across all available inputs.
let textureURL;
function revokeTexture() {
  if(textureURL) URL.revokeObjectURL(textureURL);
  textureURL=null;
}
async function inspect(channel) {
  const id=++dialogKey, p=part, src=atlas.texture(p,channel);
  const target=$("large"), link=$("download");
  for(const item of $("channels").children) item.toggleAttribute("aria-current",item.dataset.key===channel);
  target.replaceChildren();target.className="tile layer-"+channel;
  const [slot,en,cn]=explain(p,channel);
  const gain=channel==="emission"?"3.5":channel==="mask"?"1.35":null;
  $("binding").innerHTML=pair(slot+" · "+en+(gain?" Preview ×"+gain:""),cn+(gain?" 预览提亮 ×"+gain:""));
  link.hidden=true;revokeTexture();
  try {
    const tile=await crop(p,channel);
    if(id!==dialogKey) return;
    target.replaceChildren(tile);
    // File URLs can draw but may not export local pixels. Originals are always available in Sources.
    if(location.protocol==="file:") {
      if(p.src && channel==="base"){link.href=src;link.download="";link.hidden=false;}
    } else tile.toBlob(blob=>{
      if(!blob || id!==dialogKey) return;
      link.href=textureURL=URL.createObjectURL(blob);
      link.download=p.id+"-"+channel+".png";link.hidden=false;
    });
  } catch { if(id===dialogKey) target.textContent="Missing texture · 贴图未载入"; }
}
let afterDialog=false;
function openModal(id) {
  afterDialog=!film.paused;film.pause();$(id).showModal();
}
$("mapCard").onclick=()=>{
  $("textureName").textContent=part.title+" · "+part.cn;
  $("channels").replaceChildren();
  for(const channel of ["base","normal","mask","emission"]) {
    if(!atlas.texture(part,channel)) continue;
    const b=document.createElement("button");
    b.dataset.key=channel;b.innerHTML=pair(...labels[channel]);
    b.onclick=()=>inspect(channel);
    $("channels").append(b);
  }
  openModal("textures");
  inspect(atlas.texture(part,step)?step:"base");
};
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector(".close").onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  dialog.onclose=()=>{
    dialogKey++;revokeTexture();stopStorm();
    if(afterDialog && !comparing) film.play().catch(movieControls);
  };
}

// Keep the 64 rig captures, 27 material captures and 19 isolation pairs off the main stage.
const bits=[...document.querySelectorAll("[data-bit]")];
const controls=$("material"), level=$("level"), effect=$("effect");
let lab, storm=0, timer;
for (const [key,label] of [["normal","Normal"],["mask","Mask"],["hdr","HDR"]]) {
  const row=document.createElement("fieldset");
  row.innerHTML="<legend>"+label+"</legend>";
  ["Off · 关","Auto · 自动","Map · 贴图"].forEach((name,i)=>{
    row.insertAdjacentHTML("beforeend",'<label><input type="radio" name="'+key+'" value="'+i+'" '+(i===2?"checked":"")+'>'+name+'</label>');
  });
  controls.append(row);
}
function updateLab() {
  if(lab==="files") return;
  const {normal,mask,hdr}=controls.elements;
  $("strike").hidden=lab==="solo" && effect.value!=="mask";
  $("strike").disabled=(lab==="material" && mask.value==="0") || (lab==="solo" && !Number(level.value));
  if(lab==="mix"){
    const flags=bits.reduce((n,item)=>item.getAttribute("aria-pressed")==="true"?n|Number(item.dataset.bit):n,Number($("ambient").value));
    $("scene").src=frame(storm?flags|4:flags);
  }else if(lab==="material"){
    $("scene").src="material-"+normal.value+(storm?mask.value:"0")+hdr.value+".webp";
  }else{
    const full=Number($("toggle").getAttribute("aria-checked")==="true");
    $("scene").src=effect.value+"-"+full+"-"+(effect.value==="mask"?storm:level.value)+".webp";
  }
}
function stopStorm() {
  clearTimeout(timer);storm=0;
  $("strike").textContent="Flash once · 闪光";
}
function resetSample() {
  level.max=effect.value==="normal"?8:4;
  level.value=effect.value==="normal"?6:4;
  level.setAttribute("aria-label",{normal:"Position · 光源位置",mask:"Flash peak · 闪光强度",hdr:"Intensity · 发光强度"}[effect.value]);
  stopStorm();updateLab();
}
function pickLab(id) {
  lab=id;stopStorm();
  for(const slot of ["mix","material","solo","files"]) {
    $(slot).hidden=lab!==slot;
    $("tab-"+(slot==="mix"?"all":slot)).toggleAttribute("aria-current",lab===slot);
  }
  $("scene").hidden=$("strike").hidden=id==="files";
  updateLab();
}
$("strike").onclick=()=>{
  if(storm){stopStorm();updateLab();return;}
  const peak=lab==="solo"?Number(level.value):4;
  let n=peak;
  $("strike").textContent="Stop · 停止";
  const pulse=()=>{
    storm=n;updateLab();
    if(!n){stopStorm();return;}
    n=lab==="solo" && !reduced.matches?n-1:0;
    timer=setTimeout(pulse,lab==="solo" && !reduced.matches?1200/peak:1200);
  };
  pulse();
};
for(const button of [...bits,$("toggle")]) button.onclick=()=>{
  const key=button.id==="toggle"?"aria-checked":"aria-pressed";
  button.setAttribute(key,button.getAttribute(key)!=="true");
  stopStorm();updateLab();
};
$("ambient").onchange=controls.onchange=level.oninput=()=>{stopStorm();updateLab();};
effect.onchange=resetSample;
for(const key of ["all","material","solo","files"]) $("tab-"+key).onclick=()=>pickLab(key==="all"?"mix":key);
function showSettings(id) {
  $("title").textContent=labels[step][0]+" · "+labels[step][1];
  $("recipe").innerHTML=pair(...settings[step]);
  const point=step==="point";
  $("lightValues").hidden=!point;
  $("labs").hidden=point;
  if(point) {
    for(const slot of ["mix","material","files","solo","strike","scene"]) $(slot).hidden=true;
    openModal("details");return;
  }
  effect.value=step==="emission"?"hdr":step==="mask"?"mask":"normal";
  pickLab(id);resetSample();openModal("details");
}
$("infoButton").onclick=()=>showSettings(["base","final"].includes(step)?"mix":"solo");
const requested=query.get("case");
activate(steps.includes(requested)?requested:requested==="hdr"?"emission":requested==="all"?"final":"base",false);
if(["all","material"].includes(requested)) showSettings(requested==="all"?"mix":requested);
