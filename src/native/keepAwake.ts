/**
 * App-only: keeps the phone's screen on while a Learn lesson / practice (story film, every step, the end card) or the
 * streak celebration is open, so the screen doesn't dim while a child just watches and listens.
 *  - keepAwake(true) / keepAwake(false): counted, so two users (e.g. a lesson + the celebration on top) work together.
 *  - First the web Screen Wake Lock API (re-requested when the app comes back to the foreground: Android drops it in
 *    the background). If that is missing or fails, the native KeepAwake plugin (KeepAwakePlugin.java, FLAG_KEEP_SCREEN_ON;
 *    needs AAB 127+). On older builds / normal browsers without support it simply does nothing.
 *  - Never throws.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface KeepAwakePlugin {
  keepOn(): Promise<void>;
  allowSleep(): Promise<void>;
}
const NativeKeepAwake = registerPlugin<KeepAwakePlugin>('KeepAwake');

type Sentinel = { released?: boolean; release: () => Promise<void>; addEventListener?: (t: string, fn: () => void) => void };

let users = 0;
let lock: Sentinel | null = null;
let nativeOn = false;
let listening = false;

const wanted = () => users > 0;

async function nativeSet(on: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform() || nativeOn === on) return;
  try {
    await (on ? NativeKeepAwake.keepOn() : NativeKeepAwake.allowSleep());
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
