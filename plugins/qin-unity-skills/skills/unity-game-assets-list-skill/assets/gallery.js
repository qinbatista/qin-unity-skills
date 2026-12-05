"use strict";
const el = (id) => document.getElementById(id);
const data = JSON.parse(el("data").textContent);
const view = JSON.parse(el("view").textContent);
const catalog = view.gameAssets;
const zh = data.locale === "zh";
const tr = (english, chinese) => (zh ? chinese : english);
document.documentElement.lang = zh ? "zh-CN" : "en";

const cat = {
  images: tr("Images & sprites", "图片与精灵"),
  sceneArt: tr("Scene artwork", "场景图片"),
  animation: tr("Animation & frames", "动画与帧图"),
  audio: tr("Music & audio", "音乐与音效"),
  video: tr("Video", "视频"),
  scenes: tr("Scenes", "场景"),
  fonts: tr("Fonts", "字体"),
  materials: tr("Materials & effects", "材质与特效"),
  models: tr("Meshes & models", "网格与模型"),
  data: tr("Scripts & data", "脚本与数据"),
  components: tr("Engine objects", "引擎对象"),
  files: tr("Other shipped files", "其他随包文件"),
  members: tr("Package files", "包内文件"),
  savings: tr("Smaller lossless candidates", "可无损缩小的纹理"),
};
const technical = new Set(["data", "components", "files"]);
const node = (tag, cls, value) => {
  const item = document.createElement(tag);
  if (cls) item.className = cls;
  if (value != null) item.textContent = value;
  return item;
};
const numberFormat = new Intl.NumberFormat(zh ? "zh-CN" : "en-US", { maximumFractionDigits: 2 });
const fmt = (n) => numberFormat.format(n);
function size(n, compact = false) {
  if (n == null) return "—";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  const i = n ? Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024))) : 0;
  const value = n / 1024 ** i;
  if (compact) {
    const places = value < 10 ? 2 : value < 100 ? 1 : 0;
    return Number(value.toFixed(places)) + "\u202f" + units[i];
  }
  return fmt(value) + " " + units[i];
}
const base = (p) => p.slice(p.lastIndexOf("/") + 1);
const memberOf = (r) => data.members[r.member];
const nameOf = (r) => r.name || base(r.source || "") || r.type;
const share = (r) => r.recordIds ? r.bytes : r.id == null ? r.zipBytes : view.shares[r.id];
const estimated = (r) => r.recordIds ? r.estimated : r.zipBytes == null;
const unknownBytes = tr("Size not itemized", "大小未单列");
const approximate = tr(
  "Estimated compressed share inside a shared package file",
  "共享包内按原生大小分摊的估算值"
);
const byteBasis = tr("Compressed bytes in the package", "文件在包中的压缩大小");
const costLabel = (r, compact = false) =>
  share(r) == null ? "—" : (estimated(r) ? "≈" : "") + size(share(r), compact);
const groupCost = (s) => (s.bytes == null ? unknownBytes : (s.estimated ? "≈ " : "") + size(s.bytes));
const reviewedTexture = (r) =>
  r.optimization || (r.textureId != null ? data.assets[r.textureId]?.optimization : null);
const isChecked = (r) => r.recordIds ? r.checked : reviewedTexture(r)?.checked;
const proof = tr("Smallest lossless format in the tested policy", "已达本次无损格式测试的最小值");
function bySize(a, b) {
  return (share(b) ?? -1) - (share(a) ?? -1) || (a.id ?? a.member ?? 0) - (b.id ?? b.member ?? 0);
}

const groups = new Map();
const totals = { ...view.totals, ...catalog.categories };
for (const row of [...catalog.items, ...data.assets.filter((r) => technical.has(r.category))]) {
  if (!groups.has(row.category)) groups.set(row.category, []);
  groups.get(row.category).push(row);
}
for (const rows of groups.values()) rows.sort(bySize);
const ranked = [...groups.keys()].sort(
  (a, b) => (totals[b].bytes ?? -1) - (totals[a].bytes ?? -1) || a.localeCompare(b)
);
function rowsFor(key) {
  if (groups.has(key)) return groups.get(key);
  let rows;
  switch (key) {
    case "members":
      rows = data.members.map((m) => ({
        member: m.id,
        onlyMember: true,
        name: base(m.path),
        type: m.container || "File",
        zipBytes: m.zipBytes,
      }));
      break;
    case "savings":
      rows = catalog.items.flatMap((group) => group.recordIds.map((id) => data.assets[id]))
        .filter((r) => r.optimization?.candidate);
      break;
    default:
      return [];
  }
  rows.sort(bySize);
  groups.set(key, rows);
  return rows;
}
function fileIcon(row, label = row.type || cat[row.category]) {
  const glyph = { audio: "♪", video: "▶", animation: "▷", fonts: "Aa", models: "◇", materials: "◈" };
  const icon = node("span", "file-icon", glyph[row.category] || "▤");
  icon.title = label;
  icon.setAttribute("aria-label", label);
  return icon;
}
function previewImage(row, thumbnail) {
  const img = node("img", thumbnail ? "" : "detail-image");
  img.alt = thumbnail ? "" : nameOf(row);
  img.decoding = "async";
  if (thumbnail) img.loading = "lazy";
  img.onerror = () => {
    const retry = new URL(row.preview, document.baseURI);
    retry.searchParams.set("retry", "1");
    img.onerror = () => img.replaceWith(fileIcon(row, tr("Preview unavailable", "预览不可用")));
    img.src = retry.href;
  };
  img.src = row.preview;
  return img;
}
function card(r) {
  const btn = node("button", "card");
  btn.type = "button";
  if (r.id != null) btn.dataset.assetId = r.id;
  const art = node("span", "art");
  if (r.preview) {
    art.append(previewImage(r, true));
  } else {
    art.append(fileIcon(r));
  }
  const checked = isChecked(r);
  if (checked) {
    const tick = node("span", "check", "✓");
    tick.title = proof;
    tick.setAttribute("aria-label", proof);
    art.append(tick);
  }
  const cap = node("span", "cap");
  const cost = node("span", "cost", r.reportedSize || costLabel(r, true));
  cost.title = r.reportedSize
    ? tr("Rounded build log size", "构建日志取整值")
    : share(r) == null
      ? unknownBytes
      : estimated(r)
        ? approximate
        : byteBasis;
  const dimensions = r.width && r.height ? r.width + "×" + r.height : "";
  cap.append(cost, node("span", "geometry", dimensions));
  const label = [nameOf(r), cost.textContent, dimensions];
  if (checked) label.push(proof);
  btn.setAttribute("aria-label", label.filter(Boolean).join(" · "));
  btn.setAttribute("aria-haspopup", "dialog");
  btn.append(art, cap);
  btn.onclick = () => r.recordIds ? groupDetails(r) : details(r);
  return btn;
}
function groupDetails(group) {
  if (group.recordIds.length === 1 && !group.referenceIds && !group.frameCount && group.kind !== "photoshop") {
    return details(data.assets[group.recordIds[0]]);
  }
  const box = el("detail-body");
  box.replaceChildren();
  el("detail-name").textContent = group.name;
  if (group.preview) box.append(previewImage(group, false));
  const fields = node("dl");
  function field(label, value) {
    if (value) fields.append(node("dt", "", label), node("dd", "", value));
  }
  field(tr("Package share", "占包大小"), costLabel(group));
  field(tr("Distinct frames", "独立帧数"), group.frameCount);
  field(group.sourceSha256 ? tr("Layer manifest", "图层清单") : tr("Source", "来源"), group.source);
  const representative = data.assets[group.representativeId];
  if (representative.source !== group.source) field(tr("Preview source", "预览素材路径"), representative.source);
  field(tr("Preview package file", "预览所在包内文件"), memberOf(representative)?.path);
  field(tr("Preview resolution", "预览素材尺寸"), group.width && group.height && group.width + " × " + group.height);
  box.append(fields);
  function records(label, ids) {
    if (!ids?.length) return;
    const list = node("details");
    list.append(node("summary", "", label + " · " + fmt(ids.length)));
    list.addEventListener("toggle", () => {
      if (!list.open || list.childElementCount > 1) return;
      for (const id of ids) {
        const row = data.assets[id];
        const link = node("button", "relation", nameOf(row) + " · " + row.type);
        link.type = "button";
        link.onclick = () => details(row, group);
        list.append(link);
      }
    });
    box.append(list);
  }
  records(tr("Packed records", "包内组成"), group.recordIds);
  records(tr("Shared references, counted elsewhere", "已在其他素材计入的引用"), group.referenceIds);
  if (!el("details").open) el("details").showModal();
}
function details(r, parentGroup) {
  const box = el("detail-body");
  box.replaceChildren();
  if (parentGroup) {
    const back = node("button", "relation", "‹ " + parentGroup.name);
    back.onclick = () => groupDetails(parentGroup);
    box.append(back);
  }
  el("detail-name").textContent = nameOf(r);
  if (r.preview) box.append(previewImage(r, false));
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
  if (r.id != null && share(r) != null) field(tr("Package share", "占包大小"), costLabel(r));
  if (r.onlyMember) field(tr("Inventory record", "清单位置"), "members[" + r.member + "]");
  if (r.id != null) field(tr("Inventory record", "清单位置"), "assets[" + r.id + "]");
  field(tr("Source path", "工程路径"), r.source || r.playerPath);
  field(tr("Path evidence", "路径依据"), r.sourceEvidence);
  field(tr("Lookup hints", "待核实路径"), r.sourceHints?.join("\n"));
  field(tr("Package path", "包内路径"), m?.path);
  field(tr("Object", "对象位置"), [r.file, r.pathId].filter(Boolean).join(" · "));
  field(tr("Container keys", "容器键"), r.keys?.join("\n"));
  if (r.serializedBytes != null) field(tr("Serialized", "序列化大小"), size(r.serializedBytes));
  if (r.streamBytes) field(tr("Stream data", "流数据大小"), size(r.streamBytes));
  if (m) field(tr("Whole member, compressed", "整个文件压缩后"), size(m.zipBytes));
  if (r.zipBytes != null && m) field(tr("Expanded file", "文件展开大小"), size(m.fileBytes));
  if (r.reportedSize) field(tr("Build log (rounded)", "构建日志（取整）"), r.reportedSize);
  if (r.width) field(tr("Packed resolution", "包内分辨率"), r.width + " × " + r.height);
  field(tr("Native format", "原生格式"), r.format);
  if (r.seconds)
    field(tr("Audio", "音频"), r.seconds + " s · " + fmt(r.frequency) + " Hz · " + r.channels + " ch");
  if (r.frameAssetIds) field(tr("Referenced sprites", "引用的精灵"), fmt(r.frameAssetIds.length));
  if (r.textureId != null) {
    const tex = data.assets[r.textureId];
    const jump = node("button", "relation", tr("Open packed texture", "查看引用纹理") + " · " + nameOf(tex));
    jump.onclick = () => details(tex, parentGroup);
    box.append(jump);
  }
  if (r.frameAssetIds?.length) {
    const first = data.assets[r.frameAssetIds[0]];
    const jump = node(
      "button",
      "relation",
      tr("Open first referenced sprite", "查看首张引用帧") + " · " + nameOf(first)
    );
    jump.onclick = () => details(first, parentGroup);
    box.append(jump);
  }
  if (reviewedTexture(r)) {
    const o = reviewedTexture(r);
    field(
      r.textureId != null ? tr("Referenced texture", "引用纹理验证") : tr("Lossless review", "无损验证"),
      o.checked ? "✓ " + proof : tr("Smaller lossless candidate", "可进一步无损压缩")
    );
    field(
      tr("Test scope", "测试范围"),
      tr(
        "Single mip, same dimensions and decoded RGBA8 pixels. RGB24, RGBA32, RGB565 and RGBA4444.",
        "单层纹理，分辨率及 RGBA8 像素相同。比较 RGB24、RGBA32、RGB565、RGBA4444。"
      )
    );
    field(
      tr("Texel payload", "纹理数据"),
      o.current + " · " + size(o.texelBytes) + " → " + o.smallestFormat + " · " + size(o.smallestBytes)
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
  if (!el("details").open) el("details").showModal();
}
function bindStream(grid, edge) {
  const scrollArea = grid.parentElement;
  const batchSize = 72;
  let rows = [];
  let loaded = 0;
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) appendBatch();
  }, { root: scrollArea, rootMargin: "0px 0px 220px 0px" });

  function appendBatch() {
    observer.unobserve(edge);
    const next = rows.slice(loaded, loaded + batchSize);
    grid.append(...next.map(card));
    loaded += next.length;
    edge.hidden = loaded >= rows.length;
    if (!edge.hidden) observer.observe(edge);
  }
  return (items) => {
    observer.disconnect();
    rows = items;
    loaded = 0;
    grid.replaceChildren();
    scrollArea.scrollTop = 0;
    appendBatch();
  };
}
const showMedia = bindStream(el("asset-grid"), el("media-edge"));
const showResults = bindStream(el("grid"), el("results-edge"));
const media = Object.keys(catalog.categories)
  .map((key) => ({
    label: cat[key] || key,
    rows: groups.get(key) || [],
    total: catalog.categories[key],
  }))
  .sort((a, b) => (b.total.bytes ?? -1) - (a.total.bytes ?? -1));
const allRows = media.flatMap((category) => category.rows);
const measured = media.filter((category) => category.rows.length && category.total.bytes != null);
const categories = [{
  label: tr("All media assets", "全部素材"),
  rows: allRows,
  total: {
    bytes: measured.length || !allRows.length ? measured.reduce((n, c) => n + c.total.bytes, 0) : null,
    estimated: media.some((c) => c.total.estimated || (c.rows.length && c.total.bytes == null)),
  },
}, ...media];

const trigger = el("category");
const menu = el("category-list");
const pickerLabel = tr("Asset category", "素材分类");
menu.setAttribute("aria-label", pickerLabel);
let currentCategory = 0;
function categoryCells(category) {
  const amount = node("span", "menu-size", category.total.bytes == null ? "—" : groupCost(category.total));
  amount.title = category.total.bytes == null ? unknownBytes : category.total.estimated ? approximate : byteBasis;
  const count = fmt(category.rows.length) + tr(" items", " 项");
  return [node("span", "menu-name", category.label), amount, node("span", "menu-count", count)];
}
function closeMenu(returnFocus = false) {
  menu.hidden = true;
  trigger.setAttribute("aria-expanded", "false");
  if (returnFocus) trigger.focus({ preventScroll: true });
}
function openMenu() {
  menu.hidden = false;
  trigger.setAttribute("aria-expanded", "true");
  menu.children[currentCategory].focus();
}
function showCategory(index) {
  currentCategory = index;
  const category = categories[index];
  const cells = categoryCells(category);
  trigger.replaceChildren(...cells);
  trigger.setAttribute("aria-label", [pickerLabel, ...cells.map((cell) => cell.textContent)].join(" · "));
  for (let i = 0; i < menu.children.length; i++) {
    menu.children[i].setAttribute("aria-selected", String(i === index));
  }
  showMedia(category.rows);
  el("no-assets").hidden = category.rows.length > 0;
}
categories.forEach((category, index) => {
  const option = node("button", "category-option");
  option.type = "button";
  option.tabIndex = -1;
  option.setAttribute("role", "option");
  option.append(...categoryCells(category));
  option.onclick = () => {
    closeMenu(true);
    showCategory(index);
  };
  menu.append(option);
});
trigger.onclick = () => menu.hidden ? openMenu() : closeMenu();
trigger.onkeydown = (event) => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    openMenu();
  }
};
menu.onkeydown = (event) => {
  if (event.key === "Tab") return closeMenu(true);
  const last = categories.length - 1;
  const index = Array.prototype.indexOf.call(menu.children, document.activeElement);
  let next;
  switch (event.key) {
    case "Escape": event.preventDefault(); closeMenu(true); return;
    case "Home": next = 0; break;
    case "End": next = last; break;
    case "ArrowDown": next = Math.min(last, index + 1); break;
    case "ArrowUp": next = Math.max(0, index - 1); break;
    default: return;
  }
  event.preventDefault();
  menu.children[next].focus();
};
document.addEventListener("pointerdown", (event) => {
  if (!menu.hidden && !trigger.parentElement.contains(event.target)) closeMenu();
});
trigger.parentElement.addEventListener("focusout", (event) => {
  if (!menu.hidden && !trigger.parentElement.contains(event.relatedTarget)) closeMenu();
});
el("no-assets").textContent = tr("No assets in this selection.", "此分类没有素材。");

let selected;
const queryCache = new WeakMap();
function searchText(row) {
  if (!queryCache.has(row)) {
    queryCache.set(
      row,
      [
        row.name,
        row.type,
        row.source,
        row.file,
        row.pathId,
        row.playerPath,
        ...(row.keys || []),
        ...(row.sourceHints || []),
        ...(row.recordIds || []).map((id) => searchText(data.assets[id])),
        memberOf(row)?.path,
      ]
        .filter((v) => v != null)
        .join(" ")
        .toLowerCase()
    );
  }
  return queryCache.get(row);
}
function drawResults() {
  const query = el("query").value.trim().toLowerCase();
  const reviewedOnly = el("reviewed").checked;
  const rows = rowsFor(selected).filter(
    (r) => (!query || searchText(r).includes(query)) && (!reviewedOnly || isChecked(r))
  );
  showResults(rows);
  el("empty").hidden = !!rows.length;
}
function openBrowser(key) {
  selected = key;
  el("query").value = "";
  el("reviewed").checked = false;
  el("review-filter").hidden = !["sceneArt", "images", "animation"].includes(key);
  el("browser-title").textContent = cat[key] || key;
  drawResults();
  if (!el("browser-dialog").open) el("browser-dialog").showModal();
}
function openPackage() {
  const panel = el("package-body");
  panel.replaceChildren();
  panel.append(node("p", "", data.package.name + " · " + fmt(data.package.bytes) + " B"));
  panel.append(
    node(
      "p",
      "hint",
      tr(
        "≈ splits a shared file by native object and stream bytes. Category totals count each compressed file once. Size is not itemized for scene references.",
        "≈ 表示共享文件按素材原生大小分摊。分类合计按包内压缩体积计算，每个文件只算一次。场景引用的大小随相关资源计入。"
      )
    )
  );
  function row(label, amount, key) {
    const item = node(key ? "button" : "div", "package-row");
    if (key) {
      item.type = "button";
      item.onclick = () => openBrowser(key);
    }
    item.append(node("span", "", label), node("span", "", amount + (key ? " ›" : "")));
    panel.append(item);
  }
  for (const key of ranked) row(cat[key] || key, groupCost(totals[key]), key);
  if (catalog.excludedRecords.length) {
    const bytes = catalog.excludedRecords.reduce((sum, r) => sum + (view.shares[r.id] || 0), 0);
    row(tr("Outside the game asset list", "清单外的包内占用"), size(bytes));
  }
  if (view.unattributedBytes) row(tr("Unattributed files", "未分摊的文件"), size(view.unattributedBytes));
  row(tr("ZIP structure", "ZIP 结构"), size(data.package.zipStructureBytes));
  const links = node("div", "package-links");
  for (const key of ["members", "savings"]) {
    if (!rowsFor(key).length) continue;
    const btn = node("button", "", cat[key] + " (" + fmt(rowsFor(key).length) + ")");
    btn.type = "button";
    btn.onclick = () => openBrowser(key);
    links.append(btn);
  }
  if (data.packageComparison?.file) {
    const link = node(
      "a",
      "",
      tr("Optimized AAB · save ", "优化包 · 节省 ") + size(data.packageComparison.savedBytes) + " ↓"
    );
    link.href = encodeURIComponent(data.packageComparison.file);
    link.download = data.packageComparison.file;
    links.append(link);
  }
  panel.append(links);
  el("package-dialog").showModal();
}

el("title").textContent = view.title;
document.title = view.title + " · " + tr("Game assets", "打包素材");
const filename = data.package.name;
const format = filename.split(".").pop().toUpperCase();
const platform = { APK: "Android", AAB: "Android", IPA: "iOS" }[format] || format;
const version = filename.match(
  /[-_]v?(\d+\.\d+(?:\.\d+)*)(?:[-_](\d+))?(?:[-_](?:release|debug|development))?\.(?:aab|apk|ipa)$/i
);
const buildLabel = version ? version[1] + (version[2] ? " (" + version[2] + ")" : "") : format;
el("build").append(node("span", "platform", platform + " · "), node("span", "", buildLabel));
el("title").title = view.title;
el("build").title = filename;
el("package-label").textContent = tr("Package", "包体");
el("package-size").textContent = size(data.package.bytes);
el("package-info").title = tr("Package breakdown", "查看包体明细") + " · " + fmt(data.package.bytes) + " B";
el("package-info").onclick = openPackage;
el("package-heading").textContent = tr("Package breakdown", "包体明细") + " · " + size(data.package.bytes);
el("query").placeholder = tr("Search by name, folder or bundle", "搜索名称、文件夹或资源包");
el("query").setAttribute("aria-label", el("query").placeholder);
el("reviewed-label").textContent = tr("Verified only", "仅看已验证");
el("empty").textContent = tr("No matching assets.", "没有匹配的素材。");
el("query").oninput = el("reviewed").onchange = drawResults;
for (const close of document.querySelectorAll(".close")) {
  close.setAttribute("aria-label", tr("Close", "关闭"));
  close.onclick = () => close.closest("dialog").close();
}
el("details").onclose = () => el("detail-body").querySelector("audio")?.pause();
if (data.issues.length) {
  el("coverage").hidden = false;
  el("coverage").textContent = fmt(data.issues.length) + tr(" extraction issues", " 处内容未完整读取");
}
showCategory(0);
