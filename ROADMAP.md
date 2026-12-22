# Where Portal is going

The priority is a dependable handoff between two unfamiliar devices. Each step below is a proposal with a concrete test for completion. There are no promised dates.

## 1. Reliable everyday sharing

- **Reconnect and resume.** Recover interrupted transfers without duplicating tiles. Verify hashes after sleep, Wi-Fi changes and a switch to cellular.
- **Concurrent editing.** Resolve simultaneous changes to one note, track deletion and undo across clients, and prevent stale edits from reviving deleted work.
- **Large Boards.** Stream large transfers, bound memory use and add cancellable progress. Measure slower phones, large images and hundreds of strokes.
- **Trust and access.** Review role enforcement, invitation abuse controls and key verification. Make the impact of admitting someone, changing access and ending a Space visible before it happens.
- **Device coverage.** Maintain a real-device matrix across iOS, Android, desktop browsers, tablets and styluses. Include screen readers, keyboard-only interaction, reduced motion and high zoom.

## 2. Optional accounts and saved work

The private beta now includes ChatGPT sign-in integration, profile deletion, friend requests, browser labels and manual encrypted snapshots. The release gates below remain open, including real-device and recovery testing.

Keep the first Board available without sign-in. Add accounts only for features that need an identity.

| Area | Intended experience | Release gate |
| --- | --- | --- |
| Sign-in | Google sign-in and a second accessible recovery method | Session revocation, account recovery and deletion tested |
| Profile | Chosen name, avatar, appearance and trusted devices | Names never imply verified identity without verification |
| Dashboard | Recent Boards, pinned Spaces and projects grouped into folders | Search, restore, export and deletion work across devices |
| Cloud saving | Opt-in snapshots, revisions and offline drafts | Clear retention, quotas, encryption and conflict recovery |
| People | Invite a collaborator or a group by identity | Owner, editor, commenter and viewer access enforced consistently |

Local work should enter an account only after an explicit choice. A signed-out user must retain access to local export.

## 3. Apps and operating-system integration

- Improve browser installation, offline launch and recovery before shipping native packages.
- Explore iOS and Android share targets, camera import and **Open in Portal** from other apps. Validate permissions, interrupted uploads and background restrictions on hardware.
- Evaluate signed macOS and Windows apps, a desktop drop target and document associations. Investigate Linux packaging after accessibility and update checks.
- Assess cloud file pickers and nearby sharing through supported platform APIs. Test Wi-Fi discovery only with consent. Bluetooth and AirDrop support depend on available system capabilities.

## 4. Larger teams

Evaluate larger Spaces after measuring the connection and relay costs of more participants. Consider version history, shared folders, presence controls and comment threads. Require clear ownership, moderation, removal and portability rules before expanding access.

## Product principles

- Preserve the fast, account-free path.
- Keep the Board central and advanced controls contextual.
- Show failed or pending transfers honestly.
- Measure admission to first visible item separately from delivery of subsequent changes.
- Treat an emulator run and a physical device test as different evidence.
