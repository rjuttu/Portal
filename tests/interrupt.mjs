import {chromium} from 'playwright';
import {createPreview} from '../preview.mjs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const server=createPreview();
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch();
try{
 async function create(){
   const q=await browser.newPage();q.setDefaultTimeout(15000);
   await q.goto("http://127.0.0.1:"+server.address().port+"/board");
   await q.evaluate(()=>portalWorkspaces.ready);
   return q;
 }
 const a=await create(),b=await create(),c=await create();
 async function invite(q){
   await a.waitForFunction(()=>state?.code);
   await q.evaluate(v=>joinRoom(v),await a.evaluate(()=>state.code));
   await q.getByText("Request entry",{exact:true}).click();
   await a.getByText("Transfer only",{exact:true}).click();
   await a.waitForFunction(()=>[...peers.values()].length>0 && [...peers.values()].every(p=>p.dc?.readyState==="open"));
   await q.waitForFunction(()=>state?.users && [...peers.values()].some(p=>p.dc?.readyState==="open"));
 }
 await a.evaluate(()=>{stagePrivate(["finished",new File([new Uint8Array(2097152).fill(51)],"next.bin")])});
 await a.getByText("Connect a device",{exact:true}).click();
 await invite(b);
 await b.getByText(/Ask the sender to choose this device/).waitFor({timeout:3000});
 await a.evaluate(()=>{panel.close();post({invite:true,transferOnly:true})});
 await invite(c);
 await a.waitForFunction(()=>peers.size===2 && [...peers.values()].every(p=>p.dc?.readyState==="open"));
 await a.evaluate(()=>{
   quickSend();
   const id=state.users[1],peer=peers.get(id);
   const send=peer.dc.send.bind(peer.dc);
   let chunks=0;
   peer.dc.send=function(data){
     if(data instanceof ArrayBuffer && ++chunks>1)return;
     if(chunks>1)return;
     send(data);
   };
   window.chunkCount=()=>chunks;
 });
 const button=async index=>a.getByRole("button",{name:"Send to "+await a.evaluate(j=>device(state.users[j]),index),exact:true}).click();
 await button(1);
 await a.waitForFunction(()=>chunkCount()>1 && batch.rows[0].status==="Delivered");
 await b.locator("#pickupStatus").filter({hasText:/Receiving/}).waitFor({timeout:3000});
 await a.getByText(/Waiting for the receiver to verify/).waitFor({timeout:7000});
 await b.locator("#pickupStatus").filter({hasText:/Waiting for sender/}).waitFor({timeout:6500});
 assert.equal(await b.evaluate(()=>items.length),1);
 await a.evaluate(()=>post({access:{[state.users[1]]:"Remove"}}));
 await a.waitForFunction(()=>state.users.length===2 && !batch.running);
 assert.deepEqual(await a.evaluate(()=>batch.rows.map(r=>r.status)),["Delivered","Unconfirmed"]);
 assert.equal(await b.evaluate(()=>items.length),1);
 assert.equal(await c.evaluate(()=>items.length),0);
 await a.getByText("Restage unconfirmed files",{exact:true}).click();
 assert.equal(await a.evaluate(()=>batch.rows.length),1);
 await button(1);
 await a.waitForFunction(()=>batch.rows[0].status==="Delivered");
 assert.deepEqual(await c.evaluate(async()=>[items.length,items[0].file.size,new Uint8Array(await items[0].file.arrayBuffer()).every(n=>n===51)]),[1,2097152,true]);
 await b.waitForFunction(()=>!state && document.querySelector("#pickupStatus").hidden);
 assert.equal(await b.evaluate(()=>items.length),1);
 console.log("PASS R11: stopped a two-item batch after one receipt and one binary chunk, revoked B, saw one delivered and one unconfirmed, explicitly restaged only the missing original for C, verified 2 MiB and no duplicate or stale success.");
}finally{await browser.close();server.closeAllConnections();server.close()}
