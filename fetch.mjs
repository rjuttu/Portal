export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",
   "Permissions-Policy":"geolocation=(), microphone=(), payment=(), camera=(self)",
   "Content-Security-Policy":"base-uri 'none'; object-src 'none'; form-action 'self'; script-src 'self'; script-src-attr 'none'"};
 if(path==="/board" || path==="/dashboard")headers["X-Robots-Tag"]="noindex, nofollow";
 if(path==="/feedback-mode" && request.method==="GET")
   return Response.json({email:env.PORTAL_FEEDBACK_DELIVERY==="formsubmit"},{headers});
 if(path==="/feedback"){
   try{return await submitFeedback(request,env,headers)}
   catch{return Response.json({accepted:false},{headers,status:503})}
 }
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

async function submitFeedback(request,env,headers){
  const result=status=>Response.json({accepted:status===201},{status,headers});
  if(request.method!=="POST")return result(405);
  if(request.headers.get("origin")!==new URL(request.url).origin)return result(403);
  if(request.headers.get("content-type")?.split(";")[0]!=="application/json")return result(415);
  if(Number(request.headers.get("content-length"))>16384)return result(413);
  if(!request.body)return result(400);
  const reader=request.body.getReader(),decoder=new TextDecoder();
  let bytes=0,body="";
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    bytes+=value.length;
    if(bytes>16384){await reader.cancel();return result(413)}
    body+=decoder.decode(value,{stream:true});
  }
  let data;
  try{data=JSON.parse(body+decoder.decode())}catch{return result(400)}
  if(!data || data.website || !["survey","feedback"].includes(data.kind))return result(400);
  const {kind,category,purpose,ease,message="",reply=""}=data;
  if(typeof message!=="string"||message.length>3000||typeof reply!=="string"||reply.length>254||
    (reply&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(reply)))return result(400);
  const answers={message:message.trim(),reply};
  if(data.rating!==undefined && data.rating!==""){
    if(typeof data.rating!=="string" || !/^[1-5]$/.test(data.rating))return result(400);
    answers.rating=data.rating;
  }
  const responseId=request.headers.get("x-response-id")||crypto.randomUUID();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(responseId))return result(400);
  if(kind==="survey"){
    if(!["Move files","Share notes or links","Work together","Organize a Board","Just looking"].includes(purpose)
      || !["Very easy","Easy","Okay","Difficult","Very difficult","Haven’t tried yet"].includes(ease))return result(400);
    Object.assign(answers,{purpose,ease});
  }else{
    if(!["Suggestion","Bug report","Feature request","Something else"].includes(category)||!answers.message)return result(400);
    answers.category=category;
  }
  const now=Date.now(),db=env.DB,minute=Math.floor(now/60000);
  const limit=await db.prepare("INSERT INTO attempts(id,hits,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1 RETURNING hits")
    .bind("feedback:"+minute,now+120000).first();
  if(limit.hits>30)return result(429);
  const expected=request.headers.get("x-portal-delivery");
  if((expected || env.PORTAL_FEEDBACK_DELIVERY==="formsubmit") && expected!==(env.PORTAL_FEEDBACK_DELIVERY==="formsubmit"?"email":"inbox"))return result(409);
  if(env.PORTAL_FEEDBACK_DELIVERY==="formsubmit"){
    const recipient=env.PORTAL_FEEDBACK_TO;
    if(!recipient || !/^[a-z0-9._+-]+@[a-z0-9.-]+$/i.test(recipient))return result(503);
    const target="https://formsubmit.co/ajax/"+recipient;
    try{
    const response=await fetch(target,{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
      headers:{"Content-Type":"application/json","Accept":"application/json","Referer":new URL(request.url).origin+"/"},
      body:JSON.stringify({_subject:kind==="survey"?"Portal · Survey":"Portal · Feedback",...answers})
    });
    if(!response.ok)throw Error();
    const receipt=await response.json();
    if(![true,"true"].includes(receipt?.success)||/activat|confirm your email/i.test(receipt?.message||""))throw Error();
    return result(201);
    }catch{
      // Never echo provider errors or retry a possibly accepted email.
    }
  }
  await db.batch([
    db.prepare("DELETE FROM feedback WHERE created<?").bind(now-30*86400000),
    db.prepare("DELETE FROM attempts WHERE id LIKE 'feedback:%' AND expires<=?").bind(now),
    db.prepare("INSERT INTO feedback(id,created,kind,answers) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING")
      .bind(responseId,now,kind,JSON.stringify(answers))
  ]);
  if(expected==="email")return Response.json({accepted:true,savedPrivately:true},{headers,status:201});
  return result(201);
}
