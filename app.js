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
function sheet(t, menu = false) {
  panel.className = menu ? "menu" : "";
  heading.textContent = t;
  bodyPanel.replaceChildren();
  bodyPanel.className = "";
  delete bodyPanel.dataset.kind;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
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
    e.target === panel &&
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
  appearance(dark);
  sessionStorage.portalTheme = dark ? "dark" : "light";
}
appearance(sessionStorage.portalTheme === "dark");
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
  center = () => [innerWidth / 2, innerHeight / 2];
const point = ([x, y]) => [(x - ox) / z, (y - oy) / z];
const crop = (n, min, max) => Math.min(max, Math.max(min, n));
function route() {
  notice.hidden = true;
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
    return departure("Leave board?", "Return home", () => goHome(true));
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
  if (items.length || past.length || state) {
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
  fit.textContent = (z < 0.01 ? "<1" : Math.round(z * 100)) + "%";
}
function zoom(f, at = center()) {
  if (listing) {
    listing = false;
    paint();
  }
  const [x, y] = point(at);
  const bounds = boardBounds(items);
  const limit = Math.min(0.25, bounds?.scale ?? 0.25);
  if (f <= 1 && bounds && z * f <= limit) {
    z = limit;
    ox = innerWidth / 2 - bounds.cx * z;
    oy = innerHeight / 2 - bounds.cy * z;
    view();
    return true;
  }
  z = crop(z * f, limit, 4);
  ox = at[0] - x * z;
  oy = at[1] - y * z;
  view();
}
function focusItems(group) {
  listing = false;
  if (!group.length) {
    ox = oy = 0;
    z = 1;
    return paint();
  }
  const bounds = boardBounds(group);
  z = bounds.scale;
  ox = innerWidth / 2 - bounds.cx * z;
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
      (innerWidth - 48) / Math.max(1, r - l),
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
    if (n.getAttribute("aria-selected") !== String(yes))
      n.setAttribute("aria-selected", yes);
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
  n >= 1048576
    ? (n / 1048576).toFixed(1) + " MiB"
    : n >= 1024
      ? Math.ceil(n / 1024) + " KB"
      : n + " B";
const blob = (i) =>
  i.file || new Blob([i.text], { type: "text/plain;charset=utf-8" });
function safeLink(t) {
  if (!/^https?:\/\/[^\s]+$/i.test(t)) return false;
  try { return !new URL(t).username && !new URL(t).password; } catch { return false; }
}
function visitLink(text) {
  const url = new URL(text);
  if (confirm("Open " + url.hostname + " in a new tab?\n\n" + url.href))
    window.open(url.href, "_blank", "noopener,noreferrer");
}
const media = new Map();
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
    el(n, "p", large ? i.text : i.text.slice(0, 500));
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
        if (m.naturalWidth * m.naturalHeight > 16000000) return;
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
  const shared = i.from
    ? i.from
    : i.sent
      ? "You · Delivered"
      : typeof peers !== "undefined" &&
          [...peers.values()].some(
            (p) =>
              p.live &&
              (p.existing.has(i.id) || (!i.restored && i.id > p.since)),
          )
        ? "You · Syncing…"
        : "You · Private";
  return shared + " · " + (i.assignee ? "→ " + i.assignee : i.time);
}
function refreshCaption(i) {
  const label = tileNodes.get(i)?.node.querySelector("small");
  if (label) label.textContent = caption(i);
}
const tileNodes = new WeakMap();
function paint(preserveEditor = false) {
  if (editing && preserveEditor !== true) editing.blur();
  surface.classList.toggle("list", listing);
  pattern.title = "Canvas · " + (pattern.dataset.paper || "Dots");
  hint.hidden = !!items.length;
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
    n.setAttribute("role", "option");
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
        e.target.closest(".preview") &&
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
          r.right > innerWidth
        ) {
          ox = innerWidth / 2 - (i.x + i.w / 2) * z;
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
  let number = 1;
  while (used.has("Note " + number)) number++;
  const name = "Note " + number;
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
    cols = Math.max(1, Math.floor((innerWidth - 32) / (265 * z)));
  const used = new Set(items.map(t => t.name));
  const group = values.map((v, k) =>
    make(v, x - 122 + (k % cols) * 265, y - 96 + Math.floor(k / cols) * 212, used),
  );
  if (!at)
    while (
      items.some(
        (i) =>
          Math.abs(i.x - group[0].x) < 32 && Math.abs(i.y - group[0].y) < 32,
      )
    )
      group.forEach((i) => {
        i.x += 38;
        i.y += 38;
      });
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
        (i.x + i.w) * z + ox > innerWidth ||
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
  const n = world.querySelector('[data-id="' + i.id + '"]'),
    inside = n.querySelector(".preview");
  inside.remove();
  const a = el(n, "textarea");
  a.value = i.text;
  a.placeholder = "Write a note…";
  a.setAttribute("aria-label", "Edit note");
  editing = a;
  a.itemId = i.id;
  a.focus();
  a.onkeydown = (e) => {
    if (e.key === "Escape") {
      a.value = i.text;
      a.blur();
    }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) a.blur();
  };
  a.onblur = () => {
    editing = null;
    tileNodes.delete(i);
    if (i.text !== a.value) {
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
    controls();
  };
}
function remove() {
  if (!requireBoardEdit()) return;
  latest.hidden = true;
  commit();
  items = items.filter((i) => !sel.has(i.id));
  sel.clear();
  paint();
  say("Removed · Undo to restore");
}
function tidy() {
  if (!requireBoardEdit()) return;
  const g = sel.size ? chosen() : items;
  if (!g.length) {
    panel.close();
    say("Add items first");
    return;
  }
  commit();
  const cols = Math.ceil(Math.sqrt(g.length)),
    w = Math.max(...g.map((i) => i.w)) + 20,
    h = Math.max(...g.map((i) => i.h)) + 20;
  g.forEach((i, j) => {
    i.x = (j % cols) * w;
    i.y = Math.floor(j / cols) * h;
  });
  panel.close();
  focusItems(g);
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
async function sendToPerson(i, id) {
  const p = peers.get(id);
  if (!p?.live || p.dc?.readyState !== "open" || p.sending) throw Error("Person is busy or disconnected");
  const layout = {key:crypto.randomUUID(), name:i.name, x:i.x, y:i.y, w:i.w, h:i.h, ink:!!i.ink};
  const b = blob(i);
  const limit = p.pipeline ? (p.relay ? 262144 : 32768) : 10500;
  if (p.compact && b.size <= limit) await sendCompact(p, b, layout);
  else {
    p.sending = true;
    try { await transfer(p, b, version, layout); }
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
    for (const [id] of available) btn(device(id), async () => {
      const buttons = [...out.querySelectorAll("button")];
      buttons.forEach(b => b.disabled = true);
      status.textContent = "Sending…";
      try {
        await sendToPerson(i, id);
        panel.close(); say("Sent to " + device(id));
      } catch {
        status.textContent = "Could not send. Check the connection and retry.";
        buttons.forEach(b => b.disabled = false);
      }
    }, false, out);
  } else el(out, "p", "No connected people in this space.");
  const data = i.file ? {files:[i.file]} : {text:i.text};
  if (navigator.share && (!navigator.canShare || navigator.canShare(data)))
    btn("Share via device", () => navigator.share(data).catch(() => {}), false, out);
}
function openItem(i) {
  const out = sheet(i.name);
  preview(out, i, true);
  if (i.delivered?.length) el(out, "p", "Receipt confirmed · " + i.delivered.join(", "));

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
    if (group.length > 1) addAction(organize, "Tidy selection", tidy);
  }
  const share = section("Copy and export");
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
      anchor?.clientX ?? anchor?.left ?? (innerWidth - r.width) / 2,
      8,
      innerWidth - r.width - 8,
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
  btn(items.length || state ? "Return to board" : "Create", enter, true);
  btn("Join", () => joinRoom());
  if (items.length || state)
    btn("Create in new tab", () => window.open("/board", "_blank", "noopener"));
  btn("Install app", installApp);
  const buttons = bodyPanel.querySelectorAll("button");
  buttons.forEach((b, j) => {
    b.insertAdjacentHTML(
      "afterbegin",
      j === 0
        ? glyph("Create")
        : glyph(
            j === 1
              ? "Join"
              : b.textContent === "Install app"
                ? "Install"
                : "Arrow",
          ),
    );
    if (j < 2)
      el(
        b,
        "small",
        j ? "Use an invitation" : "Your private board",
      ).setAttribute("aria-hidden", "true");
  });
  void window.portalWorkspaces?.list().then(boards => {
    if (boards.length && panel.open && heading.textContent === "Open Portal")
      btn("Recent boards", recentBoards);
  });
}
function keyGuide() {
  const out = sheet("Shortcuts");
  const rows = [
    ["Ctrl / ⌘ A", "Select all"],
    ["Ctrl / ⌘ Z", "Undo"],
    ["Ctrl / ⌘ Shift Z · Ctrl Y", "Redo"],
    ["Backspace · Delete", "Remove selection"],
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
function more() {
  sheet("Board");
  panel.classList.add("dropdown");
  const closeDo = (fn) => () => {
    panel.close();
    fn();
  };
  btn("Search", searchBoard);
  btn(
    listing ? "Back to board" : "List",
    closeDo(() => {
      listing = !listing;
      paint();
    }),
  );
  btn("Tidy", tidy);
  btn("Save", saveBoard);
  btn("Export", exportsPanel);
  btn("Import", () => {
    sheet("Import");
    btn(
      "Attach files",
      closeDo(() => picker.click()),
    );
    btn("Open board", () => restore.click());
    btn("Recent boards", recentBoards);
  });
  clearOption();
  icons(bodyPanel);
}
function clearOption() {
  const closeDo = (fn) => () => {
    panel.close();
    fn();
  };
  btn("Clear", () => {
    sheet("Clear board?");
    el(bodyPanel, "p", "Clearing a shared Board removes items for everyone.");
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
}
function searchBoard(quick = false) {
  const commands = quick === true;
  sheet(commands ? "Quick actions" : "Search");
  const q = field(
    commands ? "Find an action or item" : "Find an item, person or action",
  );
  const out = el(bodyPanel, "div");
  out.className = "quickFind";
  let current = 0;
  const actions = [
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
    const words = q.value.trim().toLowerCase().split(/\s+/);
    const matches = (t) => words.every((w) => t.includes(w));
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
      if (
        !matches(
          [i.name, i.file?.name, i.text, i.from, i.assignee]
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
    if (!commands && items.length && q.value.trim())
      for (const [icon, title, fn] of actions)
        if (matches(title.toLowerCase())) row(icon, title, "Action", fn);
    if (!out.childElementCount)
      el(out, "p", "No matches. Try another name or keyword.");
    mark(0);
  };
  q.onkeydown = (e) => {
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
  add(values, at);
}
ondragover = (e) => {
  if (panel.open) {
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
  if (editable(e) && !e.dataTransfer.files.length) return;
  e.preventDefault();
  if (!panel.open)
    ingest(e.dataTransfer, board.hidden ? null : [e.clientX, e.clientY]);
};
document.addEventListener("paste", (e) => {
  if (panel.open || (editable(e) && !e.clipboardData.files.length)) return;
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
    if (!sel.has(i.id)) return;
    const old = g.before[j];
    if (g.type === "size") {
      i.w = Math.max(190, old.w + dx / z);
      i.h = Math.max(150, old.h + dy / z);
    } else {
      i.x = old.x + dx / z;
      i.y = old.y + dy / z;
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
  }
}
window.addEventListener("pointerup", finish);
window.addEventListener("pointercancel", finish);
surface.ondblclick = (e) => {
  if (!listing && !e.target.closest(".card"))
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
  if (board.hidden || panel.open || editable(e)) return;
  const cmd = e.ctrlKey || e.metaKey,
    k = e.key.toLowerCase();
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
      " sent or received\nOriginal files and UTF-8 text. Local ZIP up to 128 MiB. " +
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
