import { chromium } from "playwright";
import { start } from "./server.mjs";
import {statSync} from "node:fs";
const cleanup=[], origin=await start({after:f=>cleanup.push(f)});
const browser=await chromium.launch();
try{
const q=await browser.newPage();
await q.goto(origin+"/board");
console.log("Worker bytes",statSync("dist/server/index.js").size);
console.log(await q.evaluate(async()=>{
 await portalWorkspaces.ready;
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const put=IDBObjectStore.prototype.put;
 let writes=0,logicalBytes=0;
 IDBObjectStore.prototype.put=function(record,...args){
   writes++;
   logicalBytes+=record.items?.reduce((n,i)=>n+(i.file?.size||new Blob([i.text]).size),0)||0;
   return put.call(this,record,...args);
 };
 add(Array.from({length:100},(_,n)=>n%2?"Sample "+n:new File([new Uint8Array(65536)],"sample-"+n+".bin")));
 await wait(700);
 writes=logicalBytes=0;
 const t=performance.now();
 let worst=0;
 for(let i=0;i<5;i++){
   const start=performance.now();
   for(let j=0;j<50;j++){ox++;oy++;view()}
   worst=Math.max(worst,performance.now()-start);
   await wait(350);
 }
 return {build:document.querySelector("meta[name=portal-build]").content,writes,logicalBytes,worstBurstMs:worst,elapsedMs:performance.now()-t,ox};
}));
await q.reload();
await q.evaluate(()=>portalWorkspaces.ready);
console.log("reopened",await q.evaluate(()=>[items.length,ox]));
}finally{await browser.close();for(const f of cleanup)await f()}
