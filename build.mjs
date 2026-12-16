import fs from "node:fs";
import { build } from "esbuild";
const assets = {};
for (const name of [
  "index.html",
  "app.js",
  "rooms.js",
  "studio.js",
  "persist.js",
  "wire.js",
  "style.css",
  "studio.css",
  "app.webmanifest",
  "192.png",
  "512.png",
  "sw.js",
  "zip.js",
]) {
  const file = fs.readFileSync(
    name === "zip.js" ? "node_modules/fflate/umd/index.js" : name,
  );
  const ext = name.split(".").pop();
  const type = {
    png: "image/png",
    js: "text/javascript",
    html: "text/html",
    css: "text/css",
    webmanifest: "application/manifest+json",
  }[ext];
  let value = ext === "png" ? file.toString("base64") : file.toString();
  if (name === "index.html")
    value = value
      .replace(
        '<script src="/zip.js">',
        '<script src="/channel.js"></script><script src="/zip.js">',
      )
      .replace("On a reachable HTTPS host,", "On your other device,");
  if (name === "sw.js")
    value = value.replace('"/zip.js",', '"/channel.js","/zip.js",');
  assets["/" + name] = [value, type];
}
assets["/channel.js"] = [
  (
    await build({
      entryPoints: ["channel.js"],
      bundle: true,
      minify: true,
      write: false,
    })
  ).outputFiles[0].text,
  "text/javascript",
];
const src =
  fs.readFileSync("signal.mjs", "utf8").replace("export async", "async") +
  "\nconst assets=" +
  JSON.stringify(assets) +
  ";\n" +
  fs.readFileSync("fetch.mjs", "utf8");
fs.mkdirSync("dist/server", { recursive: true });
fs.mkdirSync("dist/.openai", { recursive: true });
const config = "dist/.openai/hosting.json";
if (process.env.PORTAL_SITE_ID)
  fs.writeFileSync(
    config,
    JSON.stringify({
      project_id: process.env.PORTAL_SITE_ID,
      d1: "DB",
      r2: null,
    }),
  );
else if (fs.existsSync(config)) fs.unlinkSync(config);
fs.cpSync("drizzle", "dist/.openai/drizzle", { recursive: true });
fs.writeFileSync("dist/server/index.js", src);
