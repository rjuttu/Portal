# Pickup operations and decisions

## Ownership and access

The Space host or an authorized owner handles admission. The user controls copies on their own device. The service operator owns coordination, hosted profile storage and feedback cleanup. Membership alone does not attest to identity. Compare the phrase on both devices. Use compatible clients with people you trust.

| Role | Read and download | Write | Invite, lock and revoke | Timer and end |
|---|---|---|---|---|
| Host | Own work, incoming shared work and chosen direct copies | Yes | Yes | Yes |
| Additional owner | Shared work, approved history and chosen copies | Yes | Can manage non-owners | Coordinator accepts timer changes. Host ends the Space. |
| Pending | Phrase and request status, transfer host label if supplied | No | No | No |
| Transfer only | Roster, connection metadata and direct copies addressed to this device | Direct exchange only | No | No |
| View | Approved history, new shared work and chosen copies | No Board changes | No | No |
| Comment | Same as View | Comments on supported items | No | No |
| Edit | Same as View | Add and edit shared work | No | May inherit host on orderly departure |
| Removed or expired | Copies already held may remain | No further authorized sync | No | No |

Roles and access depend on both coordinator membership and compatible client enforcement. The coordinator does not inspect encrypted transfer contents. Existing recipients can retain copies. Removal cannot retract bytes already sent. Review earlier items lists eligible local files and note previews. Selection defaults to none. Admission grants only checked eligible IDs. Private arrivals are excluded. A transfer-only code permits a request for five minutes or until consumed, locked or replaced. A normal host departure passes control to another owner, then an editor. With neither available the Space ends. Host timeout cuts off the Space. A Space starts with a one-hour end unless configured otherwise.

## Data and cleanup

| Class and reader | Creation, retention and removal | Evidence |
|---|---|---|
| Sender draft | Picker, file drop or explicit paste creates tab-memory rows. Clear, reload or close loses the queue. Undo can retain a cleared queue briefly. Original source files stay with the sender. | app.js stagePrivate and updateQueue, persist.js unload guard |
| Membership | The coordinator holds aliases, colors, roles, public keys, handshake messages and expiry. Liveness is 90 seconds. New attempts trigger expired row cleanup. Rate counters have separate one- and fifteen-minute windows. | signal.mjs, C lock, reuse and departure |
| Transfer | Sender reads compact payloads or 1 MiB blocks. wire.js checks digests before receipt. Temporary encrypted fallback frames are deleted on acknowledgment or expire in two minutes. Sequence markers can last a day. Space cleanup is activity driven. | A both directions, C relay acknowledgments |
| Local copy | The receiver constructs a File or text, updates Received and may save a local IndexedDB snapshot. Previews use object URLs. Deleting a tile can leave history, snapshots or Trash. Browser clearing or eviction can remove local work. Downloads have independent lifetimes. | B original recovery and local versions, A quota test |
| Account | Optional profile, names, friends, device labels and encrypted snapshots survive local sign-out. Account deletion removes Portal records. Snapshot titles are visible to the service. | account.mjs, dashboard.js, C simulated identities |
| Diagnostics and feedback | Build, connectivity, storage and transfer states are generated locally. Copy is explicit. Separate survey answers may use database storage with 30-day cleanup on later submissions or an external email provider. Provider retention unknown. | B redaction, feedback.js and fetch.mjs. No real submissions. |

A fixture moved from a File in a private queue, through the selected peer, into the verified direct-copy collection. The recipient copied just that file into a new private Board. The prior local Board can remain archived. Finishing the transfer does not remove either local copy. Clear site data only after exporting and checking the originals. Tests use disposable browser profiles and temporary SQLite. Physical erasure and provider backup expiry were not measured.

## Performance and operating budget

P used 50 text tiles and 50 synthetic 64 KiB files. Five bursts of 50 view updates, each followed by 350 ms idle, produced five full IndexedDB writes and 16,386,225 logical payload bytes before the persistence change. Afterward both counts were zero. Reload restored all 100 tiles at the same offset. This measures submitted values, not physical disk traffic. The slowest single burst was 1.8 ms before and 2.0 ms after on these single runs. No interaction speedup claim. The worker grew from 905,851 to 914,070 bytes across that refinement. The latest worker measured 926,682 bytes. Five navigation bursts again produced zero payload writes. Three four-context rounds retained all 100 tiles, with Chromium heap readings of 20.6, 33.1 and 9.7 MB after departures. This short run cannot rule out long-session growth. No field LCP, INP or CLS data.

A used three identically named files per direction, 0, 73 and 1,048,593 bytes. Two direct batches took 325 and 366 ms to acknowledge. The first two relay batches took 1,424 and 1,270 ms. One Windows machine, fresh profiles, no human setup time. These are individual observations, unsuitable for percentile estimates. Byte equality was checked at the receiver. No real traffic, price or billing export was available.

For capacity planning let S be monthly sessions, F files per session, B mean original bytes and D mean recipients per item. Low relay volume is zero when all connections are direct. Expected relay payload is S × F × B × D × measured fallback fraction. High volume at full fallback is S × F × B × D before retries and framing. For this one-to-one fixture a batch was 1,048,666 original bytes. Meter inbound and outbound separately. Add signaling requests, reads, writes, storage time, retry traffic and provider billing increments. Monthly cost is unknown until both traffic and a tariff are available. Do not extrapolate loopback timing or count a transmitted byte as a stored original.

## Recovery and release

| Symptom | Owner and action | Recovery proof |
|---|---|---|
| No approval or coordinator offline | Sender keeps the original and both tabs open. Operator restores service. Use local Save or Export for Board work. | Fresh request, phrase match and receipt in separate profiles |
| Update notice or stale shell | User finishes active sends and exports before reloading. Operator checks build.json and all public paths. | Current shell opens online and warm offline |
| Storage failure | User downloads originals or exports immediately. Avoid clearing site data until backups open. | Reopen a disposable copy with matching bytes |
| Migration error | Operator stops rollout, preserves the database and restores a compatible worker. Avoid destructive down migrations. | Replay 0000 through 0002 on an empty database and check profile and relay tests |
| Expired rows remain | Operator compares expiry with cleanup on subsequent ordinary activity. Investigate delayed cleanup without logging payloads. | Confirm acknowledged frame removal and expiry on disposable records |

Rollback locally by checking out c909eb2 in a separate worktree, installing from its lockfile and rebuilding. For an authorized hosted rollback restore the known v24 worker and shell together with migration 0002 intact. Recheck ba5f4d594b22 and the public verifier. Avoid rolling back to main because it omits hosted features. No Site rollback or publication was attempted.

## File map and design

- index.html, design.css, style.css, studio.css, theme.js and the two PNGs supply entry, appearance, layout and the aperture. Manrope and DM Sans load locally. The specimen is the isolated light/dark capture in tests/layout.mjs. The original demo, comparison and approval story stay in studio.js.
- app.js handles queue, pickup, tiles and ZIP, studio.js handles drawing and .portal import, rooms.js handles roles, joining and collaboration, dashboard.js handles local recovery and optional accounts, persist.js handles durable storage and per-tab view state.
- scan.js releases camera streams, channel.js coordinates, wire.js verifies payloads, signal.mjs handles admission and fallback, fetch.mjs routes the worker, account.mjs manages optional profiles and feedback.js supplies the form. No changes to cryptographic design.
- db/schema.ts, drizzle.config.ts and drizzle SQL and generated metadata define storage. build.mjs, preview.mjs, app.webmanifest and sw.js handle packaging and launch. Tests include isolated server, core, browser, assurance, layout, profile and public comparison. CI runs the Chromium checks. npm files pin dependencies. Git configuration, issue templates, contributor notes, policy, roadmap, changelog and docs are project support. Generated worker, third-party dependencies, local credentials, generated browser profiles and private data stay excluded.

## Product review

Desk comparison on December 24, without accounts or timed competitor trials. [PairDrop](https://pairdrop.net/) sets a browser-entry benchmark. [LocalSend](https://localsend.org/) describes local-network offline delivery, so Portal states that sharing needs a connection. [Wormhole](https://wormhole.app/) describes expiring links, so Portal distinguishes an expiring invitation from file retention. [Excalidraw](https://excalidraw.com/) is the Board comparison for annotation and export. No comparative outcome is claimed.

Existing explicit paste, native sharing when supported, role controls, preferences, local versions and optional connections remain. Defer repeat-device trust and multi-recipient delivery until people repeatedly choose the same targets and can reliably revoke access. Require per-recipient receipts first. Defer resumable or asynchronous delivery pending demand, retention and cost evidence. Native clients, templates, image annotation layers, team expansion and AI would add implementation and review work without measured need. Do not collect additional user data to evaluate them. Run photo, link and annotation tasks with five first-time participants, rotate tool order, record setup separately and stop on unintended disclosure. Aim for four unaided handoffs under a minute and five correct audience explanations.

Provisional editorial score **74/100**, unchanged. Concept 14/15, brand 12/15, handoff 14/20, Board 12/15, privacy comprehension 7/10, resilience 8/15, accessibility and mobile 7/10. The technical evidence is stronger, but the historical score combines hardware and human understanding with implementation. Neither was remeasured.

Next priorities are a physical iOS and Android interruption test with downloaded-byte comparison, a longer mixed-version interruption and cleanup soak, then a moderated audience and recovery study. The current release gate stays closed.
