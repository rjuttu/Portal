# Privacy and limits

Portal is a web preview for people who trust each other. Use sample content while evaluating it. Anyone can open the website. A person still needs a current invitation and host approval to enter a Space.

## Before admitting a device

- Check the comparison phrase on both devices. Display names and generated aliases are self-selected, not proof of identity.
- A Board invitation defaults to editing and the approver can change the role. Quick Send’s Connect a device creates a transfer-only code. That code cannot grant Board access at admission. Members still see participant labels and presence. Earlier host items are excluded unless the host opts in during admission. Transfer only allows direct file delivery without automatic Board synchronization. Start a fresh Board if any items should stay private. The joining browser’s previous local items are excluded from automatic sharing.
- Use **Settings → Manage users** to change access or remove someone, then press **Save**. Locking stops new requests. Existing participants keep access until removed or the Space ends.
- The host can also select a participant in **People** and save their access. View permits reading and exporting, Comment adds feedback to host items, and Edit permits board changes.
- A recipient can retain received material. Revoking access cannot recall a download or screenshot.

Quick Send keeps the staged queue in tab memory until cleared, reloaded or closed. It sends originals to the chosen participant. Received items can persist in that browser. Folder selection stages files individually and does not reconstruct the directory tree. Quick Send can have up to four small files awaiting receipts at once. Cancel cannot recall data already sent. Retrying uses the same item identifiers to suppress duplicates while the receiving Space and sender identity remain intact. A reload or new Space can lose this protection. A receipt means the receiving app verified the bytes. It does not confirm a download or durable save.

Role and membership checks run at the coordinator and in receiving clients. The coordinator cannot inspect encrypted Board operations. Use current, compatible clients and trusted participants. A participant can redistribute their own copies. An old client may still broadcast earlier items.

## Data lifecycle

| Location | Data | Lifetime |
| --- | --- | --- |
| Browser tab | Items, drawing previews and undo history | In memory while the page is open |
| Browser storage | Current and recent Boards, original files, drawings, appearance, alias, chosen presence color and cached application assets | Until cleared or evicted by the browser |
| Coordinator | Space membership, keys for negotiation, invitation state, connection signals and rate-limit data | Temporary records with expiration and cleanup on subsequent activity |
| Fallback queue | Encrypted delivery packets and sequence metadata | Packets are removed after acknowledgment or expire after two minutes and are cleaned up on subsequent activity. Sequence metadata can remain for up to one day. |
| Your device | Downloads, ZIP archives and local Board files | Until you delete them |

Camera frames are decoded locally. The coordinator exchanges public keys. It sees connection metadata and participates in key distribution. The fallback is encrypted in the browser and has not received an independent security audit. No claim is made about the hosting provider’s infrastructure log retention.

## Current boundaries

- Up to 32 clients per Space. Invitations last five minutes. The default Space timer is one hour. Device and network capacity can limit practical group size.
- A host that stops contacting the service for about 90 seconds can lose the Space even with an indefinite timer. Background tabs and network changes can interrupt delivery.
- If IndexedDB cannot store File objects, the alternative local save path supports up to 32 MiB of files per Board. Save a portable copy before closing if local saving fails.
- Local ZIP export is capped at 128 MiB per archive. Browser memory and available storage constrain file handling.
- Simultaneous changes to one object may conflict. Some formats require opening a downloaded file in another application.
- The current Board is saved locally in this browser. Reopening it does not restore an expired Space or its participants. Browser storage can be cleared or evicted, and private browsing may discard it on close. Export important work or save a `.portal` copy. Local data can be accessed by anyone using the same browser profile.

## Invitation request limits

The preview counts failed six-digit entry requests in fixed 15-minute windows. After five failures, further attempts in that window are blocked. Requests that reach the host for approval release their slot. The existing 30-per-minute limit covers creation and entry together. These limits use a digest of the connecting address and window. Local previews without a forwarded client address share a single counter. A shared network can therefore affect several people. Only rely on a client address supplied by a trusted hosting layer.

## Hosted accounts and snapshots

The optional hosted dashboard uses ChatGPT Sites identity. The local preview has no provider sign-in. Requests to the account API use a server-derived account identifier and an account-specific request budget. Only deploy this build with PORTAL_SITE_ID set behind the Sites identity gateway. Do not forward identity headers from untrusted clients.

Creating a profile stores the display name, selected color and a random friend code. A friend request shows the sender's profile to the recipient. Either side can remove a connection. Browser labels can be forgotten but have no authority to sign in, grant access or revoke provider sessions.

Snapshot contents use Web Crypto AES-GCM in the browser with a fresh salt and IV and a passphrase-derived key. The service receives encrypted bytes, the title, timestamp and owner reference. Titles are visible to the service. Choose a unique passphrase. There is no recovery service. The preview allows 24 snapshots per account, each up to 1,000,000 bytes before encryption. Deleting a snapshot removes its hosted record. Deleting your Portal profile also removes connections, browser labels and snapshots. It leaves your ChatGPT account intact.

Opening a snapshot creates a local copy. Local Boards and original files remain in this browser after sign-out or profile deletion. Avoid shared browser profiles for private work. Offline browser storage and downloaded exports have their own retention.

## Optional feedback

The form sends answers only after submission. Do not include personal files, codes or private Board data. Depending on configuration, submissions use the database or an external email form provider. The database path removes rows over 30 days old during subsequent submissions. Email and provider retention are separate and unverified. Diagnostics in Settings are generated locally. Copying them puts the displayed text on the clipboard.
