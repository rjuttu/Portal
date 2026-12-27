// Keep shared avatar values independent from the local interface colors.
// Each row sets the solid button, night accent and surface tint.
const interfaceColors = {
  "#111111": ["#111111","#c6c6c6","#494949"],
  "#47505e": ["#47505e","#a8bad5","#62748d"],
  "#804729": ["#804729","#e7a478","#a4613b"],
  "#ba490c": ["#a63d08","#ff9854","#ee6a25"],
  "#bd2532": ["#b41e30","#ff8a99","#de314a"],
  "#b32670": ["#a51c66","#ff94cb","#d4378e"],
  "#7545d3": ["#6935c8","#bf99ff","#8754e5"],
  "#2765c4": ["#2765c4","#88b2ff","#3278e9"],
  "#007782": ["#006671","#5bd9e5","#009aa9"],
  "#08775e": ["#08775e","#57d6ae","#099972"],
  "#ffffff": ["#454342","#fffaf3","#b8b2aa"],
  "#cbd0d7": ["#535e70","#d4ddeb","#abb6c7"],
  "#d2a181": ["#79542e","#ebc3a0","#d8aa75"],
  "#ffac55": ["#8b5005","#ffc174","#ffb34b"],
  "#ff8386": ["#a4372b","#ffab9f","#ff806b"],
  "#ffa5d2": ["#90365d","#ffc1d9","#f299bc"],
  "#c3a1ff": ["#624599","#d5bdff","#bc9bf5"],
  "#8cbaff": ["#165e86","#a4d9ff","#66bbef"],
  "#66dce3": ["#226377","#a2f0fc","#6edde9"],
  "#7edca1": ["#24653f","#a0ecc1","#70db97"],
};
function applyProfileColor(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  const root = document.documentElement;
  const [deep,night,tint]=interfaceColors[color.toLowerCase()] || ["#474952","#cbd0d7",color];
  root.style.setProperty("--deep",deep);
  root.style.setProperty("--night",night);
  root.style.setProperty("--tint",tint);
  // Evenly spaced thirds of the eight chromatic families. Neutrals use blue and orange.
  const family=Object.keys(interfaceColors).indexOf(color.toLowerCase())%10;
  const peers=family<2?[7,3]:[2+(family-2+3)%8,2+(family-2+5)%8];
  peers.forEach((i,n)=>root.style.setProperty("--guest"+(n+1),Object.values(interfaceColors)[i][0]));
  root.classList.add("personal");
}
try {
  const pref = localStorage.getItem("portal-appearance") || "system";
  document.documentElement.classList.toggle("dark", pref==="dark" || (pref==="system" && matchMedia("(prefers-color-scheme: dark)").matches));
  applyProfileColor(localStorage.getItem("portal-person-color") || "");
} catch {}
