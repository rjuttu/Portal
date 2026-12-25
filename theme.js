try {
  const pref = localStorage.getItem("portal-appearance") || "system";
  document.documentElement.classList.toggle("dark", pref==="dark" || (pref==="system" && matchMedia("(prefers-color-scheme: dark)").matches));
} catch {}
