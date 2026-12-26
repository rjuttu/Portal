import {chromium} from "playwright";
import {start} from "./server.mjs";
import assert from "node:assert/strict";
const palettes=new Map();
const cleanup=[];
const origin=await start({after:f=>cleanup.push(f)});
const browser=await chromium.launch();
try{
for(const width of [320,360,390,430,768,1024,1280,1440])for(const colorScheme of ['light','dark']){
 const q=await browser.newPage({viewport:{width,height:width===1024?520:880},colorScheme,reducedMotion:'reduce'});
 await q.goto(origin);
 await q.evaluate(()=>document.fonts.ready);
 const theme=await q.evaluate(()=>document.documentElement.classList.contains("dark")?"dark":"light");
 if(theme!==colorScheme)throw Error("Expected "+colorScheme+", rendered "+theme);
 const metrics=await q.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,Math.round(performance.now()),document.querySelector('.heroActions').getBoundingClientRect().bottom,document.querySelector('meta[name=portal-build]').content]);
 console.log(width,colorScheme,...metrics);
 if(metrics[0]>0||metrics[2]>880)process.exitCode=1;
 if(process.argv[2] && [390,768,1440].includes(width))await q.screenshot({path:process.argv[2]+'-'+width+'-'+colorScheme+'.png'});
 for(const selector of ['#why','#privacy','#boardStory']){
   const section=q.locator(selector);
   await section.scrollIntoViewIfNeeded();
   if(await section.evaluate(el=>[...el.querySelectorAll('button,h2,figure,svg.entryStory')].some(e=>{
     const r=e.getBoundingClientRect();return r.width>0 && (r.left< -1 || r.right>innerWidth+1);
   })))throw Error("Clipped "+selector+" at "+width);
 }
 if(width===390){
   for(const color of ["","#7edca1"]){
     if(color){
       await q.evaluate(c=>localStorage.setItem("portal-person-color",c),color);
       await q.reload();
     }
     const palette=await q.evaluate(()=>{
       const [first,second]=document.querySelectorAll("#demo .token");
       second.dataset.owner="0";
       return [first,second].map(node=>{
         const el=node.querySelector("span");
         el.style.transition="none";
         const {backgroundColor,color,borderColor}=getComputedStyle(el);
         return [backgroundColor,color,borderColor];
       });
     });
     if(color)assert.equal(palette[0][1],"rgb(36, 101, 63)");
     if(colorScheme==="light")palettes.set(color,palette);
     else assert.deepEqual(palette,palettes.get(color));
   }
 }
 const checkVisitor=async()=>assert.equal(await q.locator("#privacy .visitor use").evaluate(n=>getComputedStyle(n).color),
   colorScheme==="dark"?"rgb(255, 255, 255)":"rgb(0, 0, 0)");
 await checkVisitor();
 const gate=q.locator('#gatePreview');
 const card=q.locator(".gateCard");
 assert.ok(await card.evaluate(c=>{
   const r=c.getBoundingClientRect();
   return getComputedStyle(c).borderTopStyle==="solid" && [...c.children].every(child=>{
     const b=child.getBoundingClientRect();
     return b.left>=r.left && b.right<=r.right && b.top>=r.top && b.bottom<=r.bottom;
   });
 }));
 const tile=q.locator(".sampleField > div").first();
 const position=()=>tile.evaluate(t=>[t.style.left,t.style.top,t.style.getPropertyValue("--tilt")].join(","));
 const initial=await position();
 const task=q.locator(".sampleField").getByRole("checkbox",{name:"Snacks"});
 await task.click();
 assert.ok(await task.isChecked());
 await tile.press("ArrowRight");
 const moved=await position();
 assert.notEqual(moved,initial);
 const tidy=q.locator(".sampleTools button").last();
 await tidy.click();
 assert.equal(await tidy.innerText(),"Undo Tidy");
 assert.notEqual(await position(),moved);
 await tidy.click();
 assert.equal(await position(),moved);
 await q.locator(".sampleTools button").first().click();
 assert.equal(await position(),initial);
 assert.ok(!await task.isChecked());
 assert.equal(await q.evaluate(()=>items.length),0);
 await gate.click();
 await checkVisitor();
 assert.equal(await q.locator("#gateState").textContent(),"Requests locked");
 if(await q.locator('.admitted').evaluate(e=>getComputedStyle(e).opacity)!=="0")throw Error("Gate did not lock");
 await gate.click();
 if(await q.locator('.stepFail').count())throw Error("Simulated failure");
 await q.context().close();
}
}finally{await browser.close();for(const f of cleanup)await f()}
