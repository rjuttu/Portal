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
 await q.context().close();
}
}finally{await browser.close();for(const f of cleanup)await f()}
