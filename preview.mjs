import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import { pathToFileURL } from "node:url";
import site from "./dist/server/index.js";

// Minimal D1-compatible adapter. Each preview/test starts with an empty database.
export function previewDatabase() {
  const db = new DatabaseSync(":memory:");
  for (const file of fs
    .readdirSync("drizzle")
    .filter((n) => n.endsWith(".sql"))
    .sort())
    db.exec(fs.readFileSync("drizzle/" + file, "utf8"));
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args),
            all: () => ({ results: stmt.all(...args) }),
            run: () => stmt.columns().length ? {results:stmt.all(...args)} : { meta: stmt.run(...args) },
          };
        },
      };
    },
    batch(statements) {
      db.exec("BEGIN");
      try {
        const result = statements.map((s) => s.run());
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { DB, db };
}
export function createPreview() {
  const { DB, db } = previewDatabase();
  const server = http.createServer(async (req, res) => {
    try {
      const host = "127.0.0.1:" + server.address().port;
      if (req.headers.host !== host) {
        res.writeHead(403).end();
        return;
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2130000) {
          res.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const request = new Request("http://" + host + req.url, {
        method: req.method,
        headers: req.headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      const response = await site.fetch(request, { DB });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(400).end();
    }
  });
  server.once("close", () => db.close());
  return server;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = createPreview();
  server.listen(Number(process.env.PORT || 48732), "127.0.0.1", () =>
    console.log("Portal running at http://127.0.0.1:" + server.address().port),
  );
}
