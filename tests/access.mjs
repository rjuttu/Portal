import {chromium} from "playwright";
import assert from "node:assert/strict";
import {createPreview} from "../preview.mjs";
import {once} from "node:events";
const server=createPreview();
server.listen(0,"127.0.0.1");await once(server,"listening");
const browser=await chromium.launch();
try{
for(const width of [320,390,768]){
const q=await browser.newPage({viewport:{width,height:740},reducedMotion:"reduce"});
await q.goto("http://127.0.0.1:"+server.address().port+"/");
const join=q.getByRole("button",{name:"Join with code",exact:true});
for(let n=0;n<30 && !await join.evaluate(e=>e===document.activeElement);n++)await q.keyboard.press("Tab");
assert.ok(await join.evaluate(e=>e===document.activeElement));
await q.keyboard.press("Enter");
const input=q.getByLabel("Space code or link");
await input.waitFor();
await q.setViewportSize({width,height:340});
await q.evaluate(()=>{
 const dialog=document.querySelector('dialog[open]');
 dialog.dir="rtl";
 const h=dialog.querySelector("h2,h3");
 if(h)h.textContent="طلب الانضمام إلى مساحة مشتركة · Gemeinsamen Arbeitsbereich öffnen";
 for(const el of dialog.querySelectorAll("button,input,label"))el.style.fontSize="20px";
});
await input.focus();
await q.keyboard.type("123");
await q.keyboard.press("Enter");
assert.match(await q.locator("#joinIssue").textContent(),/six digits/);
assert.equal(await input.getAttribute("aria-invalid"),"true");
await q.keyboard.type("456");
assert.equal(await input.getAttribute("aria-invalid"),"false");
await q.context().setOffline(true);
await q.keyboard.press("Enter");
assert.match(await q.locator("#joinIssue").textContent(),/offline/);
await q.context().setOffline(false);
assert.equal(await input.getAttribute("dir"),"ltr");
assert.equal(await input.inputValue(),"123456");
for(const el of [input,q.getByRole("button",{name:"Request entry",exact:true})]){
 await el.scrollIntoViewIfNeeded();
 const b=await el.boundingBox();
 console.log(width,await el.evaluate(e=>e.tagName),b);
 assert.ok(b.x>=0&&b.x+b.width<=width+1&&b.y>=-1&&b.y+b.height<=341);
}
await q.keyboard.press("Escape");
assert.ok(!await input.isVisible());
await q.evaluate(()=>stagePrivate(["first","second","third"].map(name=>new File([name],name))));
const queue=q.getByRole("list",{name:"Transfer queue"});
assert.equal(await queue.getByRole("listitem").count(),3);
await q.getByLabel("Remove second").focus();
for(const next of ["Remove third","Remove first","Choose files"]){
 await q.keyboard.press("Enter");
 await q.waitForFunction(name=>{const e=document.activeElement;return (e.getAttribute("aria-label")||e.textContent)===name},next,{timeout:3000});
}
await q.context().close();
}
console.log("PASS keyboard home to code, mixed direction, 20px controls and 340px viewport");
}finally{await browser.close();server.closeAllConnections();server.close()}
