import { chromium, firefox, webkit } from "playwright";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { start } from "./server.mjs";

test("Note reuse, link confirmation and Join profile return", async t => {
  const q = await (await setup(t))({viewport:{width:390,height:844}});
  const shot = async name => {
    if (!process.env.PORTAL_SHOTS) return;
    await q.waitForTimeout(350);
    await q.locator("dialog").screenshot({path:process.env.PORTAL_SHOTS+"/"+name+".png"});
  };
  assert.deepEqual(await q.evaluate(()=>{
    add(["first"]); remove(); add(["again","second","https://example.org/read"]);
    return items.map(i=>i.name);
  }),["Note 1","Note 2","Link"]);
  assert.equal(await q.locator(".card header b").count(),0);
  q.once("dialog", d=>d.dismiss());
  await q.locator(".webCard").click();
  await q.evaluate(()=>joinRoom("123456"));
  await shot("joining");
  await q.locator(".profileLink").click();
  await shot("choosing");
  await q.getByRole("button",{name:"Green",exact:true}).click();
  await q.getByText("Save profile",{exact:true}).click();
  assert.equal(await q.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()),"#08775e");
  assert.equal(await q.getByLabel("Space code or link").inputValue(),"123456");
  await q.evaluate(()=>timeOptions());
  await shot("timing");
});

test("Tile actions, private send and triangle material", {timeout:120000}, async t => {
  const page = await setup(t, true);
  const {a,p,click,wait,close} = await pair(page);
  await a.evaluate(() => post({invite:true}));
  await a.waitForFunction(() => state?.code);
  const third = await page();
  await third.evaluate(code => joinRoom(code), await a.evaluate(() => state.code));
  await click(third,"Request entry"); await click(a,"Admit");
  for (const q of [a,p,third]) { await wait(q,2); await close(q); }
  await a.evaluate(() => {
    const i = make(new File(["original bytes"],"sample.txt",{type:"text/plain"}),100,200);
    i.restored = true; items.push(i); paint(); select([i]);
    actions({clientX:100,clientY:180});
  });
  assert.deepEqual(await a.locator(".tileActionGroup").count(),4);
  await click(a,"Open");
  await click(a,"Rename");
  await a.getByLabel("Name",{exact:true}).fill("renamed");
  await click(a,"Apply");
  await a.evaluate(() => openItem(items.find(i => i.name === "renamed")));
  await click(a,"Assign");
  await a.getByLabel("Assignee").fill("Reviewer"); await click(a,"Apply");
  await a.evaluate(() => openItem(items.find(i => i.name === "renamed")));
  await click(a,"Send");
  const recipient = await a.evaluate(() => device([...peers.keys()][0]));
  await click(a,recipient);
  await p.waitForFunction(() => items.some(i => i.name === "renamed"));
  assert.equal(await p.evaluate(async () => items.find(i => i.name === "renamed").file.text()),"original bytes");
  assert.equal(await third.evaluate(() => items.some(i => i.name === "renamed")),false);
  assert.equal(await a.evaluate(() => filename(items.find(i => i.name === "renamed"))),"renamed.txt");
  await a.evaluate(() => {setPaper("Triangles"); patterns()});
  assert.ok(await a.locator('#panel .swatches [data-paper="Triangles"]').evaluate(e => getComputedStyle(e,"::before").maskImage.includes("data:image/svg+xml")));
});

test("Four independent devices sync and display participant presence", {timeout:120000}, async t => {
  const page = await setup(t, true);
  const {a,p,click,wait,close} = await pair(page);
  const clients = [a,p];
  for (let n=0;n<2;n++) {
    await a.evaluate(() => post({invite:true}));
    await a.waitForFunction(() => state?.code);
    const guest = await page({viewport:{width:768,height:1024}});
    await guest.evaluate(code => joinRoom(code), await a.evaluate(() => state.code));
    await click(guest,"Request entry");
    await click(a,"Admit");
    clients.push(guest);
    for (const client of clients) {
      await wait(client,clients.length-1);
      await close(client);
    }
  }
  for (const late of clients.slice(2)) assert.equal(await late.evaluate(()=>items.length),0);
  for (const [n,client] of clients.entries()) {
    await client.getByRole("button",{name:"People in this space"}).waitFor();
    await client.evaluate(n => add(["device " + n]),n);
  }
  for (const client of clients) {
    await client.waitForFunction(() => [0,1,2,3].every(n => items.some(i => i.text === "device " + n)),null,{timeout:60000});
    await client.getByRole("button",{name:"People in this space"}).click();
    assert.equal(await client.locator(".personRow").count(),4);
    await close(client);
  }
});

test("Switching spaces isolates boards, preserves the old board and shows people", {timeout:120000}, async t => {
  const page = await setup(t, true);
  const {a, p, click, wait, close} = await pair(page);
  const other = await page();
  await other.evaluate(() => { add(["other space","excluded history"]); sharing(); });
  await other.waitForFunction(() => state?.code);
  const code = await other.evaluate(() => state.code);
  await p.evaluate(() => add(["first space work"]));
  await a.waitForFunction(() => items.some(i => i.text === "first space work"));
  await p.evaluate(code => joinRoom(code), code);
  await click(p,"Request entry");
  await p.getByRole("heading",{name:"Switch spaces?"}).waitFor();
  await close(p);
  assert.ok(await p.evaluate(() => items.some(i => i.text === "first space work")));
  await p.evaluate(code => joinRoom(code), code);
  await click(p,"Request entry");
  await click(p,"Switch spaces");
  await other.locator(".historyReview summary").click();
  assert.equal(await other.locator(".historyReview input:checked").count(),0);
  await other.getByLabel(/other space/).check();
  assert.equal(await other.locator(".historyReview input:checked").count(),1);
  await other.getByRole("button",{name:"Admit"}).click();
  await wait(p,1);
  await p.waitForFunction(() => items.some(i => i.text === "other space"));
  assert.equal(await p.evaluate(() => items.some(i => i.text === "first space work" || i.text === "private" || i.text === "excluded history")),false);
  await a.waitForFunction(() => state.users.length === 1);
  assert.ok(await a.evaluate(() => items.some(i => i.text === "first space work")));
  await close(p);
  await p.getByRole("button",{name:"People in this space"}).click();
  await p.getByRole("button",{name:"Edit your profile"}).click();
  await p.getByLabel("Username").fill("Test Voyager");
  await p.getByRole("button",{name:"Blue",exact:true}).click();
  await click(p,"Save profile");
  await other.waitForFunction(() => Object.values(state.colors).includes("#2765c4") &&
    Object.values(state.names).includes("Test Voyager"));
  await p.evaluate(() => recentBoards());
  await p.getByRole("button",{name:/My Space ·/i}).first().click();
  await click(p,"Open board");
  await p.waitForFunction(() => !state && items.some(i => i.text === "first space work"));
  assert.equal(await p.evaluate(() => items.some(i => i.text === "other space")),false);
  await p.reload();
  await p.waitForFunction(() => items.some(i => i.text === "first space work"));
  await other.waitForFunction(() => state.users.length === 1);
});

test("Incoming files appear before their originals finish transferring", { timeout: 90000 }, async (t) => {
  const { a, p } = await pair(await setup(t, true));
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await a.route("**/relay", async route => {
    if ((route.request().postDataBuffer()?.length || 0) > 100000) await gate;
    await route.continue();
  });
  try {
    await a.evaluate(() => add([
      new File([new Uint8Array(2 * 1024 * 1024).fill(17)], "first-large.bin"),
      new File([new Uint8Array(2 * 1024 * 1024).fill(29)], "second-large.bin"),
    ]));
    await p.waitForFunction(() => document.querySelectorAll(".incomingTile").length === 2, null, {timeout: 15000});
    assert.equal(await p.evaluate(() => items.filter(i => i.name.endsWith("-large.bin")).length), 0);
  } finally { release(); }
  await p.waitForFunction(() => items.filter(i => i.name.endsWith("-large.bin")).length === 2, null, {timeout: 60000});
  assert.equal(await p.evaluate(() => document.querySelectorAll(".incomingTile").length), 0);
  assert.ok(await p.evaluate(async () => {
    for (const i of items.filter(i => i.name.endsWith("-large.bin"))) {
      const expected = i.name.startsWith("first") ? 17 : 29;
      if (!new Uint8Array(await i.file.arrayBuffer()).every(v => v === expected)) return false;
    }
    return true;
  }));
});


test("Pipelined relay preserves large and medium originals in both directions", { timeout: 90000 }, async (t) => {
  const { a, p } = await pair(await setup(t, true));
  const size = 3 * 1024 * 1024 + 137;
  for (const [q, label] of [[a, "host"], [p, "guest"]]) {
    assert.ok(await q.evaluate(() => [...peers.values()].every(peer => peer.pipeline)));
    await q.evaluate(({size, label}) => {
      const bytes = new Uint8Array(size);
      for (let i = 0; i < bytes.length; i++) bytes[i] = i % 251;
      const files = [new File([bytes], label + "-large.bin")];
      for (let i = 0; i < 4; i++)
        files.push(new File([new Uint8Array(65536).fill(i + 1)], label + "-" + i + ".bin"));
      add(files);
    }, {size, label});
  }
  for (const [q, label] of [[a, "guest"], [p, "host"]]) {
    await q.waitForFunction(label => items.filter(i => i.name.startsWith(label + "-")).length === 5, label, {timeout: 60000});
    assert.ok(await q.evaluate(async ({size, label}) => {
      for (const i of items.filter(i => i.name.startsWith(label + "-"))) {
        const bytes = new Uint8Array(await i.file.arrayBuffer());
        if (i.name.endsWith("-large.bin")) {
          if (bytes.length !== size || !bytes.every((v, n) => v === n % 251)) return false;
        } else {
          const value = Number(i.name.split("-")[1].split(".")[0]) + 1;
          if (bytes.length !== 65536 || !bytes.every(v => v === value)) return false;
        }
      }
      return true;
    }, {size, label}));
  }
});


test("workspace survives refresh and closing the tab with original files", { timeout: 90000 }, async (t) => {
  const page = await setup(t);
  const q = await page();
  const origin = new URL(q.url()).origin;
  await q.evaluate(() => {
    add([new File(["original bytes"], "sample.txt"), "A saved note"]);
    items[0].mask = document.createElement("canvas");
    boardTitle.value = "Field notes";
    boardTitle.dispatchEvent(new Event("input", { bubbles: true }));
    setPaper("Radial");
  });
  const stored = await q.evaluate(async () => {
    const id = sessionStorage.getItem("portal-current-workspace");
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("portal-workspaces", 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    for (let attempt=0;attempt<100;attempt++) {
    const value = await new Promise((resolve) => {
      const r = db.transaction("workspaces").objectStore("workspaces").get(id);
      r.onsuccess = () => resolve(r.result);
    });
    if (value?.title === "Field notes" && value?.paper === "Radial" && value.items.length===2) {
      db.close(); return true;
    }
    await new Promise(resolve=>setTimeout(resolve,50));
    }
    db.close(); return false;
  });
  assert.equal(stored,true,"Expected both items and the selected canvas in IndexedDB before refresh");
  await q.reload();
  await q.evaluate(()=>window.portalWorkspaces.list());
  await q.waitForFunction(() => items.length === 2);
  assert.deepEqual(await q.evaluate(async () => [
    boardTitle.value, paperName, await items[0].file.text(), items[1].text
  ]), ["Field notes", "Radial", "original bytes", "A saved note"]);
  const context = q.context();
  await q.close();
  const reopened = await context.newPage();
  await reopened.goto(origin + "/board");
  await reopened.waitForFunction(() => items.length === 2);
  assert.equal(await reopened.evaluate(() => boardTitle.value), "Field notes");
});


async function setup(t, stall = false) {
  const engine = {firefox,webkit}[process.env.PORTAL_BROWSER];
  const browser = engine ? await engine.launch() : await chromium.launch({
    channel: process.env.PORTAL_BROWSER || undefined,
  });
  const errors = [];
  t.signal.addEventListener("abort", () => void browser.close(), {once:true});
  t.after(async () => {
    await browser.close();
    assert.deepEqual(errors, []);
  });
  const origin = await start(t);
  async function page(options) {
    const context = await browser.newContext(options);
    const q = await context.newPage();
    q.on("pageerror", (error) => errors.push(error.message));
    q.setDefaultTimeout(30000);
    if (stall)
      await q.addInitScript(() => {
        window.RTCPeerConnection = class {
          connectionState = "connecting";
          createDataChannel() {
            return { readyState: "connecting", close() {} };
          }
          async setLocalDescription() {}
          close() {}
        };
      });
    await q.goto(origin + "/board");
    return q;
  }
  return page;
}

async function pair(page) {
  const a = await page(),
    p = await page({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await a.evaluate(() => {
    add(["private"]);
    sharing();
  });
  await a.waitForFunction(() => state?.qr);
  const cameraAvailable=await p.evaluate(()=>!!navigator.mediaDevices?.getUserMedia && !!HTMLCanvasElement.prototype.captureStream);
  if (cameraAvailable) await p.evaluate(
    async (src) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      const c = document.createElement("canvas");
      c.width = c.height = 600;
      c.getContext("2d").drawImage(im, 0, 0, 600, 600);
      navigator.mediaDevices.getUserMedia = async () =>
        (window.fake = c.captureStream(8));
      window.framesTimer = setInterval(
        () => c.getContext("2d").drawImage(im, 0, 0, 600, 600),
        120,
      );
      joinRoom();
    },
    await a.evaluate(() => state.qr),
  );
  const click = (q, name) =>
    q
      .getByRole("button", { name, exact: typeof name === "string" })
      .first()
      .click();
  if (cameraAvailable) await click(p, "Scan QR code");
  else {
    await p.evaluate(()=>joinRoom());
    const chooser=p.waitForEvent("filechooser");
    await click(p,"Open QR image");
    const data=await a.evaluate(()=>state.qr.split(",")[1]);
    await (await chooser).setFiles({name:"invite.png",mimeType:"image/png",buffer:Buffer.from(data,"base64")});
    await p.waitForFunction(()=>!!state?.words);
  }
  await a.getByLabel(/Include my earlier/).check();
  await click(a, "Admit");
  if (cameraAvailable) assert.equal(await p.evaluate(() => fake.getTracks()[0].readyState), "ended");

  const wait = async (q, n) =>
    q.waitForFunction(
      (n) =>
        peers.size === n &&
        [...peers.values()].every((p) => p.dc?.readyState === "open"),
      n,
    );
  await wait(a, 1);
  await wait(p, 1);
  const close = async (q) => q.evaluate(() => panel.close());
  await close(a);
  await close(p);
  await p.waitForFunction(() => items.some((i) => i.text === "private"));

  return { a, p, click, wait, close };
}
test("Encrypted relay, late admission, simultaneous drawing, edits and file integrity", { timeout: 90000 }, async (t) => {
  const page = await setup(t, true);
  const { a, p, click, wait, close } = await pair(page);
  assert.ok(
    await a.evaluate(() => [...peers.values()].every((peer) => peer.relay)),
  );
  async function draw(q, x) {
    await q.evaluate(() => {
      if (active !== "Pencil") choosePen("Pencil");
    });
    const y = await q.evaluate(
      (x) =>
        [330, 240, 520, 580, 650, 190].find(
          (y) => document.elementFromPoint(x, y)?.id === "pad",
        ),
      x,
    );
    if (!y) throw Error("No empty canvas");
    await q.mouse.move(x, y);
    await q.mouse.down();
    await q.mouse.move(x + 95, y + 60, { steps: 10 });
    await q.mouse.up();
  }
  const beforeDrawing=await p.evaluate(()=>[z,ox,oy]);
  await draw(a, 790);
  await p.waitForFunction(() => items.some((i) => i.ink));
  assert.deepEqual(await p.evaluate(()=>[z,ox,oy]),beforeDrawing);
  await p.locator("#latest").click({timeout:4000});
  assert(
    await p.evaluate(() => {
      const i = items.find((i) => i.ink);
      return ox + i.x * z >= 0 && ox + (i.x + i.w) * z <= innerWidth;
    }),
  );
  await click(p,"Back to my view");
  assert.deepEqual(await p.evaluate(()=>[z,ox,oy]),beforeDrawing);
  await draw(p, 100);
  await a.waitForFunction(() => items.filter((i) => i.ink).length === 2);

  await a.evaluate(() => {
    sharing();
    post({ invite: true });
  });
  await a.waitForFunction(() => state.code);
  const c = await page();
  await c.evaluate(
    (code) => joinRoom(code),
    await a.evaluate(() => state.code),
  );
  await click(c, "Request entry");
  await a.getByLabel(/Include my earlier/).check();
  await click(a, "Admit");
  for (const q of [a, p, c]) {
    await wait(q, 2);
    await close(q);
  }
  // The original guest must deliberately send their own earlier drawing too.
  await p.evaluate(() => sendToPerson(items.find(i=>i.ink && !i.from),state.users.at(-1)));
  await c.waitForFunction(() => items.length === 3);

  await Promise.all([draw(a, 500), draw(p, 130), draw(c, 480)]);
  for (const q of [a, p, c])
    await q.waitForFunction(() => items.filter((i) => i.ink).length >= 3);
  await c.evaluate(() => add([new File(["hello"], "test.txt"), "third"]));
  await a.evaluate(() => add(["first"]));
  await p.evaluate(() => add(["second"]));
  for (const q of [a, p, c]) {
    await q.waitForFunction(
      () =>
        ["first", "second", "third"].every((t) =>
          items.some((i) => i.text === t),
        ) && items.some((i) => i.name === "test.txt"),
    );
    assert.equal(
      await q.evaluate(() =>
        items.find((i) => i.name === "test.txt").file.text(),
      ),
      "hello",
    );
  }
  await c.evaluate(() => {
    items = items.filter((i) => !i.ink || i.from);
    paint();
  });
  await a.waitForFunction(() => items.filter((i) => i.ink).length === 4);
  await p.waitForFunction(() => items.filter((i) => i.ink).length === 4);

  await p.evaluate(() => {
    const i = items.find((i) => i.text === "private");
    i.x = 73;
    i.text = "revised";
    paint();
  });
  for (const q of [a, p, c])
    await q.waitForFunction(() =>
      items.some((i) => i.text === "revised" && i.x === 73),
    );
  await c.evaluate(() => {
    const i = items.find((i) => i.text === "first");
    select([i]);
    remove();
  });
  for (const q of [a, p, c])
    await q.waitForFunction(() => !items.some((i) => i.text === "first"));
  await a.waitForTimeout(800);
  const keys = (q) =>
    q.evaluate(() =>
      items
        .map((i) => JSON.stringify([i.name, i.x, i.y, i.w, i.h, i.text]))
        .sort(),
    );
  assert.deepEqual(await keys(a), await keys(p));
  assert.deepEqual(await keys(a), await keys(c));
  await c.evaluate(() =>
    add([new File([new Uint8Array(400000).fill(97)], "big.bin")]),
  );
  for (const q of [p, a])
    await q.waitForFunction(() =>
      items.some((i) => i.name === "big.bin" && i.file.size === 400000),
    );

  for (const q of [p, a])
    assert.ok(
      await q.evaluate(async () =>
        new Uint8Array(
          await items.find((i) => i.name === "big.bin").file.arrayBuffer(),
        ).every((v) => v === 97),
      ),
    );
});
test("Quick actions, tile hit testing, reading, clipboard, downloads and access settings", { timeout: 90000 }, async (t) => {
  const { a, p, click } = await pair(await setup(t));
  await a.keyboard.press("Control+k");
  await a.keyboard.type("fit all");
  await a.keyboard.press("Enter");
  await p.keyboard.press("Control+k");
  await p.keyboard.press("Escape");
  await a.keyboard.press("Control+f");
  await a.keyboard.type("private");
  await a.keyboard.press("Enter");
  assert.equal(await a.evaluate(() => chosen()[0]?.text), "private");

  for (const q of [a, p]) {
    if (q.context().browser().browserType().name()==="chromium") {
      await q.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    } else {
      // Playwright cannot grant OS clipboard permissions on these engines.
      // Exercise the same payload assertions with a context-local test clipboard.
      await q.evaluate(()=>{
        let value;
        Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
          writeText:async text=>{value=text},readText:async()=>value
        }});
      });
    }
    await q.evaluate(() => {
      panel.close();
      if (active !== "Pencil") choosePen("Pencil");
    });
  }
  for (const [sender, q, name] of [
    [a, p, "from-laptop.txt"],
    [p, a, "from-phone.txt"],
  ]) {
    await sender.evaluate(
      (name) =>
        add(
          [new File(["read " + name], name, { type: "text/plain" })],
          [190, 390],
        ),
      name,
    );
    await q.waitForFunction((name) => items.some((i) => i.name === name), name);
    await q.bringToFront();
    await q.evaluate(
      (name) => focusItems([items.find((t) => t.name === name)]),
      name,
    );
    let tile = q.getByRole("group", { name, exact: true });
    assert.match(await tile.getAttribute("aria-description"), /select/i);
    await tile.waitFor();
    const box = await tile.boundingBox();
    const y = box.y + box.height / 2;
    await q.mouse.move(box.x - 32, y);
    await q.mouse.down();
    await q.mouse.move(box.x + box.width + 30, y, { steps: 14 });
    for (const phase of ["during", "after"]) {
      if (phase === "after") await q.mouse.up();
      assert.equal(
        await q.evaluate(
          ([x, y]) =>
            document
              .elementFromPoint(x, y)
              ?.closest(".card")
              ?.getAttribute("aria-label"),
          [box.x + 90, y],
        ),
        name,
      );
    }

    await tile.getByRole("button", { name: "Actions for " + name }).click();
    await click(q, "Open");
    await q.waitForFunction(
      () =>
        !document.querySelector(".reader")?.textContent.includes("Reading…"),
    );
    assert.equal(await q.locator(".reader").innerText(), "read " + name);
    await click(q, "Copy text");
    await q.waitForFunction(
      async (name) => (await navigator.clipboard.readText()) === "read " + name,
      name,
    );
    const download = q.waitForEvent("download");
    await q
      .locator("dialog")
      .getByRole("button", { name: "Download", exact: true })
      .click();
    assert.equal(
      readFileSync(await (await download).path(), "utf8"),
      "read " + name,
    );
    await click(q, "Copy file");
    assert.equal(await q.evaluate(() => copiedFile.name), name);
  }
  await a.bringToFront();
  await a.evaluate(() => settingsPanel());

  await click(a, "Manage users");
  await a.locator("dialog select").selectOption("Comment");
  assert.equal(await a.evaluate(() => state.roles[state.users[1]]), "Edit");
  await a
    .locator("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await p.waitForFunction(() => state.roles[state.id] === "Comment");
  await p.evaluate(() => settingsPanel());
});

test("Mobile landing keeps the handoff steps in one row and the privacy visual legible", async (t) => {
  const makePage = await setup(t);
  const page = await makePage({ viewport: { width: 390, height: 844 } });
  const origin = new URL(page.url()).origin;
  await page.goto(origin + "/");

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await page.evaluate(() => {
      const story = document.querySelector("#home #how .story");
      const icons = [...story.querySelectorAll(".illustrate")].map((el) =>
        el.getBoundingClientRect(),
      );
      const privacy = document.querySelector("#home #privacy svg.entryStory");
      const privacyCopy = document.querySelector("#home #privacy > p");
      return {
        columns: getComputedStyle(story).gridTemplateColumns.split(" ").length,
        iconTops: icons.map((box) => Math.round(box.top)),
        privacyWidth: Math.round(privacy.getBoundingClientRect().width),
        privacyTop: Math.round(privacy.getBoundingClientRect().top),
        privacyCopyBottom: Math.round(privacyCopy.getBoundingClientRect().bottom),
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
      };
    });
    assert.equal(layout.columns, 3, `handoff should be one row at ${width}px`);
    assert.equal(new Set(layout.iconTops).size, 1, "handoff icons should align");
    assert.ok(layout.privacyWidth >= 240, "privacy illustration should stay large");
    assert.ok(layout.privacyTop > layout.privacyCopyBottom, "privacy illustration should follow the copy");
    assert.ok(layout.pageWidth <= layout.viewportWidth, "page should not overflow");
  }
});
test("ZIP export preserves bytes and resolves duplicate filenames", { timeout: 90000 }, async (t) => {
  const page = await setup(t),
    q = await page();
  await q.evaluate(() => {
    add([new File(["alpha"], "same.txt"), new File(["beta"], "same.txt")]);
    exportsPanel();
  });
  const pending = q.waitForEvent("download");
  await q.getByRole("button", { name: "Download ZIP" }).click();
  const data = unzipSync(readFileSync(await (await pending).path()));
  assert.equal(Object.keys(data).length, 2);
  assert.deepEqual(
    Object.values(data)
      .map((bytes) => new TextDecoder().decode(bytes))
      .sort(),
    ["alpha", "beta"],
  );
});

test("People access settings protect the shared board and restore editing", { timeout: 90000 }, async (t) => {
  const { a, p, click, close } = await pair(await setup(t));
  await a.getByRole("button", { name: "People in this space" }).click();
  await a.locator(".personName").filter({ hasNotText: "You" }).first().click();
  await a.locator("dialog select").selectOption("View");
  await click(a, "Save access");
  await p.waitForFunction(() => state.roles[state.id] === "View");
  const before = await p.evaluate(() => items.length);
  await p.evaluate(() => add(["blocked edit"]));
  assert.equal(await p.evaluate(() => items.length), before);
  assert.equal(await p.locator("body").evaluate(el => el.classList.contains("readOnlySpace")), true);
  await a.evaluate(() => add(["host update"]));
  await p.waitForFunction(() => items.some(i => i.text === "host update"));
  await a.evaluate(() => post({ access: { [state.users[1]]: "Comment" } }));
  await p.waitForFunction(() => state.roles[state.id] === "Comment");
  await p.evaluate(() => openItem(items.find(i => i.text === "host update")));
  await click(p, "Comment");
  await p.locator("dialog textarea").fill("Looks good");
  await click(p, "Send comment");
  await a.waitForFunction(() => items.find(i => i.text === "host update")?.comments?.length === 1);
  await a.evaluate(() => post({ access: { [state.users[1]]: "Edit" } }));
  await p.waitForFunction(() => state.roles[state.id] === "Edit");
  await close(p);
  await p.evaluate(() => add(["editor update"]));
  await a.waitForFunction(() => items.some(i => i.text === "editor update"));
});

test("Add keeps the same target, respects Escape and supports every viewport", async t=>{
  const page=await setup(t), q=await page({reducedMotion:"reduce"});
  for(const width of [320,375,390,393,430,768,1024,1280,1440,1920]) {
    await q.setViewportSize({width,height:width>1000?768:844});
    const plus=q.locator("#plus");
    const before=await plus.boundingBox();
    await plus.click();
    const after=await plus.boundingBox();
    assert.ok(Math.abs(before.x-after.x)<2 && Math.abs(before.y-after.y)<2, JSON.stringify({width,before,after}));
    assert.equal(await q.locator("#bodyPanel button").count(),3);
    for(const b of await q.locator("#bodyPanel button").all()){
      const box=await b.boundingBox();
      const radius=Math.hypot(box.x+box.width/2-before.x-before.width/2,box.y+box.height/2-before.y-before.height/2);
      assert.ok(radius>=64 && radius<=74 && box.width>=44);
      assert.ok(box.x>=0 && box.y>=0 && box.x+box.width<=width);
    }
    await q.keyboard.press("Escape");
    await q.waitForFunction(()=>document.activeElement===plus && !panel.open && !panel.contains(plus),null,{timeout:3500}).catch(async error=>{
      const state=await q.evaluate(()=>[innerWidth,document.activeElement.tagName,document.activeElement.id,panel.open,panel.contains(plus)]);
      throw new Error("Add focus state "+JSON.stringify(state),{cause:error});
    });
    assert.ok(await plus.isVisible());
  }
  await q.keyboard.press("a"); await q.locator("#plus").click();
  assert.equal(await q.locator("dialog").isVisible(),false);
  await q.evaluate(()=>setAppearance("system"));
  await q.emulateMedia({colorScheme:"dark"});
  await q.waitForFunction(()=>document.documentElement.classList.contains("dark"));
});
test("Quick Send stages locally and verifies only the chosen recipient", {timeout:90000},async t=>{
  const page=await setup(t);
  const {a,p,click,close,wait}=await pair(page);
  await a.evaluate(()=>quickSend());
  const chooser=a.waitForEvent("filechooser");
  await click(a,"Choose files");
  await (await chooser).setFiles([42,400000].map(n=>({name:n+".bin",mimeType:"application/octet-stream",buffer:Buffer.alloc(n,33)})));
  assert.equal(await a.evaluate(()=>items.some(i=>i.file)),false);
  await close(a);
  await a.evaluate(()=>post({invite:true}));
  await a.waitForFunction(()=>state.code);
  const c=await page();
  await c.evaluate(code=>joinRoom(code),await a.evaluate(()=>state.code));
  await click(c,"Request entry");await click(a,"Admit");
  for(const q of [a,p,c]){await wait(q,2);await close(q)}
  await a.evaluate(()=>quickSend());
  await click(a,"Send to "+await p.evaluate(()=>device(state.id)));
  await a.waitForFunction(()=>batch.rows.every(r=>r.status==="Delivered"));
  assert.deepEqual(await p.evaluate(async()=>Promise.all(items.filter(i=>i.file).map(async i=>[i.file.size,new Uint8Array(await i.file.arrayBuffer()).every(v=>v===33)]))),[[42,true],[400000,true]]);
  assert.equal(await c.evaluate(()=>items.length+incomingTiles.size),0);
});

test("Transfer-only admission isolates history and future changes but permits original delivery", {timeout:60000},async t=>{
  const page=await setup(t), host=await page(), receiver=await page();
  await host.evaluate(()=>{add(["before"]);sharing()});
  await host.waitForFunction(()=>state?.code);
  await receiver.evaluate(code=>joinRoom(code),await host.evaluate(()=>state.code));
  await receiver.getByText("Request entry",{exact:true}).click();
  await host.getByText("Transfer only",{exact:true}).click();
  await receiver.waitForFunction(()=>state?.roles?.[state.id]==="Transfer" && [...peers.values()][0]?.dc?.readyState==="open");
  await host.waitForFunction(()=>[...peers.values()][0]?.dc?.readyState==="open");
  await host.evaluate(async()=>{
    panel.close();add(["after"]);
    const peer=peers.get(state.users[1]);
    receiveCursor(peer,state.users[1],[12,30]);
    if(peer.cursorNode) throw Error("Transfer guest exposed pointer");
    await sendToPerson(make(new File(["intended"],"only.txt"),0,0),state.users[1]);
  });
  await receiver.waitForFunction(()=>items.length>0);
  assert.deepEqual(await receiver.evaluate(()=>items.map(i=>i.name)),["only.txt"]);
  assert.equal(await receiver.evaluate(()=>items[0].file.text()),"intended");
});

test("Local Library folders, favorites, selection and portable restore", async t=>{
  const page=await setup(t), q=await page();
  await q.evaluate(()=>{add(["Project note"]);fileLocally(items)});
  await q.getByLabel("Folder path").fill("Projects/Sketches");
  await q.locator("dialog").getByText("Save",{exact:true}).click();
  await q.getByLabel("Favorite Note 1").click();
  await q.getByLabel("Filter items").selectOption({label:"Folder · Projects"});
  assert.equal(await q.locator(".libraryList > div").count(),1);
  await q.evaluate(()=>{panel.close();select(items);window.portalLocalChange()});
  await q.waitForTimeout(500);
  await q.reload();
  await q.waitForFunction(()=>items.length===1);
  assert.equal(await q.evaluate(()=>sel.has(items[0].id)),true);
  assert.deepEqual(await q.evaluate(async()=>{
    const b=boardBlob();items=[];await openBlob(b);
    return [items[0].text,items[0].folder,items[0].favorite];
  }),["Project note","Projects/Sketches",true]);
});
test("A failed compact transfer stops after three attempts and can be retried", {timeout:60000},async t=>{
  const {a,p}=await pair(await setup(t));
  await a.evaluate(()=>{
    window.originalCompact=sendCompact;
    sendCompact=async()=>{throw Error("simulated interruption")};
    add(["retry me"]);
  });
  await a.waitForFunction(()=>[...peers.values()][0].attempts.get(items.at(-1).id)?.count===3);
  await a.evaluate(()=>{sendCompact=window.originalCompact;openItem(items.at(-1))});
  await a.getByRole("button",{name:/Retry for/}).click();
  await p.waitForFunction(()=>items.some(i=>i.text==="retry me"));
  assert.equal(await p.evaluate(()=>items.filter(i=>i.text==="retry me").length),1);
});

test("Add glyph rotates both ways without replacing the button",async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844},reducedMotion:"no-preference"});
  const checks=await q.evaluate(async()=>{
    const target=plus,icon=target.querySelector("svg");
    target.click();
    const enter=icon.getAnimations()[0];
    const from=enter.effect.getKeyframes()[0].transform;
    await enter.finished;
    const open=getComputedStyle(icon).transform;
    target.click();
    const exit=icon.getAnimations()[0];
    const finish=exit.effect.getKeyframes().at(-1).transform;
    await exit.finished;
    return [target===plus,from,open,finish,getComputedStyle(icon).transform];
  });
  assert.equal(checks[0],true);
  assert.match(checks[1],/0deg/);
  assert.match(checks[2],/0.707/);
  assert.match(checks[3],/0deg/);
  assert.equal(checks[4],"none");
});

test("Quick Send drops stay private and can be removed individually",async t=>{
  const q=await (await setup(t))();
  await q.evaluate(()=>{
    quickSend();
    const transfer=new DataTransfer();
    for(const name of ["one.txt","two.txt"]) transfer.items.add(new File(["test"],name));
    document.querySelector(".sendDrop").dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:transfer}));
  });
  await q.getByLabel("Remove one.txt").click();
  assert.deepEqual(await q.evaluate(()=>[items.length,...batch.rows.map(r=>r.file.name)]),[0,"two.txt"]);
  await q.getByLabel("Remove two.txt").click();
  assert.equal(await q.locator(".queueList > div").count(),0);
  assert.equal(await q.evaluate(()=>document.activeElement.textContent),"Choose files");
  await q.evaluate(()=>{add(["Hello"]);library()});
  await q.getByLabel("Search names, notes and folders").fill("absent");
  await q.getByText("Reset filters").click();
  assert.equal(await q.locator(".libraryList > div").count(),1);
});

test("Local profile is available before Invite and tints hero and Canvas",async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844}});
  await q.locator("#boardProfile").click({timeout:4000});
  await q.getByRole("button",{name:"Edit profile",exact:true}).click();
  await q.getByRole("button",{name:"Blue",exact:true}).click();
  await q.getByText("Save profile",{exact:true}).click();
  await q.reload();
  assert.equal(await q.locator("#boardProfile .personAvatar").count(),1);
  assert.equal(await q.evaluate(()=>state?.users?.length||0),0);
  for(const mode of ["light","dark"]){
    const result=await q.evaluate(mode=>{
      setAppearance(mode);
      const read=n=>getComputedStyle(n).backgroundColor;
      setPaper("Dark");const solid=read(surface);patterns();
      const swatch=read(document.querySelector('.swatches [data-paper="Dark"]'));
      const checks=document.querySelector('.swatches [data-paper="Checks"]');
      setPaper("Checks");
      return [solid,swatch,read(surface),read(checks),getComputedStyle(surface).backgroundImage,getComputedStyle(checks).backgroundImage];
    },mode);
    assert.equal(result[0],result[1]);assert.equal(result[2],result[3]);
    assert.notEqual(result[0],result[2]);assert.match(result[4],/conic-gradient/);assert.match(result[5],/conic-gradient/);
  }
  await q.goto(new URL("/",q.url()).href);
  await q.locator("#homeProfile").click();
  await q.getByRole("button",{name:"Edit profile",exact:true}).click();
  assert.equal(await q.getByRole("button",{name:"Blue",exact:true}).getAttribute("aria-pressed"),"true");
  assert.equal(await q.evaluate(()=>getComputedStyle(document.querySelector(".scene .token span")).getPropertyValue("--deep").trim()),"#2765c4");
});

test("Undo removal preserves later additions and search matches accented folder names",async t=>{
  const q=await (await setup(t))();
  await q.evaluate(()=>{add(["Original"]);remove();add(["Later"]);});
  await q.getByLabel("Undo removal").click({timeout:3000});
  assert.deepEqual(await q.evaluate(()=>items.map(i=>i.text)),["Later","Original"]);
  await q.evaluate(()=>{items[1].folder="Café_Projet";searchBoard(true)});
  await q.getByLabel("Find an action or item").fill("projet cafe");
  assert.equal(await q.locator(".quickFind button").count(),1);
  await q.keyboard.press("Enter");
  assert.equal(await q.evaluate(()=>chosen()[0].text),"Original");
});

test("Quick Send bounds parallel delivery, cancels lost receipts and retries without duplicates", {timeout:60000}, async t=>{
  const {a,p,click}=await pair(await setup(t));
  await a.evaluate(()=>{
    const peer=[...peers.values()][0];
    peer.receipts.get=key=>batch?.rows.some(row=>row.key===key) ? undefined : Map.prototype.get.call(peer.receipts,key);
    batch={rows:Array.from({length:6},(_,i)=>({
      file:new File(["payload-"+i],i+".txt"),key:crypto.randomUUID(),verified:0,status:"Staged"
    }))};
    quickSend();
  });
  await click(a,/^Send to /);
  await p.waitForFunction(()=>items.filter(i=>i.direct).length===4);
  assert.equal(await a.evaluate(()=>batch.rows.filter(r=>[...peers.values()][0].receipts.has(r.key)).length),4);
  await a.keyboard.press("Escape");
  await a.locator("#queueButton").click();
  await click(a,"Cancel remaining");
  await a.waitForFunction(()=>!batch.running,null,{timeout:2500});
  assert.deepEqual(await a.evaluate(()=>[batch.rows.filter(r=>[...peers.values()][0].receipts.has(r.key)).length,batch.rows.filter(r=>r.status==="Cancelled").length]),[0,2]);
  await a.evaluate(()=>{delete [...peers.values()][0].receipts.get});
  await click(a,/^Retry remaining for /);
  await a.waitForFunction(()=>batch.rows.every(r=>r.status==="Delivered"));
  assert.deepEqual(await p.evaluate(async()=> (await Promise.all(items.filter(i=>i.direct).map(i=>i.file.text()))).sort()),Array.from({length:6},(_,i)=>"payload-"+i));
  await click(a,"Done");
  assert.equal(await a.locator("#queueButton").isVisible(),false);
});

test("Dashboard keeps guest work local and encrypted snapshots restore originals",async t=>{
  const q=await (await setup(t))({viewport:{width:320,height:720}});
  await q.evaluate(()=>{add(["guest",new File(["data"],"test.txt")]);more()});
  await q.getByRole("button",{name:"Dashboard",exact:true}).click();
  await q.getByText(/Local preview/).waitFor();
  assert.equal(await q.evaluate(()=>panel.scrollWidth<=panel.clientWidth),true);
  const result=await q.evaluate(async()=>{
    const original=boardBlob();
    const phrase="temporary test only";
    const sealed=await sealSnapshot(original,phrase);
    const decoded=new Blob([decode64(encode64(new Uint8Array(await sealed.arrayBuffer())))]);
    let failed=false;
    try{await sealSnapshot(decoded,"wrong",true)}catch{failed=true}
    const opened=await sealSnapshot(decoded,phrase,true);
    return [failed,await hash(opened)===await hash(original),items.length];
  });
  assert.deepEqual(result,[true,true,2]);
});

import {previewDatabase} from "../preview.mjs";
import {account} from "../account.mjs";
test("Dashboard saves a private copy and opens it in a second browser", {timeout:60000},async t=>{
  const page=await setup(t),a=await page({serviceWorkers:"block"}),b=await page({serviceWorkers:"block",viewport:{width:390,height:844}});
  const {DB,db}=previewDatabase();t.after(()=>db.close());
  for(const q of [a,b]){
    await q.route("**/account",async route=>{
      const request=new Request("https://example.invalid/account",{method:"POST",
        headers:{origin:"https://example.invalid","content-type":"application/json"},body:route.request().postData()});
      const response=await account(request,DB,"test-profile");
      await route.fulfill({status:response.status,contentType:"application/json",body:await response.text()});
    });
  }
  const click=(q,name)=>q.getByRole("button",{name,exact:true}).click({timeout:5000});
  const phrase="test only snapshot 123";
  await a.evaluate(()=>{add(["Team brief",new File(["original"],"clip.txt")]);dashboard()});
  await a.getByText("Saved Boards",{exact:true}).waitFor({timeout:5000});
  assert.doesNotMatch(await a.locator("#bodyPanel").innerText(),/Create profile|Sign out|Account & privacy/);
  await a.evaluate(()=>portalSettings());
  await click(a,"Account");
  await click(a,"Create profile");await click(a,"Save account profile");
  await a.getByText("Sign out",{exact:true}).waitFor({timeout:5000});
  await click(a,"Back to Settings");
  await click(a,"Privacy");
  await click(a,"Back to Settings");
  await a.evaluate(()=>dashboard());
  await click(a,"Friends");
  await a.getByLabel("Friend code",{exact:true}).waitFor({timeout:4000});
  await click(a,"Back to Dashboard");
  await click(a,"Save current Board");
  assert.doesNotMatch(await a.locator("#bodyPanel").innerText(),/Sign out|Delete Portal account/);
  await a.getByLabel("Snapshot title").fill("Sample");
  await a.getByLabel("Snapshot passphrase").fill(phrase);
  await a.getByLabel("Repeat passphrase").fill(phrase);
  await click(a,"Encrypt and save");
  await a.getByRole("button",{name:/^Sample/}).waitFor({timeout:6000});
  await b.evaluate(()=>{add(["Prior work"]);dashboard()});
  await b.getByRole("button",{name:/^Sample/}).click({timeout:5000});
  await b.getByLabel("Snapshot passphrase").fill(phrase);
  await click(b,"Open privately");
  await b.waitForFunction(()=>items.length===2,null,{timeout:5000});
  assert.deepEqual(await b.evaluate(async()=>[items[0].text,await items[1].file.text(),state?.users?.length||0]),["Team brief","original",0]);
  assert.equal(await b.evaluate(async()=> (await portalWorkspaces.list()).length),1);
});

test("Dashboard is visible from home, archives by project and opens directly",async t=>{
  const q=await (await setup(t))({viewport:{width:320,height:760}});
  const origin=new URL(q.url()).origin;
  await q.goto(origin);
  for(const width of [320,360,390,768,1024,1366]){
    await q.setViewportSize({width,height:760});
    assert.equal(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector(".dashEntry").getBoundingClientRect().width>50),true,String(width));
  }
  await q.getByRole("link",{name:"Dashboard"}).click();
  await q.getByText(/Local preview/).waitFor();
  await q.locator(".currentBoard").click();
  await q.getByLabel("Space name").fill("Trip notes");
  await q.evaluate(async()=>{add(["京都"]);await changeWorkspace();await recentBoards()});
  await q.getByLabel("Organize Trip notes").click();
  await q.getByLabel("Project (optional)").fill("Japan");
  await q.getByLabel("Pin to Dashboard").check();
  await q.getByRole("button",{name:"Save changes"}).click();
  await q.getByRole("heading",{name:"Japan"}).waitFor();
  await q.goto(origin+"/dashboard");
  await q.locator(".dashRecents button").filter({hasText:"Japan"}).click();
  await q.waitForFunction(()=>items[0]?.text==="京都");
  assert.equal(await q.getByLabel("Space name").inputValue(),"Trip notes");
});

test("Returning home leaves the Space and keeps later drops private", {timeout:60000},async t=>{
  const {a,p,click}=await pair(await setup(t));
  await a.evaluate(()=>goHome());
  await click(a,"Return home");
  assert.equal(await a.evaluate(()=>!state && !ws && board.hidden),true);
  await a.evaluate(()=>add(["new private work"]));
  await p.waitForFunction(()=>!state || state.users.length===1);
  assert.equal(await p.evaluate(()=>items.some(i=>i.text==="new private work")),false);
});

test("Phone toolbar keeps time and privacy separate and the interactive demo completes",async t=>{
  const page=await (await setup(t))({viewport:{width:390,height:844},reducedMotion:"reduce"});
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [320,360,375,390,430,600,768,1024]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>{
      const privacy=privacyControl.getBoundingClientRect(),timer=clock.getBoundingClientRect();
      return privacy.right<timer.left && timer.right<=innerWidth && privacy.left>=0;
    }),"Space controls overlap at "+width);
  }
  await page.goto(new URL("/",page.url()).href);
  await page.getByRole("button",{name:"Play handoff"}).click();
  await page.waitForFunction(()=>document.querySelectorAll(".landingSlot.occupied").length===6);
  assert.equal(await page.locator(".scene .token").count(),6);
});

test("Pointer sharing is optional, follows world coordinates and stops on request", {timeout:60000}, async t=>{
  const {a,p,close}=await pair(await setup(t,true));
  await a.evaluate(()=>presencePanel());
  const toggle=a.getByLabel("Show my pointer on the Board");
  assert.equal(await toggle.isChecked(),false);
  await toggle.check(); await close(a);
  await a.mouse.move(340,310);
  await p.waitForSelector(".peerCursor",{state:"attached",timeout:6000});
  assert.deepEqual(await p.evaluate(()=>[...peers.values()][0].cursorPosition),
    await a.evaluate(()=>point([340,310]).map(Math.round)));
  await a.evaluate(()=>presencePanel());
  await toggle.uncheck();
  await p.waitForSelector(".peerCursor",{state:"detached",timeout:2000});
});
test("Arrange mixed sizes, undo and duplicate on phone",async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844}});
  await q.evaluate(()=>{
    add(["first","second","third"]);
    items.forEach((i,n)=>Object.assign(i,{x:[0,130,500][n],w:100+n*20}));
    paint();select(items);
  });
  await q.keyboard.press("Shift+a");
  await q.getByText("Equal horizontal spacing",{exact:true}).click({timeout:3000});
  assert.deepEqual(await q.evaluate(()=>items.map(i=>i.x)),[0,240,500]);
  await q.keyboard.press("Control+z");
  assert.deepEqual(await q.evaluate(()=>items.map(i=>i.x)),[0,130,500]);
  await q.keyboard.press("Control+a");
  await q.keyboard.press("Control+d");
  assert.equal(await q.evaluate(()=>items.length),6);
});

test("Offline launch with query string uses the shell and preserves local work", {timeout:30000},async t=>{
  const q=await (await setup(t))();
  await q.evaluate(async()=>{await navigator.serviceWorker.ready;add(["offline draft"])});
  await q.waitForFunction(()=>navigator.serviceWorker.controller);
  await q.waitForTimeout(800);
  await q.context().setOffline(true);
  await q.goto(new URL("/board?v=4",q.url()).href);
  await q.waitForFunction(()=>items.some(i=>i.text==="offline draft"),null,{timeout:6000});
  await q.evaluate(()=>add(["edited offline"]));
  await q.waitForTimeout(800);
  await q.reload();
  await q.waitForFunction(()=>items.some(i=>i.text==="edited offline"),null,{timeout:6000});
});

test("Long notes move both ways without resending the text", {timeout:45000},async t=>{
  const {a,p}=await pair(await setup(t,true));
  await a.evaluate(()=>add(["q".repeat(80000)]));
  await p.waitForFunction(()=>items.some(i=>i.text?.length===80000));
  for (const [sender,recipient,x] of [[p,a,224],[a,p,408]]) {
    await sender.evaluate(x=>{
      const peer=[...peers.values()][0];
      if(!peer.geometry) throw Error("Missing geometry negotiation");
      const send=peer.dc.send.bind(peer.dc);
      window.geometryBytes=[];
      peer.dc.send=data=>{
        if(typeof data==="string" && /"moveCopy"|"geometry"/.test(data)) geometryBytes.push(data.length);
        return send(data);
      };
      items.find(i=>i.text?.length===80000).x=x;
      paint();syncBoards();
    },x);
    await recipient.waitForFunction(x=>items.some(i=>i.text==="q".repeat(80000)&&i.x===x),x,{timeout:5000});
    assert.ok(await sender.evaluate(()=>geometryBytes.some(size=>size<1000)));
  }
});

test("Homepage keeps one accessible promise with either motion preference", {timeout:30000},async t=>{
  const q=await (await setup(t))({viewport:{width:320,height:760},reducedMotion:"no-preference"});
  await q.goto(new URL("/",q.url()).href);
  const title=q.getByRole("heading",{name:"One space. Every device. Every file. Every idea. Every person."});
  assert.ok(await title.isVisible());
  const word=q.locator("#heroWord"), reel=q.locator("#heroReel");
  await q.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().iterations===1 && a.effect.target.contains(document.querySelector("#heroWord"))).map(a=>a.finished))});
  const seen=new Set(["device."]), bounds=await reel.boundingBox();
  for(let i=0;i<3;i++){
    await q.waitForFunction(list=>!list.includes(document.querySelector("#heroWord").textContent),[...seen],{timeout:5500});
    seen.add(await word.textContent());
    assert.deepEqual(await reel.boundingBox(),bounds);
  }
  assert.deepEqual(seen,new Set(["device.","idea.","file.","person."]));
  await reel.click();
  assert.equal(await reel.getAttribute("aria-label"),"Resume rotating words");
  assert.equal(await reel.evaluate(n=>getComputedStyle(n,"::after").content),"none");
  await q.getByRole("button",{name:"Join with code",exact:true}).click();
  assert.ok(await q.getByLabel("Space code or link").isVisible());
  await q.keyboard.press("Escape");
  await q.locator("#homeProfile").click();
  assert.ok(await q.locator("dialog").getByRole("button",{name:"Dashboard"}).isVisible());
  await q.locator("dialog").getByRole("button",{name:"Settings"}).click();
  assert.equal(await q.locator("dialog[open]").getByRole("checkbox").count(),0);
  assert.equal(await q.locator(".sampleField").getByRole("checkbox").count(),3);
  await q.emulateMedia({reducedMotion:"reduce"});
  await q.reload();
  await q.waitForTimeout(3800);
  assert.equal(await word.textContent(),"device.");
  assert.ok(await reel.isDisabled());
  assert.ok(await title.isVisible());
});

test("Guest edits beyond the small message limit keep one original", {timeout:45000},async t=>{
  const {a,p}=await pair(await setup(t,true));
  await p.evaluate(()=>{items.find(i=>i.text==="private").text="京都".repeat(70000);paint();syncBoards()});
  for(const q of [a,p]){
    await q.waitForFunction(()=>items.length===1 && items[0].text==="京都".repeat(70000),null,{timeout:9000});
  }
  await a.evaluate(()=>{items[0].text="next";paint();syncBoards()});
  await p.waitForFunction(()=>items.length===1 && items[0].text==="next",null,{timeout:6000});
});
test("Local versions survive trash, restore and confirmed removal",async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844}});
  q.setDefaultTimeout(4000);
  const click=name=>q.getByRole("button",{name,exact:true}).click();
  await q.evaluate(()=>{boardTitle.value="Draft";add(["one",new File(["original"],"sample.txt")]);dashboard()});
  await click("Save local version");
  await q.locator(".dashRecents button").first().waitFor();
  await click("Recent boards");
  await click("Organize Draft");await click("Move to Trash");
  await click("Trash");await click("Restore");await click("Organize Draft");
  await click("Move to Trash");await click("Trash");await click("Delete");await click("Cancel");
  await click("Delete");await click("Delete permanently");
  await q.getByText("Trash is empty.").waitFor();
  assert.equal(await q.evaluate(()=>items.find(i=>i.file).file.text()),"original");
});

test("Concurrent changes keep the shared edit and recover the unfinished draft privately", {timeout:45000},async t=>{
  const {a,p}=await pair(await setup(t,true));
  await p.evaluate(()=>{world.replaceChildren();edit(items[0]);editing.value="my draft"});
  await a.evaluate(()=>{items[0].text="their edit";paint();syncBoards()});
  await p.waitForFunction(()=>items[0].text==="their edit",null,{timeout:6000});
  await p.evaluate(()=>editing.blur());
  await p.waitForFunction(async()=> (await portalWorkspaces.list()).some(b=>b.title.startsWith("Recovered")),null,{timeout:4000});
  await p.waitForTimeout(500);
  for(const q of [p,a]) assert.deepEqual(await q.evaluate(()=>items.map(i=>i.text)),["their edit"]);
  assert.equal(await a.evaluate(async()=> (await portalWorkspaces.list()).length),0);
});

test("Settings detects new builds without reloading a Board",async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844}});
  q.setDefaultTimeout(4000);
  await q.evaluate(()=>{add(["unsaved"]);portalSettings()});
  const check=q.getByText("Check for updates",{exact:true});
  await check.click();
  await q.getByText(/Up to date ·/).waitFor();
  await q.route("**/build.json",route=>route.fulfill({json:{release:"000000000000"}}));
  await check.click();
  await q.getByText(/Update available/).waitFor();
  assert.equal(await q.evaluate(()=>items[0].text),"unsaved");
});
test("Solid Pencil responds to pen pressure and keeps fixed mode",async t=>{
  const q=await (await setup(t))();
  const widths=await q.evaluate(()=>{
    const c=document.createElement("canvas");c.width=180;c.height=80;
    const ctx=c.getContext("2d");
    const measure=(variablePressure)=>{
      ctx.clearRect(0,0,180,80);
      trace(ctx,{...pens.Pencil,tool:"Pencil",width:20,variablePressure,points:[[20,40,.1],[150,40,.95]]});
      return [20,150].map(x=>ctx.getImageData(x,0,1,80).data.filter((a,i)=>i%4===3&&a>0).length);
    };
    return [measure(true),measure(false)];
  });
  assert.ok(widths[0][1]>widths[0][0]*2);
  assert.equal(widths[1][0],widths[1][1]);
});

test("Tab titles follow renamed, restored and switched Spaces; launcher stays aligned",async t=>{
  const q=await (await setup(t))({viewport:{width:320,height:760}});
  await q.evaluate(()=>portalWorkspaces.ready);
  assert.equal(await q.title(),"Portal · My Space");
  await q.getByLabel("Space name").fill("Field notes");
  assert.equal(await q.title(),"Portal · Field notes");
  await q.waitForTimeout(500);
  await q.reload();
  await q.waitForFunction(()=>document.title==="Portal · Field notes",null,{timeout:4000});
  await q.evaluate(()=>changeWorkspace());
  assert.equal(await q.title(),"Portal · My Space");
  await q.evaluate(()=>goHome(true));
  assert.equal(await q.title(),"Portal");
  await q.evaluate(()=>startChoice());
  const rows=await q.locator("dialog #bodyPanel button").evaluateAll(bs=>bs.slice(-2).map(b=>b.getBoundingClientRect().top));
  assert.equal(rows[0],rows[1]);
});

test("Avatar beside theme links to settings, display and installation",async t=>{
  const q=await (await setup(t))();
  q.setDefaultTimeout(5000);
  for(const width of [320,360,390,412,768,1366]){
    await q.setViewportSize({width,height:844});
    const positions=await q.evaluate(()=>["#board .left","#board .right","#boardProfile","#boardTheme"].map(s=>{
      const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.right];
    }));
    const centers=await q.evaluate(()=>["#board .right","#boardProfile","#boardProfile span","#boardTheme"].map(sel=>{
      const r=document.querySelector(sel).getBoundingClientRect();return r.y+r.height/2;
    }));
    assert.ok(Math.max(...centers)-Math.min(...centers)<=0.5,JSON.stringify({width,centers}));
    assert.ok(positions.every(([left,right],i)=>left>=0&&right<=width&&(!i||left>=positions[i-1][1])),JSON.stringify({width,positions}));
  }
  const click=name=>q.locator("dialog").getByRole("button",{name,exact:true}).click();
  await q.locator("#boardProfile").click();await click("Settings");await click("Display");
  await click("Dark");await click("Green");await click("Done");
  assert.ok(await q.evaluate(()=>document.documentElement.classList.contains("dark")&&chosenPresenceColor==="#08775e"));
  await click("Install app");await q.getByRole("heading",{name:"Install Portal"}).waitFor();
});

test("Canvas pairs all twelve designs and restores the selected pattern",async t=>{
  const q=await (await setup(t))({viewport:{width:320,height:760}});
  await q.evaluate(()=>portalWorkspaces.ready);
  const names=["Plain","Dark","Checks","Radial","Grid","Diagonal grid","Vertical","Diagonal","Horizontal","Triangles","Dots","Crosses"];
  for(const label of names){
    await q.evaluate(()=>patterns());
    assert.deepEqual(await q.locator(".swatches button").allTextContents(),names);
    await q.getByRole("button",{name:label,exact:true}).click({timeout:3000});
    assert.equal(await q.evaluate(()=>surface.dataset.paper),label==="Diagonal grid"?"Diamond":label);
  }
  await q.waitForTimeout(500);
  await q.reload();
  await q.waitForFunction(()=>surface.dataset.paper==="Crosses",null,{timeout:4000});
});

test("Board sliders stay separate from Portal settings after navigation",async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844}});
  q.setDefaultTimeout(4000);
  const click=name=>q.locator("dialog").getByRole("button",{name,exact:true}).click();
  await q.locator("#gear").click();
  await click("Display");await click("Done");
  assert.match(await q.locator("#bodyPanel").innerText(),/Canvas/);
  assert.doesNotMatch(await q.locator("#bodyPanel").innerText(),/Account|Install app|Check for updates/);
  await q.keyboard.press("Escape");
  await q.locator("#boardProfile").click();await click("Settings");
  await click("Privacy");await click("Back to Settings");
  assert.match(await q.locator("#bodyPanel").innerText(),/Install app/);
});

test("Home pickup binds private approval, preserves complete bytes and excludes a late guest",{timeout:60000},async t=>{
 const page=await setup(t,true),a=await page(),b=await page(),c=await page();
 for(const q of [a,b])await q.goto(new URL("/",q.url()).href);
 const click=(q,name)=>q.getByRole("button",{name,exact:true}).first().click({timeout:7000});
 await a.locator(".heroActions [data-command=quickSend]").click();
 await a.evaluate(()=>{add(["earlier"]);stagePrivate([new File([new Uint8Array(300000).fill(91)],"résumé.bin"),"message"])});
 await click(a,"Connect a device");
 await a.waitForFunction(()=>state?.code);
 await click(b,"Join with code");
 await b.getByLabel("Space code or link").fill(await a.evaluate(()=>location.origin+"/#"+state.code));
 await click(b,"Request entry");
 await a.waitForFunction(()=>state?.pending);
 assert.equal(await a.getByRole("button",{name:"Admit",exact:true}).count(),0);
 await click(a,"Transfer only");
 await a.waitForFunction(()=>batch && [...peers.values()][0]?.live);
 await click(a,"Send to "+await a.evaluate(()=>device(state.users[1])));
 await a.waitForFunction(()=>batch.rows.every(r=>r.status==="Delivered"));
 assert.deepEqual(await b.evaluate(async()=>[items.length,items.some(i=>i.text==="message"),new Uint8Array(await items.find(i=>i.file).file.arrayBuffer()).every(n=>n===91),items.find(i=>i.file).file.size]),[2,true,true,300000]);
 await a.evaluate(()=>{panel.close();post({invite:true})});
 await a.waitForFunction(()=>state.code);
 await c.evaluate(code=>joinRoom(code),await a.evaluate(()=>state.code));
 await click(c,"Request entry");await click(a,"Admit");
 await a.waitForFunction(()=>peers.size===2 && [...peers.values()].every(p=>p.live));
 await a.evaluate(()=>{panel.close();add(["later"])});
 await c.waitForFunction(()=>items.some(i=>i.text==="later"));
 assert.equal(await c.evaluate(()=>items.length+incomingTiles.size),1);
 assert.equal(await b.evaluate(()=>items.length+incomingTiles.size),2);
 await b.evaluate(()=>receivedItems(items.find(i=>i.file)));
 await click(b,"Add to Board");await click(b,"Create private Board");
 await b.waitForFunction(()=>!state && items.length===1 && items[0].file?.size===300000);
 assert.equal(await b.evaluate(()=>new Set(items.map(i=>i.name)).size),1);
});

test("A real sample-area drop stays private through dismissal and clears on reload",async t=>{
 const q=await (await setup(t))({viewport:{width:360,height:740}});
 await q.goto(new URL("/",q.url()).href);
 await q.evaluate(()=>{
   const d=new DataTransfer();
   d.items.add(new File([],"zero.txt"));
   d.items.add(new File(["one"],"同名.txt"));
   d.items.add(new File(["two"],"同名.txt"));
   demo.dispatchEvent(new DragEvent("drop",{dataTransfer:d,cancelable:true,bubbles:true}));
 });
 assert.deepEqual(await q.evaluate(()=>[items.length,...batch.rows.map(r=>r.file.size)]),[0,0,3,3]);
 await q.getByRole("button",{name:"Connect a device"}).click();
 await q.waitForFunction(()=>state?.transferOnly);
 await q.keyboard.press("Escape");
 await q.locator("#queueButton").click();
 assert.equal(await q.locator(".queueList > div").count(),3);
 await q.reload();
 await q.evaluate(()=>portalWorkspaces.ready);
 assert.deepEqual(await q.evaluate(()=>[items.length,batch]),[0,null]);
});
test("Board import previews duplicates and cancellation and invalid input leave originals intact",async t=>{
 const q=await (await setup(t))();
 await q.evaluate(async()=>{await portalWorkspaces.ready;add(["original"]);more();await openBlob(boardBlob(),true)});
 await q.getByText(/1 matching name/).waitFor({timeout:3000});
 await q.getByRole("button",{name:"Cancel",exact:true}).click();
 await q.evaluate(async()=>{more();await openBlob(new Blob(["bad"]),true)});
 assert.deepEqual(await q.evaluate(()=>items.map(i=>i.text)),["original"]);
 await q.evaluate(async()=>{more();await openBlob(boardBlob(),true)});
 await q.getByRole("button",{name:"Import items",exact:true}).click();
 assert.deepEqual(await q.evaluate(()=>items.map(i=>i.text)),["original","original"]);
});
test("Clean referral and diagnostic preview omit workspace and invitation data",async t=>{
 const q=await (await setup(t))();
 await q.goto(new URL("/?source=fixture#privacy",q.url()).href);
 assert.equal(await q.locator("#sharePortal").count(),0);
 await q.evaluate(()=>{copy=value=>window.payload=value});
 await q.evaluate(()=>{add(["SYNTHETIC_PRIVATE"]);boardTitle.value="SYNTHETIC_PRIVATE";portalSettings()});
 await q.getByRole("button",{name:"Diagnostics",exact:true}).click();
 await q.getByRole("button",{name:"Copy diagnostics",exact:true}).click();
 assert.doesNotMatch(await q.evaluate(()=>payload),/SYNTHETIC|source|privacy/);
 assert.match(await q.evaluate(()=>payload),/Build [a-f0-9]{12}/);
});

test("List tools format selected lines, continue, undo and restore tasks", {timeout:30000},async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844},hasTouch:true});
  await q.evaluate(()=>portalWorkspaces.ready);
  await q.keyboard.press("n");
  const note=q.getByLabel("Edit note",{exact:true});
  await note.fill("Alpha\nBeta");
  await note.selectText();
  const tool=name=>q.getByRole("button",{name,exact:true}).tap();
  await tool("Bullets");
  assert.equal(await note.inputValue(),"• Alpha\n• Beta");
  await tool("Numbered list");
  assert.equal(await note.inputValue(),"1. Alpha\n2. Beta");
  await note.press("ArrowRight");
  await note.press("Enter");
  assert.equal(await note.inputValue(),"1. Alpha\n2. Beta\n3. ");
  await note.press("Enter");
  assert.equal(await note.inputValue(),"1. Alpha\n2. Beta\n");
  await tool("Checklist");
  await q.keyboard.type("Read");
  await note.press("Enter");
  await q.keyboard.type("Reply");
  await tool("Done");
  const read=q.getByRole("checkbox",{name:"Read",exact:true});
  await read.tap();
  assert.ok(await read.isChecked());
  await q.evaluate(()=>undo.click());
  assert.ok(!await read.isChecked());
  await q.evaluate(()=>redo.click());
  assert.ok(await read.isChecked());
  await q.waitForTimeout(700);
  await q.reload();
  await q.evaluate(()=>portalWorkspaces.ready);
  assert.equal(await q.evaluate(()=>items[0].text),"1. Alpha\n2. Beta\n☑ Read\n☐ Reply");
  await q.evaluate(()=>openItem(items[0]));
  await q.locator("dialog").getByRole("checkbox",{name:"Reply"}).tap();
  assert.ok(await q.evaluate(()=>items[0].text.endsWith("☑ Reply")));
});
test("Shared checklist changes sync and view access prevents task edits",{timeout:45000},async t=>{
 const {a,p}=await pair(await setup(t,true));
 await a.evaluate(()=>add(["☐ Send agenda"]));
 const task=q=>q.getByRole("checkbox",{name:"Send agenda"});
 await task(p).tap();
 await a.waitForFunction(()=>items.some(i=>i.text==="☑ Send agenda"));
 await a.evaluate(()=>post({access:{[state.users[1]]:"View"}}));
 await p.waitForFunction(()=>!canModifyBoard());
 await task(p).tap();
 assert.ok(await task(p).isChecked());
 assert.ok(await task(a).isChecked());
});

test("Sample edits stay isolated and Reset follows the four spatial extremes", {timeout:45000},async t=>{
 const q=await (await setup(t))({viewport:{width:390,height:820},hasTouch:true,reducedMotion:"reduce"});
 await q.goto(new URL("/",q.url()).href);
 await q.evaluate(()=>portalWorkspaces.ready);
 const sample=q.locator(".sample"),tiles=sample.locator(".sampleField>div"),note=tiles.nth(1),ticket=tiles.last();
 const reset=sample.getByRole("button",{name:"Reset",exact:true});
 const dialog=q.locator("dialog[open]");
 await ticket.getByRole("button",{name:/Actions/}).tap();
 await dialog.getByRole("button",{name:"Open",exact:true}).tap();
 assert.equal(await dialog.getByRole("img",{name:/Sample train ticket/}).count(),1);
 await q.keyboard.press("Escape");
 await note.getByRole("button",{name:/Actions/}).tap();
 await dialog.getByRole("button",{name:"Edit",exact:true}).tap();
 await q.getByLabel("Edit sample note").fill("☐ New idea");
 await dialog.getByRole("button",{name:"Done"}).tap();
 await note.getByRole("checkbox",{name:"New idea"}).tap();
 assert.ok(await note.getByRole("checkbox").isChecked());
 await note.getByRole("button",{name:/Actions/}).tap();
 await dialog.getByRole("button",{name:"Rename"}).tap();
 await q.getByLabel("Tile name").fill("Ideas");
 await dialog.getByRole("button",{name:"Done"}).tap();
 await note.getByRole("button",{name:"Actions for Ideas"}).tap();
 await dialog.getByRole("button",{name:"Delete"}).tap();
 assert.ok(await note.isHidden());
 await reset.tap();
 assert.ok(await note.isVisible());
 for(const [key,axis,sign] of [["Left","left",-1],["Right","left",1],["Up","top",-1],["Down","top",1]]){
   await ticket.focus();
   await ticket.evaluate((t,key)=>{for(let i=0;i<20;i++)t.dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,key:"Arrow"+key}))},key);
   await reset.tap();
   const pos=await tiles.evaluateAll((tiles,axis)=>tiles.map(t=>parseFloat(t.style[axis])),axis);
   assert.ok(pos.slice(0,2).every(v=>sign*(pos[2]-v)>0),key+" "+pos);
 }
 assert.equal(await q.evaluate(()=>items.length),0);
 await q.getByRole("button",{name:"Open your Board"}).click();
 await q.evaluate(()=>{add(["first","second","third"]);select([])});
 for(const [axis,sign] of [["x",-1],["x",1],["y",-1],["y",1]]){
   const pos=await q.evaluate(([axis,sign])=>{
     items[2][axis]=sign*4000;
     tidy();const result=items.map(i=>i[axis]);historyStep(past,future);return result;
   },[axis,sign]);
   assert.ok(pos.slice(0,2).every(v=>sign*(pos[2]-v)>0));
 }
});

test("Phone drawing holds the viewport across strokes from overview and normal zoom",{timeout:45000},async t=>{
 const q=await (await setup(t))({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await q.evaluate(()=>portalWorkspaces.ready);
 const c=await q.context().newCDPSession(q);
 const touch=(type,x,y)=>c.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y,id:1}]});
 const camera=()=>q.evaluate(()=>[z,ox,oy,scrollY]);
 for(const whole of [true,false]){
   await q.evaluate(whole=>{stopPen();overview=whole;if(!whole){z=1.2;ox=22;oy=-13}view()},whole);
   const before=await camera();
   for(const tool of ["Pencil","Marker","Line","Shapes","Eraser"]){
     await q.evaluate(n=>choosePen(n),tool);
     for(const y of [250,430]){
       const count=await q.evaluate(()=>items.length);
       await touch("touchStart",60,y);
       for(let i=1;i<=6;i++)await touch("touchMove",60+25*i,y+12*i);
       await touch("touchEnd");
       await q.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
       assert.deepEqual(await camera(),before,tool);
       if(tool!=="Eraser")assert.equal(await q.evaluate(()=>items.length),count+1);
     }
   }
   assert.equal(await q.evaluate(()=>items.some(i=>!i.ink)),false);
 }
});

test("Hero files align and the pulse crosses both panel edges without clipping",async t=>{
  const page=await (await setup(t))({viewport:{width:360,height:800},reducedMotion:"no-preference"});
  await page.goto(new URL("/",page.url()).href);
  for(const width of [360,1440]){
    await page.setViewportSize({width,height:800});
    await page.locator(".orbit").click();
    const result=await page.evaluate(()=>{
      const ring=document.querySelector(".orbit");
      for(const a of ring.getAnimations({subtree:true})){
        a.pause();
        a.currentTime=145;
      }
      const rect=x=>document.querySelector(x).getBoundingClientRect();
      const files=[...document.querySelectorAll(".scene .token")].map(n=>n.getBoundingClientRect());
      const art=rect(".orbit svg");
      return [files.length,new Set(files.map(f=>Math.round(f.x))).size,
        new Set(files.map(f=>Math.round(f.y))).size,
        getComputedStyle(ring.querySelector("svg")).overflow,
        art.left<rect(".folder").right && art.right>rect(".target").left];
    });
    assert.deepEqual(result,[6,3,2,"visible",true]);
  }
  const entry=await page.evaluate(()=>{
    const ring=document.querySelector(".orbit"),file=document.querySelector(".scene .token");
    ring.getAnimations({subtree:true}).forEach(a=>a.cancel());
    const rays=[...ring.querySelectorAll(".heroRay rect")];
    if(document.querySelector(".brand .heroRay,.left .heroRay"))throw Error("Hero light leaked into branding");
    file.click();
    const animations=[...ring.getAnimations({subtree:true}),...file.getAnimations()];
    const sample=ms=>{
      for(const a of animations){a.pause();a.currentTime=ms}
      const bounds=file.getBoundingClientRect(),center=ring.getBoundingClientRect();
      return [rays.length===6 && rays.every(r=>Number(getComputedStyle(r).opacity)>.45),Number(getComputedStyle(ring.querySelector("svg")).scale)>1.4,
        bounds.left>center.left && bounds.right<center.right];
    };
    return [sample(290),sample(650)];
  });
  assert.deepEqual(entry,[[true,true,true],[false,false,false]]);
  await page.reload();
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator(".orbit").click();
  assert.equal(await page.locator(".orbit").evaluate(n=>n.getAnimations({subtree:true}).length),0);
});

test("Every profile theme has distinct readable surfaces and identical geometry",async t=>{
  const page=await (await setup(t))({viewport:{width:390,height:844},reducedMotion:"reduce"});
  await page.goto(new URL("/",page.url()).href);
  await page.evaluate(()=>document.fonts.ready);
  const rows=await page.evaluate(()=>{
    const root=document.documentElement,ctx=document.createElement("canvas").getContext("2d");
    function rgb(name){
      ctx.fillStyle=getComputedStyle(root).getPropertyValue("--"+name).trim();
      ctx.fillRect(0,0,1,1);
      return Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3));
    }
    function luminance(color){
      return color.reduce((sum,x,i)=>{
        const n=x/255;
        return sum+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
      },.05);
    }
    function contrast(a,b){
      const ratio=luminance(a)/luminance(b);
      return Math.max(ratio,1/ratio);
    }
    return [false,true].flatMap(dark=>{
      root.classList.toggle("dark",dark);
      return personPalette.map((color,i)=>{
        applyProfileColor(color);
        const surfaces=["bg","panel","soft"].map(rgb);
        const minimum=Math.min(contrast(rgb("deep"),[255,255,255]),
          ...["ink","muted","accent"].flatMap(key=>surfaces.map(bg=>contrast(rgb(key),bg))));
        const geometry=["#home h1","#demo",".scene .token","#home .heroActions"].map(selector=>{
          const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect();
          return [x,y,width,height];
        });
        return {name:personColorNames[i],dark,minimum,geometry,accent:rgb("accent").join(),wash:surfaces[2].join(),
          sender:getComputedStyle(document.querySelector(".scene .token span")).color};
      });
    });
  });
  assert.deepEqual(rows.filter(r=>r.minimum<4.5).map(r=>[r.name,r.dark,r.minimum]),[]);
  for(const dark of [false,true]){
    const themes=rows.filter(r=>r.dark===dark);
    for(const key of ["accent","wash"])assert.equal(new Set(themes.map(r=>r[key])).size,20,key);
    for(const [i,row] of themes.entries()){
      assert.deepEqual(row.geometry,rows[0].geometry);
      assert.equal(row.sender,rows[i].sender);
    }
  }
});

test("Split view keeps the original Board alive and opens only one extra pane",async t=>{
  const q=await (await setup(t))({viewport:{width:1240,height:810}});
  await q.evaluate(async()=>{await portalWorkspaces.ready;add(["Primary only"]);dashboard()});
  await q.getByRole("button",{name:"Split view",exact:true}).click();
  await q.waitForFunction(()=>document.querySelector("#sideBoard")?.contentWindow.portalWorkspaces);
  const side=q.frames().find(f=>f.parentFrame());
  assert.equal(await side.evaluate(async()=>{await portalWorkspaces.ready;return items.length}),0);
  await side.evaluate(()=>add(["Second only"]));
  await q.locator("#splitRail").press("ArrowRight");
  assert.equal(await q.evaluate(()=>boardWidth()),652);
  await q.setViewportSize({width:390,height:844});
  await q.getByText("← First board",{exact:true}).click();
  assert.equal(await q.locator("#sideBoard").isVisible(),false);
  await q.setViewportSize({width:1240,height:810});
  await q.getByLabel("Minimize second board").click();
  await q.evaluate(()=>showSplit());
  assert.equal(q.frames().length,2);
  assert.equal(await side.locator("#feedbackTab").count(),0);
  assert.deepEqual(await side.evaluate(()=>items.map(i=>i.text)),["Second only"]);
  assert.deepEqual(await q.evaluate(()=>items.map(i=>i.text)),["Primary only"]);
  await q.waitForFunction(()=>portalWorkspaces.status()==="Saved locally" && document.querySelector("#sideBoard").contentWindow.portalWorkspaces.status()==="Saved locally");
  await q.reload();
  await q.waitForFunction(()=>document.querySelector("#sideBoard")?.contentWindow.portalWorkspaces);
  const restored=q.frames().find(f=>f.parentFrame());
  assert.deepEqual(await restored.evaluate(async()=>{await portalWorkspaces.ready;return items.map(i=>i.text)}),["Second only"]);
  assert.deepEqual(await q.evaluate(()=>items.map(i=>i.text)),["Primary only"]);
});
test("Space chat carries plain text without adding tiles or retaining it after leaving",async t=>{
  const {a,p}=await pair(await setup(t,true));
  await a.keyboard.press("c");
  await a.getByLabel("Message the Space").fill("<b>Live only</b>");
  await a.keyboard.press("Escape");
  await a.locator("#chatShortcut[data-draft]").click();
  assert.equal(await a.getByLabel("Message the Space").inputValue(),"<b>Live only</b>");
  await a.getByRole("button",{name:"Send message",exact:true}).click();
  await p.waitForFunction(()=>presenceDock.hasAttribute("data-unread"));
  await p.locator("#chatShortcut").click();
  assert.equal(await p.getByRole("log").locator("p").textContent(),"<b>Live only</b>");
  assert.equal(await p.getByRole("log").locator("b").count(),0);
  assert.equal(await p.evaluate(()=>items.some(i=>i.text?.includes("Live only"))),false);
  await p.evaluate(()=>{
    const id=state.users[0],peer=peers.get(id);
    for(let i=0;i<7;i++)spaceChat.receive(peer,id,"An earlier message "+i);
    document.querySelector(".spaceChat section").scrollTop=0;
    spaceChat.receive(peer,id,"Latest reply");
  });
  await p.getByRole("button",{name:/New messages/}).click({timeout:3500});
  assert.ok(await p.getByRole("log").evaluate(list=>list.scrollHeight-list.clientHeight-list.scrollTop<2));
  assert.equal(await p.evaluate(()=>{
    const id=state.users[0], peer=peers.get(id);
    state.roles[state.id]="Transfer";
    spaceChat.receive(peer,id,"Not for transfer");
    const count=document.querySelectorAll(".spaceChat section p").length;
    reset();
    return count===9 && !document.querySelector(".spaceChat");
  }),true);
});

test("Local summary requests only the chosen note after consent and leaves originals intact",async t=>{
  const q=await (await setup(t))();
  const text="A local note with sufficient context. ".repeat(7);
  await q.evaluate(async note=>{
    await portalWorkspaces.ready;
    window.calls=[];
    Object.defineProperty(window,"Summarizer",{configurable:true,value:{
      availability:async()=>"available",
      create:async()=>({summarize:async source=>{calls.push(source);return "Selected summary"},destroy(){calls.push("destroyed")}})
    }});
    add([note,"Other private note"]);
    openItem(items.find(i=>i.text===note));
  },text);
  await q.getByText("Summarize on this device",{exact:true}).click();
  assert.deepEqual(await q.evaluate(()=>calls),[]);
  await q.getByText("Create summary",{exact:true}).click();
  await q.getByText("Selected summary",{exact:true}).waitFor();
  assert.deepEqual(await q.evaluate(()=>calls),[text,"destroyed"]);
  await q.getByText("View original",{exact:true}).click();
  assert.equal(await q.evaluate(note=>items.length===2 && items.some(i=>i.text===note),text),true);
  await q.evaluate(note=>{
    window.Summarizer.availability=async()=>"downloadable";
    openItem(items.find(i=>i.text===note));
  },text);
  await q.getByText("Summarize on this device",{exact:true}).click();
  await q.getByText("Download model and summarize",{exact:true}).waitFor();
  assert.deepEqual(await q.evaluate(()=>calls),[text,"destroyed"]);
  await q.evaluate(()=>{
    window.Summarizer.create=({signal,monitor})=>new Promise((resolve,reject)=>{
      const events=new EventTarget();
      monitor(events);
      events.dispatchEvent(Object.assign(new Event("downloadprogress"),{loaded:.5}));
      signal.addEventListener("abort",()=>{window.setupStopped=true;reject(signal.reason)});
    });
  });
  await q.getByText("Download model and summarize",{exact:true}).click();
  await q.getByText("Preparing local model · 50%",{exact:true}).waitFor({timeout:3000});
  await q.getByText("Cancel summary",{exact:true}).click();
  await q.waitForFunction(()=>window.setupStopped,null,{timeout:3000});
  await q.evaluate(note=>{window.Summarizer.availability=async()=>"unavailable";openItem(items.find(i=>i.text===note))},text);
  assert.equal(await q.getByText("Summarize on this device",{exact:true}).isVisible(),false);
});

test("Add floats without a frame and default ink follows the chosen theme",async t=>{
  const q=await (await setup(t))({viewport:{width:390,height:844},reducedMotion:"reduce"});
  await q.locator("#plus").click();
  assert.deepEqual(await q.evaluate(()=>[getComputedStyle(panel).backgroundColor,getComputedStyle(panel).boxShadow,getComputedStyle(plus).borderWidth]),["rgba(0, 0, 0, 0)","none","0px"]);
  await q.locator("#plus").click();
  await q.evaluate(()=>applyProfileColor("#8cbaff"));
  const hex=q.getByLabel("Hex color");
  for(const [tool,color] of [["Pencil","#165e86"],["Marker","#a4d9ff"]]){
    await q.evaluate(name=>styles(name),tool);
    assert.equal(await hex.inputValue(),color);
    await q.evaluate(name=>{panel.close();choosePen(name)},tool);
    await q.mouse.move(100,380);await q.mouse.down();
    assert.equal(await q.evaluate(()=>drawing.color),color);
    await q.mouse.move(195,430);await q.mouse.up();
  }
  await q.evaluate(()=>styles("Pencil"));
  await hex.fill("#987654");
  await q.evaluate(()=>{panel.close();applyProfileColor("#7edca1");styles("Pencil")});
  assert.equal(await hex.inputValue(),"#987654");
  await q.getByRole("button",{name:"Use theme color"}).click();
  assert.equal(await hex.inputValue(),"#24653f");
});

test("One profile row follows appearance and keeps legacy shade selections",async t=>{
  const q=await (await setup(t))({viewport:{width:320,height:800},reducedMotion:"reduce"});
  await q.evaluate(()=>localStorage.setItem("portal-person-color","#8cbaff"));
  await q.reload();
  await q.evaluate(()=>displaySettings(()=>{}));
  const row=q.locator(".personSwatches button");
  for(const [mode,color] of [["Light","rgb(39, 101, 196)"],["Dark","rgb(140, 186, 255)"]]){
    await q.getByRole("button",{name:mode,exact:true}).click();
    await q.waitForFunction(c=>getComputedStyle(document.querySelector('.personSwatches [aria-pressed=true]')).backgroundColor===c,color,{timeout:3000});
    assert.equal(await row.count(),10);
    assert.equal(await row.evaluateAll(bs=>new Set(bs.map(b=>b.offsetTop)).size),1);
    assert.equal(await q.getByRole("button",{name:"Blue",exact:true}).getAttribute("aria-pressed"),"true");
  }
  await q.evaluate(()=>profilePanel());
  assert.equal(await row.count(),10);
  assert.equal(await q.locator(".profilePreview .personAvatar").evaluate(n=>getComputedStyle(n).backgroundColor),"rgb(140, 186, 255)");
});

test("Copy invite link opens the current code and still requires approval",async t=>{
  const page=await setup(t),host=await page({viewport:{width:360,height:780}}),guest=await page();
  await host.evaluate(()=>{
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>window.copiedInvite=text}});
    sharing();
  });
  const button=host.getByRole("button",{name:"Copy invite link",exact:true});
  await button.click({timeout:7000});
  const [url,code]=await host.evaluate(()=>[window.copiedInvite,state.code]);
  assert.equal(url,new URL("/#"+code,host.url()).href);
  await guest.goto(url);
  assert.equal(await guest.getByLabel("Space code or link").inputValue(),code);
  await guest.getByText("Request entry",{exact:true}).click();
  await host.waitForFunction(()=>state?.pending,null,{timeout:7000});
  assert.equal(await host.evaluate(()=>state.users.length),1);
});

test("Feedback moves, minimizes over another dialog and preserves a private draft",async t=>{
  const q=await (await setup(t))({viewport:{width:360,height:780},reducedMotion:"reduce"});
  const dock=q.locator("#feedbackTab");
  assert.ok(await dock.locator("span").isVisible());
  const start=await dock.boundingBox();
  await q.mouse.move(start.x+12,start.y+20);
  await q.mouse.down();
  await q.mouse.move(start.x+12,start.y-110,{steps:6});
  await q.mouse.up();
  assert.ok((await dock.boundingBox()).y<start.y-90);
  await dock.click();
  await q.getByLabel("Your feedback").fill("Private draft");
  await q.evaluate(()=>{
    const data=new DataTransfer();
    data.items.add(new File(["private"],"draft.txt"));
    document.querySelector("#feedbackWindow").dispatchEvent(new DragEvent("drop",{bubbles:true,dataTransfer:data}));
  });
  assert.equal(await q.evaluate(()=>items.length),0);
  await q.getByRole("button",{name:"Minimize feedback"}).click();
  await q.evaluate(()=>displaySettings(()=>{}));
  await dock.click();
  assert.equal(await q.getByLabel("Your feedback").inputValue(),"Private draft");
  await q.keyboard.press("Escape");
  assert.ok(await q.locator("#panel").isVisible());
  await q.evaluate(()=>{panel.close();goHome(true)});
  assert.equal(await q.locator("footer #feedbackTab").count(),0);
  await q.locator("#surveyEntry").click();
  await q.getByLabel("What brings you to Portal?").selectOption("Just looking");
  await dock.click();
  assert.equal(await q.getByLabel("Your feedback").inputValue(),"Private draft");
  await q.getByRole("button",{name:"Minimize feedback"}).click();
  assert.equal(await q.getByLabel("What brings you to Portal?").inputValue(),"Just looking");
  assert.equal(await q.evaluate(()=>items.length),0);
});

test("Same-name recipients are distinct and a stale tile choice cannot send",async t=>{
  const q=await (await setup(t))();
  const result=await q.evaluate(async()=>{
    await portalWorkspaces.ready;
    add(["Private note"]);
    const users=["host","acde1","acde2"];
    state={id:"host",users,names:{host:"Owner",acde1:"Alex",acde2:"alex"}};
    for(const id of users.slice(1))peers.set(id,{live:new Map(),dc:{readyState:"open"}});
    let sends=0;
    const original=sendToPerson;
    sendToPerson=async()=>{sends++};
    try{
      sendTile(items[0]);
      const labels=[...bodyPanel.querySelectorAll("button")].slice(0,2).map(b=>b.textContent);
      state.names.acde1="Taylor";
      bodyPanel.querySelector("button").click();
      return {labels,sends,current:bodyPanel.querySelector("button").textContent};
    }finally{sendToPerson=original;state=null;peers.clear();panel.close()}
  });
  assert.deepEqual(result,{labels:["Alex · ACDE1","alex · ACDE2"],sends:0,current:"Taylor"});
});

test("Sample selection is scoped and assistant drafts require approval",async t=>{
 const q=await (await setup(t))();
 await q.goto(new URL("/",q.url()).href);
 assert.equal(await q.locator("#homeProfile [data-status]").count(),0);
 await q.locator(".sampleField>div").first().click({position:{x:14,y:14}});
 await q.keyboard.press("Control+a");
 assert.equal(await q.locator(".sampleSelected").count(),3);
 await q.keyboard.press("Backspace");
 assert.equal(await q.locator(".sampleField>div:visible").count(),0);
 await q.getByRole("button",{name:"Reset",exact:true}).click();
 assert.equal(await q.locator(".sampleField>div:visible").count(),3);
 await q.evaluate(()=>{
   Object.defineProperty(window,"LanguageModel",{value:{availability:async()=>"available",create:async()=>({prompt:async text=>text.includes("Buy fruit")?"Draft plan":"Wrong source",destroy(){}})}});
   add(["Buy fruit"]);boardAssistant()
 });
 await q.getByText("Make checklist",{exact:true}).click();
 assert.equal(await q.getByLabel("Review draft").inputValue(),"☐ Buy fruit");
 await q.getByLabel("Ask the assistant").fill("Plan");
 await q.getByText("Draft with AI",{exact:true}).click();
 await q.waitForFunction(()=>document.querySelector('[aria-label="Review draft"]')?.value==="Draft plan");
 assert.equal(await q.evaluate(()=>items.length),1);
 await q.getByText("Add as new note",{exact:true}).click();
 assert.deepEqual(await q.evaluate(()=>items.map(i=>i.text)),["Buy fruit","Draft plan"]);
});

test("A live split keeps the original connection and Leave promotes the remaining member",async t=>{
  const {a,p}=await pair(await setup(t,true));
  const owner=await a.evaluate(()=>state.id);
  await a.evaluate(()=>showSplit());
  await a.locator("#sideBoard").waitFor();
  assert.equal(await a.evaluate(()=>state.id),owner);
  await p.evaluate(()=>add(["Still here"]));
  await a.waitForFunction(()=>items.some(i=>i.text==="Still here"));
  const side=a.frames().find(f=>f.parentFrame());
  await side.waitForFunction(()=>window.portalWorkspaces);
  assert.equal(await side.evaluate(async()=>{await portalWorkspaces.ready;return items.length}),0);
  await a.locator("#privacyControl").click();
  await a.getByRole("button",{name:"Leave",exact:true}).click();
  await a.getByRole("button",{name:"Leave space",exact:true}).click();
  await p.waitForFunction(()=>state?.resume&&state.users[0]===state.id);
  await p.evaluate(()=>sharing());
  await p.getByRole("button",{name:"New invite",exact:true}).click();
  await p.waitForFunction(()=>state?.code);
  assert.ok(await p.evaluate(()=>items.some(i=>i.text==="Still here")));
});

test("Board menus follow the available work and split panes align",async t=>{
  const q=await (await setup(t))({viewport:{width:1280,height:820}});
  await q.evaluate(async()=>{await portalWorkspaces.ready;more()});
  const panel=q.locator("#bodyPanel");
  for(const action of ["Clear","Tidy","Compact","Received","Board assistant","Export"]){
    assert.equal(await panel.getByRole("button",{name:action,exact:true}).count(),0);
  }
  await q.evaluate(()=>{panel.close();add(["Prepare slides"]);actions()});
  await panel.getByRole("button",{name:"Board assistant",exact:true}).click();
  assert.equal(await panel.getByText("Collect links").count(),0);
  assert.equal(await panel.getByText("Open tasks").count(),0);
  await panel.getByText("Make checklist").click();
  assert.equal(await q.getByLabel("Review draft").inputValue(),"☐ Prepare slides");
  await q.evaluate(()=>{panel.close();ox=-490;view();showSplit()});
  await q.waitForFunction(()=>document.querySelector("#sideBoard")?.contentWindow.portalWorkspaces);
  const second=q.frames().find(f=>f.parentFrame());
  await second.evaluate(async()=>{
    await portalWorkspaces.ready;
    await document.fonts.ready;
    const transitions=document.querySelector("#board").getAnimations({subtree:true})
      .filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime));
    await Promise.allSettled(transitions.map(a=>a.finished));
  });
  const tile=await q.locator("#world .card").first().boundingBox();
  assert.ok(tile.x>=0 && tile.x+tile.width<=640);
  for(const selector of ["#artbar","#privacyControl","#boardProfile",".right"]){
    const first=await q.locator("#board "+selector).boundingBox();
    const other=await second.locator("#board "+selector).boundingBox();
    assert.equal(first.y,other.y,selector);
    assert.equal(first.height,other.height,selector);
  }
});

test("Chat is discoverable on a private board without starting a session",async t=>{
  const q=await (await setup(t))({viewport:{width:320,height:740}});
  await q.locator("#chatShortcut").click({timeout:4000});
  assert.equal(await q.evaluate(()=>!!state),false);
  assert.ok(await q.getByText("Invite to this board",{exact:true}).isVisible());
  await q.locator("#panel").getByRole("button",{name:"Join with code"}).click();
  assert.ok(await q.getByLabel("Space code or link").isVisible());
});
