try {
  const pref = localStorage.getItem("portal-appearance") || sessionStorage.portalTheme;
  document.documentElement.classList.toggle("dark", pref==="dark" || (pref==="system" && matchMedia("(prefers-color-scheme: dark)").matches));
} catch {}
