import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from '../components/ErrorBoundary';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { usePlayAuth } from '../context/PlayAuthContext';
import BottomNav from './BottomNav';
import { ScreenLoader, Toast } from './ui';
import { useNativeBackButton } from './backButton';
import { initPush } from './push';
import { syncStreakWidget, listenForWidgetRoutes } from './streakWidget';
import AppTour from './AppTour';
import { WidgetInviteHost } from './WidgetInvite';
import AppMessagePopup from '../components/AppMessagePopup';
import { speakGuide, stopBotVoice } from '../shared/voice/botVoice';
import GuideSubtitle from '../shared/ui/GuideSubtitle';
import LaunchScreen, { markLaunchReady } from './LaunchScreen';
import { forgetLearnUser, restoreLearnProgress, type AppLearn } from '../shared/learn/learnSync';
import { App as CapApp } from '@capacitor/app';
import { Snowflake } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { checkStreakFreeze, MAX_FREEZES } from '../shared/progress/streakFreeze';
import { StreakCelebrationHost } from '../shared/ui/StreakCelebration';
import { TitleUnlockHost } from '../shared/ui/TitleUnlock';
import { tabRootPaths } from './tabs';
import { initVoicePacks } from './voicePacks';
import { VoicePackHost } from './VoicePackUI';
import ChristmasSnow from '../shared/ui/ChristmasSnow';

const HIDE_NAV = /^\/(play|play-zone\/play)\/(?!shop$)[^/]+$/; // live game: full-screen board, no tab bar

export default function NativeShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, refreshProfile, loading: authLoading } = usePlayAuth();

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  useNativeBackButton(showToast);

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  // Launch screen: Home says itself when it's ready; any other start screen (e.g. a widget tap) once sign-in is known.
  useEffect(() => { if (!authLoading && pathname !== '/') markLaunchReady(); }, [authLoading, pathname]);

  // Learn progress follows the account (learnSync.ts): once per sign-in, bring the account's progress onto the
  // phone. If that changed anything, the open screen is re-mounted so it shows the restored lessons.
  const learnFor = useRef<string | null>(null);
  const [learnVersion, setLearnVersion] = useState(0);
  useEffect(() => {
    if (authLoading) return;
    if (!user) { learnFor.current = null; forgetLearnUser(); return; }
    if (!userProfile || learnFor.current === user.uid) return;
    learnFor.current = user.uid;
    if (restoreLearnProgress(user.uid, (userProfile as { appLearn?: AppLearn }).appLearn)) setLearnVersion((v) => v + 1);
  }, [authLoading, user, userProfile]);

  // Voice packs (voicePacks.ts): check the chosen language's pack once per start; start / finish its download quietly.
  useEffect(() => { void initVoicePacks(); }, []);

  // Animal voices: stop when the screen changes or the app goes to the background.
  useEffect(() => { stopBotVoice(); }, [pathname]);
  useEffect(() => {
    const onVis = () => { if (document.hidden) stopBotVoice(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Home-screen streak widget: keep its streak in step with the profile, and open the screen a widget tap asks for.
  useEffect(() => { if (!authLoading) syncStreakWidget(user ? userProfile : null); }, [authLoading, user, userProfile]);
  useEffect(() => listenForWidgetRoutes((route) => navigate(route)), [navigate]);

  // Ask for notification permission a few seconds after a real (non-guest) player is signed in.
  useEffect(() => {
    if (!user || user.isAnonymous || !userProfile) return;
    const t = window.setTimeout(() => initPush(user.uid, (route) => navigate(route)), 4000);
    return () => window.clearTimeout(t);
  }, [user, userProfile, navigate]);

  // When the app comes back to the foreground, reload the profile from the cloud, so XP earned on the
  // website (or another phone) in the meantime shows up and isn't overwritten by an old copy.
  const refreshRef = useRef(refreshProfile);
  refreshRef.current = refreshProfile;
  const signedIn = !!user;

  // Streak Freeze: on open and on every return to the app, use a freeze for a missed day / give an earned one.
  const [frozen, setFrozen] = useState<{ used: number; streak: number; left: number } | null>(null);
  const freezeUid = user && !user.isAnonymous ? user.uid : null;
  const freezeCheck = useRef<() => Promise<void>>(async () => {});
  freezeCheck.current = async () => {
    if (!freezeUid) return;
    try {
      const r = await checkStreakFreeze(freezeUid);
      if (!r || !r.changed) return;
      await refreshRef.current().catch(() => {});
      if (r.used > 0) { haptics.success(); setFrozen({ used: r.used, streak: r.streak, left: r.left }); speakGuide('freeze-used'); }
      else if (r.earned) { showToast(`❄️ You earned a Streak Freeze! (${r.left}/${MAX_FREEZES})`); speakGuide('freeze-earned'); }
    } catch { /* offline: try again next time */ }
  };
  // Re-check when the streak number changes too, so a freeze earned at day 7 shows right after the quiz.
  const streakNow = userProfile?.streak;
  useEffect(() => { freezeCheck.current(); }, [freezeUid, streakNow]);

  useEffect(() => {
    if (!signedIn) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) freezeCheck.current().finally(() => refreshRef.current().catch(() => {}));
    }).then((h) => {
      stop = () => { h.remove(); };
      if (cancelled) stop();
    }).catch(() => {});
    return () => { cancelled = true; stop?.(); };
  }, [signedIn]);

  // Refer & Earn: when a referred friend leaves a game screen, ask the server to count the referral (it checks the
  // activity itself). The friend unlocks the "Invited Player" badge; no XP is given.
  const lastReferralCheck = useRef(0);
  useEffect(() => {
    if (!user || user.isAnonymous || !userProfile || HIDE_NAV.test(pathname)) return;
    if (!['/', '/me', '/play-zone', '/ranks'].includes(pathname)) return;
    if (Date.now() - lastReferralCheck.current < 20000) return;
    lastReferralCheck.current = Date.now();
    import('../shared/progress/referral').then(({ completeReferral }) => completeReferral()).then((r) => {
      if (!r.rewarded) return;
      refreshProfile().catch(() => {});
      showToast("🏅 New badge: Invited Player!");
    }).catch(() => {});
  }, [user, userProfile, pathname, refreshProfile, showToast]);

  const hideNav = HIDE_NAV.test(pathname);

  return (
    <div className={`native-root ${hideNav ? 'no-nav' : ''}`}>
      <LaunchScreen />
      <AppTour signedIn={!!user && !!userProfile} ready={!authLoading} />
      <main className="native-main">
        <ErrorBoundary>
          <Suspense fallback={<ScreenLoader />}>
            <React.Fragment key={learnVersion}><Outlet /></React.Fragment>
          </Suspense>
        </ErrorBoundary>
      </main>
      {!hideNav && <BottomNav />}
      {/* ❄️ Christmas season (1 Dec - 6 Jan): snow piles on buttons; falling snow only on the tab screens, not in games */}
      <ChristmasSnow falling={tabRootPaths.includes(pathname)} />
      <OfflineIndicator />
      <Toast message={toast} />
      <GuideSubtitle navHidden={hideNav} />
      <WidgetInviteHost showToast={showToast} />
      <VoicePackHost />
      {/* Daily streak celebration: once a day, at a calm moment (a result screen) or on the next tab screen. */}
      <StreakCelebrationHost pathname={pathname} calmRoute={tabRootPaths.includes(pathname)} />
      {/* "You're now a CM!": once per title, when XP first reaches it (titles unlock by XP). */}
      <TitleUnlockHost pathname={pathname} calmRoute={tabRootPaths.includes(pathname)} />
      {/* Admin promo pop-ups (same component as the website). Sits above the tab bar; CSS adds safe areas. */}
      <div className="native-app-message">
        <AppMessagePopup platform="app" />
      </div>
      {frozen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 px-6" role="dialog" aria-modal="true" onClick={() => setFrozen(null)}>
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-sky-400/40 p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto w-16 h-16 rounded-full bg-sky-400/15 flex items-center justify-center">
              <Snowflake className="w-9 h-9 text-sky-300" />
            </div>
            <h2 className="mt-4 text-xl font-extrabold text-white">Streak Freeze used!</h2>
            <p className="mt-2 text-sm text-slate-300">
              You missed {frozen.used === 1 ? 'a day' : `${frozen.used} days`}, so {frozen.used === 1 ? 'a freeze' : `${frozen.used} freezes`} kept
              your <b className="text-white">{frozen.streak}-day streak</b> safe.
            </p>
            <p className="mt-1 text-xs text-slate-400">Freezes left: {frozen.left}/{MAX_FREEZES} · earn one every 7 streak days</p>
            <button onClick={() => { haptics.light(); setFrozen(null); navigate('/play-zone/quiz'); }} className="native-press mt-5 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-bold">
              Play today’s quiz
            </button>
            <button onClick={() => setFrozen(null)} className="native-press mt-2 w-full py-2.5 rounded-xl text-slate-400 font-semibold">Later</button>
          </div>
        </div>
      )}
    </div>
  );
}
