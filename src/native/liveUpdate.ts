/**
 * App-only: LIVE UPDATES of the app's web code (JS, CSS, lessons, audio) without a new AAB.
 * Self-hosted with the open-source @capgo/capacitor-updater plugin in MANUAL mode (autoUpdate: false,
 * no stats, no Capgo account). The update files live on a separate Firebase Hosting site
 * (chessmed-app-updates), published by scripts/publish-live-update.mjs. The website is not involved.
 *
 * Flow:
 *  - markAppReady(): called once the first screen has painted. If a bad update crashes before that,
 *    the plugin rolls back to the previous bundle by itself (appReadyTimeout, 10 s).
 *  - startLiveUpdates(): checks latest.json on launch and when the app returns to the foreground
 *    (at most once an hour). A newer bundle is downloaded in the background (checksum checked) and
 *    queued with next(), so it applies on the NEXT app start, never in the middle of a lesson or game.
 *  - Every error is silent: the app keeps the version it has.
 */
import { App } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const LIVE_UPDATE_MANIFEST_URL = 'https://chessmed-app-updates.web.app/latest.json';
const CHECK_EVERY_MS = 60 * 60 * 1000;

type Manifest = { version: string; url: string; checksum: string; minNativeVersionCode: number; notes?: string };

let readyDone = false;
/** Tell the plugin this bundle started fine (keeps it; otherwise it is rolled back on the next start). */
export function markAppReady(): void {
  if (readyDone) return;
  readyDone = true;
  CapacitorUpdater.notifyAppReady().catch(() => {});
}

/** "1.2.5-live.3" -> { base: [1,2,5], live: 3 }; "1.2.5" (the AAB's own code) -> live 0. */
function parseVersion(v: string): { base: number[]; live: number } | null {
  const m = /^(\d+(?:\.\d+)*)(?:-live\.(\d+))?$/.exec((v || '').trim());
  if (!m) return null;
  return { base: m[1].split('.').map(Number), live: m[2] ? Number(m[2]) : 0 };
}

/** > 0 when a is newer than b. Unknown formats are never "newer". */
function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a), pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < Math.max(pa.base.length, pb.base.length); i++) {
    const d = (pa.base[i] ?? 0) - (pb.base[i] ?? 0);
    if (d) return d;
  }
  return pa.live - pb.live;
}

/** The version of the code running now: the live bundle's version, or the AAB's versionName. */
async function runningVersion(): Promise<string> {
  const [{ bundle }, info] = await Promise.all([CapacitorUpdater.current(), App.getInfo()]);
  return bundle.id === 'builtin' || !parseVersion(bundle.version) ? info.version : bundle.version;
}

/** For the More screen: "1.2.5" or "1.2.5 (live 1)". */
export async function appVersionLabel(): Promise<string> {
  try {
    const v = parseVersion(await runningVersion());
    if (!v) return (await App.getInfo()).version;
    const base = v.base.join('.');
    return v.live ? `${base} (live ${v.live})` : base;
  } catch {
    try { return (await App.getInfo()).version; } catch { return ''; }
  }
}

// A bundle that was rolled back must never be downloaded again (that would crash every other start).
// We remember the version we queued; if the next start isn't running it, that version is marked as failed.
const PENDING_KEY = 'cm_live_pending';
const FAILED_KEY = 'cm_live_failed';
const failedVersions = (): string[] => { try { return JSON.parse(localStorage.getItem(FAILED_KEY) || '[]'); } catch { return []; } };
function markFailed(version: string): void {
  try { localStorage.setItem(FAILED_KEY, JSON.stringify([...failedVersions().filter((v) => v !== version), version].slice(-10))); } catch {}
}
async function queueNext(id: string, version: string): Promise<void> {
  await CapacitorUpdater.next({ id });
  try { localStorage.setItem(PENDING_KEY, version); } catch {}
}
async function settlePending(): Promise<void> {
  let pending: string | null = null;
  try { pending = localStorage.getItem(PENDING_KEY); } catch {}
  if (!pending) return;
  try {
    if ((await runningVersion()) !== pending) markFailed(pending); // rolled back (or replaced by a newer AAB)
    localStorage.removeItem(PENDING_KEY);
  } catch {}
}

let checking = false;
let lastCheck = 0;

async function checkForUpdate(): Promise<void> {
  if (checking || !navigator.onLine) return;
  checking = true;
  lastCheck = Date.now();
  try {
    const res = await fetch(`${LIVE_UPDATE_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const m = (await res.json()) as Manifest;
    if (!m?.version || !m.url || !m.checksum || !parseVersion(m.version)) return;

    const info = await App.getInfo();
    if (Number(info.build) < Number(m.minNativeVersionCode || 0)) return; // needs a newer AAB first
    if (compareVersions(m.version, await runningVersion()) <= 0) return; // not newer
    if (failedVersions().includes(m.version)) return; // it was rolled back before: wait for a fixed one

    const { bundles } = await CapacitorUpdater.list();
    const known = bundles.find((b) => b.version === m.version);
    if (known?.status === 'success' || known?.status === 'pending') { await queueNext(known.id, m.version); return; }
    if (known?.status === 'downloading') return;
    if (known?.status === 'error') await CapacitorUpdater.delete({ id: known.id }).catch(() => {}); // a broken download: retry

    const bundle = await CapacitorUpdater.download({ url: m.url, version: m.version, checksum: m.checksum });
    await queueNext(bundle.id, m.version); // applies on the next app start
  } catch {
    /* offline, bad checksum, server down: keep the current version, silently */
  } finally {
    checking = false;
  }
}

let started = false;
/** Check now, and again when the app comes back to the foreground (at most once an hour). */
export function startLiveUpdates(): void {
  if (started) return;
  started = true;
  void settlePending().then(checkForUpdate);
  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive && Date.now() - lastCheck >= CHECK_EVERY_MS) void checkForUpdate();
  }).catch(() => {});
}
