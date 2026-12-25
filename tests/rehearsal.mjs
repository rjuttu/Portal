import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createPreview,previewDatabase} from '../preview.mjs';
import {pathToFileURL} from "node:url";
if(!process.env.PORTAL_V24_WORKER)throw Error("Set PORTAL_V24_WORKER to the trusted archived beta v24 worker.");
const {default:old}=await import(pathToFileURL(process.env.PORTAL_V24_WORKER));
import current from '../dist/server/index.js';
import {once} from 'node:events';

const {DB,db}=previewDatabase();
const originalNow=Date.now;
const start=Date.now();
const origin="http://127.0.0.1:48138";
function client(){
  const secret=crypto.randomUUID();
  let id;
  return async(action={},worker=current)=>{
    const req=new Request(origin+"/signal",{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify({id,secret,action})});
    const r=await worker.fetch(req,{DB});
    const data=await r.json();
    if(data.id)id=data.id;
    return data;
  };
}
try{
  const host=client(),guest=client();
  const {state}=await host({create:true,transferOnly:true,end:start+30000});
  const pending=await guest({join:state.code});
  const approved=await host({approve:pending.state.words});
  assert.equal(approved.state.roles[approved.state.users[1]],"Transfer");
  const previous=await guest({},old);
  assert.equal(previous.state.roles[previous.state.id],"Transfer");
  assert.equal((await host()).state.users.length,2);
  Date.now=()=>start+31000;
  assert.ok((await guest()).error);
  assert.ok((await host()).error);
  await client()({create:true});
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM spaces WHERE expires<=?").get(Date.now()).n,0);
  console.log("Migration 0002: v24 reads candidate transfer membership, candidate reopens. Simulated end rejects both clients. Next create removes expired records.");
}finally{Date.now=originalNow;db.close()}
const server=createPreview();
server.listen(0,"127.0.0.1");await once(server,"listening");
const url="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch();
try{
 const a=await browser.newPage({serviceWorkers:"block"});
 const b=await browser.newPage({serviceWorkers:"block"});
 const oldShell=async route=>{
   const request=route.request();
   if(request.method()!=="GET" || new URL(request.url()).origin!==url)return route.continue();
   const response=await old.fetch(new Request(request.url()),{});
   await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
 };
 await b.route("**/*",oldShell);
 for(const page of [a,b]){
   page.setDefaultTimeout(12000);
   await page.goto(url+"/board");
   await page.evaluate(()=>portalWorkspaces.ready);
 }
 const candidate=(await (await current.fetch(new Request(url+"/build.json"),{})).json()).release;
 assert.notEqual(candidate,"ba5f4d594b22");
 assert.equal(await a.locator("meta[name=portal-build]").getAttribute("content"),candidate);
 assert.equal(await b.locator("meta[name=portal-build]").getAttribute("content"),"ba5f4d594b22");
 await a.evaluate(()=>{add(["prior"]);stagePrivate([new File(["verified"],"fixture.txt")])});
 await a.getByText("Connect a device",{exact:true}).click();
 await a.waitForFunction(()=>state?.code);
 await b.evaluate(code=>joinRoom(code),await a.evaluate(()=>state.code));
 await b.getByText("Request entry",{exact:true}).click();
 await a.getByText("Transfer only",{exact:true}).click();
 await a.waitForFunction(()=>[...peers.values()][0]?.dc?.readyState==="open");
 await a.getByRole("button",{name:/^Send to /}).first().click();
 await a.waitForFunction(()=>batch.rows[0].status==="Delivered");
 await a.evaluate(()=>{panel.close();add(["later"])});
 await b.waitForTimeout(1200);
 async function check(){assert.deepEqual(await b.evaluate(async()=>[items.length,await items[0].file.text()]),[1,"verified"])}
 await check();
 await b.unroute("**/*",oldShell);
 await b.reload();await b.evaluate(()=>portalWorkspaces.ready);await check();
 await b.route("**/*",oldShell);
 await b.reload();await b.evaluate(()=>portalWorkspaces.ready);await check();
 console.log("Mixed shell: current sender to v24 receiver. Only selected original received. Reloaded current then v24 with same intact original.");
}finally{await browser.close();server.closeAllConnections();server.close()}
