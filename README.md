<div align="center">
  <img src="./192.png" alt="" width="84" height="84">
  <h1>Portal</h1>
  <p><strong>One Board for the devices in front of you.</strong></p>
  <p>Drop a file on your laptop. Open it on your phone. Sketch the next idea together.</p>
  <p><a href="https://portal.burlyhumor16.chatgpt.site">Try Portal</a> · <a href="https://portal.burlyhumor16.chatgpt.site/board">Open a Board</a> · <a href="ROADMAP.md">Roadmap</a> · <a href="docs/architecture.md">Architecture</a></p>
</div>

[![Checks](https://github.com/rjuttu/Portal/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/rjuttu/Portal/actions/workflows/checks.yml)
![Node 24](https://img.shields.io/badge/Node.js-24-5632ad)
![Preview](https://img.shields.io/badge/status-web_preview-7450df)

Portal replaces the email-to-yourself routine with a temporary workspace. Open it without an account, put files, links, notes and sketches on a Board, then invite the devices or people you want to work with.

## Try a handoff in this checkout

The public demo can lag behind local changes. Run the preview below and use two separate browser profiles for a local test.

1. In the first profile, open a Board and drop in a sample file.
2. Choose **Invite**. In the other profile, choose **Join** and enter the six-digit code. On a reachable HTTPS site you can also scan the QR code.
3. Compare the phrase on both screens. Check **Include my earlier items** to include the sample, then choose **Admit**. New items sync automatically.
4. Open the file in the second profile, draw a line or add a note. Use **Save** for an editable local Board or **Export** for a ZIP.

**Admit grants editing by default.** To send only selected files, stage them in Quick Send, approve the request with **Transfer only**, then reopen Quick Send and choose the recipient. Start a fresh Space for a different audience. Keep sensitive data out of this web preview. See [privacy and limitations](docs/privacy.md).

## Inside Portal

| Concept | What it controls |
| --- | --- |
| Space | Participants, approval, invitation lock, timer and access settings |
| Board | The items you arrange, draw, search, save and export |
| Canvas | The surface behind the Board, including dot, line and grid patterns |

- **Capture** by dropping, pasting or attaching files. Double-click empty space to write.
- **Organize** with selection, drag, resize, Tidy, compact rows and search. Use Library for favorites, local folder paths, sorting and storage estimates. Zoom out to see distant items.
- **Draw** with pencil, marker, shapes, lines, text, a ruler and a stroke eraser. Ink stays behind tiles.
- **Collaborate** with up to 32 connected clients per Space. People shows each participant’s name, color and activity. Edit your profile there, or use host controls to set another participant’s access. Supported pen tools show a named preview while someone draws.
- **Keep your work** automatically in this browser. Switching Spaces saves the previous Board under Recent boards and opens the destination’s own Board. A departing host passes control to the next participant. Reopen Portal on the same browser to restore the current Board, including original files, drawings and Canvas settings. Use original downloads, ZIP export or a local `.portal` snapshot for a portable copy.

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
git clone https://github.com/rjuttu/Portal.git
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

The web preview includes a manifest and service worker for supported browsers. Sharing requires a live connection. Keep tabs awake and save before leaving. Native apps, sign-in, cloud projects and persistent collaboration are [planned](ROADMAP.md).

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Release notes](CHANGELOG.md) · [Dependencies](docs/dependencies.md)

This repository is available for review. No open-source license has been granted. Third-party packages retain their respective licenses.
