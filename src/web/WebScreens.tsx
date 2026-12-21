/**
 * Website-only: the frame around the shared app screens (Learn, Playzone games, Ranks, My home, profile) on
 * chessmed.com. It sits inside the website's Layout (website header + footer) and does for the site what
 * NativeShell does in the app:
 *  - the website shell (webShell.tsx) for headers / sheets / sign-in cards,
 *  - Learn progress follows the account (learnSync), Streak Freezes are used / earned, the daily streak
 *    celebration and the "You're now a CM!" pop-up, the animal speech bubble,
 *  - browsers block sound until the visitor taps once: a page opened straight from a link shows "Tap to start".
 */
import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Snowflake, Volume2 } from 'lucide-react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { ShellProvider } from '../shared/shell';
import { webShell } from './webShell';
import WebSeo from './WebSeo';
import WebSidePanel from './WebSidePanel';
import WebAppBanner from './WebAppBanner';
import { ScreenLoader, Toast } from '../shared/ui/basics';
import GuideSubtitle from '../shared/ui/GuideSubtitle';
import { StreakCelebrationHost } from '../shared/ui/StreakCelebration';
import { TitleUnlockHost } from '../shared/ui/TitleUnlock';
import { forgetLearnUser, restoreLearnProgress, type AppLearn } from '../shared/learn/learnSync';
import { checkStreakFreeze, MAX_FREEZES } from '../shared/progress/streakFreeze';
import { speakGuide, stopBotVoice } from '../shared/voice/botVoice';
import '../shared/screens.css';
import './web.css';

/** Pages where a celebration may pop up (no game or lesson running). */
const CALM = ['/home', '/learn', '/play-zone', '/play-zone/leaderboard', '/me', '/rewards'];
/** Main pages that get the desktop side panel (games and lessons use the full width instead). */
const SIDE = ['/home', '/learn', '/play-zone', '/play-zone/leaderboard', '/me', '/rewards'];
/** Pages that talk as soon as they open (lessons, Chess Basics, bots): these need the first tap for sound. */
const TALKS = /^\/(learn|play-zone\/basics|play|play-zone\/(arena|play))(\/|$)/;

export default function WebScreens() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, refreshProfile, loading: authLoading } = usePlayAuth();

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Sound needs one tap in the page first. Opening a page from a link inside the site already counts.
  const [unlocked, setUnlocked] = useState(() => !!(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive);
  const [startKey, setStartKey] = useState(0);
  useEffect(() => {
    if (unlocked) return;
    const on = () => setUnlocked(true);
    window.addEventListener('pointerdown', on, { once: true });
    window.addEventListener('keydown', on, { once: true });
    return () => { window.removeEventListener('pointerdown', on); window.removeEventListener('keydown', on); };
  }, [unlocked]);
  const needsTap = !unlocked && TALKS.test(pathname);

  // Learn progress follows the account: once per sign-in, bring the account's lessons into this browser.
  const learnFor = useRef<string | null>(null);
  const [learnVersion, setLearnVersion] = useState(0);
  useEffect(() => {
    if (authLoading) return;
    if (!user) { learnFor.current = null; forgetLearnUser(); return; }
    if (!userProfile || learnFor.current === user.uid) return;
    learnFor.current = user.uid;
    if (restoreLearnProgress(user.uid, (userProfile as { appLearn?: AppLearn }).appLearn)) setLearnVersion((v) => v + 1);
  }, [authLoading, user, userProfile]);

  // Animal voices stop when the page changes or the tab is hidden.
  useEffect(() => { stopBotVoice(); }, [pathname]);
  useEffect(() => {
    const onVis = () => { if (document.hidden) stopBotVoice(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Streak Freeze (same rules as the app): on open and when the tab comes back, use one for a missed day / give one.
  const refreshRef = useRef(refreshProfile);
  refreshRef.current = refreshProfile;
  const [frozen, setFrozen] = useState<{ used: number; streak: number; left: number } | null>(null);
  const freezeUid = user && !user.isAnonymous ? user.uid : null;
  const freezeCheck = useRef<() => Promise<void>>(async () => {});
  freezeCheck.current = async () => {
    if (!freezeUid) return;
    try {
      const r = await checkStreakFreeze(freezeUid);
      if (!r || !r.changed) return;
      await refreshRef.current().catch(() => {});
      if (r.used > 0) { setFrozen({ used: r.used, streak: r.streak, left: r.left }); speakGuide('freeze-used'); }
      else if (r.earned) { showToast(`❄️ You earned a Streak Freeze! (${r.left}/${MAX_FREEZES})`); speakGuide('freeze-earned'); }
    } catch { /* offline: try again next time */ }
  };
  const streakNow = userProfile?.streak;
  useEffect(() => { freezeCheck.current(); }, [freezeUid, streakNow]);
  useEffect(() => {
    const onVis = () => { if (!document.hidden) freezeCheck.current().finally(() => refreshRef.current().catch(() => {})); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const calm = CALM.includes(pathname);
  const side = SIDE.includes(pathname.replace(/\/+$/, '') || '/');

  return (
    <ShellProvider shell={webShell}>
      <div className="web-screens">
        <WebSeo />
        <Suspense fallback={<ScreenLoader />}>
          <div className={side ? 'web-frame web-frame--side' : 'web-frame'}>
            <div className="web-col" key={`${learnVersion}-${startKey}`}>
              {(pathname === '/learn' || pathname === '/play-zone') && <WebAppBanner />}
              <Outlet />
            </div>
            {side && <WebSidePanel />}
          </div>
        </Suspense>
        {needsTap && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0b1220]/80 backdrop-blur-sm px-6">
            <button
              onClick={() => { setUnlocked(true); setStartKey((k) => k + 1); }}
              className="game-btn px-8 py-4 bg-[#22c55e] text-[#0b1220] text-lg shadow-[0_5px_0_#15803d] flex items-center gap-2 cursor-pointer">
              <Volume2 className="w-6 h-6" /> Tap to start
            </button>
          </div>
        )}
        <Toast message={toast} />
        <GuideSubtitle navHidden={false} />
        <StreakCelebrationHost pathname={pathname} calmRoute={calm} />
        <TitleUnlockHost pathname={pathname} calmRoute={calm} />
        {frozen && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 px-6" role="dialog" aria-modal="true" onClick={() => setFrozen(null)}>
            <div className="w-full max-w-sm rounded-3xl bg-[#111a2e] border border-sky-400/40 p-6 text-center" onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto w-16 h-16 rounded-full bg-sky-400/15 flex items-center justify-center">
                <Snowflake className="w-9 h-9 text-sky-300" />
              </div>
              <h2 className="mt-4 font-game text-xl text-white">Streak Freeze used!</h2>
              <p className="mt-2 text-sm text-slate-300">
                You missed {frozen.used === 1 ? 'a day' : `${frozen.used} days`}, so {frozen.used === 1 ? 'a freeze' : `${frozen.used} freezes`} kept
                your <b className="text-white">{frozen.streak}-day streak</b> safe.
              </p>
              <p className="mt-1 text-xs text-slate-400">Freezes left: {frozen.left}/{MAX_FREEZES} · earn one every 7 streak days</p>
              <button onClick={() => { setFrozen(null); navigate('/play-zone/quiz'); }} className="game-btn mt-5 w-full py-3 bg-[#22c55e] text-[#0b1220] shadow-[0_4px_0_#15803d] cursor-pointer">
                Play today’s quiz
              </button>
              <button onClick={() => setFrozen(null)} className="mt-2 w-full py-2.5 rounded-xl text-slate-400 font-semibold cursor-pointer">Later</button>
            </div>
          </div>
        )}
      </div>
    </ShellProvider>
  );
}
