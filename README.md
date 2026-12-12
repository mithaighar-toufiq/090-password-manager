# #90 Password Manager — Beginner

An encrypted password vault that runs entirely in your browser. Nothing is ever sent anywhere.

## Features
- Master password unlock; first run creates the vault, later runs unlock it
- Real encryption: AES-GCM-256 with a key derived from your master password via PBKDF2 (150,000 iterations, SHA-256, random 16-byte salt, fresh random IV on every save)
- Only the encrypted vault is stored in `localStorage` — plain passwords exist only in tab memory while unlocked
- Add / edit / delete entries (site, username, URL, password, notes), live search
- Show/hide per entry, copy password to clipboard
- Strong password generator (20 characters, cryptographically random)
- Lock now button + auto-lock after 5 minutes of inactivity

## How to run
Double-click `index.html`. Works fully offline via `file://` in a modern browser (WebCrypto needs a secure context; `file://` counts as one in Chrome/Firefox).

## Tech
Single self-contained HTML file, inline CSS + vanilla JavaScript, WebCrypto API. No libraries, no CDN, no network calls.

## Honest limitations
- **Forget the master password and the vault is gone forever.** There is no reset, no recovery, no backdoor — that is what real encryption means.
- The vault lives in this browser's local storage on this device only: no sync, and clearing site data deletes it. Keep a backup of anything critical.
- While unlocked, anyone using this unlocked tab can see entries; auto-lock reduces but does not remove that risk. A compromised device/browser defeats any password manager.
- This is a learning project. For real daily use, a maintained manager (Bitwarden, KeePass) adds audited code, sync, autofill and backups.

Built by MITHAIGHAR TOUFIQ
