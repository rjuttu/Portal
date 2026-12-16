import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./server.mjs";
function client(origin) {
  const secret = crypto.randomUUID();
  let id;
  return async (action = {}, from = origin, ack = undefined, fastRelay = false) => {
    const response = await fetch(origin + "/signal", {
      method: "POST",
      headers: { "content-type": "application/json", origin: from },
      body: JSON.stringify({ secret, id, action, ack, fastRelay }),
    });
    const data = await response.json();
    if (data.id) id = data.id;
    return data;
  };
}

test("Fast relay isolates recipients, orders frames and deletes acknowledged data", async (t) => {
  const base = await start(t), host = client(base), guest = client(base);
  const pub = "A".repeat(88), capabilities = { pub, fastRelay: true };
  const { state } = await host({ create: true, ...capabilities });
  const pending = await guest({ join: state.code, ...capabilities });
  const admitted = await host({ approve: pending.state.words });
  const [owner, id] = admitted.state.users;
  const fast = (client, action) => client(action, base, undefined, true);
  assert.ok((await fast(guest, { pull: true, from: owner, ackSeq: 0 })).error);
  await host({ to: id, fallback: true });
  assert.equal((await fast(host, { to: id, seq: 2, box: "second" })).accepted, true);
  assert.deepEqual((await fast(guest, { pull: true, from: owner, ackSeq: 0 })).frames, []);
  assert.equal((await fast(host, { to: id, seq: 1, box: "first" })).accepted, true);
  assert.deepEqual((await fast(guest, { pull: true, from: owner, ackSeq: 0 })).frames,
    [{ seq: 1, box: "first" }, { seq: 2, box: "second" }]);
  assert.deepEqual((await fast(guest, { pull: true, from: owner, ackSeq: 2 })).frames, []);
  assert.equal((await fast(host, { to: id, seq: 1, box: "first" })).accepted, true);
  assert.deepEqual((await fast(guest, { pull: true, from: owner, ackSeq: 2 })).frames, []);
  await host({ access: { [id]: "Remove" } });
  assert.ok((await fast(guest, { pull: true, from: owner, ackSeq: 2 })).error);
});

test("Relay accepts frames in order and deduplicates retries", async (t) => {
  const base = await start(t), host = client(base), guest = client(base);
  const pub = "A".repeat(88);
  const { state } = await host({ create: true, pub });
  const pending = await guest({ join: state.code, pub });
  const admitted = await host({ approve: pending.state.words });
  const id = admitted.state.users[1];
  await host({ to: id, fallback: true });
  assert.equal((await host({ to: id, seq: 2, box: "second" })).backpressure, true);
  await host({ to: id, seq: 1, box: "first" });
  await host({ to: id, seq: 1, box: "first" });
  await host({ to: id, seq: 2, box: "second" });
  const first = (await guest()).message;
  assert.equal(first.seq, 1);
  const second = (await guest({}, base, first.mid)).message;
  assert.equal(second.seq, 2);
  assert.equal((await guest({}, base, second.mid)).message, undefined);
});
test("Portal shell, workspace and bundled assets", async (t) => {
  const base = await start(t);
  for (const route of ["/", "/board"]) {
    const html = await (await fetch(base + route)).text();
    assert.match(html, /<title>Portal/);
    assert.match(html, /Scan|Invite/);
    assert.equal((html.match(/id="pad"/g) || []).length, 1);
    for (const [, src] of html.matchAll(/<script src="(.*?)"/g))
      assert.equal((await fetch(base + src)).status, 200, src);
  }
  for (const route of ["/192.png", "/512.png", "/app.webmanifest", "/sw.js"])
    assert.equal((await fetch(base + route)).status, 200);
  for (const route of ["/.env", "/package.json", "/signal.mjs", "/.git/config"])
    assert.equal((await fetch(base + route)).status, 404);
});
test("Admission, host-only permissions, PIN reuse and removal", async (t) => {
  const base = await start(t),
    host = client(base),
    guest = client(base);
  const { state } = await host({ create: true, alias: "Nova" });
  assert.match(state.code, /^\d{6}$/);
  const pending = await guest({ join: state.code, alias: "Ion" });
  assert.deepEqual(Object.keys(pending.state), ["words"]);
  assert.match(pending.state.words, /^Portal \d{6}$/);
  assert.equal((await host()).state.users.length, 1);
  const admitted = await host({ approve: pending.state.words });
  const [owner, id] = admitted.state.users;
  assert.equal(admitted.state.roles[id], "Edit");
  assert.equal(admitted.state.names[id], "Ion");
  assert.ok((await client(base)({ join: state.code })).error);
  assert.equal(
    (await guest({ access: { [owner]: "Remove" } })).state.users.length,
    2,
  );
  await host({ access: { [id]: "View" } });
  assert.equal((await guest()).state.roles[id], "View");
  await host({ access: { [id]: "Remove" } });
  assert.ok((await guest()).error);
});
test("Cross-origin requests and locked invitations fail", async (t) => {
  const base = await start(t),
    host = client(base);
  assert.ok(
    (await client(base)({ create: true }, "https://other.invalid")).error,
  );
  const { state } = await host({ create: true });
  await host({ lock: true });
  assert.ok((await client(base)({ join: state.code })).error);
});
