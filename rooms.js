let ws,
  state,
  version = 0,
  reconnecting = false,
  peers = new Map();
const post = (m) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(m));
};
function heroName() {
  const pick = (s) => {
    const parts = s.split(" ");
    return parts[crypto.getRandomValues(new Uint32Array(1))[0] % parts.length];
  };
  return (
    pick(
      "Nova Ion Solar Lunar Astro Prism Quantum Neon Cosmic Orion Echo Hyper Aurora Vector Zenith Stellar Shadow Comet Plasma Photon",
    ) +
    " " +
    pick(
      "Falcon Titan Strider Viper Ranger Knight Warden Fox Phoenix Sentinel Voyager Lynx Guardian Specter Hawk Cyclone Comet Wolf Archer Blade",
    ) +
    " " +
    crypto.randomUUID().slice(0, 4).toUpperCase()
  );
}
let alias = heroName();
const personPalette = ["#111111","#47505e","#804729","#ba490c","#bd2532","#b32670","#7545d3","#2765c4","#007782","#08775e",
  "#ffffff","#cbd0d7","#d2a181","#ffac55","#ff8386","#ffa5d2","#c3a1ff","#8cbaff","#66dce3","#7edca1"];
const personColorNames = ["Monochrome","Gray","Brown","Orange","Red","Pink","Purple","Blue","Aqua","Green"];
function colorFamily(color) {
  return personPalette.indexOf(color.toLowerCase()) % 10;
}
function adaptiveColor(index, reverse=false) {
  const dark=personPalette[index], light=personPalette[index+10];
  return reverse ? `light-dark(${light}, ${dark})` : `light-dark(${dark}, ${light})`;
}
function styleEditBadge(button,color) {
  const index=colorFamily(color);
  button.style.setProperty("--badge",adaptiveColor(index<0?6:index,true));
  button.style.setProperty("--badge-ink","light-dark(#16121c, white)");
}
function profileSwatches(out,selected,choose) {
  const palette=el(out,"div");
  palette.className="personSwatches";
  palette.setAttribute("role","group");
  palette.setAttribute("aria-label","Profile color");
  personColorNames.forEach((name,index)=>{
    const b=btn("",()=>{
      choose(personPalette[index],index);
      for(const other of palette.children)other.setAttribute("aria-pressed",other===b);
    },false,palette);
    b.title=name;
    b.setAttribute("aria-label",name);
    b.style.setProperty("--swatch",adaptiveColor(index));
    b.setAttribute("aria-pressed",index===colorFamily(selected));
  });
}
function managesSpace(){return !!state?.resume || state?.roles?.[state?.id]==="Owner"}
function managesPerson(id){
  return managesSpace() && id!==state.id && id!==state.users[0] && (state.resume || state.roles[id]!=="Owner");
}
function roleChoices(role){
  return role==="Transfer"?["Transfer"]:state.resume?["View","Comment","Edit","Owner"]:["View","Comment","Edit"];
}
function accessLabel(role) {
  return ({ Owner:"Owner", Host:"Owner", Transfer:"Transfer only", Edit:"Editor", Comment:"Commenter", View:"Viewer" })[role] || "Editor";
}
let chosenPresenceColor = "";
try {
  alias = localStorage.getItem("portal-alias") || alias;
  const color = localStorage.getItem("portal-person-color") || "";
  if (/^#[0-9a-f]{6}$/i.test(color)) chosenPresenceColor = color;
} catch {}

const presenceDock = el(board, "button");
presenceDock.id = "presenceDock";
presenceDock.hidden = true;
presenceDock.setAttribute("aria-label", "People in this space");
const homeProfile=el(document.querySelector("#home header"),"button");
homeProfile.id="homeProfile";
homeProfile.setAttribute("aria-label","Your profile");
document.querySelector("#home .theme").before(homeProfile);
const boardProfile=el(board,"button");
boardProfile.id="boardProfile";
boardProfile.setAttribute("aria-label","Your profile");
const peopleStack=el(board,"div");
peopleStack.id="peopleStack";
peopleStack.setAttribute("role","group");
peopleStack.setAttribute("aria-label","Space participants");
const chatShortcut=btn("Chat",()=>spaceChat.open(),false,peopleStack);
chatShortcut.title="Space chat · C";
chatShortcut.setAttribute("aria-keyshortcuts","C");
chatShortcut.setAttribute("aria-haspopup","dialog");
chatShortcut.id="chatShortcut";
peopleStack.prepend(boardProfile,presenceDock);
boardTheme.before(peopleStack);
homeProfile.onclick=boardProfile.onclick=userMenu;
presenceDock.onclick=()=>{
  if(state?.users?.length)presencePanel();
  else profilePanel(()=>panel.close());
};
const departing=new Map();
let presenceSignature = "", activityAt = Date.now(), presenceSentAt = 0, lastPresence = "";
function personAvatar(id, color, status) {
  const node = document.createElement("span");
  node.className = "personAvatar";
  const family=colorFamily(color);
  node.style.setProperty("--person-color", family<0 ? color : adaptiveColor(family));
  const rgb = color.match(/[0-9a-f]{2}/gi)?.map(v => parseInt(v, 16) / 255) || [0.46,0.27,0.83];
  const lum = rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((n,v,i) => n + v * [.2126,.7152,.0722][i], 0);
  node.style.setProperty("--person-ink", family>=0 ? "light-dark(white, #16121c)" : lum > .179 ? "#16121c" : "#fff");
  const label=id==="you" || id===state?.id ? alias : device(id);
  const initials=label.trim().split(/\s+/u).slice(0,2)
    .map(word=>Array.from(word)[0]).join("").toUpperCase();
  node.textContent=Array.from(initials).slice(0,2).join("")||"•";
  if(status){
    node.append(document.createElement("i"));
    node.dataset.status = status;
  }
  node.title = status ? label+" · "+status : label;
  node.setAttribute("aria-hidden", "true");
  return node;
}
function personStatus(id) {
  if (reconnecting) return "Disconnected";
  if (id === state?.id) return document.hidden || Date.now() - activityAt >= 60000 ? "Idle" : "Active";
  const p = peers.get(id);
  if (p?.dc?.readyState === "open" && p.live) return state?.presence?.[id] || "Active";
  if (p?.dc?.readyState === "closed" || ["failed","disconnected","closed"].includes(p?.pc?.connectionState))
    return "Disconnected";
  return "Connecting";
}
function statusBadge(id, status = personStatus(id)) {
  const badge = document.createElement("span");
  badge.className = "personStatus";
  badge.dataset.status = status;
  badge.textContent = status;
  return badge;
}
function personColor(id) {
  return state?.colors?.[id] || personPalette[Math.max(0, state?.users?.indexOf(id) || 0) % personPalette.length];
}
function renderPresence() {
  const users=state?.users || [];
  const others=users.filter(id=>id!==state.id);
  for(const [id,avatar] of departing){
    if(!users.includes(id))others.splice(Number(avatar.dataset.slot),0,id);
  }
  presenceDock.hidden=!others.length;
  const hasBoardPeer=users.some(id=>id!==state.id&&boardPeer(id));
  chatShortcut.hidden=!!state && (!boardPeer(state.id)||(!hasBoardPeer&&(!!state.transferOnly||users.length>1)));
  peopleStack.classList.toggle("together",!!others.length);
  const color=state?.id ? personColor(state.id) : chosenPresenceColor || personPalette[6];
  const status=document.hidden || Date.now()-activityAt>=60000?"Idle":"Active";
  const localKey=JSON.stringify([alias,color,others.length?status:null]);
  if(homeProfile.dataset.key!==localKey){
    homeProfile.dataset.key=localKey;
    homeProfile.title=alias+" · Edit profile";
    homeProfile.replaceChildren(personAvatar("you",color));
    boardProfile.title=alias+" · Your profile";
    boardProfile.replaceChildren(personAvatar("you",color,others.length?status:null));
  }

  const statuses = users.map(personStatus);
  const signature = JSON.stringify([users, others, state?.id, localKey, state?.names, state?.colors, state?.roles, statuses]);
  if (signature === presenceSignature) return;
  presenceSignature = signature;
  presenceDock.replaceChildren();
  for(const id of others.slice(0,3)){
    const avatar=departing.get(id) || personAvatar(id,personColor(id),personStatus(id));
    avatar.dataset.peer=id;
    if(!departing.has(id))avatar.title=device(id)+" · "+accessLabel(state.roles[id])+" · People";
    presenceDock.append(avatar);
  }
  if (others.length > 3) el(presenceDock,"span","+"+(others.length-3)).className="peopleExtra peopleDesktop";
  if (others.length > 2) el(presenceDock,"span","+"+(others.length-2)).className="peopleExtra peopleMobile";
  presenceDock.title=users.length+" people · View people";
  if (panel.open && heading.textContent === "People") {
    for (const row of bodyPanel.querySelectorAll("[data-person]")) {
      const id = row.dataset.person;
      if (!users.includes(id)) { presencePanel(); return; }
      const status = row.querySelector(".personStatus");
      if (status) { status.textContent = personStatus(id); status.dataset.status = personStatus(id); }
      const avatar = row.querySelector(".personAvatar");
      if (avatar) avatar.replaceWith(personAvatar(id, personColor(id), personStatus(id)));
      const name = row.querySelector(".personName");
        const tag = row.querySelector(".roleTag");
        if (tag) tag.textContent = id === users[0] ? "Owner" : accessLabel(state.roles?.[id]);
      if (name) name.textContent = device(id) + (id === state.id ? " · You" : "");
    }
    if (bodyPanel.querySelectorAll("[data-person]").length !== users.length) presencePanel();
  }
}
let sharePointer = false, shareView=true, watched=null, lastFrame, framePoll, frameExpiry, initialFrame;
try{shareView=localStorage.getItem("portal-view-outline")!=="off"}catch{}
let priorCamera,frameCamera;
const viewFrame=el(surface,"div");
viewFrame.className="viewFrame";
viewFrame.hidden=true;
const closeFrame=el(board,"button");
closeFrame.id="closeFrame";closeFrame.hidden=true;
closeFrame.onclick=stopWatching;
const frameLabel=el(closeFrame,"span");
const frameCross=el(closeFrame,"b","×");
frameCross.setAttribute("aria-hidden","true");
function labelFrame(id){
  frameLabel.textContent=device(id)+" · "+accessLabel(state.roles[id]);
  closeFrame.title="Close view of "+device(id);
  closeFrame.setAttribute("aria-label",closeFrame.title);
  viewFrame.style.setProperty("--peer",personColor(id));
}
function stopWatching(){
  clearInterval(framePoll);clearTimeout(frameExpiry);
  watched=null;lastFrame=null;viewFrame.hidden=closeFrame.hidden=true;
  if(priorCamera && frameCamera && !overview && !listing &&
    z===frameCamera.z && ox===frameCamera.ox && oy===frameCamera.oy){
    ({z,ox,oy}=priorCamera);view();
  }
  priorCamera=frameCamera=null;
}
function updateViewFrame(){
  if(!lastFrame || !watched)return;
  viewFrame.hidden=listing;
  const [x,y,w,h]=lastFrame;
  const left=x*z+ox,top=y*z+oy;
  if(initialFrame && !overview && !listing){
    initialFrame=false;
    priorCamera={z,ox,oy};
    z=Math.min(z,(boardWidth()-48)/w,Math.max(48,innerHeight-280)/h);
    ox=boardWidth()/2-(x+w/2)*z;oy=innerHeight/2-(y+h/2)*z;
    frameCamera={z,ox,oy};view();return;
  }
  Object.assign(viewFrame.style,{left:left+"px",top:top+"px",width:w*z+"px",height:h*z+"px"});
}
function watchView(id){
  panel.close();
  if(watched===id)return stopWatching();
  stopWatching();
  if(!boardPeer(id) || !peers.get(id)?.live)return say("View unavailable");
  if(listing){listing=false;paint()}
  watched=id;initialFrame=true;
  labelFrame(id);closeFrame.hidden=false;
  const ask=()=>{
    const peer=peers.get(id);
    if(!boardPeer(id)||!peer)return stopWatching();
    if(peer.dc?.readyState!=="open")return;
    if(!document.hidden && peer.dc.bufferedAmount<32768)
      try{peer.dc.send(JSON.stringify({viewRequest:true}))}catch{stopWatching()}
  };
  framePoll=setInterval(ask,400);
  frameExpiry=setTimeout(()=>{stopWatching();say("View unavailable")},10000);
  ask();
}
function viewMessage(p,id,m){
  if(!boardPeer(id)||peers.get(id)!==p||!p.live)return;
  if(m.viewRequest===true){
    const now=performance.now();
    if(now-(p.lastViewRequest??-Infinity)<250 || p.dc.bufferedAmount>32768)return;
    p.lastViewRequest=now;
    const bounds=shareView&&!board.hidden&&!listing&&!document.hidden&&!reconnecting ?
      [-ox/z,-oy/z,boardWidth()/z,innerHeight/z] : null;
    try{p.dc.send(JSON.stringify({viewBounds:bounds}))}catch{}
    return;
  }
  if(watched!==id)return;
  const frame=m.viewBounds;
  if(frame===null){stopWatching();say("This view is private or unavailable");return}
  if(!Array.isArray(frame)||frame.length!==4||!frame.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e7)||frame[2]<1||frame[3]<1)return;
  clearTimeout(frameExpiry);frameExpiry=setTimeout(stopWatching,5000);
  lastFrame=frame;updateViewFrame();
}
function hideCursor(p) {
  clearTimeout(p.cursorTimeout);
  p.cursorNode?.remove();
  p.cursorNode = null;
  p.cursorPosition = null;
}
function positionCursor(p) {
  if (!p.cursorNode) return;
  const [x,y] = p.cursorPosition;
  const left = x*z+ox, top = y*z+oy;
  p.cursorNode.hidden = listing || left<0 || top<0 || left>=boardWidth() || top>=innerHeight;
  p.cursorNode.style.transform = "translate("+left+"px,"+top+"px)";
  p.cursorNode.classList.toggle("flip", left > boardWidth() - 148);
}
function receiveCursor(p,id,xy) {
  if (!boardPeer(id) || !p.previews || peers.get(id)!==p) return;
  if (xy===null) return hideCursor(p);
  if (!Array.isArray(xy) || xy.length!==2 || !xy.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6)) return;
  if (!p.cursorNode) {
    const node=p.cursorNode=el(surface,"div");
    node.className="peerCursor";
    node.setAttribute("aria-hidden","true");
    el(node,"span",device(id));
  }
  p.cursorNode.style.setProperty("--pointer-color",personColor(id));
  p.cursorPosition=xy;
  positionCursor(p);
  clearTimeout(p.cursorTimeout);
  p.cursorTimeout=setTimeout(()=>hideCursor(p),2500);
}
function broadcastCursor(xy) {
  if (!sharePointer || reconnecting) return;
  const now=performance.now();
  for (const [id,p] of peers) {
    if (!boardPeer(id) || !p.previews || !p.live || p.dc?.readyState!=="open") continue;
    if (xy && (p.sending || p.dc.bufferedAmount>8192 || now-p.lastCursor<(p.relay?220:45))) continue;
    p.lastCursor=now;
    try { p.dc.send(JSON.stringify({cursor:xy})); } catch { /* Transient presence expires locally. */ }
  }
}
surface.addEventListener("pointermove", e=>{
  if (!sharePointer || !e.isPrimary || board.hidden || editing || listing || panel.open || document.hidden) return;
  broadcastCursor(point([e.clientX,e.clientY]).map(Math.round));
});
surface.addEventListener("pointerleave",()=>broadcastCursor(null));
document.addEventListener("visibilitychange",()=>{if(document.hidden) broadcastCursor(null)});
// Messages live only in this Space's open tab. No history replay or Board persistence.
const spaceChat = (() => {
  const entries = [];
  let sentTimes=[];
  let unread = 0, draft = "";
  const visible = () => panel.open && bodyPanel.classList.contains("spaceChat");
  function updateBadge() {
    chatShortcut.toggleAttribute("data-unread",unread>0);
    chatShortcut.textContent=unread?"Chat · "+unread:"Chat";
    chatShortcut.toggleAttribute("data-draft",!!draft);
    chatShortcut.title=draft?"Chat · Unsent draft · C":"Space chat · C";
    presenceDock.toggleAttribute("data-unread", unread > 0);
    presenceDock.setAttribute("aria-description", unread ? unread+" unread chat messages" : "");
  }
  function clear() {
    entries.length = unread = 0;
    sentTimes=[];
    draft = "";
    updateBadge();
    if (bodyPanel.classList.contains("spaceChat")) {
      panel.close();
      bodyPanel.replaceChildren();
      bodyPanel.className="";
    }
  }
  function canWrite(id) {
    return boardPeer(id) && (canRevise(id) || state.roles?.[id]==="Comment");
  }
  function paintRow(list,entry) {
    const row=el(list,"div");
    if(entry.mine) row.className="mine";
    el(row,"small",entry.name+" · "+entry.time);
    el(row,"p",entry.text);
    if(list.childElementCount>100)list.firstChild.remove();
  }
  function append(name,text,mine=false) {
    const entry={name,text,mine,time:new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})};
    entries.push(entry);
    if(entries.length>100)entries.shift();
    if(visible()){
      const list=bodyPanel.querySelector('[role="log"]');
      const end=list.scrollHeight-list.clientHeight-list.scrollTop<32;
      paintRow(list,entry);
      if(end || mine)list.scrollTop=list.scrollHeight;
      else bodyPanel.querySelector(".latestChat").hidden=false;
    }else if(!mine){
      unread=Math.min(100,unread+1);
      updateBadge();
      if(unread===1 && !panel.open)say("New message · Open Chat");
    }
  }
  function receive(p,id,text) {
    if(!p.chat || !boardPeer(state?.id) || !canWrite(id) || typeof text!=="string" || text.length>1000 || !text.trim())return;
    const now=performance.now();
    p.chatTimes=(p.chatTimes||[]).filter(t=>now-t<5000);
    if(p.chatTimes.length>=10)return;
    p.chatTimes.push(now);
    append(device(id),text.trim());
  }
  function open() {
    if(state&&!boardPeer(state.id))return;
    const connected=state?.users.some(id=>id!==state.id&&boardPeer(id));
    if(!connected&&!entries.length){
      const empty=sheet("Space chat");
      empty.className="chatWelcome";
      el(empty,"p","Chat with the people on this board. Messages stay in this session and clear when you leave.");
      if(!state||managesSpace())btn("Invite to this board",()=>sharing(),true,empty);
      if(!state)btn("Join with code",()=>joinRoom(),false,empty);
      return;
    }
    const out=sheet("Space chat");
    out.className="spaceChat";
    unread=0;
    updateBadge();
    const count=state.users.filter(id=>boardPeer(id)).length;
    el(out,"small",count+" board member"+(count===1?"":"s")+" · Viewers can read along. This tab keeps the last 100 messages until you leave.");
    const list=el(out,"section");
    list.setAttribute("role","log");
    list.setAttribute("aria-label","Space messages");
    list.tabIndex=0;
    entries.forEach(entry=>paintRow(list,entry));
    const latest=btn("New messages ↓",()=>{
      list.scrollTop=list.scrollHeight;
      latest.hidden=true;
      list.focus({preventScroll:true});
    });
    latest.className="latestChat";
    latest.hidden=true;
    list.onscroll=()=>{
      if(list.scrollHeight-list.clientHeight-list.scrollTop<32)latest.hidden=true;
    };
    if(!connected){
      el(out,"small","You’re the only board member here.");
      if(managesSpace())btn("Invite to this board",()=>sharing(),true,out);
    }else if(!canWrite(state.id))el(out,"p","View only · Ask the host for Comment access to reply.");
    else {
      const composer=el(out,"div");
      composer.className="chatComposer";
      const input=el(composer,"textarea");
      input.rows=1;
      input.setAttribute("aria-label","Message the Space");
      input.placeholder="Message the Space";
      input.maxLength=1000;
      input.value=draft;
      const status=el(out,"small");
      status.setAttribute("role","status");
      const send=btn("Send message",()=>{
        const text=input.value.trim();
        if(!text || !canWrite(state?.id))return;
        if(reconnecting || ws?.readyState!==1 || spaceExpired())return status.textContent="Disconnected. Your draft is still here.";
        const now=performance.now();
        sentTimes=sentTimes.filter(t=>now-t<5500);
        if(sentTimes.length>=10)return status.textContent="Wait a few seconds before sending another message.";
        const targets=state.users.filter(id=>id!==state.id && boardPeer(id));
        let count=0;
        for(const id of targets){
          const p=peers.get(id);
          if(!p?.chat || p.dc?.readyState!=="open" || p.dc.bufferedAmount>524288)continue;
          try{p.dc.send(JSON.stringify({chat:text}));count++}catch{}
        }
        if(!count)return status.textContent="No chat connections ready. Check People or retry shortly.";
        sentTimes.push(now);
        append("You",text,true);
        status.textContent="Queued for "+count+" of "+targets.length+" other Board members.";
        input.value=draft="";updateBadge();
        send.disabled=true;
        input.focus({preventScroll:true});
      },true);
      composer.append(send);
      send.title="Send message";
      send.insertAdjacentHTML("beforeend",glyph("Quick"));
      send.disabled=!draft.trim();
      input.oninput=()=>{draft=input.value;send.disabled=!draft.trim();status.textContent="";updateBadge()};
      const size=()=>{input.style.height="auto";input.style.height=Math.min(130,input.scrollHeight+2)+"px"};
      input.addEventListener("input",size);
      send.addEventListener("click",size);
      size();
      input.onkeydown=e=>{
        if(e.key==="Enter" && !e.shiftKey && !e.isComposing && !e.repeat){e.preventDefault();send.click()}
      };
    }
    list.scrollTop=list.scrollHeight;
    if(matchMedia("(pointer:fine)").matches)out.querySelector("textarea")?.focus({preventScroll:true});
  }
  function action(){
    if(boardPeer(state?.id) && !state.transferOnly)btn(unread?"Space chat · "+unread+" unread":"Space chat",open);
  }
  return {action,receive,clear,open,visible};
})();

function presencePanel() {
  if (!state?.users) return;
  const out = sheet("People");
  out.className = "peoplePanel";
  spaceChat.action();
  if (boardPeer(state.id)) {
    const bounds=checkBox("Share my Board view outline",shareView);
    bounds.onchange=()=>{shareView=bounds.checked;try{localStorage.setItem("portal-view-outline",shareView?"on":"off")}catch{}};
    const toggle=checkBox("Show my pointer on the Board",sharePointer);
    toggle.onchange=()=>{
      if (!toggle.checked) broadcastCursor(null);
      sharePointer=toggle.checked && boardPeer(state?.id);
    };
  }
  for (const id of state.users) {
    const row = el(out, "div");
    row.className = "personRow";
    row.dataset.person = id;
    row.append(personAvatar(id, personColor(id), personStatus(id)));
    const name = btn(device(id) + (id === state.id ? " · You" : ""), () =>
      id === state.id ? profilePanel() : personDetails(id), false, row);
    name.className = "personName";
    if(id!==state.id && boardPeer(id))row.onclick=e=>{if(e.target.closest(".personAvatar"))watchView(id)};
    if (id === state.id) {
      const edit = btn("", () => profilePanel(), false, row);
      edit.className = "personEdit";
      styleEditBadge(edit,personColor(id));
      edit.title = "Edit your profile";
      edit.setAttribute("aria-label", edit.title);
      edit.innerHTML = glyph("Pencil");
    }
    name.title = device(id);
    el(row, "span", state.users[0] === id ? "Owner" : accessLabel(state.roles?.[id])).className = "roleTag";
    row.append(statusBadge(id));
  }
}
function userMenu(){
  const out=sheet("You");
  out.className="spaceSettings";
  const row=el(out,"div");
  row.className="userIdentity";
  const avatar=el(row,"div");
  avatar.className="editableAvatar";
  const color=state?.id ? personColor(state.id) : chosenPresenceColor||personPalette[6];
  avatar.append(personAvatar("you",color));
  const label=el(row,"div");
  el(label,"strong",state?.users ? device(state.id) : alias);
  el(label,"small",state?.users ? (state.id===state.users[0]?"Owner":accessLabel(state.roles?.[state.id]))+" · "+boardTitle.value : "Local profile");

  btn("Settings",portalSettings);
  btn("Dashboard",dashboard);
  if(state?.users)btn("People",presencePanel);
  spaceChat.action();
  icons(out);
  const pencil=btn("",()=>profilePanel(userMenu),false,avatar);
  styleEditBadge(pencil,color);
  pencil.title="Edit profile";
  pencil.setAttribute("aria-label",pencil.title);
  pencil.innerHTML=glyph("Pencil");
}
function displaySettings(back=settingsPanel){
  const out=sheet("Display");
  out.className="profilePanel";
  el(out,"h3","Appearance");
  const modes=el(out,"div");modes.className="modeOptions";
  for(const value of ["light","dark","system"]){
    const button=btn(value[0].toUpperCase()+value.slice(1),()=>{
      setAppearance(value);
      for(const other of modes.children)other.setAttribute("aria-pressed",other===button);
    },false,modes);
    button.setAttribute("aria-pressed",mode===value);
  }
  const heading=el(out,"h3","Profile and theme");
  const selected=el(heading,"span",personColorNames[colorFamily(chosenPresenceColor)] || "Portal");
  selected.setAttribute("aria-live","polite");
  profileSwatches(out,chosenPresenceColor,(color,index)=>{
      selected.textContent=personColorNames[index];
      chosenPresenceColor=color;
      applyProfileColor(color);
      setAppearance(mode,false);
      try{localStorage.setItem("portal-person-color",color)}catch{}
      if(state?.users)post({alias,color});
      renderPresence();
  });
  btn("Done",back,true);
}
function profilePanel(returnTo = presencePanel) {
  const out = sheet("Your profile");
  out.className = "profilePanel";
  let color = state?.id ? personColor(state.id) : chosenPresenceColor || personPalette[6];
  const preview = el(out, "div"); preview.className = "profilePreview";
  preview.append(personAvatar(state?.id || "you", color));
  const name = field("Username", alias);
  name.maxLength = 32;
  el(out,"h3","Profile color");
  profileSwatches(out,color,c=>{
    color=c;
    preview.replaceChildren(personAvatar(state?.id || "you",color));
  });
  const controls=el(out,"div");
  controls.className="profileControls";
  btn("Save profile", () => {
    alias = name.value.trim() || alias;
    chosenPresenceColor = color;
    applyProfileColor(color);
    setAppearance(mode,false);
    try {
      localStorage.setItem("portal-alias", alias);
      localStorage.setItem("portal-person-color", color);
    } catch {}
    if (state?.users) post({alias, color});
    renderPresence();
    returnTo?.();
    say("Profile saved");
  }, true, controls);
  btn("Cancel", () => returnTo ? returnTo() : panel.close(),false,controls);
}
function personDetails(id) {
  if (!state?.users?.includes(id)) return presencePanel();
  const out = sheet("Person details");
  out.className = "peoplePanel";
  const row = el(out, "div"); row.className = "personRow";
  row.append(personAvatar(id, personColor(id), personStatus(id)));
  el(row, "b", device(id));
  row.append(statusBadge(id));
  const role = state.roles?.[id] || "View";
  if(boardPeer(id))btn(watched===id?"Hide view":"Show view",()=>watchView(id));
  if (!managesPerson(id)) {
    el(out,"p","Access · "+accessLabel(role));
    btn("Back to people", presencePanel);
    return;
  }
  el(out, "h3", "Access");
  const pick = el(out, "select");
  pick.setAttribute("aria-label", "Access for " + device(id));
  for (const r of roleChoices(role)) el(pick, "option", r);
  pick.value = role;
  btn("Save access", () => {
    post({access:{[id]:pick.value}});
    presencePanel(); say("Access update requested");
  }, true);
  btn("Remove from space", () => {
    sheet("Remove " + device(id) + "?");
    el(bodyPanel, "p", "They will lose access to this space.");
    const remove = btn("Remove", () => {
      post({access:{[id]:"Remove"}});
      panel.close(); say("Removal requested");
    }, true);
    remove.classList.add("dangerAction");
    btn("Cancel", () => personDetails(id));
  });
  btn("Back to people", presencePanel);
}
function updatePresence() {
  renderPresence();
  if (!state?.users) return;
  const now = Date.now(), status = document.hidden || now - activityAt >= 60000 ? "Idle" : "Active";
  if (status !== lastPresence || (status === "Active" && now - presenceSentAt >= 20000)) {
    lastPresence = status;
    presenceSentAt = now;
    post({presence: status});
  }
}
for (const event of ["pointerdown", "pointermove", "keydown", "touchstart"])
  window.addEventListener(event, () => {
    if (Date.now() - activityAt > 1000) activityAt = Date.now();
    if (lastPresence === "Idle" || boardProfile.firstChild?.dataset.status==="Idle") updatePresence();
  }, {passive: true});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) activityAt = Date.now();
  updatePresence();
});
setInterval(updatePresence, 10000);
function nameControl(back = sharing, joining = false) {
  const button = btn("", () => profilePanel(back));
  button.className = "profileLink";
  button.title = "Edit your profile";
  button.append(personAvatar(state?.id || "you", chosenPresenceColor || (state?.id ? personColor(state.id) : personPalette[6])));
  el(button, "strong", alias);
  el(button, "span", joining ? "Guest" : state?.resume ? "Owner" : accessLabel(state?.roles?.[state?.id])).className = "roleTag";
}
function device(id) {
  const label=x=>state?.names?.[x] || (x===state?.users?.[0]?"Host ":"Guest ")+x.slice(0,5);
  const name=label(id);
  const key=text=>text.normalize("NFKC").replace(/\s+/g," ").trim().toLowerCase();
  const others=state?.users?.filter(x=>x!==id && key(label(x))===key(name)) || [];
  if(!others.length)return name;
  // A short, session-local suffix lets each person confirm their label in People.
  let length=4;
  while(length<id.length && others.some(x=>x.slice(0,length)===id.slice(0,length)))length++;
  return name+" · "+id.slice(0,length).toUpperCase();
}
// Gathering is local. Only admission can release the prepared offer.
let waitingOffer;
function warmConnection(id) {
  if (id && waitingOffer?.id === id) return;
  waitingOffer?.pc.close();
  waitingOffer = null;
  if (!id || !window.RTCPeerConnection) return;
  try {
    const pc = new RTCPeerConnection({ iceServers: [] });
    waitingOffer = { pc, id, dc: pc.createDataChannel("portal") };
    pc.setLocalDescription().catch(() => {
      if (waitingOffer?.pc === pc) warmConnection(null);
    });
  } catch {
    warmConnection(null);
  }
}
const grants = new Map();
function admit(pending, history = [], transferOnly = false, admitRole="Edit") {
  if (!state?.applicantId || pending !== state.pending) return;
  if(state.transferOnly){transferOnly=true;history=[]}
  if(batch?.pairing && transferOnly)batch.expected=state.applicantId;
  grants.set(state.applicantId, new Set(history));
  const pc = waitingOffer?.pc;
  const offer =
    pc?.iceGatheringState === "complete" &&
    pc.localDescription?.sdp?.length < 24000
      ? pc.localDescription.toJSON()
      : undefined;
  post({ approve: pending, offer, transferOnly, admitRole });
}
let reconnectTimeout;
function spaceExpired(){
  return !!state?.end && state.end<=Date.now();
}
function reset(t) {
  const socket=ws;
  ws=null;
  socket?.close();
  clearTimeout(reconnectTimeout);
  stopWatching();departing.clear();
  sharePointer=false;
  if (batch?.running) batch.controller.abort();
  if(batch){delete batch.expected;delete batch.pairing}
  warmConnection(null);
  reconnecting = false;
  version++;
  spaceChat.clear();
  state = null;
  awaitingCopy=false;updatePickupStatus();
  document.body.classList.remove("readOnlySpace");
  lastPresence = "";
  grants.clear();
  sharedCopies.clear();
  plannedEnd = undefined;
  updateDoor();
  for (const [x, p] of peers) {
    p.reject?.();
    for(const finish of p.receipts.values())finish(false);
    hideCursor(p); clearPointer(p);
    clearIncoming(x);
    p.pc.close();
  }
  peers.clear();
  for (const i of items) refreshCaption(i);
  audience.textContent = "Private";
  document.querySelector(".right .primary").textContent = "Invite";
  renderPresence();
  if (
    panel.open &&
    ["Invite", "Join", "Sending", "Space timer", "Space closing soon"].includes(
      heading.textContent,
    )
  )
    panel.close();
  if(panel.open && heading.textContent==="Quick Send" && batch && !batch.running)quickSend();
  say(t + " Your board stays here.");
}
function pauseRoom() {
  if (reconnecting) return;
  if (batch?.running) batch.controller.abort();
  version++;
  reconnecting = true;
  audience.textContent = "Reconnecting";
  for (const [x, p] of peers) {
    p.reject?.();
    for(const finish of p.receipts.values())finish(false);
    hideCursor(p); clearPointer(p);
    clearIncoming(x);
    p.pc.close();
  }
  peers.clear();
  if (panel.open && heading.textContent === "Invite") panel.close();
  say("Space paused · reconnecting for up to 30 seconds");
  reconnectTimeout=setTimeout(() => {
    if (reconnecting) reset("Connection timed out.");
  }, 30000);
}
function connect(m) {
  ws?.close();
  const socket = (ws = new (window.PortalChannel || WebSocket)(
    location.origin.replace("http", "ws"),
  ));
  socket.onopen = () => {
    if (ws === socket)
      post({ ...m, alias, color: chosenPresenceColor || undefined, auto: true, compact: true, chat:true, previews: true, revisions:true, geometry: true, pipeline: true, fastRelay: true, instant: true });
  };
  socket.onclose = () => {
    if (ws !== socket) return;
    if (!state?.resume)
      return reset("Coordinator disconnected. Open Invite or Join to retry.");
    pauseRoom();
    setTimeout(() => {
      if (ws === socket && state?.resume) connect({ resume: state.resume });
    }, 1200);
  };
  socket.onmessage = async (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data);
    if (m.error) {
      const ended = !!state?.users;
      reset(m.error);
      if (ended && !panel.open && items.length)
        departure("Space closed", "Keep working", () => {});
      return;
    }
    if (m.from) {
      const p = peers.get(m.from);
      if (!p) return;
      if (m.box) {
        await p.dc.accept(m);
        return;
      }
      if (p.relay) return;
      try {
        await p.pc.setRemoteDescription(m.signal);
        if (m.signal.type === "offer") await negotiate(p, m.from);
      } catch {
        requestFallback(p, m.from);
      }
      return;
    }

    const approved = state?.words && m.users;
    const change = state?.users && m.users?.join() !== state.users.join();
    const extended = state?.end && (m.end === 0 || m.end > state.end);
    if(change && m.users && state.id===m.id){
      for(const id of state.users){
        if(id===state.id || m.users.includes(id))continue;
        const avatar=personAvatar(id,personColor(id),"Disconnected");
        avatar.classList.add("departing");
        avatar.dataset.slot=Math.min(1,state.users.filter(x=>x!==state.id).indexOf(id));
        departing.set(id,avatar);
        setTimeout(()=>{if(departing.get(id)===avatar){departing.delete(id);renderPresence()}},850);
        if(watched===id)stopWatching();
      }
    }
    const oldChatRole=state?.roles?.[state?.id];
    state = m;
    if(!boardPeer(m.id))spaceChat.clear();
    else if(panel.open && (spaceChat.visible()||bodyPanel.classList.contains("chatWelcome")) && (change||oldChatRole!==m.roles?.[m.id]))spaceChat.open();
    if(watched && m.users?.includes(watched))labelFrame(watched);
    if (m.applicantId && m.resume) warmConnection(m.applicantId);
    if (panel.open && heading.textContent === "Manage users" && change)
      manageUsers();
    if (extended) {
      if (heading.textContent === "Space closing soon") panel.close();
      say("Space extended");
    }
    if (!boardPeer(state.id)) {sharePointer=false;stopWatching()}
    for (const [id,p] of peers) if(!boardPeer(id)) hideCursor(p);
    if (m.paused) return pauseRoom();
    if (reconnecting) {
      clearTimeout(reconnectTimeout);
      reconnecting = false;
      say("Space restored");
    }
    if (m.words) {
      sharing();
      return;
    }
    if(approved && m.roles?.[m.id]==="Transfer"){
      awaitingCopy=true;
      updatePickupStatus();
    }
    if (change) {
      if (batch?.running) batch.controller.abort();
      bodyPanel.dataset.generation = "";
      version++;
      say("Board membership updated");
    }
    if (m.pending && !panel.open) sheet("Invite");
    else if (m.pending && heading.textContent!=="Invite") say("New request · open Invite");
    if (panel.open && (approved || heading.textContent === "Join"))
      panel.close();
    for (const [x, p] of peers)
      if (!m.users.includes(x)) {
        p.reject?.();
        for(const finish of p.receipts.values())finish(false);
        peers.delete(x);
        hideCursor(p); clearPointer(p);
        clearIncoming(x);
        p.pc.close();
      }
    for (const x of m.users)
      if (x !== m.id && !peers.has(x)) {
        const prepared =
          m.resume && m.prepared?.includes(x) && waitingOffer?.id === x
            ? waitingOffer
            : null;
        if (prepared) waitingOffer = null;
        const pc = prepared
            ? prepared.pc
            : window.RTCPeerConnection
              ? new RTCPeerConnection({ iceServers: [] })
              : { close() {}, connectionState: "new" },
          p = {
            pc,
            live: m.auto?.includes(x) ? new Map() : null,
            since: serial,
            chat: m.chat?.includes(x),
            previews: m.previews?.includes(x),
            compact: m.compact?.includes(x),
            revisions: m.revisions?.includes(x),
            geometry: m.geometry?.includes(x),
            pipeline: m.pipeline?.includes(x),
            fastRelay: m.fastRelay?.includes(x),
            instant: m.instant?.includes(x),
            inflight: new Set(),
            receipts: new Map(),
            incoming: new Map(),
            existing: grants.get(x) || new Set(),
            attempts: new Map(),
            session: crypto.randomUUID(),
          };
        peers.set(x, p);
        if (!pc.createDataChannel) {
          requestFallback(p, x);
          continue;
        }
        setTimeout(() => {
          if (p.dc?.readyState !== "open") requestFallback(p, x);
        }, 1500);
        pc.onconnectionstatechange = () => {
          if (peers.get(x) !== p) return;
          render();
          if (["failed", "disconnected"].includes(pc.connectionState))
            requestFallback(p, x);
        };
        if (prepared) bind(p, x, prepared.dc);
        else if (m.prepared?.includes(m.id) && x === m.users[0])
          pc.ondatachannel = (e) => bind(p, x, e.channel);
        else if (m.id < x) {
          bind(p, x, pc.createDataChannel("portal"));
          negotiate(p, x).catch(() => requestFallback(p, x));
        } else pc.ondatachannel = (e) => bind(p, x, e.channel);
      }
    if(batch?.pairing && !batch.id && (approved || (batch.expected && peers.has(batch.expected)))){
      delete batch.pairing;delete batch.expected;
      if(!panel.open || heading.textContent==="Invite")quickSend();
    }
    if (!m.applicantId) warmConnection(null);
    if (change || approved) for (const i of items) refreshCaption(i);
    for (const [id, p] of peers)
      if (m.via?.[id] && !p.relay) await useRelay(p, id);
    render();
  };
}
function joinRoom(value = "") {
  sheet("Join");
  bodyPanel.className = "joinPanel";
  nameControl(() => joinRoom(a.value), true);
  el(
    bodyPanel,
    "small",
    "Use the sender’s code. Check the matching phrase before approval.",
  );
  const a = field("Space code or link", value);
  a.dir="ltr";
  a.autocomplete = "one-time-code";
  const issue=el(bodyPanel,"small");
  issue.id="joinIssue";
  issue.setAttribute("role","alert");
  a.setAttribute("aria-describedby",issue.id);
  function explain(message,invalid=false){
    issue.textContent=message;
    a.setCustomValidity(invalid ? message : "");
    a.setAttribute("aria-invalid",String(invalid));
    if(message){
      a.focus();
      issue.scrollIntoView({block:"nearest"});
    }
  }
  a.enterKeyHint = "go";
  a.spellcheck = false;
  a.autocapitalize = "none";
  const submit = btn(
    "Request entry",
    () => {
      let v = a.value.trim();
      if (v.includes("#")) {
        const prefix=location.origin+"/#";
        v=v.startsWith(prefix) ? v.slice(prefix.length) : "";
      } else v=v.replace(/[\s-]/g, "");
      if (!/^\d{6}$/.test(v)) {
        explain("Use six digits or a link from this Portal address.",true);
        return;
      }
      if(submit.disabled)return;
      if(!navigator.onLine)return explain("You’re offline. Reconnect, then request entry again.");
      submit.disabled=true;
      switchRoom({ join: v });
    },
    true,
  );
  a.oninput = () => explain("");
  a.onkeydown = (e) => {
    if (!e.isComposing && e.key === "Enter") submit.click();
  };
  if (!window.PortalChannel) btn("Find local spaces", browseRooms);
  if (window.scanPortal) {
    const scan = btn("Scan QR code", () =>
      window.scanPortal(bodyPanel, a, submit, scan),
    );
    a.before(scan);
    const photo=btn("Open QR image",()=>{
      const input=document.createElement("input");
      input.type="file"; input.accept="image/png,image/jpeg,image/webp";
      input.onchange=async()=>{
        if (!input.files.length) return;
        try {
          const url=await window.readInviteImage(input.files[0]);
          if (!panel.open || !a.isConnected) return;
          a.value=url; a.setCustomValidity(""); submit.click();
        } catch { if(a.isConnected)explain("Choose a QR image from this Portal site.",true); }
      };
      input.click();
    });
    a.before(photo);
    if (!navigator.mediaDevices?.getUserMedia) scan.hidden=true;
  }
  a.focus();
}
function switchRoom(request) {
  const proceed = () => changeWorkspace(null, () => {
    sheet("Join");
    el(bodyPanel, "p", "Requesting entry… Keep this tab open. The host will need to approve your device.");
    connect(request);
  });
  if (state || items.length || past.length)
    departure("Switch spaces?", "Switch spaces", proceed,
      "Your current board will be saved on this device. The new space opens with its own board." +
      (state?.resume && state.users.length > 1 ? (state.users.slice(1).some(id=>["Owner","Edit","Comment","View"].includes(state.roles[id]))?" Ownership passes to the longest-standing member with the highest access.":" The Space will end for everyone.") : ""));
  else proceed();
}
let workspaceSwitching = false;
function disconnectSpace(end = false) {
  const socket = ws;
  ws = null;
  if (socket?.leave) void socket.leave(end);
  else if (socket) {
    if (socket.readyState === 1) socket.send(JSON.stringify(end ? {leave:true} : {depart:true}));
    socket.close();
  }
  if (socket || state) reset(end ? "Space ended." : "Left space.");
}
async function changeWorkspace(target = null, after = null, end = false) {
  if (workspaceSwitching) return;
  workspaceSwitching = true;
  if (editing) editing.blur();
  sheet("Switching boards");
  el(bodyPanel, "p", "Keeping your current board on this device…");
  try {
    const saved = await window.portalWorkspaces.switchTo(target);
    disconnectSpace(end);
    items = saved ? saved.items.map(i => {
      const {from, source, reference, liveKey, livePeer, sent, delivered, mask, ...rest} = i;
      return {...rest, restored: true};
    }) : [];
    if (saved) serial = Math.max(serial, saved.serial || 0, ...items.map(i => i.id));
    sel.clear();
    past = [];
    future = [];
    received.clear();
    latest.hidden=true;latest.onclick=null;latest.removeAttribute("aria-label");
    copiedFile = null;
    last = gesture = null;
    overview=!!saved?.overview;hintDismissed=false;
    listing = !!saved?.listing;
    compactView = !!saved?.compactView;
    sel = new Set(items.filter(i=>saved?.selected?.includes(i.id)).map(i=>i.id));
    boardTitle.value = saved?.title || "My Space";
    z = saved?.z > 0 ? saved.z : 1;
    ox = Number.isFinite(saved?.ox) ? saved.ox : 0;
    oy = Number.isFinite(saved?.oy) ? saved.oy : 0;
    setPaper(saved && Object.hasOwn(backgrounds, saved.paper) ? saved.paper : "Dots");
    enter();
    paint();
    panel.close();
    if (after) after();
    else say(saved ? "Saved board opened privately." : "New private board.");
  } catch {
    panel.close();
    say("Could not open that board. Your current space is unchanged.");
  } finally { workspaceSwitching = false; }
}
function openArchived(board) {
  const open=()=>changeWorkspace(board.id);
  if(state || items.length || past.length)
    departure("Open saved board?","Open board",open,"Your current board will be kept on this device before opening the saved board.");
  else open();
}
function organizeArchive(board) {
  const box=sheet("Organize Board");
  const title=field("Board name",board.title||"My Space");title.maxLength=48;
  const project=field("Project (optional)",board.project||"");project.maxLength=60;
  const pinned=checkBox("Pin to Dashboard",!!board.pinned);
  const save=btn("Save changes",async()=>{
    save.disabled=true;
    try {
      await portalWorkspaces.organize(board.id,{title:title.value.trim()||"My Space",project:project.value.trim(),pinned:pinned.checked});
      if(save.isConnected && panel.open)recentBoards();
    } catch {
      save.disabled=false;
      el(box,"p","Could not update this Board. Reopen Recent boards to try again.").setAttribute("role","alert");
    }
  },true);
  btn("Cancel",recentBoards);
  btn("Move to Trash",()=>archiveAction(board,"trash"));
}
async function archiveAction(board,action) {

  try {
    if(action==="purge") await portalWorkspaces.purge(board.id,board.trashed);
    else await portalWorkspaces.organize(board.id,{trashed:action==="trash"?Date.now():null});
    if(panel.open && ["Organize Board","Trash","Delete permanently?"].includes(heading.textContent))
      action==="purge"?showTrash():recentBoards();
    say(action==="restore"?"Board restored":action==="trash"?"Moved to Trash":"Board deleted");
  } catch {say("Board unavailable · reopen Recent boards")}
}
async function showTrash(){
  const out=sheet("Trash");out.className="dashboard";
  const list=el(out,"section");list.className="archives";
  const boards=await portalWorkspaces.list(true);
  if(!list.isConnected)return;
  el(list,"p",boards.length?"On this device until you restore or permanently delete them.":"Trash is empty.");
  for(const item of boards){
    const row=el(list,"div");row.className="trashRow";
    el(row,"strong",item.title||"My Space");
    el(row,"small",new Date(item.trashed).toLocaleString());
    btn("Restore",()=>archiveAction(item,"restore"),false,row);
    btn("Delete",()=>{
      const box=sheet("Delete permanently?");
      el(box,"p","Remove “"+item.title+"” and its contents from this device? This cannot be undone.");
      btn("Cancel",showTrash);
      btn("Delete permanently",()=>archiveAction(item,"purge"));
    },false,row);
  }
  btn("Recent boards",recentBoards);
}
async function recentBoards() {
  const out=sheet("Recent boards");out.className="dashboard";
  const query=field("Search Boards and projects");
  const list=el(out,"section");
  list.className="archives";
  const boards=await portalWorkspaces.list();
  if(!list.isConnected)return;
  boards.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
  function render(){
    list.replaceChildren();
    const matches=matchQuery(query.value);
    const groups=new Map();
    for(const item of boards){
      if(!matches([item.title,item.project].join(" ")))continue;
      const key=item.project||"On this device";
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(item);
    }
    for(const [group,entries] of groups){
      el(list,"h3",group);
      for(const item of entries){
        const row=el(list,"div");row.className="dashRow";
        const open=btn((item.pinned?"★ ":"")+(item.title||"My space")+" · "+item.count+" items",()=>openArchived(item),false,row);
        el(open,"small",new Date(item.savedAt).toLocaleString());
        const organize=btn("Organize",()=>organizeArchive(item),false,row);
        organize.setAttribute("aria-label","Organize "+item.title);
      }
    }
    if(!groups.size)el(list,"p",boards.length?"No matching Boards.":"Previous Boards appear here when you switch Spaces.");
  }
  query.oninput=render;render();btn("Trash",showTrash);btn("Dashboard",dashboard);
}
function roomInfo() {
  const out = sheet("Privacy settings");
  if (!state) {
    el(out, "p", "Private · Only you can see this board.");
    btn("Invite", sharing, true);
    return;
  }
  if (managesSpace()) {
    if (state.discovery) el(out, "b", "Visible as " + state.discovery.alias);
    el(
      out,
      "p",
      state.discovery
        ? "Public on this server · Approval required"
        : state.code
          ? "Requests open · Approval required"
          : "Locked · No new requests",
    );
    if (state.code) {
      btn("Lock", () => {
        post({ lock: true });
        panel.close();
      });
      if (!state.pending && !window.PortalChannel)
        btn(state.discovery ? "Hide space" : "Show locally", () => {
          post({ visible: !state.discovery });
          panel.close();
        });
    } else if (state.users.length < (state.capacity ?? 3))
      btn(
        "Unlock",
        () => {
          post({ invite: true });
          sharing();
        },
        true,
      );
  } else el(out, "p", "The host manages access.");
  btn("Manage users", manageUsers);
  btn("Settings", settingsPanel);
  const host = !!state.resume;

  if(host){
    const ids=state.users.slice(1);
    const next=["Owner","Edit","Comment","View"].map(role=>ids.find(id=>state.roles[id]===role)).find(Boolean);
    if(next)btn("Leave",()=>departure("Leave space?","Leave space",()=>changeWorkspace(),
      device(next)+" is next in line for ownership. Access level comes first, then join order. The current invitation will close."),false,out);
  }
  btn(
    host ? "End space" : "Leave",
    () =>
      departure(
        host ? "End space?" : "Leave space?",
        host ? "End for everyone" : "Leave space",
        () => changeWorkspace(null, null, host),
      ),
    false,
    out,
  );
}
function browseRooms() {
  const out = sheet("Local spaces");
  el(
    out,
    "p",
    "Only spaces made visible on this Portal server appear here. Hosts must approve every request.",
  );
  const list = el(out, "div");
  list.textContent = "Looking for spaces…";
  const socket = new (window.PortalChannel || WebSocket)(
    location.origin.replace("http", "ws"),
  );
  socket.onopen = () => socket.send(JSON.stringify({ browse: true }));
  socket.onmessage = (e) => {
    const { available } = JSON.parse(e.data);
    socket.close();
    list.replaceChildren();
    if (!available.length)
      list.textContent =
        "No spaces visible. Ask the host to choose Settings → Privacy → Show locally.";
    for (const entry of available)
      btn(
        "Request " + entry.alias,
        () => {
          switchRoom({ local: entry.id });
        },
        true,
        list,
      );
  };
  socket.onerror = () =>
    (list.textContent = "Could not reach this Portal server.");
  btn("Refresh", browseRooms);
  btn("Use a code", () => joinRoom());
}
function shareInvite(code) {
  navigator
    .share({
      title: "Join my Portal space",
      text: "Request access to my temporary space",
      url: location.origin + "/#" + code,
    })
    .catch((e) => {
      if (e.name !== "AbortError") copy(location.origin + "/#" + code);
    });
}

function render() {
  updateDoor();
  renderPresence();
  if (!canModifyBoard() && !document.body.classList.contains("readOnlySpace")) stopPen();
  document.body.classList.toggle("readOnlySpace", !canModifyBoard());
  hint.hidden = hintDismissed || !!items.length || !canModifyBoard();
  document.querySelector(".right .primary").textContent = state
    ? "Invite"
    : "Invite";
  if (reconnecting) return;
  audience.textContent = state?.words
    ? "Pending"
    : peers.size
      ? [...peers.values()].every(
          (p) =>
            p.live &&
            p.dc?.readyState === "open" &&
            (p.relay || p.pc.connectionState === "connected"),
        )
        ? "Live"
        : [...peers.values()].some(
              (p) =>
                ["disconnected", "failed", "closed"].includes(
                  p.pc.connectionState,
                ) || p.dc?.readyState === "closed",
            )
          ? "Offline"
          : [...peers.values()].some((p) => !p.live)
            ? "Paused"
            : "Connecting"
      : state?.pending
        ? "Request"
        : "Private";
  if (panel.open && heading.textContent === "Invite" && (!state?.pending || bodyPanel.dataset.kind!=="room" || bodyPanel.dataset.pending!==state.pending)) sharing();
  if (panel.open && heading.textContent==="Quick Send" && batch && !batch.running) quickSend();
}
function sharing() {
  if (reconnecting) {
    say("Space paused · reconnecting");
    return;
  }
  if (!state) {
    sheet("Invite");
    el(bodyPanel, "p", "Opening a temporary Space… Keep this tab open. Once the code appears, enter it on the other device.");
    connect({ create: true, transferOnly:!!batch?.pairing, end: plannedEnd });
    return;
  }
  const room = sheet("Invite");
  room.dataset.generation = version;
  room.dataset.kind = "room";
  room.dataset.pending=state.pending||"";
  if (state.words) {
    el(room, "h3", "◈ " + state.words);
    el(room,"p",state.transferOnly ? "Transfer only · No Board access. Host label: "+(state.sender || "Guest") : "The host chooses your Board access at approval.");
    el(room,"p","Compare the phrase with the host. A name alone cannot verify a device. Ask the host to approve this request.");
    btn("Cancel request", () => post({ leave: true }));
    return;
  }
  const { users, id, pending, code, qr, until, end } = state,
    host = managesSpace();

  nameControl();
  if(batch?.pairing && state.resume && state.code && !state.transferOnly){
    el(room,"p","This invitation has Board access options. Create a transfer-only code before continuing Quick Send.");
    btn("Create transfer code",()=>post({invite:true,transferOnly:true}),true);
    btn("Back to queue",()=>{batch.pairing=false;quickSend()});
    return;
  }
  el(
    room,
    "small",
    state.transferOnly ? "Transfer only · No Board access. On your other device, open Portal and choose Join with code." :
      "Board invitation · New items sync with Board members. Earlier items stay private unless included.",
  );
  if(state.transferOnly)el(room,"small","Members can see names and presence. Compare the phrase before approval.");
  if(state.transferOnly && batch?.rows.length)el(room,"strong",batch.rows.length+" queued · Choose the recipient after approval.");
  if (pending) {
    el(room, "b", state.applicant || "New device");
    el(room, "h3", "◈ " + pending);
    el(room, "p", "Compare with the other device before approving.");
    if(!state.transferOnly){
    const access=el(room,"label","Access");
    access.className="admitAccess";
    const role=el(access,"select");
    role.setAttribute("aria-label","Access on admission");
    for(const value of roleChoices())el(role,"option",value);
    role.value="Edit";
    const note=el(room,"small");
    role.onchange=()=>{note.textContent=({Owner:"Can edit, invite people and manage non-owners.",Edit:"Can add, change and remove Board items.",Comment:"Can view and comment on shared work.",View:"Can read and download shared work."})[role.value]};
    role.onchange();
    const history = items.filter(i => !i.direct && !i.receivedCopy && !i.from && i.id !== editing?.itemId);
    const label = el(room,"label");
    const include = el(label,"input");
    include.type = "checkbox";
    include.disabled = !history.length;
    label.append(" Include my earlier items (" + history.length + ")");
    const choices=new Map();
    if(history.length){
      const review=el(room,"details");
      review.className="historyReview";
      const summary=el(review,"summary","Review earlier items · 0 selected");
      const list=el(review,"section");
      function updateSelection(){
        const count=[...choices.values()].filter(box=>box.checked).length;
        include.checked=count===choices.size;
        include.indeterminate=count>0 && count<choices.size;
        summary.textContent="Review earlier items · "+count+" selected";
      }
      for(const item of history){
        const row=el(list,"label");
        const box=el(row,"input");
        box.type="checkbox";
        box.onchange=updateSelection;
        choices.set(item.id,box);
        const preview=item.file ? item.file.name : [item.name,item.text?.slice(0,80)].filter(Boolean).join(" · ");
        el(row,"bdi",preview || "Item "+item.id);
      }
      include.onchange=()=>{
        for(const box of choices.values())box.checked=include.checked;
        updateSelection();
      };
    }
    btn("Admit", () => {
      const selected=history.filter(i=>choices.get(i.id)?.checked && items.includes(i) &&
        !i.direct && !i.receivedCopy && !i.from && i.id!==editing?.itemId);
      admit(pending,selected.map(i=>i.id),false,role.value);
    }, true);
    }
    btn("Transfer only", () => admit(pending, [], true),!!state.transferOnly);
    btn("Decline", () => post({ lock: true }));
  } else if (code) {
    const reachable =
      qr &&
      location.protocol === "https:" &&
      !/^(localhost|127\.|\[::1\])/.test(location.hostname);
    if (qr) {
      const image = el(room, "img");
      image.src = qr;
      image.alt = reachable ? "Scan to request entry" : "Space PIN";
      if (!reachable)
        el(room, "small", "Preview links work only on this computer.");
    } else
      el(
        room,
        "small",
        "This computer only · QR requires a reachable HTTPS address.",
      );
    const link = location.origin + "/#" + code;
    const row=el(room,"div");
    row.className="copyrow";
    el(row,"strong",code.slice(0,3)+" "+code.slice(3)).id="invite";
    const codeButton=btn("",()=>copyInvitation(code,"Code copied"),false,row);
    codeButton.title="Copy code";
    codeButton.setAttribute("aria-label",codeButton.title);
    codeButton.innerHTML=glyph("Copy");
    const linkButton=btn("Copy invite link",()=>copyInvitation(link,"Invite link copied"),true,room);
    linkButton.classList.add("copyInviteLink");
    linkButton.insertAdjacentHTML("afterbegin",glyph("Copy"));
    const result=el(room,"small");
    result.setAttribute("role","status");
    result.hidden=true;
    async function copyInvitation(value,message){
      if(state?.code!==code || Date.now()>=until)return say("Request a new invitation first.");
      result.hidden=false;
      result.replaceChildren();
      try{
        await navigator.clipboard.writeText(value);
        result.textContent=message;
      }catch{
        if(!result.isConnected)return;
        const field=el(result,"input");
        field.readOnly=true;
        field.value=value;
        field.setAttribute("aria-label","Copy manually");
        field.focus();
        field.select();
      }
    }
    el(room, "small", "Valid until " + new Date(until).toLocaleTimeString());
    btn("Regenerate", () => post({ invite: true, transferOnly:state.transferOnly }));
    if (reachable && navigator.share)
      btn("Send link…", () => shareInvite(code));
  } else if (host) {
    if (users.length < (state.capacity ?? 3))
      btn(
        users.length === 1 ? "New invite" : "Invite another",
        () => post({ invite: true, transferOnly:!!batch?.pairing }),
        true,
      );
    else el(room, "small", "Space full · " + users.length + " devices");
  }
  for (const [id, p] of peers) {
    const row = el(room, "div");
    row.className = "accessRow";
    el(row, "b", device(id));
    const online =
      p.dc?.readyState === "open" &&
      (p.relay || p.pc.connectionState === "connected");
    el(
      row,
      "span",
      online && p.live
        ? p.relay
          ? "Live · encrypted relay"
          : "Live · direct"
        : ["failed", "disconnected", "closed"].includes(p.pc.connectionState) ||
            !p.live
          ? "Disconnected"
          : "Connecting…",
    );
  }
}
function manageUsers() {
  if (!state?.users) return settingsPanel();
  const out = sheet("Manage users");
  const changes = new Map();
  el(
    out,
    "p",
      "View can read, Comment can leave feedback, and Edit can change the shared Board.",
  );
  for (const id of state.users) {
    const row = el(out, "div");
    row.className = "accessRow";
    el(row, "b", device(id) + (state.id === id ? " · You" : ""));
    const role = state.roles?.[id] || "View";
    if (!managesPerson(id)) {
      el(row, "span", accessLabel(role));
      continue;
    }
    const pick = el(row, "select");
    pick.setAttribute("aria-label", "Access for " + device(id));
    for (const name of roleChoices(role)) el(pick, "option", name);
    pick.value = role;
    pick.onchange = () => changes.set(id, pick.value);
    const remove = btn(
      "Remove",
      () => {
        pick.disabled = !pick.disabled;
        remove.textContent = pick.disabled ? "Undo" : "Remove";
        changes.set(id, pick.disabled ? "Remove" : pick.value);
      },
      false,
      row,
    );
  }
  if (managesSpace())
    btn(
      "Save",
      () => {
        if (changes.size) post({ access: Object.fromEntries(changes) });
        panel.close();
      },
      true,
    );
  else btn("Done", () => panel.close(), true);
}
function privacySettings(){
  const out=sheet("Privacy");
  out.className="dashboard";
  el(out,"h3","On this device");
  el(out,"p","Local Boards stay in this browser after sign-out. Review saved versions and empty Trash to remove copies.");
  el(out,"p","A coordinator handles invitations, participant labels and connection setup. Transfer-only members can see the Space roster. Devices try a direct connection first. Encrypted fallback packets expire after two minutes and cleanup runs on later activity. Ending a Space cannot recall received copies.");
  btn("Recent boards",recentBoards);
  btn("Trash",showTrash);
  if(!board.hidden){
    el(out,"h3","This Space");
    btn("Space access",roomInfo);
    if(state?.users)btn("People and pointer sharing",presencePanel);
  }
  btn("Back to Settings",portalSettings);
}
function portalSettings(){ settingsPanel("portal"); }
function settingsPanel(scope) {
  const local=scope!=="portal" && !board.hidden;
  const back=local?settingsPanel:portalSettings;
  const advanced = sheet("Settings");
  advanced.className = "spaceSettings";
  function section(title) {
    el(advanced, "h3", title);
  }
  if (local) {
    section("Space");
    btn("Space access", roomInfo);
    btn("Space timer", timeOptions);
    if (state?.users) btn("Manage users", manageUsers);
    section("Board");
    btn("Canvas", patterns);
  }
  section("Preferences");
  btn("Profile",()=>profilePanel(back));
  btn("Display",()=>displaySettings(back));
  btn("Shortcuts",keyGuide);
  btn("Feedback",()=>openFeedback("feedback"));
  if(local){icons(advanced);return}
  section("Portal");
  btn("Account",accountSettings);
  btn("Privacy",privacySettings);
  btn("Reset local profile and display",()=>{
    const out=sheet("Reset local profile and display?");
    el(out,"p","This browser will use a new guest name, Portal violet and your system theme. Boards, drafts, view sharing, saved connections and account data stay unchanged.");
    if(state || ws?.readyState<=1)el(out,"p","Leave the Space before resetting your guest name.");
    else btn("Reset this browser",()=>{
      if(state || ws?.readyState<=1)return say("Leave the Space before resetting.");
      try{
        localStorage.removeItem("portal-alias");
        localStorage.removeItem("portal-person-color");
        localStorage.removeItem("portal-appearance");
        sessionStorage.removeItem("portalTheme");
      }catch{
        el(out,"p","Browser preferences are unavailable. Some settings may remain.").setAttribute("role","alert");
        return;
      }
      alias=heroName();
      chosenPresenceColor="";
      const root=document.documentElement;
      root.classList.remove("personal");
      root.style.removeProperty("--deep");
      root.style.removeProperty("--night");
      root.style.removeProperty("--tint");
      setAppearance("system",false);
      renderPresence();
      portalSettings();
      say("Local profile and display reset");
    },true);
    btn("Keep preferences",portalSettings);
  });
  btn("Install app",installApp);
  btn("Diagnostics",()=>{
    const out=sheet("Diagnostics");
    const lines=[
      "Build "+(document.querySelector('meta[name="portal-build"]')?.content || "unknown"),
      navigator.onLine?"Browser online":"Browser offline",
      "Storage: "+(window.portalStorageStatus?.() || "Checking"),
      "Transport: "+(!peers.size?"Idle":[...peers.values()].some(p=>p.relay)?"Relay in use":"Direct or connecting"),
      "Quick Send: "+(batch?.running?"Active":"Idle")
    ];
    el(out,"p","Only the lines below will be copied. Nothing is sent automatically.");
    for(const line of lines)el(out,"small",line);
    btn("Copy diagnostics",()=>copy(lines.join("\n")),true);
    btn("Back to Settings",portalSettings);
  });
  const release=document.querySelector('meta[name="portal-build"]')?.content;
  if(release){
    const check=btn("Check for updates",async()=>{
      check.disabled=true;
      status.textContent="Checking…";
      try{
        const response=await fetch("/build.json",{cache:"no-store",signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw Error();
        const latest=(await response.json()).release;
        if(!/^[a-f0-9]{12}$/.test(latest))throw Error();
        status.textContent=latest===release?"Up to date · "+release:
          "Update available · Save your work and reload when ready.";
      }catch{status.textContent="Unable to check · Current build "+release}
      finally{check.disabled=false}
    });
    const status=el(advanced,"small","Build "+release);
    status.setAttribute("role","status");
    status.className="buildStatus";
  }
  icons(advanced);
}
const received = new Set();
let renderFrame = 0;
function paintReceived() {
  if (renderFrame) return;
  renderFrame = requestAnimationFrame(() => {
    renderFrame = 0;
    if (editing) {
      paint(true);
      editing.addEventListener("blur", paintReceived, { once: true });
      return;
    }
    paint();
  });
}
function receive(value, m, x) {
  if (m.layout?.live && (!boardPeer(x) || !canRevise(x))) return;
  if(m.layout?.revision){
    const peer=peers.get(x);
    if(peer?.revisions && boardPeer(x) && canRevise(x) && m.layout.ink && value instanceof File && value.type==="image/png" && typeof m.layout.revision==="string"){
      const record=[...peer.live || []].find(([,r])=>r.key===m.layout.revision);
      const stroke=record && items.find(i=>i.id===record[0] && i.ink);
      if(stroke){
        stroke.file=value;delete stroke.mask;
        record[1].sig.inkFile=value;
        paint(true);syncBoards();
      }
      return;
    }
    if(peer?.revisions && boardPeer(x) && canRevise(x) && typeof value==="string" && typeof m.layout.revision==="string"){
      const {revision,name,x:left,y,w,h}=m.layout;
      reviseShared(peer,x,{revise:revision,name,x:left,y,w,h,text:value});
    }
    return;
  }
  const key = x + ":" + m.layout?.key;
  if (m.layout?.key && received.has(key)) return;
  if (m.layout?.key) received.add(key);
  if (m.layout?.strokeId && peers.get(x)?.preview?.id === m.layout.strokeId)
    clearPointer(peers.get(x));
  const a = m.layout || {},
    i = make(value, 0, 0);
  for (const key of ["x", "y", "w", "h"])
    if (Number.isFinite(a[key]))
      i[key] = crop(a[key], key === "x" || key === "y" ? -1e6 : 150, 1e6);
  if (a.ink && i.file?.type === "image/png") {
    i.ink = true;
    i.w = crop(+a.w || 1, 0.1, 1e6);
    i.h = crop(+a.h || 1, 0.1, 1e6);
  }
  if (typeof a.name === "string") i.name = a.name;
  i.receivedCopy = true;
  i.direct = !a.live;
  if(i.direct)replyPeers.set(i,{id:x,session:peers.get(x).session,name:device(x)});
  i.from = device(x);
  if (x === state?.users?.[0]) {
    i.source = x;
    i.reference = a.key;
  }
  if (a.live && typeof a.live === "string") {
    const peer = peers.get(x);
    peer.incoming.set(a.live, { sig: itemState(i) });
    const old = items.find(
      (t) => t.livePeer === peers.get(x).session && t.liveKey === a.live,
    );
    if (old) {
      if(old.ink && i.ink){old.file=i.file;delete old.mask;}
      Object.assign(old, {
        text: i.text,
        name: i.name,
        x: i.x,
        y: i.y,
        w: i.w,
        h: i.h,
        reference: i.reference,
      });
      if (!editing) paint();
      return;
    }
    i.livePeer = peers.get(x).session;
    i.liveKey = a.live;
  }
  items.push(i);
  for (const stack of [past, future])
    for (const snapshot of stack) snapshot.push({ ...i });
  paintReceived();
  if(i.direct){
    awaitingCopy=false;updatePickupStatus();
  }
  if(i.direct && !i.ink){
    clearTimeout(latest.hideTimer);
    latest.hidden=false;
    latest.setAttribute("aria-label","Received items");
    latest.textContent="Received · "+i.name.slice(0,24)+" ↗︎";
    latest.onclick=()=>{latest.hidden=true;receivedItems(i)};
    return;
  }
  if(!latest.hidden && latest.hasAttribute("aria-label"))return;
  latest.removeAttribute("aria-label");
  const outside=ox+i.x*z<0 || oy+i.y*z<90 ||
    ox+(i.x+i.w)*z>boardWidth() || oy+(i.y+i.h)*z>innerHeight-90;
  latest.hidden=listing || (i.ink && !outside);
  latest.textContent = i.ink
    ? "Show latest drawing ↗︎"
    : "Show " + i.name.slice(0, 28) + " ↗︎";
  clearTimeout(latest.hideTimer);
  if(!outside)latest.hideTimer = setTimeout(() => (latest.hidden = true), 3200);
  latest.onclick = () => {
    latest.hidden = true;
    if (items.includes(i)) {
      revealReceived(i);
    }
  };
}

if (/^#\d{6}$/.test(location.hash)) {
  const v = location.hash.slice(1);
  history.replaceState({}, "", "/board");
  route();
  joinRoom(v);
}

if (location.hash === "#join") {
  history.replaceState({}, "", "/board");
  joinRoom();
}

const sharedCopies = new Map();
function itemDiscussion(i) {
  const host = state?.users?.[0],
    role = state?.roles?.[state.id];
  if (!host) return;
  if (state.resume && i.comments?.length)
    btn("Comments", () => {
      sheet("Comments");
      for (const line of i.comments) el(bodyPanel, "p", line);
    });
  if (i.source !== host || !i.reference || !["Comment", "Edit","Owner"].includes(role))
    return;
  function send(kind, value) {
    const dc = peers.get(host)?.dc;
    if (dc?.readyState !== "open") return say("Reconnect to the host");
    dc.send(JSON.stringify({ discussion: kind, ref: i.reference, value }));
    panel.close();
    say("Sent to host");
  }
  btn("Comment", () => {
    sheet("Comment to host");
    const f = el(bodyPanel, "textarea");
    f.setAttribute("aria-label","Comment to host");
    f.maxLength = 2000;
    btn(
      "Send comment",
      () => {
        if (f.value.trim()) send("comment", f.value.trim());
      },
      true,
    );
  });
  if (role === "Edit")
    btn("Edit shared item", () => {
      sheet(i.file ? "Edit shared title" : "Edit shared note");
      const f = el(bodyPanel, "textarea");
      f.setAttribute("aria-label",i.file?"Shared title":"Shared note");
      f.value = i.file ? i.name : i.text;
      btn(
        "Apply to host",
        () => {
          if (!i.file && i.liveKey && peers.get(host)?.revisions && canModifyBoard()) {
            commit();i.text=f.value;panel.close();paint();syncBoards();return;
          }
          if (!f.value || new Blob([f.value]).size > 12000)
            return say("Send longer edits as a new item");
          send("edit", f.value);
          if (i.file) i.name = f.value;
          else i.text = f.value;
          paint();
        },
        true,
      );
    });
}
function discussion(x, m) {
  if (
    !state?.resume ||
    typeof m.value !== "string" ||
    new Blob([m.value]).size > 12000
  )
    return;
  const rec = sharedCopies.get(m.ref),
    role = state.roles?.[x];
  if (!rec || rec.x !== x || !["Comment", "Edit","Owner"].includes(role)) return;
  const i = items.find((t) => t.id === rec.id);
  if (!i) return;
  if (m.discussion === "comment") {
    i.comments = [...(i.comments || []), device(x) + " · " + m.value];
    window.portalLocalChange?.();
    say("New comment · " + i.name);
    return;
  }
  if (
    m.discussion === "edit" &&
    role === "Edit" &&
    rec.original === i.text &&
    rec.title === i.name &&
    !editing
  ) {
    commit();
    if (i.file) i.name = rec.title = m.value;
    else i.text = rec.original = m.value;
    paint();
    say(device(x) + " edited " + i.name);
  }
}

const itemState = ({ name, x, y, w, h, text, ink, file }) => ({ name, x, y, w, h, text, inkFile:ink ? file : undefined });
const unchanged = (a, b) =>
  a &&
  a.inkFile === (b.ink ? b.file : undefined) &&
  a.text === b.text &&
  a.name === b.name &&
  a.x === b.x &&
  a.y === b.y &&
  a.w === b.w &&
  a.h === b.h;
function boardPeer(id) {
  return !!state?.users?.includes(id) && state.roles?.[id] !== "Transfer" && state.roles?.[state.id] !== "Transfer";
}
function canRevise(id) {
  return id === state?.users?.[0] || ["Edit","Owner"].includes(state?.roles?.[id]);
}
function canModifyBoard() {
  return !state?.users || canRevise(state.id);
}
function requireBoardEdit() {
  if (canModifyBoard()) return true;
  say(state?.roles?.[state.id] === "Comment"
    ? "Comment access · Ask the host for Edit access."
    : "View-only space · Ask the host for Edit access.");
  return false;
}
function reviseShared(p, x, m) {
  if (!p.live || !canRevise(x)) return;
  const record = [...p.live].find(([, r]) => r.key === m.revise);
  if (!record) return;
  const i = items.find((t) => t.id === record[0]);
  if (!i) return;
  if (m.remove === true) {
    items = items.filter((t) => t !== i);
  } else {
    const { name, x, y, w, h } = m;
    const text = p.geometry && m.geometry === true ? i.text : m.text;
    if (
      typeof name !== "string" ||
      typeof text !== "string" ||
      ![x, y, w, h].every((n) => Number.isFinite(n) && Math.abs(n) <= 1e6) ||
      w <= 0 ||
      h <= 0
    )
      return;
    Object.assign(i, { name: name.slice(0, 200), x, y, w, h });
    if (!i.file) i.text = text;
  }
  if (!editing) paint();
}
function sendRevisions(p) {
  if (!canRevise(state.id) || !p.incoming.size) return;
  const incoming = new Map();
  for (const item of items)
    if (item.livePeer === p.session) incoming.set(item.liveKey, item);
  for (const [key, rec] of p.incoming) {
    const i = incoming.get(key);
    if (!i) {
      p.dc.send(JSON.stringify({ revise: key, remove: true }));
      p.incoming.delete(key);
      continue;
    }
    if (editing?.itemId===i.id || unchanged(rec.sig, i)) continue;
    const sig = itemState(i);
    const { name, text, x, y, w, h } = i;
    const message = JSON.stringify(p.geometry && rec.sig?.text===text
      ? { revise:key, geometry:true, name, x, y, w, h }
      : { revise:key, name, text, x, y, w, h });
    const inkChanged=i.ink && rec.sig?.inkFile!==i.file;
    if (!inkChanged && new Blob([message]).size < 60000) p.dc.send(message);
    else if (p.revisions && (!i.file || inkChanged)) {
      if (p.sending || rec.retryAt>Date.now()) continue;
      p.sending=true;
      const channel=p.dc;
      const layout={revision:key,key:crypto.randomUUID(),name,x,y,w,h,ink:!!i.ink};
      transfer(p,blob(i),version,layout).then(()=>{
        if(p.incoming.get(key)===rec) rec.sig=sig;
        rec.failures=0;
      }).catch(()=>{
        if(channel===p.dc && channel.readyState==="open") channel.send(JSON.stringify({stop:true}));
        rec.failures=(rec.failures||0)+1;
        rec.retryAt=Date.now()+Math.min(30000,1000*2**rec.failures);
        say("Update interrupted · retrying");
      }).finally(()=>{p.sending=false;syncBoards()});
      continue;
    } else say("Update the other device to sync this long edit.");
    rec.sig = sig;
  }
}
let syncing = 0;
function syncBoards() {
  if (reconnecting || !state?.users || ws?.readyState !== 1) return;
  if (!peers.size || !canModifyBoard()) return;
  const ids = new Set(items.map(i=>i.id));
  for (const [x, p] of peers) syncPeer(x, p, ids);
}
async function syncPeer(x, p, ids) {
  const live = p.live;
  if (!boardPeer(x) || !live || !canModifyBoard() || p.dc?.readyState !== "open" || p.retryAfter > Date.now()) return;
  sendRevisions(p);
  for (const [id, key] of p.announced || []) {
    if (!ids.has(id)) {
      p.dc.send(JSON.stringify({ cancelAnnounce: key }));
      p.announced.delete(id);
      p.pendingKeys?.delete(id);
    }
  }
  for (const [id, rec] of live) {
    if (!ids.has(id)) {
      p.dc.send(JSON.stringify({ eraseStroke: rec.key }));
      live.delete(id);
    }
  }
  for (const i of items) {
    if(i.direct)continue;
    const attempt = p.attempts.get(i.id);
    if (attempt && (attempt.count >= 3 || attempt.until > Date.now())) continue;
    if (p.inflight.has(i.id) || editing?.itemId === i.id) continue;
    if (
      !p.existing.has(i.id) &&
      (i.liveKey || i.from || i.restored || i.id <= p.since)
    )
      continue;
    const prior = live.get(i.id);
    if (unchanged(prior?.sig, i)) continue;
    const sig = itemState(i);
    const compactLimit = p.pipeline
      ? p.relay ? 262144 : p.pc?.sctp?.maxMessageSize >= 65536 ? 32768 : 10500
      : 10500;
    const compact =
      p.compact &&
      (i.file ? i.file.size : i.text.length * 3) <= compactLimit &&
      !(prior && i.file);
    const key =
      prior?.key ||
      (p.pendingKeys ??= new Map()).get(i.id) ||
      crypto.randomUUID();
    (p.pendingKeys ??= new Map()).set(i.id, key);
    const layout = {
      live: key,
      strokeId: i.strokeId,
      key: crypto.randomUUID(),
      name: i.name.slice(0, 200),
      x: i.x,
      y: i.y,
      w: i.w,
      h: i.h,
      ink: !!i.ink,
    };
    if (p.instant && i.file && !i.ink && !prior && !p.announced?.has(i.id)) {
      try {
        p.dc.send(JSON.stringify({ announce: layout, size: i.file.size }));
        (p.announced ??= new Map()).set(i.id, key);
      } catch {}
    }
    if (
      compact
        ? p.inflight.size >= 24 || p.dc.bufferedAmount > (p.pipeline ? 8388608 : 220000)
        : p.sending
    )
      continue;
    const original = i.text,
      title = i.name;
    p.inflight.add(i.id);
    refreshCaption(i);
    if (!compact) p.sending = true;
    syncing++;
    async function deliver() {
      try {
        if (prior && prior.sig.inkFile===sig.inkFile && (i.file || (p.geometry && prior.sig.text===original))) {
          p.dc.send(JSON.stringify({ moveCopy: layout }));
        } else {
          if (compact) await sendCompact(p, blob(i), layout);
          else await transfer(p, blob(i), version, layout, null);
        }
        if (p.live === live) {
          p.pendingKeys.delete(i.id);
          p.announced?.delete(i.id);
          p.attempts.delete(i.id);
          p.retryAfter = 0;
          live.set(i.id, { sig, key, ink: i.ink });
          i.sent = true;
          i.delivered = [...new Set([...(i.delivered || []), device(x)])];
          refreshCaption(i);
          if (state?.resume)
            sharedCopies.set(layout.key, { x, id: i.id, original, title });
        }
      } catch {
        if (!compact && p.dc?.readyState === "open")
          p.dc.send(JSON.stringify({ stop: true }));
        if (p.live !== live || peers.get(x) !== p) return;
        if (!p.relay && p.dc?.readyState !== "open" && state?.keys?.[x]) {
          requestFallback(p, x);
          return;
        }
        if (p.dc?.readyState === "open" && peers.get(x) === p) {
          const count = (attempt?.count || 0) + 1;
          p.attempts.set(i.id,{count,until:Date.now()+500*2**count});
          refreshCaption(i);
          say(count >= 3 ? "Interrupted · open the item to retry" : "Interrupted · retrying automatically");
          return;
        }
        if (p.dc?.readyState !== "open") p.live = null;
        refreshCaption(i);
        render();
        say("Connection lost. Rejoin the Space.");
      } finally {
        p.inflight.delete(i.id);
        refreshCaption(i);
        if (!compact) p.sending = false;
        syncing--;
        if (peers.get(x) === p && p.live === live && !p.retryAfter)
          setTimeout(syncBoards, 0);
      }
    }
    deliver();
  }
}
// Immediate writes still call syncBoards. Reconcile background state less often.
setInterval(()=>{ if (!document.hidden && peers.size) syncBoards(); },150);
document.addEventListener("visibilitychange",()=>{ if (!document.hidden) syncBoards(); });
window.addEventListener("online",syncBoards);

renderPresence();

window.addEventListener("offline",()=>say(state ? "Offline · Check Received before retrying a transfer" : "Offline · You can keep working locally"));
window.addEventListener("online",()=>say("Back online · Check People for connected devices"));
