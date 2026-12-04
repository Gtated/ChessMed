/**
 * App-only launch handling: ONE launch screen, Android's own icon splash (it can't be removed on Android 12+).
 * Instead of drawing a second "ChessMed" screen after it, the icon splash is simply kept on screen while the app
 * loads behind it, and hidden only when the first screen is ready (sign-in checked and the screen has drawn its
 * content), so players land on a finished Home page instead of loading placeholders. Never held more than
 * MAX_MS (so it can't get stuck; bootstrap.tsx has a last-resort fallback too). The welcome chime plays as it goes.
 */
import { useEffect, useState } from 'react';
import { SplashScreen } from '@capacitor/splash-screen';
import { usePlayAuth } from '../context/PlayAuthContext';

const MAX_MS = 6000; // since the WebView started

let screenReady = false;
const waiters = new Set<() => void>();

/** Called by the first screen once it shows real content (HomeScreen; NativeShell for other start screens). */
export function markLaunchReady(): void {
  if (screenReady) return;
  screenReady = true;
  waiters.forEach((w) => w());
  waiters.clear();
}

let hidden = false;
/** Hides Android's icon splash (once) and plays the welcome chime. */
export function hideLaunchSplash(): void {
  if (hidden) return;
  hidden = true;
  SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
  import('./startupSound').then((m) => m.playStartupSound()).catch(() => {});
}

/** Renders nothing: it only decides when the icon splash goes. */
export default function LaunchScreen() {
  const { loading } = usePlayAuth();
  const [ready, setReady] = useState(screenReady);

  useEffect(() => {
    if (ready) return;
    const w = () => setReady(true);
    waiters.add(w);
    return () => { waiters.delete(w); };
  }, [ready]);

  useEffect(() => {
    if (ready && !loading) { hideLaunchSplash(); return; }
    const max = window.setTimeout(hideLaunchSplash, Math.max(0, MAX_MS - performance.now()));
    return () => clearTimeout(max);
  }, [ready, loading]);

  return null;
}
