---
description: Sync the web build into Android and build a debug APK (installs it if a phone/emulator is connected)
---
1. Run `npm run build`. If it fails, fix the cause in `src/` (never weaken the website) and rerun.
2. Run `npm run android:apk`. If Gradle fails, read the first error lines and fix the cause.
3. Print the full path of the APK in `android/app/build/outputs/apk/debug/`.
4. Run `adb devices`; if a device is listed, run `adb install -r` with that APK and tell me to open the app.
5. Finish with 3 short lines: what changed, whether it built, what I should check on the phone.
