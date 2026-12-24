import {maxSpaceMembers,inviteMinutes} from "./signal.mjs";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { build } from "esbuild";
const assets = {};
for (const name of [
  "index.html",
  "theme.js",
  "app.js",
  "rooms.js",
  "studio.js",
  "persist.js",
  "dashboard.js",
  "feedback.js",
  "wire.js",
  "style.css",
  "studio.css",
  "design.css",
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
      .replace("{{members}}",String(maxSpaceMembers)).replace("{{minutes}}",String(inviteMinutes))
      .replace(
        '<script src="/zip.js">',
        '<script src="/channel.js"></script><script src="/zip.js">',
      )
      .replace("On a reachable HTTPS host,", "On your other device,");
  if (name === "sw.js")
    value = value.replace('"/zip.js",', '"/channel.js","/zip.js",');
  assets["/" + name] = [value, type];
}
for(const family of ["dm-sans","manrope"]){
  const dir="node_modules/@fontsource-variable/"+family;
  assets["/"+family+".woff2"]=[fs.readFileSync(dir+"/files/"+family+"-latin-wght-normal.woff2").toString("base64"),"font/woff2"];
  assets["/"+family+"-license.txt"]=[fs.readFileSync(dir+"/LICENSE","utf8"),"text/plain"];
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
// Fingerprint public assets only. No deployment credentials or user data.
const release = createHash("sha256").update(JSON.stringify(assets)).digest("hex").slice(0,12);
assets["/index.html"][0]=assets["/index.html"][0].replace("<head>",'<head><meta name="portal-build" content="'+release+'">');
assets["/build.json"]=[JSON.stringify({release}),"application/json"];
const src =
  'import {signal,relayBase64} from "./signal.mjs";import {account} from "./account.mjs";\n' +
  "const hostedIdentity="+Boolean(process.env.PORTAL_SITE_ID)+";\n" +
  "\nconst assets=" +
  JSON.stringify(assets) +
  ";\n" +
  fs.readFileSync("fetch.mjs", "utf8");
fs.mkdirSync("dist/server", { recursive: true });
fs.mkdirSync("dist/.openai", { recursive: true });
fs.writeFileSync("dist/public-paths.json", JSON.stringify(Object.keys(assets)));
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
await build({
  stdin:{contents:src,resolveDir:process.cwd()},bundle:true,format:"esm",
  platform:"browser",outfile:"dist/server/index.js"
});
