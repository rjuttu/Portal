// Keep the current workspace on this browser, including original file bytes.
(() => {
  const key = "portal-current-workspace";
  let db, ready = false, timer, pending = false, failed = false, revision = 0;
  let initialized;
  const initialization = new Promise(resolve => { initialized = resolve; });
  const memory = new Map();
  let id;
  try {
    id = sessionStorage.getItem(key) || localStorage.getItem(key) || crypto.randomUUID();
    sessionStorage.setItem(key, id);
  } catch { id = crypto.randomUUID(); }
  function snapshot() {
    return {
      id, title: boardTitle.value, paper: paperName,
      items: items.map(({ mask, ...i }) => i), serial, z, ox, oy,
      dark: document.documentElement.classList.contains("dark"),
      savedAt: Date.now()
    };
  }
  function transaction(mode, operation) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("workspaces", mode);
      const request = operation(tx.objectStore("workspaces"));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error || Error("Local storage failed"));
    });
  }
  // Each space has its own local board. Archive before changing the active pointer.
  window.portalWorkspaces = {
    async list() {
      await initialization;
      let saved = [];
      if (db) try { saved = await transaction("readonly", store => store.getAll()); } catch {}
      const byId = new Map([...saved, ...memory.values()].map(s => [s.id, s]));
      return [...byId.values()].filter(s => s.archived && s.id !== id)
        .sort((a, b) => b.savedAt - a.savedAt)
        .map(({id, title, savedAt, items}) => ({id, title, savedAt, count: items.length}));
    },
    async switchTo(target = null) {
      await initialization;
      let next = null;
      if (target) {
        next = memory.get(target);
        if (!next && db) next = await transaction("readonly", store => store.get(target));
        if (!next?.archived) throw Error("Saved board unavailable");
      }
      clearTimeout(timer);
      const old = {...snapshot(), archived: true};
      if (old.items.length || old.title.trim().toLowerCase() !== "my space") {
        memory.set(id, old);
        if (db) {
          try { await transaction("readwrite", store => store.put(old)); }
          catch { say("Previous board is kept in memory only. Save or export a copy."); }
        }
      }
      revision++;
      pending = false;
      id = crypto.randomUUID();
      try { sessionStorage.setItem(key, id); localStorage.setItem(key, id); } catch {}
      return next;
    },
  };
  function save() {
    clearTimeout(timer);
    if (!ready || !db || !pending) return;
    const version = revision;
    try {
      const tx = db.transaction("workspaces", "readwrite");
      tx.objectStore("workspaces").put(snapshot());
      try { localStorage.setItem(key, id); } catch {}
      tx.oncomplete = () => {
        if (revision === version) pending = false;
        failed = false;
      };
      tx.onerror = tx.onabort = () => {
        if (!failed) say("Local save failed. Export your board to keep a copy.");
        failed = true;
      };
      if (tx.commit) tx.commit();
    } catch {
      if (!failed) say("Local save failed. Export your board to keep a copy.");
      failed = true;
    }
  }
  function changed() {
    if (!ready) return;
    pending = true;
    revision++;
    clearTimeout(timer);
    timer = setTimeout(save, 180);
  }
  const originalPaint = paint, originalView = view;
  paint = function(...args) { const result = originalPaint.apply(this, args); changed(); return result; };
  view = function(...args) { const result = originalView.apply(this, args); changed(); return result; };
  boardTitle.addEventListener("input", changed);
  document.querySelectorAll(".theme").forEach(b => b.addEventListener("click", changed));
  document.addEventListener("input", e => {
    if (e.target.matches("textarea, [contenteditable=true]")) changed();
  });
  document.addEventListener("pointerup", changed, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") save();
  });
  window.addEventListener("pagehide", save);
  onbeforeunload = e => {
    if (pending || failed) {
      save();
      e.preventDefault();
      e.returnValue = true;
    }
  };
  if (!window.indexedDB) {
    failed = true;
    initialized(false);
    say("Local storage is unavailable. Export your board to keep a copy.");
    return;
  }
  const request = indexedDB.open("portal-workspaces", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("workspaces", {keyPath: "id"});
  request.onerror = () => {
    failed = true;
    initialized(false);
    say("Local storage is unavailable. Export your board to keep a copy.");
  };
  request.onsuccess = () => {
    db = request.result;
    const read = db.transaction("workspaces").objectStore("workspaces").get(id);
    read.onerror = () => {
      failed = true;
      initialized(false);
      say("Could not restore the saved workspace.");
    };
    read.onsuccess = () => {
      const saved = read.result;
      // Never overwrite work created while the database was opening.
      if (saved && !items.length) {
        items = saved.items.map(i => ({ ...i, restored: true }));
        serial = Math.max(saved.serial || 0, ...items.map(i => i.id));
        boardTitle.value = saved.title || "My space";
        if (typeof saved.dark === "boolean") {
          appearance(saved.dark);
          sessionStorage.portalTheme = saved.dark ? "dark" : "light";
        }
        // Rebuild stroke hit masks from the saved original PNGs.
        for (const i of items.filter(i => i.ink && i.file)) {
          if (!window.createImageBitmap) continue;
          createImageBitmap(i.file).then(bitmap => {
            if (bitmap.width * bitmap.height <= 16000000) {
              const mask = document.createElement("canvas");
              mask.width = bitmap.width;
              mask.height = bitmap.height;
              mask.getContext("2d").drawImage(bitmap, 0, 0);
              i.mask = mask;
            }
            bitmap.close();
          }).catch(() => {});
        }
        if (Object.hasOwn(backgrounds, saved.paper)) setPaper(saved.paper);
        if ([saved.z, saved.ox, saved.oy].every(Number.isFinite) && saved.z > 0) {
          z = saved.z; ox = saved.ox; oy = saved.oy;
        }
        paint();
      }
      ready = true;
      initialized(true);
      if (!saved || items.length && !saved.items.length) changed();
    };
  };
})();
