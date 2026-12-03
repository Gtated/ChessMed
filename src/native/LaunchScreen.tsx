/**
 * App-only launch screen (like chess.com): the ChessMed logo + name on the splash navy, shown right after
 * Android's own icon splash. The app loads BEHIND it; it fades out only when the first screen is ready
 * (sign-in checked and the screen has drawn its content), so players land on a finished Home page instead
 * of loading placeholders. Held for at least MIN_MS after launch so the logo is really seen, never more than
 * MAX_MS (so it can't get stuck). The welcome chime plays as it fades (moved here from bootstrap.tsx).
 */
import { useEffect, useState } from 'react';
import { usePlayAuth } from '../context/PlayAuthContext';

const MIN_MS = 1800; // since the WebView started
const MAX_MS = 6000;

let screenReady = false;
const waiters = new Set<() => void>();

/** Called by the first screen once it shows real content (HomeScreen; NativeShell for other start screens). */
export function markLaunchReady(): void {
  if (screenReady) return;
  screenReady = true;
  waiters.forEach((w) => w());
  waiters.clear();
}

export default function LaunchScreen() {
  const { loading } = usePlayAuth();
  const [ready, setReady] = useState(screenReady);
  const [phase, setPhase] = useState<'show' | 'fade' | 'gone'>('show');

  useEffect(() => {
    if (ready) return;
    const w = () => setReady(true);
    waiters.add(w);
    return () => { waiters.delete(w); };
  }, [ready]);

  // Fade when the screen is ready (and the minimum time has passed), or at MAX_MS whatever happens.
  useEffect(() => {
    if (phase !== 'show') return;
    const elapsed = performance.now();
    const fade = () => setPhase('fade');
    const max = window.setTimeout(fade, Math.max(0, MAX_MS - elapsed));
    let min = 0;
    if (ready && !loading) min = window.setTimeout(fade, Math.max(0, MIN_MS - elapsed));
    return () => { clearTimeout(max); clearTimeout(min); };
  }, [ready, loading, phase]);

  useEffect(() => {
    if (phase !== 'fade') return;
    import('./startupSound').then((m) => m.playStartupSound()).catch(() => {});
    const t = window.setTimeout(() => setPhase('gone'), 400);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0F172A] transition-opacity duration-[400ms] ${phase === 'fade' ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      <img src="/icon.svg" alt="" width={112} height={112} className="w-28 h-28 rounded-[28px] shadow-2xl shadow-green-900/40" />
      <p className="native-launch-name mt-5 text-4xl font-extrabold tracking-tight text-white">
        Chess<span className="text-[#22C55E]">Med</span>
      </p>    </div>
  );
}
