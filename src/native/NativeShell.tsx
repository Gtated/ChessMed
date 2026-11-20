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
  const { user, userProfile } = usePlayAuth();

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
