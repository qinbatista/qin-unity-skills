"use strict";

const $ = id => document.getElementById(id);
const tabs = Array.from($("steps").children);
const film = $("film");
const wipe = $("wipe");
const aliases = {hdr:"emission", all:"final", material:"base"};
const requested = new URLSearchParams(location.search).get("case");
const first = Math.max(0, tabs.findIndex(tab => tab.dataset.scene === (aliases[requested] || requested)));
const lessons = [
  ["Moonlight sets the brightness of the whole scene.", "月光控制整个夜景的底色。", "Dim · 微光", "Base · 底光"],
  ["Intensity changes brightness. Radius changes reach.", "强度调亮提灯，半径控制照亮的范围。", "Off · 关灯", "On · 开灯"],
  ["Watch the fur and folds under the same light.", "灯光不变，法线让绒毛和衣褶显出凹凸。", "Flat · 平面", "Normal · 法线"],
  ["Only the white edges of the mask catch the flash.", "遮罩白边接收闪光，黑色区域不受影响。", "No flash · 无闪光", "Mask · 遮罩"],
  ["The glass glows. The wooden frame stays dark.", "自发光点亮窗玻璃，木窗框仍然暗。", "Off · 关闭", "Emission · 自发光"],
  ["Each lamp lights its surroundings. Bloom softens the highlights.", "三盏灯分别照亮周围，泛光给亮处加上光晕。", "Emission · 自发光", "Lights + Bloom · 灯光与泛光"]
];
// Name, label, Unity default, lower and upper bounds, increment, unit.
const groups = [
  [["moon","Global Light · 全局光",.17,0,.70,.01]],
  [["point","Intensity · 强度",4.6,0,9.2,.1],["radius","Radius · 半径",.34,.14,.54,.01]],
  [["normal","Relief · 凹凸",100,0,200,1,"%"]],
  [["mask","Flash · 闪电强度",2.4,0,2.4,.01]],
  [["emission","Emission · 自发光",6,0,12,.1]],
  [["bell","Bell · 风铃灯",3.2,0,6.4,.1],["glass","Window · 窗灯",2.4,0,4.8,.1],
   ["door","Door · 门灯",3.4,0,6.8,.1],["bloom","Bloom · 泛光",.75,0,1.5,.01]]
];
const values = Object.fromEntries(groups.flat().map(([key,,value]) => [key,value]));
const splits = groups.map(() => 0);
let active = first, ready = false, frame = 0, refreshPrior = true, generation = 0;
let objectURL = null;
if (!location.pathname.startsWith("/LightingLab/")) {
  $("gallery").href = "../../../../unity-performance-skill/assets/CaseLibrary/index.html#all";
  $("gallery").hidden = false;
}

function render() {
  if (!ready || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (refreshPrior && splits[active] > 0) {
      lightMixer.draw($("prior"), active - 1, values);
      refreshPrior = false;
    }
    lightMixer.draw($("result"), active, values);
  });
}

function compare() {
  const percent = Number(wipe.value);
  splits[active] = percent;
  $("manual").style.setProperty("--split", percent + "%");
  $("before").textContent = active ? "Previous · 上一步" : "Dim · 微光";
  $("after").textContent = "Current · 当前";
  $("pair").hidden = percent < 15 || percent > 85;
  if (refreshPrior && percent > 0) render();
}
wipe.oninput = compare;

function slider([key, title,, min, max, step, unit = ""]) {
  const label = document.createElement("label");
  const bar = document.createElement("input");
  const text = document.createElement("output");
  Object.assign(bar, {type:"range", id:key, min, max, step, value:values[key]});
  bar.setAttribute("aria-label", title);
  text.htmlFor.add(key);
  function show() {
    const value = Number(bar.value);
    text.value = value.toFixed(step === 1 ? 0 : step === .1 ? 1 : 2) + unit;
    bar.setAttribute("aria-valuetext", text.value);
    bar.style.setProperty("--pos", (value-min)/(max-min)*100 + "%");
  }
  bar.oninput = () => {
    values[key] = Number(bar.value);
    if (splits[active] === 100) {
      wipe.value = 0;
      compare();
    }
    show();
    render();
  };
  label.append(title, text, bar);
  show();
  return label;
}

function videoMode(on) {
  const [en, zh] = on && active === 1
    ? ["The pool of light follows the swinging lantern.", "提灯摆动，脚边的光斑跟着移动。"]
    : !on && active === 2 && !values.point
      ? ["Raise Point Light intensity to see the relief.", "先调高点光源强度，就能看到法线的凹凸变化。"]
      : lessons[active];
  $("english").textContent = en;
  $("chinese").textContent = zh;
  $("manual").hidden = on;
  $("reset").hidden = $("sliders").hidden = on;
  film.hidden = !on;
  $("pair").hidden = true;
  $("videoButton").setAttribute("aria-pressed", String(on));
  $("videoButton").querySelector("span").textContent = on ? "Adjust · 手动调节" : "Video · 录像";
  $("icon").setAttribute("d", on ? "M4 8h5m4 0h7M4 16h9m4 0h3M9 5v6h4V5zM13 13v6h4v-6z" : "M6 4L20 12L6 20Z");
}
function manual() {
  generation++;
  if (!film.hidden) {
    film.pause();
    film.removeAttribute("src");
    film.load();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
  }
  videoMode(false);
  compare();
}
function choose(index) {
  active = index;
  tabs.forEach((tab,i) => {
    if (i === index) tab.setAttribute("aria-current", "step");
    else tab.removeAttribute("aria-current");
  });
  const key = tabs[index].dataset.scene;
  $("manual").style.setProperty("--plate", "url(plates/" + key + ".webp)");
  $("sliders").replaceChildren(...groups[index].map(slider));
  $("result").setAttribute("aria-label", tabs[index].innerText.replace(/\n/g," · "));
  refreshPrior = true;
  wipe.value = splits[index];
  manual();
  render();
}
tabs.forEach((tab,i) => tab.onclick = () => choose(i));
$("reset").onclick = () => {
  for (const [key,,value] of groups[active]) values[key] = value;
  splits[active] = 0;
  choose(active);
};

// The reference movie is a voluntary, one-shot comparison. It never advances
// the selected lesson or supplies pixel data to the manual controls.
async function playReference() {
  if (!film.hidden) return manual();
  const token = ++generation;
  const key = tabs[active].dataset.scene;
  videoMode(true);
  film.poster = "plates/" + key + ".webp";
  film.setAttribute("aria-label", $("result").getAttribute("aria-label"));
  $("before").textContent = lessons[active][2];
  $("after").textContent = lessons[active][3];
  let source = key + ".mp4";
  if (location.protocol !== "file:") {
    try {
      const response = await fetch(source);
      if (!response.ok) throw Error(response.status);
      const data = await response.blob();
      if (token !== generation) return;
      source = objectURL = URL.createObjectURL(data);
    } catch {
      if (token !== generation) return;
    }
  }
  film.src = source;
  film.play().catch(() => {}); // Native controls remain available if playback needs a second tap.
}
$("videoButton").onclick = playReference;
film.ontimeupdate = film.onseeked = () => {
  if (!film.hidden) {
    const end = active === 0 || active === 5 ? 6 : 8;
    $("pair").hidden = film.currentTime < 4 || film.currentTime >= end;
  }
};
film.onended = () => { if (!film.hidden && film.ended) manual(); };
window.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (!film.hidden) manual();
  else if (!$("gallery").hidden) $("gallery").click();
});
choose(first);
lightMixer.load().then(() => {
  ready = true;
  render();
}).catch(error => {
  console.error(error);
  $("sliders").replaceChildren("Reload the scene · 请重新加载场景");
  $("reset").disabled = true;
});
