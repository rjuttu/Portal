import { readFileSync } from "node:fs";
import worker from "../dist/server/index.js";

const homepage = process.argv[2];
if (!homepage || !/^https:\/\/[a-z0-9.-]+\/?$/.test(homepage) ||
    new URL(homepage).origin !== "https://portal-beta.usefulokapi10.chatgpt.site")
  throw Error("Explicit Portal beta HTTPS origin required. Refusing other targets.");
console.log("Checking", homepage);
const paths = ["/","/board","/dashboard",...JSON.parse(readFileSync("dist/public-paths.json"))];

async function content(response, path) {
  if (!response.ok) throw Error("HTTP " + response.status);
  if (/\.(png|woff2)$/.test(path)) return Buffer.from(await response.arrayBuffer());
  let text = await response.text();
  // Cloudflare adds a per-request challenge immediately before the closing body.
  if(path==="/split.html")text=text.replace(/<script>\(function\(\)\{function c\(\)\{[^<]*window\.__CF\$cv\$params=[^<]*<\/script>$/,"");
  if (path === "/" || ["/board","/dashboard","/index.html"].includes(path)) {
    const raw = text; text = text.replace(/<script>\(function\(\)\{function c\(\)\{[^<]*window\.__CF\$cv\$params=[^<]*<\/script>(?=<\/body>)/, "");
    if(raw!==text)console.log("Normalized Cloudflare challenge",path);
  }
  if (path.endsWith(".webmanifest")) return Buffer.from(JSON.stringify(JSON.parse(text)));
  return Buffer.from(text.replaceAll("\r\n", "\n"));
}

for (const path of paths) {
  const url = new URL(path, homepage);
  try {
    const local = await content(await worker.fetch(new Request(url), {}), path);
    const live = await content(await fetch(url, {
      redirect: "error", signal: AbortSignal.timeout(15000),
    }), path);
    if (!local.equals(live)) throw Error("Published content differs");
    console.log("Matched", path);
  } catch (error) {
    console.error(path, error.message);
    process.exitCode = 1;
  }
}
