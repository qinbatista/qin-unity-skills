"use strict";

const el = id => document.getElementById(id);
const data = JSON.parse(el("data").textContent);
const zh = data.locale === "zh";
const tr = (english, chinese) => zh ? chinese : english;
const locale = zh ? "zh-CN" : "en";
const number = new Intl.NumberFormat(locale);
const size = bytes => bytes > 0 && bytes < 10000 ? "<0.01MB" : (bytes / 1e6).toFixed(2) + "MB";
document.documentElement.lang = locale;

function node(tag, style, value) {
  const element = document.createElement(tag);
  if (style) element.className = style;
  if (value !== undefined) element.textContent = value;
  return element;
}

const extensionLabels = new Map([
  [".shadergraph", "Shader Graph"],
  [".shadersubgraph", "Shader Sub Graph"],
  [".prefab", tr("Prefab", "预制体")]
]);
const typeLabels = new Map([
  ["Material", tr("Material", "材质")],
  ["CommonMaterialLibrary", tr("Material Library", "材质库")],
  ["VisualEffectAsset", "VFX Graph"],
  ["ComputeShader", "Compute Shader"],
  ["SceneAsset", tr("Scene", "场景")],
  ["Texture2D", tr("Texture", "纹理")],
  ["Sprite", tr("Sprite", "精灵")],
  ["AudioClip", tr("Audio Clip", "音频")],
  ["AnimationClip", tr("Animation Clip", "动画片段")],
  ["AnimatorController", tr("Animator Controller", "动画控制器")],
  ["Font", tr("Font", "字体")],
  ["FontAsset", tr("Font Asset", "字体资源")],
  ["TMP_FontAsset", tr("TMP Font", "TMP 字体")],
  ["Mesh", tr("Mesh", "网格")]
]);

function assetTypeLabel(asset) {
  const extension = asset.path.slice(asset.path.lastIndexOf(".")).toLowerCase();
  return extensionLabels.get(extension) ?? typeLabels.get(asset.type) ?? asset.type;
}

function classify(type) {
  if (/Texture|Sprite|Cubemap/.test(type)) return tr("Images and sprites", "图片与精灵");
  if (/Audio/.test(type)) return tr("Audio", "音乐与音效");
  if (/SceneAsset/.test(type)) return tr("Scenes", "场景");
  if (/Material|Shader|VisualEffect/.test(type)) return tr("Materials", "材质与特效");
  if (/Animation|Animator/.test(type)) return tr("Animation", "动画");
  if (/Font/.test(type)) return tr("Fonts", "字体");
  if (/Mesh|GameObject/.test(type)) return tr("Prefabs and models", "预制体与模型");
  return tr("Other assets", "其他素材");
}

const reasons = {
  scene: tr("Enabled player scene or its runtime dependency", "启用的构建场景及其运行时依赖"),
  resources: tr("Resources or its runtime dependency", "Resources 及其运行时依赖"),
  "player-settings": tr("Player or graphics settings", "Player 或图形设置"),
  "streaming-assets": "StreamingAssets",
  "local-addressables": tr("Local Addressables content staged by Unity", "Unity 构建并随包的本地 Addressables")
};
const assets = [...data.assets].sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
const groups = new Map([[tr("All assets", "全部素材"), assets]]);
for (const asset of assets) {
  const category = classify(asset.type);
  if (!groups.has(category)) groups.set(category, []);
  groups.get(category).push(asset);
}
const total = rows => rows.reduce((sum, row) => sum + row.bytes, 0);
const details = el("details");
const grid = el("asset-grid");
const scroller = grid.closest("main");
const tooltip = el("asset-tooltip");
const cardAssets = new WeakMap();
const pendingPreviews = new Set();
const loadingPreviews = new Set();
const edge = el("media-edge");
const list = el("category-list");
const category = el("category");
let rows = [], rendered = 0;
let tooltipCard, showDelay, hideDelay;

const fileName = asset => asset.path.split("/").at(-1);
const exactSize = asset => size(asset.bytes) + " (" + number.format(asset.bytes) + " B)";

function fullTypeLabel(asset) {
  const type = assetTypeLabel(asset);
  return type === asset.type ? type : type + " (" + asset.type + ")";
}

function addField(fields, label, value) {
  fields.append(node("dt", "", label), node("dd", "", value));
}

function openDetails(asset) {
  const fields = node("dl");
  el("detail-name").textContent = fileName(asset);
  addField(fields, tr("Asset type", "素材类型"), fullTypeLabel(asset));
  addField(fields, tr("Unity project file size", "Unity 工程文件大小"), exactSize(asset));
  addField(fields, tr("Project path", "工程路径"), asset.path);
  addField(fields, tr("Included through", "构建收录依据"), asset.includedBy.map(reason => reasons[reason]).join(" · "));
  el("detail-body").replaceChildren(fields);
  details.showModal();
}

function hideTooltip() {
  clearTimeout(showDelay);
  clearTimeout(hideDelay);
  tooltipCard?.removeAttribute("aria-describedby");
  tooltipCard = null;
  tooltip.hidden = true;
}

function showTooltip(button) {
  hideTooltip();
  const asset = cardAssets.get(button);
  tooltip.replaceChildren(
    node("strong", "asset-tooltip-name", fileName(asset)),
    node("span", "asset-tooltip-meta", fullTypeLabel(asset) + " · " + exactSize(asset)),
    node("span", "asset-tooltip-path", asset.path)
  );
  tooltip.hidden = false;
  const anchor = button.getBoundingClientRect();
  const {width, height} = tooltip.getBoundingClientRect();
  const gutter = 8;
  const bottom = anchor.bottom + gutter;
  const availableTop = innerHeight - height - gutter;
  const top = bottom <= availableTop ? bottom : Math.max(gutter, anchor.top - height - gutter);
  tooltip.style.top = top + "px";
  tooltip.style.left = Math.max(gutter, Math.min(anchor.left, innerWidth - width - gutter)) + "px";
  tooltipCard = button;
  tooltipCard.setAttribute("aria-describedby", tooltip.id);
}

function hideAfterPointerLeaves() {
  clearTimeout(hideDelay);
  hideDelay = setTimeout(() => {
    if (!tooltipCard?.matches(":hover, :focus-visible") && !tooltip.matches(":hover")) hideTooltip();
  }, 140);
}

grid.addEventListener("pointerover", event => {
  const button = event.target.closest(".card");
  if (event.pointerType === "touch" || !button || button.contains(event.relatedTarget)) return;
  clearTimeout(hideDelay);
  if (button === tooltipCard) return;
  hideTooltip();
  showDelay = setTimeout(() => showTooltip(button), 150);
});
grid.addEventListener("pointerout", event => {
  const button = event.target.closest(".card");
  if (!button || button.contains(event.relatedTarget)) return;
  clearTimeout(showDelay);
  if (button === tooltipCard) hideAfterPointerLeaves();
});
tooltip.addEventListener("pointerenter", () => clearTimeout(hideDelay));
tooltip.addEventListener("pointerleave", hideAfterPointerLeaves);
grid.addEventListener("focusin", event => {
  if (cardAssets.has(event.target) && event.target.matches(":focus-visible")) showTooltip(event.target);
});
grid.addEventListener("focusout", event => {
  if (event.target === tooltipCard) hideTooltip();
});
grid.addEventListener("click", event => {
  const asset = cardAssets.get(event.target.closest(".card"));
  if (!asset) return;
  hideTooltip();
  openDetails(asset);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") hideTooltip();
});
scroller.addEventListener("scroll", hideTooltip, {passive:true});
window.addEventListener("resize", hideTooltip);

function loadPreviews() {
  if (document.hidden) return;
  for (const image of pendingPreviews) {
    if (loadingPreviews.size >= 4) break;
    pendingPreviews.delete(image);
    previewObserver.unobserve(image);
    const asset = cardAssets.get(image.closest(".card"));
    const finish = () => {
      image.onload = image.onerror = null;
      loadingPreviews.delete(image);
      loadPreviews();
    };
    image.onload = () => {
      image.classList.add("preview-ready");
      finish();
    };
    image.onerror = () => {
      image.replaceWith(node("span", "file-name", fileName(asset)));
      finish();
    };
    loadingPreviews.add(image);
    image.src = asset.preview;
  }
}
const previewObserver = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (isIntersecting) pendingPreviews.add(target);
    else pendingPreviews.delete(target);
  }
  loadPreviews();
}, {root:scroller, rootMargin:"72px 0px"});
document.addEventListener("visibilitychange", loadPreviews);

function card(asset) {
  const button = node("button", "card");
  const name = fileName(asset);
  const cost = node("span", "cost", size(asset.bytes));
  const art = node("span", "art");
  button.type = "button";
  button.setAttribute("aria-label", [name, assetTypeLabel(asset), cost.textContent].join(" · "));
  cardAssets.set(button, asset);
  button.append(cost, art);
  if (asset.preview) {
    const image = node("img");
    image.alt = "";
    image.decoding = "async";
    image.loading = "lazy";
    art.append(image);
    button.append(node("span", "geometry preview-name", name));
    previewObserver.observe(image);
  } else {
    art.append(node("span", "file-name", name));
  }
  return button;
}

const batchObserver = new IntersectionObserver(entries => {
  if (!edge.hidden && entries.some(entry => entry.isIntersecting)) appendBatch();
}, {root:scroller, rootMargin:"144px 0px"});

function appendBatch() {
  const batch = rows.slice(rendered, rendered + 64);
  grid.append(...batch.map(card));
  rendered += batch.length;
  batchObserver.unobserve(edge);
  edge.hidden = rendered >= rows.length;
  if (!edge.hidden) batchObserver.observe(edge);
}

function cells(name, items) {
  return [node("span", "menu-name", name), node("span", "menu-size", size(total(items))),
    node("span", "menu-count", number.format(items.length) + tr(" items", " 项"))];
}
function showCategory(name, items) {
  rows = items;
  rendered = 0;
  hideTooltip();
  previewObserver.disconnect();
  previewObserver.takeRecords();
  pendingPreviews.clear();
  for (const image of loadingPreviews) {
    image.onload = image.onerror = null;
    image.removeAttribute("src");
  }
  loadingPreviews.clear();
  grid.replaceChildren();
  scroller.scrollTop = 0;
  appendBatch();
  el("no-assets").hidden = items.length > 0;
  category.replaceChildren(...cells(name, items));
  category.setAttribute("aria-label", tr("Asset category", "素材分类") + " · " + name);
  list.hidden = true;
  category.setAttribute("aria-expanded", "false");
  for (const option of list.children) option.setAttribute("aria-selected", String(option.dataset.category === name));
}
for (const [name, items] of groups) {
  const button = node("button", "category-option");
  button.type = "button";
  button.dataset.category = name;
  button.setAttribute("role", "option");
  button.append(...cells(name, items));
  button.onclick = () => { showCategory(name, items); category.focus({preventScroll:true}); };
  list.append(button);
}
category.onclick = () => {
  list.hidden = !list.hidden;
  category.setAttribute("aria-expanded", String(!list.hidden));
  if (!list.hidden) list.querySelector('[aria-selected="true"]').focus();
};
list.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    list.hidden = true;
    category.setAttribute("aria-expanded", "false");
    category.focus();
  }
});

el("title").textContent = data.title;
el("build").textContent = [data.target, data.profile].filter(Boolean).join(" · ");
el("package-label").textContent = tr("Asset files", "素材文件");
el("package-size").textContent = size(total(assets));
el("package-info").title = tr("Unity project file sizes", "查看 Unity 工程素材大小明细");
el("package-heading").textContent = tr("Asset file sizes", "素材文件明细") + " · " + size(total(assets));
el("package-info").onclick = () => {
  const fields = node("dl");
  addField(fields, tr("Unity version", "Unity 版本"), data.editorVersion);
  addField(fields, tr("Build target", "构建目标"), el("build").textContent);
  addField(fields, tr("Included source files", "收录的素材文件"), number.format(assets.length));
  addField(fields, tr("Project file size", "工程文件大小"), number.format(total(assets)) + " B");
  addField(fields, tr("Enabled scenes", "启用的构建场景"), data.scenes.join("\n") || "—");
  el("package-body").replaceChildren(fields);
  el("package-dialog").showModal();
};
for (const button of document.querySelectorAll(".close")) {
  button.setAttribute("aria-label", tr("Close", "关闭"));
  button.onclick = () => button.closest("dialog").close();
}
el("no-assets").textContent = tr("No assets in this category.", "此分类没有素材。");
const coverage = [];
if (data.issues.includes("addressables-incomplete")) {
  coverage.push(tr("Some Addressables could not be confirmed. This list contains assets with build evidence.", "部分 Addressables 尚未核实，清单只显示已有构建依据的素材。"));
}
if (data.issues.includes("content-directory-build-errors")) {
  coverage.push(tr("Unity reported errors while generating local content. The list includes files recorded in its successful output.", "Unity 生成本地内容时报告了错误。清单包含实际生成的内容中有记录的素材。"));
}
el("coverage").hidden = !coverage.length;
el("coverage").textContent = coverage.join(" ");
showCategory(tr("All assets", "全部素材"), assets);
