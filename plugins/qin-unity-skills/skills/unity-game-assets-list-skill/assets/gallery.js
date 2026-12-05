"use strict";
const data = JSON.parse(document.getElementById("data").textContent);
const zh = data.locale === "zh";
const tr = (english, chinese) => (zh ? chinese : english);
document.documentElement.lang = zh ? "zh-CN" : "en";
const cat = {
  savings: tr("Smaller textures", "可优化纹理"),
  all: tr("All assets", "全部素材"),
  sceneArt: tr("Scene artwork", "场景图片"),
  images: tr("Images & sprites", "图片与精灵"),
  animation: tr("Animation & frames", "动画与帧图"),
  audio: tr("Music & audio", "音乐与音效"),
  video: tr("Video", "视频"),
  scenes: tr("Scenes", "场景"),
  materials: tr("Materials & effects", "材质与特效"),
  models: tr("Meshes & models", "网格与模型"),
  fonts: tr("Fonts", "字体"),
  data: tr("Scripts & data", "脚本与数据"),
  components: tr("Engine objects", "引擎对象"),
  files: tr("Other package files", "其他随包文件"),
  members: tr("Package members", "包内文件"),
  player: tr("Player build paths", "构建源路径"),
};
const el = (id) => document.getElementById(id);
const node = (tag, cls, value) => {
  const item = document.createElement(tag);
  if (cls) item.className = cls;
  if (value != null) item.textContent = value;
  return item;
};
const fmt = (n) => Number(n).toLocaleString(zh ? "zh-CN" : "en-US");
function size(n) {
  if (n == null) return "—";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  const i = Math.min(units.length - 1, n ? Math.floor(Math.log(n) / Math.log(1024)) : 0);
  return (n / 1024 ** i).toLocaleString("en-US", { maximumFractionDigits: i ? 2 : 0 }) + " " + units[i];
}
const base = (p) => p.slice(p.lastIndexOf("/") + 1);
const dir = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : p);
const weight = (r) =>
  r.zipBytes ?? (r.serializedBytes == null ? null : r.serializedBytes + (r.streamBytes || 0));
const memberOf = (r) => data.members[r.member];
const pathOf = (r) => r.source || r.playerPath || memberOf(r)?.path || "";
const nameOf = (r) => r.name || base(r.source || "") || r.type;
const reviewedTexture = (r) =>
  r.optimization || (r.textureId != null ? data.assets[r.textureId]?.optimization : null);
const proof = tr("Smallest lossless format in the tested policy", "已达本次无损格式测试的最小值");
const grouped = new Map();
const indexed = data.assets.map((r) => ({
  ...r,
  search: [r.name, r.type, r.source, r.file, ...(r.keys || []), ...(r.sourceHints || []), memberOf(r)?.path]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase(),
}));
grouped.set("all", indexed);
grouped.set(
  "savings",
  indexed.filter((r) => r.optimization?.candidate),
);
for (const k of data.categories)
  grouped.set(
    k,
    indexed.filter((r) => r.category === k),
  );
grouped.set(
  "members",
  data.members.map((m) => ({
    member: m.id,
    type: m.container || "File",
    name: base(m.path),
    zipBytes: m.zipBytes,
    onlyMember: true,
    search: m.path.toLowerCase(),
  })),
);
if (data.playerSources.length)
  grouped.set(
    "player",
    data.playerSources.map((r) => ({
      type: "Build report",
      name: base(r.path),
      playerPath: r.path,
      reportedSize: r.reportedSize,
      search: r.path.toLowerCase(),
    })),
  );
for (const [k, rows] of grouped) {
  if (k !== "player") rows.sort((a, b) => (weight(b) || 0) - (weight(a) || 0));
}
let selected = ["sceneArt", "images", "all"].find((k) => grouped.get(k)?.length) || "all";
let page = 0;
const perPage = 36;
const nav = el("categories"),
  select = el("category-select");
const categoryKeys = ["all", ...data.categories, "savings", "members", "player"].filter(
  (k) => grouped.get(k)?.length,
);
for (const k of categoryKeys) {
  const btn = node("button", "navitem");
  btn.type = "button";
  btn.dataset.key = k;
  btn.append(node("span", "", cat[k]), node("small", "", fmt(grouped.get(k).length)));
  btn.onclick = () => change(k);
  nav.append(btn);
  const opt = node("option", "", cat[k] + " · " + fmt(grouped.get(k).length));
  opt.value = k;
  select.append(opt);
}
function change(k) {
  selected = k;
  page = 0;
  el("query").value = "";
  el("reviewed").checked = false;
  draw();
}
function card(r) {
  const btn = node("button", "card");
  btn.type = "button";
  const visual = node("span", r.preview ? "art" : "art fallback", r.preview ? null : r.type);
  if (r.preview) {
    const im = node("img");
    im.loading = "lazy";
    im.decoding = "async";
    im.alt = "";
    im.src = r.preview;
    visual.append(im);
  }
  if (reviewedTexture(r)?.checked) {
    const tick = node("span", "check", "✓");
    tick.title = proof;
    tick.setAttribute("aria-label", proof);
    visual.append(tick);
  }
  const caption = node("span", "cap");
  const title = node("span", "name", nameOf(r));
  title.title = nameOf(r);
  const hint = !r.source && r.sourceHints?.length === 1 ? r.sourceHints[0] : null;
  const directory = dir(hint || pathOf(r));
  const parts = directory.split("/");
  const compact = directory.length > 39 && parts.length > 3 ? "…/" + parts.slice(-3).join("/") : directory;
  const folder = node("span", "folder", (hint ? tr("Possible · ", "候选 · ") : "") + compact);
  folder.title = hint || pathOf(r);
  const meta = node("span", "meta");
  const bytes = node(
    "span",
    "",
    r.reportedSize ||
      (weight(r) == null
        ? "—"
        : (r.zipBytes != null ? tr("ZIP ", "包内 ") : tr("Native ", "原生 ")) + size(weight(r))),
  );
  bytes.title =
    r.zipBytes != null
      ? tr("Compressed archive member", "包内压缩大小")
      : tr("Serialized and known streamed bytes", "序列化与已知流数据大小");
  const geometry = r.width ? r.width + " × " + r.height : r.seconds ? Math.round(r.seconds) + " s" : "";
  meta.append(bytes, node("span", "", geometry));
  caption.append(title, folder, meta);
  btn.append(visual, caption);
  btn.onclick = () => details(r);
  return btn;
}
function details(r) {
  const box = el("detail-body");
  box.replaceChildren();
  el("detail-name").textContent = nameOf(r);
  if (r.preview) {
    const img = node("img", "detail-image");
    img.src = r.preview;
    img.alt = nameOf(r);
    box.append(img);
  }
  if (r.audio) {
    const a = node("audio");
    a.controls = true;
    a.src = r.audio;
    a.preload = "none";
    box.append(a);
  }
  const dl = node("dl");
  box.append(dl);
  const field = (key, value) => {
    if (value != null && value !== "") dl.append(node("dt", "", key), node("dd", "", value));
  };
  const m = memberOf(r);
  field(tr("Type", "类型"), r.type);
  if (r.id != null) field(tr("JSON record", "清单位置"), "assets[" + r.id + "]");
  field(tr("Source path", "工程路径"), r.source || r.playerPath);
  field(tr("Path evidence", "路径依据"), r.sourceEvidence);
  field(tr("Lookup hints", "待核实路径"), r.sourceHints?.join("\n"));
  field(tr("Package path", "包内路径"), m?.path);
  field(tr("Object", "对象位置"), [r.file, r.pathId].filter(Boolean).join(" · "));
  field(tr("Container keys", "容器键"), r.keys?.join("\n"));
  if (r.serializedBytes != null) field(tr("Serialized", "序列化大小"), size(r.serializedBytes));
  if (r.streamBytes) field(tr("Stream data", "流数据大小"), size(r.streamBytes));
  if (m) field(tr("Whole member, compressed", "整个文件压缩后"), size(m.zipBytes));
  if (r.reportedSize) field(tr("Build log (rounded)", "构建日志（取整）"), r.reportedSize);
  if (r.width) field(tr("Packed resolution", "包内分辨率"), r.width + " × " + r.height);
  field(tr("Native format", "原生格式"), r.format);
  if (r.seconds)
    field(tr("Audio", "音频"), r.seconds + " s · " + fmt(r.frequency) + " Hz · " + r.channels + " ch");
  if (r.frameAssetIds) field(tr("Referenced sprites", "引用的精灵"), fmt(r.frameAssetIds.length));
  if (r.textureId != null) {
    const tex = data.assets[r.textureId];
    const jump = node("button", "relation", tr("Open packed texture", "查看引用纹理") + " · " + nameOf(tex));
    jump.onclick = () => details(tex);
    box.append(jump);
  }
  if (r.frameAssetIds?.length) {
    const first = data.assets[r.frameAssetIds[0]];
    const jump = node(
      "button",
      "relation",
      tr("Open first referenced sprite", "查看首张引用帧") + " · " + nameOf(first),
    );
    jump.onclick = () => details(first);
    box.append(jump);
  }
  if (reviewedTexture(r)) {
    const o = reviewedTexture(r);
    field(
      r.textureId != null ? tr("Referenced texture", "引用纹理验证") : tr("Lossless review", "无损验证"),
      o.checked ? "✓ " + proof : tr("Smaller lossless candidate", "可进一步无损压缩"),
    );
    field(
      tr("Test scope", "测试范围"),
      tr(
        "Single mip, same dimensions and decoded RGBA8 pixels. RGB24, RGBA32, RGB565 and RGBA4444.",
        "单层纹理，分辨率及 RGBA8 像素相同。比较 RGB24、RGBA32、RGB565、RGBA4444。",
      ),
    );
    field(
      tr("Texel payload", "纹理数据"),
      o.current + " · " + size(o.texelBytes) + " → " + o.smallestFormat + " · " + size(o.smallestBytes),
    );
  }
  if (r.optimization?.candidate) {
    const link = node("a", "", tr("Download verified texel candidate", "下载已验证的纹理数据"));
    link.href = r.optimization.candidate;
    link.download = "";
    box.append(link, node("br"));
  }
  if (r.previewStatus) field(tr("Preview", "预览"), tr(r.previewStatus, "此构建中的对象没有图像数据"));
  if (r.detailIssue) field(tr("Unavailable detail", "未解出的详情"), r.detailIssue);
  const a = node("a", "", tr("Open inventory JSON ↗", "打开素材清单 JSON ↗"));
  a.href = "inventory.json";
  box.append(a);
  if (!el("details").open) el("details").showModal();
}
function draw() {
  const query = el("query").value.trim().toLocaleLowerCase();
  const reviewed = el("reviewed").checked;
  const rows = grouped
    .get(selected)
    .filter((r) => (!query || r.search.includes(query)) && (!reviewed || reviewedTexture(r)?.checked));
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  page = Math.min(page, pages - 1);
  el("grid").replaceChildren(...rows.slice(page * perPage, (page + 1) * perPage).map(card));
  el("count").textContent = fmt(rows.length) + tr(" items", " 项");
  el("empty").hidden = rows.length > 0;
  el("pages").hidden = pages <= 1;
  el("page").textContent = page + 1 + " / " + pages;
  el("prev").disabled = page === 0;
  el("next").disabled = page >= pages - 1;
  el("group-title").textContent = cat[selected];
  select.value = selected;
  for (const b of nav.children) {
    b.classList.toggle("active", b.dataset.key === selected);
    b.setAttribute("aria-pressed", b.dataset.key === selected);
  }
}
const labels = {
  brand: tr("Game assets", "游戏素材清单"),
  "json-link": tr("Inventory JSON ↗", "完整清单 JSON ↗"),
  "package-label": tr("Package size", "整包大小"),
  "category-title": tr("Categories", "素材分类"),
  "category-mobile": tr("Category", "分类"),
  "search-text": tr("Search this category", "搜索当前分类"),
  "reviewed-label": tr("Verified only", "仅看已验证"),
  empty: tr("No matching assets.", "没有匹配的素材。"),
};
for (const [id, value] of Object.entries(labels)) el(id).textContent = value;
el("query").placeholder = tr("Search name, folder or bundle", "搜索名称、文件夹或资源包");
el("title").textContent = data.title;
document.title = data.title + " · " + labels.brand;
el("build").textContent =
  data.package.name + " · " + fmt(data.members.length) + tr(" package files", " 个包内文件");
el("package-size").textContent = size(data.package.bytes);
el("package-size").title = fmt(data.package.bytes) + " B";
if (data.packageComparison?.file) {
  const link = el("optimized-package");
  link.href = encodeURIComponent(data.packageComparison.file);
  link.download = data.packageComparison.file;
  link.hidden = false;
  link.textContent =
    tr("Optimized AAB · saves ", "优化包 · 节省 ") + size(data.packageComparison.savedBytes) + " ↓";
}
if (data.issues.length) {
  el("coverage").hidden = false;
  el("coverage").textContent =
    fmt(data.issues.length) + tr(" extraction issues · see inventory JSON", " 处内容未完整读取，详见 JSON");
}
el("query").oninput = el("reviewed").onchange = () => {
  page = 0;
  draw();
};
select.onchange = () => change(select.value);
function move(delta) {
  page += delta;
  draw();
  el("group-title").scrollIntoView({ block: "start" });
}
el("prev").onclick = () => move(-1);
el("next").onclick = () => move(1);
el("prev").setAttribute("aria-label", tr("Previous page", "上一页"));
el("next").setAttribute("aria-label", tr("Next page", "下一页"));
el("close").setAttribute("aria-label", tr("Close", "关闭"));
el("close").onclick = () => el("details").close();
el("details").onclose = () => {
  el("detail-body").querySelector("audio")?.pause();
};
draw();
