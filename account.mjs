// Called only behind Sites identity. Never take an owner ID from the body.
import {digest,validColor,newId} from "./signal.mjs";
export async function account(request, db, identity) {
  const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
  const reply=(value,status=200)=>Response.json(value,{status,headers});
  const error=(message,status=400)=>reply({error:message},status);
  if(request.method!=="POST" || request.headers.get("origin")!==new URL(request.url).origin ||
    request.headers.get("content-type")!=="application/json") return error("Invalid request.",403);
  if(!identity) return error("Sign in to continue.",401);
  const owner=await digest("portal-account:"+identity);
  const sql=(query,...args)=>db.prepare(query).bind(...args);
  const now=Date.now();
  const quota=await sql("INSERT INTO attempts(id,hits,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=hits+1 RETURNING hits",
    "account:"+owner+":"+Math.floor(now/60000),now+60000).first();
  if(quota.hits>60) return error("Try again in one minute.",429);
  if(quota.hits===1) await sql("DELETE FROM attempts WHERE expires<=?",now).run();
  const reader=request.body?.getReader();
  if(!reader) return error("Missing request.");
  const decoder=new TextDecoder();
  let raw="", size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done) break;
    if((size+=value.length)>1400000){await reader.cancel();return error("Snapshot too large.",413)}
    raw+=decoder.decode(value,{stream:true});
  }
  let data;
  try{data=JSON.parse(raw+decoder.decode())}catch{return error("Invalid request.")}
  if(!data || typeof data.op!=="string")return error("Invalid request.");
  const {op,id,body,name,color}=data;
  const label=typeof name==="string"?name.trim().replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/gu,"").slice(0,60):"";
  const me=await sql("SELECT handle,name,color FROM profiles WHERE owner=?",owner).first();
  if(op==="profile" && label && validColor(color)){
    if(me && data.handle!==me.handle)return error("Reopen your dashboard.",409);
    await sql("INSERT INTO profiles(owner,handle,name,color) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET name=excluded.name,color=excluded.color",owner,newId(),label.slice(0,32),color).run();
    return reply({ok:true});
  }
  if(!me) return op==="list"?reply({profile:null}):error("Create your profile first.",403);
  if(op!=="list" && data.handle!==me.handle) return error("Your account changed. Reopen the dashboard.",409);
  if(op==="list"){
    const [boards,devices,people]=await db.batch([
      sql("SELECT id,title,created FROM vault WHERE owner=? ORDER BY created DESC",owner),
      sql("SELECT id,name,created FROM devices WHERE owner=? ORDER BY created DESC",owner),
      sql("SELECT p.name,p.handle,p.color,c.accepted,c.recipient=? AS incoming FROM connections c JOIN profiles p ON p.owner=CASE WHEN c.sender=? THEN c.recipient ELSE c.sender END WHERE c.sender=? OR c.recipient=?",owner,owner,owner,owner)
    ]);
    return reply({profile:me,boards:boards.results,devices:devices.results,people:people.results});
  }
  if(op==="erase"){
    await db.batch([sql("DELETE FROM vault WHERE owner=?",owner),sql("DELETE FROM devices WHERE owner=?",owner),
      sql("DELETE FROM connections WHERE sender=? OR recipient=?",owner,owner),sql("DELETE FROM profiles WHERE owner=?",owner)]);
    return reply({ok:true});
  }
  if(op==="save" && label && typeof body==="string" && body.length>=64 && body.length<=1350000 && !/[^A-Za-z0-9+/=]/.test(body)){
    const result=await sql("INSERT INTO vault(id,owner,title,created,body) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM vault WHERE owner=?)<24 RETURNING id",newId(),owner,label,now,body,owner).first();
    return result?reply(result):error("Remove an older snapshot first.",409);
  }
  if(typeof id!=="string" || !/^[a-f0-9-]{36}$/.test(id))return error("Invalid selection.");
  if(op==="read"){
    const record=await sql("SELECT body FROM vault WHERE owner=? AND id=?",owner,id).first();
    return record?reply(record):error("Snapshot unavailable.",404);
  }
  if(op==="delete")await sql("DELETE FROM vault WHERE owner=? AND id=?",owner,id).run();
  else if(op==="remember" && label){
    if(!await sql("INSERT OR IGNORE INTO devices(id,owner,name,created) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM devices WHERE owner=?)<12 RETURNING id",id,owner,label,now,owner).first())
      return error("Device already registered or device limit reached.");
  }
  else if(op==="forget")await sql("DELETE FROM devices WHERE owner=? AND id=?",owner,id).run();
  else if(["request","accept","remove"].includes(op)){
    const other=await sql("SELECT owner FROM profiles WHERE handle=?",id).first();
    if(!other || other.owner===owner)return error("Check the friend code.");
    const pair=[owner,other.owner].sort().join(":");
    if(op==="request")await sql("INSERT OR IGNORE INTO connections(pair,sender,recipient,accepted) VALUES(?,?,?,0)",pair,owner,other.owner).run();
    if(op==="accept")await sql("UPDATE connections SET accepted=1 WHERE pair=? AND recipient=?",pair,owner).run();
    if(op==="remove")await sql("DELETE FROM connections WHERE pair=?",pair).run();
  } else return error("Unsupported action.");
  return reply({ok:true});
}
