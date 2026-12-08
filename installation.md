# Installation & Deployment Guide

This guide covers setting up the development environment, running the app locally, and packaging it for Android.

## Prerequisites
- [Node.js](https://nodejs.org/) (v18 or newer recommended)
- npm or yarn package manager
- [Android Studio](https://developer.android.com/studio) (for building the APK/AAB)
- [Capacitor CLI](https://capacitorjs.com/docs/cli) (`npm install -g @capacitor/cli @capacitor/core`)

## 1. Project Setup
```bash
npm install
```

## 2. Release Signing (required for APK builds)

Release builds read signing credentials from the untracked, gitignored file
`android/keystore.properties`. Create it on any machine that builds releases:

```properties
storePassword=<store password>
keyPassword=***
keyAlias=vitatrack
```

The keystore itself (`vitatrack-release.jks`, repo root) must be present.
Without `android/keystore.properties`, `gradlew :app:assembleRelease` fails
with a clear error instead of silently producing an unsigned build.

## 3. Build the Android APK

```bash
npm run lint          # eslint (0 errors required)
npm run build         # vite -> client/dist
npx cap sync android  # copy dist into the Android assets
cd android && ./gradlew.bat :app:assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

## 4. Version Bump Checklist

Every release touches all of these in one commit:
- `package.json` version
- `android/app/build.gradle` versionCode (monotonically increasing) and versionName
- `CHANGELOG.md`

