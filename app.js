const boardWidth=()=>window.portalPaneWidth||window.innerWidth;
// Bind static controls before feature modules customize their behavior.
const pageCommands = {
  dashboard: (event) => { event.preventDefault();dashboard(); },
  open: (event) => { enter(); },
  quickSend: (event) => { enter();quickSend(); },
  home: (event) => { logoHome(); },
  privacy: (event) => { roomInfo(); },
  join: (event) => { joinRoom(); },
  invite: (event) => { sharing(); },
  settings: (event) => { settingsPanel(); },
  more: (event) => { more(); },
  selection: (event) => { actions(); },
  export: (event) => { exportsPanel(); },
  add: (event) => { addMenu(); },
  shortcuts: (event) => { keyGuide(); },
  undo: (event) => { historyStep(past, future); },
  redo: (event) => { historyStep(future, past); },
  zoomOut: (event) => { zoom(0.8); },
  fit: (event) => { fitAll(); },
  zoomIn: (event) => { zoom(1.25); },
  canvas: (event) => { patterns(); },
  close: (event) => { panel.close(); },
};
for (const control of document.querySelectorAll("[data-command]")) {
  control.onclick = pageCommands[control.dataset.command];
}
const $ = (id) => document.getElementById(id);
function el(parent, tag, text = "", click) {
  const n = document.createElement(tag);
  n.textContent = text;
  if (click) n.onclick = click;
  parent.append(n);
  return n;
}
let timeout;
function say(t) {
  notice.hidden = false;
  notice.textContent = t;
  clearTimeout(timeout);
  timeout = setTimeout(() => (notice.hidden = true), 4500);
}
const addSlot = document.createComment("Add control");
plus.before(addSlot);
const dialogClose = panel.querySelector(".row button");
function rotateAdd(open) {
  const icon = plus.querySelector("svg");
  if (!icon?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const running = icon.getAnimations();
  const start = running.length ? getComputedStyle(icon).transform : open ? "rotate(0deg)" : "rotate(45deg)";
  for (const animation of running) animation.cancel();
  icon.animate([{transform:start},{transform:open?"rotate(45deg)":"rotate(0deg)"}],
    {duration:185,easing:"cubic-bezier(.2,.8,.25,1)"});
}
function restoreAdd() {
  if (!panel.contains(plus)) return;
  addSlot.after(plus);
  rotateAdd(false);
  dialogClose.hidden = false;
  plus.setAttribute("aria-expanded","false");
  plus.setAttribute("aria-label",plus.title="Add items");
  if (!panel.open && !editing) plus.focus({preventScroll:true});
}
// WebKit finishes native focus restoration before dispatching close.
panel.addEventListener("close",()=>{ if (!panel.open) restoreAdd(); });
function sheet(t, menu = false) {
  restoreAdd();
  panel.className = menu ? "menu" : "";
  heading.textContent = t;
  bodyPanel.replaceChildren();
  bodyPanel.className = "";
  delete bodyPanel.dataset.kind;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  heading.focus({preventScroll:true});
  return bodyPanel;
}
function btn(t, fn, primary = false, parent = bodyPanel) {
  const b = el(parent, "button", t, fn);
  if (primary) b.className = "primary";
  return b;
}
function field(t, value = "") {
  const i = el(bodyPanel, "input");
  i.placeholder = t;
  i.setAttribute("aria-label", t);
  i.value = value;
  return i;
}
function checkBox(t, initial = false) {
  const label = el(bodyPanel, "label"),
    i = el(label, "input");
  i.type = "checkbox";
  i.checked = initial;
  label.append(" " + t);
  return i;
}
function copy(t) {
  Promise.resolve()
    .then(() => navigator.clipboard.writeText(t))
    .then(
      () => say("Copied"),
      () => {
        sheet("Copy manually");
        const a = el(bodyPanel, "textarea");
        a.value = t;
        a.select();
      },
    );
}
panel.onclick = (e) => {
  const r = panel.getBoundingClientRect();
  if (
    panel.classList.contains("bloom") && !e.target.closest("button") || e.target === panel &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    panel.close();
};
function appearance(dark) {
  document.documentElement.classList.toggle("dark", dark);
  document.querySelectorAll(".theme").forEach((b) => {
    b.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8">' +
      (dark
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>'
        : '<path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/>') +
      "</svg>";
    b.title = dark ? "Switch to light" : "Switch to dark";
    b.setAttribute("aria-pressed", dark);
    b.onclick = toggleTheme;
  });
}
function toggleTheme() {
  const dark = !document.documentElement.classList.contains("dark");
  setAppearance(dark ? "dark" : "light");
}
const scheme = matchMedia("(prefers-color-scheme: dark)");
let mode = "system";
try { mode = localStorage.getItem("portal-appearance") || "system"; } catch {}
function setAppearance(value, save=true) {
  mode = value;
  appearance(mode==="system" ? scheme.matches : mode==="dark");
  if (save) try { localStorage.setItem("portal-appearance", mode); } catch {}
  document.querySelector('meta[name="theme-color"]').content=getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
}
scheme.addEventListener("change",()=>{if(mode==="system") setAppearance(mode,false)});
setAppearance(mode,false);
let compactView = false, overview=false, hintDismissed=false;
board.addEventListener("pointerdown",()=>{
  hintDismissed=true;
  hint.hidden=true;
},true);
window.addEventListener("resize",()=>{if(!board.hidden)view()});
let items = [],
  sel = new Set(),
  past = [],
  future = [],
  listing = false,
  z = 1,
  ox = 0,
  oy = 0,
  last,
  gesture,
  space = false,
  editing,
  serial = 0;
const chosen = () => items.filter((i) => sel.has(i.id)),
  center = () => [boardWidth() / 2, innerHeight / 2];
const point = ([x, y]) => [(x - ox) / z, (y - oy) / z];
const crop = (n, min, max) => Math.min(max, Math.max(min, n));
function updateTabTitle(){
  const next=board.hidden ? "Portal" : "Portal · "+(boardTitle.value.trim() || "My Space");
  if(document.title!==next) document.title=next;
}
boardTitle.addEventListener("input",updateTabTitle);
boardTitle.addEventListener("blur",updateTabTitle);
function route() {
  notice.hidden = true;
  if(location.pathname!=="/board")window.minimizePane?.();
  board.hidden = location.pathname != "/board";
  home.hidden = !board.hidden;
  document.body.style.overflow = board.hidden ? "" : "hidden";
  panel.close();
  paint();
}
function enter() {
  if (board.hidden) {
    history.pushState({}, "", "/board");
    route();
  }
  surface.focus({ preventScroll: true });
}
function goHome(confirmed = false) {
  if (!confirmed && (state || items.length))
    return departure("Leave board?", "Return home", () => goHome(true),state ? "You’ll disconnect from this Space. This browser keeps a local copy of the Board." : "This browser keeps your Board. You can also save or export a copy.");
  if (confirmed && (state || ws)) disconnectSpace();
  last = null;
  history.pushState({}, "", "/");
  route();
  window.scrollTo(0, 0);
  if (items.length) say("Board kept on this device. Open Portal to return.");
}
onpopstate = () => {
  if (
    !board.hidden &&
    location.pathname !== "/board" &&
    (state || items.length)
  ) {
    history.pushState({}, "", "/board");
    goHome();
  } else route();
};
onbeforeunload = (e) => {
  if (items.length || past.length || state || batch?.rows.some(r=>r.status!=="Delivered")) {
    e.preventDefault();
    e.returnValue = true;
  }
};
const snapshot = () => items.map((i) => ({ ...i }));
function commit() {
  past.push(snapshot());
  future = [];
}
function historyStep(from, to) {
  if (!requireBoardEdit()) return;
  latest.hidden = true;
  if (!from.length) return;
  to.push(snapshot());
  items = from.pop();
  sel.clear();
  paint();
}
function view() {
  if(overview && !listing){
    const bounds=boardBounds(items);
    z=Math.min(.25,bounds?.scale??.25);
    ox=boardWidth()/2-(bounds?.cx??boardWidth()/2)*z;
    oy=innerHeight/2-(bounds?.cy??innerHeight/2)*z;
  }
  world.style.transform = listing
    ? "none"
    : "translate(" + ox + "px," + oy + "px) scale(" + z + ")";
  if (window.portalIncomingLayer) {
    portalIncomingLayer.style.transform = world.style.transform;
    portalIncomingLayer.hidden = listing;
  }
  let step = 24 * z;
  while (step < 12) step *= 2;
  surface.style.backgroundSize = step + "px " + step + "px";
  surface.style.backgroundPosition =
    ox - step / 2 + "px " + (oy - step / 2) + "px";
  if (surface.dataset.paper === "Radial") {
    surface.style.backgroundSize = "100% 100%";
    surface.style.backgroundPosition = "center";
    surface.style.setProperty("--band", step + "px");
  }
  if (surface.dataset.paper === "Triangles")
    surface.style.backgroundSize =
      step +
      "px " +
      step * Math.sqrt(3) +
      "px," +
      step +
      "px " +
      step * Math.sqrt(3) +
      "px," +
      step +
      "px " +
      (step * Math.sqrt(3)) / 2 +
      "px";
  if (window.redrawPointers) redrawPointers();
  if (window.adjustRule && !straight.hidden) adjustRule();
  fit.textContent=overview?"0%":(z<.01?"<1":Math.round(z*100))+"%";
  fit.title=overview?"Whole Board · click to fit":"Fit all";
  if(window.updateViewFrame)updateViewFrame();
}
function zoom(f, at = center()) {
  if (listing) {
    listing = false;
    paint();
  }
  const [x, y] = point(at);
  const bounds = boardBounds(items);
  const limit = Math.min(0.25, bounds?.scale ?? 0.25);
  if (f <= 1 && (overview || z * f <= limit)) {
    overview=true;
    view();
    return true;
  }
  overview=false;
  z = crop(z * f, limit, 4);
  ox = at[0] - x * z;
  oy = at[1] - y * z;
  view();
}
function focusItems(group) {
  overview=false;
  listing = false;
  if (!group.length) {
    ox = oy = 0;
    z = 1;
    return paint();
  }
  const bounds = boardBounds(group);
  z = bounds.scale;
  ox = boardWidth() / 2 - bounds.cx * z;
  oy = innerHeight / 2 - bounds.cy * z;
  paint();
}
function boardBounds(group) {
  if (!group.length) return null;
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity;
  for (const i of group) {
    l = Math.min(l, i.x);
    t = Math.min(t, i.y);
    r = Math.max(r, i.x + i.w);
    b = Math.max(b, i.y + i.h);
  }
  return {
    cx: (l + r) / 2,
    cy: (t + b) / 2,
    scale: Math.min(
      (boardWidth() - 48) / Math.max(1, r - l),
      Math.max(40, innerHeight - 260) / Math.max(1, b - t),
      1,
    ),
  };
}
function fitAll() {
  focusItems(items);
}
function select(group) {
  sel = new Set(group.map((i) => i.id));
  controls();
}
function controls() {
  for (const n of world.children) {
    const yes = sel.has(+n.dataset.id);
    n.classList.toggle("selected", yes);
    const description = yes ? "Selected. Press Enter to deselect." : "Press Enter to select.";
    if (n.getAttribute("aria-description")!==description) n.setAttribute("aria-description",description);
  }
  tools.hidden = !sel.size;
  count.textContent = sel.size + " · Actions";
  undo.disabled = !past.length;
  redo.disabled = !future.length;
}
function position(n, i) {
  if (
    n._bounds &&
    i.x === n._bounds.x &&
    i.y === n._bounds.y &&
    i.w === n._bounds.w &&
    i.h === n._bounds.h
  )
    return;
  n._bounds = { x: i.x, y: i.y, w: i.w, h: i.h };
  Object.assign(n.style, {
    left: i.x + "px",
    top: i.y + "px",
    width: i.w + "px",
    height: i.h + "px",
  });
}
const bytes = (n) =>
  n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GiB" : n >= 1048576
    ? (n / 1048576).toFixed(1) + " MiB"
    : n >= 1024
      ? Math.ceil(n / 1024) + " KB"
      : n + " B";
const blob = (i) =>
  i.file || new Blob([i.text], { type: "text/plain;charset=utf-8" });
function webDestination(t) {
  if (typeof t!=="string" || !/^https?:\/\/[^/?#\\]/i.test(t) ||
      /[\s\\\p{Cc}\p{Cf}]/u.test(t) || t.split("/")[2].includes("@")) return null;
  try {
    const url=new URL(t);
    return url.username || url.password ? null : url;
  } catch { return null; }
}
function safeLink(t) { return !!webDestination(t); }
function visitLink(text) {
  const url=webDestination(text);
  if (!url) return;
  if (confirm("Open " + url.origin + " in a new tab?\n\n" + url.href))
    window.open(url.href, "_blank", "noopener,noreferrer");
}
const media = new Map();
// Lists stay plain text in saved Boards, messages, downloads and older clients.
const notePrefix=/^([ \t]*)(☐|☑|•|[-*]|\d{1,6}\.)[ \t]+/;
function listTools(a){
  const bar=document.createElement("div");
  bar.className="listTools";
  bar.setAttribute("role","group");
  bar.setAttribute("aria-label","Format list");
  a.before(bar);
  const replace=(start,end,text,from,to=from)=>{
    a.focus({preventScroll:true});
    a.setRangeText(text,start,end,"end");
    a.setSelectionRange(from,to);
    a.dispatchEvent(new Event("input",{bubbles:true}));
  };
  function format(type){
    if(a.readOnly || a.disabled)return;
    const {value,selectionStart:left,selectionEnd:right}=a;
    const start=value.slice(0,left).lastIndexOf("\n")+1;
    const stop=value.indexOf("\n",right>left && value[right-1]==="\n"?right-1:right);
    const end=stop<0?value.length:stop;
    const lines=value.slice(start,end).split("\n");
    const match=lines.map(line=>line.match(notePrefix));
    const remove=match.every(m=>m && (type===0?/^[•*-]$/.test(m[2]):type===1?m[2].endsWith("."):/[☐☑]/.test(m[2])));
    const text=lines.map((line,index)=>{
      const m=match[index],indent=m?.[1]??line.match(/^[ \t]*/)[0];
      const marker=type===0?"•":type===1?(index+1)+".":m?.[2]==="☑"?"☑":"☐";
      return indent+(remove?"":marker+" ")+line.slice(m?.[0].length??indent.length);
    }).join("\n");
    const caret=Math.max(start,left+text.length-(end-start));
    replace(start,end,text,left===right?caret:start,left===right?caret:start+text.length);
  }
  ["Bullets","Numbered list","Checklist"].forEach((name,k)=>{
    const button=btn("",()=>format(k),false,bar);
    const icon=[
      '<path d="M9 5h12M9 12h12M9 19h12"/><path stroke-width="3.5" d="M3 5h.1M3 12h.1M3 19h.1"/>',
      '<path d="M10 6h11M10 18h11M3 4l2-1v6m-2 0h4m-4 7a2 2 0 1 1 4 0l-4 4h4"/>',
      '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 4 4 6-8"/>'
    ][k];
    button.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg>';
    button.title=name;
    button.setAttribute("aria-label",name);
    button.onmousedown=e=>e.preventDefault();
  });
  a.addEventListener("keydown",e=>{
    if(e.isComposing || a.readOnly)return;
    if((e.ctrlKey||e.metaKey)&&e.shiftKey&&["Digit8","Digit7","Digit9"].includes(e.code)){
      e.preventDefault();format(["Digit8","Digit7","Digit9"].indexOf(e.code));return;
    }
    if(e.key!=="Enter"||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey)return;
    const pos=a.selectionStart,start=a.value.slice(0,pos).lastIndexOf("\n")+1;
    const line=a.value.slice(start,pos),m=line.match(notePrefix);
    if(!m)return;
    e.preventDefault();
    if(!line.slice(m[0].length).trim() && (!a.value[pos]||a.value[pos]==="\n")){
      replace(start,pos,"",start);return;
    }
    const next=m[2].endsWith(".")?(parseInt(m[2],10)+1)+".":m[2]==="☑"?"☐":m[2];
    const prefix="\n"+m[1]+next+" ";
    replace(pos,a.selectionEnd,prefix,pos+prefix.length);
  });
  return bar;
}
function notePreview(n,i,large){
  const text=large?i.text:i.text.slice(0,500);
  if(text.length>32000 || !/^[☐☑] /m.test(text)){el(n,"p",text);return}
  const group=el(n,"div");
  group.className="noteLines";
  let original=i.text,offset=0;
  for(const line of text.split("\n")){
    const index=offset;
    offset+=line.length+1;
    if(!/^[☐☑] /.test(line)){el(group,"div",line||"\u00a0");continue}
    const task=btn(line.slice(2),()=>{
      if(!items.includes(i)||i.text!==original||editing?.itemId===i.id||!requireBoardEdit())return;
      commit();
      const checked=i.text[index]==="☐";
      original=i.text=i.text.slice(0,index)+(checked?"☑":"☐")+i.text.slice(index+1);
      i.sent=false;i.delivered=[];
      if(!i.liveKey)i.from=null;
      task.setAttribute("aria-checked",String(checked));
      if(!large){
        const cached=tileNodes.get(i);
        if(cached)cached.text=i.text;
        refreshCaption(i);
      }
      paint(true);
      syncBoards();
    },false,group);
    task.className="noteTask";
    task.setAttribute("role","checkbox");
    task.setAttribute("aria-checked",String(line[0]==="☑"));
    task.setAttribute("aria-label",task.textContent.trim()||"Untitled task");
  }
}
function preview(n, i, large = false) {
  if (!i.file) {
    if (safeLink(i.text)) {
      const url = new URL(i.text);
      const card = btn("", () => visitLink(i.text), false, n);
      card.className = "webCard";
      card.title = url.href;
      card.innerHTML = glyph("Link");
      el(card, "strong", url.hostname);
      el(card, "span", large ? url.href : url.pathname + url.search + url.hash);
      return;
    }
    notePreview(n,i,large);
    return;
  }
  if (
    large &&
    (i.file.type.startsWith("text/") ||
      /\.(txt|md|csv|json|log|xml|yaml|yml|js|html|css|ts|py)$/i.test(
        i.file.name,
      ))
  ) {
    const content = el(n, "pre", "Reading…");
    content.className = "reader";
    const previewLimit = 262144;
    const copyText = btn("Copy text", () => {
      i.file.text().then(copy, () => say("Could not read this file."));
    });
    copyText.disabled = true;
    i.file.slice(0, previewLimit)
      .text()
      .then((text) => {
        content.textContent = text;
        copyText.disabled = false;
      })
      .catch(
        () =>
          (content.textContent =
            "Preview unavailable. Download the original file."),
      );
    if (i.file.size > previewLimit)
      el(n, "small", "Showing the first " + bytes(previewLimit) + ". Copy or download for the full file.");
    return;
  }
  if (large && i.file.type === "application/pdf") {
    if (!media.has(i.file)) media.set(i.file, URL.createObjectURL(i.file));
    const a = el(n, "a", "Open PDF");
    a.href = media.get(i.file);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return;
  }
  const type = i.file.type.split("/")[0];
  if (
    ["image", "video", "audio"].includes(type) &&
    i.file.type !== "image/svg+xml" &&
    (type !== "audio" || large)
  ) {
    if (!media.has(i.file)) media.set(i.file, URL.createObjectURL(i.file));
    const m = el(n, type === "image" ? "img" : type);
    if (i.ink && !i.mask)
      m.onload = () => {
        if (tileNodes.get(i)?.file!==i.file || media.get(i.file)!==m.src || m.naturalWidth * m.naturalHeight > 16000000) return;
        const c = document.createElement("canvas");
        c.width = m.naturalWidth;
        c.height = m.naturalHeight;
        c.getContext("2d").drawImage(m, 0, 0);
        i.mask = c;
      };
    m.alt = i.name;
    if (type === "image" && !i.ink && !large) m.loading = "lazy";
    if (type !== "image") m.preload = large ? "metadata" : "none";
    m.src = media.get(i.file);
    m.draggable = false;
    m.controls = large;
  } else el(n, "p", (i.file.type || "File") + " · " + bytes(i.file.size));
}
function caption(i) {
  const targets = [...peers].filter(([id])=>boardPeer(id)).map(([,p])=>p).filter(p => p.existing.has(i.id) || (!i.restored && !i.from && !i.liveKey && i.id > p.since));
  const done = targets.filter(p => unchanged(p.live?.get(i.id)?.sig,i)).length;
  const shared = i.from || (!targets.length ? "You · Private" :
    targets.some(p => p.attempts.get(i.id)?.count >= 3) ? "Interrupted · Retry" :
    done === targets.length ? "Delivered · " + done + "/" + targets.length :
    targets.some(p => p.inflight.has(i.id)) ? "Sending…" :
    targets.some(p => !p.live || p.dc?.readyState !== "open") ? "Waiting for connection" : "Queued");
  return shared + " · " + (i.assignee ? "→ " + i.assignee : i.time);
}
function refreshCaption(i) {
  const label = tileNodes.get(i)?.node.querySelector("small");
  if (label) label.textContent = caption(i);
}
const tileNodes = new WeakMap();
function paint(preserveEditor = false) {
  updateTabTitle();
  if (media.size) {
    const keep=new Set(items.map(i=>i.file));
    for (const [file,url] of media) if (!keep.has(file)) {
      URL.revokeObjectURL(url); media.delete(file);
    }
  }
  if (editing && preserveEditor !== true) editing.blur();
  surface.classList.toggle("list", listing);
  surface.classList.toggle("compact", listing && compactView);
  pattern.title = "Canvas · " + (pattern.dataset.paper === "Diamond" ? "Diagonal grid" : pattern.dataset.paper || "Dots");
  hint.hidden = hintDismissed || !!items.length || document.body.classList.contains("readOnlySpace");
  view();
  let cursor = world.firstChild;
  for (const i of items) {
    const old = tileNodes.get(i);
    const status = [listing, i.name, i.assignee, i.from, i.ink].join("\0");
    const reuse =
      old &&
      ((old.status === status && old.text === i.text && old.file === i.file) ||
        (editing && old.node.contains(editing)));
    const n = reuse ? old.node : document.createElement("article");
    if (n !== cursor && cursor?.dataset.id === String(i.id)) {
      const stale = cursor;
      cursor = cursor.nextSibling;
      stale.replaceWith(n);
    } else if (n !== cursor) world.insertBefore(n, cursor);
    else cursor = cursor.nextSibling;
    if (reuse) {
      if (!listing) position(n, i);
      continue;
    }
    tileNodes.set(i, { node: n, status, file: i.file, text: i.text });
    n.className = "card";
    n.dataset.id = i.id;
    n.tabIndex = 0;
    n.setAttribute("aria-label", i.name);
    n.setAttribute("role", "group");
    if (!listing) position(n, i);
    if (i.ink && !listing) n.classList.add("ink");
    const top = el(n, "header");
    if (listing) el(top, "b", i.name);
    if (i.file)
      btn("Download", () => download(i), false, top).title =
        "Download original";
    const menu = btn(
      "•••",
      () => {
        if (!sel.has(i.id)) select([i]);
        actions(menu.getBoundingClientRect());
      },
      false,
      top,
    );
    menu.setAttribute("aria-label", "Actions for " + i.name);
    const inside = el(n, "div");
    inside.className = "preview";
    preview(inside, i);
    el(n, "small", caption(i));
    el(n, "span", "◢").className = "handle";
    n.addEventListener("click", (e) => {
      if (
        e.target.closest(".preview") && !e.target.closest("button") &&
        e.pointerType === "touch" &&
        !i.ink &&
        !listing &&
        !panel.open
      )
        openItem(i);
    });
    n.ondblclick = (e) => {
      if (e.target.closest("button,textarea")) return;
      select([i]);
      i.file || !canModifyBoard() ? openItem(i) : edit(i);
    };
    n.onfocus = () => {
      if (!listing) {
        const r = n.getBoundingClientRect();
        if (
          r.bottom > innerHeight - 70 ||
          r.top < 80 ||
          r.left < 0 ||
          r.right > boardWidth()
        ) {
          ox = boardWidth() / 2 - (i.x + i.w / 2) * z;
          oy = innerHeight / 2 - (i.y + i.h / 2) * z;
          view();
        }
      }
    };
    n.oncontextmenu = (e) => {
      if (e.target.closest("textarea")) return;
      e.preventDefault();
      if (!sel.has(i.id)) select([i]);
      actions(e);
    };
    n.onkeydown = (e) => {
      if (e.target !== n) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle(i, e.shiftKey);
      }
    };
    if (listing)
      n.onclick = (e) => {
        if (!e.target.closest("button,textarea")) toggle(i, e.shiftKey);
      };
  }
  while (cursor) {
    const stale = cursor;
    cursor = cursor.nextSibling;
    stale.remove();
  }
  controls();
}
function toggle(i, add) {
  if (!add) sel.clear();
  if (add && sel.has(i.id)) sel.delete(i.id);
  else sel.add(i.id);
  controls();
}
function nextNoteName(used) {
  let number = used.nextNumber || 1;
  while (used.has("Note " + number)) number++;
  const name = "Note " + number;
  used.nextNumber = number + 1;
  used.add(name);
  return name;
}
function make(value, x, y, used) {
  const file = value instanceof File ? value : null,
    text = file ? "" : value;
  return {
    id: ++serial,
    x,
    y,
    w: 245,
    h: 192,
    file,
    text,
    name: file ? file.name : safeLink(text) ? "Link" : nextNoteName(used || new Set(items.map(t => t.name))),
    time: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}
function add(values, at, write = false) {
  if (!requireBoardEdit()) return;
  pulse(document.querySelector(".left svg"));
  if (editing) editing.blur();
  if (!values.length) return;
  panel.close();
  enter();
  commit();
  const [x, y] = point(at || last || center()),
    cols = Math.max(1, Math.floor((boardWidth() - 32) / (265 * z)));
  const used = values.some(v=>typeof v==="string") ? new Set(items.map(t => t.name)) : null;
  const group = values.map((v, k) =>
    make(v, x - 122 + (k % cols) * 265, y - 96 + Math.floor(k / cols) * 212, used),
  );
  if (!at && items.length) {
    const left=group[0].x, top=group[0].y;
    const width=Math.min(group.length,cols)*265-20, height=Math.ceil(group.length/cols)*212-20;
    const occupied=items.filter(i=>!i.ink);
    const free=([dx,dy])=>!occupied.some(i=>
      left+dx<i.x+i.w+16 && left+dx+width+16>i.x &&
      top+dy<i.y+i.h+16 && top+dy+height+16>i.y);
    const visible=([dx,dy])=>(left+dx)*z+ox>=8 && (left+dx+width)*z+ox<=boardWidth()-8 &&
      (top+dy)*z+oy>=96 && (top+dy+height)*z+oy<=innerHeight-90;
    const options=[[width+20,0],[-width-20,0],[0,height+20],[0,-height-20]];
    if(!free([0,0])){
      const [dx,dy]=options.find(p=>visible(p)&&free(p)) ||
        options.slice(2).find(free) ||
        [0,occupied.reduce((bottom,i)=>i.x<left+width+16 && i.x+i.w+16>left ?
          Math.max(bottom,i.y+i.h+20) : bottom,top)-top];
      for(const item of group){item.x+=dx;item.y+=dy;}
    }
  }
  items = items.concat(group);
  if (!write) syncBoards();
  select(group);
  paint();
  if (listing) world.lastChild.scrollIntoView({ block: "center" });
  else if (
    !at &&
    group.some(
      (i) =>
        i.x * z + ox < 0 ||
        (i.x + i.w) * z + ox > boardWidth() ||
        i.y * z + oy < 90 ||
        (i.y + i.h) * z + oy > innerHeight - 90,
    )
  )
    focusItems(group);
  world.lastChild.classList.add("fresh");
  if (write) edit(group[0], true);
}
function edit(i, fresh = false) {
  if (!requireBoardEdit()) return;
  panel.close();
  if(!items.includes(i))return;
  // A receipt can precede the next animation frame. Render before opening the editor.
  if(!world.querySelector('[data-id="' + i.id + '"]'))paint();
  const n=world.querySelector('[data-id="' + i.id + '"]');
  if(!n || !n.querySelector(".preview"))return;
  n.querySelector(".preview").remove();
  const a = el(n, "textarea");
  a.value = i.text;
  const originalText=i.text;
  a.placeholder = "Write a note…";
  a.setAttribute("aria-label", "Edit note");
  n.querySelector("small").before(a);
  const bar=listTools(a);
  const header=n.querySelector("header");
  header.hidden=true;
  n.classList.add("writingNote");
  const done=btn("Done",()=>{a.focus();a.blur()},false,bar);
  done.onmousedown=e=>e.preventDefault();
  editing = a;
  a.itemId = i.id;
  a.focus();
  a.onkeydown = (e) => {
    if(e.isComposing)return;
    if (e.key === "Escape") {
      a.value = i.text;
      a.blur();
    }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) a.blur();
  };
  bar.onfocusout=e=>{
    if(e.relatedTarget!==a && !bar.contains(e.relatedTarget))finishNote();
  };
  a.onblur=e=>{if(!bar.contains(e.relatedTarget))finishNote()};
  function finishNote(){
    if(editing!==a)return;
    editing=null;
    bar.remove();
    header.hidden=false;
    n.classList.remove("writingNote");
    const cached=tileNodes.get(i);
    const conflicting=i.text!==originalText || !items.includes(i) || !canModifyBoard();
    if(conflicting && a.value!==i.text && a.value!==originalText){
      portalWorkspaces.recoverDraft(i,a.value).then(saved=>say(saved
        ? "Note changed · your draft is in Recent boards"
        : "Draft in Recent boards for this tab only · export before closing"));
    }
    if (!conflicting && i.text !== a.value) {
      if (!fresh) commit();
      i.text = a.value;
      i.sent = false;
      i.delivered = [];
      if (!i.liveKey) i.from = null;
      n.querySelector("small").textContent = caption(i);
    }
    syncBoards();
    const div = document.createElement("div");
    div.className = "preview";
    preview(div, i);
    a.replaceWith(div);
    n.querySelector("small").before(div);
    window.portalLocalChange?.();
    if(conflicting) queueMicrotask(()=>paint(true));
    else if(cached)cached.text=i.text;
    controls();
  };
}
function remove() {
  if (!requireBoardEdit()) return;
  latest.hidden = true;
  commit();
  const removed=past.at(-1).filter(i=>sel.has(i.id));
  items = items.filter((i) => !sel.has(i.id));
  sel.clear();
  paint();
  syncBoards();
  const checkpoint = past.at(-1), generation = version;
  say(removed.length===1 ? "Item removed" : removed.length+" items removed");
  const restore=btn("Undo",()=>{
    if (generation!==version || !past.includes(checkpoint) || !requireBoardEdit()) return;
    const ids=new Set(items.map(i=>i.id));
    const missing=removed.filter(i=>!ids.has(i.id));
    if(!missing.length) return;
    commit();
    items=items.concat(missing.map(i=>({...i})));
    paint();select(missing);syncBoards();
    say("Restored");
  },false,notice);
  restore.setAttribute("aria-label","Undo removal");
}
function arrangeSelection() {
  if (!requireBoardEdit() || sel.size<2) return;
  const group=chosen();
  const out=sheet("Arrange selection");
  function arrange(axis, mode) {
    if (!requireBoardEdit()) return;
    if (!group.every(i=>items.includes(i))) {
      panel.close(); say("Selection changed · select again"); return;
    }
    const size=axis==="x"?"w":"h";
    const sorted=group.slice().sort((a,b)=>a[axis]-b[axis]);
    const start=sorted[0][axis], end=Math.max(...group.map(i=>i[axis]+i[size]));
    const gap=Math.max(0,(end-start-group.reduce((sum,i)=>sum+i[size],0))/(group.length-1));
    let next=start;
    commit();
    for (const i of sorted) {
      i[axis]=mode==="space" ? next : start+(end-start-i[size])*mode;
      next+=i[size]+gap;
    }
    panel.close(); paint(); syncBoards();
  }
  for (const [axis,title,labels] of [["x","Horizontal",["Left","Center","Right"]],["y","Vertical",["Top","Middle","Bottom"]]]) {
    el(out,"h3",title);
    const row=el(out,"div");
    row.className="alignmentRow";
    labels.forEach((label,i)=>btn(label,()=>arrange(axis,i/2),false,row));
    if(group.length>=3) btn("Equal "+title.toLowerCase()+" spacing",()=>arrange(axis,"space"));
  }
}
// Compact each axis independently. Never reorder the Board's item/stack array.
function spatialRanks(entries,coordinate,tolerance=0) {
  const sorted=[...entries].sort((a,b)=>coordinate(a)-coordinate(b));
  const ranks=new Map();
  let anchor=-Infinity,rank=-1;
  for(const entry of sorted){
    const value=coordinate(entry);
    if(value-anchor>tolerance){anchor=value;rank++}
    ranks.set(entry,rank);
  }
  return ranks;
}
function tidy() {
  if (!requireBoardEdit()) return;
  const g=(sel.size?chosen():items).filter(i=>!i.ink);
  if(!g.length){panel.close();say("Add files or notes to tidy. Drawings stay in place.");return}
  const x=i=>i.x+i.w/2,y=i=>i.y+i.h/2;
  const w=Math.max(...g.map(i=>i.w))+20,h=Math.max(...g.map(i=>i.h))+20;
  const cols=spatialRanks(g,x,Math.min(18,w/10)),rows=spatialRanks(g,y,Math.min(18,h/10));
  const slots=new Map();
  // Resolve stacked tiles in reading order, without mutating their stacking order.
  const next=new Map();
  for(const i of [...g].sort((a,b)=>rows.get(a)-rows.get(b)||x(a)-x(b))){
    const row=rows.get(i);
    const col=Math.max(cols.get(i),next.get(row)??0);
    next.set(row,col+1);
    slots.set(i,{x:col*w,y:row*h});
  }
  const bounds=boardBounds(g);
  const dx=bounds.cx-Math.max(...g.map(i=>slots.get(i).x))/2;
  const dy=bounds.cy-Math.max(...g.map(i=>slots.get(i).y))/2;
  commit();
  for(const [i,pos] of slots){
    i.x=pos.x+dx-i.w/2;
    i.y=pos.y+dy-i.h/2;
  }
  panel.close();
  focusItems(g);
  syncBoards();
}
function renameTile(i) {
  if (!requireBoardEdit()) return;
  sheet("Rename");
  const name = field("Name", i.name);
  name.maxLength = 200;
  const apply = () => {
    const value = name.value.trim();
    if (!value) return name.focus();
    if (value !== i.name) { commit(); i.name = value; paint(); syncBoards(); }
    panel.close();
  };
  btn("Apply", apply, true);
  name.onkeydown = e => { if (e.key === "Enter") apply(); };
  name.select();
}
function assignTiles(group) {
  if (!requireBoardEdit()) return;
  sheet("Assign");
  const name = field("Assignee", group.length === 1 ? group[0].assignee || "" : "");
  if (state?.id) btn("Me", () => { name.value = device(state.id); });
  for (const id of peers.keys()) btn(device(id), () => { name.value = device(id); });
  btn("Apply", () => {
    commit();
    group.forEach(i => { i.assignee = name.value.trim(); });
    panel.close(); paint();
  }, true);
}
function duplicateTiles(group) {
  if (!requireBoardEdit()) return;
  commit();
  const copies = group.map(t => ({
    ...t, id: ++serial, x: t.x + 32, y: t.y + 32, liveKey: null, livePeer: null,
    source: null, reference: null, from: null, restored: false, sent: false,
    delivered: [], name: t.name + " copy",
  }));
  items.push(...copies);
  panel.close(); paint(); select(copies); syncBoards();
}
function copyTileFile(i) {
  copiedFile = i.file;
  panel.close();
  say("File copied · Choose Paste on this Board");
}
function copyTile(i) {
  if (i.file) return copyTileFile(i);
  copiedFile = null; panel.close(); copy(i.text);
}
let batch = null;
const queueButton = btn("", quickSend, false, board);
queueButton.id="queueButton";
queueButton.hidden=true;
function updateQueue(job) {
  if (batch!==job) return;
  const count=job?.rows.length || 0;
  queueButton.hidden=!count;
  if (!count) return;
  const done=job.running ? job.delivered : job.rows.filter(r=>r.status==="Delivered").length;
  const label=job.running ? "Sending "+done+"/"+count :
    done===count ? "Delivered "+done : job.id ? (count-done)+" unconfirmed" : count+" staged";
  queueButton.textContent=label;
  queueButton.title="Quick Send · "+label;
  queueButton.setAttribute("aria-label",queueButton.title);
}
function compactLimit(peer) {
  return peer.compact ? peer.pipeline ? (peer.relay ? 262144 : 32768) : 10500 : -1;
}
async function deliverBatch(job,peer,generation) {
  const rows=job.rows;
  const active=()=>!spaceExpired() && !job.cancel && !job.controller.signal.aborted && generation===version && peers.get(job.id)===peer && peer.live && peer.dc?.readyState==="open";
  async function deliver(index) {
    const row=rows[index];
    row.status="Sending";
    try {
      const i=make(row.text??row.file,index%3*260,Math.floor(index/3)*210);
      if(!i.file)i.name=safeLink(i.text)?"Link":"Message";
      await sendToPerson(i,job.id,row,job.controller.signal);
      if(!active() || batch!==job)throw Error("Confirmation interrupted");
      row.status="Delivered";
      row.verified=row.file.size;
      job.delivered++;
    } catch { row.status="Unconfirmed"; }
  }
  // Compact messages have individual receipts. A stream owns the channel until its final block.
  let index=0;
  while(index<rows.length && active()) {
    const group=[];
    while(index<rows.length && group.length<4) {
      if(rows[index].status==="Delivered"){index++;continue;}
      const compact=rows[index].file.size<=compactLimit(peer);
      if(!compact && group.length) break;
      group.push(deliver(index++));
      if(!compact) break;
    }
    await Promise.all(group);
    updateQueue(job);
  }
  for(;index<rows.length;index++) if(rows[index].status!=="Delivered")
    rows[index].status=job.cancel?"Cancelled":"Interrupted";
}
function offerDeviceShare(out,data) {
  if(!navigator.share || (data.files && !navigator.canShare) || (navigator.canShare && !navigator.canShare(data)))return;
  const button=btn("Share via device",async()=>{
    button.disabled=true;
    try { await navigator.share(data); }
    catch(e) {
      if(e.name!=="AbortError" && button.isConnected) {
        const warning=el(out,"small","Device sharing failed. Try fewer files or use Quick Send.");
        warning.setAttribute("role","alert");
      }
    }finally{button.disabled=false}
  },false,out);
}
function deliveredBatch(job){
  return !!job?.id && !job.running && job.rows.length>0 && job.rows.every(row=>row.status==="Delivered");
}
function stagePrivate(values) {
  if (!values.length) return;
  if(deliveredBatch(batch))batch=null;
  if (batch?.id) {
    quickSend();
    say("Finish or clear Quick Send, then add the new items again.");
    return;
  }
  const job=batch??={rows:[],running:false};
  job.skipped=0;
  for(const value of values){
    if(!(value instanceof File) && !(typeof value==="string" && value.trim())){
      job.skipped++;
      continue;
    }
    const text=typeof value==="string"?value:undefined;
    const file=text===undefined?value:new File([text],safeLink(text)?"Link.txt":"Note.txt",{type:"text/plain"});
    job.rows.push({file,text,key:crypto.randomUUID(),status:"Staged",verified:0});
  }
  quickSend();
}
function composePrivate(reply){
  const out=sheet(reply?"Reply to "+reply.name:"Text or link");
  const input=el(out,"textarea");
  input.placeholder="Paste a link or write a message";
  input.setAttribute("aria-label","Text or link");
  listTools(input);
  const status=el(out,"small",reply?"Only "+reply.name+" receives this reply.":"Staged locally until you choose a recipient.");
  status.setAttribute("role","status");
  const key=crypto.randomUUID();
  const send=btn(reply?"Send to "+reply.name:"Add to Quick Send",async()=>{
    if(!input.value.trim())return input.focus();
    if(!reply)return stagePrivate([input.value]);
    const {id,session,name}=reply;
    const peer=peers.get(id);
    if(!peer || peer.session!==session || device(id)!==name || peer.dc?.readyState!=="open"){
      status.textContent="Connection changed. Copy your draft before reconnecting.";return;
    }
    send.disabled=true;input.readOnly=true;
    status.textContent="Waiting for receipt…";
    try{
      const note=make(input.value,0,0);
      note.name=safeLink(note.text)?"Link":"Message";
      await sendToPerson(note,id,{key,file:new Blob([input.value]),verified:0});
      if(send.isConnected && panel.open){panel.close();say("Receipt confirmed · "+name)}
    }catch{
      status.textContent="Receipt unconfirmed. Retry the same message or copy your draft.";
      send.disabled=false;
    }
  },true);
  input.focus();
}
const replyPeers=new WeakMap();
function revealReceived(i){
  clearTimeout(latest.hideTimer);
  const previous={z,ox,oy,listing,overview,selection:[...sel],space:version};
  select([i]);
  focusItems([i]);
  latest.hidden=false;
  latest.removeAttribute("aria-label");
  latest.textContent="Back to my view";
  latest.onclick=()=>{
    latest.hidden=true;
    if(previous.space!==version)return;
    ({z,ox,oy,listing,overview}=previous);
    select(items.filter(item=>previous.selection.includes(item.id)));
    paint();
  };
}
function receivedItems(current){
  const entries=items.filter(i=>i.receivedCopy&&!i.ink).reverse();
  const i=entries.includes(current)?current:entries[0];
  const out=sheet("Received");
  out.className="pickupPanel";
  if(!i){el(out,"p","Received files, notes and links appear here.");return}
  const reply=replyPeers.get(i);
  el(out,"small",(i.from||"Saved copy")+" · "+(i.direct?"Direct":"Board")+" · "+i.time);
  el(out,"strong",i.name);
  el(out,"small",bytes(blob(i).size)+" · Complete copy on this device");
  preview(out,i,true);
  if(i.file)btn("Download original",()=>{download(i);say("Download requested")},true);
  else btn("Copy text",()=>copy(i.text),true);
  if(reply && peers.get(reply.id)?.session===reply.session)
    btn("Reply with text or link",()=>composePrivate(reply));
  btn("Show on Board",()=>{panel.close();if(items.includes(i))revealReceived(i)});
  if(i.direct)btn("Add to Board",()=>{
    sheet("Copy to a new private Board?");
    el(bodyPanel,"strong",i.name+" · "+bytes(blob(i).size));
    el(bodyPanel,"p","Only this item will be copied. The new Board is just for you. Your current Board stays in this browser.");
    if(state)el(bodyPanel,"p",state.resume && !state.users.slice(1).some(id=>["Owner","Edit"].includes(state.roles[id]))
      ? "This ends the current Space for everyone. Other devices keep copies they already received."
      : "You will leave this Space. No one joins the new Board.");
    const room=state?.id;
    btn("Create private Board",()=>{
      if(batch?.running)return say("Wait for Quick Send to finish first.");
      if(room!==state?.id || !items.includes(i))return receivedItems();
      const value=i.file??i.text;
      changeWorkspace(null,()=>add([value]));
    },true);
    btn("Back to Received",()=>receivedItems(i));
  });
  if(entries.length>1){
    el(out,"h3","Other received items");
    for(const item of entries)if(item!==i)btn(item.name+" · "+item.time,()=>receivedItems(item));
  }
}
function quickSend(focusRow) {
  const out = sheet("Quick Send");
  out.className = "quickPanel";
  const job = batch ??= {rows:[], running:false};
  updateQueue(job);
  queueMicrotask(()=>{
    if(!panel.open || !out.classList.contains("quickPanel") || !list.isConnected)return;
    const next=Number.isInteger(focusRow) && list.children[Math.min(focusRow,list.children.length-1)]?.querySelector("button");
    if(next)next.focus();
    else out.querySelector("button.primary:not(:disabled),button:not(:disabled)")?.focus({preventScroll:true});
  });
  const total = job.rows.reduce((n,r)=>n+r.file.size,0);
  const complete = job.rows.filter(r=>r.status==="Delivered").length;
  if(job.skipped)el(out,"small",job.skipped+(job.skipped===1?" item skipped":" items skipped")+" · Choose a file or enter non-empty text.").setAttribute("role","alert");
  if(job.rows.length){
    const folders=new Set(job.rows.map(r=>r.file.webkitRelativePath?.split("/")[0]).filter(Boolean));
    if(folders.size)el(out,"small",folders.size+(folders.size===1?" top-level folder":" top-level folders")+" · Files arrive individually. Empty folders are omitted.");
    el(out,"strong",job.rows.length+(job.rows.length===1?" item":" items")+" · "+bytes(total)).setAttribute("role","status");
    if(complete!==job.rows.length)el(out,"small","Private queue · Cleared when this tab closes or reloads.");
  }
  function stage(files) {
    if (batch!==job || job.id || !files.length) return;
    if(panel.open && bodyPanel.classList.contains("quickPanel")) stagePrivate([...files]);
  }
  if (!job.id) {
    const drop=el(out,"div"); drop.className="sendDrop";
    if(job.rows.length)drop.classList.add("compactDrop");
    drop.innerHTML=glyph("Import");
    el(drop,"strong",job.rows.length?"Add more files":matchMedia("(pointer:coarse)").matches?"Choose what to send":"Drop files here");
    el(drop,"small","Only the recipient you choose gets these files.");
    drop.ondragover=e=>{if(!e.dataTransfer.types.includes("Files"))return;e.preventDefault();e.stopPropagation();drop.classList.add("over")};
    drop.ondragleave=e=>{if(!drop.contains(e.relatedTarget)) drop.classList.remove("over")};
    drop.ondrop=e=>{if(!e.dataTransfer.files.length)return;
      e.preventDefault();e.stopPropagation();drop.classList.remove("over");
      if([...e.dataTransfer.items].some(i=>i.webkitGetAsEntry?.()?.isDirectory)) return say("Use Choose folder to include folder contents.");
      stage(e.dataTransfer.files);
    };
  }
  const list = el(out,"div");
  list.className = "queueList";
  list.setAttribute("role","list");
  list.setAttribute("aria-label","Transfer queue");
  for (const row of job.rows) {
    const line = el(list,"div");
    line.setAttribute("role","listitem");
    line.insertAdjacentHTML("afterbegin",glyph(row.text===undefined?"File":safeLink(row.text)?"Link":"Write"));
    const meta=el(line,"span");
    const label=row.text?.slice(0,90) || row.file.webkitRelativePath || row.file.name;
    const title=el(meta,"b",label.length>64?label.slice(0,38)+"…"+label.slice(-24):label);
    title.dir="auto";title.title=label;title.setAttribute("aria-label",label);
    el(meta,"small",(row.text===undefined?"File":safeLink(row.text)?"Link":"Note")+" · "+bytes(row.file.size)+" · "+row.status);
    if(!job.id){
      const remove=btn("×",()=>{const index=job.rows.indexOf(row);if(index<0)return;job.rows.splice(index,1);quickSend(index)},false,line);
      remove.setAttribute("aria-label",remove.title="Remove "+(row.file.webkitRelativePath || row.file.name));
    }
  }
  if (!job.id) {
    function pick(folder) {
      const input = document.createElement("input");
      input.type="file"; input.multiple=true;
      if (folder) input.webkitdirectory=true;
      input.onchange=()=>stage(input.files);
      input.click();
    }
    const picks=el(out.querySelector(".sendDrop"),"div");
    picks.className="pickActions";
    btn("Choose files",()=>pick(false),!job.rows.length,picks);
    btn("Text or link",()=>composePrivate(),false,picks);
    if ("webkitdirectory" in document.createElement("input")) btn("Choose folder",()=>pick(true),false,picks);
    else el(out,"small","This browser cannot select folders. Choose individual files instead.");
  }
  if (!job.rows.length) return;
  if (job.running) {
    const meter = el(out,"progress"); meter.setAttribute("aria-label","Verified bytes"); meter.max=total||1;
    el(out,"strong","Sending to "+job.name+" · Keep both devices open");
    const info = el(out,"small");
    const guidance=el(out,"small");
    guidance.setAttribute("role","status");
    let lastProgress=performance.now(),previousBytes=-1;
    const update=()=>{
      if (!panel.open || !meter.isConnected || !job.running || job.cancel) return;
      const n=job.rows.reduce((sum,r)=>sum+r.verified,0);
      job.rows.forEach((row,index)=>{
        const line=list.children[index];
        const text=row.status==="Sending" ? bytes(row.verified)+" / "+bytes(row.file.size)+" verified" : bytes(row.file.size)+" · "+row.status;
        const label=line.querySelector("small");
        if(label.textContent!==text) label.textContent=text;
      });
      const speed=(n-job.startBytes)*1000/Math.max(1,performance.now()-job.start);
      meter.value=n;
      if(previousBytes!==n){
        previousBytes=n;lastProgress=performance.now();guidance.textContent="";
      }else if(!guidance.textContent && performance.now()-lastProgress>3500){
        guidance.textContent="Waiting for the receiver to verify the original. Keep both tabs awake. If disconnected, check Received before retrying.";
      }
      info.textContent=device(job.id)+" · "+bytes(n)+" / "+bytes(total)+" verified"+(speed>0 && !guidance.textContent && performance.now()-job.start>2500 ? " · "+bytes(speed)+"/s · ~"+Math.ceil((total-n)/speed)+"s left":"");
      setTimeout(update,300);
    };
    update();
    const cancel=btn("Cancel remaining",()=>{
      cancel.disabled=true;
      job.cancel=true;
      job.controller?.abort();
      info.textContent="Cancelling · already delivered files cannot be recalled";
    });
    return;
  }
  if(!job.id && peers.size)el(out,"small","Only the selected recipient gets this batch. Sending does not change Board access.");
  if (!job.id) offerDeviceShare(out,job.rows.length===1&&job.rows[0].text!==undefined?{text:job.rows[0].text}:{files:job.rows.map(r=>r.file)});
  if (!job.id && (!peers.size || managesSpace())) {
    if(!peers.size)el(out,"p","Connect a device for a private copy. Approving it here gives no Board access.");
    const pair=el(out,"div");pair.className="pickActions";
    if(!state || managesSpace())btn("Connect a device",()=>{
      if(state?.pending)return say("Resolve the current Board request in Invite first.");
      job.pairing=true;
      if(state && !state.transferOnly){
        sheet("Connect a device");
        el(bodyPanel,"p","A transfer-only code replaces the current Board invitation. Existing members keep their access.");
        btn("Create transfer code",()=>{sheet("Invite");post({invite:true,transferOnly:true})},true);
        btn("Back to queue",()=>{job.pairing=false;quickSend()});
      }else sharing();
    },true,pair);
    if(!peers.size)btn("Join a Space",()=>{job.pairing=true;joinRoom()},false,pair);
  }
  if(job.id && job.peer!==peers.get(job.id) && complete!==job.rows.length) {
    el(out,"p","Recipient disconnected. Check what arrived before sending again.");
    btn("Restage unconfirmed files",()=>{
      batch={rows:job.rows.filter(r=>r.status!=="Delivered").map(({file,key,text})=>({file,key,text,verified:0,status:"Staged"})),running:false};
      quickSend();
    });
  }
  if (job.id && complete<job.rows.length)el(out,"small","Check Received before retrying. Unconfirmed items restart from the beginning.");
  if (job.id) el(out,"p",complete+" of "+job.rows.length+" delivered to "+job.name);
  if(deliveredBatch(job))btn("Send something else",()=>{batch=null;updateQueue(null);quickSend()},true);
  const generation=version;
  for (const [id,p] of peers) {
    if (job.id && (job.id!==id || job.peer!==p || complete===job.rows.length)) continue;
    const name=device(id);
    if(!job.id)el(out,"small",name+" · "+(boardPeer(id)?"Existing Board access stays in place":"Transfer only · No Board access"));
    const send=btn((job.id?"Retry remaining for ":"Send to ")+name,async()=>{
      if (job.running || batch!==job) return;
      if (generation!==version || peers.get(id)!==p || device(id)!==name) {
        quickSend(); return say("People changed. Check the recipient again.");
      }
      if (!p.live || p.dc?.readyState!=="open" || p.sending) return say("Device busy or connecting. Try again.");
      for (const row of job.rows) if(row.status!=="Delivered") row.verified=0;
      Object.assign(job,{id,name,peer:p,delivered:complete,controller:new AbortController(),running:true,cancel:false,start:performance.now(),startBytes:job.rows.reduce((n,r)=>n+r.verified,0)});
      quickSend();
      await deliverBatch(job,p,generation);
      job.running=false;
      updateQueue(job);
      if (panel.open && bodyPanel.classList.contains("quickPanel")) quickSend();
      say(job.rows.filter(r=>r.status==="Delivered").length+" of "+job.rows.length+" delivered");
    },true);
    if(!p.live || p.dc?.readyState!=="open"){
      send.disabled=true;
      send.textContent="Connecting to "+name+"…";
    }
  }
  const clear=btn(complete===job.rows.length?"Done":"Clear queue",()=>{
    batch=null;updateQueue(null);panel.close();
    if(complete!==job.rows.length){
      say("Queue cleared");
      const undo=btn("Undo",()=>{
        if(!undo.isConnected || batch?.rows.length)return;
        batch=job;notice.replaceChildren();notice.hidden=true;quickSend();
      },false,notice);
      undo.setAttribute("aria-label","Undo clear queue");
      setTimeout(()=>undo.remove(),4500);
    }
  });
  clear.className="clearQuick";
}
async function sendToPerson(i, id, row, signal) {
  const p = peers.get(id);
  if (!p?.live || p.dc?.readyState !== "open" || p.sending) throw Error("Person is busy or disconnected");
  const layout = {key:row?.key || crypto.randomUUID(), name:i.name, x:i.x, y:i.y, w:i.w, h:i.h, ink:!!i.ink};
  const b = blob(i);
  if (b.size <= compactLimit(p)) await sendCompact(p, b, layout, signal);
  else {
    p.sending = true;
    try { await transfer(p, b, version, layout, row, signal); }
    catch (error) { if (p.dc?.readyState==="open") p.dc.send(JSON.stringify({stop:true})); throw error; }
    finally { p.sending = false; syncBoards(); }
  }
}
function sendTile(i) {
  const out = sheet("Send " + i.name);
  const available = [...peers].filter(([,p]) => p.live && p.dc?.readyState === "open");
  if (available.length) {
    el(out, "small", "Choose a recipient in this space.");
    const status = el(out, "p");
    status.setAttribute("role", "status");
    for (const [id,peer] of available) {
      const name=device(id);
      btn(name, async () => {
        if(peers.get(id)!==peer || device(id)!==name){
          sendTile(i);
          say("People changed. Check the recipient again.");
          return;
        }
        const buttons = [...out.querySelectorAll("button")];
        buttons.forEach(b => b.disabled = true);
        status.textContent = "Sending…";
        try {
          await sendToPerson(i, id);
          if(status.isConnected)panel.close();
          say("Sent to " + name);
        } catch {
          status.textContent = "Could not send. Check the connection and retry.";
          buttons.forEach(b => b.disabled = false);
        }
      }, false, out);
    }
  } else el(out, "p", "No connected people in this space.");
  const data = i.file ? {files:[i.file]} : {text:i.text};
  offerDeviceShare(out,data);
}
// Summarize only the selected note, on request. Never send it to a remote fallback.
function offerSummary(out,item){
  if(item.file || !item.text?.trim() || item.text.length<160 || !window.Summarizer?.availability)return;
  const source=item.text;
  const options={type:"key-points",format:"plain-text",length:"short"};
  let availability;
  const action=btn("Summarize on this device",()=>{
    if(!items.includes(item) || item.text!==source)return say("Reopen the updated note first.");
    const area=sheet("Note summary");
    area.className="noteSummary";
    const status=el(area,"p","Only this note goes to your browser’s on-device AI. Check the result before using it.");
    status.setAttribute("role","status");
    const setup=availability!=="available";
    if(setup)el(area,"small","Your browser needs a local model. The download can be several gigabytes and uses device storage. Summarizing does not send the note to a server.");
    const meter=el(area,"progress");
    meter.hidden=true;
    meter.max=1;
    meter.setAttribute("aria-label","Model download");
    const run=btn(setup?"Download model and summarize":"Create summary",async()=>{
      if(!items.includes(item) || item.text!==source)return say("Reopen the updated note first.");
      run.disabled=true;
      cancel.hidden=false;
      const controller=new AbortController();
      const stop=()=>controller.abort();
      panel.addEventListener("close",stop,{once:true});
      const current=()=>run.isConnected && panel.open && !controller.signal.aborted;
      let model;
      try{
        status.textContent=setup?"Preparing local model…":"Summarizing on this device…";
        model=await window.Summarizer.create({...options,signal:controller.signal,monitor(monitor){
          monitor.addEventListener("downloadprogress",event=>{
            if(!current())return;
            meter.hidden=false;
            meter.value=event.loaded;
            status.textContent="Preparing local model · "+Math.round(100*event.loaded)+"%";
          });
        }});
        if(!current())return;
        if(!items.includes(item) || item.text!==source){
          status.textContent="The note changed. Reopen it before summarizing.";
          run.remove();
          return;
        }
        meter.hidden=true;
        status.textContent="Summarizing on this device…";
        const text=await model.summarize(source,{signal:controller.signal});
        if(!current())return;
        if(!text.trim())throw Error();
        if(!items.includes(item) || item.text!==source){
          status.textContent="The original changed. Reopen the note to summarize it again.";
          run.remove();
          return;
        }
        status.textContent="AI summary · Check against the original.";
        run.remove();
        el(area,"p",text).style.whiteSpace="pre-wrap";
        btn("Copy summary",()=>copy(text),true);
        btn("View original",()=>items.includes(item)?openItem(item):panel.close());
      }catch{
        if(current()){
          status.textContent=setup && !model?"Model setup didn’t finish. Check your connection and device storage.":"This browser couldn’t summarize the note. Try shorter text or check the language.";
          run.disabled=false;
        }
      }finally{
        cancel.hidden=true;
        meter.hidden=true;
        panel.removeEventListener("close",stop);
        model?.destroy?.();
      }
    },true);
    const cancel=btn("Cancel summary",()=>panel.close());
    cancel.hidden=true;
  },false,out);
  action.hidden=true;
  window.Summarizer.availability(options).then(status=>{
    if(["available","downloadable","downloading"].includes(status) && action.isConnected){
      availability=status;
      action.hidden=false;
    }
  }).catch(()=>{});
}

function openItem(i) {
  const out = sheet(i.name);
  preview(out, i, true);
  for (const [id,p] of peers) if (p.attempts.get(i.id)?.count >= 3)
    btn("Retry for " + device(id), () => {
      p.attempts.delete(i.id); panel.close(); syncBoards();
    });
  const verified=[...peers].filter(([,p])=>unchanged(p.live?.get(i.id)?.sig,i)).map(([id])=>device(id));
  if (verified.length) el(out, "p", "Receipt confirmed · " + verified.join(", "));

  if (canModifyBoard()) {
    const manage = el(out, "div"); manage.className = "tileViewerManage";
    btn("Rename", () => renameTile(i), false, manage);
    btn("Assign", () => assignTiles([i]), false, manage);
    if (!i.file) btn("Edit", () => edit(i), false, manage);
  }
  const share = el(out, "div"); share.className = "tileViewerShare";
  btn(i.file ? "Copy file" : "Copy text", () => copyTile(i), false, share);
  btn("Send", () => sendTile(i), false, share);
  btn("Download", () => download(i), false, share);
  offerSummary(out,i);
  itemDiscussion(i);
}
let copiedFile;
function actions(anchor) {
  const group = chosen(), i = group[0];
  if (!i) return;
  sheet(group.length === 1 ? i.name : group.length + " items");
  panel.classList.add("tileActions");
  function section(label) {
    const row = el(bodyPanel, "div");
    row.className = "tileActionGroup";
    row.setAttribute("role", "group"); row.setAttribute("aria-label", label);
    return row;
  }
  const addAction = (row, label, fn) => btn(label, fn, false, row);
  if (group.length === 1) {
    const view = section("View");
    addAction(view, "Open", () => openItem(i));
    if (!i.file && canModifyBoard()) addAction(view, "Edit", () => edit(i));
  }
  if (canModifyBoard()) {
    const organize = section("Organize");
    if (group.length === 1) addAction(organize, "Rename", () => renameTile(i));
    addAction(organize, "Assign", () => assignTiles(group));
    if (group.length > 1) {
      addAction(organize, "Arrange", arrangeSelection);
      addAction(organize, "Tidy selection", tidy);
    }
  }
  if(group.some(i=>!i.file&&i.text?.trim()))addAction(section("Notes"),"Board assistant",boardAssistant);
  const share = section("Copy and export");
  addAction(share,"Folder",()=>fileLocally(group));
  if (group.length === 1) {
    addAction(share, "Copy", () => copyTile(i));
    if (canModifyBoard()) addAction(share, "Duplicate", () => duplicateTiles(group));
    addAction(share, "Send", () => sendTile(i));
    addAction(share, "Download", () => download(i));
    itemDiscussion(i);
  } else {
    if (canModifyBoard()) addAction(share, "Duplicate", () => duplicateTiles(group));
    addAction(share, "Export", exportsPanel);
  }
  if (canModifyBoard()) {
    const danger = section("Remove");
    const del = addAction(danger, "Delete", () => { panel.close(); remove(); });
    del.className = "tileDelete";
  }
  popup(anchor);
}
function popup(anchor) {
  panel.classList.add("dropdown", "context");
  icons(bodyPanel);
  const r = panel.getBoundingClientRect();
  panel.style.setProperty(
    "--px",
    crop(
      anchor?.clientX ?? anchor?.left ?? (boardWidth() - r.width) / 2,
      8,
      boardWidth() - r.width - 8,
    ) + "px",
  );
  panel.style.setProperty(
    "--py",
    crop(
      anchor?.clientY ?? anchor?.bottom ?? (innerHeight - r.height) / 2,
      8,
      innerHeight - r.height - 8,
    ) + "px",
  );
}
function startChoice() {
  sheet("Open Portal");
  panel.classList.add("choice");
  const returning=!!(items.length || state || boardTitle.value.trim().toLowerCase()!=="my space");
  function entry(title,icon,fn,hint,primary=false){
    const button=btn(title,fn,primary);
    button.insertAdjacentHTML("afterbegin",glyph(icon));
    if(hint) el(button,"small",hint).setAttribute("aria-hidden","true");
    return button;
  }
  entry(returning?"Resume":"Create",returning?"Dashboard":"Create",enter,
    returning?boardTitle.value:"Start a Space",true);
  entry("Join","Join",()=>joinRoom(),"Use an invitation");
  if(returning)
    entry("New Space","Create",()=>departure("Start a new Space?","New Space",()=>changeWorkspace())).className="wideEntry";
  const installed=matchMedia("(display-mode:standalone)").matches || navigator.standalone;
  const dash=entry("Dashboard","Dashboard",dashboard);
  if(installed) dash.className="wideEntry";
  else entry("Install app","Install",installApp);
}
function keyGuide() {
  const out = sheet("Shortcuts");
  const rows = [
    ["Ctrl / ⌘ A", "Select all"],
    ["Ctrl / ⌘ D", "Duplicate selection"],
    ["Shift + A", "Arrange selection"],
    ["Ctrl / ⌘ Z", "Undo"],
    ["Ctrl / ⌘ Shift Z · Ctrl Y", "Redo"],
    ["Backspace · Delete", "Remove selection"],
    ["A", "Open Add menu"],
    ["C", "Chat with Board members"],
    ["+ / −", "Zoom in / out"],
    ["0", "Fit everything"],
    ["Ctrl / ⌘ F", "Search Board"],
    ["Ctrl / ⌘ K", "Quick actions"],
    ["Shift + 2", "Fit selection"],
    ["Ctrl / ⌘ S", "Save board"],
    ["N · double-click", "Write a note"],
    ["Ctrl / ⌘ V", "Paste"],
    ["Ctrl / ⌘ Enter", "Finish note"],
    ["Tab · Enter", "Focus · select"],
    ["Shift + click", "Toggle selection"],
    ["Drag empty space", "Box select"],
    ["Arrows", "Nudge · Shift for 20 px"],
    ["Shift + drag", "Snap to a 24-unit grid"],
    ["Space + drag", "Pan"],
    ["Scroll · pinch", "Zoom"],
    ["Hold tool · right-click", "Tool settings"],
    ["Shift + line", "Snap to 15°"],
    ["Escape", "Cancel / select mode"],
    ["?", "Shortcuts"],
  ];
  for (const [keys, action] of rows) {
    const row = el(out, "div");
    row.className = "keyrow";
    el(row, "kbd", keys);
    el(row, "span", action);
  }
}
function searchKey(text) {
  return text.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[_.\s-]+/g," ").trim();
}
function matchQuery(query) {
  const words=searchKey(query).split(" ").filter(Boolean);
  return value=>{
    if(!words.length) return true;
    const text=searchKey(value);
    return words.every(word=>text.includes(word));
  };
}
function library() {
  const out=sheet("Library");
  out.className="library";
  const summary=el(out,"small","On this device · "+items.length+" items");
  navigator.storage?.estimate?.().then(({usage,quota})=>{
    if (summary.isConnected && Number.isFinite(usage) && quota) summary.textContent+=" · "+bytes(usage)+" used";
  }).catch(()=>{});
  const tools=el(out,"div");tools.className="libraryTools";
  btn("Recent boards",recentBoards,false,tools).insertAdjacentHTML("afterbegin",glyph("Space"));
  btn("Quick Send",quickSend,false,tools).insertAdjacentHTML("afterbegin",glyph("Send"));
  const query=field("Search names, notes and folders");
  const filter=el(out,"select"), order=el(out,"select");
  filter.setAttribute("aria-label","Filter items");
  order.setAttribute("aria-label","Sort items");
  for (const label of ["All items","Favorites","Shared with me","Files","Notes","Drawings","Links"])
    el(filter,"option",label);
  const folders=new Set();
  for (const i of items) if (i.folder) {
    const parts=i.folder.split("/");
    for(let n=1;n<=parts.length;n++) folders.add(parts.slice(0,n).join("/"));
  }
  for (const folder of [...folders].sort()) el(filter,"option","Folder · "+folder);
  for(const label of ["Newest","Oldest","Name","Largest"]) el(order,"option",label);
  const list=el(out,"div"); list.className="libraryList";
  function refresh(){
    list.replaceChildren();
    const matches=matchQuery(query.value);
    const folder=filter.value.slice("Folder · ".length);
    const rows=items.filter(i=>{
      if (!matches([i.name,i.text,i.from,i.folder,i.file?.name,i.assignee].join(" "))) return false;
      return [true,i.favorite,i.from||i.receivedCopy,i.file&&!i.ink,!i.file&&!safeLink(i.text),i.ink,!i.file&&safeLink(i.text)][filter.selectedIndex]
        || (filter.selectedIndex>=7 && (i.folder===folder || i.folder?.startsWith(folder+"/")));
    });
    if(order.selectedIndex===0) rows.reverse();
    if(order.selectedIndex===2) rows.sort((a,b)=>a.name.localeCompare(b.name));
    if(order.selectedIndex===3) {
      const sizes=new Map(rows.map(i=>[i,blob(i).size]));
      rows.sort((a,b)=>sizes.get(b)-sizes.get(a));
    }
    if(!rows.length) {
      el(list,"p",items.length?"No matching items":"Add something to the Board to see it here.");
      if(items.length) btn("Reset filters",()=>{query.value="";filter.selectedIndex=0;refresh();query.focus()},false,list);
    }
    for(const i of rows) {
      const row=el(list,"div");
      row.insertAdjacentHTML("afterbegin",glyph(i.ink?"Pencil":i.file?"File":safeLink(i.text)?"Link":"Write"));
      const open=btn(i.name,()=>openItem(i),false,row);
      el(open,"small",[i.folder,i.from,bytes(i.file?.size??new Blob([i.text]).size)].filter(Boolean).join(" · "));
      const star=btn(i.favorite?"★":"☆",()=>{
        i.favorite=!i.favorite; window.portalLocalChange(); const index=[...list.children].indexOf(row);refresh(); (list.children[Math.min(index,list.children.length-1)]?.querySelector("[aria-pressed]")||query).focus();
      },false,row);
      star.setAttribute("aria-label","Favorite "+i.name);
      star.setAttribute("aria-pressed",!!i.favorite);
      btn("Find",()=>{panel.close();select([i]);focusItems([i]);},false,row);
    }
  }
  query.oninput=filter.onchange=order.onchange=refresh;
  refresh();
}
function fileLocally(group) {
  sheet("Organize on this device");
  const path=field("Folder path",group[0].folder||"");
  path.maxLength=160;
  el(bodyPanel,"small","Use / for nested folders. Leave blank to remove.");
  btn("Save",()=>{
    const folder=path.value.split("/").map(v=>v.trim()).filter(Boolean).join("/");
    for (const i of group) i.folder=folder;
    window.portalLocalChange();library();
  },true);
}
function more() {
  sheet("Board");
  panel.classList.add("dropdown");
  const closeDo = (fn) => () => {
    panel.close();
    fn();
  };
  btn("Quick Send", quickSend);
  if(!sel.size&&items.some(i=>!i.file&&i.text?.trim()))btn("Board assistant",boardAssistant);
  if(!window.frameElement?.dataset.pane)btn("Split view",showSplit);
  if(items.some(i=>i.receivedCopy&&!i.ink))btn("Received",()=>receivedItems());
  btn("Library", library);
  btn("Dashboard", dashboard);
  if(items.length){
    btn("Search", searchBoard).classList.add("sectionStart");
    btn(
      listing ? "Back to board" : "List",
      closeDo(() => {
        listing = !listing; compactView=false;
        paint();
      }),
    );
    if(listing)btn(compactView ? "Full rows" : "Compact",closeDo(()=>{
      compactView = !(listing && compactView); listing = true; paint();
    }));
    if(canModifyBoard()&&items.filter(i=>!i.ink).length>1) btn("Tidy", tidy);
    btn("Save", saveBoard).classList.add("sectionStart");
    btn("Export", exportsPanel);
  }
  btn("Import", () => {
    sheet("Import");
    btn(
      "Attach files",
      closeDo(() => picker.click()),
    );
    btn("Open board", () => restore.click());
    btn("Recent boards", recentBoards);
  });
  if(items.length&&canModifyBoard()) clearOption();
  icons(bodyPanel);
}
function clearOption() {
  const closeDo = (fn) => () => {
    panel.close();
    fn();
  };
  const clearButton=btn("Clear", () => {
    sheet("Clear board?");
    el(bodyPanel,"p",items.length+" items. "+(peers.size?"Shared changes can affect other Board members. ":"")+"Downloaded copies remain. Export a copy first if you need a backup.");
    btn(
      "Clear board",
      closeDo(() => {
        copiedFile = null;
        select(items);
        remove();
      }),
      true,
    );
    btn("Keep items", () => panel.close());
  });
  clearButton.classList.add("clearAction");
}
function searchBoard(quick = false) {
  const commands = quick === true;
  sheet(commands ? "Quick actions" : "Search");
  const q = field(
    commands ? "Find an action or item" : "Find an item, person or action",
  );
  const filters=el(bodyPanel,"div");filters.className="searchFilters";
  function filter(label,options){
    const select=el(filters,"select");
    select.setAttribute("aria-label",label);
    for(const [value,name] of options) el(select,"option",name).value=value;
    select.onchange=()=>q.oninput();
    return select;
  }
  const kinds=filter("Item type",[["","All types"],["note","Notes"],["link","Links"],["image","Images"],["video","Videos"],["audio","Audio"],["file","Other files"],["ink","Drawings"]]);
  const senders=[...new Set(items.map(i=>i.from).filter(Boolean))];
  const author=filter("Received from",[["","Everyone"],["mine","You"],["received","Received"],...senders.map((name,n)=>[String(n),name])]);
  filters.hidden=commands || !items.length;
  const out = el(bodyPanel, "div");
  out.className = "quickFind";
  const count=el(bodyPanel,"small");
  count.className="searchSummary";
  count.setAttribute("role","status");
  let current = 0;
  const actions = [
    ["Dashboard","Dashboard",dashboard],
    ["Person","Edit profile",()=>profilePanel(()=>panel.close())],
    ["Privacy","Space settings",settingsPanel],
    ["Search", "Open Library", library],
    ["Send", "Quick Send", quickSend],
    ["Write","Board assistant",boardAssistant],
    ...(!chatShortcut.hidden?[["Person","Space chat",spaceChat.open]]:[]),
    ...(!window.frameElement?.dataset.pane?[["Dashboard","Split view",showSplit]]:[]),
    ["Download","Received items",()=>receivedItems()],
    ["Write", "New note", () => add([""], null, true)],
    ["Attach", "Attach files", () => picker.click()],
    ["Invite", "Invite people", sharing],
    ["Join", "Join a Space", () => joinRoom()],
    ["Canvas", "Change canvas", patterns],
    [
      "List",
      listing ? "Back to Board" : "List view",
      () => {
        listing = !listing;
        paint();
      },
    ],
    ["Reset", "Fit all", fitAll],
    ["Save", "Save Board", saveBoard],
    ["Export", "Export", exportsPanel],
    ["Shortcuts", "Keyboard shortcuts", keyGuide],
    ["Space", "Space timer", timeOptions],
    ["Privacy", "Privacy", roomInfo],
  ];
  function mark(index) {
    const buttons = out.querySelectorAll("button");
    if (!buttons.length) return;
    current = (index + buttons.length) % buttons.length;
    for (const b of buttons) b.classList.remove("current");
    buttons[current].classList.add("current");
    buttons[current].scrollIntoView({ block: "nearest" });
  }
  q.oninput = () => {
    out.replaceChildren();
    const matches = matchQuery(q.value);
    const row = (icon, title, detail, fn) => {
      const b = btn(
        "",
        () => {
          panel.close();
          fn();
        },
        false,
        out,
      );
      b.innerHTML = glyph(icon);
      const label = el(b, "span");
      el(label, "b", title);
      if (detail) el(label, "small", detail);
    };
    if (commands || !items.length)
      for (const [icon, title, fn] of actions)
        if (matches(title.toLowerCase())) row(icon, title, "", fn);
    for (const i of items.slice().reverse()) {
      const type=i.file?.type.split("/")[0];
      const kind=i.ink?"ink":!i.file?(safeLink(i.text)?"link":"note"):["image","video","audio"].includes(type)?type:"file";
      if(kinds.value && kinds.value!==kind)continue;
      if(author.value==="mine"?(i.from||i.receivedCopy):author.value==="received"?!(i.from||i.receivedCopy):author.value && senders[+author.value]!==i.from)continue;
      if (
        !matches(
          [i.name, i.file?.name, i.text, i.from, i.assignee, i.folder]
            .join(" ")
            .toLowerCase(),
        )
      )
        continue;
      row(
        i.ink ? "Pencil" : i.file ? "File" : safeLink(i.text) ? "Link" : "Text",
        i.name,
        [
          i.from || "You",
          i.file ? bytes(i.file.size) : i.text.slice(0, 90),
        ].join(" · "),
        () => {
          select([i]);
          focusItems([i]);
        },
      );
    }
    if (!commands && !kinds.value && !author.value && items.length && q.value.trim())
      for (const [icon, title, fn] of actions)
        if (matches(title.toLowerCase())) row(icon, title, "Action", fn);
    const n=out.childElementCount;
    count.textContent=n ? n+(n===1?" result":" results")+" · ↑ ↓ to navigate · Enter to open" : "";
    if (!n) {
      const active=[kinds,author].filter(f=>f.value).map(f=>f.selectedOptions[0].textContent);
      el(out,"p","No matches"+(active.length?" for "+active.join(" · "):"")+". Try another filter or keyword.");
      btn("Reset search",()=>{q.value=kinds.value=author.value="";q.oninput();q.focus()},false,out);
    }
    mark(0);
  };
  q.onkeydown = (e) => {
    if(e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      out.querySelector(".current")?.click();
    }
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      mark(current + (e.key === "ArrowDown" ? 1 : -1));
    }
  };
  q.oninput();
  q.focus();
}
function addMenu(anchor) {
  if (panel.open && panel.contains(plus)) { panel.close(); restoreAdd(); return; }
  if (!requireBoardEdit()) return;
  sheet("Add", true);
  btn("Paste", async () => {
    if (copiedFile) {
      sheet("Paste");
      btn("Copied file · " + copiedFile.name, () => {
        add([copiedFile]);
        copiedFile = null;
      });
      btn("Use clipboard", () => {
        copiedFile = null;
        addMenu(anchor);
        bodyPanel.querySelector("button").click();
      });
      return;
    }
    try {
      const data = [];
      if (navigator.clipboard.read)
        for (const c of await navigator.clipboard.read()) {
          const image = c.types.find((t) => t.startsWith("image/"));
          if (image)
            data.push(
              new File(
                [await c.getType(image)],
                "Clipboard." + image.split("/")[1],
                { type: image },
              ),
            );
          else if (c.types.includes("text/plain"))
            data.push(await (await c.getType("text/plain")).text());
        }
      else data.push(await navigator.clipboard.readText());
      if (!data.length) throw Error();
      if (panel.open && heading.textContent === "Add") add(data);
    } catch {
      if (panel.open && heading.textContent === "Add") {
        add([""], null, true);
        say("Use Paste in the text box");
      }
    }
  });
  btn("Write", () => add([""], null, true));
  btn("Attach", () => {
    panel.close();
    picker.click();
  });
  if (anchor) {
    popup(anchor);
  } else {
    panel.classList.add("bloom");
    dialogClose.hidden = true;
    dialogClose.after(plus);
    rotateAdd(true);
    plus.setAttribute("aria-expanded","true");
    plus.setAttribute("aria-label",plus.title="Close add menu");
    plus.focus({preventScroll:true});
    icons(bodyPanel, true);
  }
}
for (const input of [picker, photos, camera])
  input.onchange = () => {
    add([...input.files]);
    input.value = "";
  };
const editable = (e) => e.target.closest?.("textarea,input,[contenteditable]");
function ingest(data, at) {
  const values = [...data.files],
    t = data.getData("text/plain") || data.getData("text/uri-list");
  if (!values.length && t) values.push(t);
  if(board.hidden && values.length){
    if([...data.items].some(i=>i.webkitGetAsEntry?.()?.isDirectory))return say("Use Quick Send → Choose folder for folders.");
    enter();stagePrivate(values);return;
  }
  add(values, at);
}
ondragover = (e) => {
  if(!e.dataTransfer.types.includes("Files"))return;
  if (panel.open || feedbackWindow.open) {
    e.preventDefault();
    return;
  }
  if (editable(e) && !e.dataTransfer.types.includes("Files")) return;
  e.preventDefault();
  document.body.classList.add("drag");
};
ondragleave = () => document.body.classList.remove("drag");
ondrop = (e) => {
  ondragleave();
  if (!e.dataTransfer.files.length) return;
  e.preventDefault();
  if (!panel.open && !feedbackWindow.open)
    ingest(e.dataTransfer, board.hidden ? null : [e.clientX, e.clientY]);
};
document.addEventListener("paste", (e) => {
  if(editable(e) || feedbackWindow.open)return;
  if(panel.open){
    if(bodyPanel.classList.contains("quickPanel") && (!batch?.id || deliveredBatch(batch))){
      e.preventDefault();
      const data=e.clipboardData;
      stagePrivate(data.files.length?[...data.files]:[data.getData("text/plain")].filter(Boolean));
    }
    return;
  }
  e.preventDefault();
  ingest(e.clipboardData);
});
route();
const touches = new Map();
function pinch() {
  const [[x, y], [u, v]] = [...touches.values()];
  return {
    mid: [(x + u) / 2, (y + v) / 2],
    dist: Math.max(1, Math.hypot(x - u, y - v)),
  };
}
surface.onpointerdown = (e) => {
  if (listing || e.button === 2 || e.target.closest("button,textarea")) return;
  const x = e.clientX,
    y = e.clientY,
    n = e.target.closest(".card"),
    i = n && items.find((i) => i.id === +n.dataset.id);
  touches.set(e.pointerId, [x, y]);
  if (touches.size === 2) {
    gesture = { type: "pinch", ...pinch() };
    box.hidden = true;
    return;
  }
  const type =
    space || e.button === 1
      ? "pan"
      : n
        ? e.target.classList.contains("handle")
          ? "size"
          : "move"
        : e.pointerType === "touch"
          ? "pan"
          : "box";
    if (["move", "size"].includes(type) && !canModifyBoard()) {
      touches.delete(e.pointerId);
      if (i) toggle(i, e.shiftKey);
      return;
    }
    if (i && type !== "pan" && (!sel.has(i.id) || e.shiftKey))
    toggle(i, e.shiftKey);
  gesture = {
    x,
    y,
    type,
    i,
    n,
    ox,
    oy,
    before: snapshot(),
    selected: e.shiftKey ? chosen() : [],
    pid: e.pointerId,
  };
};
surface.onpointermove = (e) => {
  if (listing) return;
  const x = e.clientX,
    y = e.clientY,
    g = gesture;
  last = [x, y];
  if (!g || !touches.has(e.pointerId)) return;
  touches.set(e.pointerId, last);
  if (g.type === "pinch") {
    if (touches.size < 2) return;
    const p = pinch();
    if (zoom(p.dist / Math.max(1, g.dist), g.mid)) {
      Object.assign(g, p);
      return;
    }
    ox += p.mid[0] - g.mid[0];
    oy += p.mid[1] - g.mid[1];
    Object.assign(g, p);
    view();
    return;
  }
  const dx = x - g.x,
    dy = y - g.y;
  if (!g.active && Math.hypot(dx, dy) < 4) return;
  if (!g.active) {
    document.body.classList.add("moving");
    surface.setPointerCapture(e.pointerId);
    g.active = true;
  }
  if (g.type === "pan") {
    if(overview)return;
    ox = g.ox + dx;
    oy = g.oy + dy;
    view();
    return;
  }
  if (g.type === "box") {
    box.hidden = false;
    const left = Math.min(x, g.x),
      top = Math.min(y, g.y);
    Object.assign(box.style, {
      left: left + "px",
      top: top + "px",
      width: Math.abs(dx) + "px",
      height: Math.abs(dy) + "px",
    });
    select(
      g.selected.concat(
        items.filter(
          (i) =>
            i.x * z + ox <= Math.max(x, g.x) &&
            (i.x + i.w) * z + ox >= left &&
            i.y * z + oy <= Math.max(y, g.y) &&
            (i.y + i.h) * z + oy >= top,
        ),
      ),
    );
    return;
  }
  items.forEach((i, j) => {
    if (!sel.has(i.id) || !canModifyBoard()) return;
    const old = g.before[j]?.id===i.id ? g.before[j] : g.before.find(t=>t.id===i.id);
    if (!old) return;
    if (g.type === "size") {
      i.w = Math.max(190, old.w + dx / z);
      i.h = Math.max(150, old.h + dy / z);
    } else {
      const snap = v => e.shiftKey ? Math.round(v/24)*24 : v;
      i.x = snap(old.x + dx / z);
      i.y = snap(old.y + dy / z);
    }
    position(world.children[j], i);
  });
};
function finish(e) {
  document.body.classList.remove("moving");
  touches.delete(e.pointerId);
  const g = gesture;
  gesture = null;
  box.hidden = true;
  if (!g) return;
  if (!g.active && !g.i && g.type !== "pinch") select([]);
  if (g.active && ["move", "size"].includes(g.type)) {
    past.push(g.before);
    future = [];
    controls();
    if(overview)view();
  }
}
window.addEventListener("pointerup", finish);
window.addEventListener("pointercancel", finish);
surface.ondblclick = (e) => {
  if (!listing && !board.classList.contains("inking") && !e.target.closest(".card"))
    add([""], [e.clientX, e.clientY], true);
};
surface.oncontextmenu = (e) => {
  if (!e.target.closest(".card")) {
    e.preventDefault();
    last = [e.clientX, e.clientY];
    addMenu(e);
  }
};
surface.onwheel = (e) => {
  if (listing || e.ctrlKey || e.metaKey || editable(e)) return;
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.001), [e.clientX, e.clientY]);
};
onkeyup = (e) => {
  if (e.key === " ") space = false;
};
onkeydown = (e) => {
  if (board.hidden || board.inert || panel.open || e.isComposing || editable(e)) return;
  const cmd = e.ctrlKey || e.metaKey,
    k = e.key.toLowerCase();
  if(!cmd&&!e.altKey&&!e.repeat&&k==="c"&&!chatShortcut.hidden&&!gesture){
    e.preventDefault();spaceChat.open();return;
  }
  if (k === "escape") {
    if (gesture) {
      if (gesture.before) items = gesture.before;
      gesture = null;
      box.hidden = true;
      paint();
    }
    select([]);
  }
  if (k === " " && !e.target.closest("button,article")) {
    space = true;
    e.preventDefault();
  }
  if (cmd && k === "a") {
    e.preventDefault();
    select(items);
  }
  if (cmd && k === "z") {
    e.preventDefault();
    e.shiftKey ? redo.click() : undo.click();
  }
  if ((k === "delete" || k === "backspace") && sel.size) {
    e.preventDefault();
    remove();
  }
  if (!cmd) {
    if (k === "a" && !e.altKey) {
      if (e.shiftKey && sel.size>1) arrangeSelection();
      else if (!e.shiftKey) addMenu();
    }
    if (k === "+" || k === "=") zoom(1.25);
    if (k === "-") zoom(0.8);
    if (k === "0") fitAll();
    if (k === "?") keyGuide();
    if (k === "n") {
      e.preventDefault();
      add([""], null, true);
    }
    if (k === "escape" && window.stopPen) stopPen();
  }
  if (cmd && k === "d" && sel.size && !e.shiftKey) {
    e.preventDefault();
    duplicateTiles(chosen());
  }
  if (cmd && k === "s") {
    e.preventDefault();
    saveBoard();
  }
  if (cmd && k === "k") {
    e.preventDefault();
    searchBoard(true);
    return;
  }
  if (e.shiftKey && e.code === "Digit2" && sel.size) {
    e.preventDefault();
    focusItems(chosen());
    return;
  }
  if (cmd && k === "f") {
    e.preventDefault();
    searchBoard();
  }
  if (cmd && k === "y") {
    e.preventDefault();
    redo.click();
  }
  if (k.startsWith("arrow") && sel.size) {
    e.preventDefault();
    if (!requireBoardEdit()) return;
    commit();
    const d = e.shiftKey ? 20 : 2;
    for (const i of chosen()) {
      i.x += k === "arrowright" ? d : k === "arrowleft" ? -d : 0;
      i.y += k === "arrowdown" ? d : k === "arrowup" ? -d : 0;
    }
    paint();
  }
};
function saveAs(b, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function filename(i) {
  let name = i.file ? i.name || i.file.name : (i.name || "Note") + ".txt";
  const extension = i.file?.name.match(/\.[a-z0-9]{1,12}$/i)?.[0];
  if (extension && !/\.[a-z0-9]{1,12}$/i.test(name)) name += extension;
  return (
    name
      .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
      .replace(/^\.+|[. ]+$/g, "_") || "item"
  );
}
function download(i) {
  saveAs(blob(i), filename(i));
}
function exportsPanel() {
  sheet("Export");
  const choose = el(bodyPanel, "details");
  el(choose, "summary", "Choose items");
  const allCheck = checkBox("Export all", !sel.size);
  choose.append(allCheck.parentNode);
  const checks = items.map((i) => {
    const c = checkBox(i.name, !sel.size || sel.has(i.id));
    choose.append(c.parentNode);
    return [i, c];
  });
  choose.open = true;
  allCheck.onchange = () => {
    checks.forEach(([, c]) => (c.checked = allCheck.checked));
    include.checked = allCheck.checked;
    update();
  };
  checks.forEach(
    ([, c]) =>
      (c.onchange = () => {
        allCheck.checked = checks.every(([, c]) => c.checked);
        update();
      }),
  );
  const include = checkBox("Include private items"),
    summary = el(bodyPanel, "p"),
    meter = el(bodyPanel, "progress");
  meter.hidden = true;
  const save = btn("Download ZIP", run, true),
    stop = btn("Cancel", () => {
      cancelled = true;
    });
  stop.hidden = true;
  let group = [],
    cancelled = false;
  function update() {
    const all = checks.filter(([, c]) => c.checked).map(([i]) => i);
    const priv = all.filter((i) => !i.from && !i.sent).length;
    include.parentNode.hidden = !priv || priv === all.length;
    group = all.filter(
      (i) => include.parentNode.hidden || include.checked || i.from || i.sent,
    );
    allCheck.checked = group.length === checks.length && !!checks.length;
    allCheck.indeterminate = group.length > 0 && group.length < checks.length;
    const total = group.reduce((n, i) => n + blob(i).size, 0);
    summary.textContent =
      group.length +
      " of " +
      all.length +
      " items · " +
      bytes(total) +
      "\n" +
      priv +
      " private · " +
      (all.length - priv) +
      " sent or received\nContent only, without Board layout. Original files and UTF-8 text. Local ZIP up to 128 MiB. " +
      (total > 134217728
        ? "Choose fewer items or download originals separately."
        : "");
    save.disabled = !group.length || total > 134217728 || group.length >= 65535;
  }
  include.onchange = update;
  update();
  async function run() {
    const used = new Set(),
      chunks = [];
    checks.forEach(([, c]) => (c.disabled = true));
    allCheck.disabled = true;
    save.disabled = include.disabled = true;
    meter.hidden = stop.hidden = false;
    meter.max = group.length;
    meter.value = 0;
    const close = () => (cancelled = true);
    panel.addEventListener("close", close, { once: true });
    let failure,
      complete = false;
    const zip = new fflate.Zip((err, data, final) => {
      if (err) failure = err;
      else chunks.push(data);
      complete = final;
    });
    try {
      for (const i of group) {
        const base = filename(i),
          suffix = base.lastIndexOf("."),
          ext = suffix > 0 ? base.slice(suffix) : "",
          stem = base.slice(0, base.length - ext.length);
        let name = base,
          num = 2;
        while (used.has(name.toLowerCase()))
          name = stem + " (" + num++ + ")" + ext;
        used.add(name.toLowerCase());
        const entry = new fflate.ZipPassThrough(name);
        zip.add(entry);
        const b = blob(i);
        for (let at = 0; at < b.size || at === 0; at += 1048576) {
          const part = new Uint8Array(
            await b.slice(at, at + 1048576).arrayBuffer(),
          );
          if (cancelled || failure) throw Error();
          entry.push(part, at + part.length === b.size);
          await new Promise((r) => setTimeout(r, 0));
        }
        meter.value++;
      }
      zip.end();
      if (!complete || failure || cancelled) throw Error();
      saveAs(
        new Blob(chunks, { type: "application/zip" }),
        filename({ file: { name: boardTitle.value || "Portal" } }) + ".zip",
      );
      panel.close();
      say("ZIP ready · " + group.length + " items");
    } catch {
      zip.terminate();
      if (panel.open) {
        stop.hidden = true;
        summary.textContent = cancelled
          ? "Export cancelled"
          : "Could not read all items. Try a smaller selection.";
        btn("Try again", exportsPanel);
      }
    }
  }
}
