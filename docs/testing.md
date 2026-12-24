# Testing Portal

Run commands from the repository root with Node.js 24. No production URL, database password, real camera or personal files are required.

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

On Linux, Playwright may also need its system dependencies. CI runs `npx playwright install --with-deps chromium`. To use an existing Microsoft Edge installation instead, set `PORTAL_BROWSER` to `msedge` for the test process.

## What is automated

- The core suite checks the application shell, asset allowlist, request origin, admission boundary, PIN reuse, host role changes and removal.
- The browser suite uses isolated browser contexts and a loopback SQLite server. It checks four-client sync, participant presence, synthetic QR scanning, stalled WebRTC negotiation and encrypted relay transfers in both directions.
- Recovery checks reopen a Board after a refresh and tab closure, then verify Space isolation and restoration from Recent boards.
- Profile and access tests check that changing colors preserves the Join code, viewers cannot add items, commenters can send feedback to the host and restored editors can contribute again.
- Landing page checks cover the handoff row and privacy illustration at 320 and 390 pixels wide.
- The interaction test covers a phone-sized viewport, keyboard search, drawing behind tiles, reading, copying, downloads and saving permission changes.
- The export test opens the downloaded ZIP and compares the contents of two inputs with the same name.

## Compare a checkout with the public site

Run `npm run verify:live -- https://portal-beta.usefulokapi10.chatgpt.site` after publishing. It builds locally and compares the public pages, scripts, styles, icons and manifest with the build. It only requests public assets. It does not create a Space, inspect saved Boards or test the live relay.

## Hardware verification checklist

Use a fresh Space with synthetic content. Keep device identifiers, invite codes, complete links, network traces and real files out of issue reports.

1. Test desktop and mobile browsers at 390 × 844, 768 × 1024, 1366 × 768 and 1920 × 1080. Check both themes, keyboard navigation, focus return and reduced motion.
2. Join from a physical phone on Wi-Fi. Repeat on a separate network. Record whether Invite reports direct or relay. Measure approval to first item and the next transfer separately.
3. Add files and notes from both ends, draw simultaneously and admit a third device. Check history, placement, text, file hashes and viewport fit.
4. Change access, remove one participant and confirm later work is unavailable to that participant. Try an expired invitation.
5. Exercise sleep, wake, network changes and interruption during a transfer. Record any rejoin requirement or duplicated item.
6. Export the Board, open the ZIP and restore a separate local snapshot. Check names, byte contents and layout.

Automated browser coverage does not certify physical cameras, background operation, independent networks or native app behavior.

## Local release checks

Run npm test and npm run test:browser. Set PORTAL_BROWSER to firefox or webkit for those engines. The default uses Playwright Chromium. Firefox and WebKit use a test clipboard for payload checks. Image import exercises QR decoding without physical camera access.

For hardware validation use an authorized secure origin on a laptop and iPhone. Loopback links cannot join two physical devices. Use synthetic originals. Verify approval, denial, invitation rotation, transfer-only isolation and a late arrival. Compare downloaded bytes in both directions. Interrupt Wi-Fi halfway, background the phone, resume and retry. Check for duplicate items, missing files and inaccurate delivery indicators. Downgrade then remove a guest during delivery and check future access. Repeat with low storage and an older cached shell. Record OS, browser, route, size, elapsed time and failures without invitation secrets.

## Dashboard and Space boundaries

Check the homepage Dashboard link at 320, 360, 390, 768, 1024 and 1366 pixels. Open /dashboard in a new tab. Rename a Space, switch to another, assign a project to the archive and pin it. Reload and open it from the Dashboard. Check the title and originals. Use two browser profiles to confirm that returning home disconnects the old Space before any new work is added. The hosted identity simulation uses test-only browser interception and an isolated database.
