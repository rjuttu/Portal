# Just use Portal.

## Release review · 24 December 2026

Review branch `codex/portal-pickup` · runtime commit `a1ec709` · public asset fingerprint `3ae70ca1423e` · SQLite migration 0002 · shell 52. **Hold production.** The public fingerprint excludes server code. Check the commit as well.

A guest can send an original to one chosen device and see a verified receipt. The recipient can copy one item to a new private Board, then separately invite a collaborator. This worked in isolated browser profiles. No first-time participants or physical phones were tested.

[Desktop before](pickup/before-1440-light.png) · [Desktop after](pickup/final-1440-light.png) · [Phone before](pickup/before-390-light.png) · [Phone after](pickup/final-390-light.png). Before images use the v24 source locally with Windows line endings. The normalized checkout matched the deployed shell.

### Identity and decisions

The supplied OneDrive directory contained an unborn master branch, dependency files and no remote. Kept intact. Started with GitHub main a7afb78, advanced the isolated branch through the existing revamp 0390f69, then imported authored source from Sites v24 dca844bb1351fbaac7ab575add9639de2f9b5285. Excluded deployment configuration, generated dist and Git metadata. Reconciliation commit c909eb2 plus the inventory change in f99ce0d reproduced release ba5f4d594b22. The older December 21 pickup patch was a separate proposal. Its navigation and recovery ideas overlap Received, so it was not applied wholesale.

| GitHub main | Beta v24 | Review decision |
|---|---|---|
| Legacy homepage and fixed path list | /dashboard, build.json and hosted profiles | Preserve beta routes. Verify an explicit beta origin and all 26 public paths, including fonts, licenses and build metadata. Reject redirects and other hosts. |
| Why ends with Just use Portal. | Rotating hero, survey and Skip the inbox | Restore the payoff. Give Send, Join and Board stable labels above the sample. Keep the violet ring, comparison, privacy gate and Como Board. Move the survey below help. |
| Board and ad hoc transfers | Private queue, Received, Library and optional hosted snapshots | Merge the full beta source. Connect a device binds scope at code creation, regeneration and approval. Separate transfer from Board membership rights. |
| Original Board tools | More patterns, role controls, versions, Trash and conflict recovery | Preserve all 12 patterns in beta order. Repair People hit target. Move Show view into participant details. Reveal offscreen arrivals on request. |
| Initial database | Profiles, device labels, friends, snapshots and feedback | Keep migrations 0000–0002 and optional identity. No changes to hosted data or keys. |
| Repeated full saves on movement | Same persistence pattern | Keep content snapshots. Store current view separately per tab. Provide local status and redacted diagnostics. |

The live check fetched public resources only, normalized line endings, parsed the manifest and removed the recognized Cloudflare challenge. The verifier rejected https://example.com. The candidate should differ from production. The local preview has no Sites identity gateway. Matching assets cannot prove production database state, authorization behavior or service configuration.

### Run and verify

Use Node 24, two independent browser profiles and synthetic files. Open http://127.0.0.1:48732/ after starting. For a private send, choose Quick Send, attach, Connect a device, Join with code on the other profile, compare the phrase, approve Transfer only and select the recipient. Open Received to inspect the copy. Use Add to Board to review departure and create an independent Board.

```sh
npm ci
npm run build
npm test
npx playwright install chromium firefox webkit
npm run test:browser
node --test tests/assurance.mjs
node tests/layout.mjs
node tests/profile.mjs
npm start
```

For the public comparison use a disposable checkout of f99ce0d and run `npm run verify:live -- https://portal-beta.usefulokapi10.chatgpt.site`. Use LF source. The beta archive and live routes /, /board and /dashboard reported ba5f4d594b22. No deployment was made.

### Evidence and limits

Windows, Node 24.18, Playwright 1.66. Main passed seven core tests. Its initial browser launch could not find the sandbox engine cache. Pointing PLAYWRIGHT_BROWSERS_PATH at the installed cache enabled the reconciled run. Baseline 10 core and 37/41 Chromium. Three People assertions failed because avatar clicks intercepted the People button. The fourth expected an outdated swatch order. Candidate 12 core and 45/45 Chromium. Firefox and WebKit each passed the same 10 focused cases. These are desktop engines with isolated contexts. Firefox required a normal headless launch outside the sandbox. No dependency advisory was reported by npm audit.

```powershell
foreach ($engine in "firefox","webkit") {
  $env:PORTAL_BROWSER=$engine
  node --test --test-name-pattern="Home pickup|Homepage keeps|Quick Send drops|workspace survives|Transfer-only admission|Offline launch|A real sample|Board import previews|Clean referral|Concurrent changes" tests/browser.test.mjs
}
```

Evidence keys link to the executable fixtures. [C](../tests/core.test.mjs) uses disposable SQLite. [B](../tests/browser.test.mjs) covers guest workflows, forced relay and automatically negotiated peers. [A](../tests/assurance.mjs) checks transport, limits and failure handling. [L](../tests/layout.mjs) measures home reflow. [P](../tests/profile.mjs) profiles Board navigation. [V](../tests/verify-live.mjs) checks the public origin. Blocked includes incomplete evidence, even where a subtest passed.

| ID | Result | Evidence and remaining limit |
|---|---|---|
| R01 | Pass | V matched 26 paths on the reference and rejected another origin. B offline query launch and build notification worked. |
| R02 | Pass | B home pickup, homepage Escape, Dashboard and returning home. Guest paths use no identity provider. |
| R03 | Pass | B file drop on demo, A editor paste and A home paste. |
| R04 | Pass | B sample-area drop retained three entries across dismissal, then reload cleared the queue without publishing it. |
| R05 | Pass | B QR camera fixture, A QR image entry, same-origin link and A denial with spaced code. Synthetic camera only. |
| R06 | Pass | C replacement, lock, decline and superseded approval. A double tap and cancellation leave one host. |
| R07 | Pass | B Home pickup and Quick Send isolate a 300000-byte original and note, earlier and later work and a third context. |
| R08 | Pass | B late admission and four profiles, with and without host history. History is all eligible local items or none. |
| R09 | Pass | A negotiated direct and relay separately, each direction. B pipelined relay verified 3 MiB + 137 bytes and four 64 KiB files per sender. |
| R10 | Blocked | B dropped receipts and A cancelled request. No physical connection cut during assembly. |
| R11 | Blocked | B six-item batch held four receipts, cancelled two outstanding rows, retried without duplicate originals. A full interrupted recipient switch remains unverified. |
| R12 | Blocked | A zero, 73 and 1048593 bytes with identical Unicode names and ZIP boundary. B duplicate ZIP names. No native nested directory picker trial. |
| R13 | Blocked | C departure, transfer-only role protection and removal. B view/comment/edit changes. No full timed expiry trial during transfer. |
| R14 | Pass | B simultaneous strokes, view preservation, edit conflict recovered into Recent boards and undo after additions. No rich-text merge. |
| R15 | Blocked | P 100 mixed items, B explicit Reveal and return, search, arrangement and undo. No combined 100-item sample reset trial. |
| R16 | Pass | B reload and reopen original bytes. A missing storage and simulated quota failure both permitted export. |
| R17 | Blocked | B duplicate ZIP bytes, portable folder restore and import cancellation/corrupt input. Exhaustive selected drawing archive round-trip remains open. ZIP is content only. |
| R18 | Pass | B guest Dashboard, Library, local versions, Trash, hosted profile simulation. Friends is labeled before entry. |
| R19 | Blocked | B keyboard, focus after removal, touch viewport and reduced motion. No screen reader or device conformance claim. |
| R20 | Blocked | B warm offline entry and update notice. No physical lock, roaming or live upgrade during transfer. |
| R21 | Blocked | L no horizontal overflow for 16 home combinations. B mobile privacy and demo. Full section-by-section visual matrix remains open. |
| R22 | Blocked | B four independent participants and Space switching passed. No extended join and leave soak. |
| R23 | Pass | B clean referral excludes query and fragment. Invite retains temporary code, audience and expiry. |
| R24 | Pass | B selected recipient already has Board rights. Private copy reaches only that recipient and uses no role mutation. |
| R25 | Blocked | Waiting and recovery text present. No sustained constrained-network usability trial. |
| R26 | Pass | B browser download events and retained source. UI reports a request, never a confirmed disk write. |
| R27 | Blocked | B guest recovery and private home. Shared-browser preference reset still needs manual review. |
| R28 | Blocked | L small widths and A Unicode names. No physical virtual keyboard or full bidirectional translation review. |
| R29 | Blocked | C acknowledged queue deletion and invitation invalidation. Physical cleanup lag depends on later activity. |
| R30 | Pass | B diagnostics and clean link tests. Static social title and description, private route noindex. No uploaded cover supplied. |
| R31 | Blocked | Notice and compatible database tested locally. No sustained mixed-version pairing or deployment rollback. |
| R32 | Blocked | P measured logical writes only. Peak memory, repeated allocation and service load need a longer soak. |
| R33 | Pass | A denied camera, B guest path without hosted account and private local queue. |
| R34 | Blocked | Zero recruited participants. Completion, audience comprehension and comparison rates are undefined. |

See [operations and review notes](pickup-operations.md) for access, data, measurements, rollback and product decisions.
