import {chromium} from 'playwright';
import {createPreview} from '../preview.mjs';
import {once} from 'node:events';
import {unzipSync} from 'fflate';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const server=createPreview();
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch();
try{
 const q=await browser.newPage({reducedMotion:"reduce"});
 q.setDefaultTimeout(6000);
 await q.goto('http://127.0.0.1:'+server.address().port);
 await q.evaluate(()=>portalWorkspaces.ready);
 await q.locator('.sampleTools button').last().click();
 await q.locator('.sampleTools button').first().click();
 assert.equal(await q.evaluate(()=>items.length),0);
 await q.locator('.boardEntry').click();
 const check=await q.evaluate(()=>{
   add(Array.from({length:100},(_,j)=>j%2?'Test note '+j:new File([String(j)],'fixture'+j+'.txt')));
   select([]);const first=items[0].x;tidy();historyStep(past,future);
   const restored=items[0].x===first;
   listing=true;paint();searchBoard();const input=bodyPanel.querySelector('input');input.value="fixture98.txt";input.oninput();
   bodyPanel.querySelector('.quickFind button').click();
   return [restored,items.length,chosen()[0].file.name];
 });
 assert.deepEqual(check,[true,100,"fixture98.txt"]);
 console.log("Sample Tidy and Reset separate. 100 tiles, Tidy undo, List to Search to selection passed.");
 const png=await q.evaluate(async()=>{
   const c=document.createElement("canvas");c.width=32;c.height=32;c.getContext('2d').fillRect(2,2,10,10);
   const ink=new File([await new Promise(r=>c.toBlob(r))],"drawing.png",{type:"image/png"});
   add([ink,new File(["one"],"Résumé.txt"),new File(["two"],"Résumé.txt"),"selected note"]);
   const group=items.slice(-4);group[0].ink=true;group[1].folder="parent/nested";
   select(group);exportsPanel();
   return [...new Uint8Array(await ink.arrayBuffer())];
 });
 const d=q.waitForEvent("download");
 await q.getByText("Download ZIP",{exact:true}).click();
 const zip=unzipSync(fs.readFileSync(await (await d).path()));
 assert.equal(Object.keys(zip).length,4);
 assert.deepEqual([...zip["drawing.png"]],png);
 for(const s of ["one","two","selected note"])assert.ok(Object.values(zip).some(a=>new TextDecoder().decode(a)===s));
 console.log("Selected 4 of 104, exact PNG, duplicate Unicode names and note. Folder flattened as content-only export.");
}finally{await browser.close();server.closeAllConnections();server.close()}
