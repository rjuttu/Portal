import {chromium} from "playwright";
import {start} from "./server.mjs";
const cleanup=[];
const origin=await start({after:f=>cleanup.push(f)});
const browser=await chromium.launch();
try{
for(const width of [320,360,390,430,768,1024,1280,1440])for(const colorScheme of ['light','dark']){
 const q=await browser.newPage({viewport:{width,height:width===1024?520:880},colorScheme,reducedMotion:'reduce'});
 await q.goto(origin);
 await q.evaluate(()=>document.fonts.ready);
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
 const gate=q.locator('#gatePreview');
 await gate.click();
 if(await q.locator('.admitted').evaluate(e=>getComputedStyle(e).opacity)!=="0")throw Error("Gate did not lock");
 await gate.click();
 if(await q.locator('.stepFail').count())throw Error("Simulated failure");
 await q.context().close();
}
}finally{await browser.close();for(const f of cleanup)await f()}
