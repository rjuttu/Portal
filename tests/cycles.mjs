import {chromium} from 'playwright';
import {createPreview} from '../preview.mjs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {monitorEventLoopDelay} from 'node:perf_hooks';
const extended=process.argv.includes('--extended');
const rounds=extended?12:3;
const server=createPreview();
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({args:["--enable-precise-memory-info"]});
const lag=monitorEventLoopDelay({resolution:20});lag.enable();
try{
 const q=async()=>{
  const p=await browser.newPage();p.setDefaultTimeout(16000);
  await p.goto("http://127.0.0.1:"+server.address().port+"/board");
  await p.evaluate(()=>portalWorkspaces.ready);return p;
 };
 const host=await q();
 await host.evaluate(size=>{add(Array.from({length:100},(_,i)=>i%2?"test note "+i:new File([new Uint8Array(size)],"item.bin")));sharing()},extended?262144:65536);
 for(let round=1;round<=rounds;round++){
  const others=[];
  for(let j=0;j<3;j++){
    if(j||round>1)await host.evaluate(()=>{panel.close();post({invite:true,transferOnly:true})});
    await host.waitForFunction(()=>state?.code);
    const guest=await q();
    await guest.evaluate(code=>joinRoom(code),await host.evaluate(()=>state.code));
    await guest.getByText("Request entry",{exact:true}).click();
    await host.getByText("Transfer only",{exact:true}).click();
    others.push(guest);
    await host.waitForFunction(n=>peers.size===n&&[...peers.values()].every(p=>p.dc?.readyState==="open"),j+1);
  }
  await host.evaluate(async()=>{
    panel.close();
    await sendToPerson(make(new File([new Uint8Array(262145).fill(23)],"fixture.bin"),0,0),state.users[2]);
  });
  for(const [i,guest] of others.entries()){
    assert.equal(await guest.evaluate(()=>items.length),i===1?1:0);
    if(i===1)assert.equal(await guest.evaluate(async()=>new Uint8Array(await items[0].file.arrayBuffer()).every(n=>n===23)),true);
    await guest.evaluate(()=>post({depart:true}));
  }
  await host.waitForFunction(()=>state.users.length===1 && peers.size===0 && presenceDock.hidden);
  for(const guest of others)await guest.context().close();
  await host.waitForTimeout(1000);
  assert.deepEqual(await host.evaluate(()=>[items.length,world.children.length,peers.size,incomingTiles.size]),[100,100,0,0]);
  console.log("Round",round,await host.evaluate(()=>({items:items.length,peers:peers.size,incoming:incomingTiles.size,heap:performance.memory.usedJSHeapSize,world:world.children.length})));
 }
 console.log("PASS",rounds,"rounds,",3*rounds,"joins and departures. Local Node event-loop delay p95 ms",lag.percentile(95)/1e6);
}finally{lag.disable();await browser.close();server.closeAllConnections();server.close()}
