# Changelog

## v0.0.17 (2026-12-07)

### Fixed
- **Chores**: completing a recurring chore now actually schedules its next occurrence (the condition was inverted — it advanced the due date when a chore was *unchecked* and never when completed). One-time chores now disappear when completed, as intended.
- **Prescriptions**: the "next due date" now advances when a dose is completed (previously it advanced when un-completing, and never on completion).
- **Timezone/date keys**: date keys derived from `Date.toISOString()` (UTC) were replaced with local-time `YYYY-MM-DD` formatting in three places (weekly auto-habit reset key, prescription next-due-date, server date helper). Previously, users in western timezones saw dates roll over at 7 PM local instead of midnight.
- **Lint**: `npm run lint` was broken (eslint was never installed despite the script existing). ESLint + react-hooks plugin are now real devDependencies with a flat config; all 8 resulting unused-variable errors fixed.

### Security / repo hygiene
- Removed a tracked file (`api`) containing an API key from the repo index. **The key remains in public git history — revoke/rotate it.**
- Signing passwords moved out of the tracked `android/app/build.gradle` into untracked, gitignored `android/keystore.properties`.
- Untracked junk that caused merge churn: `.idea/**`, `client/dist/**` (build output), runtime SQLite DBs, old APKs, stale duplicate files (`client/vite.config.js`, `client/src/index.html`, `path/to/filename.js`), tool artifacts (`.artifacts/`, `android.2f9351c/`).
- `.gitignore` expanded to keep all of the above out permanently.

### Notes
- Release APK is signed with the same certificate as previous releases (verified: identical SHA-256 signer digest), so existing installs update in place.
- versionCode 17 / versionName 0.0.17.
- The Express+SQLite server in server/ is unused by the shipped APK (the client stores everything in IndexedDB); kept for reference.
