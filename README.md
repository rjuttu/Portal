<div align="center">
  <img src="./192.png" alt="" width="84" height="84">
  <h1>Portal</h1>
  <p><strong>Just use Portal.</strong></p>
  <p>Move files, notes and links between devices without sending yourself another email.</p>
  <p><a href="https://portal-beta.usefulokapi10.chatgpt.site">Try Portal</a> · <a href="https://portal-beta.usefulokapi10.chatgpt.site/board">Open a Board</a> · <a href="ROADMAP.md">Roadmap</a> · <a href="docs/architecture.md">Architecture</a></p>
</div>

[![Checks](https://github.com/rjuttu/Portal/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/rjuttu/Portal/actions/workflows/checks.yml)
![Node 24](https://img.shields.io/badge/Node.js-24-5632ad)
![Preview](https://img.shields.io/badge/status-web_preview-7450df)

![Portal home with six files ready to move to a shared Board](docs/portal-preview.png)

Start with a private Board. Use **Quick Send** for a one-person delivery or invite collaborators into a Space for ongoing work. No account required.

## Saving and recovering work

Choose **Dashboard → Save local version** to preserve a copy of the current Board, including original files. Open it from **Recent boards**. Versions use browser storage on this device. Export a separate copy before clearing site data.

Use **Recent boards → Organize → Move to Trash** to hide a saved Board. **Recent boards → Trash** lets you restore it or confirm permanent deletion. There is no automatic purge. Deleting one local version leaves other copies intact.

When an incoming edit changes a note while you are typing, Portal keeps the incoming text and saves your divergent draft locally under **Recent boards** on blur. If storage fails the draft lasts only in that tab. This covers overlapping inline editing, not every simultaneous write or network partition.

## Working together on the revamp branch

Open **People** and turn on **Show my pointer on the Board** to point things out. Only Board participants receive your pointer. The indicator disappears after 2.5 seconds without movement. Leaving the Space turns sharing off.

Select two or more tiles and choose **Actions → Arrange** or press **Shift+A**. Align edges or centers, or select three or more tiles for equal spacing. **Ctrl/⌘+D** duplicates a selection. **Ctrl/⌘+Z** undoes the last change.

After a successful online visit and service worker installation, reopen the Board offline in the same browser to continue local work. An offline edit is not a delivery receipt. Check connected devices after reconnecting. Export important work before clearing browser storage.

## Branch preview

Open **Dashboard** in the homepage header or Board menu. Bookmark `/dashboard` for direct access. Choose **Recent boards → Organize** to rename an archived Board, file it under a project or pin it to the Dashboard. Click the Space name in the workspace to edit its local title. Recent Boards, Library and new Spaces work locally. On the hosted beta, ChatGPT sign-in adds a Portal profile, friend requests, named browsers and optional encrypted snapshots. The [review record](docs/pickup.md) distinguishes the published beta from this branch.

- Keep the snapshot passphrase separately. Portal cannot recover it.
- Snapshots save explicit copies. Live collaboration uses a Space.
- Friend links and device labels never grant automatic access.
- On supported devices, Quick Send can open the system share sheet for a batch.

[Account and storage details](docs/privacy.md) · [Preview images](docs/launch)

## Try a handoff in this checkout

The public demo can lag behind local changes. Run the preview below and use two separate browser profiles for a local test.

For a private copy, choose **Quick Send**, add a test file, then **Connect a device**. In the other profile choose **Join with code**. Compare the phrase, approve **Transfer only**, select the recipient and check **Received**. To work alone with a copy, choose **Add to Board** and review the new private Board.

For shared work follow these steps.

1. In the first profile, open a Board and drop in a sample file.
2. Choose **Invite**. In the other profile, choose **Join** and enter the six-digit code. On a reachable HTTPS site you can also scan the QR code.
3. Compare the phrase on both screens. Check **Include my earlier items** to include the sample, then choose **Admit**. New items sync automatically.
4. Open the file in the second profile, draw a line or add a note. Use **Save** for an editable local Board or **Export** for a ZIP.

**Admit grants editing by default.** To send only selected files, stage them in Quick Send, approve the request with **Transfer only**, then reopen Quick Send and choose the recipient. Start a fresh Space for a different audience. Keep sensitive data out of this web preview. See [privacy and limitations](docs/privacy.md).

### Follow a transfer

Close Quick Send to keep working. Use the status button above the Board controls to return to the queue. **Cancel remaining** stops waiting for receipts and skips files that have not started. Files already in transit may still arrive. Check the receiving Board before retrying after a disconnect.

## Inside Portal

- **Find** items across names, notes and folder paths with Ctrl/Cmd + F. Use Ctrl/Cmd + K for quick actions. Search ignores accents and word order.
- **Capture** by dropping, pasting or attaching files. Double-click empty space to write.
- **Organize** with selection, drag, resize, Tidy, compact rows and search. Use Library for favorites, local folder paths, sorting and storage estimates. Zoom out to see distant items.
- **Draw** with pencil, marker, shapes, lines, text, a ruler and a stroke eraser. Ink stays behind tiles.
- **Collaborate** with up to 32 connected clients per Space. People shows each participant’s name, color and activity. Edit your profile there, or use host controls to set another participant’s access. Supported pen tools show a named preview while someone draws.
- **Keep your work** automatically in this browser. Switching Spaces saves the previous Board under Recent boards and opens the destination’s own Board. On a normal departure, an owner or editor takes over if possible. Otherwise the Space ends. Reopen Portal on the same browser to restore the current Board, including original files, drawings and Canvas settings. Use original downloads, ZIP export or a local `.portal` snapshot for a portable copy.

| Shortcut | Action |
| --- | --- |
| Ctrl / ⌘ K | Find an action or item |
| Ctrl / ⌘ F | Search the Board |
| A | Open the Add menu |
| N | Create a note |
| Shift + drag | Snap items to the grid |
| Shift + 2 | Fit the selection |
| 0 | Fit the Board |
| ? | Show shortcuts |

## Run locally

Use Node.js 24 and npm. No account, cloud database or hosting credentials are required.

```sh
git clone --branch codex/portal-pickup https://github.com/rjuttu/Portal.git
cd Portal
npm ci
npm start
```

Open [127.0.0.1:48732](http://127.0.0.1:48732). The preview uses in-memory SQLite and binds only to loopback. Test with separate browser profiles on that computer. Use the hosted HTTPS site for phone testing. Restart the preview after source changes.

## Verify a change

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The browser suite starts its own local server and uses synthetic files. See the [testing guide](docs/testing.md) for manual device checks and test boundaries.

## Project status

The web preview includes a manifest and service worker for supported browsers. Sharing requires a live connection. Keep tabs awake and save before leaving. Native apps, cloud projects and persistent collaboration are [planned](ROADMAP.md).

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Release notes](CHANGELOG.md) · [Dependencies](docs/dependencies.md)

This repository is available for review. No open-source license has been granted. Third-party packages retain their respective licenses.

For the review branch, see [the acceptance matrix and screenshots](docs/pickup.md). After building and installing Playwright Chromium, run `node tests/interrupt.mjs` to exercise an interrupted pickup and `node tests/cycles.mjs` for repeated four-participant transfers.
