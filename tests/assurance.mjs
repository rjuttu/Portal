import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {start} from './server.mjs';

async function setup(t) {
  const origin=await start(t);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  return async(init)=>{
    const q=await browser.newPage();
    q.setDefaultTimeout(12000);
    if(init)await q.addInitScript(init);
    await q.goto(origin+'/board');
    await q.evaluate(()=>portalWorkspaces.ready);
    return q;
  };
}
test('Storage unavailable still permits guest work and local export',async t=>{
  const page=await setup(t);
  const q=await page(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
  assert.match(await q.evaluate(()=>portalStorageStatus()),/unavailable|Memory/);
  const download=q.waitForEvent('download');
  await q.evaluate(()=>{add(['fixture']);saveBoard()});
  assert.match((await download).suggestedFilename(),/\.portal$/);
});
test('Camera refusal leaves manual spaced code entry and two-way originals available',async t=>{
  const page=await setup(t);
  const a=await page(),b=await page();
  await a.evaluate(()=>{stagePrivate(['fixture']);});
  await a.getByText('Connect a device',{exact:true}).click();
  await a.waitForFunction(()=>state?.code);
  await b.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')};
    joinRoom();
  });
  await b.getByText('Scan QR code',{exact:true}).click();
  await b.waitForFunction(()=>!document.querySelector('dialog video'));
  await b.getByLabel('Space code or link').fill(await a.evaluate(()=>state.code.match(/.{3}/g).join(' ')));
  await b.getByText('Request entry',{exact:true}).click();
  await a.getByText('Transfer only',{exact:true}).click();
  for(const q of [a,b])await q.waitForFunction(()=>[...peers.values()][0]?.dc?.readyState==='open');
  const path=await a.evaluate(()=>[...peers.values()][0].relay?'relay':'direct');
  t.diagnostic('Negotiated transport '+path);
  for(const [sender,receiver] of [[a,b],[b,a]]){
    const began=performance.now();
    await sender.evaluate(async()=>{
      const target=[...peers.keys()][0];
      for(const size of [0,73,1048593]){
        const bytes=Uint8Array.from({length:size},(_,i)=>i%251);
        await sendToPerson(make(new File([bytes],'同名.bin'),0,0),target);
      }
    });
    t.diagnostic('Three acknowledgments in '+Math.round(performance.now()-began)+' ms');
    assert.deepEqual(await receiver.evaluate(async()=>Promise.all(items.map(async i=>{
      const bytes=new Uint8Array(await i.file.arrayBuffer());
      return bytes.every((v,n)=>v===n%251)?bytes.length:-1;
    }))),[0,73,1048593]);
  }
  assert.equal(await a.evaluate(()=>[...peers.values()][0].relay?'relay':'direct'),path);
});

test("Quota failure surfaces export guidance and preserves the in-memory original",async t=>{
  const q=await (await setup(t))();
  await q.evaluate(()=>{
    IDBObjectStore.prototype.put=()=>{throw new DOMException("Full","QuotaExceededError")};
    add([new File(["original"],"sample.bin")]);
  });
  await q.waitForFunction(()=>portalStorageStatus().includes("Export"));
  assert.equal(await q.evaluate(()=>items[0].file.text()),"original");
  const download=q.waitForEvent("download");
  await q.evaluate(()=>saveBoard());
  assert.ok(await (await download).path());
});
test("ZIP selection honors the 128 MiB boundary without allocating the whole archive",async t=>{
  const q=await (await setup(t))();
  const states=await q.evaluate(()=>{
    const unit=new Blob([new Uint8Array(1024*1024)]);
    const large=new File(Array(128).fill(unit),"fixture.bin");
    items=[make(large,0,0)];
    exportsPanel();
    const disabled=()=>[...bodyPanel.querySelectorAll("button")].find(b=>b.textContent==="Download ZIP").disabled;
    const first=disabled();
    items.push(make(new File(["x"],"extra.bin"),20,20));
    exportsPanel();
    return [first,disabled()];
  });
  assert.deepEqual(states,[false,true]);
});
test("Editor paste stays local and a disposable code cannot be submitted twice",async t=>{
  const page=await setup(t),a=await page(),b=await page();
  await a.evaluate(()=>{quickSend();composePrivate()});
  await a.getByRole("textbox",{name:"Text or link",exact:true}).fill("draft");
  assert.deepEqual(await a.evaluate(()=>{
    const clipboardData=new DataTransfer();
    clipboardData.setData("text/plain","another");
    const target=bodyPanel.querySelector("textarea");
    const ok=target.dispatchEvent(new ClipboardEvent("paste",{bubbles:true,cancelable:true,clipboardData}));
    return [ok,items.length,batch.rows.length];
  }),[true,0,0]);
  await a.evaluate(()=>{panel.close();sharing()});
  await a.waitForFunction(()=>state?.code);
  let joins=0;
  b.on("request",r=>{if(r.url().endsWith("/signal") && r.postDataJSON()?.action?.join)joins++});
  await b.evaluate(code=>{
    joinRoom(code);
    const request=[...bodyPanel.querySelectorAll("button")].find(b=>b.textContent==="Request entry");
    request.click();request.click();
  },await a.evaluate(()=>state.code));
  await a.waitForFunction(()=>state?.pending);
  await b.getByText("Cancel request",{exact:true}).click();
  await a.waitForFunction(()=>!state?.code && !state?.pending);
  assert.equal(joins,1);
  assert.equal(await a.evaluate(()=>state.users.length),1);
});

test("Home paste queues one private note and QR image entry reaches the same approval",async t=>{
  const page=await setup(t),a=await page(),b=await page();
  await a.goto(new URL("/",a.url()).href);
  assert.deepEqual(await a.evaluate(()=>{
    const clipboardData=new DataTransfer();
    clipboardData.setData("text/plain","fixture note");
    document.body.dispatchEvent(new ClipboardEvent("paste",{bubbles:true,cancelable:true,clipboardData}));
    return [items.length,batch.rows.length,batch.rows[0].text];
  }),[0,1,"fixture note"]);
  await a.getByText("Connect a device",{exact:true}).click();
  await a.waitForFunction(()=>state?.qr);
  await b.evaluate(()=>joinRoom());
  const picker=b.waitForEvent("filechooser");
  await b.getByText("Open QR image",{exact:true}).click();
  const data=await a.evaluate(()=>state.qr.split(",")[1]);
  await (await picker).setFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from(data,"base64")});
  await b.waitForFunction(()=>state?.words && state.transferOnly);
  await a.waitForFunction(()=>state?.pending);
  const matches=await b.evaluate(expected=>state.words===expected,await a.evaluate(()=>state.pending));
  assert.ok(matches,"Approval phrase differs");
  assert.equal(await a.evaluate(()=>state.users.length),1);
});