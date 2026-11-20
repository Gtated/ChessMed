// Run after `cap add android` / `cap sync`. Idempotent. Adds what Capacitor's template doesn't:
//  - notification + network permissions in AndroidManifest.xml
//  - versionCode / versionName in android/app/build.gradle
// Usage: ANDROID_VERSION_CODE=101 ANDROID_VERSION_NAME=1.0.1 node scripts/android-postsetup.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const manifest = 'android/app/src/main/AndroidManifest.xml';
const gradle = 'android/app/build.gradle';

if (!existsSync(manifest)) {
  console.error('android/ not found. Run `npm run android:add` first.');
  process.exit(1);
}

let m = readFileSync(manifest, 'utf8');
const perms = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.VIBRATE',
];
for (const perm of perms) {
  if (!m.includes(perm)) m = m.replace('</manifest>', `    <uses-permission android:name="${perm}" />\n</manifest>`);
}
writeFileSync(manifest, m);

if (existsSync(gradle)) {
  let g = readFileSync(gradle, 'utf8');
  const code = process.env.ANDROID_VERSION_CODE || '100'; // must be higher than your last Play upload
  const name = process.env.ANDROID_VERSION_NAME || '1.0.0';
  g = g.replace(/versionCode\s+\d+/, `versionCode ${code}`).replace(/versionName\s+"[^"]*"/, `versionName "${name}"`);
  writeFileSync(gradle, g);
  console.log(`versionCode=${code} versionName=${name}`);
}
console.log('Android post-setup done.');
