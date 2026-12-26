const root=document.querySelector("main"), divider=document.querySelector("#divider");
const buttons=[...document.querySelectorAll("button[data-view]")];
const panes=[...document.querySelectorAll("iframe")];
let share=50;
function resize(value){
  const vertical=innerWidth<680;
  const size=vertical?root.clientHeight:root.clientWidth;
  const min=Math.min(50,Math.ceil(100*(vertical?480:320)/size));
  share=Math.round(Math.max(min,Math.min(100-min,value)));
  root.style.setProperty("--share",share+"%");
  divider.setAttribute("aria-valuenow",share);
  divider.setAttribute("aria-valuemin",min);
  divider.setAttribute("aria-valuemax",100-min);
  divider.setAttribute("aria-orientation",vertical?"horizontal":"vertical");
}
const fits=()=>innerWidth>=680 || innerHeight>=1060;
function show(view){
  buttons[1].hidden=!fits();
  if(view==="both" && !fits())view="first";
  root.dataset.view=view;
  for(const b of buttons)b.setAttribute("aria-pressed",b.dataset.view===view);
  resize(share);
}
for(const b of buttons)b.onclick=()=>show(b.dataset.view);
divider.onpointerdown=e=>{divider.setPointerCapture(e.pointerId);root.classList.add("drag")};
divider.onlostpointercapture=()=>root.classList.remove("drag");
divider.onpointermove=e=>{
  if(!divider.hasPointerCapture(e.pointerId))return;
  const r=root.getBoundingClientRect();
  resize(innerWidth<680?(e.clientY-r.top)*100/r.height:(e.clientX-r.left)*100/r.width);
};
divider.onkeydown=e=>{
  const step={ArrowLeft:-5,ArrowRight:5,ArrowUp:-5,ArrowDown:5}[e.key];
  if(step || e.key==="Enter"){e.preventDefault();resize(step?share+step:50)}
};
divider.ondblclick=()=>resize(50);
onresize=()=>show(root.dataset.view||"both");
function start(lock){
  if(!lock){
    root.textContent="Split view is open in another tab. Close that view and reload here.";
    document.querySelector("nav").hidden=true;
    return;
  }
  show("both");
  for(const pane of panes)pane.src="/board";
  return new Promise(resolve=>addEventListener("pagehide",()=>resolve(),{once:true}));
}
if(navigator.locks)navigator.locks.request("portal-split",{ifAvailable:true},start);
else start(true);
addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
