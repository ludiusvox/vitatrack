# Changelog

## v0.0.18 (2026-12-28)

### Added
- **Today alert**: a persistent Android notification for every task subgroup (five Bedroom time slots plus Hygiene, Chores, Auto, Medications, and Prescriptions). It updates in the shade when tasks are completed and cancels notifications for groups that are cleared. Each recurring item includes its remaining time in the notification text.
- **Hygiene repeat periods**: every hygiene task now has a repeat-days field (1 = daily, 2 = every other day, 7 = weekly, 14 = every two weeks, etc.). The checklist shows a progress bar and countdown to the next due time, and completing a task timestamps it so the next due date is accurate.
- **Auto habit cooldown**: completing an auto habit starts a 3-day cooldown. The habit moves to a cooldown section with a countdown, disappears from the Today alert, and returns automatically when the cooldown expires (this covers Car clean).
- **Bedroom slot normalization**: the five Bedroom groups are now 9:00 AM, 12:00 PM, 3:00 PM, 6:00 PM, and 9:00 PM. Existing tasks in the old 12:00 AM bucket are migrated to 12:00 PM.

### Fixed
- **Hygiene saves**: completion logs and task definitions are written in one update, so toggling a task no longer gets overwritten by a stale save and the Today alert stops showing completed items.
- **Hygiene repeat edits**: blurring a task's repeat field now commits the value currently in the field instead of the value from when the row rendered, so quick edits don't revert to the old period.
- **Today alert data**: recurring hygiene items, auto habits on cooldown, and completed tasks are excluded from the alert; the in-app panel and the notification stay in sync.
- **Today alert permission**: the Android permission prompt now calls Capacitor 8's `requestPermissions()` (the previous singular `requestPermission()` doesn't exist), so enabling the alert actually shows the system permission dialog instead of failing silently.

### Tests
- `npm run build` and `npm run lint` pass.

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
