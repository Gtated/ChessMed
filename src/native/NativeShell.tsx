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
import { App as CapApp } from '@capacitor/app';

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
  useEffect(() => {
    if (!signedIn) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) refreshRef.current().catch(() => {});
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
    import('./referral').then(({ completeReferral }) => completeReferral()).then((r) => {
      if (!r.rewarded) return;
      refreshProfile().catch(() => {});
      showToast("🏅 New badge: Invited Player!");
    }).catch(() => {});
  }, [user, userProfile, pathname, refreshProfile, showToast]);

  const hideNav = HIDE_NAV.test(pathname);

  return (
    <div className={`native-root ${hideNav ? 'no-nav' : ''}`}>
      <AppTour signedIn={!!user && !!userProfile} ready={!authLoading} />
      <main className="native-main">
        <ErrorBoundary>
          <Suspense fallback={<ScreenLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      {!hideNav && <BottomNav />}
      <OfflineIndicator />
      <Toast message={toast} />
    </div>
  );
}
