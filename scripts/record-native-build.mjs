// Run right after a release AAB is built (`npm run android:aab` does it). Saves which native code that AAB
// contains to app-updates/native-build.json, so scripts/publish-live-update.mjs can tell whether a change
// still fits in a live update or needs a new AAB. Commit app-updates/native-build.json with the version bump.
import { mkdirSync, writeFileSync } from 'node:fs';
import { gitCommit, gradleVersion, nativeFingerprint } from './native-fingerprint.mjs';

const { versionCode, versionName } = gradleVersion();
const fp = nativeFingerprint();
mkdirSync('app-updates', { recursive: true });
writeFileSync('app-updates/native-build.json', JSON.stringify({
  versionCode,
  versionName,
  commit: gitCommit(),
  builtAt: new Date().toISOString(),
  ...fp,
}, null, 2) + '\n');
console.log(`Saved app-updates/native-build.json: AAB ${versionName} (${versionCode}), ${Object.keys(fp.files).length} native files, ${Object.keys(fp.plugins).length} plugins.`);
