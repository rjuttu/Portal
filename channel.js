import QR from "qrcode";
class PortalChannel {
  readyState = 0;
  secret = crypto.randomUUID();
  out = [];
  last = "";
  active = false;
  constructor() {
    this.keys = crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      false,
      ["deriveKey"],
    );
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
    }, 0);
  }
  send(text) {
    this.out.push(JSON.parse(text));
    this.poll();
  }
  async relayRequest(action, bytes = new Uint8Array()) {
    const meta = new TextEncoder().encode(JSON.stringify({ secret: this.secret, id: this.id, action }));
    const size = new DataView(new ArrayBuffer(4));
    size.setUint32(0, meta.length);
    return fetch("/relay", {
      method: "POST", headers: { "Content-Type": "application/octet-stream" },
      body: new Blob([size.buffer, meta, bytes]), signal: AbortSignal.timeout(12000),
    });
  }
  // Relay frames independently of the control poll. Sequence numbers preserve
  // ordering even when HTTP responses arrive out of order.
  async sendBox(action, isOpen, fastRelay = false) {
    if (fastRelay && this.batchRelay && action.box instanceof Uint8Array && action.box.byteLength > 16384) {
      return new Promise((resolve, reject) => {
        this.batches ??= new Map();
        let batch = this.batches.get(action.to);
        if (!batch) {
          batch = [];
          this.batches.set(action.to, batch);
          batch.timer = setTimeout(() => this.flushBatch(action.to, batch), 3);
        }
        batch.push({ action, isOpen, resolve, reject });
        if (batch.length === 4) this.flushBatch(action.to, batch);
      });
    }
    return this.sendBoxSingle(action, isOpen, fastRelay);
  }
  async flushBatch(to, batch) {
    if (this.batches.get(to) !== batch) return;
    clearTimeout(batch.timer);
    this.batches.delete(to);
    const active = batch.filter(item => item.isOpen() && this.readyState === 1);
    for (const item of batch) if (!active.includes(item)) item.reject(Error("Relay closed"));
    if (!active.length) return;
    if (active.length > 1) {
      try {
        const frames = active.map(item => item.action.box);
        const response = await this.relayRequest({
          to, batch: active.map(item => item.action.seq), sizes: frames.map(frame => frame.byteLength),
        }, new Blob(frames));
        if (response.ok && (await response.json()).accepted) {
          for (const item of active) item.resolve();
          return;
        }
      } catch {}
    }
    // Retry individually on an older server, backpressure or a network error.
    for (const item of active)
      this.sendBoxSingle(item.action, item.isOpen, true).then(item.resolve, item.reject);
  }
  async sendBoxSingle(action, isOpen, fastRelay = false) {
    let attempt = 0;
    while (this.readyState === 1 && isOpen()) {
      try {
        let response;
        if (fastRelay) {
          const { box, ...head } = action;
          const bytes = typeof box === "string" ? Uint8Array.from(atob(box), c => c.charCodeAt(0)) : box;
          response = await this.relayRequest(head, bytes);
        }
        if (!response || response.status === 404) {
          let box = action.box;
          if (typeof box !== "string") {
            let text = "";
            for (let i = 0; i < box.length; i += 8192)
              text += String.fromCharCode(...box.subarray(i, i + 8192));
            box = btoa(text);
          }
          response = await fetch("/signal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret: this.secret, id: this.id, action: {...action, box}, relayOnly: true, fastRelay }),
          signal: AbortSignal.timeout(12000),
          });
        }
        if (response.ok) {
          const data = await response.json();
          if (data.accepted && !data.backpressure) return;
          if (data.error && data.error !== "Space busy. Retry shortly.")
            throw Error(data.error);
        }
      } catch (error) {
        if (error.message === "Space closed or disconnected.") throw error;
      }
      const delay = Math.min(500, 20 * 2 ** Math.min(attempt++, 5));
      await new Promise(resolve => setTimeout(resolve, delay + Math.random() * 15));
    }
    throw Error("Relay closed");
  }
  async pullBoxes(from, ackSeq) {
    const action = { pull: true, from, ackSeq };
    let response = await this.relayRequest(action);
    if (response.ok && response.headers.get("content-type")?.startsWith("application/octet-stream")) {
      const bytes = await response.arrayBuffer(), view = new DataView(bytes), frames = [];
      for (let at = 0; at < bytes.byteLength;) {
        if (at + 8 > bytes.byteLength) throw Error("Invalid relay response");
        const seq = view.getUint32(at), size = view.getUint32(at + 4);
        if (size > 530000 || at + 8 + size > bytes.byteLength) throw Error("Invalid relay response");
        frames.push({ seq, box: bytes.slice(at + 8, at + 8 + size) });
        at += 8 + size;
      }
      return frames;
    }
    if (response.status === 404) response = await fetch("/signal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: this.secret, id: this.id, fastRelay: true,
        action: { pull: true, from, ackSeq } }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error("Relay unavailable");
    const data = await response.json();
    if (data.error) throw Error(data.error);
    return data.frames;
  }
  close() {
    this.readyState = 3;
    clearTimeout(this.timer);
  }
  leave(endSpace = false) {
    const id = this.id, secret = this.secret;
    this.close();
    if (!id) return Promise.resolve();
    return fetch("/signal", {
      method: "POST", keepalive: true,
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({id, secret, action: endSpace ? {leave: true} : {depart: true}}),
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  }
  nextDelay() {
    if (this.failures) return Math.min(2000, this.failures * 400);
    if (this.blocked) return 15;
    if (this.out.length || this.fast) return 0;
    const now = Date.now();
    if (now < this.handshakeUntil) return 45;
    if (now < this.relayBusyUntil) return 10;
    if (now < this.until) return 65;
    if (now < this.waitUntil) return 200;
    return this.relayActive && !document.hidden ? 180 : 1200;
  }
  async poll() {
    if (this.active || this.readyState !== 1) return;
    this.active = true;
    clearTimeout(this.timer);
    const action = this.out.shift();
    try {
      if (!this.id && action)
        action.pub = btoa(
          String.fromCharCode(
            ...new Uint8Array(
              await crypto.subtle.exportKey("raw", (await this.keys).publicKey),
            ),
          ),
        );
      const res = await fetch("/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: this.secret,
          id: this.id,
          action,
          ack: this.ack,
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (this.readyState !== 1) return;
      if (data.error) {
        this.close();
        return this.onmessage({ data: JSON.stringify({ error: data.error }) });
      }
      this.relayActive = data.state.users?.some((id) => data.state.via?.[id]);
      this.batchRelay = data.state.batchRelay === true;
      this.blocked = data.backpressure;
      if (data.backpressure) this.out.push(action);
      else if (action?.sent) {
        action.sent();
        delete action.sent;
      }
      // Burst only during admission, negotiation and active delivery.
      if (action?.join || action?.create || action?.invite)
        this.waitUntil = Date.now() + 15000;
      if (
        action?.approve ||
        action?.fallback ||
        data.message?.signal ||
        (data.state.users?.length > 1 &&
          data.state.users.join() !== this.members)
      ) {
        this.handshakeUntil = Date.now() + 2500;
        this.waitUntil = 0;
      }
      this.members = data.state.users?.join();
      if (data.message || action?.box) this.until = Date.now() + 3500;
      if (data.message?.box || action?.box)
        this.relayBusyUntil = Date.now() + 600;
      this.fast = data.more;
      this.id = data.id;
      const state = JSON.stringify(data.state);
      if (state !== this.last) {
        this.last = state;
        if (data.state.code)
          data.state.qr = await QR.toDataURL(
            location.origin + "/#" + data.state.code,
            { scale: 5 },
          );
        await this.onmessage({ data: JSON.stringify(data.state) });
      }
      if (data.message && data.message.mid !== this.ack) {
        await this.onmessage({ data: JSON.stringify(data.message) });
        this.ack = data.message.mid;
      }
      this.failures = 0;
    } catch {
      this.failures = (this.failures || 0) + 1;
      if (this.failures > 3 || !this.id) {
        this.close();
        return this.onmessage({
          data: JSON.stringify({
            error: "Connection interrupted. Rejoin to retry.",
          }),
        });
      }
      if (action) this.out.unshift(action);
    } finally {
      this.active = false;
      if (this.readyState === 1)
        this.timer = setTimeout(() => this.poll(), this.nextDelay());
    }
  }
}
window.PortalChannel = PortalChannel;
import "./scan.js";
