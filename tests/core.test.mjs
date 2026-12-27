import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./server.mjs";
test("Spaces support multiple participants, presence and host handoff", async (t) => {
  const base = await start(t), host = client(base), guests = Array.from({length:4}, () => client(base));
  let {state} = await host({create:true,alias:"Host",color:"#7545d3"});
  for (const [i, guest] of guests.entries()) {
    const pending = await guest({join:state.code,alias:"Guest " + i});
    assert.ok(pending.state.words);
    const accepted = await host({approve:pending.state.words});
    assert.equal(accepted.state.users.length, i + 2);
    state = (await host({invite:true})).state;
  }
  const update = await guests[0]({color:"#123abc",presence:"Idle"});
  const guestId = update.state.id;
  state = (await host()).state;
  assert.equal(state.colors[guestId],"#123abc");
  assert.equal(state.presence[guestId],"Idle");
  await guests[0]({presence:"Active"});
  assert.equal((await host()).state.presence[guestId],"Active");
  await host({depart:true});
  const promoted = (await guests[0]()).state;
  assert.equal(promoted.users[0],guestId);
  assert.equal(promoted.resume,true);
  assert.equal(promoted.users.length,4);
  assert.ok((await host()).error);
  assert.ok((await guests[0]({invite:true})).state.code);
});
test("Binary relay batches preserve order and enforce recipient access", async (t) => {
  const base = await start(t);
  function peer() {
    const secret = crypto.randomUUID();
    let id;
    return {
      async signal(action = {}) {
        const r = await fetch(base + "/signal", {method:"POST",
          headers:{"content-type":"application/json", origin:base},
          body:JSON.stringify({secret,id,action})});
        const data = await r.json(); if (data.id) id = data.id; return data;
      },
      async relay(action, payload = new Uint8Array()) {
        const meta = new TextEncoder().encode(JSON.stringify({secret,id,action}));
        const head = new DataView(new ArrayBuffer(4)); head.setUint32(0,meta.length);
        const r = await fetch(base + "/relay", {method:"POST",
          headers:{"content-type":"application/octet-stream",origin:base},
          body:new Blob([head.buffer,meta,payload])});
        if (r.headers.get("content-type")?.startsWith("application/octet-stream")) {
          const raw = new Uint8Array(await r.arrayBuffer()), view = new DataView(raw.buffer), frames = [];
          for (let at=0;at<raw.length;) {
            const seq=view.getUint32(at), size=view.getUint32(at+4);
            frames.push({seq,bytes:[...raw.slice(at+8,at+8+size)]}); at+=8+size;
          }
          return frames;
        }
        return r.json();
      }
    };
  }
  const host=peer(), guest=peer(), stranger=peer(), pub="A".repeat(88);
  const {state}=await host.signal({create:true,pub,fastRelay:true});
  const pending=await guest.signal({join:state.code,pub,fastRelay:true});
  const admitted=await host.signal({approve:pending.state.words});
  const [owner,id]=admitted.state.users;
  assert.equal(admitted.state.batchRelay,true);
  await host.signal({to:id,fallback:true});
  assert.equal((await host.relay({to:id,batch:[2,1],sizes:[2,2]},new Uint8Array([3,4,1,2]))).accepted,true);
  assert.deepEqual(await guest.relay({pull:true,from:owner,ackSeq:0}),
    [{seq:1,bytes:[1,2]},{seq:2,bytes:[3,4]}]);
  assert.ok((await stranger.relay({pull:true,from:owner,ackSeq:0})).error);
  assert.deepEqual(await guest.relay({pull:true,from:owner,ackSeq:2}),[]);
});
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
  for (const route of ["/", "/board", "/dashboard"]) {
    const response=await fetch(base+route);
    assert.match(response.headers.get("content-security-policy"),/script-src 'self'/);
    assert.match(response.headers.get("permissions-policy"),/microphone=\(\)/);
    const html=await response.text();
    assert.doesNotMatch(html,/<script>|\son\w+=/i);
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

test("Entry budget limits failed requests without blocking the host",async t=>{
  const base=await start(t), host=client(base);
  const {state}=await host({create:true});
  const expired=state.code==="000000"?"111111":"000000";
  for(let i=0;i<5;i++) assert.match((await client(base)({join:expired})).error,/unavailable/);
  assert.match((await client(base)({join:state.code})).error,/15 minutes/);
  assert.equal((await host()).state.users.length,1);
});
test("Invalid signal envelopes return a controlled response",async t=>{
  const base=await start(t);
  for(const body of ["null","{","[]",JSON.stringify({action:null})]){
    const r=await fetch(base+"/signal",{method:"POST",headers:{origin:base,"content-type":"application/json"},body});
    assert.equal((await r.json()).error,"Invalid request.");
  }
});

import {previewDatabase} from "../preview.mjs";
import {account} from "../account.mjs";
test("Hosted profiles isolate snapshots, require mutual friendship and support deletion",async t=>{
  const {DB,db}=previewDatabase();t.after(()=>db.close());
  const call=async(identity,op,params={})=>(await account(new Request("https://test.invalid/account",{
    method:"POST",headers:{origin:"https://test.invalid","content-type":"application/json"},
    body:JSON.stringify({op,...params})
  }),DB,identity)).json();
  assert.ok((await call(null,"list")).error);
  for(const user of ["one","two"])assert.ok((await call(user,"profile",{name:user,color:"#08775e"})).ok);
  const a=(await call("one","list")).profile.handle,b=(await call("two","list")).profile.handle;
  const {id}=await call("one","save",{handle:a,name:"Draft",body:"A".repeat(100)});
  assert.equal((await call("two","list")).boards.length,0);
  assert.ok((await call("two","read",{handle:b,id})).error);
  await call("two","delete",{handle:b,id});
  assert.equal((await call("one","read",{handle:a,id})).body.length,100);
  await call("one","request",{handle:a,id:b});
  await call("one","accept",{handle:a,id:b});
  assert.equal((await call("two","list")).people[0].accepted,0);
  await call("two","accept",{handle:b,id:a});
  assert.equal((await call("one","list")).people[0].accepted,1);
  const device=crypto.randomUUID();
  await call("one","remember",{handle:a,id:device,name:"Tablet"});
  assert.equal((await call("one","list")).devices.length,1);
  await call("one","forget",{handle:a,id:device});
  assert.equal((await call("one","list")).devices.length,0);
  await call("one","erase",{handle:a});
  assert.equal((await call("two","list")).people.length,0);
  assert.equal((await call("one","list")).profile,null);
  assert.equal(db.prepare("SELECT count(*) AS n FROM vault").get().n,0);
});

test("Quick Send scope survives regeneration and cannot be widened at approval",async t=>{
 const base=await start(t),host=client(base),receiver=client(base);
 const original=await host({create:true,transferOnly:true});
 const next=await host({invite:true,transferOnly:true});
 assert.ok((await client(base)({join:original.state.code})).error);
 const pending=await receiver({join:next.state.code});
 assert.equal(pending.state.transferOnly,true);
 const {state}=await host({approve:pending.state.words,admitRole:"Edit"});
 const id=state.users[1];
 assert.equal(state.roles[id],"Transfer");
 assert.equal((await host({access:{[id]:"Edit"}})).state.roles[id],"Transfer");
 await host({depart:true});
 assert.ok((await receiver()).error);
});

test("Decline invalidates the invitation and stale approval cannot admit a replacement",async t=>{
  const base=await start(t),host=client(base),first=client(base),next=client(base);
  const {state}=await host({create:true,transferOnly:true});
  const pending=await first({join:state.code});
  await host({lock:true});
  assert.ok((await first()).error);
  assert.ok((await next({join:state.code})).error);
  const fresh=await host({invite:true,transferOnly:true});
  const replacement=await next({join:fresh.state.code});
  assert.ok(replacement.state.words);
  const stale=await host({approve:pending.state.words});
  assert.equal(stale.state.users.length,1);
  assert.equal(stale.state.pending,replacement.state.words);
});

test("Departure ranks access before admission order and excludes transfer recipients",async t=>{
  const base=await start(t);
  const host=client(base), guests=[];
  let state=(await host({create:true})).state;
  for(const role of ["View","Comment","Edit","Owner","Edit"]){
    const guest=client(base);
    guests.push(guest);
    const {words}=(await guest({join:state.code})).state;
    await host({approve:words,admitRole:role});
    state=(await host({invite:true})).state;
  }
  await host({depart:true});
  for(const i of [3,2,4,1,0]){
    const {state}=await guests[i]();
    assert.equal(state.resume,true);
    assert.equal(state.users[0],state.id);
    await guests[i]({depart:true});
  }
});

test("A missed departure beacon preserves a live Board and closes the old invitation",async t=>{
  const base=await start(t),host=client(base),guest=client(base);
  const {state}=await host({create:true});
  const pending=await guest({join:state.code});
  await host({approve:pending.state.words,admitRole:"Comment"});
  const invite=(await host({invite:true})).state.code;
  const now=Date.now();
  t.mock.method(Date,"now",()=>now+60000);
  await guest();
  Date.now.mock.mockImplementation(()=>now+91000);
  const owner=(await guest()).state;
  assert.equal(owner.resume,true);
  assert.equal(owner.users.length,1);
  assert.ok((await host()).error);
  assert.ok((await client(base)({join:invite})).error);
  Date.now.mock.mockImplementation(()=>now+190000);
  assert.ok((await guest()).error);
});
