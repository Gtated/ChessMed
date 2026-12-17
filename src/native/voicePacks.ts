/**
 * App-only: VOICE PACKS. English voices are built into the app; every other voice language (VOICE_LANGUAGES in
 * voiceSettings.ts) is downloaded only by the players who pick it.
 *
 * Hosting (scripts/publish-voice-pack.mjs, deployed with the live updates):
 *   <PACK_HOST>/<lang>/manifest.json          { lang, name, version, totalBytes, files: { "lessons/x.mp3": { hash, bytes } } }
 *   <PACK_HOST>/<lang>/files/<sha256>.mp3     named by content, never changes
 * On the phone (Directory.Data): voice-packs/<lang>/<path>, e.g. voice-packs/hi/lessons/val-01.mp3.
 * What is installed is kept in localStorage `cm_vp_<lang>` ({ version, ready, files: { path: hash } }), saved while
 * downloading, so an interrupted download goes on where it stopped. Only missing / changed files are fetched.
 *
 * clipUrl(lang, 'lessons/x.mp3') -> the local file's URL, or null when that clip isn't downloaded. The players
 * (guideVoice.ts, botVoice.ts, StoryFilm) then show the bubble text with no voice: never an English clip under a
 * Hindi bubble.
 */
import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { voiceLang, voiceLanguage, VOICE_SETTINGS_EVENT } from '../shared/voice/voiceSettings';

export const PACK_HOST = 'https://chessmed-app-updates.web.app/voice-packs';
const PARALLEL = 4;
const RETRIES = 2;
const SAVE_EVERY = 8; // files between saves of the installed record
const BASE_KEY = 'cm_vp_base'; // file:// URI of Directory.Data, so clipUrl can work without waiting
const AUTO_KEY = (lang: string) => `cm_vp_auto_${lang}`;
const recKey = (lang: string) => `cm_vp_${lang}`;
export const VOICE_PACK_EVENT = 'cm:voice-pack';

interface Manifest { lang: string; name: string; version: number; totalBytes: number; files: Record<string, { hash: string; bytes: number }>; }
interface Installed { version: number; ready: boolean; files: Record<string, string>; }

export type PackState = 'built-in' | 'not-downloaded' | 'downloading' | 'ready' | 'update-available';
export interface PackStatus {
  state: PackState;
  /** Whole pack size (from the manifest), or null before it was fetched. */
  totalBytes: number | null;
  /** What a download / update still has to fetch, or null before the manifest was fetched. */
  needBytes: number | null;
  /** 0..1 while downloading. */
  progress: number;
  /** The last download stopped with an error (offline...). */
  failed: boolean;
}

// ---- small helpers ----
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const isPackLang = (lang: string) => !!voiceLanguage(lang)?.pack;
const emit = () => window.dispatchEvent(new Event(VOICE_PACK_EVENT));

const installedCache = new Map<string, Installed | null>();
function installed(lang: string): Installed | null {
  if (!installedCache.has(lang)) {
    let v: Installed | null = null;
    try { v = JSON.parse(read(recKey(lang)) || 'null'); } catch { v = null; }
    installedCache.set(lang, v && typeof v === 'object' && v.files ? v : null);
  }
  return installedCache.get(lang)!;
}
function saveInstalled(lang: string, rec: Installed | null) {
  installedCache.set(lang, rec);
  try { if (rec) localStorage.setItem(recKey(lang), JSON.stringify(rec)); else localStorage.removeItem(recKey(lang)); } catch { /* ignore */ }
}

const remote = new Map<string, Manifest>(); // last manifest fetched this session
const jobs = new Map<string, { done: number; total: number; promise: Promise<boolean> }>();
const failedLangs = new Set<string>();

let base: string | null = read(BASE_KEY);
async function ensureBase(): Promise<string> {
  if (base) return base;
  const { uri } = await Filesystem.getUri({ directory: Directory.Data, path: '' });
  base = uri.replace(/\/+$/, '');
  write(BASE_KEY, base);
  return base;
}

async function fetchManifest(lang: string): Promise<Manifest> {
  const r = await fetch(`${PACK_HOST}/${lang}/manifest.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`manifest ${r.status}`);
  const m = (await r.json()) as Manifest;
  if (!m || typeof m.version !== 'number' || !m.files) throw new Error('bad manifest');
  remote.set(lang, m);
  return m;
}

/** Files of manifest m that are missing on the phone or changed. */
function needed(lang: string, m: Manifest): string[] {
  const have = installed(lang)?.files || {};
  return Object.keys(m.files).filter((p) => have[p] !== m.files[p].hash);
}
const bytesOf = (m: Manifest, paths: string[]) => paths.reduce((n, p) => n + m.files[p].bytes, 0);

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
async function sha256(buf: ArrayBuffer): Promise<string | null> {
  try {
    const d = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch { return null; } // no WebCrypto: the size check still runs
}

// ---- public API ----

/** Where a pack stands right now (sync; sizes need a fetched manifest: see refreshPack / checkPackUpdate). */
export function packStatus(lang: string): PackStatus {
  if (!isPackLang(lang)) return { state: 'built-in', totalBytes: null, needBytes: 0, progress: 1, failed: false };
  const m = remote.get(lang) || null;
  const rec = installed(lang);
  const job = jobs.get(lang);
  const need = m ? needed(lang, m) : null;
  const needBytes = m && need ? bytesOf(m, need) : null;
  const totalBytes = m ? m.totalBytes : null;
  const failed = failedLangs.has(lang);
  if (job) return { state: 'downloading', totalBytes, needBytes, progress: job.total ? job.done / job.total : 0, failed: false };
  if (!rec?.ready) return { state: 'not-downloaded', totalBytes, needBytes, progress: 0, failed };
  if (m && (m.version > rec.version || (need && need.length > 0))) return { state: 'update-available', totalBytes, needBytes, progress: 0, failed };
  return { state: 'ready', totalBytes, needBytes: 0, progress: 1, failed: false };
}

/** Fetches the (small) manifest so packStatus knows sizes and updates. Quiet: errors are ignored. */
export async function refreshPack(lang: string): Promise<void> {
  if (!isPackLang(lang)) return;
  try { await fetchManifest(lang); emit(); } catch { /* offline: try later */ }
}
/** Once per app start, for the chosen language: is there a newer pack? Only fetches the manifest. */
export const checkPackUpdate = refreshPack;

/**
 * Downloads the pack (or only what changed). 4 files at a time, 2 retries each; every file is written as it
 * arrives and checked (size, and SHA-256 when WebCrypto is there). Ready only when every file is there.
 * Resolves true when the pack is complete. A second call while one runs returns the same download.
 */
export function downloadPack(lang: string, onProgress?: (done: number, total: number) => void): Promise<boolean> {
  if (!isPackLang(lang)) return Promise.resolve(true);
  const running = jobs.get(lang);
  if (running) return running.promise;
  failedLangs.delete(lang);
  const job = { done: 0, total: 0, promise: Promise.resolve(false) };
  jobs.set(lang, job);
  emit();
  job.promise = (async () => {
    try {
      const m = await fetchManifest(lang);
      await ensureBase();
      const prev = installed(lang);
      // Keep what is already on the phone; a newer version is only "ready" once all its files are here.
      const rec: Installed = { version: prev?.version ?? 0, ready: !!prev?.ready, files: { ...(prev?.files || {}) } };
      // Clips the new manifest no longer has: forget them (the files are removed below).
      const gone = Object.keys(rec.files).filter((p) => !m.files[p]);
      gone.forEach((p) => delete rec.files[p]);
      const todo = needed(lang, m);
      job.total = bytesOf(m, todo);
      emit();
      let sinceSave = 0;
      let i = 0;
      let error: unknown = null;
      const worker = async () => {
        while (!error && i < todo.length) {
          const path = todo[i++];
          const { hash, bytes } = m.files[path];
          let ok = false;
          for (let t = 0; t <= RETRIES && !ok; t++) {
            try {
              const r = await fetch(`${PACK_HOST}/${lang}/files/${hash}.mp3`);
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              const buf = await r.arrayBuffer();
              if (buf.byteLength !== bytes) throw new Error('size');
              const h = await sha256(buf);
              if (h && h !== hash) throw new Error('hash');
              await Filesystem.writeFile({ path: `voice-packs/${lang}/${path}`, data: toBase64(buf), directory: Directory.Data, recursive: true });
              ok = true;
            } catch (e) {
              if (t === RETRIES) error = e;
              else await new Promise((res) => setTimeout(res, 800 * (t + 1)));
            }
          }
          if (!ok) return;
          rec.files[path] = hash;
          job.done += bytes;
          onProgress?.(job.done, job.total);
          if (++sinceSave >= SAVE_EVERY) { sinceSave = 0; saveInstalled(lang, { ...rec, files: { ...rec.files } }); }
          emit();
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      if (error) { saveInstalled(lang, rec); throw error; }
      for (const p of gone) await Filesystem.deleteFile({ path: `voice-packs/${lang}/${p}`, directory: Directory.Data }).catch(() => {});
      const complete = Object.keys(m.files).every((p) => rec.files[p] === m.files[p].hash);
      saveInstalled(lang, { version: complete ? m.version : rec.version, ready: complete || rec.ready, files: rec.files });
      try { localStorage.setItem(AUTO_KEY(lang), '1'); } catch { /* ignore */ }
      return complete;
    } catch (e) {
      console.warn('[voice-pack] download stopped:', lang, e);
      failedLangs.add(lang);
      resumeWhenOnline(lang);
      return false;
    } finally {
      jobs.delete(lang);
      emit();
    }
  })();
  return job.promise;
}

// Offline in the middle of a download: go on by itself when the phone is back online (only for the chosen language).
const waitingOnline = new Set<string>();
function resumeWhenOnline(lang: string) {
  if (waitingOnline.has(lang)) return;
  waitingOnline.add(lang);
  const go = () => {
    window.removeEventListener('online', go);
    waitingOnline.delete(lang);
    if (voiceLang() === lang && packStatus(lang).state !== 'ready') window.setTimeout(() => void downloadPack(lang), 1500);
  };
  window.addEventListener('online', go);
}

/** Removes a downloaded pack from the phone. */
export async function deletePack(lang: string): Promise<void> {
  if (!isPackLang(lang) || jobs.has(lang)) return;
  saveInstalled(lang, null);
  emit();
  await Filesystem.rmdir({ path: `voice-packs/${lang}`, directory: Directory.Data, recursive: true }).catch(() => {});
}

/** The downloaded clip's URL (e.g. clipUrl('hi', 'lessons/val-01.mp3')), or null when it isn't on the phone. */
export function clipUrl(lang: string, path: string): string | null {
  const rec = installed(lang);
  const hash = rec?.files[path];
  if (!hash || !base) return null;
  return `${Capacitor.convertFileSrc(`${base}/voice-packs/${lang}/${path}`)}?h=${hash.slice(0, 8)}`;
}

/** True when the chosen language's voices can play (English, or a downloaded pack). */
export function voicesReady(lang: string = voiceLang()): boolean {
  return !isPackLang(lang) || !!installed(lang)?.ready;
}

/**
 * App start (NativeShell): learn the files folder, check the chosen language's pack for an update, and
 * start a download quietly the first time a player who already uses that language opens this version
 * (or finish one that was cut off).
 */
export async function initVoicePacks(): Promise<void> {
  try { await ensureBase(); } catch { /* not native */ }
  const lang = voiceLang();
  if (!isPackLang(lang)) return;
  await refreshPack(lang);
  const rec = installed(lang);
  const firstTime = read(AUTO_KEY(lang)) !== '1';
  const cutOff = !!rec && !rec.ready;
  if ((firstTime || cutOff) && !rec?.ready) {
    write(AUTO_KEY(lang), '1');
    void downloadPack(lang);
  }
}

/** React hook: a pack's status, kept up to date (download progress, language changes). */
export function useVoicePack(lang: string): PackStatus {
  const [s, set] = useState(() => packStatus(lang));
  useEffect(() => {
    const update = () => set(packStatus(lang));
    update();
    window.addEventListener(VOICE_PACK_EVENT, update);
    window.addEventListener(VOICE_SETTINGS_EVENT, update);
    return () => { window.removeEventListener(VOICE_PACK_EVENT, update); window.removeEventListener(VOICE_SETTINGS_EVENT, update); };
  }, [lang]);
  return s;
}

/** "16 MB", "0.4 MB". */
export function formatMB(bytes: number | null | undefined): string {
  if (bytes == null) return '';
  const mb = bytes / 1048576;
  return `${mb >= 10 ? Math.round(mb) : mb >= 1 ? mb.toFixed(1).replace(/\.0$/, '') : Math.max(0.1, mb).toFixed(1)} MB`;
}

/** The player said "Not now": don't start this pack's download by itself at the next app start. */
export function markPackDeclined(lang: string): void { write(AUTO_KEY(lang), '1'); }
