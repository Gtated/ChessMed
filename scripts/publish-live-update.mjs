// Publish a LIVE UPDATE of the Android app's web code (no new AAB needed).
// Usage:  node scripts/publish-live-update.mjs "What changed"
//
//  1. Stops if anything native changed since the last release AAB (android/, capacitor.config.ts, Capacitor
//     plugins), compared with app-updates/native-build.json (written by `npm run android:aab`).
//  2. Builds the app exactly like the AAB build (`npm run android:sync`: vite build, cap sync, image/audio
//     shrink, app-only index.html fixes), then zips the app's own copy android/app/src/main/assets/public.
//  3. Writes app-updates/public/bundles/<version>.zip and app-updates/public/latest.json
//     (version = <versionName>-live.<n>), keeps only the last 3 bundles.
//  4. Prints the deploy command. It does NOT deploy: run it yourself after checking.
// The website (chessmed.com) is not touched: this only reads the app copy and writes into app-updates/.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import { gitCommit, gradleVersion, nativeChanges, nativeFingerprint } from './native-fingerprint.mjs';

const UPDATE_HOST = 'https://chessmed-app-updates.web.app';
const OUT = 'app-updates/public';
const APP_WEB = 'android/app/src/main/assets/public';
const KEEP_BUNDLES = 3;
// --skip-native-check: owner's explicit choice to publish web code even though native files changed since the
// last AAB. Those native changes do NOT reach phones until the next AAB; the web code must still work without them.
const SKIP_NATIVE = process.argv.includes('--skip-native-check');
const notes = process.argv.slice(2).filter((a) => a !== '--skip-native-check').join(' ').trim();

function stop(msg) { console.error(`\n${msg}\n`); process.exit(1); }

if (!notes) stop('Usage: node scripts/publish-live-update.mjs "What changed"');
if (!existsSync('app-updates/native-build.json')) {
  stop('No app-updates/native-build.json yet. Build a release AAB first (npm run android:aab); live updates only reach phones with that AAB or newer.');
}
const nativeBuild = JSON.parse(readFileSync('app-updates/native-build.json', 'utf8'));

function guard(when) {
  const changes = nativeChanges(nativeBuild);
  if (changes.length && SKIP_NATIVE) {
    console.warn(`\nWARNING (--skip-native-check): ${changes.length} native change(s) since AAB ${nativeBuild.versionCode}${when} are NOT in this live update; they need the next AAB.\n`);
    return;
  }
  if (changes.length) {
    stop(`This change needs a new AAB, not a live update.\nNative changes since AAB ${nativeBuild.versionName} (${nativeBuild.versionCode})${when}:\n  - ${changes.slice(0, 20).join('\n  - ')}${changes.length > 20 ? `\n  ... and ${changes.length - 20} more` : ''}`);
  }
}

// 1. Native-change guard (before the build, and again after cap sync in case it regenerated native files).
guard('');
const { versionCode, versionName } = gradleVersion();
if (versionCode !== nativeBuild.versionCode || versionName !== nativeBuild.versionName) {
  stop(`build.gradle says ${versionName} (${versionCode}) but the last AAB was ${nativeBuild.versionName} (${nativeBuild.versionCode}). This change needs a new AAB, not a live update.`);
}

// 2. Build exactly like the AAB build.
console.log('Building the app (npm run android:sync)...');
const win = process.platform === 'win32';
const build = spawnSync(win ? 'npm.cmd' : 'npm', ['run', 'android:sync'], { stdio: 'inherit', shell: win });
if (build.status !== 0) stop('Build failed: nothing was published.');
guard(' (after cap sync)');
if (!existsSync(join(APP_WEB, 'index.html'))) stop(`${APP_WEB}/index.html is missing after the build.`);

// 3. Version: <versionName>-live.<n>, n counts up per AAB versionName.
let n = 1;
try {
  const prev = JSON.parse(readFileSync(join(OUT, 'latest.json'), 'utf8'));
  const m = /^(.*)-live\.(\d+)$/.exec(prev.version || '');
  if (m && m[1] === versionName) n = Number(m[2]) + 1;
} catch { /* first live update */ }
const version = `${versionName}-live.${n}`;

// Zip with index.html at the root, no hidden files (a small ZIP writer: no extra npm package needed).
function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else if (e.isFile()) out.push(p);
  }
  return out;
}
function makeZip(root) {
  const files = walk(root).map((p) => ({ abs: p, name: relative(root, p).split(sep).join('/') })).sort((a, b) => a.name.localeCompare(b.name));
  const chunks = [];
  const central = [];
  let offset = 0;
  const DOS_TIME = 0, DOS_DATE = (2026 - 1980) << 9 | 1 << 5 | 1; // fixed date: same files -> same zip
  for (const f of files) {
    const data = readFileSync(f.abs);
    const deflated = deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const name = Buffer.from(f.name, 'utf8');
    const crc = crc32(data) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(useDeflate ? 8 : 0, 8); local.writeUInt16LE(DOS_TIME, 10); local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(useDeflate ? 8 : 0, 10); cen.writeUInt16LE(DOS_TIME, 12); cen.writeUInt16LE(DOS_DATE, 14);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(name.length, 28); cen.writeUInt32LE(offset, 42);
    chunks.push(local, name, body);
    central.push(cen, name);
    offset += local.length + name.length + body.length;
  }
  const cenBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cenBuf.length, 12); end.writeUInt32LE(offset, 16);
  if (files.length > 0xffff || offset > 0xffffffff) stop('The bundle is too big for a simple zip.');
  return { zip: Buffer.concat([...chunks, cenBuf, end]), count: files.length };
}

const { zip, count } = makeZip(APP_WEB);
const checksum = createHash('sha256').update(zip).digest('hex');

// 4. Write the bundle + manifest, keep the last few bundles.
mkdirSync(join(OUT, 'bundles'), { recursive: true });
writeFileSync(join(OUT, 'bundles', `${version}.zip`), zip);
writeFileSync(join(OUT, 'latest.json'), JSON.stringify({
  version,
  url: `${UPDATE_HOST}/bundles/${version}.zip`,
  checksum,
  minNativeVersionCode: nativeBuild.versionCode,
  notes,
  commit: gitCommit(),
  publishedAt: new Date().toISOString(),
}, null, 2) + '\n');

const bundles = readdirSync(join(OUT, 'bundles'))
  .filter((f) => f.endsWith('.zip'))
  .map((f) => ({ f, t: statSync(join(OUT, 'bundles', f)).mtimeMs }))
  .sort((a, b) => b.t - a.t);
for (const { f } of bundles.slice(KEEP_BUNDLES)) rmSync(join(OUT, 'bundles', f));

// 5. What to do next (not run here).
const mb = (zip.length / 1024 / 1024).toFixed(1);
console.log(`
Live update ready: ${version}  (${count} files)
  Zip:      ${OUT}/bundles/${version}.zip
  Size:     ${mb} MB  <- what each phone downloads
  sha256:   ${checksum}
  For:      phones with AAB ${nativeBuild.versionName} (${nativeBuild.versionCode}) or newer
  Notes:    ${notes}

To publish it, run this yourself:
  firebase deploy --only hosting:app-updates

Phones pick it up on their next launch (or when reopened after an hour) and switch on the start after that.`);
