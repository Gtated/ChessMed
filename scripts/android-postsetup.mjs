// Run after `cap add android` / `cap sync`. Idempotent. Adds what Capacitor's template doesn't:
//  - notification + network permissions in AndroidManifest.xml
//  - versionCode / versionName in android/app/build.gradle
// Usage: ANDROID_VERSION_CODE=101 ANDROID_VERSION_NAME=1.0.1 node scripts/android-postsetup.mjs
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';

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
  // Keep the version already in build.gradle unless one is given (a default used to reset it to 100 on every sync,
  // which Play rejects). Raise it in build.gradle before each upload; it must beat the last Play upload.
  const code = process.env.ANDROID_VERSION_CODE || g.match(/versionCode\s+(\d+)/)?.[1] || '100';
  const name = process.env.ANDROID_VERSION_NAME || g.match(/versionName\s+"([^"]*)"/)?.[1] || '1.0.0';
  g = g.replace(/versionCode\s+\d+/, `versionCode ${code}`).replace(/versionName\s+"[^"]*"/, `versionName "${name}"`);
  writeFileSync(gradle, g);
  console.log(`versionCode=${code} versionName=${name}`);
}
// The website's PWA service worker must NOT run inside the app: it caches old bundles, so a newly installed
// APK would keep showing the previous version. vite-plugin-pwa injects registerSW.js into dist/index.html,
// which Capacitor copies into the app. Here we (1) remove that script from the APP's copy only and
// (2) replace the app's sw.js with a self-destroying worker, so phones that already have the old worker
// clear its cache, unregister it and reload once with the real files. dist/ (the website) is untouched.
const pub = 'android/app/src/main/assets/public';
if (existsSync(`${pub}/index.html`)) {
  let html = readFileSync(`${pub}/index.html`, 'utf8');
  html = html.replace(/<script[^>]*src="\/registerSW\.js"[^>]*><\/script>/g, '');
  html = html.replace(/<link rel="manifest"[^>]*>/g, '');
  // External scripts without `async` block the first paint until they load. With a slow or no connection
  // the app showed a blank screen for up to a minute. The app never needs Razorpay at startup.
  html = html.replace(/<script src="(https:\/\/checkout\.razorpay\.com\/[^"]+)"><\/script>/g, '<script async src="$1"></script>');

  // The site CSS starts with @import url(https://fonts.googleapis.com/...). That blocks the whole stylesheet,
  // and with it the app's JS, until Google Fonts answers (or times out offline). In the APP's copy, move the
  // font to a non-blocking <link> (same font when online; system fallback font when offline).
  const fontUrls = new Set();
  for (const f of readdirSync(`${pub}/assets`).filter((n) => n.endsWith('.css'))) {
    const p = `${pub}/assets/${f}`;
    const css = readFileSync(p, 'utf8');
    // Matches both @import url(https://fonts...) and the minified @import"https://fonts...";
    const out = css.replace(/@import\s*(?:url\()?\s*["']?(https:\/\/fonts\.googleapis\.com\/[^"')]+)["']?\s*\)?\s*;?/g, (_m, url) => { fontUrls.add(url); return ''; });
    if (out !== css) writeFileSync(p, out);
  }
  if (fontUrls.size && !html.includes('data-app-fonts')) {
    const links = [...fontUrls].map((u) => `<link data-app-fonts rel="stylesheet" href="${u.replace(/&amp;/g, '&').replace(/&/g, '&amp;')}" media="print" onload="this.media='all'">`).join('');
    html = html.replace('</head>', `${links}</head>`);
  }
  writeFileSync(`${pub}/index.html`, html);
  writeFileSync(`${pub}/registerSW.js`, '/* disabled in the Android app */\n');
  writeFileSync(`${pub}/sw.js`, [
    '// Android app: self-destroying service worker (replaces the website PWA worker).',
    "self.addEventListener('install', () => self.skipWaiting());",
    "self.addEventListener('activate', (event) => {",
    '  event.waitUntil((async () => {',
    '    const keys = await caches.keys();',
    '    await Promise.all(keys.map((k) => caches.delete(k)));',
    '    await self.registration.unregister();',
    "    const clients = await self.clients.matchAll({ type: 'window' });",
    '    clients.forEach((c) => c.navigate(c.url));',
    '  })());',
    '});',
    '',
  ].join('\n'));
  console.log('App copy: PWA service worker disabled.');
}

console.log('Android post-setup done.');
