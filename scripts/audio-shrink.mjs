// Shared by shrink-app-assets.mjs (the app copy) and publish-voice-pack.mjs (voice packs):
// re-encodes one voice clip to mono MP3, 22.05 kHz, 32 kbps. Results are cached by file content in
// node_modules/.cache/shrink-app-assets, so later runs are fast. Never returns a bigger file than it got.
// Needs the dev package `ffmpeg-static`; loadFfmpeg() returns null without it (callers then keep clips as they are).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import os from 'node:os';

export const AUDIO_SETTINGS = '-ac 1 -ar 22050 -b:a 32k'; // part of the cache key
export const CACHE = resolve('node_modules/.cache/shrink-app-assets');

let ffmpeg; // undefined = not looked up yet, null = not installed
export async function loadFfmpeg() {
  if (ffmpeg === undefined) {
    try { ffmpeg = (await import('ffmpeg-static')).default || null; } catch { ffmpeg = null; }
  }
  return ffmpeg;
}

/** Re-encodes one MP3 (buffer). `label` is only for warnings. Needs loadFfmpeg() first; returns buf without ffmpeg. */
export function shrinkVoice(buf, label = 'clip') {
  if (!ffmpeg) return buf;
  mkdirSync(CACHE, { recursive: true });
  const key = createHash('sha1').update(buf).update(AUDIO_SETTINGS).digest('hex');
  const hit = join(CACHE, key + '.mp3');
  if (existsSync(hit)) { const c = readFileSync(hit); return c.length < buf.length ? c : buf; }
  const src = join(os.tmpdir(), `shrink-in-${process.pid}-${Math.random().toString(36).slice(2)}.mp3`);
  const tmp = join(os.tmpdir(), `shrink-${process.pid}-${Math.random().toString(36).slice(2)}.mp3`);
  writeFileSync(src, buf);
  const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', src, '-map_metadata', '-1', '-vn',
    ...AUDIO_SETTINGS.split(' '), '-codec:a', 'libmp3lame', tmp]);
  rmSync(src, { force: true });
  let out = null;
  if (r.status !== 0 || !existsSync(tmp)) console.warn(`  could not re-encode ${label}: ${String(r.stderr).slice(0, 200)}`);
  else { out = readFileSync(tmp); rmSync(tmp, { force: true }); }
  if (!out || out.length >= buf.length) out = buf; // never make a file bigger
  writeFileSync(hit, out);
  return out;
}
