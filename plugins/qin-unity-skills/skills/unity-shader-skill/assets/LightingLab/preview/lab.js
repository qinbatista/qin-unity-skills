"use strict";

const $ = id => document.getElementById(id);
const film = $("film"), bar = $("time"), tabs = Array.from($("steps").children);
const query = new URLSearchParams(location.search);
const aliases = {hdr:"emission", all:"final", material:"base"};
const requested = query.get("case");
const first = Math.max(0, tabs.findIndex(button => button.dataset.scene === (aliases[requested] || requested)));
const lessons = [
  [0,  "Moonlight reveals the sprite’s base colors.", "全局光照亮原图，定下夜景底色。", "Dim · 微光", "Base · 底光"],
  [8,  "The pool of light follows the swinging lantern.", "提灯摆动，脚边的光斑跟着移动。", "Off · 关灯", "On · 开灯"],
  [18, "The same light now picks out the fur and leaves.", "法线改变受光方向，绒毛和叶脉显出凹凸。", "Flat · 平面", "Normal · 法线"],
  [28, "White mask edges catch the flash. Black areas stay dark.", "遮罩白边接收闪光，黑色区域不受影响。", "No flash · 无闪光", "Mask · 遮罩"],
  [38, "The glass glows. The wooden frame stays dark.", "自发光点亮窗玻璃，木窗框仍然暗。", "Off · 关闭", "Emission · 自发光"],
  [48, "Three lamps light the tea house. Bloom softens the highlights.", "三盏灯照亮茶屋，泛光让亮处透出光晕。", "Emission · 自发光", "Lights + Bloom · 灯光与泛光"]
];
const duration = 60;
const start = i => lessons[i]?.[0] ?? duration;
const timeText = n => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
let active = -1, generation = 0, resume = false, seeking = false, pending = null;
let objectURL = null;
if (!location.pathname.startsWith("/LightingLab/")) {
  $("gallery").href = "../../../../unity-performance-skill/assets/CaseLibrary/index.html#all";
  $("gallery").hidden = false;
}
function controls() {
  const paused = film.paused;
  $("shape").setAttribute("d", paused ? "M7 4L20 12L7 20Z" : "M5 4H10V20H5ZM14 4H19V20H14Z");
  $("toggle").setAttribute("aria-label", paused ? "Play · 播放" : "Pause · 暂停");
}
function time(total) {
  bar.value = total;
  bar.style.setProperty("--pos", total / duration * 100 + "%");
  $("clock").value = timeText(total) + " / 1:00";
  bar.setAttribute("aria-valuetext", $("clock").value);
}
function sync() {
  if (active < 0 || pending !== null) return;
  if (!seeking) time(start(active) + film.currentTime);
  const end = active === 0 || active === 5 ? 6 : 8;
  $("pair").hidden = film.currentTime < 4 || film.currentTime >= end;
}
function play() {
  film.play().catch(controls);
}
async function choose(index, at = 0, autoplay = true) {
  const next = ++generation;
  active = index;
  pending = at;
  film.pause();
  const key = tabs[index].dataset.scene;
  tabs.forEach((tab, i) => {
    if (i === index) tab.setAttribute("aria-current", "step");
    else tab.removeAttribute("aria-current");
  });
  const [, en, zh, before, after] = lessons[index];
  $("english").textContent = en;
  $("chinese").textContent = zh;
  $("before").textContent = before;
  $("after").textContent = after;
  $("pair").hidden = true;
  time(start(index) + at);
  film.setAttribute("aria-label", tabs[index].innerText.replace(/\n/g, " · "));
  film.poster = "plates/" + key + ".webp";
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = null;
  const source = key + ".mp4";
  let url = source;
  if (location.protocol !== "file:") {
    // The offline launcher serves complete files. A blob keeps time seeks local.
    try {
      const response = await fetch(source);
      if (!response.ok) throw Error(response.status);
      const data = await response.blob();
      if (next !== generation) return;
      url = objectURL = URL.createObjectURL(data);
    } catch {
      if (next !== generation) return;
    }
  }
  film.onloadedmetadata = () => {
    if (next !== generation) return;
    film.currentTime = Math.min(pending, film.duration - 1 / 30);
    pending = null;
    sync();
    if (autoplay && !seeking) play();
  };
  film.src = url;
}
tabs.forEach((tab, index) => tab.onclick = () => choose(index));
film.onplaying = film.onpause = controls;
film.ontimeupdate = film.onseeked = sync;
film.onended = () => choose((active + 1) % tabs.length);
function toggle() {
  if (film.paused) play();
  else film.pause();
}
film.onclick = $("toggle").onclick = toggle;
bar.onpointerdown = () => {
  resume = !film.paused;
  seeking = true;
  film.pause();
};
bar.oninput = () => {
  const total = Math.min(Number(bar.value), duration - 1 / 30);
  const index = lessons.reduce((found, [offset], i) => total >= offset ? i : found, 0);
  const at = total - start(index);
  if (active !== index) choose(index, at, seeking ? resume : !film.paused);
  else if (pending !== null) pending = at;
  else film.currentTime = at;
  time(total);
};
function finishSeek() {
  if (!seeking) return;
  seeking = false;
  if (resume && pending === null) play();
}
window.addEventListener("pointerup", finishSeek);
window.addEventListener("pointercancel", finishSeek);
window.addEventListener("keydown", event => {
  if (event.code === "Space" && event.target === document.body) {
    event.preventDefault();
    toggle();
  }
  if (event.key === "Escape" && !$("gallery").hidden) $("gallery").click();
});
choose(first, 0, !matchMedia("(prefers-reduced-motion: reduce)").matches);
