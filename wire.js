async function negotiate({ pc }, to) {
  pc.onicegatheringstatechange = () => {
    if (pc.iceGatheringState === "complete")
      post({ to, signal: pc.localDescription });
  };
  await pc.setLocalDescription();
}
const hashBytes = async (bytes) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", bytes),
    ),
  ).join("-");
const hash = async (b) => hashBytes(await b.arrayBuffer());
const blockSize = 1024 * 1024;
// Announced files are visible while their verified originals are still arriving.
const incomingTiles = new Map();
// Private streams have no Board coordinates. Expose progress without creating
// a tile or allowing access to bytes before the final digest has matched.
const pickupStatus=el(board,"section");
pickupStatus.id="pickupStatus";
pickupStatus.hidden=true;
const pickupLabel=el(pickupStatus,"strong");
pickupLabel.setAttribute("role","status");
const pickupDetail=el(pickupStatus,"span");
const pickupMeter=el(pickupStatus,"progress");
pickupMeter.setAttribute("aria-label","Verified bytes received");
const directStreams=new Map();
let awaitingCopy=false, pickupWait;
function updatePickupStatus(){
  clearTimeout(pickupWait);
  const stream=directStreams.values().next().value;
  const delay=stream ? 4000-(performance.now()-stream.lastVerified) : 0;
  const waiting=stream && !stream.checking && delay<=0;
  if(stream && !stream.checking && !waiting)pickupWait=setTimeout(updatePickupStatus,delay);
  pickupStatus.hidden=!stream && !awaitingCopy;
  pickupMeter.hidden=!stream;
  const title=stream
    ? (stream.checking?"Checking":waiting?"Waiting for sender":"Receiving")+" · "+stream.name
    : awaitingCopy?"Connected for transfer only":"";
  if(pickupLabel.textContent!==title)pickupLabel.textContent=title;
  pickupDetail.textContent=stream
    ? stream.sender+" · "+bytes(stream.verified)+" / "+bytes(stream.total)+" verified. "+(waiting?"Keep both tabs open. Ask the sender to check Quick Send before retrying.":"Keep both tabs open.")
    : awaitingCopy?"Ask the sender to choose this device in Quick Send.":"";
  if(stream){
    pickupMeter.max=Math.max(1,stream.total);
    pickupMeter.value=stream.verified;
  }
}
function endDirectStream(x){
  if(directStreams.delete(x))updatePickupStatus();
}
function showIncoming(x, layout, size, completed = 0) {
  if (layout?.live && !canRevise(x)) return;
  if (!layout?.live || typeof layout.live !== "string" ||
    typeof layout.name !== "string" || !Number.isSafeInteger(size) || size < 0 ||
    ![layout.x, layout.y, layout.w, layout.h].every(n => Number.isFinite(n) && Math.abs(n) <= 1e6) ||
    layout.w <= 0 || layout.h <= 0) return;
  const key = x + ":" + layout.live;
  let tile = incomingTiles.get(key);
  if (!tile) {
    if (incomingTiles.size >= 200) return;
    let layer = window.portalIncomingLayer;
    if (!layer) {
      layer = window.portalIncomingLayer = document.createElement("div");
      layer.className = "incomingLayer";
      layer.style.transform = world.style.transform;
      layer.hidden = listing;
      surface.append(layer);
    }
    const node = el(layer, "article");
    node.className = "incomingTile";
    el(node, "b", layout.name.slice(0, 200));
    const status = el(node, "small", "Receiving · " + bytes(size));
    const bar = el(node, "progress");
    bar.max = Math.max(1, size);
    tile = { node, status, bar, size, peer: x };
    incomingTiles.set(key, tile);
  }
  position(tile.node, {x: layout.x, y: layout.y, w: Math.max(150, layout.w), h: Math.max(100, layout.h)});
  tile.bar.value = Math.min(tile.bar.max, completed);
  tile.status.textContent = "Receiving · " + bytes(completed) + " / " + bytes(size);
}
function removeIncoming(x, live) {
  const key = x + ":" + live, tile = incomingTiles.get(key);
  if (tile) { tile.node.remove(); incomingTiles.delete(key); }
}
function clearIncoming(x) {
  endDirectStream(x);
  for (const [key, tile] of incomingTiles)
    if (tile.peer === x) { tile.node.remove(); incomingTiles.delete(key); }
}
function bind(p, x, d) {
  p.dc = d;
  d.binaryType = "arraybuffer";
  d.onopen = () => {
    render();
    syncBoards();
  };
  let meta,
    blocks = [],
    parts = [],
    size = 0,
    buffered = 0,
    checking = false;
  function clear() {
    if(meta && directStreams.get(x)?.item===meta)endDirectStream(x);
    meta = null;
    blocks = [];
    parts = [];
    size = buffered = 0;
  }
  d.onclose = () => {
    if (p.dc !== d || peers.get(x) !== p) return;
    renderPresence();
    if (!p.relay && state?.keys?.[x]) requestFallback(p, x);
    else p.live = null;
    clear();
    clearIncoming(x);
    for (const finish of p.receipts.values()) finish(false);
    p.reject?.();
    if (peers.get(x) === p)
      say(
        p.relay ? "Disconnected · rejoin the Space" : "Trying encrypted relay…",
      );
    render();
  };
  const handleMessage = async ({ data }) => {
    if (d.readyState !== "open") return;
    try {
      if (peers.get(x) !== p || p.dc!==d || reconnecting || ws?.readyState !== 1 || spaceExpired()) return;
      if (typeof data !== "string") {
        if (
          !meta ||
          checking ||
          (buffered += data.byteLength) > blockSize ||
          !data.byteLength
        )
          throw Error();
        parts.push(data);
        return;
      }
      const m = JSON.parse(data);
      if (m && Object.hasOwn(m,"chat")) return spaceChat.receive(p,x,m.chat);
      if (!boardPeer(x) && (m.preview || m.announce || m.layout?.live || m.revise ||
          m.moveCopy || m.eraseStroke || m.discussion)) return;
      if (m && (m.viewRequest===true || Object.hasOwn(m,"viewBounds")))return viewMessage(p,x,m);
      if (m && Object.hasOwn(m,"cursor")) return receiveCursor(p,x,m.cursor);
      if (m.announce) {
        if (canRevise(x) && p.pipeline) showIncoming(x, m.announce, m.size);
        return;
      }
      if (m.cancelAnnounce) {
        removeIncoming(x, m.cancelAnnounce);
        return;
      }
      if(m.preview){if(p.previews && canRevise(x))showPointer(p,x,m.preview);return}
      if (m.receipt) {
        p.receipts.get(m.receipt)?.(true);
        return;
      }
      if (m.layout?.revision && (!boardPeer(x) || !canRevise(x) || !p.revisions)) return;
      if (m.layout?.live && !canRevise(x)) return;
      if (m.compact) {
        const raw = decode64(m.compact.data);
        if (
          raw.length > (p.pipeline ? 262144 : 10500) ||
          (await hash(new Blob([raw]))) !== m.compact.digest
        )
          throw Error();
        if (peers.get(x) !== p || p.dc !== d || spaceExpired()) return;
        if (m.layout?.live && (!boardPeer(x) || !canRevise(x))) return;
        removeIncoming(x, m.layout?.live);
        receive(
          m.compact.text
            ? new TextDecoder().decode(raw)
            : new File([raw], m.compact.name, { type: m.compact.type }),
          m,
          x,
        );
        d.send(JSON.stringify({ receipt: m.layout.key }));
        return;
      }
      if (typeof m.revise === "string") return reviseShared(p, x, m);
      if (typeof m.eraseStroke === "string") {
        if (!canRevise(x)) return;
        const match = (t) =>
          t.livePeer === p.session && t.liveKey === m.eraseStroke;
        p.incoming.delete(m.eraseStroke);
        items = items.filter((t) => !match(t));
        for (const stack of [past, future])
          for (const snapshot of stack) {
            const idx = snapshot.findIndex(match);
            if (idx >= 0) snapshot.splice(idx, 1);
          }
        if (!editing) paint();
        return;
      }
      if (m.moveCopy) {
        if (!canRevise(x)) return;
        const a = m.moveCopy;
        const i = items.find(
          (t) => (t.file || p.geometry) && t.livePeer === p.session && t.liveKey === a.live,
        );
        if (
          i &&
          typeof a.name === "string" &&
          [a.x, a.y, a.w, a.h].every(
            (n) => Number.isFinite(n) && Math.abs(n) <= 1e6,
          ) &&
          a.w > 0 &&
          a.h > 0
        ) {
          Object.assign(i, {
            x: a.x,
            y: a.y,
            w: a.w,
            h: a.h,
            name: a.name.slice(0, 200),
          });
          p.incoming.set(a.live, { sig: itemState(i) });
          if (!editing) paint();
        }
        return;
      }
      if (m.discussion) return discussion(x, m);
      if (m.ack) {
        p.blockAcks?.get(m.ack)?.(true);
        if (m.ack === p.token) p.resolve();
        return;
      }
      if (m.stop) {
        clear();
        return;
      }
      if (!m.done) {
        if (meta || !Number.isSafeInteger(m.size) || m.size < 0) throw Error();
        meta = m;
        if(m.layout?.key && !m.layout.live && !m.layout.revision){
          awaitingCopy=false;
          directStreams.set(x,{item:m,name:String(m.layout.name || "Original").slice(0,120),
            sender:device(x),lastVerified:performance.now(),verified:0,total:m.size,checking:false});
          updatePickupStatus();
        }
        if (!m.text && p.pipeline) showIncoming(x, m.layout, m.size);
        return;
      }
      const item = meta,
        block = new Blob(parts);
      if (
        !item ||
        checking ||
        block.size !== Math.min(blockSize, item.size - size)
      )
        throw Error();
      checking = true;
      const stream=directStreams.get(x);
      if(stream?.item===item && size+buffered===item.size){
        stream.checking=true;
        updatePickupStatus();
      }
      const digest = await hash(block);
      checking = false;
      if (meta !== item || peers.get(x) !== p || p.dc !== d || spaceExpired()) return;
      if (digest !== m.hash) throw Error();
      blocks.push(block);
      size += buffered;
      if(stream?.item===item){
        stream.lastVerified=performance.now();
        stream.verified=size;
        updatePickupStatus();
      }
      if (!item.text && p.pipeline) showIncoming(x, item.layout, item.size, size);
      parts = [];
      buffered = 0;
      if (size === item.size) {
        if (item.layout?.live && (!boardPeer(x) || !canRevise(x))) { clear(); return; }
        const body = new Blob(blocks);
        const text = item.text ? await body.text() : "";
        if (meta !== item || peers.get(x) !== p || p.dc !== d || spaceExpired()) return;
        removeIncoming(x, item.layout?.live);
        receive(
          item.text ? text : new File([body], item.name, { type: item.type }),
          item,
          x,
        );
        clear();
        say("Received · bytes verified");
      } else say("Receiving " + size + " of " + item.size + " bytes");
      d.send(JSON.stringify({ ack: m.token }));
    } catch {
      clear();
      d.close();
      say("Transfer interrupted. Rejoin and retry.");
    }
  };
  let incoming = Promise.resolve();
  d.onmessage = (event) => {
    const next = incoming.then(() => handleMessage(event));
    incoming = next.catch(() => {});
    return next;
  };
}
async function transfer(p, b, v, layout, progress = null, signal) {
  const d = p.dc, stream = p.live;
  function check() {
    signal?.throwIfAborted();
    if (((layout.live || layout.revision) && !canModifyBoard()) || p.dc !== d || reconnecting || ws?.readyState !== 1 || !state ||
      (state.end && Date.now() >= state.end) ||
      (layout.live ? !stream || stream !== p.live || ![...peers.values()].includes(p) : v !== version) ||
      d.readyState !== "open") throw Error("Transfer closed");
  }
  const negotiated = p.pc?.sctp?.maxMessageSize;
  const chunkSize = p.relay ? 524288
    : negotiated === 0 || negotiated >= 262144 ? 262144
    : negotiated >= 65536 ? 65536
    : negotiated >= 16384 ? Math.min(32768, negotiated) : 16384;
  const highWater = 8388608;
  const windowSize = p.pipeline ? (p.relay ? (p.fastRelay ? 8 : 4) : 16) : 1;
  const pending = [], acks = new Map();
  const cancel = () => { for (const finish of [...acks.values()]) finish(false); };
  signal?.addEventListener("abort",cancel,{once:true});
  p.blockAcks = acks;
  p.reject = cancel;
  function acknowledge(token) {
    return new Promise(resolve => {
      const finish = ok => {
        clearTimeout(timer);
        acks.delete(token);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), p.relay ? 120000 : 30000);
      acks.set(token, finish);
    });
  }
  async function completeFirst() {
    const { ack, end } = pending.shift();
    if (!await ack) throw Error("Verification timed out");
    check();
    if (progress?.file) progress.verified = end;
    else if (progress) {
      progress.value = end;
      progress.previousElementSibling.style.setProperty("--done", (end / progress.max) * 360 + "deg");
      progress.title = end + " bytes verified";
    }
  }
  try {
    check();
    d.send(JSON.stringify({ layout, name: b.name, type: b.type, size: b.size, text: !(b instanceof File) }));
    for (let offset = 0; offset < b.size || offset === 0; offset += blockSize) {
      const block = b.slice(offset, offset + blockSize), digest = await hash(block);
      for (let off = 0; off < block.size; off += chunkSize) {
        const deadline = Date.now() + 30000;
        while (d.bufferedAmount > highWater) {
          if (Date.now() > deadline) throw Error("Send buffer stalled");
          check();
          await new Promise(resolve => {
            if (!d.addEventListener) return setTimeout(resolve, 8);
            let timer;
            const done = () => {
              clearTimeout(timer);
              d.removeEventListener("bufferedamountlow", done);
              d.removeEventListener("close", done);
              resolve();
            };
            d.bufferedAmountLowThreshold = highWater / 2;
            d.addEventListener("bufferedamountlow", done, { once: true });
            d.addEventListener("close", done, { once: true });
            timer = setTimeout(done, 100);
            if (d.bufferedAmount <= highWater / 2 || d.readyState !== "open") done();
          });
        }
        const chunk = await block.slice(off, off + chunkSize).arrayBuffer();
        check();
        d.send(chunk);
      }
      check();
      const token = crypto.randomUUID(), ack = acknowledge(token);
      pending.push({ ack, end: offset + block.size });
      d.send(JSON.stringify({ done: true, token, hash: digest }));
      if (pending.length >= windowSize) await completeFirst();
    }
    while (pending.length) await completeFirst();
  } finally {
    cancel();
    signal?.removeEventListener("abort",cancel);
    if (p.blockAcks === acks) delete p.blockAcks;
    if (p.reject === cancel) delete p.reject;
  }
}

// Encrypted fallback. Only the temporary public keys and sealed frames go to the coordinator.
const encode64 = (bytes) => {
  let result = "";
  for (let i = 0; i < bytes.length; i += 8192)
    result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(result);
};
const decode64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function useRelay(p, x) {
  if (p.relay) return;
  const socket = ws,
    own = state.id,
    pub = state.keys[x];
  p.relay = true;
  const previous = p.dc;
  if (previous) {
    clearIncoming(x);
    previous.onclose = previous.onmessage = previous.onopen = null;
    previous.close();
    for (const finish of p.receipts.values()) finish(false);
    p.reject?.();
  }
  p.pc.onconnectionstatechange = p.pc.ondatachannel = null;
  p.pc.close();
  const key = await crypto.subtle.deriveKey(
    {
      name: "ECDH",
      public: await crypto.subtle.importKey(
        "raw",
        decode64(pub),
        { name: "ECDH", namedCurve: "P-256" },
        false,
        [],
      ),
    },
    (await socket.keys).privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  if (peers.get(x) !== p || socket !== ws) return;
  const utf = new TextEncoder(),
    decoder = new TextDecoder();
  const params = (from, to, n, iv) => ({
    name: "AES-GCM",
    iv,
    additionalData: utf.encode([socket.id, from, to, n].join("/")),
  });
  let seq = 0,
    seen = 0,
    queued = [],
    priority = [],
    timer,
    pumping = false,
    inFlight = 0;
  const dc = {
    readyState: "open",
    bufferedAmount: 0,
    send(data) {
      if (this.readyState !== "open") throw Error("Closed");
      const str = typeof data === "string",
        bytes = str ? utf.encode(data) : new Uint8Array(data);
      const packet = new Uint8Array(5 + bytes.length);
      packet[0] = Number(str);
      new DataView(packet.buffer).setUint32(1, bytes.length);
      packet.set(bytes, 5);
      if (str && (data.startsWith('{"announce":') || data.startsWith('{"cancelAnnounce":')))
        priority.push(packet);
      else queued.push(packet);
      this.bufferedAmount += packet.length;
      if (!timer) timer = setTimeout(pump, 8);
    },
    async accept(m) {
      if (m.seq <= seen) return;
      if (m.seq !== seen + 1) throw Error("Missing frame");
      const sealed = typeof m.box === "string" ? decode64(m.box) : new Uint8Array(m.box);
      const buffer = await crypto.subtle.decrypt(
        params(x, own, m.seq, sealed.subarray(0, 12)),
        key,
        sealed.subarray(12),
      );
      const view = new DataView(buffer);
      for (let at = 0; at < buffer.byteLength;) {
        const str = view.getUint8(at),
          end = at + 5 + view.getUint32(at + 1);
        if (end > buffer.byteLength) throw Error("Truncated frame");
        const part = buffer.slice(at + 5, end);
        await dc.onmessage({ data: str ? decoder.decode(part) : part });
        at = end;
      }
      seen = m.seq;
    },
    close() {
      if (dc.readyState === "closed") return;
      dc.readyState = "closed";
      clearTimeout(timer);
      dc.onclose?.();
    },
  };
  async function pump() {
    timer = null;
    if (
      pumping || inFlight >= (p.fastRelay ? 8 : 3) ||
      (!queued.length && !priority.length) ||
      socket !== ws ||
      peers.get(x) !== p ||
      dc.readyState !== "open"
    )
      return;
    pumping = true;
    let len = 0,
      n = 0;
    const source = priority.length ? priority : queued;
    while (n < source.length && len + source[n].length <= 530000)
      len += source[n++].length;
    if (!n) {
      dc.close();
      return;
    }
    const payload = new Uint8Array(len);
    let at = 0;
    for (const packet of source.splice(0, n)) {
      payload.set(packet, at);
      at += packet.length;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    try {
      const encrypted = await crypto.subtle.encrypt(
        params(own, x, ++seq, iv),
        key,
        payload,
      );
      const sealed = new Uint8Array(encrypted.byteLength + 12);
      sealed.set(iv);
      sealed.set(new Uint8Array(encrypted), 12);
      const action = { to: x, seq, box: p.fastRelay ? sealed : encode64(sealed) };
      inFlight++;
      pumping = false;
      socket.sendBox(action, () => socket === ws && peers.get(x) === p && dc.readyState === "open", p.fastRelay)
        .then(() => {
          dc.bufferedAmount -= len;
          inFlight--;
          pump();
        }, () => dc.close());
      pump();
    } catch {
      dc.close();
    }
  }
  bind(p, x, dc);
  if (p.fastRelay && socket.pullBoxes) {
    (async () => {
      let acknowledged = 0, idle = 0, failures = 0;
      while (socket === ws && peers.get(x) === p && dc.readyState === "open") {
        try {
          const frames = await socket.pullBoxes(x, acknowledged);
          for (const frame of frames) {
            if (dc.readyState !== "open") return;
            await dc.accept({ ...frame, from: x });
            acknowledged = frame.seq;
          }
          failures = 0;
          idle = frames.length ? 0 : Math.min(idle + 1, 3);
          if (idle) await new Promise(r => setTimeout(r, document.hidden ? 1200 : idle * 80));
        } catch {
          if (++failures >= 6) { dc.close(); return; }
          await new Promise(r => setTimeout(r, Math.min(4000,250*2**failures)));
        }
      }
    })();
  }
  render();
  syncBoards();
}
function requestFallback(p, x) {
  if (peers.get(x) === p && !p.relay && state?.keys?.[x] && ws?.keys)
    post({ to: x, fallback: true });
}

async function sendCompact(p, b, layout, signal) {
  signal?.throwIfAborted();
  const d = p.dc;
  const raw = await b.arrayBuffer(), digest = await hashBytes(raw);
  signal?.throwIfAborted();
  if (
    p.dc !== d ||
    d.readyState !== "open" ||
    !p.live ||
    ![...peers.values()].includes(p) ||
    reconnecting ||
    ws?.readyState !== 1 ||
    !state ||
    (state.end && Date.now() >= state.end)
  )
    throw Error();
  const frame = JSON.stringify({
    layout,
    compact: {
      text: !(b instanceof File),
      name: b.name,
      type: b.type,
      data: encode64(new Uint8Array(raw)),
      digest,
    },
  });
  await new Promise((resolve, reject) => {
    const finish = (ok) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      p.receipts.delete(layout.key);
      if(ok && !signal?.aborted && p.dc===d && d.readyState==="open" && !spaceExpired() && !reconnecting && ws?.readyState===1 && [...peers.values()].includes(p))resolve();
      else reject(Error("Receipt unconfirmed"));
    };
    const timer = setTimeout(() => finish(false), 30000);
    const abort = () => finish(false);
    signal?.addEventListener("abort", abort, {once:true});
    p.receipts.set(layout.key, finish);
    try {
      d.send(frame);
    } catch {
      finish(false);
    }
  });
}
