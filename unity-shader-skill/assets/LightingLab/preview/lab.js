"use strict";

const $ = id => document.getElementById(id);
const tabs = Array.from($("steps").children);
const picker = $("step-picker");
const names = tabs.map(tab => Array.from(tab.querySelectorAll("[lang]"), part => part.textContent).join(" · "));
tabs.forEach((tab, i) => picker.add(new Option(names[i], tab.dataset.scene)));
// After touching the movie, let the same Final option restart playback.
const still = new Option("最终效果 · 手动对比", "still");
still.hidden = still.disabled = true;
picker.add(still);
picker.onchange = () => choose(picker.selectedIndex);
const wipe = $("wipe");
const aliases = {hdr:"emission", all:"final", material:"base"};
const requested = new URLSearchParams(location.search).get("case");
const first = Math.max(0, tabs.findIndex(tab => tab.dataset.scene === (aliases[requested] || requested)));
// Default, minimum and maximum for each Unity contribution.
const groups = [
  {moon:[.17,0,.7]},
  {point:[4.6,0,9.2], radius:[.34,.14,.54]},
  {normal:[100,0,200]},
  {mask:[2.4,0,2.4]},
  {emission:[6,0,12]},
  {bloom:[.75,0,1.5], bell:[3.2,0,6.4], glass:[2.4,0,4.8], door:[3.4,0,6.8]}
];
const values = {};
for (const group of groups) {
  for (const [key, [initial]] of Object.entries(group)) values[key] = initial;
}
const splits = groups.map(() => 0);
let active = first, ready = false, frame = 0, refreshPrior = true;
let drag = null;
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
  if (refreshPrior && percent > 0) render();
}
wipe.oninput = () => {
  stopMotion();
  compare();
};

// The last 180 frames of the 30 fps Final chapter are one uninterrupted
// Unity camera take. Keep the reveal and paired close-ups out of the loop.
const motion = $("finalMotion");
const takeStart = 6;
let playback = null;

function stopMotion() {
  if (!playback) return;
  playback.abort();
  playback = null;
  picker.value = "still";
  motion.hidden = true;
  motion.pause();
  if (motion.src.startsWith("blob:")) URL.revokeObjectURL(motion.src);
  motion.removeAttribute("src");
  motion.load();
}

async function showFinal() {
  playback = new AbortController();
  const {signal} = playback;
  const fallback = () => {
    if (!signal.aborted) stopMotion();
  };
  const repeat = () => {
    motion.currentTime = takeStart;
    motion.play().catch(fallback);
  };
  motion.addEventListener("loadedmetadata", repeat, {once:true, signal});
  motion.addEventListener("ended", repeat, {signal});
  motion.addEventListener("playing", () => {
    if (motion.currentTime >= takeStart) motion.hidden = false;
  }, {signal});
  motion.addEventListener("error", fallback, {signal});
  try {
    let source = "final.mp4";
    // The offline HTTP handlers serve whole files without byte ranges.
    // A local blob permits accurate seeking. File URLs already support it.
    if (location.protocol !== "file:") {
      const response = await fetch(source, {signal});
      if (!response.ok) return fallback();
      const clip = await response.blob();
      if (signal.aborted) return;
      source = URL.createObjectURL(clip);
    }
    motion.src = source;
    motion.load();
  } catch {
    fallback();
  }
}

// Use the same coordinates as the fixed camera. Drag a lamp vertically to
// change its intensity, or the ground around it to change the light's reach.
function parameter(x, y) {
  const near = (cx, cy, r) => Math.hypot(x - cx, y - cy) < r;
  if (active === 1) return near(600, 675, 245) ? "point" : "radius";
  if (active === 5) {
    if (near(231,422,160)) return "bell";
    if (near(1283,256,155)) return "glass";
    if (near(1520,398,126)) return "door";
  }
  return Object.keys(groups[active])[0];
}
function adjust(key, initial, amount) {
  const [, min, max] = groups[active][key];
  values[key] = Math.min(max, Math.max(min, initial + amount * (max - min)));
  render();
}

wipe.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  wipe.focus({preventScroll:true});
  wipe.setPointerCapture(event.pointerId);
  const rect = wipe.getBoundingClientRect();
  const x = event.clientX, y = event.clientY;
  const key = parameter((x-rect.left)*1672/rect.width, (y-rect.top)*941/rect.height);
  drag = {id:event.pointerId, rect, x, y, key, initial:values[key], axis:null, wasMoving:!!playback};
  stopMotion();
};
function move(event, end = false) {
  if (!drag || drag.id !== event.pointerId) return;
  const {x, y, rect, key, initial} = drag;
  const dx = event.clientX - x, dy = event.clientY - y;
  if (!drag.axis) {
    if ((!end || drag.wasMoving) && Math.max(Math.abs(dx), Math.abs(dy)) < 4) return;
    drag.axis = Math.abs(dy) > Math.max(4, Math.abs(dx)) ? "y" : "x";
  }
  if (drag.axis === "x") {
    wipe.value = 100 * (event.clientX - rect.left) / rect.width;
    compare();
  } else {
    adjust(key, initial, -dy * 2 / rect.height);
  }
}
wipe.onpointermove = event => move(event);
wipe.onpointerup = event => move(event, true);
wipe.onlostpointercapture = () => { drag = null; };
wipe.onkeydown = event => {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  stopMotion();
  const keys = Object.keys(groups[active]);
  const key = keys[event.shiftKey ? 1 : event.altKey ? 2 : event.ctrlKey ? 3 : 0] || keys[0];
  adjust(key, values[key], event.key === "ArrowUp" ? .05 : -.05);
};

function choose(index) {
  drag = null;
  const toggleOff = index === active && playback;
  stopMotion();
  if (toggleOff) return;
  active = index;
  picker.selectedIndex = index;
  tabs.forEach((tab,i) => {
    if (i === index) tab.setAttribute("aria-current", "step");
    else tab.removeAttribute("aria-current");
  });
  const key = tabs[index].dataset.scene;
  $("manual").style.setProperty("--plate", "url(plates/" + key + ".webp)");
  $("result").setAttribute("aria-label", names[index]);
  refreshPrior = true;
  wipe.value = splits[index];
  compare();
  render();
  if (key === "final") showFinal();
}
tabs.forEach((tab,i) => tab.onclick = () => choose(i));
window.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("gallery").hidden) $("gallery").click();
});
window.addEventListener("pagehide", stopMotion);
choose(first);
lightMixer.load().then(() => {
  ready = true;
  render();
}).catch(error => {
  console.error(error);
  $("prior").hidden = $("divider").hidden = wipe.hidden = true;
});
