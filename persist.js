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
      id, title: boardTitle.value, paper: paperName, selected:[...sel], listing, compactView,
      items: items.map(({ mask, ...i }) => editing?.itemId===i.id ? {...i,text:editing.value} : i), serial, z, ox, oy, overview,
      dark: document.documentElement.classList.contains("dark"),
      savedAt: Date.now()
    };
  }
  // Some private browsing engines allow IndexedDB records but reject File values.
  let binaryFallback = false;
  async function pack(record) {
    if (!binaryFallback) return record;
    if (record.items.reduce((n,i)=>n+(i.file?.size||0),0)>32*1024*1024)
      throw Error("Binary fallback budget exceeded");
    for (const item of record.items) {
      const file=item.file;
      if (!file) continue;
      item.localBytes=await file.arrayBuffer();
      item.localMeta={name:file.name,type:file.type,lastModified:file.lastModified};
      delete item.file;
    }
    return record;
  }
  function unpack(record) {
    for(const item of record?.items || []) if (item.localBytes instanceof ArrayBuffer) {
      item.file=new File([item.localBytes],item.localMeta.name,item.localMeta);
      delete item.localBytes;
      delete item.localMeta;
    }
    return record;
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
    ready: initialization,
    status:()=>failed?"Export recommended":!ready?"Restoring…":pending?"Saving…":"Saved locally",
    async organize(target,changes) {
      await initialization;
      if(target===id) throw Error("Current board");
      const local=memory.get(target);
      const record=local || (db && await transaction("readonly",store=>store.get(target)));
      if(!record?.archived)throw Error("Board unavailable");
      const updated={...record,...changes};
      if(local)memory.set(target,updated);
      else await transaction("readwrite",store=>store.put(updated));
    },
    async recoverDraft(item,text) {
      // A competing edit must never send a second, private copy into the Space.
      const note={id:1,text,name:item.name,x:0,y:0,w:item.w,h:item.h};
      const record={id:crypto.randomUUID(),title:"Recovered · "+item.name,paper:paperName,
        items:[note],serial:1,selected:[],listing:false,compactView:false,z:1,ox:0,oy:0,
        savedAt:Date.now(),archived:true};
      memory.set(record.id,record);
      if(db) try {
        await transaction("readwrite",store=>store.add(record));
        memory.delete(record.id);
        return true;
      } catch {}
      return false;
    },
    async checkpoint() {
      await initialization;
      if (!db) throw Error("Storage unavailable");
      const record={...snapshot(),id:crypto.randomUUID(),archived:true};
      if(binaryFallback) await pack(record);
      await transaction("readwrite",store=>store.add(record));
    },
    async purge(target,stamp) {
      await initialization;
      if (!stamp || target===id) throw Error("Board unavailable");
      const local=memory.get(target);
      if(local && local.trashed!==stamp) throw Error("Board changed");
      if(db) await new Promise((resolve,reject)=>{
        const tx=db.transaction("workspaces","readwrite");
        const store=tx.objectStore("workspaces"), request=store.get(target);
        request.onsuccess=()=>{
          const record=request.result;
          if(!record && local)return;
          if(!record?.archived || (!local && record.trashed!==stamp)) return tx.abort();
          store.delete(target);
        };
        tx.oncomplete=resolve;
        tx.onabort=tx.onerror=reject;
      });
      memory.delete(target);
    },
    async list(trash=false) {
      await initialization;
      // Keep only metadata while walking archived Boards, including binary fallback records.
      const summaries=new Map();
      function remember(record){
        const {id:key,title,savedAt,items,project,pinned,archived}=record;
        if(!!record.trashed!==trash){summaries.delete(key);return}
        if(archived && key!==id)summaries.set(key,{id:key,trashed:record.trashed,title,savedAt,project,pinned,count:items.length});
      }
      if(db)try{
        await new Promise((resolve,reject)=>{
          const tx=db.transaction("workspaces","readonly");
          const cursor=tx.objectStore("workspaces").openCursor();
          tx.oncomplete=resolve;
          tx.onabort=tx.onerror=reject;
          cursor.onsuccess=()=>{
            const row=cursor.result;
            if(row){if(row.key!==id)remember(row.value);row.continue()}
          };
        });
      }catch{say("Some saved Boards could not be listed. Try reopening Dashboard.")}
      memory.forEach(remember);
      return [...summaries.values()].sort((a,b)=>b.savedAt-a.savedAt);
    },
    async switchTo(target = null) {
      await initialization;
      let next = null;
      if (target) {
        next = memory.get(target);
        if (!next && db) next = await transaction("readonly", store => store.get(target));
        if (!next?.archived || next.trashed) throw Error("Saved board unavailable");
      }
      clearTimeout(timer);
      const old = {...snapshot(), archived: true};
      revision++;
      if (old.items.length || old.title.trim().toLowerCase() !== "my space") {
        memory.set(id, old);
        if (db) {
          try {
            const data=await pack({...old,items:old.items.map(i=>({...i}))});
            await transaction("readwrite", store => store.put(data));
            memory.delete(id);
          }
          catch { say("Previous board is kept in memory only. Save or export a copy."); }
        }
      }
      revision++;
      pending = false;
      id = crypto.randomUUID();
      try { sessionStorage.setItem(key, id); localStorage.setItem(key, id); } catch {}
      return unpack(next);
    },
  };
  async function save() {
    clearTimeout(timer);
    if (!ready || !db || !pending) return;
    const version = revision;
    try {
      const data=snapshot();
      if (binaryFallback) await pack(data);
      if (version!==revision || data.id!==id) return;
      const tx = db.transaction("workspaces", "readwrite");
      tx.objectStore("workspaces").put(data);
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
  window.portalLocalChange = changed;
  window.portalStorageStatus=()=>failed?"Save unavailable · Export a copy":!ready?"Checking":!db?"Memory only":pending?"Save pending":"Browser storage available";
  const originalPaint = paint, originalView = view;
  paint = function(...args) { const result = originalPaint.apply(this, args); changed(); return result; };
  // Keep navigation separate from original blobs. A full snapshot still records
  // the view on content edits and archival. A tab remembers its last position.
  const viewportKey="portal-view-v1";
  let frame;
  function rememberView(){
    frame=0;
    try{sessionStorage.setItem(viewportKey,JSON.stringify({id,z,ox,oy,overview}))}
    catch{changed()}
  }
  view = function(...args) {
    const result=originalView.apply(this,args);
    if(ready && !frame)frame=requestAnimationFrame(rememberView);
    return result;
  };
  window.addEventListener("pagehide",()=>{
    if(frame){cancelAnimationFrame(frame);rememberView()}
  });
  boardTitle.addEventListener("input", changed);
  boardTitle.addEventListener("keydown",event=>{
    if(event.key==="Enter"){event.preventDefault();boardTitle.blur()}
  });
  boardTitle.addEventListener("blur",()=>{
    boardTitle.value=boardTitle.value.trim()||"My Space";
    changed();
  });
  document.querySelectorAll(".theme").forEach(b => b.addEventListener("click", changed));
  document.addEventListener("input", e => {
    if (e.target.matches("textarea, [contenteditable=true]")) changed();
  });
  document.addEventListener("pointerup", changed, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") save();
    else if (pending && failed) save();
  });
  window.addEventListener("pagehide", save);
  onbeforeunload = e => {
    if (pending || failed || batch?.rows.some(row=>row.status!=="Delivered")) {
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
  request.onsuccess = async () => {
    db = request.result;
    try {
      await transaction("readwrite", store=>{
        const probe=crypto.randomUUID();
        store.put({id:probe,file:new File(["test"],"probe.txt")});
        return store.delete(probe);
      });
    } catch { binaryFallback=true; }
    const read = db.transaction("workspaces").objectStore("workspaces").get(id);
    read.onerror = () => {
      failed = true;
      initialized(false);
      say("Could not restore the saved workspace.");
    };
    read.onsuccess = () => {
      const saved = unpack(read.result);
      // Never overwrite work created while the database was opening.
      if (saved && !items.length) {
        items = saved.items.map(i => ({ ...i, restored: true }));
        serial = Math.max(saved.serial || 0, ...items.map(i => i.id));
        boardTitle.value = saved.title || "My Space";
        listing = !!saved.listing;
        compactView = !!saved.compactView;
        sel = new Set(items.filter(i=>saved.selected?.includes(i.id)).map(i=>i.id));
        if (typeof saved.dark === "boolean" && !localStorage.getItem("portal-appearance")) {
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
          overview=!!saved.overview;z = saved.z; ox = saved.ox; oy = saved.oy;
        }
        try{
          const v=JSON.parse(sessionStorage.getItem(viewportKey));
          if(v?.id===id && [v.z,v.ox,v.oy].every(Number.isFinite) && v.z>0 && v.z<=4){
            z=v.z;ox=v.ox;oy=v.oy;overview=!!v.overview;
          }
        }catch{}
        paint();
      }
      ready = true;
      initialized(true);
      if (!saved || items.length && !saved.items.length) changed();
    };
  };
})();
