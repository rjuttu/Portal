import { once } from "node:events";
import { createPreview } from "../preview.mjs";
export async function start(t) {
  const server = createPreview();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => {server.close(resolve);server.closeAllConnections()}));
  return "http://127.0.0.1:" + server.address().port;
}
