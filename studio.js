const reduce = matchMedia("(prefers-reduced-motion: reduce)");
// Give each hero ray its own local coordinate system so light travels
// from the inner edge to the tip even while the ray moves.
function prepareHeroRays(svg) {
  const rays=[...svg.querySelectorAll("path")];
  const make=tag=>document.createElementNS(svg.namespaceURI,tag);
  const defs=make("defs");
  const clip=make("clipPath");
  clip.id="heroRayClip";
  const shape=rays[0].cloneNode();
  shape.removeAttribute("transform");
  clip.append(shape);
  defs.append(clip);
  defs.insertAdjacentHTML("beforeend", `
    <linearGradient id="heroRayLight" x1="0" y1="1" x2=".26" y2="0">
      <stop stop-color="var(--rayTint)" stop-opacity="0"/>
      <stop offset=".29" stop-color="var(--rayTint)" stop-opacity=".5"/>
      <stop offset=".51" stop-color="var(--rayPeak)"/>
      <stop offset=".76" stop-color="var(--rayTint)" stop-opacity=".44"/>
      <stop offset="1" stop-color="var(--rayTint)" stop-opacity="0"/>
    </linearGradient>`);
  svg.prepend(defs);
  for(const path of rays){
    const ray=make("g"),clipGroup=make("g"),light=make("rect");
    ray.classList.add("heroRay");
    ray.setAttribute("transform",path.getAttribute("transform"));
    path.removeAttribute("transform");
    path.replaceWith(ray);
    clipGroup.setAttribute("clip-path","url(#heroRayClip)");
    light.setAttribute("x","-10");
    light.setAttribute("y","-10");
    light.setAttribute("width","20");
    light.setAttribute("height","20");
    light.setAttribute("fill","url(#heroRayLight)");
    light.setAttribute("opacity","0");
    clipGroup.append(light);
    ray.append(path,clipGroup);
  }
}
function pulse(n, delay=0) {
  if (n.matches(".orbit,.brand svg,.left svg") && !reduce.matches) {
    const svg = n.matches("svg") ? n : n.querySelector("svg");
    if (svg.querySelector("use")) {
      svg.setAttribute("viewBox", "0 0 48 48");
      svg.replaceChildren(document.querySelector("#logo g").cloneNode(true));
      if(n.matches(".orbit"))prepareHeroRays(svg);
    }
    if (!n.matches(".orbit")) {
      for (const ray of svg.querySelectorAll("path")) {
        const base=ray.getAttribute("transform").replace(")", "deg)");
        ray.getAnimations().forEach(a=>a.cancel());
        ray.animate([0,3,-3,0].map(y=>({transform:base+" translateY("+y+"px)"})),
          {duration:600,easing:"ease-in-out"});
      }
      return;
    }
    const timing={duration:500,delay};
    const stops=[0,0.1,0.29,1];
    const frames=values=>values.map((value,i)=>({
      ...value,offset:stops[i],easing:i===1?"ease-out":"ease-in-out"
    }));
    const start = getComputedStyle(svg).scale;
    svg.getAnimations().forEach(a => a.cancel());
    svg.animate(frames([
      { scale: start === "none" ? "1" : start },
      { scale: "0.98" },
      { scale: "1.43" },
      { scale: "1" },
    ]), timing);
    for (const [index,ray] of svg.querySelectorAll(".heroRay").entries()) {
      const light=ray.querySelector("rect");
      light.getAnimations().forEach(a=>a.cancel());
      light.animate([
        {transform:"translateY(-5px)",opacity:0},
        {transform:"translateY(-14px)",opacity:.8,offset:.29},
        {transform:"translateY(-21px)",opacity:.74,offset:.54},
        {transform:"translateY(-32px)",opacity:0}
      ],{duration:380,delay:delay+index*12});
      const base = ray.getAttribute("transform");
      ray.getAnimations().forEach((a) => a.cancel());
      ray.animate(
        frames([0, 1, -3, 0].map((y) => ({
          transform: base.replace(")", "deg)") + " translateY(" + y + "px)",
        }))),
        timing,
      );
    }
    return;
  }
  if (!reduce.matches)
    n.animate(
      [
        { scale: 1 },
        { scale: "0.64 0.88", filter: "drop-shadow(0 0 12px var(--accent))" },
        { scale: 1.07 },
        { scale: 1 },
      ],
      { duration: 510, easing: "ease-out" },
    );
}
function logoHome() {
  goHome();
  pulse(document.querySelector(".brand svg"));
}
document.querySelector(".brand").onclick = (e) => {
  e.preventDefault();
  pulse(e.currentTarget.querySelector("svg"));
  scrollTo(0, 0);
};
let installEvent;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e;
});
async function installApp() {
  if (installEvent) {
    const prompt = installEvent;
    installEvent = null;
    await prompt.prompt();
    return;
  }
  sheet("Install Portal");
  el(
    bodyPanel,
    "p",
    matchMedia("(display-mode:standalone)").matches
      ? "Portal is running as an app."
      : "Use Install app in your browser menu, or Share → Add to Home Screen on iPhone and iPad. If unavailable, bookmark /board. Your browser saves your current Board locally.",
  );
}
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => say("Offline launch unavailable"));
const paths = {
  Feedback:"M7 18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6l-5 4zM8 9h8M8 13h5",
  Quick:"M3 10 21 3l-7 18-3-8-8-3ZM11 13 21 3",
  Received:"M12 3v11m-4-4 4 4 4-4M4 9l-2 7v5h20v-5l-2-7M2 16h6l2 2h4l2-2h6",
  Library:"M4 4v16M8 4v16M12 6v14M16 4l5 15",
  Dashboard:"M3 3h7v11H3zM14 3h7v6h-7zM3 18h7v3H3zM14 13h7v8h-7z",
  Compact:"M4 5h16M4 10h16M4 15h16M4 20h16",
  Full:"M3 4h18v6H3zM3 14h18v6H3z",
  Back:"M10 5l-7 7 7 7M3 12h18",
  Lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  Unlock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0 M12 14v3",
  List: "M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1",
  Canvas: "M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5",
  Export: "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
  Search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  Select: "M4 3l16 10-8 1-4 7z",
  Clear: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  Paste: "M9 5H5v16h14V5h-4M9 3h6v5H9zM9 12h6M9 16h4",
  Attach:
    "M20 11L11 20A6 6 0 0 1 3 12L13 2A4 4 0 0 1 19 8L9 18A2 2 0 0 1 6 15L16 5",
  Appearance: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18v18",
  Tidy: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  Reset: "M4 10A8 8 0 1 1 5 17M4 4v6h6",
  People:"M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 7 0 0 1 14 0M16 5a4 4 0 0 1 0 7m2 3q4 1 4 6",
  Profile:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  Account:"M2 5h20v14H2zM12 11a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M5 17a5 4 0 0 1 9 0M16 10h3m-3 4h3",
  BoardSettings:"M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  Settings:"M10.3 2h3.4l.5 2.3 1.7.7 2-1.2 2.3 2.3-1.2 2 .7 1.7 2.3.5v3.4l-2.3.5-.7 1.7 1.2 2-2.3 2.3-2-1.2-1.7.7-.5 2.3h-3.4l-.5-2.3-1.7-.7-2 1.2-2.3-2.3 1.2-2-.7-1.7-2.3-.5v-3.4l2.3-.5.7-1.7-1.2-2 2.3-2.3 2 1.2 1.7-.7Z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0Z",
  Display:"M3 4h18v13H3zM12 17v4m-5 0h10",
  Check: "M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6",
  Install: "M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  Shortcuts: "M2 5h20v14H2zM6 9h1m4 0h1m4 0h1M7 15h10",
  Pencil: "M4 20l1-5L17 3l4 4L9 19zM14 6l4 4",
  Brush: "M9 13Q14 4 21 3Q20 10 12 15M12 15Q14 22 3 20C8 18 3 12 9 13Z",
  Text: "M4 7V4h16v3M12 4v16m-4 0h8",
  Eraser: "M10 20H6l-4-5L14 3l7 7-10 10h10M7 10l8 7",
  Ruler: "M2 16L16 2l6 6L8 22zM6 12l3 3m1-7 3 3m1-7 3 3",
  Rectangle: "M3 5h18v14H3z",
  Ellipse: "M21 12a9 7 0 1 1-18 0 9 7 0 1 1 18 0",
  Arrow: "M4 20L20 4M10 4h10v10",
  Style: "M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4m-6 2v4",
  Done: "M3 12l6 6L21 5",
  Cancel: "M5 5l14 14M19 5L5 19",
  Join: "M14 3h7v18h-7M2 12h14m-6-6 6 6-6 6",
  Invite:
    "M14 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M2 21a7 6 0 0 1 14 0M19 7v6m-3-3h6",
  Image: "M3 4h18v16H3zM3 17l6-6 4 4 3-5 5 6M8 8h1",
  Audio: "M8 5v13m4-16v20m4-15v10M4 9v6m16-6v6",
  File: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6",
};
function glyph(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="' +
    (paths[name] || paths.Canvas) +
    '"/></svg>'
  );
}
document.getElementById("gear").innerHTML = glyph("BoardSettings");
function icons(n, iconOnly = false) {
  n.classList.add("iconMenu");
  for (const b of n.querySelectorAll("button")) {
    b.title = b.textContent;
    const action = b.textContent.trim()==="Space access" ? "Lock" : b.textContent.trim().split(" ")[0];
    if (iconOnly && Object.hasOwn(paths, action)) {
      b.setAttribute("aria-label", b.textContent);
      b.textContent = "";
    }
    if (Object.hasOwn(paths, action))
      b.insertAdjacentHTML("afterbegin", glyph(action));
  }
}
const scene = demo.querySelector(".scene"),
  ring = scene.querySelector(".orbit");
paths.Create = "M13 3h8v18h-8M3 12h12M9 6v12";
paths.Copy = "M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 12h8M8 16h6";
paths.Import = "M4 13v7h16v-7M12 16V3m-5 5 5-5 5 5";
paths.Person = "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0";
document
  .querySelectorAll(".solo span,.people span")
  .forEach((n) => (n.innerHTML = glyph("Person")));

Object.assign(paths, {
  Privacy: "M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6zM8 12l3 3 5-6",
  Space: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",
  Manage:
    "M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20a7 6 0 0 1 14 0M16 5a3 3 0 0 1 0 6m2 4q4 1 4 5",
  End: "M12 2v10M6 5a9 9 0 1 0 12 0",
  Leave: "M10 3H3v18h7M9 12h13m-5-5 5 5-5 5",
  Back: "M9 5l-7 7 7 7M2 12h20",

  Video: "M2 5h13v14H2zM15 10l7-4v12l-7-4",
  Link: "M10 14l4-4M8 10l-3 3a4 4 0 0 0 6 6l3-3M16 14l3-3a4 4 0 0 0-6-6l-3 3",
  Code: "M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18",
  Archive: "M3 3h18v5H3zM5 8v13h14V8M10 12h4",
  Download: paths.Export,
  Write: paths.Pencil,
  Delete: paths.Clear,
  Rename: paths.Text,
  Duplicate: "M9 9h12v12H9zM15 6V3H3v12h3",
  Assign: paths.Person,
  Save: "M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8",
  Open: paths.Arrow,
  Position: paths.Move,
  Edit: paths.Pencil,
  Send: paths.Arrow,
});
paths.Quick="M21 3 3 10l8 3 3 8zM11 13 21 3";
paths.Split="M3 4h18v16H3zM12 4v16";
paths.Board="M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z";
paths.Received=paths.Download;
paths.Full=paths.List;
paths.Dashboard="M3 3h7v8H3zM14 3h7v5h-7zM3 15h7v6H3zM14 12h7v9h-7z";
document.querySelectorAll(".heroActions button").forEach((button,index)=>{
  button.insertAdjacentHTML("afterbegin",glyph(["Quick","Join","Dashboard"][index]));
});
ring.innerHTML = '<svg><use href="#logo"/></svg>';
ring.onclick = () => pulse(ring);
const avatars = [...scene.querySelectorAll(".people span")];
const shuffle = (xs) => {
  for (let i = xs.length - 1; i; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [xs[j], xs[i]] = [xs[i], xs[j]];
  }
  return xs;
};
const at = (x, y, r = 0, k = 1) =>
  "translate(" + x + "px," + y + "px) rotate(" + r + "deg) scale(" + k + ")";
let sent = [],
  round = 0,
  playing = false,
  assignments;
const slots=Array.from({length:6},(_,i)=>{
  const slot=el(scene.querySelector(".target"),"i");
  slot.className="landingSlot";
  slot.style.left=(37+(i%3)*89)+"px";
  slot.style.top=(55+Math.floor(i/3)*88)+"px";
  return slot;
});
const stageWaves=demo.querySelector(".waves");
for(let i=0;i<28;i++){
  const path=document.createElementNS("http://www.w3.org/2000/svg","path");
  const spread=(i-13.5)*6;
  // Two tapered ribbons meet behind the aperture, above the centerline on entry and below on exit.
  path.setAttribute("d", "M-30 "+(270+spread)+" C140 "+(40+spread)+" 315 "+(65+spread*.6)+" 450 "+(258+spread*.13)+
    " M450 "+(268+spread*.13)+" C585 "+(461+spread*.6)+" 760 "+(486+spread)+" 930 "+(256+spread));
  stageWaves.appendChild(path);
}
new ResizeObserver(([entry])=>{
  scene.style.scale=String(Math.min(1.08,entry.contentRect.width/870));
}).observe(demo);
const hintDemo = el(demo, "div", "Try a sample file");
hintDemo.className = "demoHint";
Object.assign(paths, {
  Document: paths.File,
  Spreadsheet: "M3 3h18v18H3zM3 9h18M3 15h18M10 9v12",
  Slides: "M2 3h20v14H2zM12 17v4M8 21h8M7 12l4-4 3 3 4-4",
  Calendar: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M8 15h1M14 15h1",
  Sketch: paths.Pencil,
});
const tiles = shuffle([
  "Document",
  "Image",
  "Spreadsheet",
  "Slides",
  "Calendar",
  "Sketch",
  "Video",
  "Link",
  "Audio",
  "Text",
  "Code",
  "Archive",
])
  .slice(0, 6)
  .map((kind, i) => {
    const n = el(scene, "button");
    n.className = "token";
    n.setAttribute("aria-label", "Move example " + kind);
    n.innerHTML = "<span>" + glyph(kind) + "</span>";
    n.title=kind;
    const home = at(33 + (i % 3) * 85, 98 + Math.floor(i / 3) * 88);
    let drag;
    n.onpointerdown = (e) => {
      if (e.button || playing) return;
      if (sent.includes(n) && sent.length !== 6) return;
      n.setPointerCapture(e.pointerId);
      drag = e;
      n.style.zIndex = 8;
    };
    n.onpointermove = (e) => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      const b = scene.getBoundingClientRect();
      n.style.transform = at(
        ((e.clientX - b.left) * 800) / b.width - 30,
        ((e.clientY - b.top) * 340) / b.height - 35,
        6,
      );
    };
    n.onpointercancel = () => {
      drag = null;
      n.style.transform = home;
      if (sent.includes(n)) arrangeDemo();
      n.style.zIndex = 3;
    };
    n.onpointerup = (e) => {
      if (!drag) return;
      const b = ring.getBoundingClientRect(),
        tap =
          Math.hypot(e.clientX - drag.clientX, e.clientY - drag.clientY) < 6;
      drag = null;
      n.style.zIndex = 3;
      if (sent.includes(n)) {
        const target = sent.find((t) => {
          const r = t.getBoundingClientRect();
          return (
            t !== n &&
            e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom
          );
        });
        if (target) swapDemo(n, target);
        else if (tap) pickDemo(n);
        arrangeDemo();
        return;
      }
      if (
        tap ||
        (e.clientX >= b.left &&
          e.clientX <= b.right &&
          e.clientY >= b.top &&
          e.clientY <= b.bottom)
      )
        fly(!tap);
      else n.style.transform = home;
    };
    n.onclick = (e) => {
      if (!e.detail && !playing) sent.includes(n) ? pickDemo(n) : fly();
    };
    function fly(dropped=false) {
      if (sent.includes(n)) return;
      slots[sent.length].classList.add("occupied");
      const i = sent.push(n) - 1,
        id = round,
        start = n.style.transform,
        dest = at(514 + (i % 3) * 89, 98 + Math.floor(i / 3) * 88);
      n.style.transform = dest;
      n.disabled = true;
      if (!reduce.matches)
        n.animate(
          [
            { transform: start },
            { transform: at(353, 128, 20, 0.12), offset: 0.42 },
            { transform: at(390, 128, 0, 0.1), offset: 0.52 },
            { transform: dest },
          ],
          { duration: 650, easing: "ease-in-out" },
        );
      // Peak as the file reaches the center, 290 ms into the 650 ms flight.
      pulse(ring,dropped ? 0 : 145);
      setTimeout(
        () => {
          if (id !== round) return;
          n.dataset.owner = 0;
          if (i === 1 || i === 3) {
            const a = avatars[i === 1 ? 1 : 2];
            a.hidden = false;
            pulse(a);
          }
          if (i === 3)
            sent
              .slice(0, 4)
              .forEach(
                (t, j) =>
                  (t.dataset.owner =
                    assignments[j] === 2 ? assignments[5] : assignments[j]),
              );
          if (i === 4) {
            sent[assignments.indexOf(2)].dataset.owner = 2;
            n.dataset.owner = 2;
          }
          if (i === 5) {
            n.dataset.owner = assignments[5];
            playing = false;
            replay.textContent = "↻ Replay handoff";
            sent.forEach((t) => (t.disabled = false));
            hintDemo.textContent = "Drag or tap two files to swap";
          }
        },
        reduce.matches ? 0 : 650,
      );
      if (!playing) {
        replay.textContent = "↻ Replay handoff";
        replay.setAttribute("aria-label", "Replay handoff");
      }
    }
    return {
      n,
      home,
      fly,
      reset() {
        drag = null;
        n.disabled = false;
        n.getAnimations().forEach((a) => a.cancel());
        n.style.transform = home;
        n.style.zIndex = 3;
        delete n.dataset.owner;
      },
    };
  });
let picked;
function arrangeDemo() {
  sent.forEach((t, i) => {
    t.style.transform = at(514 + (i % 3) * 89, 98 + Math.floor(i / 3) * 88);
    t.classList.toggle("picked", picked === t);
  });
}
function swapDemo(a, b) {
  const i = sent.indexOf(a),
    j = sent.indexOf(b);
  [sent[i], sent[j]] = [sent[j], sent[i]];
  picked = null;
  arrangeDemo();
}
function pickDemo(n) {
  if (picked) swapDemo(n, picked);
  else picked = n;
  arrangeDemo();
}
function resetDemo() {
  picked = null;
  scene
    .querySelectorAll(".picked")
    .forEach((t) => t.classList.remove("picked"));
  round++;
  ring.getAnimations({subtree:true}).forEach(a=>a.cancel());
  sent = [];
  tiles.forEach((t) => t.reset());
  slots.forEach(t=>t.classList.remove("occupied"));
  avatars.forEach((a, i) => (a.hidden = i > 0));
  assignments = shuffle([0, 0, 1, 1]);
  const j = Math.floor(Math.random() * 4);
  assignments[5] = assignments[j];
  assignments[4] = 2;
  assignments[j] = 2;
}
resetDemo();
replay.textContent = "▶︎ Play handoff";
replay.setAttribute("aria-label", "Play handoff");
replay.onclick = () => {
  replay.setAttribute("aria-label", "Replay handoff");
  resetDemo();
  playing = true;
  const id = round;
  replay.textContent = "↻ Replay handoff";
  hintDemo.textContent = "Sample · Waiting for approval";
  if(!reduce.matches)setTimeout(()=>{if(round===id)hintDemo.textContent="Approved · Sending samples"},900);
  tiles.forEach((t, i) =>
    setTimeout(
      () => {
        if (round === id) t.fly();
      },
      reduce.matches ? 0 : 1100 + i * 730,
    ),
  );
};
const symbols = [
  "M3 16v5h18v-5M12 2v13m-5-5 5 5 5-5",
  paths.Invite,
  paths.Done,
  "M5 10h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2M7 10V7a5 5 0 1 1 10 0v3M12 15v2",
];
document.querySelectorAll(".illustrate").forEach((n, i) => {
  n.innerHTML = glyph("File");
  n.querySelector("path").setAttribute("d", symbols[i]);
  new IntersectionObserver(([e]) =>
    n.classList.toggle("seen", e.isIntersecting),
  ).observe(n);
});
let plannedEnd;
function updateDoor() {
  const end = state?.end ?? plannedEnd,
    remaining = end - Date.now();
  const text = end
    ? remaining <= 60000
      ? Math.max(0, Math.ceil(remaining / 1000)) + "s left"
      : Math.ceil(remaining / 60000) + "m left"
    : end === 0
      ? "Indefinite"
      : "No timer";
  if (clock.dataset.time !== text) {
    clock.dataset.time = text;
    clock.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>' +
      text;
  }
  clock.hidden = false;
  clock.title = "Space timer";
  clock.setAttribute("aria-label", "Space timer");
}
updateDoor();
setInterval(updateDoor, 1000);
const backgrounds = {
  Dark: "none",
  Radial:
    "repeating-radial-gradient(circle,var(--soft) 0 var(--band,9px),transparent var(--band,9px) calc(2 * var(--band,9px)))",
  Dots: "",
  Grid: "linear-gradient(var(--dot) 1px,transparent 1px),linear-gradient(90deg,var(--dot) 1px,transparent 1px)",
  Checks:
    "conic-gradient(var(--shade1) 25%,transparent 0 50%,var(--shade1) 0 75%,transparent 0)",
  Horizontal: "linear-gradient(var(--dot) 1px,transparent 1px)",
  Vertical: "linear-gradient(90deg,var(--dot) 1px,transparent 1px)",
  Triangles:
    "linear-gradient(60deg,transparent 49%,var(--dot) 49% 51%,transparent 51%),linear-gradient(-60deg,transparent 49%,var(--dot) 49% 51%,transparent 51%),linear-gradient(var(--dot) 1px,transparent 1px)",
  Crosses: "radial-gradient(ellipse 3.6px 0.9px at center,var(--dot) 80%,transparent 100%),radial-gradient(ellipse 0.9px 3.6px at center,var(--dot) 80%,transparent 100%)",
  Diagonal:
    "linear-gradient(45deg,transparent 48%,var(--dot) 49% 51%,transparent 52%)",
  "Diagonal ↗":
    "linear-gradient(-45deg,transparent 48%,var(--dot) 49% 51%,transparent 52%)",
  Diamond:
    "linear-gradient(-45deg,transparent 48%,var(--dot) 49% 51%,transparent 52%),linear-gradient(45deg,transparent 48%,var(--dot) 49% 51%,transparent 52%)",
  Plain: "none",
};
let paperName = "Dots";
function setPaper(name) {
  paperName = name;
  surface.dataset.paper = name;
  view();
  surface.style.backgroundImage = backgrounds[name];
  pattern.dataset.paper = name;
  pattern.title = "Canvas · " + (name === "Diamond" ? "Diagonal grid" : name);
  pattern.style.setProperty(
    "--surface",
    backgrounds[name] ||
      "radial-gradient(circle,currentColor 1px,transparent 1.25px)",
  );
}
function patterns() {
  sheet("Canvas");
  panel.classList.add("canvasPicker");
  const grid = el(bodyPanel, "div");
  grid.className = "swatches";
  const rows = [
    ["Plain", "Dark"],
    ["Checks", "Radial"],
    ["Grid", "Diamond"],
    ["Vertical", "Diagonal"],
    ["Horizontal", "Triangles"],
    ["Dots", "Crosses"],
  ];
  for (const name of rows.flat()) {
    const flip = name === "Diagonal" && (paperName === name || paperName === "Diagonal ↗");
    const bg = backgrounds[flip ? paperName : name];
    const b = btn(
      name === "Diamond" ? "Diagonal grid" : name,
      () => {
        if (listing) {
          listing = false;
          paint();
        }
        setPaper(flip && paperName === "Diagonal" ? "Diagonal ↗" : name);
        panel.close();
      },
      false,
      grid,
    );
    b.title = b.textContent;
    b.setAttribute("aria-pressed", flip || name === paperName);
    if (flip) {
      b.title = paperName === name ? "Flip diagonal to rise from left to right" : "Flip diagonal to fall from left to right";
      b.setAttribute("aria-description", b.title);
      b.classList.add("flipDiagonal");
      b.insertAdjacentHTML("beforeend",'<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M2 5h12l-3-3m3 9H2l3 3"/></svg>');
    }
    const sw = el(b, "div");
    sw.className = "dots";
    sw.dataset.paper = name;
    sw.style.backgroundImage = bg;
  }
}
setPaper("Dots");
for (const b of document.querySelectorAll("#board button[aria-label]"))
  b.title = b.getAttribute("aria-label");
if (!board.hidden) pulse(document.querySelector(".left svg"));
// Each gesture is one board item. The overlay exists only while a pointer is down.
Object.assign(paths, {
  Marker: "M4 15L15 3l6 6-12 11zM5 16l-3 5h6m5-15 6 6",
  Line: "M4 20L20 4",
  Shapes: "M3 4h12v12H3zM21 16a5 5 0 1 1-10 0 5 5 0 0 1 10 0",
  Move: "M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4",
  Save: "M3 3h15l3 3v15H3zM7 3v6h9V3M7 21v-8h10v8",
});
let active = "Move",
  drawing = null,
  inkFrame = 0;
const defaults = {
  color: null,
  width: 4,
  opacity: 100,
  flow: 70,
  line: "Solid",
  start: "None",
  end: "None",
  shape: "Rectangle",
  fill: "Transparent",
  font: "system-ui",
  size: 34,
  weight: "normal",
};
const pens = {
  Pencil: { ...defaults, pressure:"Automatic" },
  Marker: { ...defaults, width: 24, opacity: 42 },
  Line: { ...defaults },
  Shapes: { ...defaults },
  Text: { ...defaults },
  Eraser: { ...defaults, width: 9, mode:"Whole stroke" },
};
const guide = { x: boardWidth() / 2, y: innerHeight / 2, angle: 0 };
function adjustRule() {
  const length = Math.min(650, boardWidth() * 0.88);
  straight.style.width = length + "px";
  straight.style.left = guide.x + "px";
  straight.style.top = guide.y + "px";
  straight.style.rotate = guide.angle + "rad";
  ticks.replaceChildren();
  let step = 10;
  while (step * z < 6) step *= 2;
  for (let v = 0; v * z < length - 4; v += step) {
    const strong = v % (step * 5) === 0;
    const mark = el(ticks, "i", strong ? v : "");
    mark.style.left = v * z + "px";
    mark.className = strong ? "long" : "";
  }
  turn.title = Math.round((guide.angle * 180) / Math.PI) + "° · Drag to rotate";
}
for (const handle of [grip, turn]) {
  handle.onpointerdown = (e) => {
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove = (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    if (handle === turn) {
      guide.angle = Math.atan2(e.clientY - guide.y, e.clientX - guide.x);
      if (e.shiftKey)
        guide.angle = (Math.round((guide.angle * 12) / Math.PI) * Math.PI) / 12;
    } else {
      guide.x = crop(e.clientX, 20, boardWidth() - 20);
      guide.y = crop(e.clientY, 30, innerHeight - 30);
    }
    adjustRule();
  };
  handle.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    e.stopPropagation();
    const d = ["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1;
    if (handle === turn) guide.angle += (d * Math.PI) / 180;
    else
      guide[["ArrowLeft", "ArrowRight"].includes(e.key) ? "x" : "y"] += d * 5;
    adjustRule();
  };
}
hideRule.onclick = () => {
  straight.hidden = true;
  syncTools();
};
function syncTools() {
  for (const b of artbar.children)
    b.setAttribute(
      "aria-pressed",
      b.title === "Ruler" ? !straight.hidden : b.title === active,
    );
  pad.hidden = active === "Move";
  board.classList.toggle("inking", !pad.hidden);
}
function stopPen() {
  if(drawing?.tool==="Eraser")finishErase(drawing,true);
  drawing = null;
  active = "Move";
  syncTools();
  pad.width = 1;
}
function choosePen(name) {
  if (name === "Ruler") {
    straight.hidden = !straight.hidden;
    adjustRule();
    if (active === "Move" && !straight.hidden) choosePen("Pencil");
    return syncTools();
  }
  if (name === "Move" || active === name) return stopPen();
  if (listing) {
    listing = false;
    paint();
  }
  select([]);
  if(overview){overview=false;view()}
  touches.clear();gesture=null;box.hidden=true;
  active = name;
  syncTools();
  pad.width = boardWidth();
  pad.height = innerHeight;
}
for (const name of [
  "Move",
  "Pencil",
  "Marker",
  "Eraser",
  "Line",
  "Shapes",
  "Text",
  "Ruler",
  "Style",
]) {
  const b = btn("", null, false, artbar);
  b.title = name;
  b.setAttribute("aria-label", name);
  b.innerHTML = glyph(name);
  let hold,
    held = false;
  const settings = () => {
    if (name === "Ruler") {
      sheet("Ruler");
      panel.classList.add("settings");
      const angle = field(
        "Angle in degrees",
        Math.round((guide.angle * 1800) / Math.PI) / 10,
      );
      const controls=el(bodyPanel,"div");
      controls.className="angleControls";
      const row=el(controls,"label","Angle (°)");
      const slider=el(row,"input");
      slider.type="range";
      slider.min=-180;slider.max=180;slider.step=1;
      slider.setAttribute("aria-label","Ruler angle");
      controls.append(angle);
      angle.type = "number";
      const reflect=()=>{
        const deg=angle.valueAsNumber%360;
        slider.value=deg>180 ? deg-360 : deg< -180 ? deg+360 : deg;
      };
      reflect();
      slider.oninput=()=>{angle.value=slider.value};
      angle.oninput=()=>{if(angle.value!=="")reflect()};
      angle.step = "any";
      angle.required = true;
      const set = () => {
        if (!angle.reportValidity()) return;
        guide.angle = ((angle.valueAsNumber % 360) * Math.PI) / 180;
        straight.hidden = false;
        adjustRule();
        syncTools();
        panel.close();
      };
      btn("Set angle", set, true);
      angle.onkeydown = (e) => {
        if (e.key === "Enter") set();
      };
      slider.focus();
      return;
    }
    if (name === "Move") {
      keyGuide();
      return;
    }
    styles(name === "Style" ? (pens[active] ? active : "Pencil") : name);
  };
  b.onpointerdown = () => {
    held = false;
    hold = setTimeout(() => {
      held = true;
      settings();
    }, 460);
  };
  b.onpointerup =
    b.onpointercancel =
    b.onpointerleave =
      () => clearTimeout(hold);
  b.oncontextmenu = (e) => {
    e.preventDefault();
    clearTimeout(hold);
    held = true;
    settings();
  };
  b.onclick = (e) => {
    clearTimeout(hold);
    if (held && e.detail) {
      held = false;
      return;
    }
    if (name === "Style" || e.shiftKey) settings();
    else choosePen(name);
  };
}
syncTools();
function themeInk(name) {
  const light = name === "Marker";
  return document.documentElement.style.getPropertyValue(light ? "--night" : "--deep") ||
    (light ? "#c4a4ff" : "#6640cc");
}
function styles(name) {
  const p = pens[name],
    out = sheet(name + " settings");
  panel.classList.add("settings");
  if (name !== "Eraser") {
    const colors = el(out, "div");
    colors.className = "colors";
    const wheel = el(colors, "input");
    wheel.type = "color";
    wheel.value = p.color || themeInk(name);
    wheel.setAttribute("aria-label", "Color wheel");
    const hex = el(colors, "input");
    hex.value = wheel.value;
    hex.setAttribute("aria-label", "Hex color");
    const apply = (v) => {
      p.color = wheel.value = hex.value = v;
      hex.setCustomValidity("");
    };
    wheel.oninput = () => apply(wheel.value);
    hex.oninput = () => {
      const v = hex.value.replace(/^#/, "");
      if (/^[0-9a-f]{6}$/i.test(v)) apply("#" + v);
      else hex.setCustomValidity("Use six hex digits");
    };
    const presets = el(out, "div");
    presets.className = "presets";
    const follow=btn("",()=>{
      apply(themeInk(name));
      p.color=null;
    },false,presets);
    follow.style.background=themeInk(name);
    follow.title="Use theme color";
    follow.setAttribute("aria-label",follow.title);
    for (const c of [
      "#21192f",
      "#ffffff",
      "#246cdc",
      "#10855f",
      "#f7bc25",
      "#ef761e",
      "#d83262",
    ]) {
      const n = btn("", () => apply(c), false, presets);
      n.style.background = c;
      n.title = c;
      n.setAttribute("aria-label", c);
    }
  }
  const opts = el(out, "div");
  opts.className = "props";
  if(name==="Eraser"){
    opts.classList.add("eraseProps");
    const modes=el(opts,"div");
    modes.className="eraseModes";
    for(const mode of ["Whole stroke","Partial"]){
      const control=btn(mode,()=>{
        p.mode=mode;
        for(const button of modes.children)button.setAttribute("aria-pressed",button===control);
      },false,modes);
      control.setAttribute("aria-pressed",p.mode===mode);
    }
  }
  function option(k, label, values) {
    const row = el(opts, "label", label);
    const n = el(row, Array.isArray(values) ? "select" : "input");
    n.setAttribute("aria-label", label);
    if (Array.isArray(values)) for (const v of values) el(n, "option", v);
    else {
      n.type = "range";
      n.min = 1;
      n.max = values;
    }
    n.value = p[k];
    if(n.tagName==="SELECT"){n.onchange=()=>{p[k]=n.value};return;}
    const o = el(row, "output",p[k]);
    n.oninput = () => {
      if (n.type === "range") ((p[k] = +n.value), (o.value = n.value));
      else p[k] = n.value;
    };
  }
  option(
    name === "Text" ? "size" : "width",
    name === "Text"
      ? "Font size"
      : name === "Eraser"
        ? "Hit radius"
        : "Thickness",
    name === "Text" ? 160 : 90,
  );
  if (name !== "Eraser") option("opacity", "Opacity %", 100);
  if (name === "Pencil") option("pressure","Pen pressure",["Automatic","Fixed"]);
  if (name === "Marker") option("flow", "Ink flow %", 100);
  if (name === "Text") {
    option("font", "Font", [
      "system-ui",
      "Georgia",
      "Arial",
      "monospace",
      "cursive",
    ]);
    option("weight", "Style", ["normal", "bold", "italic", "italic bold"]);
  }
  if (name === "Shapes") {
    option("shape", "Shape", ["Rectangle", "Ellipse", "Triangle", "Diamond"]);
    option("fill", "Fill", ["Transparent", "Translucent", "Solid"]);
  }
  if (["Line", "Shapes", "Pencil"].includes(name))
    option("line", "Stroke", ["Solid", "Dash", "Polka dot"]);
  if (["Line", "Pencil"].includes(name)) {
    const ends = [
      "None",
      "Open arrow",
      "Closed arrow",
    ];
    opts.classList.add("endProps");
    option("start", "Start", ends);
    option("end", "End", ends);
  }
  btn(
    "Done",
    () => {
      if (!out.querySelector("input:invalid")) {
        panel.close();
        if (name !== active) choosePen(name);
      } else out.querySelector("input:invalid").reportValidity();
    },
    true,
  );
}
function ruleCorners() {
  if (straight.hidden) return null;
  const c = Math.cos(guide.angle),
    s = Math.sin(guide.angle),
    w = straight.offsetWidth / 2,
    h = straight.offsetHeight / 2;
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
  ].map(([x, y]) => [guide.x + x * c - y * s, guide.y + x * s + y * c]);
}
function drawPoint(e) {
  let x = e.clientX,
    y = e.clientY;
  if (!straight.hidden) {
    const c = Math.cos(guide.angle),
      s = Math.sin(guide.angle),
      along = (x - guide.x) * c + (y - guide.y) * s,
      normal = -(x - guide.x) * s + (y - guide.y) * c,
      h = straight.offsetHeight / 2;
    if (
      Math.abs(along) <= straight.offsetWidth / 2 &&
      Math.abs(normal) >= h &&
      Math.abs(normal) < h + 12
    ) {
      const delta = Math.sign(normal) * (h + pens[active].width / 2) - normal;
      x -= s * delta;
      y += c * delta;
    }
  }
  return [x, y];
}
// A single filled path avoids dark seams where translucent segments overlap.
function pressurePath(ctx,s){
  ctx.beginPath();
  let last;
  for(const [x,y,force] of s.points){
    const radius=s.width*(0.15+0.7*force);
    ctx.moveTo(x+radius,y);
    ctx.arc(x,y,radius,0,2*Math.PI);
    if(last){
      const [a,b,r]=last, dx=x-a, dy=y-b, length=Math.hypot(dx,dy);
      if(length){
        const nx=-dy/length,ny=dx/length;
        ctx.moveTo(a+nx*r,b+ny*r);
        ctx.lineTo(a-nx*r,b-ny*r);
        ctx.lineTo(x-nx*radius,y-ny*radius);
        ctx.lineTo(x+nx*radius,y+ny*radius);
        ctx.closePath();
      }
    }
    last=[x,y,radius];
  }
  ctx.fill();
}
function trace(ctx, s) {
  const [x, y] = s.points[0],
    [u, v] = s.points.at(-1);
  ctx.save();
  if (s.clip) {
    ctx.beginPath();
    ctx.rect(-1e5, -1e5, 2e5, 2e5);
    s.clip.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    ctx.closePath();
    ctx.clip("evenodd");
  }
  ctx.strokeStyle = ctx.fillStyle = s.color;
  ctx.globalAlpha = s.opacity / 100;
  ctx.lineWidth = s.width;
  ctx.lineJoin = ctx.lineCap = "round";
  if (s.line !== "Solid")
    ctx.setLineDash(
      s.line === "Dash" ? [s.width * 3, s.width * 2] : [0.01, s.width * 2],
    );
  ctx.beginPath();
  if (s.tool === "Text") {
    ctx.font = s.weight + " " + s.size + "px " + s.font;
    ctx.textBaseline = "top";
    s.text
      .split("\n")
      .forEach((line, i) => ctx.fillText(line, x, y + i * s.size * 1.22));
  } else if (s.tool === "Shapes") {
    if (s.shape === "Ellipse")
      ctx.ellipse(
        (x + u) / 2,
        (y + v) / 2,
        Math.abs(x - u) / 2,
        Math.abs(y - v) / 2,
        0,
        0,
        Math.PI * 2,
      );
    else if (s.shape === "Rectangle") ctx.rect(x, y, u - x, v - y);
    else {
      ctx.moveTo((x + u) / 2, y);
      if (s.shape === "Triangle") {
        ctx.lineTo(u, v);
        ctx.lineTo(x, v);
      } else {
        ctx.lineTo(u, (y + v) / 2);
        ctx.lineTo((x + u) / 2, v);
        ctx.lineTo(x, (y + v) / 2);
      }
      ctx.closePath();
    }
    if (s.fill !== "Transparent") {
      ctx.save();
      if (s.fill === "Translucent") ctx.globalAlpha *= 0.28;
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();
  } else {
    const line = (offset = 0) => {
      ctx.beginPath();
      ctx.moveTo(x, y + offset);
      for (const [a, b] of s.points) ctx.lineTo(a, b + offset);
      if (s.points.length === 1) ctx.lineTo(x + 0.01, y + offset);
      ctx.stroke();
    };
    if (s.tool === "Marker") {
      ctx.lineCap = "square";
      ctx.globalAlpha *= s.flow / 100;
      line();
      ctx.lineWidth = 0.8;
      ctx.globalAlpha *= 0.55;
      for (let j = -s.width * 0.45; j < s.width * 0.5; j += 3) line(j);
    } else if(s.variablePressure) pressurePath(ctx,s);
    else line();
    ctx.setLineDash([]);
    function end([a, b], [c, d], kind) {
      if (kind === "None") return;
      ctx.save();
      ctx.translate(a, b);
      ctx.rotate(Math.atan2(b - d, a - c));
      ctx.beginPath();
      const unit = 5 + s.width;
      ctx.moveTo(-unit * 1.6, -unit);
      ctx.lineTo(0, 0);
      ctx.lineTo(-unit * 1.6, unit);
      if (kind.startsWith("Closed")) ctx.fill();
      else ctx.stroke();
      ctx.restore();
    }
    if (s.points.length > 1) {
      end([x, y], s.points[1], s.start);
      end([u, v], s.points.at(-2), s.end);
    }
  }
  ctx.restore();
}
function pngBytes(canvas){
  const encoded=canvas.toDataURL("image/png").split(",")[1];
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded);
  const binary=atob(encoded), bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
}
function commitInk(s) {
  if (!requireBoardEdit()) return;
  const scale = Math.min(devicePixelRatio || 1, 2),
    c = document.createElement("canvas");
  // Rasterize only the stroke bounds, with room for square caps and arrows.
  let x0 = 0,
    y0 = 0,
    x1 = boardWidth(),
    y1 = innerHeight;
  if (s.tool !== "Text") {
    const pad = Math.ceil(3 * (s.width + 5));
    x0 = boardWidth();
    y0 = innerHeight;
    x1 = 0;
    y1 = 0;
    for (const [x, y] of s.points) {
      x0 = Math.min(x0, x - pad);
      y0 = Math.min(y0, y - pad);
      x1 = Math.max(x1, x + pad);
      y1 = Math.max(y1, y + pad);
    }
    x0 = Math.max(0, Math.floor(x0 * scale) / scale);
    y0 = Math.max(0, Math.floor(y0 * scale) / scale);
    x1 = Math.min(x1, boardWidth());
    y1 = Math.min(y1, innerHeight);
    if (x1 <= x0 || y1 <= y0) return;
  }
  c.width = Math.ceil((x1 - x0) * scale);
  c.height = Math.ceil((y1 - y0) * scale);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.scale(scale, scale);
  g.translate(-x0, -y0);
  trace(g, s);
  const { width: w, height: h } = c,
    bytes = g.getImageData(0, 0, w, h).data;
  let l = w,
    t = h,
    r = -1,
    b = -1;
  // Only the first and last nontransparent pixels of a scanline affect the crop.
  for(let y=0;y<h;y++){
    const row=y*w*4+3;
    let first=0,last=w-1;
    while(first<w && !bytes[row+first*4])first++;
    if(first===w)continue;
    while(last>first && !bytes[row+last*4])last--;
    if(first<l)l=first;
    if(last>r)r=last;
    if(t===h)t=y;
    b=y;
  }
  if (r < 0) return;
  const cut = document.createElement("canvas");
  cut.width = r - l + 1;
  cut.height = b - t + 1;
  cut.getContext("2d", { willReadFrequently: true }).drawImage(c, -l, -t);
  const file = new File(
    [pngBytes(cut)],
    s.tool + " " + (serial + 1) + ".png",
    { type: "image/png" },
  );
  const i = make(file, ...point([x0 + l / scale, y0 + t / scale]));
  i.ink = true;
  i.strokeId = s.strokeId;
  i.w = cut.width / scale / z;
  i.h = cut.height / scale / z;
  i.mask = cut;
  commit();
  items.push(i);
  syncBoards();
  paint();
}
// Preview on copies so cancellation and Undo keep the original PNG and hit mask.
function eraseAt([x,y]){
  const s=drawing,r=s.width;
  const [u,v]=s.lastErase || [x,y];
  s.lastErase=[x,y];
  s.cuts ??= new Map();
  for(const i of items){
    if(!i.ink || !i.mask)continue;
    const left=ox+i.x*z,top=oy+i.y*z,w=i.w*z,h=i.h*z;
    if(Math.max(u,x)+r<left || Math.min(u,x)-r>left+w ||
       Math.max(v,y)+r<top || Math.min(v,y)-r>top+h)continue;
    let cut=s.cuts.get(i);
    if(cut?.whole)continue;
    const mask=cut?.canvas || i.mask;
    const a=mask.width/w,b=mask.height/h;
    if(!cut || s.mode==="Whole stroke"){
      const l=Math.max(0,Math.floor((Math.min(x,u)-left-r)*a));
      const t=Math.max(0,Math.floor((Math.min(y,v)-top-r)*b));
      const width=Math.min(mask.width,Math.ceil((Math.max(x,u)-left+r)*a))-l;
      const height=Math.min(mask.height,Math.ceil((Math.max(y,v)-top+r)*b))-t;
      if(width<=0||height<=0)continue;
      const pixels=mask.getContext("2d").getImageData(l,t,width,height).data;
      const dx=x-u,dy=y-v,len=dx*dx+dy*dy;
      let hit=false;
      for(let k=3;k<pixels.length;k+=4){
        if(!pixels[k])continue;
        const j=k>>2,px=left+(l+j%width+.5)/a-u,py=top+(t+Math.floor(j/width)+.5)/b-v;
        const f=len?Math.min(1,Math.max(0,(px*dx+py*dy)/len)):0;
        if((px-dx*f)**2+(py-dy*f)**2<=r*r){hit=true;break}
      }
      if(!hit)continue;
      const image=tileNodes.get(i)?.node.querySelector(".preview img");
      if(!image)continue;
      cut={image,file:i.file,whole:s.mode==="Whole stroke"};
      s.cuts.set(i,cut);
      if(cut.whole){image.style.visibility="hidden";continue}
      const canvas=cut.canvas=document.createElement("canvas");
      canvas.width=mask.width;canvas.height=mask.height;
      canvas.style.cssText="display:block;width:100%;height:100%;pointer-events:none";
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      ctx.drawImage(mask,0,0);
      ctx.globalCompositeOperation="destination-out";
      image.replaceWith(canvas);
    }
    const ctx=cut.canvas.getContext("2d");
    ctx.setTransform(a,0,0,b,-left*a,-top*b);
    ctx.lineCap="round";ctx.lineWidth=r*2;
    ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x,y);ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
}
function finishErase(s,cancel=false){
  if(!s.cuts?.size)return;
  const edits=new Map();
  for(const [item,cut] of s.cuts){
    cut.canvas?.replaceWith(cut.image);
    cut.image.style.visibility="";
    if(cancel || !canModifyBoard() || item.file!==cut.file || !items.includes(item))continue;
    const mask=cut.canvas;
    if(!mask || !mask.getContext("2d").getImageData(0,0,mask.width,mask.height).data.some((v,k)=>k%4===3 && v)){
      edits.set(item,null);
    }else{
      const bytes=pngBytes(mask);
      edits.set(item,{mask,file:new File([bytes],item.file.name,{type:"image/png"})});
    }
  }
  if(!edits.size)return;
  commit();
  for(const [item,update] of edits){
    if(update)Object.assign(item,update);
    else sel.delete(item.id);
  }
  items=items.filter(i=>edits.get(i)!==null);
  paint();syncBoards();
}
pad.onpointerdown = (e) => {
  e.stopPropagation();
  if (!requireBoardEdit()) return;
  if (e.button !== 0 || drawing) return;
  // Overview tracks the content bounds. Freeze its current camera before changing ink.
  if(overview){overview=false;view()}
  e.preventDefault();
  const p = drawPoint(e),
    s = { ...pens[active], color:pens[active].color || themeInk(active), tool: active, clip: ruleCorners(), points: [p] };
  if (active === "Text") {
    sheet("Place text");
    const a = el(bodyPanel, "textarea");
    a.placeholder = "Type here";
    a.setAttribute("aria-label", "Drawing text");
    listTools(a);
    el(bodyPanel,"small","Placed text becomes a drawing. Use New note for checkboxes you can tick.");
    btn(
      "Place",
      () => {
        if (!a.value) return;
        s.text = a.value;
        panel.close();
        commitInk(s);
      },
      true,
    );
    a.focus();
    return;
  }
  if(active==="Pencil" && e.pointerType==="pen" && s.pressure==="Automatic" && s.line==="Solid"){
    s.variablePressure=true;
    p[2]=e.pressure || 0.5;
  }
  drawing = s;
  s.pointerId=e.pointerId;
  s.strokeId = crypto.randomUUID();
  pad.setPointerCapture(e.pointerId);
  if (active === "Eraser") eraseAt(p);
};
pad.ondblclick = (e) => e.stopPropagation();
pad.onpointermove = (e) => {
  if (!drawing || !pad.hasPointerCapture(e.pointerId)) return;
  const p = drawPoint(e);
  if (active === "Eraser") return eraseAt(p);
  if (["Line", "Shapes"].includes(active)) drawing.points.length = 1;
  if (active === "Line" && e.shiftKey) {
    const [x, y] = drawing.points[0],
      r = Math.hypot(p[0] - x, p[1] - y),
      a =
        (Math.round((Math.atan2(p[1] - y, p[0] - x) * 12) / Math.PI) *
          Math.PI) /
        12;
    p[0] = x + Math.cos(a) * r;
    p[1] = y + Math.sin(a) * r;
  }
  if(active==="Pencil"||active==="Marker"){
    const samples=e.getCoalescedEvents?.();
    for(let k=0;k<(samples?.length??0)-1;k++){
      const xy=drawPoint(samples[k]);
      if(drawing.variablePressure)xy[2]=samples[k].pressure || drawing.points.at(-1)[2];
      drawing.points.push(xy);
    }
    if(drawing.variablePressure)p[2]=e.pressure || drawing.points.at(-1)[2];
  }
  drawing.points.push(p);
  if (!inkFrame)
    inkFrame = requestAnimationFrame(() => {
      inkFrame = 0;
      if (!drawing) return;
      const g = pad.getContext("2d");
      g.clearRect(0, 0, pad.width, pad.height);
      trace(g, drawing);
      broadcastInk(drawing);
    });
};
pad.onpointerup = (e) => {
  if (!drawing || !pad.hasPointerCapture(e.pointerId)) return;
  const s = drawing;
  delete s.pointerId;
  drawing = null;
  pad.getContext("2d").clearRect(0,0,pad.width,pad.height);
  if (s.tool === "Eraser") finishErase(s);
  else commitInk(s);
};
pad.onlostpointercapture = (e) => { if(drawing && e.pointerId===drawing.pointerId)pad.onpointercancel(e); };
pad.onpointercancel = (e) => {
  if(e && drawing && e.pointerId!==drawing.pointerId)return;
  if(drawing?.tool==="Eraser")finishErase(drawing,true);
  drawing = null;
  pad.width = boardWidth();
};
window.addEventListener("resize", () => {
  pad.width = boardWidth();
  pad.height = innerHeight;
  adjustRule();
});

// Local snapshots consist of length-prefixed UTF-8 metadata and original payloads.
function boardBlob() {
  const payloads = items.map(blob);
  const data = items.map((i, j) => ({
    name: i.name,
    assignee: i.assignee,
    folder:i.folder, favorite:!!i.favorite, receivedCopy:!!i.receivedCopy, direct:!!i.direct,
    x: i.x,
    y: i.y,
    w: i.w,
    h: i.h,
    ink: !!i.ink,
    file: i.file?.name,
    type: i.file?.type,
    size: payloads[j].size,
  }));
  const header = new TextEncoder().encode(
    JSON.stringify({
      format: "Portal-1",
      title: boardTitle.value,
      background: paperName,
      data,
    }),
  );
  if (header.length > 16777216)
    return say("Too many items for one save. Export smaller groups.");
  const prefix = new DataView(new ArrayBuffer(4));
  prefix.setUint32(0, header.length);
  return new Blob([prefix, header, ...payloads], {
    type: "application/octet-stream",
  });
}
function saveBoard() {
  const f = boardBlob();
  if (!f) return;
  saveAs(
    f,
    filename({ file: { name: boardTitle.value || "Board" } }) + ".portal",
  );
  panel.close();
  say("Board file ready · Use Open board to restore it.");
}
const restore = el(document.body, "input");
restore.type = "file";
restore.accept = ".portal";
restore.hidden = true;
restore.onchange = () => {
  const f = restore.files[0];
  restore.value = "";
  if (f) openBlob(f,true);
};
async function openBlob(f, review=false) {
  const room=state?.id,original=items;
  try {
    const size = new DataView(await f.slice(0, 4).arrayBuffer()).getUint32(0);
    if (size > 16777216) throw Error();
    let offset = size + 4;
    const info = JSON.parse(await f.slice(4, offset).text());
    if (
      info.format !== "Portal-1" ||
      !Array.isArray(info.data) ||
      typeof info.title !== "string"
    )
      throw Error();
    if(info.data.length>10000)throw Error();
    let textBytes=0;
    const next = [];
    for (const entry of info.data) {
      const { name, x, y, w, h, ink, file, type, size } = entry;
      if (
        ![x, y, w, h].every(Number.isFinite) ||
        w <= 0 ||
        h <= 0 ||
        typeof name !== "string" ||
        !Number.isSafeInteger(size) ||
        size < 0 ||
        offset + size > f.size
      )
        throw Error();
      if(!file && (textBytes+=size)>32*1024*1024)throw Error();
      const body = f.slice(offset, offset + size);
      offset += size;
      const i = make(
        file ? new File([body], file, { type }) : await body.text(),
        x,
        y,
      );
      Object.assign(i, { name, w, h, ink: !!ink && type === "image/png" });
      if (typeof entry.assignee === "string") i.assignee = entry.assignee;
      if(typeof entry.folder==="string") i.folder=entry.folder.slice(0,160);
      i.favorite=entry.favorite===true;
      i.receivedCopy=entry.receivedCopy===true;
      i.direct=entry.direct===true;
      i.restored = true;
      next.push(i);
    }
    if (offset !== f.size) throw Error();
    if(review){
      if(original!==items || room!==state?.id || !panel.open)return;
      const out=sheet("Import Board?");
      el(out,"strong",info.title+" · "+next.length+" items");
      const names=new Set(items.map(i=>i.name));
      const collisions=next.filter(i=>{const duplicate=names.has(i.name);names.add(i.name);return duplicate}).length;
      el(out,"p",collisions+(collisions===1?" matching name. ":" matching names. ")+"All copies will be kept. Imported items stay local.");
      if(state)el(out,"p","Leave the Space first to import into a private Board.");
      else btn("Import items",()=>{if(!state && items===original)applyImport()},true);
      btn("Cancel",()=>panel.close());
      return;
    }
    applyImport();
    function applyImport(){
      const empty = !items.length;
      commit();
      items = items.concat(next);
      if (empty) {
        boardTitle.value = info.title;
        if (Object.hasOwn(backgrounds, info.background))
          setPaper(info.background);
      }
      panel.close();
      select(next);
      fitAll();
      say("Opened " + next.length + " items · Private");
    }
  } catch {
    panel.close();
    say("Could not read this board. Your work is unchanged.");
  }
}
let warnedEnd;
function keepOptions() {
  btn("Save", saveBoard);
  btn("Export", exportsPanel);
}
function departure(title, label, proceed, description = "Your board is kept on this device. You can also save or export a copy.") {
  const out = sheet(title);
  out.className = "leavePanel";
  el(
    out,
    "p",
    description,
  );
  keepOptions();
  btn(
    label,
    () => {
      panel.close();
      proceed();
    },
    true,
  );
}
function timeOptions() {
  const end = state?.end ?? plannedEnd,
    host = !state || !!state.resume,
    urgent = end && end - Date.now() <= 60000;
  const out = sheet(urgent ? "Space closing soon" : "Space timer");
  if (urgent) {
    el(
      out,
      "p",
      "Connection ends at " +
        new Date(end).toLocaleTimeString() +
        ". Your board stays in this tab.",
    );
    if (host)
      btn(
        "Extend",
        () => {
          apply(Date.now() + 3600000);
        },
        true,
      );
    keepOptions();
    if (!host) return;
  }
  if (!host) {
    el(out, "p", end ? "Ends " + new Date(end).toLocaleString() : "Indefinite");
    return;
  }
  function apply(t) {
    if (state) post({ end: t });
    else plannedEnd = t;
    panel.close();
    warnedEnd = undefined;
    updateDoor();
  }
  const row = el(out, "div");
  row.className = "timeEntry";
  const input = document.createElement("input");
  input.type = "datetime-local";
  input.setAttribute("aria-label", "Space ends");
  input.required = true;
  function set(t) {
    const d = new Date(t);
    input.value = new Date(t - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  set(end || Date.now() + 3600000);
  const shift = (d) =>
    set(
      Math.max(
        Date.now() + 60000,
        (Date.parse(input.value) || Date.now()) + d * 300000,
      ),
    );
  const less = btn("−", () => shift(-1), false, row);
  row.append(input);
  const more = btn("+", () => shift(1), false, row);
  less.title = "Subtract five minutes";
  more.title = "Add five minutes";
  const forever = btn("∞  Indefinite", () => toggle(!input.disabled), false, row);
  forever.setAttribute("aria-label", "Indefinite");
  forever.title = "Indefinite";
  function toggle(on) {
    input.disabled = less.disabled = more.disabled = on;
    forever.setAttribute("aria-pressed", on);
  }
  toggle(end === 0);
  btn(
    "Apply",
    () => {
      if (input.disabled) return apply(0);
      const t = Date.parse(input.value);
      if (!Number.isFinite(t) || t <= Date.now()) {
        input.setCustomValidity("Choose a future time");
        input.reportValidity();
        return;
      }
      apply(t);
    },
    true,
  );
  input.oninput = () => input.setCustomValidity("");
}
clock.onclick = timeOptions;
setInterval(() => {
  if(spaceExpired()){
    reset("Space timer ended.");
    return;
  }
  if (!state && plannedEnd && plannedEnd <= Date.now()) {
    plannedEnd = undefined;
    updateDoor();
    if (!panel.open) departure("Timer ended", "Keep working", () => {});
    return;
  }
  const deadline = state?.end ?? plannedEnd;
  if (!deadline) return;
  const seconds = Math.ceil((deadline - Date.now()) / 1000);
  if (seconds <= 60 && seconds > 0) {
    clock.classList.add("urgent");
    if (
      warnedEnd !== deadline &&
      !panel.open &&
      !editing &&
      !drawing &&
      !syncing
    ) {
      warnedEnd = deadline;
      timeOptions();
    }
  } else clock.classList.remove("urgent");
}, 500);
function markPrivate() {
  const unlocked = !!state?.code;
  privacyControl.querySelector("svg")?.remove();
  privacyControl.insertAdjacentHTML(
    "afterbegin",
    glyph(unlocked ? "Unlock" : "Lock"),
  );
  privacyControl.title =
    (unlocked ? "Requests open · Approval required" : state && !managesSpace() ? "Space access" : "Locked · No new requests") + " · Privacy settings";
  if (state?.discovery && audience.textContent !== "Public")
    audience.textContent = "Public";
  else if (unlocked && !state.discovery && audience.textContent === "Private")
    audience.textContent = "Requests open";
}
new MutationObserver(markPrivate).observe(audience, { childList: true });
markPrivate();
paths.Undo = "M9 4L3 10l6 6M4 10h10a7 7 0 0 1 7 7v2";
paths.Redo = "M15 4l6 6-6 6M20 10H10a7 7 0 0 0-7 7v2";
paths.Plus = "M4 12h16M12 4v16";
undo.innerHTML = glyph("Undo");
redo.innerHTML = glyph("Redo");
plus.innerHTML = glyph("Plus");
keys.innerHTML = glyph("Shortcuts");
for (const b of [keys, redo, fit.nextElementSibling]) {
  const d = document.createElement("span");
  d.className = "divider";
  b.after(d);
}
function tips(root = board) {
  for (const n of root.querySelectorAll("[aria-label]:not([title])"))
    n.title = n.getAttribute("aria-label");
}
tips();
new MutationObserver((records) => {
  for (const rec of records)
    for (const n of rec.addedNodes)
      if (n.nodeType === 1) {
        if (n.hasAttribute("aria-label"))
          n.title = n.getAttribute("aria-label");
        tips(n);
      }
}).observe(world, { childList: true });
let longPress,
  holdOpened = false;
surface.addEventListener(
  "touchend",
  (e) => {
    if (holdOpened && e.cancelable) e.preventDefault();
    holdOpened = false;
  },
  { passive: false },
);
function stopHold() {
  clearTimeout(longPress);
}
surface.addEventListener("pointerdown", (e) => {
  stopHold();
  holdOpened = false;
  if (
    e.pointerType !== "touch" ||
    e.target.closest("button,textarea,.handle") ||
    touches.size > 1
  )
    return;
  const card = e.target.closest(".card"),
    x = e.clientX,
    y = e.clientY;
  longPress = setTimeout(() => {
    if (panel.open || gesture?.active) return;
    holdOpened = true;
    gesture = null;
    touches.clear();
    box.hidden = true;
    if (card) {
      const i = items.find((t) => t.id === +card.dataset.id);
      if (!i) return;
      if (!sel.has(i.id)) select([i]);
      actions(e);
    } else {
      last = [x, y];
      addMenu(e);
    }
  }, 500);
});
for (const event of ["pointerup", "pointercancel", "scroll"])
  window.addEventListener(event, stopHold, true);
surface.addEventListener("pointermove", () => {
  if (gesture?.active) stopHold();
});

// Short-lived ink previews are independent of the verified final PNG.
function broadcastInk(s) {
  if (
    !s.strokeId ||
    s.clip ||
    !["Pencil", "Marker", "Line"].includes(s.tool) ||
    !peers.size ||
    reconnecting
  )
    return;
  const now = performance.now();
  for (const [id,p] of peers) {
    if (
      !boardPeer(id) || !p.previews ||
      !p.live ||
      p.dc?.readyState !== "open" ||
      p.dc.bufferedAmount > 12000
    )
      continue;
    if (
      p.lastStroke === s.strokeId &&
      now - p.lastPreview < (p.relay ? 235 : 40)
    )
      continue;
    p.lastStroke = s.strokeId;
    p.lastPreview = now;
    const path = [],
      stride = Math.max(1, Math.ceil(s.points.length / 100));
    for (let j = 0; j < s.points.length - 1; j += stride)
      path.push(point(s.points[j]));
    path.push(point(s.points.at(-1)));
    const preview = {
      id: s.strokeId,
      color: s.color,
      width: s.width / z,
      opacity: s.opacity,
      points: path.map((pair) => pair.map((n) => Math.round(n * 10) / 10)),
    };
    p.dc.send(JSON.stringify({ preview }));
  }
}
function clearPointer(p) {
  clearTimeout(p.previewTimer);
  p.overlay?.remove();
  p.overlay = null;
  p.preview = null;
}
function showPointer(p, id, msg) {
  if (
    typeof msg.id !== "string" ||
    msg.id.length > 48 ||
    !/^#[0-9a-f]{6}$/i.test(msg.color) ||
    !Number.isFinite(msg.width) ||
    !Number.isFinite(msg.opacity) ||
    !Array.isArray(msg.points) ||
    !msg.points.length ||
    msg.points.length > 102 ||
    !msg.points.every(
      (a) =>
        Array.isArray(a) &&
        a.length === 2 &&
        a.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e6),
    )
  )
    return;
  if (!p.overlay) {
    const layer = (p.overlay = el(surface, "div"));
    layer.className = "inkPresence";
    layer.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS(svg.namespaceURI, "polyline");
    svg.append(path);
    layer.append(svg);
    el(layer, "span", device(id));
    layer.style.setProperty(
      "--person",
      state.colors?.[id] || personPalette[state.users.indexOf(id) % personPalette.length],
    );
  }
  p.preview = msg;
  clearTimeout(p.previewTimer);
  p.previewTimer = setTimeout(() => clearPointer(p), 2200);
  redrawPointers();
}
function redrawPointers() {
  for (const p of peers.values()) {
    positionCursor(p);
    if (!p.overlay) continue;
    const { points, color, width, opacity } = p.preview;
    const line = p.overlay.querySelector("polyline"),
      label = p.overlay.lastElementChild;
    line.setAttribute(
      "points",
      points.map(([x, y]) => x * z + ox + "," + (y * z + oy)).join(" "),
    );
    line.setAttribute("stroke", color);
    line.setAttribute("stroke-width", crop(width * z, 0.3, 125));
    line.style.opacity = crop(opacity / 100, 0, 1);
    const [x, y] = points.at(-1);

    const w = label.offsetWidth,
      h = label.offsetHeight;
    const left = crop(x * z + ox + 8, 8, boardWidth() - w - 12);
    const top = crop(
      y * z + oy + 8,
      boardWidth() < 760 ? 165 : 100,
      innerHeight - 96,
    );
    const blocks = items
      .filter((i) => !i.ink)
      .map((i) => [ox + i.x * z, oy + i.y * z, i.w * z, i.h * z]);
    const candidates = [top];
    for (const [bx, by, bw, bh] of blocks)
      if (left + w > bx && left < bx + bw)
        candidates.push(by + bh + 8, by - h - 8);
    const slot = candidates
      .sort((a, b) => Math.abs(a - top) - Math.abs(b - top))
      .find(
        (py) =>
          py > 90 &&
          py < innerHeight - 88 &&
          !blocks.some(
            ([bx, by, bw, bh]) =>
              left + w > bx && left < bx + bw && py + h > by && py < by + bh,
          ),
      );
    label.style.visibility = slot == null ? "hidden" : "visible";
    label.style.transform = "translate(" + left + "px," + (slot ?? top) + "px)";
  }
}

const visibilityStory=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.classList.toggle("storyPlaying",entry.isIntersecting);
});
for(const story of home.querySelectorAll(".entryStory,.shortcutMap"))visibilityStory.observe(story);
const gatePreview=document.getElementById("gatePreview");
gatePreview.onclick=()=>{
  const section=gatePreview.closest("section");
  const locked=section.classList.toggle("lockedPreview");
  gatePreview.setAttribute("aria-pressed",String(locked));
  document.getElementById("gateState").textContent=locked?"Requests locked":"Approval required";
  gatePreview.textContent=locked?"Replay approval":"Preview locked gate";
  section.querySelector(".entryStory").setAttribute("aria-label",locked
    ?"Locked gate. The visitor stays outside. Existing members remain inside."
    :"The visitor waits for host approval and then crosses the gate.");
};
const quietMotion=matchMedia("(prefers-reduced-motion: reduce)");
{
  const reel=document.getElementById("heroReel"), word=document.getElementById("heroWord");
  const words=["device.","file.","idea.","person."];
  let queue=shuffle(words.slice(1)), visible=false, timer;
  function rotate(){
    if(document.hidden || home.hidden || document.querySelector("dialog[open]"))return schedule();
    if(!queue.length){
      queue=shuffle([...words]);
      if(queue[0]===word.textContent)queue.push(queue.shift());
    }
    const previous=document.createElement("span");
    previous.setAttribute("aria-hidden","true");
    previous.textContent=word.textContent;
    reel.append(previous);
    word.textContent=queue.shift();
    const center={transform:"translateY(0)",opacity:1};
    previous.animate([center,{transform:"translateY(-55%)",opacity:0}],
      {duration:270,easing:"ease-in",fill:"forwards"}).onfinish=()=>previous.remove();
    word.animate([{transform:"translateY(62%)",opacity:0},center],
      {duration:460,delay:105,easing:"cubic-bezier(.19,1,.32,1)",fill:"backwards"});
    schedule();
  }
  function schedule(){
    clearTimeout(timer);
    reel.disabled=quietMotion.matches;
    if(reel.disabled){
      reel.getAnimations({subtree:true}).forEach(a=>a.cancel());
      reel.replaceChildren(word);
      word.textContent=words[0];
      queue=shuffle(words.slice(1));
    }else if(visible && !document.hidden && !reel.classList.contains("paused")){
      timer=setTimeout(rotate,3100);
    }
  }
  reel.onclick=()=>{
    const paused=reel.classList.toggle("paused");
    reel.setAttribute("aria-label",(paused?"Resume":"Pause")+" rotating words");
    schedule();
  };
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(reel);
  quietMotion.addEventListener("change",schedule);
  document.addEventListener("visibilitychange",schedule);
  schedule();
}



// Isolate sample helpers from the global workspace and room event handlers.
(()=>{
  const field=document.querySelector(".sampleField");
  const [reset,tidy]=document.querySelectorAll(".sampleTools button");
  const status=document.querySelector(".sampleStatus");
  const tiles=[...field.children];
  const originals=[
    {name:"Lake Como",image:tiles[0].querySelector("svg").cloneNode(true)},
    {name:"Packing list",text:"☑ Camera\n☑ Boots\n☐ Snacks"},
    {name:"Milano to Como ticket",image:tiles[2].querySelector("svg").cloneNode(true)}
  ];
  const data=originals.map(o=>({...o}));
  const initial=[[3,7],[35,26],[67,5]];
  let layer=1,drag,previous;
  const coords=t=>[parseFloat(t.style.left),parseFloat(t.style.top)];
  function place(tile,x,y){
    tile.style.left=Math.max(0,Math.min(71,x))+"%";
    tile.style.top=Math.max(0,Math.min(31,y))+"%";
    tile.style.setProperty("--tilt","0deg");
  }
  function moved(){
    previous=null;
    tidy.lastChild.textContent="Tidy";
    reset.disabled=false;
  }
  function arrange(aligned){
    if(drag)return;
    const visible=aligned?tiles.filter(t=>!t.hidden):tiles;
    const horizontal=spatialRanks(visible,t=>coords(t)[0]);
    const vertical=spatialRanks(visible,t=>coords(t)[1]);
    const maxY=Math.max(...vertical.values());
    const order=[...visible].sort((a,b)=>horizontal.get(a)-horizontal.get(b)||vertical.get(a)-vertical.get(b));
    for(const tile of visible){
      const x=order.indexOf(tile),y=vertical.get(tile);
      if(aligned){
        place(tile,35.5+(x-(visible.length-1)/2)*33.5,15.5);
      }else{
        const left=3+x*32;
        const top=maxY?[5,7,26][Math.round(y*2/maxY)]:15.5;
        place(tile,left,top);
        tile.style.zIndex="";tile.classList.remove("sampleSelected");
      }
    }
    reset.disabled=!aligned;
    tidy.lastChild.textContent=aligned?"Undo Tidy":"Tidy";
    status.textContent=aligned?"Tiles aligned from left to right":"Example content restored in your layout";
  }
  function taskLines(parent,item,tile){
    item.text.split("\n").forEach((line,index)=>{
      if(!/^[☑☐] /.test(line)){el(parent,"span",line||"\u00a0");return}
      const task=btn(line.slice(2),()=>{
        const lines=item.text.split("\n");
        const checked=lines[index][0]==="☐";
        lines[index]=(checked?"☑":"☐")+lines[index].slice(1);
        item.text=lines.join("\n");
        task.setAttribute("aria-checked",String(checked));
        reset.disabled=false;
        if(panel.contains(task))renderSampleTile(tile);
      },false,parent);
      task.setAttribute("role","checkbox");
      task.setAttribute("aria-label",line.slice(2)||"Untitled task");
      task.setAttribute("aria-checked",String(line[0]==="☑"));
      task.className="noteTask";
    });
  }
  function renderSampleTile(tile){
    const item=data[tiles.indexOf(tile)];
    tile.replaceChildren();
    tile.setAttribute("aria-label",item.name+". Drag or use arrow keys. Press Enter to open.");
    const menu=btn("•••",()=>openExample(tile,"actions"),false,tile);
    menu.className="exampleMenu";
    menu.setAttribute("aria-label","Actions for "+item.name);
    tile.title=item.name;
    const content=el(tile,"div");
    content.className="exampleBody";
    if(item.image)content.append(item.image);
    else taskLines(content,item,tile);
    tile.hidden=!!item.removed;
    tidy.disabled=tiles.filter(t=>!t.hidden).length<2;
  }
  function openExample(tile,mode="open"){
    const item=data[tiles.indexOf(tile)];
    const out=sheet(mode==="edit"?"Edit note":mode==="rename"?"Rename tile":item.name);
    out.className="samplePanel";
    el(out,"small","Sample Board · Changes stay in this example.");
    if(mode==="edit"||mode==="rename"){
      const rename=mode==="rename";
      const input=el(out,rename?"input":"textarea");
      if(rename){input.value=item.name;input.setAttribute("aria-label","Tile name")}
      input.maxLength=rename?60:2000;
      if(!rename){
        input.value=item.text;
        input.setAttribute("aria-label","Edit sample note");
        listTools(input);
      }
      const save=btn("Done",()=>{
        if(rename&&!input.value.trim())return input.focus();
        if(rename)item.name=input.value.trim();
        else item.text=input.value;
        renderSampleTile(tile);reset.disabled=false;panel.close();tile.focus({preventScroll:true});
      },true);
      input.addEventListener("keydown",e=>{
        if(!e.isComposing&&e.key==="Enter"&&(rename||e.ctrlKey||e.metaKey)){e.preventDefault();save.click()}
      });
      btn("Cancel",()=>panel.close());
      input.focus();if(rename)input.select();
      return;
    }
    const saveExample=()=>{
      if(!item.image)return download(item);
      const svg=item.image.cloneNode(true);
      svg.setAttribute("width","750");svg.setAttribute("height","850");
      saveAs(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"}),filename({name:item.name,file:{name:"image.svg"}}));
    };
    if(mode==="actions"){
      panel.classList.add("tileActions");
      const view=el(out,"div"),organize=el(out,"div"),remove=el(out,"div");
      for(const group of [view,organize,remove])group.className="tileActionGroup";
      btn("Open",()=>openExample(tile),false,view);
      if(!item.image)btn("Edit",()=>openExample(tile,"edit"),false,view);
      btn("Rename",()=>openExample(tile,"rename"),false,organize);
      btn("Bring to front",()=>{tile.style.zIndex=++layer;panel.close();reset.disabled=false},false,organize);
      if(!item.image)btn("Copy",()=>{panel.close();copy(item.text)},false,organize);
      btn("Download",saveExample,false,organize);
      btn("Delete",()=>{
        item.removed=true;renderSampleTile(tile);moved();panel.close();
        status.textContent="Tile removed. Reset restores the sample.";
        reset.focus({preventScroll:true});
      },false,remove).className="tileDelete";
      popup(tile.querySelector(".exampleMenu").getBoundingClientRect());
      return;
    }
    if(mode==="open"){
      if(item.image){
        const art=item.image.cloneNode(true);
        art.querySelectorAll("[id]").forEach(n=>n.id+="Preview");
        art.querySelectorAll("[fill],[href]").forEach(n=>{
          for(const key of ["fill","href"])if(n.getAttribute(key)?.includes("#como"))
            n.setAttribute(key,n.getAttribute(key).replace(/#como\w+/,match=>match+"Preview"));
        });
        art.classList.add("examplePhoto");out.append(art);
      }else{
        const body=el(out,"div");body.className="noteLines";
        taskLines(body,item,tile);
      }
    }
    if(!item.image){
      btn("Edit",()=>openExample(tile,"edit"),mode==="open");
      btn("Copy text",()=>copy(item.text));
    }
    btn("Rename",()=>openExample(tile,"rename"));
    btn("Download",saveExample);
  }
  tiles.forEach((tile,k)=>{place(tile,...initial[k]);renderSampleTile(tile)});
  field.tabIndex=0;
  field.setAttribute("aria-keyshortcuts","Control+A Meta+A Backspace Delete");
  field.addEventListener("keydown",e=>{
    if(drag||panel.open||e.isComposing||e.altKey||e.target.closest("input,textarea,[contenteditable]"))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="a"){
      e.preventDefault();
      for(const t of tiles)t.classList.toggle("sampleSelected",!t.hidden);
      status.textContent=tiles.filter(t=>!t.hidden).length+" selected · Backspace to remove";
    }else if(e.key==="Escape"){
      for(const t of tiles)t.classList.remove("sampleSelected");
      status.textContent="";
    }else if(["Backspace","Delete"].includes(e.key)){
      const selected=tiles.filter(t=>!t.hidden&&t.classList.contains("sampleSelected"));
      if(!selected.length&&tiles.includes(e.target))selected.push(e.target);
      if(!selected.length)return;
      e.preventDefault();
      for(const t of selected){
        data[tiles.indexOf(t)].removed=true;
        t.classList.remove("sampleSelected");
        renderSampleTile(t);
      }
      moved();field.focus({preventScroll:true});
      status.textContent="Removed "+selected.length+" · Reset restores the sample.";
    }
  });
  field.onpointerdown=e=>{if(e.target===field)tiles.forEach(t=>t.classList.remove("sampleSelected"))};
  reset.onclick=()=>{
    if(drag)return;
    previous=null;
    tiles.forEach((t,k)=>{data[k]={...originals[k]};renderSampleTile(t)});
    arrange(false);
  };
  tidy.onclick=()=>{
    if(drag)return;
    if(!previous){previous=tiles.map(coords);arrange(true);return}
    tiles.forEach((t,k)=>place(t,...previous[k]));
    moved();
    status.textContent="Previous arrangement restored";
  };
  for(const tile of tiles){
    const open=()=>openExample(tile);
    tile.oncontextmenu=e=>{e.preventDefault();if(!drag?.moving)openExample(tile,"actions")};
    tile.onclick=e=>{if(e.detail===1&&!e.target.closest("button")){if(e.ctrlKey||e.metaKey||e.shiftKey)tile.classList.toggle("sampleSelected");else for(const t of tiles)t.classList.toggle("sampleSelected",t===tile)}};
    tile.ondblclick=e=>{
      if(!e.target.closest("button"))openExample(tile,data[tiles.indexOf(tile)].image?"open":"edit");
    };
    tile.addEventListener("pointerdown",e=>{
      if(drag||e.button!==0||e.target.closest("button"))return;
      tile.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,origin:coords(tile)};
      tile.style.zIndex=++layer;
    });
    tile.addEventListener("pointermove",e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
      if(!drag.moving&&Math.hypot(dx,dy)<5)return;
      drag.moving=true;
      tile.classList.add("dragging");
      place(tile,drag.origin[0]+dx*100/field.clientWidth,drag.origin[1]+dy*100/field.clientHeight);
      moved();
    });
    tile.addEventListener("pointerup",e=>{
      if(drag?.id===e.pointerId&&!drag.moving&&e.pointerType==="touch")open();
    });
    tile.addEventListener("lostpointercapture",e=>{
      if(drag?.id===e.pointerId){drag=null;tile.classList.remove("dragging")}
    });
    tile.addEventListener("keydown",e=>{
      if(e.target!==tile||drag||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==="Enter"||e.key===" "){e.preventDefault();open();return}
      const delta={ArrowRight:[4,0],ArrowLeft:[-4,0],ArrowDown:[0,6],ArrowUp:[0,-6]}[e.key];
      if(!delta)return;
      e.preventDefault();e.stopPropagation();
      tile.style.zIndex=++layer;
      place(tile,coords(tile)[0]+delta[0],coords(tile)[1]+delta[1]);
      moved();
    });
  }
})();

{
  const back=document.getElementById("returnTop");
  let scrolling;
  back.onclick=()=>{
    scrolling?.abort();
    const controller=scrolling=new AbortController();
    const start=scrollY, began=performance.now();
    home.querySelector(".brand").focus({preventScroll:true});
    for(const event of ["wheel","touchstart","pointerdown","keydown"])
      window.addEventListener(event,()=>controller.abort(),{passive:true,signal:controller.signal});
    function rise(now){
      if(controller.signal.aborted)return;
      const progress=quietMotion.matches || home.hidden ? 1 : Math.max(0,Math.min(1,(now-began)/620));
      window.scrollTo(0,Math.round(start*(1-progress)**3));
      if(progress<1)requestAnimationFrame(rise);
      else controller.abort();
    }
    requestAnimationFrame(rise);
  };
  const reveal=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      reveal.unobserve(entry.target);
      if(!quietMotion.matches)entry.target.classList.add("storyEntered");
    }
  },{rootMargin:"0px 0px -4% 0px"});
  home.querySelectorAll("main > section:not(.hero)").forEach(section=>reveal.observe(section));
}
