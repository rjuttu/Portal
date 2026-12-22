export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",
   "Permissions-Policy":"geolocation=(), microphone=(), payment=(), camera=(self)",
   "Content-Security-Policy":"base-uri 'none'; object-src 'none'; form-action 'self'; script-src 'self'; script-src-attr 'none'"};
 if(path==="/account"){
   if(!hostedIdentity || new URL(request.url).protocol!=="https:")return Response.json({local:true},{headers});
   try{return await account(request,env.DB,request.headers.get("oai-authenticated-user-id"))}
   catch{return Response.json({error:"Account service unavailable."},{headers,status:503})}
 }
 if(path==="/relay"){try{return await binaryRelay(request,env.DB,headers)}catch{return Response.json({error:"Relay unavailable."},{status:503,headers})}}
 if(path==="/signal"){try{return Response.json(await signal(request,env.DB),{headers})}catch{return Response.json({error:"Connection unavailable. Retry shortly."},{headers,status:503})}}
 const entry=assets[path==="/"||path==="/board"||path==="/dashboard"?"/index.html":path];
 if(!entry)return new Response("Not found",{status:404});
 const [data,type]=entry;
 const binary=type==="image/png" || type==="font/woff2";
 return new Response(binary?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data,{headers:{...headers,"Content-Type":type+(binary?"":"; charset=utf-8")}});
}}


function relayBytes(text) {
  return Uint8Array.from(atob(text), c => c.charCodeAt(0));
}
async function binaryRelay(request, db, headers) {
  const origin = new URL(request.url).origin;
  if (request.method !== "POST" || request.headers.get("origin") !== origin ||
    request.headers.get("content-type") !== "application/octet-stream")
    return Response.json({ error: "Invalid origin." }, { status: 403, headers });
  const raw = new Uint8Array(await request.arrayBuffer());
  if (raw.length < 4 || raw.length > 2122052) throw Error("Invalid frame");
  const length = new DataView(raw.buffer).getUint32(0);
  if (length > 2048 || length + 4 > raw.length)
    throw Error("Invalid frame");
  const meta = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + length)));
  const payload = raw.subarray(4 + length), action = meta.action || {};
  let binaryFrames = null;
  if (Array.isArray(action.batch)) {
    if (!Array.isArray(action.sizes) || action.sizes.length !== action.batch.length ||
      !action.sizes.length || action.sizes.length > 4) throw Error("Invalid batch");
    binaryFrames = [];
    let at = 0;
    for (const size of action.sizes) {
      if (!Number.isSafeInteger(size) || size < 1 || size > 530000 || at + size > payload.length)
        throw Error("Invalid batch size");
      binaryFrames.push(payload.subarray(at, at + size));
      at += size;
    }
    if (at !== payload.length) throw Error("Invalid batch length");
  } else if (action.pull === true) {
    if (payload.length) throw Error("Unexpected payload");
  } else {
    if (!payload.length || payload.length > 530000) throw Error("Missing or oversized payload");
    action.box = relayBase64(payload);
  }
  const internal = new Request(request.url, {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ id: meta.id, secret: meta.secret, action, fastRelay: true }),
  });
  const result = await signal(internal, db, binaryFrames);
  if (!Array.isArray(result.frames)) return Response.json(result, { headers });
  const frames = result.frames.map(f => ({ seq: f.seq, bytes: relayBytes(f.box) }));
  const out = new Uint8Array(frames.reduce((n, f) => n + 8 + f.bytes.length, 0));
  const view = new DataView(out.buffer);
  let at = 0;
  for (const f of frames) {
    view.setUint32(at, f.seq);
    view.setUint32(at + 4, f.bytes.length);
    out.set(f.bytes, at + 8);
    at += 8 + f.bytes.length;
  }
  return new Response(out, { headers: { ...headers, "Content-Type": "application/octet-stream" } });
}
