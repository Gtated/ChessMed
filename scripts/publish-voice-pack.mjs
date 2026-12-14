// Publishes one VOICE PACK (a non-English voice language) for the Android app to download.
// Usage:  node scripts/publish-voice-pack.mjs <lang>      (or: npm run voices:publish -- hi)
//
//  1. Reads public/audio/<lang>/**/*.mp3 (the source clips, also used by the website).
//  2. Shrinks each clip like the app build does (mono, 22.05 kHz, 32 kbps; scripts/audio-shrink.mjs).
//     Without the dev package ffmpeg-static the clips are published as they are (bigger) and a note is printed.
//  3. Writes app-updates/public/voice-packs/<lang>/files/<sha256>.mp3 (named by content, so they never change)
//     and app-updates/public/voice-packs/<lang>/manifest.json. `version` goes up only when something changed.
//     Hashed files that no manifest uses any more are deleted.
//  4. Prints the size, what changed (added / changed / removed clips) and the deploy command. It does NOT deploy.
// The app side is src/native/voicePacks.ts. The website is not touched.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { loadFfmpeg, shrinkVoice } from './audio-shrink.mjs';

// Display names (the language's own word, then English). Add a line here for each new language.
const NAMES = { hi: 'हिंदी (Hindi)', kn: 'ಕನ್ನಡ (Kannada)', ta: 'தமிழ் (Tamil)', te: 'తెలుగు (Telugu)' };

const lang = (process.argv[2] || '').trim();
function stop(msg) { console.error(`\n${msg}\n`); process.exit(1); }
if (!/^[a-z]{2}$/.test(lang) || lang === 'en') stop('Usage: npm run voices:publish -- <lang>   (e.g. hi). English is built into the app, it has no pack.');
const SRC = join('public', 'audio', lang);
if (!existsSync(SRC)) stop(`${SRC} not found: no clips for "${lang}".`);
const OUT = join('app-updates', 'public', 'voice-packs', lang);
const FILES = join(OUT, 'files');
const MANIFEST = join(OUT, 'manifest.json');

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else if (e.isFile() && e.name.toLowerCase().endsWith('.mp3')) out.push(p);
  }
  return out;
}

const ffmpeg = await loadFfmpeg();
if (!ffmpeg) console.warn('Note: ffmpeg-static is not installed, so clips are published at full size (npm install --save-dev ffmpeg-static makes them about half).');

let prev = null;
try { prev = JSON.parse(readFileSync(MANIFEST, 'utf8')); } catch { /* first pack */ }

mkdirSync(FILES, { recursive: true });
const files = {};
let totalBytes = 0;
const src = walk(SRC).sort();
for (const f of src) {
  const path = relative(SRC, f).split(sep).join('/');
  const out = shrinkVoice(readFileSync(f), `${lang}/${path}`);
  const hash = createHash('sha256').update(out).digest('hex');
  const dest = join(FILES, `${hash}.mp3`);
  if (!existsSync(dest)) writeFileSync(dest, out);
  files[path] = { hash, bytes: out.length };
  totalBytes += out.length;
}

// What changed since the last version
const before = prev?.files || {};
const added = Object.keys(files).filter((p) => !before[p]);
const changed = Object.keys(files).filter((p) => before[p] && before[p].hash !== files[p].hash);
const removed = Object.keys(before).filter((p) => !files[p]);
const same = prev && !added.length && !changed.length && !removed.length;
const version = same ? prev.version : (prev?.version || 0) + 1;

const manifest = { lang, name: NAMES[lang] || lang, version, totalBytes, files };
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + '\n');

// Delete hashed files no manifest uses any more (any language's pack).
const used = new Set();
const packsDir = join('app-updates', 'public', 'voice-packs');
for (const l of readdirSync(packsDir)) {
  try { Object.values(JSON.parse(readFileSync(join(packsDir, l, 'manifest.json'), 'utf8')).files).forEach((x) => used.add(`${l}/${x.hash}`)); } catch { /* not a pack */ }
}
let deleted = 0;
for (const name of readdirSync(FILES)) {
  if (!used.has(`${lang}/${name.replace(/\.mp3$/, '')}`)) { rmSync(join(FILES, name), { force: true }); deleted++; }
}

const mb = (n) => (n < 102400 ? `${Math.max(1, Math.round(n / 1024))} KB` : (n / 1048576).toFixed(1) + ' MB');
const list = (title, arr) => { if (arr.length) console.log(`  ${title} (${arr.length}): ${arr.slice(0, 12).join(', ')}${arr.length > 12 ? `, ... and ${arr.length - 12} more` : ''}`); };
console.log(`\nVoice pack "${manifest.name}": ${src.length} clips, ${mb(totalBytes)}, version ${version}${same ? ' (nothing changed)' : prev ? ` (was ${prev.version})` : ' (first version)'}`);
list('Added', prev ? added : []);
list('Changed', changed);
list('Removed', removed);
if (deleted) console.log(`  Deleted ${deleted} old file(s) no manifest uses.`);
if (!same && prev) {
  const upd = [...added, ...changed].reduce((n, p) => n + files[p].bytes, 0);
  console.log(`  Players who have version ${prev.version} download ${mb(upd)}.`);
}
console.log(`\nWritten to ${OUT.split(sep).join('/')}/. Check it, then deploy it yourself with:\n  firebase deploy --only hosting:app-updates\n`);
