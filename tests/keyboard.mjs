import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createPreview} from "../preview.mjs";
import {once} from "node:events";
const server=createPreview();
server.listen(0,"127.0.0.1");await once(server,"listening");
const browser=await chromium.launch();
try{
const a=await browser.newPage(),b=await browser.newPage({viewport:{width:360,height:720}});
for(const page of [a,b]){
 page.setDefaultTimeout(10000);
 await page.goto("http://127.0.0.1:"+server.address().port+"/");
}
async function activate(q,name){
 const target=q.getByRole("button",{name,exact:true}).first();
 await target.waitFor();
 for(let i=0;i<55;i++){
  if(await target.evaluate(e=>e===document.activeElement)){
   if(name==="Received items")assert.ok(i<=6,"Receipt should be near the Board in keyboard order");
   await q.keyboard.press("Enter");
   console.log("Activated",name instanceof RegExp?"Send to recipient":name,"after",i,"tabs");
   return;
  }
  await q.keyboard.press("Tab");
 }
 throw Error("Cannot reach "+name);
}
await activate(a,"Quick Send");
const picker=a.waitForEvent("filechooser");
await activate(a,"Choose files");
const buffer=Buffer.alloc(350001,97);
await (await picker).setFiles({name:"keyboard.txt",mimeType:"text/plain",buffer});
await activate(a,"Connect a device");
await a.waitForFunction(()=>state?.code);
await activate(b,"Join with code");
await b.keyboard.type(await a.evaluate(()=>state.code));
await b.keyboard.press("Enter");
await activate(a,"Transfer only");
await activate(a,/^Send to /);
await a.waitForFunction(()=>batch.rows[0].status==="Delivered");
if(await b.locator("dialog[open]").count())await b.keyboard.press("Escape");
await activate(b,"Received items");
const download=b.waitForEvent("download");
await activate(b,"Download original");
assert.deepEqual(await readFile(await (await download).path()),buffer);
await activate(b,"Add to Board");
await activate(b,"Create private Board");
await b.waitForFunction(()=>!state&&items.length===1&&items[0].file?.size===350001);
await b.waitForTimeout(1600);
await b.reload();
await b.evaluate(()=>portalWorkspaces.ready);
assert.ok(await b.evaluate(async()=>items.length===1 && (await items[0].file.text())==="a".repeat(350001)));
console.log("PASS keyboard send, join, receipt, exact download, leave and recover after reload");
}finally{await browser.close();server.closeAllConnections();server.close()}
