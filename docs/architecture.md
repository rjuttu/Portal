# Architecture

Portal uses browser-native HTML, CSS, JavaScript and Canvas 2D. The build bundles local dependencies and emits a single request handler with an allowlist of public assets. The local preview uses the same handler as the hosted application.

```mermaid
flowchart LR
    A[Host browser] <-->|Approved WebRTC data channel| B[Guest browser]
    A <-->|HTTPS signaling| W[Portal handler]
    B <-->|HTTPS signaling| W
    W <-->|Space metadata and temporary queues| D[(SQLite or D1)]
    A -. encrypted fallback .-> W
    W -. encrypted fallback .-> B
```

## Source map

| Files | Responsibility |
| --- | --- |
| `index.html`, `style.css`, `studio.css` | Landing page, Board layout, themes and responsive controls |
| `app.js` | Coordinate transforms, selection, tile rendering, editing, history and archive export |
| `studio.js` | Product demo, drawing tools, live stroke previews, snapshots and timer UI |
| `rooms.js` | Approval, membership, invitations, roles, presence, Space switching and item reconciliation |
| `persist.js` | Local Board snapshots and recovery of previous Boards |
| `wire.js` | Peer negotiation, compact messages, block verification and encrypted fallback |
| `channel.js`, `scan.js` | Adaptive signaling requests, QR generation and local camera decoding |
| `signal.mjs`, `fetch.mjs` | Space state transitions, queue delivery and HTTP routing |
| `db/schema.ts`, `drizzle/` | SQLite schema and ordered migrations |
| `build.mjs`, `preview.mjs` | Build and local request adapter |
| `app.webmanifest`, `sw.js`, PNG icons | Install metadata and offline shell |

## A Space from admission to delivery

1. A browser creates a temporary Space. The coordinator assigns a short-lived PIN. A join request remains pending until a host acts.
2. The host can prepare an offer locally while reviewing the request. Admission releases connection information. A transfer-only peer is excluded from Board synchronization and stroke previews. A host can grant selected history at admission using a per-peer set of existing item IDs.
3. Clients try a direct data channel. When negotiation stalls, supported clients derive pairwise AES-GCM keys using ephemeral P-256 ECDH keys. The coordinator forwards sealed messages. The site remains trusted for key exchange.
4. Small additions and verified blocks can be in flight concurrently with capable peers. Files retain their original bytes. The receiver checks SHA-256 digests before acknowledging blocks. Preview strokes are transient and the final drawing is stored as a PNG.
5. When direct connectivity fails, capable peers exchange encrypted frames through separate temporary records. The binary relay avoids Base64 expansion over the network. The coordinator checks current membership on each read and write, limits the outstanding window, and removes acknowledged frames. Older clients use the original relay queue.
6. Each tab maintains its own item model and viewport. Switching Spaces archives the old Board locally and starts a separate Board. A departing host transfers control to the next eligible Board participant. A local snapshot can restore a layout. There is no durable cloud document or general-purpose conflict resolution service.

## Building and hosting

`npm run build` writes `dist/server/index.js` and copies migration metadata into the build directory. The local adapter uses Node’s built-in SQLite support. Run `npm run db:generate` after editing the schema and review the resulting SQL.

A hosted runtime needs HTTPS, same-origin routing for the application and its signaling endpoint, and a D1-compatible binding named `DB`. Apply the migrations before serving traffic. For the Sites packaging format, setting `PORTAL_SITE_ID` at build time generates the deployment descriptor inside the ignored output directory. Supply your own configuration through the hosting environment. The repository contains no deployment credentials or automatic publication workflow.

## Optional dashboard

The hosted worker routes account operations to account.mjs and scopes records to a Sites-provided visitor identity. The build flag is off for local development. The same SQLite migrations run in preview tests with synthetic identities passed directly into the handler. No local login endpoint is provided. Dashboard snapshots contain the portable Board format inside an encrypted envelope. The ordinary Space relay never reads these records.
