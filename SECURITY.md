# Security Policy

Folio stores personal financial data, so we take security reports seriously.

## Supported versions

Only the latest release on `main` receives security fixes.

## Reporting a vulnerability

**Do not open a public issue for a security problem.**

Report it privately through GitHub: go to the repository's **Security** tab and click **Report a vulnerability** ([direct link](https://github.com/Muzammil8989/folio/security/advisories/new)).

Please include:

- what the problem is and what an attacker could do with it
- steps to reproduce, or a proof of concept
- the app version, platform (iOS, Android or web) and device

You should get a reply within 7 days. We will keep you updated while we work on a fix and will credit you in the advisory unless you ask us not to.

## Security model

Folio has no server and no account. Everything below happens on the device.

**What is protected**

- **App lock (iOS and Android).** A 4-digit PIN, optionally with biometrics. The PIN is stored as a salted, iterated SHA-256 hash in the iOS Keychain / Android Keystore (expo-secure-store). Wrong guesses lock the keypad for 1 minute, rising to 24 hours, and moving the clock doesn't shorten a lockout.
- **Fail closed.** If the security settings can't be read, the app stays locked and offers a retry or the device passcode; it never opens without the lock.
- **Changing the lock.** When a PIN is set, removing or replacing it and factory reset all need the current PIN. Turning biometrics on or off needs biometric authentication.
- **Screens and notifications.** With a lock set, balances are hidden from the app switcher and screenshots, and notifications leave out names and amounts.
- **Backups.** With a backup password set, backup files are encrypted with AES-256-GCM. The key comes from the password via PBKDF2-HMAC-SHA256 with a random salt; the work factor is stored in each file. Changed or truncated files are rejected. Only the derived key is kept, in the keychain, so automatic backups don't ask for the password. Restoring checks every record's types and dates and is all-or-nothing.
- **Exports.** PDF and Excel exports escape user text, so notes and names can't inject markup or formulas.
- **Device backups.** Android cloud backup and device transfer exclude the database and the secure store.

**Known limits**

- **The database is not encrypted at rest.** The app lock guards the app, not the file. The operating system's sandbox and file encryption protect it on a normal phone; a rooted or forensically imaged device can read it.
- **Backups without a backup password are plain JSON.** The app warns about this each time one is saved.
- **The web build has no app lock.** Data is kept in the browser's storage, readable by anyone who can use that browser profile.
