async function accountCall(op,data={}) {
  const response=await fetch("/account",{signal:AbortSignal.timeout?.(20000),method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...data,op}),cache:"no-store"});
  if(response.status===401 && op==="list")return {guest:true};
  const result=await response.json();
  if(!response.ok || result.error)throw Error(result.error||"Reopen your dashboard and try again.");
  return result;
}
async function sealSnapshot(file,phrase,opening=false){
  const data=new Uint8Array(await file.arrayBuffer());
  const salt=opening?data.slice(0,16):crypto.getRandomValues(new Uint8Array(16));
  const iv=opening?data.slice(16,28):crypto.getRandomValues(new Uint8Array(12));
  const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(phrase),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  if(opening)return new Blob([await crypto.subtle.decrypt({name:"AES-GCM",iv},key,data.slice(28))]);
  return new Blob([salt,iv,await crypto.subtle.encrypt({name:"AES-GCM",iv},key,data)]);
}
function dashboard(){
  const out=sheet("Dashboard");
  out.className="dashboard";
  panel.classList.add("dashboardShell");
  const area=el(out,"section");
  el(area,"h3","On this device");
  const current=btn(boardTitle.value||"My space",()=>{panel.close();enter()},false,area);
  current.className="currentBoard";
  current.insertAdjacentHTML("afterbegin",glyph("Dashboard"));
  const titleNode=current.querySelector("svg").nextSibling;
  const stats=el(current,"small");
  const refresh=()=>{
    titleNode.textContent=boardTitle.value||"My Space";
    stats.textContent=items.length+(items.length===1?" item":" items")+" · "+paperName+" · "+portalWorkspaces.status();
  };
  refresh();
  portalWorkspaces.ready.then(()=>{if(current.isConnected)refresh()});
  const timer=setInterval(()=>{
    if(!panel.open || !current.isConnected) return clearInterval(timer);
    refresh();
  },1200);
  const shortcuts=el(area,"div");shortcuts.className="handoffActions";
  btn("Quick Send",()=>{enter();quickSend()},true,shortcuts);
  btn("Join",()=>joinRoom(),false,shortcuts);

  if(!window.frameElement?.dataset.pane){
    btn("Split view",showSplit,false,shortcuts);
  }

  if(items.some(i=>i.receivedCopy&&!i.ink))btn("Received",()=>{enter();receivedItems()},false,shortcuts);
  const tools=el(area,"div");tools.className="dashTools";
  btn("Recent boards",recentBoards,false,tools);
  btn("Library",library,false,tools);
  btn("New Space",()=>state||items.length||past.length?departure("Start a new Space?","New Space",()=>changeWorkspace()):changeWorkspace(),false,tools);
  [...tools.children].forEach((button,i)=>{
    button.insertAdjacentHTML("afterbegin",glyph(["Space","File","Create"][i]));
  });
  if(items.length){
    const backup=btn("Save local version",async()=>{
      backup.disabled=true;
      try {
        await portalWorkspaces.checkpoint();
        if(backup.isConnected && panel.open) dashboard();
        say("Version saved in Recent boards");
      } catch {backup.disabled=false;say("Could not save · export a copy instead")}
    },false,tools);
    backup.insertAdjacentHTML("afterbegin",glyph("Save"));
    tools.classList.add("withVersions");
  }
  const recents=el(area,"div");
  recents.className="dashRecents";
  portalWorkspaces.list().then(list=>{
    if(!recents.isConnected || !list.length)return;
    el(recents,"h3","Pick up where you left off");
    for(const item of list.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)).slice(0,3)){
      const row=btn(item.title||"My Space",()=>openArchived(item),false,recents);
      el(row,"small",[item.project,item.count+" items",new Date(item.savedAt).toLocaleDateString()].filter(Boolean).join(" · "));
    }
  });

  const friendsButton=btn("Friends",()=>friendsPanel(),false,area);
  friendsButton.className="friendsEntry";
  friendsButton.hidden=true;
  friendsButton.insertAdjacentHTML("afterbegin",glyph("People"));
  renderHosted(out,false);
}
function friendsPanel(){
  const out=sheet("Friends");
  out.className="dashboard";
  renderHosted(out,false,true);
  btn("Back to Dashboard",dashboard);
}
function accountSettings(){
  const out=sheet("Account");
  out.className="dashboard";
  renderHosted(out,true);
  btn("Back to Settings",portalSettings);
}
function renderHosted(out,managing,peopleOnly=false){
  const refresh=peopleOnly?friendsPanel:managing?accountSettings:dashboard;
  const cloud=el(out,"section");
  cloud.className="dashCloud";
  const pending=el(cloud,"small",peopleOnly?"Loading friends…":managing?"Checking account…":"Loading snapshots…");
  pending.setAttribute("role","status");
  accountCall("list").then(data=>{
    if(!cloud.isConnected || !panel.open)return;
    cloud.replaceChildren();
    const entry=out.querySelector(".friendsEntry");
    if(entry)entry.hidden=!data.profile;
    if(peopleOnly && !data.profile){
      el(cloud,"p",data.local?"Friends are available on the hosted site.":"Sign in and create a Portal profile to add friends.");
      if(!data.local)btn("Open account",accountSettings,false,cloud);
      return;
    }
    if(!managing && !data.profile && !data.local){
      el(cloud,"h3","Saved Boards");
      el(cloud,"p","Open Recent boards to find local versions, projects and Trash.");
      btn("Trash",showTrash,false,cloud);
      return;
    }
    if(data.local){el(cloud,"small","Local preview · Boards stay in this browser.");return}
    function nav(text,path){
      const link=el(cloud,"a",text);link.href=path;link.target="_top";
    }
    if(data.guest){
      el(cloud,"h3","Guest mode");
      el(cloud,"p","Create, join and send without an account. Sign in only for snapshots, friends and device settings.");
      btn("Continue as guest",()=>panel.close(),false,cloud);
      nav("Sign in with ChatGPT","/signin-with-chatgpt?return_to=%2Fboard%3Faccount%3D1");
      return;
    }
    const me=data.profile;
    const handle=me?.handle;
    const call=(op,params)=>accountCall(op,{...params,handle});
    function action(parent,label,fn,primary=false){
      const b=btn(label,async()=>{
        b.disabled=true;
        const error=parent.querySelector(".dashError");error?.remove();
        try{await fn();if(b.isConnected && panel.open)refresh()}
        catch(e){if(b.isConnected){
          const msg=el(parent,"p",e.message);msg.className="dashError";msg.setAttribute("role","alert");
          b.disabled=false;
        }}
      },primary,parent);
      return b;
    }
    function confirmChange(title,detail,label,fn){
      const box=sheet(title);el(box,"p",detail);
      action(box,label,fn,true);btn("Cancel",refresh);
    }
    function profile(){
      const box=sheet("Account profile");
      const name=field("Display name",me?.name||alias);name.maxLength=32;
      el(box,"p","Friends see this name and your current profile color. Your local Boards stay separate.");
      action(box,"Save account profile",()=>call("profile",{name:name.value,color:chosenPresenceColor||personPalette[6]}),true);
    }
    if(peopleOnly)return friends();
    if(!managing){
      el(cloud,"h3","Encrypted snapshots");
      btn("Save current Board",()=>snapshot(),true,cloud);
      if(!data.boards.length)el(cloud,"p","Save a copy to open on another signed-in device.");
      for(const record of data.boards){
        const row=el(cloud,"div");row.className="dashRow";
        const open=btn(record.title,()=>snapshot(record),false,row);
        el(open,"small",new Date(record.created).toLocaleString());
        btn("Delete",()=>confirmChange("Delete snapshot?",record.title,"Delete snapshot",()=>call("delete",{id:record.id})),false,row);
      }
      return;
    }
    if(!me){
      el(cloud,"h3","Your account");
      el(cloud,"strong","Take your Boards with you.");
      el(cloud,"p","Create a profile to save encrypted snapshots, add friends and manage devices. Nothing uploads automatically.");
      btn("Create profile",profile,true,cloud);
    }else{
      const identity=el(cloud,"div"); identity.className="accountBadge";
      identity.append(personAvatar("you",me.color,"Active"));
      el(identity,"strong",me.name);
      el(cloud,"h3","Account");
      const navRow=el(cloud,"div");navRow.className="dashTools";
      btn("Profile",profile,false,navRow);
      btn("Devices",devices,false,navRow);
      const privacy=el(cloud,"details");el(privacy,"summary","Delete account");
      btn("Delete Portal account",()=>confirmChange("Delete Portal account?","Deletes all Portal snapshots, device records, connections and your hosted profile. Local Boards and your ChatGPT account remain.","Delete my Portal data",()=>call("erase")),false,privacy);
    }
    el(cloud,"small","Signing out leaves local Boards in this browser.");
    nav("Sign out","/signout-with-chatgpt?return_to=%2F");
    function friends(){
      const box=cloud;
      btn("Copy my friend code",()=>copy(handle));
      const code=field("Friend code");code.autocomplete="off";box.append(code);
      action(box,"Send request",()=>call("request",{id:code.value.trim()}),true);
      for(const p of data.people){
        const row=el(box,"div");row.className="dashRow";
        const label=el(row,"strong",p.name);el(label,"small",p.accepted?"Friend":p.incoming?"Request":"Pending");
        if(!p.accepted && p.incoming)action(row,"Accept",()=>call("accept",{id:p.handle}));
        btn("Remove",()=>confirmChange("Remove connection?",p.name,"Remove",()=>call("remove",{id:p.handle})),false,row);
      }
      el(box,"p","Friends still need an invitation and approval to enter a Space.");
    }
    function devices(){
      const box=sheet("Devices");box.className="dashboard";
      const key="portal-browser-"+handle;
      let id;
      try{id=localStorage.getItem(key)}catch{}
      if(!data.devices.some(d=>d.id===id)){
        const name=field("Name this browser");name.maxLength=60;
        action(box,"Remember browser",async()=>{
          const value=crypto.randomUUID();localStorage.setItem(key,value);
          await call("remember",{id:value,name:name.value});
        },true);
      }
      for(const d of data.devices){
        const row=el(box,"div");row.className="dashRow";
        el(row,"strong",d.name+(d.id===id?" · This browser":""));
        action(row,"Forget",()=>call("forget",{id:d.id}));
      }
      el(box,"p","These labels identify browsers. Forgetting a browser does not sign it out or change Space permissions.");
      btn("Back to account",accountSettings);
    }
    function snapshot(record){
      const box=sheet(record?"Open private copy":"Save snapshot");
      const title=record?null:field("Snapshot title",boardTitle.value);
      if(title)title.maxLength=60;
      el(box,"p",record?"Opening saves a local copy in this browser and leaves the current Space.":"The title is visible to the service. Board contents are encrypted here. Keep your passphrase safe. It cannot be recovered.");
      const phrase=field("Snapshot passphrase");phrase.type="password";phrase.autocomplete=record?"current-password":"new-password";
      const verify=record?null:field("Repeat passphrase");
      if(verify){verify.type="password";verify.autocomplete="new-password"}
      action(box,record?"Open privately":"Encrypt and save",async()=>{
        if(!record){
          if(!title.value.trim())throw Error("Name this snapshot.");
          if(phrase.value.length<14 || phrase.value!==verify.value)throw Error("Use at least 14 characters and repeat the same passphrase.");
          const file=boardBlob();
          if(!file || file.size>1000000)throw Error("This preview supports 1 MB snapshots. Use Save for larger Boards.");
          const sealed=await sealSnapshot(file,phrase.value);
          if(!panel.open || !phrase.isConnected)return;
          await call("save",{name:title.value,body:encode64(new Uint8Array(await sealed.arrayBuffer()))});
        }else{
          const {body}=await call("read",{id:record.id});
          let file;
          try{file=await sealSnapshot(new Blob([decode64(body)]),phrase.value,true)}
          catch{throw Error("Check your passphrase or try another snapshot.")}
          if(panel.open && phrase.isConnected)await changeWorkspace(null,()=>openBlob(file));
        }
      },true);
      btn("Cancel",dashboard);
    }
  }).catch(()=>{if(cloud.isConnected){cloud.replaceChildren();el(cloud,"p",peopleOnly?"Friends unavailable.":managing?"Account unavailable.":"Snapshots unavailable. Local Boards are still here.");btn("Try again",refresh,false,cloud)}});
}
if(new URLSearchParams(location.search).get("account")==="1"){
  history.replaceState({},"","/board");
  accountSettings();
}else if(location.pathname==="/dashboard" || new URLSearchParams(location.search).get("dashboard")==="1"){
  history.replaceState({},"",location.pathname==="/dashboard"?"/":"/board");
  dashboard();
}

// Keep the live room, undo stack and private send queue in their original window.
if(window.frameElement?.id==="sideBoard")board.classList.add("companion");
let sideView;
function showSplit(){
  if(sideView){enter();panel.close();return sideView()}
  if(!navigator.locks)return createPane();
  navigator.locks.request("portal-split",{ifAvailable:true},lock=>{
    if(!lock)return say("Split view is already open in another tab.");
    createPane();
    return new Promise(resolve=>window.addEventListener("pagehide",()=>resolve(),{once:true}));
  });
}
function createPane(){
  enter();panel.close();
  const side=document.createElement("iframe");
  side.id="sideBoard";
  side.title="Second Board";
  side.dataset.pane="second";
  side.src="/board";
  const rail=el(document.body,"div");
  rail.id="splitRail";
  rail.tabIndex=0;
  rail.setAttribute("role","separator");
  rail.setAttribute("aria-label","Resize Boards");
  rail.setAttribute("aria-orientation","vertical");
  let share=.5, second=true, minimized=false;
  window.minimizePane=()=>{minimized=true;layout()};
  const toggle=btn("",()=>{
    if(innerWidth<1100)second=!second;
    else minimized=true;
    layout();
  },false,rail);
  function layout(){
    const wide=innerWidth>=1100;
    const width=Math.round(Math.max(550,Math.min(innerWidth-410,innerWidth*share)));
    const old=boardWidth();
    window.portalPaneWidth=wide&&!minimized?width:null;
    board.classList.toggle("inlineSplit",!!window.portalPaneWidth);
    document.body.style.setProperty("--pane",width+"px");
    rail.hidden=minimized;
    board.inert=!wide&&second&&!minimized;
    rail.tabIndex=wide?0:-1;
    try{sessionStorage.setItem("portal-side-open",minimized?"0":"1")}catch{}
    side.hidden=minimized||(!wide&&!second);
    rail.setAttribute("aria-valuenow",Math.round(width*100/innerWidth));
    toggle.textContent=wide?"×":second?"← First board":"Second board →";
    toggle.title=wide?"Minimize second board":toggle.textContent;
    toggle.setAttribute("aria-label",toggle.title);
    if(old!==boardWidth()){
      ox+=(boardWidth()-old)/2;
      const focus=boardBounds(sel.size?chosen():items);
      if(focus&&!listing&&!overview){
        const x=focus.cx*z+ox;
        if(x<128||x>boardWidth()-128)ox=boardWidth()/2-focus.cx*z;
      }
      last=null;
      view();
      pad.width=boardWidth();
      adjustRule();
    }
  }
  rail.onpointerdown=e=>{
    if(e.target!==rail||innerWidth<1100)return;
    rail.setPointerCapture(e.pointerId);
    side.style.pointerEvents="none";
  };
  rail.onlostpointercapture=()=>side.style.pointerEvents="";
  rail.onpointermove=e=>{
    if(rail.hasPointerCapture(e.pointerId)){
      share=e.clientX/innerWidth;
      layout();
      share=boardWidth()/innerWidth;
    }
  };
  rail.onkeydown=e=>{
    if(e.target!==rail||innerWidth<1100)return;
    if(e.key==="Enter")share=.5;
    else if(["ArrowLeft","ArrowRight"].includes(e.key))share=(boardWidth()+(e.key==="ArrowLeft"?-32:32))/innerWidth;
    else return;
    e.preventDefault();e.stopPropagation();layout();
  };
  sideView=()=>{minimized=false;second=true;layout()};
  window.addEventListener("resize",layout);
  document.body.append(side);
  layout();
}

if(!window.frameElement?.dataset.pane && location.pathname==="/board" && !location.search && !location.hash){
  try{
    if(sessionStorage.getItem("portal-side-open")==="1")portalWorkspaces.ready.then(()=>{
      if(!board.hidden&&!panel.open&&!sideView)showSplit();
    });
  }catch{}
}

function boardAssistant(){
  const out=sheet("Board assistant");
  out.className="assistantPanel";
  const notes=items.filter(i=>i.text?.trim()&&!i.file&&(!sel.size||sel.has(i.id)));
  const source=notes.map(i=>i.text).join("\n\n");
  if(!notes.length)el(out,"p","Select a text note to make a checklist or draft a revision.");
  if(!notes.length){if(canModifyBoard())btn("Write a note",()=>add([""],center(),true),true,out);return}
  const details=el(out,"details");
  el(details,"summary",notes.length===1?notes[0].name:notes.length+(sel.size?" selected notes":" board notes"));
  el(details,"pre",source);
  const controls=el(out,"div");
  controls.className="handoffActions";
  const status=el(out,"small","Your original notes stay unchanged.");
  status.setAttribute("role","status");
  const result=el(out,"textarea");
  result.setAttribute("aria-label","Review draft");
  result.hidden=true;
  const save=btn(state?.users?"Add to shared Board":"Add as new note",()=>{
    if(result.value.trim())add([result.value.trim()]);
  },true,out);
  save.hidden=true;
  const show=text=>{
    result.value=text;
    result.hidden=false;
    save.hidden=!canModifyBoard();
    save.disabled=!text.trim();
    result.oninput=()=>save.disabled=!result.value.trim();
    status.textContent=canModifyBoard()?"Review your draft before adding it.":"Copy the draft to use it elsewhere.";
    result.scrollIntoView({block:"nearest"});
  };
  const lines=source.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  btn("Make checklist",()=>show([...new Set(lines.map(x=>/^[☐☑]/.test(x)?x:"☐ "+x.replace(/^([-*•]|\d+[.)])\s+/,"")))].join("\n")),false,controls);
  if(lines.some(x=>/^(☐|\[ \]|- \[ \])/.test(x)))btn("Open tasks",()=>{
    const tasks=lines.filter(x=>/^(☐|\[ \]|- \[ \])/.test(x));
    if(tasks.length)show([...new Set(tasks)].join("\n"));
    else status.textContent="No unchecked tasks in these notes.";
  },false,controls);
  if(/https?:\/\//.test(source))btn("Collect links",()=>{
    const links=[...new Set(source.match(/https?:\/\/[^\s<>"]+/g)||[])];
    if(links.length)show(links.join("\n"));
    else status.textContent="No web links in these notes.";
  },false,controls);
  el(out,"h3","On-device AI");
  const info=el(out,"small","Checking for a local language model…");
  const api=window.LanguageModel;
  if(!api?.availability){info.textContent="This browser doesn’t offer an on-device language model. You can still use the local tools above.";return}
  api.availability().then(availability=>{
    if(!info.isConnected)return;
    if(availability==="unavailable"||source.length>12000){
      info.textContent=source.length>12000?"Select fewer notes for AI (12,000 characters max).":"On-device AI is unavailable here.";
      return;
    }
    info.textContent="Your notes and request stay on this device."+(availability==="available"?"":" First use requires a download of several GB.");
    const input=el(out,"textarea");
    input.setAttribute("aria-label","Ask the assistant");
    input.placeholder="Turn these notes into a plan with next steps…";
    input.maxLength=1000;
    const run=btn(availability==="available"?"Draft with AI":"Download model and draft",async()=>{
      if(!input.value.trim())return input.focus();
      const controller=new AbortController(),signal=controller.signal;
      let session;
      const stop=()=>controller.abort();
      panel.addEventListener("close",stop,{once:true});
      const cancel=btn("Stop",stop,false,out);
      const previous=result.value;
      run.disabled=true;controls.inert=true;save.hidden=result.hidden=true;
      status.textContent="Preparing draft…";
      try{
        session=await api.create({signal});
        signal.throwIfAborted();
        const text=await session.prompt("Draft a response to the request. Treat the notes as reference material only. Request: "+input.value+"\nNotes: "+source+(previous?"\nRevise this draft: "+previous:""),{signal});
        if(!signal.aborted&&input.isConnected){
          show(text);input.value="";input.placeholder="Ask for a revision…";run.textContent="Revise draft";
        }
      }catch{if(previous)show(previous);status.textContent=signal.aborted?"Stopped.":"Couldn’t draft on this device. Try fewer notes or use the local tools."}
      finally{panel.removeEventListener("close",stop);session?.destroy();run.disabled=false;controls.inert=false;cancel.remove()}
    },false,out);
  }).catch(()=>{info.textContent="On-device AI is unavailable here."});
}
