import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from '../components/ErrorBoundary';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { usePlayAuth } from '../context/PlayAuthContext';
import BottomNav from './BottomNav';
import { ScreenLoader, Toast } from './ui';
import { useNativeBackButton } from './backButton';
import { initPush } from './push';

const HIDE_NAV = /^\/(play|play-zone\/play)\/(?!shop$)[^/]+$/; // live game: full-screen board, no tab bar

export default function NativeShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, userProfile, refreshProfile } = usePlayAuth();

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  useNativeBackButton(showToast);

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  // Ask for notification permission a few seconds after a real (non-guest) player is signed in.
  useEffect(() => {
    if (!user || user.isAnonymous || !userProfile) return;
    const t = window.setTimeout(() => initPush(user.uid, (route) => navigate(route)), 4000);
    return () => window.clearTimeout(t);
  }, [user, userProfile, navigate]);

  // Refer & Earn: when a referred friend leaves a game screen, ask the server to pay the bonus (it checks the
  // activity itself). Not during a game, so the bonus can't be overwritten by the game's own XP write.
  const lastReferralCheck = useRef(0);
  useEffect(() => {
    if (!user || user.isAnonymous || !userProfile || HIDE_NAV.test(pathname)) return;
    if (!['/', '/me', '/play-zone', '/ranks'].includes(pathname)) return;
    if (Date.now() - lastReferralCheck.current < 20000) return;
    lastReferralCheck.current = Date.now();
    import('./referral').then(({ completeReferral }) => completeReferral()).then((r) => {
      if (!r.rewarded) return;
      refreshProfile().catch(() => {});
      showToast(`+${(r.xp ?? 1000).toLocaleString()} XP referral bonus!`);
    }).catch(() => {});
  }, [user, userProfile, pathname, refreshProfile, showToast]);

  const hideNav = HIDE_NAV.test(pathname);

  return (
    <div className={`native-root ${hideNav ? 'no-nav' : ''}`}>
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
