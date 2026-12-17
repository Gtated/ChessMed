/**
 * Keeps the screen on while a Learn lesson / practice (story film, every step, the end card) or the streak
 * celebration is open, so the screen doesn't dim while a child just watches and listens. App and website.
 *  - keepAwake(true) / keepAwake(false): counted, so two users (e.g. a lesson + the celebration on top) work together.
 *  - First the web Screen Wake Lock API (re-requested when the page comes back to the foreground: Android drops it in
 *    the background). If that is missing or fails, the platform's fallback: in the app the native KeepAwake plugin
 *    (src/native/appPlatform.ts -> KeepAwakePlugin.java, FLAG_KEEP_SCREEN_ON; needs AAB 127+); the website has none.
 *    Without support it simply does nothing.
 *  - Never throws.
 */
import { platform } from './platform';

type Sentinel = { released?: boolean; release: () => Promise<void>; addEventListener?: (t: string, fn: () => void) => void };

let users = 0;
let lock: Sentinel | null = null;
let nativeOn = false;
let listening = false;

const wanted = () => users > 0;

async function nativeSet(on: boolean): Promise<void> {
  const fallback = platform().keepScreenOn;
  if (!fallback || nativeOn === on) return;
  try {
    await fallback(on);
    nativeOn = on;
  } catch { /* old build without the plugin */ }
}

async function acquire(): Promise<void> {
  if (!wanted() || document.visibilityState !== 'visible') return;
  if (lock && !lock.released) return;
  const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
  if (wl) {
    try {
      const s = await wl.request('screen');
      if (!wanted()) { s.release().catch(() => {}); return; }
      lock = s;
      s.addEventListener?.('release', () => { if (lock === s) lock = null; });
      return;
    } catch { /* not allowed here: try the native flag */ }
  }
  await nativeSet(true);
}

async function release(): Promise<void> {
  const s = lock;
  lock = null;
  if (s) { try { await s.release(); } catch { /* ignore */ } }
  await nativeSet(false);
}

function onVisibility() {
  if (document.visibilityState === 'visible') acquire().catch(() => {});
}

/** Keep the screen on (true) or let it sleep again (false). Calls must be paired. */
export function keepAwake(on: boolean): void {
  try {
    users = Math.max(0, users + (on ? 1 : -1));
    if (!listening) { document.addEventListener('visibilitychange', onVisibility); listening = true; }
    if (wanted()) acquire().catch(() => {});
    else release().catch(() => {});
  } catch { /* never throws */ }
}
