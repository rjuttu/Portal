import { readFileSync } from "node:fs";
import worker from "../dist/server/index.js";

const { homepage } = JSON.parse(readFileSync("package.json", "utf8"));
const paths = [
  "/", "/board", "/theme.js", "/app.js", "/rooms.js", "/studio.js", "/persist.js", "/dashboard.js",
  "/wire.js", "/channel.js", "/zip.js", "/sw.js", "/style.css",
  "/design.css", "/manrope.woff2", "/dm-sans.woff2", "/studio.css", "/app.webmanifest", "/192.png", "/512.png",
];

async function content(response, path) {
  if (!response.ok) throw Error("HTTP " + response.status);
  if (/\.(png|woff2)$/.test(path)) return Buffer.from(await response.arrayBuffer());
  let text = await response.text();
  // Cloudflare adds a per-request challenge immediately before the closing body.
  if (path === "/" || path === "/board") {
    text = text.replace(/<script>\(function\(\)\{function c\(\)\{[^<]*window\.__CF\$cv\$params=[^<]*<\/script>(?=<\/body>)/, "");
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
