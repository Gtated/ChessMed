# ChessMed Android app (Capacitor) — runbook

The website and the app are ONE codebase and ONE `vite build`. At startup `src/main.tsx` checks
`Capacitor.isNativePlatform()`: on the web it renders `<App />` exactly as before; inside the app it lazily loads
`src/native/*` (bottom tabs, dashboard, native auth/push). Nothing in `src/native` is loaded by the website.

## 0. Prerequisites
Node 20+, JDK 21 (your Capacitor Gradle config targets Java 21), Android Studio with an SDK.

## 1. Install & generate the Android project
```bash
git checkout -b feature/capacitor-app      # or apply the provided patch on a branch
rm -rf android                              # the committed android/ folder is incomplete; regenerate it
npm install
npm run build
npm run android:add                         # = cap add android + permissions/version patch
```
`capacitor.config.ts` uses `appId: com.chessmed.twa` (your existing Play package). Change it before `android:add` if
you want a separate listing.

## 2. Firebase (required for Google sign-in + push)
1. Firebase console → project `chessmed-bb8d2` → Project settings → **Add app → Android**, package `com.chessmed.twa`.
2. Add SHA-1 and SHA-256 fingerprints for: (a) your debug key (`./gradlew signingReport`), (b) your **Play upload key**,
   (c) the **Play App Signing key** (Play Console → Test and release → App integrity → App signing).
3. Authentication → Sign-in method → Google must be enabled (it already is for the website).
4. Download `google-services.json` → place at `android/app/google-services.json` (git-ignored).
5. Push: Firebase → Cloud Messaging is on by default. Tokens are saved to `play_users/{uid}.fcmToken`.
   Sending needs a server job (e.g. an admin route using the existing `firebase-admin` + Cloud Scheduler). Not included yet.

## 3. Cloud Run
Deploy the updated `server.ts` (adds `/api` CORS for origins `https://localhost` and `capacitor://localhost` only).
Same-origin website requests are unaffected. If your API is not on `https://chessmed.com`, build with
`VITE_API_BASE_URL=https://your-api-host`.

## 4. Build & test
```bash
npm run android:sync          # vite build + cap sync + post-setup
npm run android:open          # Android Studio → run on device/emulator
# or: npm run android:apk     # debug APK in android/app/build/outputs/apk/debug
```

## 5. Release to Google Play
1. Bump version: `ANDROID_VERSION_CODE=<last upload + 1> ANDROID_VERSION_NAME=2.0.0 npm run android:sync`
   (default versionCode is 100; it must exceed your last TWA upload).
2. Sign with your **upload key** (Android Studio → Build → Generate Signed Bundle) or `npm run android:aab` with a signingConfig.
3. Upload the `.aab` to **Internal testing** first, then Closed → Production (staged rollout).
4. Update Play Console: Data safety form, privacy policy URL, notification permission, new screenshots.
5. Keep `/.well-known/assetlinks.json` if you still want chessmed.com links to open the app.

## 6. On-device checklist (not verifiable without a device)
- Google sign-in, email sign-in, guest.
- Android back button on every tab, inside a game (asks to leave), double-back to exit from Home.
- Edge-to-edge insets on Android 15 (status bar and gesture bar areas).
- Arena / Puzzles / Storm layout (existing screens run inside the new shell with tightened top spacing).
- Shop page: XP top-up is disabled in the app; check no dead "Buy XP" buttons remain.
- Notifications permission prompt appears ~4s after a signed-in (non-guest) user opens the app.
