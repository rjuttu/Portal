# Just use Portal.

## Release review · 24 December 2026

Review branch `codex/portal-pickup` · runtime commit `75e6e00` · public asset fingerprint `27fdc207aacf` · SQLite migration 0002 · shell 72. **Hold production.** The public fingerprint excludes server code. Check the commit as well.

A guest can send an original to one chosen device and see a verified receipt. The recipient can copy one item to a new private Board, then separately invite a collaborator. This worked in isolated browser profiles. No first-time participants or physical phones were tested.

[Desktop before](pickup/before-1440-light.png) · [Desktop after](pickup/final-1440-light.png) · [Phone before](pickup/before-390-light.png) · [Phone after](pickup/final-390-light.png). [Dark phone](pickup/final-390-dark.png) · [Dark desktop](pickup/final-1440-dark.png). Before images use the v24 source locally with Windows line endings. The normalized checkout matched the deployed shell.

The requested rotating headline starts with device and shuffles file, idea and person before the next cycle. Select the word to pause or resume. Reduced motion keeps device in place. The accessible heading stays constant. The layout test checks the sender’s light colors in both themes before and after assignment, including a personalized mint swatch.

### Privacy and the sample Board

The [Privacy card](pickup/storyprivacy1200.png) keeps the access state, animation and preview control together. [Locking the preview](pickup/locked360.png) keeps the guest outside. The [Lake Como sample](pickup/storyboardStory1200.png) uses workspace-style tiles for a photo, an interactive checklist and a travel note. Move a card with a pointer or arrow keys. Open a tile with Enter or a tap. Use its menu to edit notes, rename, download or delete. Tidy follows left-to-right order. Undo Tidy restores the layout. Reset restores example content while keeping relative tile positions. Sample edits stay in page memory. [Phone view](pickup/storyboardStory360.png).

[The handoff](pickup/steps.png) uses centered steps with separators. [Shortcuts](pickup/shortcuts.png) compares the two routes at a larger size. The homepage copy button was removed by request. Invite links remain specific to temporary Spaces.

### Drawing and arrangement

Choosing a drawing tool leaves automatic overview framing at the current camera position. In the 390 × 844 Chromium touch fixture the first pencil stroke previously displaced the camera 60 pixels horizontally and 136 vertically. After the change, two strokes per tool across Pencil, Marker, Line, Shapes and Eraser preserved the camera at overview and normal zoom. The phone toolbar checks cover eight widths from 320 to 1024 CSS pixels. Physical phone input latency remains unmeasured.

Workspace Tidy compacts rows and columns using current tile centers. Nearly aligned centers share a row or column, and overlapping tiles spread out. Drawing strokes stay in place. Use Undo to restore the previous Board layout.

### Lists and tasks

Choose **Add → New note** or press N on the Board. Use [the list toolbar](pickup/editor.png) on a new line or select several lines to format at once. Enter continues a list, Enter on an empty marker ends it, and Shift+Enter inserts a plain line. Select Done to tick tasks in the tile or open the full note. Shared edits require Board edit access. Undo and redo include task changes.

List markers are plain text in saved Boards, copies and Quick Send. On the drawing layer, placed text is part of the drawing. Use a note for interactive tasks. The tile preview shows the first 500 characters. Full notes over 32,000 characters use the plain text reader to limit rendering work.

### Identity and decisions

The supplied OneDrive directory contained an unborn master branch, dependency files and no remote. Kept intact. Started with GitHub main a7afb78, advanced the isolated branch through the existing revamp 0390f69, then imported authored source from Sites v24 dca844bb1351fbaac7ab575add9639de2f9b5285. Excluded deployment configuration, generated dist and Git metadata. Reconciliation commit c909eb2 plus the inventory change in f99ce0d reproduced release ba5f4d594b22. The older December 21 pickup patch was a separate proposal. Its navigation and recovery ideas overlap Received, so it was not applied wholesale.

| GitHub main | Beta v24 | Review decision |
|---|---|---|
| Legacy homepage and fixed path list | /dashboard, build.json and hosted profiles | Preserve beta routes. Verify an explicit beta origin and all 26 public paths, including fonts, licenses and build metadata. Reject redirects and other hosts. |
| Why ends with Just use Portal. | Rotating hero, survey and Skip the inbox | Restore the payoff. Give Send, Join and Board stable labels above the sample. Keep the violet ring, comparison, privacy gate and Como Board. Move the survey below help. Remove simulated failures and let visitors preview a locked gate. |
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
node tests/access.mjs
node tests/keyboard.mjs
node tests/interrupt.mjs
node tests/cycles.mjs --extended
node tests/profile.mjs
node tests/board-check.mjs
npm start
```

For the upgrade and retention tests, point PORTAL_V24_WORKER at the trusted archived v24 server module. Run node tests/lifecycle.mjs and node tests/rehearsal.mjs in separate processes. Never use a production database.

For the public comparison use a disposable checkout of f99ce0d and run `npm run verify:live -- https://portal-beta.usefulokapi10.chatgpt.site`. Use LF source. The beta archive and live routes /, /board and /dashboard reported ba5f4d594b22. No deployment was made.

### Evidence and limits

Windows, Node 24.18, Playwright 1.66. Main passed seven core tests. Its initial browser launch could not find the sandbox engine cache. Pointing PLAYWRIGHT_BROWSERS_PATH at the installed cache enabled the reconciled run. Baseline 10 core and 37/41 Chromium. Three People assertions failed because avatar clicks intercepted the People button. The fourth expected an outdated swatch order. The first review push passed all 45 Chromium cases in CI. The final branch also runs 12 core and nine assurance checks. The expanded review included 11 focused cases each in Firefox and WebKit. These are desktop engines with isolated contexts. Firefox required a normal headless launch outside the sandbox. No dependency advisory was reported by npm audit.

```powershell
foreach ($engine in "firefox","webkit") {
  $env:PORTAL_BROWSER=$engine
  node --test --test-name-pattern="List tools|Shared checklist|Home pickup|Homepage keeps|Quick Send drops|workspace survives|Transfer-only admission|Offline launch|A real sample|Board import previews|Clean referral|Concurrent changes" tests/browser.test.mjs
}
```

The [rollback rehearsal](../tests/rehearsal.mjs) requires PORTAL_V24_WORKER to point to the trusted archived v24 dist/server/index.js. Run `node tests/rehearsal.mjs` locally. The archive is intentionally outside GitHub. The [Board check](../tests/board-check.mjs) exercises sample isolation, selection and export.

Evidence keys link to the executable fixtures. [C](../tests/core.test.mjs) uses disposable SQLite. [B](../tests/browser.test.mjs) covers guest workflows, forced relay and automatically negotiated peers. [A](../tests/assurance.mjs) checks transport, limits and failure handling. [L](../tests/layout.mjs) measures home reflow. [P](../tests/profile.mjs) profiles Board navigation. [V](../tests/verify-live.mjs) checks the public origin. [I](../tests/interrupt.mjs) simulates interrupted pickup. [J](../tests/cycles.mjs) repeats four-context handoffs. [Keyboard and reflow](../tests/access.mjs) and [local lifecycle](../tests/lifecycle.mjs) cover recovery. Blocked includes incomplete evidence, even where a subtest passed.

| ID | Result | Evidence and remaining limit |
|---|---|---|
| R01 | Pass | V matched 26 paths on the reference and rejected another origin. B offline query launch and build notification worked. |
| R02 | Pass | B home pickup, homepage Escape, Dashboard and returning home. Guest paths use no identity provider. |
| R03 | Pass | B file drop on demo, A editor paste and A home paste. |
| R04 | Pass | B sample-area drop retained three entries across dismissal, then reload cleared the queue without publishing it. |
| R05 | Pass | B QR camera fixture, A QR image entry, same-origin link and A denial with spaced code. Synthetic camera only. |
| R06 | Pass | C replacement, lock, decline and superseded approval. A double tap and cancellation leave one host. |
| R07 | Pass | B Home pickup and Quick Send isolate a 300000-byte original and note, earlier and later work and a third context. |
| R08 | Pass | B selected one of two named earlier notes when switching Spaces. Only the checked note arrived. Full and empty grants also covered. |
| R09 | Pass | A negotiated direct and relay separately, each direction. B pipelined relay verified 3 MiB + 137 bytes and four 64 KiB files per sender. |
| R10 | Pass | A cancelled requests, B lost acknowledgments and I interrupted a stream after one chunk. Simulated disruptions only. |
| R11 | Pass | B cancelled two outstanding rows after four receipts. I revoked the first recipient mid-batch and verified only the missing 2 MiB original reached the replacement. |
| R12 | Pass | A zero, tiny, duplicate Unicode names, real nested directory via the browser picker, partial rejection and ZIP boundary. B duplicate ZIP names. |
| R13 | Pass | C host departure and removal. B role changes. A delayed a compact receipt past simulated expiry. I revoked access during a stream. |
| R14 | Pass | B simultaneous strokes, view preservation, edit conflict recovered into Recent boards and undo after additions. No rich-text merge. |
| R15 | Pass | Board check isolated sample Tidy and Reset, navigated 100 items, undid Tidy and selected through List and Search. B exercised offscreen reveal. |
| R16 | Pass | B reload and reopen original bytes. A missing storage and simulated quota failure both permitted export. |
| R17 | Pass | Board check exported four of 104 items, exact PNG, duplicate Unicode names and note. B tested portable folder restore and import cancellation/corrupt input. ZIP is content only. |
| R18 | Pass | B guest Dashboard, Library, local versions, Trash, hosted profile simulation. Friends is labeled before entry. |
| R19 | Blocked | [Keyboard](../tests/keyboard.mjs) covered sending, approval, exact download, private Board copy, departure and recovery after reload. In the one-file phone fixture, reaching Received dropped from 21 Tab presses to four. Reduced motion and emulated touch covered. Physical touch and screen reader sessions remain open. |
| R20 | Blocked | Lifecycle upgraded the v24 service worker and reopened an intact original offline after clearing the old shell. Phone lock and live roaming remain unverified. |
| R21 | Pass | L checked 16 width and theme combinations, comparison, sample and locked preview bounds. B covered mobile approval story, reduced motion and demo. Desktop emulation only. |
| R22 | Pass | J repeated three rounds with four contexts, nine joins and departures. Each round ended with 100 host tiles and no remaining peers or incoming tiles. |
| R23 | Pass | Revised by request. B verifies removal of the public copy link and diagnostics privacy. Invite retains temporary code, audience and expiry. |
| R24 | Pass | B selected recipient already has Board rights. Private copy reaches only that recipient and uses no role mutation. |
| R25 | Pass | I withheld stream chunks and checked receiver progress and delayed sender verification guidance. Recovery required explicit restaging. |
| R26 | Pass | B browser download events and retained source. UI reports a request, never a confirmed disk write. |
| R27 | Pass | A reset the local profile and display while retaining work and contact preferences. B verified private guest home. |
| R28 | Blocked | Access fixture checked a mixed-direction Join heading, code order, inline errors, 20px controls and reduced viewport at three widths. Physical keyboard overlays and full translation review remain open. |
| R29 | Pass | Lifecycle checked real 2.5-second expiry, cancelled PIN, stale access rejection, collection on next create and owner departure in local SQLite. Hosted backup retention remains unknown. |
| R30 | Pass | B diagnostics and clean link tests. Static social title and description, private route noindex. No uploaded cover supplied. |
| R31 | Pass | Local rehearsal switched a receiver from v24 to the candidate and back, retained original bytes and checked worker compatibility on migration 0002. No hosted rollback. |
| R32 | Pass | Extended J used 100 tiles, 50 files of 256 KiB, 36 joins and departures across 12 rounds. Initial run ended at 12 MB JS heap after 34 MB in round one. No accumulating peers or incoming tiles. No production capacity inference. |
| R33 | Pass | A denied camera, B guest path without hosted account and private local queue. |
| R34 | Blocked | Zero recruited participants. Completion, audience comprehension and comparison rates are undefined. |

See [operations and review notes](pickup-operations.md) for access, data, measurements, rollback and product decisions.

## Display checks

Display and Edit Profile share one row of ten color families. Swatches and avatars adapt to appearance. Previously saved shades remain recognized. The sender files stay white. The invitation panel offers Copy invite link for both Board and transfer invitations. Local preview links only work on the same computer.

## Collaboration and local tools

- Dashboard → Split view opens two separate local Boards in a new tab. Join independently on either side. Drag the separator or use arrow keys and press Enter to equalize. On small screens switch between First and Second. Both connections remain active. The panes share the browser profile and saved Board library. Each remembers its own current Board.
- People → Space chat uses existing peer channels. A compatible Board participant with Comment, Edit or Owner access can send. Viewers can read. Transfer guests are excluded. Queued counts describe local sends, with no delivery guarantee. Use New messages to catch up while reading earlier replies. The latest 100 messages stay in each open tab and clear on leaving. Other participants can keep copies.
- On browsers reporting Summarizer support, choose Open on a text tile of at least 160 characters, then Summarize on this device → Create summary. If setup is needed, review the storage warning before choosing Download model and summarize. Cancel summary stops the request. Only the selected text is passed to the browser model. No automatic model download or cloud fallback. The integration test uses a substitute model. Model quality and native execution remain unverified.

Drawing tools start with the theme’s dark ink and a lighter highlighter. A manual color stays selected for that tool during the session. Use the first color swatch to follow the theme again. Existing strokes retain their original color.

Feedback opens from the right edge. Drag the tab vertically or focus it and use the up and down arrow keys. Minimize or press Escape to resume the current screen. The draft stays in memory in this tab. Quick survey remains in the homepage footer.

If two people have the same name, check their temporary suffix in People before sending. A changed recipient label requires a fresh selection.
