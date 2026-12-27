const ttl = 90000;
// Keep admission order within each access level. Recipients cannot inherit a Board.
function nextHost(users){
  for(const role of ["Owner","Edit","Comment","View"]){
    const member=users.find(p=>p.role===role);
    if(member)return member;
  }
}
function promote(users,member){
  users.unshift(...users.splice(users.indexOf(member),1));
  member.role="Host";
}
export const maxSpaceMembers = 32, inviteMinutes = 5;
const presenceColors = ["#7545d3","#c45c13","#08775e","#2765c4","#b52c68","#657321","#087e91","#9850a4","#5c4ac7","#8b39d1","#aa398f","#d04762","#b74330","#b35b20","#946218","#76651a","#4c792d","#23834e","#087867","#087f83","#08719e","#2861a8","#4053b9","#6549a5","#774994","#874d78","#93534e","#735d42","#50687c","#426f69","#5b6585","#535366"];
const validColor = color => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color);
const newId = () => crypto.randomUUID();
const pin = () =>
  String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(
    6,
    "0",
  );
const fail = (error) => ({ error });
const digest = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
export async function signal(request, DB, binaryFrames = null) {
  if (
    request.method !== "POST" ||
    request.headers.get("origin") !== new URL(request.url).origin ||
    request.headers.get("content-type") !== "application/json"
  )
    return fail("Invalid origin.");
  const raw = await request.text();
  if (raw.length > 720000) return fail("Invalid request.");
  let payload;
  try { payload = JSON.parse(raw); } catch { return fail("Invalid request."); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return fail("Invalid request.");
  const { id, secret, action: m = {}, ack, relayOnly, fastRelay } = payload;
  if (!m || typeof m !== "object" || Array.isArray(m) ||
      (id != null && (typeof id !== "string" || id.length !== 36)) ||
      (m.join !== undefined && typeof m.join !== "string") ||
      (m.create !== undefined && typeof m.create !== "boolean"))
    return fail("Invalid request.");
  if (!/^[a-f0-9-]{36}$/.test(secret) || typeof secret !== "string")
    return fail("Invalid session.");
  const key = await digest(secret),
    now = Date.now();
  const run = (sql, ...v) => DB.prepare(sql).bind(...v);
  const valid = (t) =>
    t === 0 || (Number.isSafeInteger(t) && t > now && t < 8640000000000000);
  const alias =
    typeof m.alias === "string"
      ? m.alias
          .replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, "")
          .trim()
          .slice(0, 32)
      : "";
  const member = () => ({
    pub: typeof m.pub === "string" && m.pub.length === 88 ? m.pub : null,
    alias,
    chat: m.chat === true,
    previews: m.previews === true,
    compact: m.compact === true,
    revisions: m.revisions===true,
    geometry: m.geometry === true,
    pipeline: m.pipeline === true,
    fastRelay: m.fastRelay === true,
    instant: m.instant === true,
    color: validColor(m.color) ? m.color.toLowerCase() : null,
    activeAt: now,
    idle: false,
    auto: m.auto === true,
    key,
    id: newId(),
    seen: now,
    role: "View",
    queue: [],
  });
  const stale = "Space closed or disconnected.";
  // Store sealed data frames separately from the small Space control record.
  // Every read and write is authorized against current Space membership.
  if (fastRelay === true) {
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return fail(stale);
    const row = await run("SELECT value,expires FROM spaces WHERE id=?", id).first();
    if (!row || row.expires <= now) return fail(stale);
    const s = JSON.parse(row.value);
    if (!s.users || (s.end && s.end <= now) || s.users[0].seen + ttl <= now)
      return fail(stale);
    const user = s.users.find(p => p.key === key && p.seen + ttl > now);
    const peer = s.users.find(p => p.id === (m.pull ? m.from : m.to) && p.seen + ttl > now);
    if (!user || !peer || user === peer || !user.via?.[peer.id] ||
      !user.fastRelay || !peer.fastRelay) return fail(stale);
    const sender = m.pull ? peer.id : user.id;
    const recipient = m.pull ? user.id : peer.id;
    const prefix = "relay:" + id + ":" + sender + ":" + recipient + ":";
    const ackId = prefix + "ack";
    const saved = await run("SELECT value FROM spaces WHERE id=?", ackId).first();
    let received = saved ? Number(saved.value) : 0;
    if (binaryFrames && Array.isArray(m.batch) && !m.pull) {
      if (!binaryFrames.length || binaryFrames.length > 4 || m.batch.length !== binaryFrames.length)
        return fail("Invalid relay batch.");
      const writes = [];
      for (let i = 0; i < binaryFrames.length; i++) {
        const seq = m.batch[i], bytes = binaryFrames[i];
        if (!Number.isSafeInteger(seq) || seq < 1 || seq > 1000000000 ||
          !bytes.length || bytes.length > 530000) return fail("Invalid relay frame.");
        if (seq > received + 8) return { backpressure: true };
        if (seq <= received) continue;
        const box = relayBase64(bytes);
        writes.push(run("INSERT OR IGNORE INTO spaces(id,pin,value,expires,rev) VALUES(?,NULL,?,?,0)",
          prefix + seq, JSON.stringify({seq, box}), now + 120000));
      }
      if (writes.length) await DB.batch(writes);
      return { accepted: true };
    }
    if (m.pull === true) {
      if (!Number.isSafeInteger(m.ackSeq) || m.ackSeq < 0 || m.ackSeq > received + 8)
        return fail("Invalid relay acknowledgment.");
      if (m.ackSeq > received) {
        const ids = Array.from({length: m.ackSeq - received}, (_, i) => prefix + (received + i + 1));
        await DB.batch([
          run("INSERT INTO spaces(id,pin,value,expires,rev) VALUES(?,NULL,?,?,0) ON CONFLICT(id) DO UPDATE SET value=excluded.value,expires=excluded.expires",
            ackId, String(m.ackSeq), now + 86400000),
          run("DELETE FROM spaces WHERE id IN (" + ids.map(() => "?").join(",") + ")", ...ids),
        ]);
        received = m.ackSeq;
      }
      const ids = Array.from({length: 4}, (_, i) => prefix + (received + i + 1));
      const rows = await run(
        "SELECT value FROM spaces WHERE id IN (?,?,?,?) AND expires>?",
        ...ids, now,
      ).all();
      const bySequence = new Map(rows.results.map(row => {
        const frame = JSON.parse(row.value);
        return [frame.seq, frame];
      }));
      const frames = [];
      for (let i = 1; i <= 4; i++) {
        const frame = bySequence.get(received + i);
        if (!frame) break;
        frames.push(frame);
      }
      return { frames };
    }
    if (!Number.isSafeInteger(m.seq) || m.seq < 1 || m.seq > 1000000000 ||
      typeof m.box !== "string" || m.box.length > 710000)
      return fail("Invalid relay frame.");
    if (m.seq <= received) return { accepted: true };
    if (m.seq > received + 8) return { backpressure: true };
    await run("INSERT OR IGNORE INTO spaces(id,pin,value,expires,rev) VALUES(?,NULL,?,?,0)",
      prefix + m.seq, JSON.stringify({seq: m.seq, box: m.box}), now + 120000).run();
    return { accepted: true };
  }
  let admissionKey;
  if (!id) {
    if (!m.create && !/^\d{6}$/.test(m.join))
      return fail("Use a six-digit invitation.");
    const rate = await digest(
      (request.headers.get("cf-connecting-ip") || "local") +
        Math.floor(now / 60000),
    );
    const count = await run(
      "INSERT INTO attempts(id,hits,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1 RETURNING hits",
      rate,
      now + 60000,
    ).first();
    if (count.hits > 30) return fail("Try again in a minute.");
    if (!m.create) {
      const windowMs = 15 * 60_000;
      admissionKey = await digest("entry:" + (request.headers.get("cf-connecting-ip") || "local") + ":" + Math.floor(now/windowMs));
      const attempt = await run(
        "INSERT INTO attempts(id,hits,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1 RETURNING hits",
        admissionKey, now + windowMs,
      ).first();
      if (attempt.hits > 5) return fail("Too many entry attempts. Try again in up to 15 minutes.");
    }
    await DB.batch([
      run("DELETE FROM spaces WHERE expires<=?", now),
      run("DELETE FROM attempts WHERE expires<=?", now),
    ]);
  }
  for (let tries = 0; tries < 6; tries++) {
    let row,
      s,
      user,
      changed = false,
      backpressure = false,
      relayAccepted = false;
    if (!id && m.create) {
      user = member();
      user.color ||= presenceColors[0];
      user.role = "Host";
      s = {
        users: [user],
        code: pin(),
        transferOnly: m.transferOnly === true,
        until: now + inviteMinutes * 60000,
        end: valid(m.end) ? m.end : now + 3600000,
      };
      row = { id: newId(), rev: -1 };
      changed = true;
    } else {
      row = await run(
        id
          ? "SELECT * FROM spaces WHERE id=?"
          : "SELECT * FROM spaces WHERE pin=?",
        id || m.join,
      ).first();
      if (!row || row.expires <= now)
        return fail(id ? stale : "Invitation unavailable.");
      s = JSON.parse(row.value);
      if (s.end && s.end <= now)return fail(stale);
      const expiredHost=s.users[0].seen + ttl <= now;
      const lock = () => {
        s.code = null;
        s.pending = null;
        changed = true;
      };
      if (
        (s.code && s.until <= now) ||
        (s.pending && s.pending.seen + 60000 < now)
      )
        lock();
      s.users = s.users.filter((p) => {
        if (p.seen + ttl <= now) {
          changed = true;
          return false;
        }
        return true;
      });
      if(expiredHost){
        const successor=nextHost(s.users);
        if(!successor)return fail(stale);
        promote(s.users,successor);
        lock();
      }
      if (!id) {
        if (!s.code || s.pending || s.users.length >= maxSpaceMembers)
          return fail("Invitation unavailable or busy.");
        // Accepted entry requests do not consume the failed-entry budget.
        if (admissionKey) {
          await run("UPDATE attempts SET hits=hits-1 WHERE id=?", admissionKey).run();
          admissionKey = null;
        }
        user = member();
        user.color ||= presenceColors.find(c => !s.users.some(p => p.color === c)) ||
          presenceColors[s.users.length % presenceColors.length];
        user.words = "Portal " + pin();
        s.pending = user;
        changed = true;
      } else {
        user = s.users.find((p) => p.key === key);
        if (!user && s.pending?.key === key) user = s.pending;
        if (!user) return fail(stale);
        if (alias && user.alias !== alias) {
          user.alias = alias;
          changed = true;
        }
        const host = user === s.users[0];
        if (validColor(m.color) && user.color !== m.color.toLowerCase()) {
          user.color = m.color.toLowerCase();
          changed = true;
        }
        if (m.presence === "Active" || m.presence === "Idle") {
          const idle = m.presence === "Idle";
          if (user.idle !== idle || (!idle && now - (user.activeAt || 0) >= 15000)) {
            user.idle = idle;
            if (!idle) user.activeAt = now;
            changed = true;
          }
        }
        if (now - user.seen > 12000) {
          user.seen = now;
          changed = true;
        }
        if (ack && user.queue[0]?.mid === ack) {
          user.queue.shift();
          changed = true;
        }
        if (m.depart) {
          const successor=host && nextHost(s.users.slice(1));
          if (host && !successor) {
            await DB.batch([
              run("DELETE FROM spaces WHERE id=?", id),
              run("DELETE FROM spaces WHERE id LIKE ?", "relay:" + id + ":%"),
            ]);
            return fail("Space ended.");
          }
          if (user === s.pending) lock();
          else {
            s.users = s.users.filter(p => p !== user);
            if (host) {
              promote(s.users,successor);
              lock();
            }
          }
          changed = true;
        }
        if (m.leave && !m.depart) {
          if (host) {
            await DB.batch([
              run("DELETE FROM spaces WHERE id=?", id),
              run("DELETE FROM spaces WHERE id LIKE ?", "relay:" + id + ":%"),
            ]);
            return fail("Space ended.");
          }
          if (user === s.pending) lock();
          else s.users = s.users.filter((p) => p !== user);
          changed = true;
        }
        const peer = s.users.find((p) => p.id === m.to);
        if (
          user !== s.pending &&
          peer &&
          m.signal &&
          ["offer", "answer"].includes(m.signal.type) &&
          typeof m.signal.sdp === "string" &&
          m.signal.sdp.length < 24000 &&
          peer.queue.length < 4
        ) {
          peer.queue.push({
            mid: newId(),
            from: user.id,
            signal: { type: m.signal.type, sdp: m.signal.sdp },
          });
          changed = true;
        }
        if (
          s.users.includes(user) &&
          peer &&
          peer !== user &&
          peer.pub &&
          user.pub
        ) {
          if (m.fallback === true) {
            user.via ??= {};
            peer.via ??= {};
            if (!user.via[peer.id]) {
              user.via[peer.id] = true;
              peer.via[user.id] = true;
              changed = true;
            }
          }
          if (
            user.via?.[peer.id] &&
            typeof m.box === "string" &&
            m.box.length <= 710000 &&
            Number.isSafeInteger(m.seq)
          ) {
            user.sent ??= {};
            const next = (user.sent[peer.id] || 0) + 1;
            if (m.seq > 0 && m.seq < next) relayAccepted = true;
            if (m.seq > next) backpressure = true;
            if (m.seq === next) {
              const queuedBytes = s.users.reduce((total, member) =>
                total + member.queue.reduce((n, message) => n + (message.box?.length || 0), 0), 0);
              if (peer.queue.length >= 3 || queuedBytes + m.box.length > 1450000) backpressure = true;
              else {
                peer.queue.push({
                  mid: newId(),
                  from: user.id,
                  seq: m.seq,
                  box: m.box,
                });
                user.sent[peer.id] = m.seq;
                relayAccepted = true;
                changed = true;
              }
            }
          }
        }
        if ((host || user.role==="Owner") && !m.depart) {
          if (m.lock) lock();
          if (m.invite && s.users.length < maxSpaceMembers) {
            lock();
            s.code = pin();
            s.transferOnly = m.transferOnly === true;
            s.until = now + inviteMinutes * 60000;
          }
          if (valid(m.end)) {
            s.end = m.end;
            changed = true;
          }
          if (s.pending && m.approve === s.pending.words) {
            if (
              host && m.offer?.type === "offer" &&
              typeof m.offer.sdp === "string" &&
              m.offer.sdp.length < 24000
            ) {
              s.pending.prepared = true;
              s.pending.queue.push({
                mid: newId(),
                from: user.id,
                signal: { type: "offer", sdp: m.offer.sdp },
              });
            }
            s.pending.role = s.transferOnly || m.transferOnly === true ? "Transfer" :
              m.admitRole===undefined ? "Edit" :
              (host?["Owner","Edit","Comment","View"]:["Edit","Comment","View"]).includes(m.admitRole) ? m.admitRole : "View";
            s.users.push(s.pending);
            lock();
          }
          if (m.access && typeof m.access === "object") {
            for (const target of s.users.slice(1)) {
              if(target===user || (!host && target.role==="Owner"))continue;
              const role = m.access[target.id];
              if (target.role !== "Transfer" && (host?["Owner","View","Comment","Edit"]:["View","Comment","Edit"]).includes(role)) {
                target.role = role;
                changed = true;
              }
              if (role === "Remove") {
                s.users = s.users.filter((t) => t !== target);
                changed = true;
              }
            }
          }
          if (peer && peer!==s.users[0] && (host || peer.role!=="Owner") && !Object.is(peer, user)) {
            if (m.remove) {
              s.users = s.users.filter((p) => p !== peer);
              changed = true;
            }
            if (peer.role !== "Transfer" && ["View", "Comment", "Edit"].includes(m.role)) {
              peer.role = m.role;
              changed = true;
            }
          }
        }
      }
    }
    if (changed) {
      const expiry = Math.min(
        s.end || Number.MAX_SAFE_INTEGER,
        Math.max(...s.users.filter(p=>p.role!=="Transfer").map(p=>p.seen)) + ttl,
      );
      const result = await (
        row.rev === -1
          ? run(
              "INSERT OR IGNORE INTO spaces(id,pin,value,expires,rev) VALUES(?,?,?,?,0)",
              row.id,
              s.code,
              JSON.stringify(s),
              expiry,
            )
          : run(
              "UPDATE OR IGNORE spaces SET pin=?,value=?,expires=?,rev=rev+1 WHERE id=? AND rev=?",
              s.code,
              JSON.stringify(s),
              expiry,
              row.id,
              row.rev,
            )
      ).run();
      if (!result.meta.changes) continue;
    }
    if (m.leave || m.depart) return fail("Left space.");
    if (relayOnly === true && typeof m.box === "string")
      return { accepted: relayAccepted, backpressure };
    const state =
      user === s.pending
        ? { words: user.words, ...(s.transferOnly ? {transferOnly:true, sender:s.users[0].alias} : {}) }
        : {
            users: s.users.map((p) => p.id),
            prepared: s.users.filter((p) => p.prepared).map((p) => p.id),
            via: user.via || {},
            keys: Object.fromEntries(s.users.map((p) => [p.id, p.pub])),
            names: Object.fromEntries(s.users.map((p) => [p.id, p.alias])),
            colors: Object.fromEntries(s.users.map((p, i) => [p.id, p.color || presenceColors[i % presenceColors.length]])),
            presence: Object.fromEntries(s.users.map(p => [p.id, p.idle || now - (p.activeAt || p.seen) > 60000 ? "Idle" : "Active"])),
            chat: s.users.filter(p=>p.chat).map(p=>p.id),
            previews: s.users.filter((p) => p.previews).map((p) => p.id),
            compact: s.users.filter((p) => p.compact).map((p) => p.id),
            revisions: s.users.filter(p=>p.revisions).map(p=>p.id),
            geometry: s.users.filter((p) => p.geometry).map((p) => p.id),
            pipeline: s.users.filter((p) => p.pipeline).map((p) => p.id),
            fastRelay: s.users.filter((p) => p.fastRelay).map((p) => p.id),
            batchRelay: true,
            capacity: maxSpaceMembers,
            instant: s.users.filter((p) => p.instant).map((p) => p.id),
            auto: s.users.filter((p) => p.auto).map((p) => p.id),
            roles: Object.fromEntries(s.users.map((p) => [p.id, p.role])),
            id: user.id,
            end: s.end,
            ...(user === s.users[0] || user.role==="Owner"
              ? {
                  ...(user===s.users[0]?{resume:true}:{}),
                  code: s.code,
                  transferOnly: !!s.code && !!s.transferOnly,
                  until: s.until,
                  applicantId: s.pending?.id,
                  applicant: s.pending?.alias,
                  pending: s.pending?.words || "",
                }
              : {}),
          };
    return {
      id: row.id,
      state,
      backpressure,
      message: user.queue[0],
      more: user.queue.length > 1,
    };
  }
  return fail("Space busy. Retry shortly.");
}

export {digest,validColor,newId};

export function relayBase64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
