export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
 if(path==="/signal"){try{return Response.json(await signal(request,env.DB),{headers})}catch{return Response.json({error:"Connection unavailable. Retry shortly."},{headers,status:503})}}
 const entry=assets[path==="/"||path==="/board"?"/index.html":path];
 if(!entry)return new Response("Not found",{status:404});
 const [data,type]=entry;
 return new Response(type==="image/png"?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data,{headers:{...headers,"Content-Type":type+(type==="image/png"?"":"; charset=utf-8")}});
}}
