// Shrinks the web files that go INTO THE ANDROID APP (never the website's files).
// Runs on the app's own copy, android/app/src/main/assets/public, right after `cap sync` copied dist/ there,
// so public/ (shared with chessmed.com) and dist/ (the website build) are never changed.
// Every file keeps its name, so no code or links change.
//  - Photos (.jpg .jpeg .jfif .png .webp): longest side at most MAX_PX (default 800), same format
//    (JPEG quality 78, PNG max compression, WebP quality 78). App icons are skipped.
//  - Voice clips (audio/**/*.mp3, not audio/sfx/): mono MP3, 22.05 kHz, 32 kbps.
//  - Leftovers: audio/sfx/choices/ (unused sound takes) is removed from the app copy.
//  - Voice packs: every non-English voice folder (audio/<lang>/, e.g. audio/hi/) is removed from the app copy.
//    Those clips are downloaded inside the app as voice packs (scripts/publish-voice-pack.mjs, src/native/voicePacks.ts).
//    public/audio/<lang>/ stays in the repo (the packs' source) and on the website.
//  - A file is only replaced when the new one is smaller.
// Results are cached in node_modules/.cache/shrink-app-assets (by file content), so later builds are fast.
// Usage: node scripts/shrink-app-assets.mjs [folder] [--max 800]
// Needs the dev packages `sharp` and `ffmpeg-static`; without them it prints a note and changes nothing.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep, extname, basename } from 'node:path';
import { AUDIO_SETTINGS, loadFfmpeg, shrinkVoice } from './audio-shrink.mjs';

const args = process.argv.slice(2);
const maxAt = args.indexOf('--max');
const MAX_PX = maxAt > -1 ? Number(args[maxAt + 1]) : 800;
const dirArg = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--max');
const ROOT = resolve(dirArg || 'android/app/src/main/assets/public');
const CACHE = resolve('node_modules/.cache/shrink-app-assets');

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.jfif', '.png', '.webp']);
const ICON = /^(pwa-|apple-touch|favicon|icon|maskable|android-chrome|mstile)/i;

if (!existsSync(ROOT)) {
  console.error(`shrink-app-assets: ${ROOT} not found (run cap sync first).`);
  process.exit(1);
}
const safeRoot = ROOT.split(sep).join('/');
if (!safeRoot.includes('/android/app/src/main/assets/') && !args.includes('--any-folder')) {
  // Guard: never shrink public/ or dist/ (the website) by mistake.
  console.error(`shrink-app-assets: refusing to change ${ROOT}. It only works on the Android app copy (add --any-folder to override).`);
  process.exit(1);
}

// 0. Voice packs: take every non-English voice folder (audio/<2-letter lang>/) out of the app copy.
//    Runs even when the shrink tools are missing, so the AAB and live updates never carry the packs.
{
  const audioDir = join(ROOT, 'audio');
  const sizeOf = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? sizeOf(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
  let saved = 0; const langs = [];
  if (existsSync(audioDir)) {
    for (const e of readdirSync(audioDir, { withFileTypes: true })) {
      if (!e.isDirectory() || !/^[a-z]{2}$/.test(e.name) || e.name === 'en') continue;
      const d = join(audioDir, e.name);
      saved += sizeOf(d); langs.push(e.name);
      rmSync(d, { recursive: true, force: true });
    }
  }
  if (langs.length) console.log(`\nVoice packs: removed audio/${langs.join(', audio/')} from the app copy, ${(saved / 1048576).toFixed(1)} MB saved (players download them in the app).`);
}

let sharp;
try { sharp = (await import('sharp')).default; } catch { /* not installed */ }
const ffmpeg = await loadFfmpeg();
if (!sharp || !ffmpeg) {
  console.warn('shrink-app-assets: SKIPPED (app assets left full size). Install the tools once with:\n  npm install --save-dev sharp ffmpeg-static');
  process.exit(0);
}

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}
const rel = (p) => relative(ROOT, p).split(sep).join('/');
/** Report group: "audio/hi/lessons", "audio/guide", "photos (root)", ... */
function group(p) {
  const r = rel(p);
  const parts = r.split('/');
  if (parts[0] === 'audio') return parts.slice(0, parts[1] === 'hi' ? 3 : 2).join('/');
  if (parts.length === 1) return IMAGE_EXT.has(extname(r).toLowerCase()) ? 'photos (root)' : 'other (root)';
  return parts[0];
}
const sizes = {}; // group -> { before, after }
const add = (g, before, after) => { const s = (sizes[g] ||= { before: 0, after: 0 }); s.before += before; s.after += after; };

// 1. Leftovers
const choices = join(ROOT, 'audio', 'sfx', 'choices');
if (existsSync(choices)) {
  let n = 0;
  for (const f of walk(choices)) { n += statSync(f).size; }
  rmSync(choices, { recursive: true, force: true });
  add('audio/sfx/choices (removed)', n, 0);
}

mkdirSync(CACHE, { recursive: true });
const cached = (key, ext) => join(CACHE, key + ext);

async function shrinkImage(file, buf) {
  const ext = extname(file).toLowerCase();
  const img = sharp(buf, { failOn: 'none' }).rotate(); // apply EXIF rotation, so the photo stays upright
  const meta = await img.metadata();
  let pipe = img.resize({ width: MAX_PX, height: MAX_PX, fit: 'inside', withoutEnlargement: true });
  // .jfif files are JPEGs; keep each file's real format.
  const fmt = meta.format === 'jpeg' || ext === '.jpg' || ext === '.jpeg' || ext === '.jfif' ? 'jpeg' : meta.format;
  if (fmt === 'jpeg') pipe = pipe.jpeg({ quality: 78, mozjpeg: true });
  else if (fmt === 'png') pipe = pipe.png({ compressionLevel: 9, palette: false });
  else if (fmt === 'webp') pipe = pipe.webp({ quality: 78 });
  else return null; // unknown: leave it
  return pipe.toBuffer();
}


const started = Date.now();
let changed = 0, kept = 0;
for (const file of walk(ROOT)) {
  const r = rel(file);
  const ext = extname(file).toLowerCase();
  const isImage = IMAGE_EXT.has(ext) && !ICON.test(basename(file));
  const isVoice = ext === '.mp3' && r.startsWith('audio/') && !r.startsWith('audio/sfx/');
  if (!isImage && !isVoice) continue;
  const buf = readFileSync(file);
  const key = createHash('sha1').update(buf).update(isImage ? `img${MAX_PX}` : AUDIO_SETTINGS).digest('hex');
  const hit = cached(key, ext);
  let out;
  if (existsSync(hit)) out = readFileSync(hit);
  else {
    try { out = isImage ? await shrinkImage(file, buf) : shrinkVoice(buf, r); } catch (e) { console.warn(`  skipped ${r}: ${e.message}`); out = null; }
    if (!out || out.length >= buf.length) out = buf; // never make a file bigger
    writeFileSync(hit, out);
  }
  if (out.length < buf.length) { writeFileSync(file, out); changed++; } else kept++;
  add(group(file), buf.length, Math.min(out.length, buf.length));
}

// Report
const mb = (n) => (n / 1048576).toFixed(2).padStart(7) + ' MB';
const rows = Object.entries(sizes).sort((a, b) => b[1].before - a[1].before);
let tb = 0, ta = 0;
console.log(`\nshrink-app-assets (${rel(ROOT) || ROOT}): photos max ${MAX_PX}px, voices mono 22.05 kHz 32 kbps`);
console.log('Folder'.padEnd(32) + 'Before'.padStart(10) + 'After'.padStart(10));
for (const [g, s] of rows) { tb += s.before; ta += s.after; console.log(g.padEnd(32) + mb(s.before) + mb(s.after)); }
console.log('-'.repeat(52));
console.log('Total'.padEnd(32) + mb(tb) + mb(ta));
console.log(`${changed} files made smaller, ${kept} kept as they were, in ${Math.round((Date.now() - started) / 1000)} s.\n`);
