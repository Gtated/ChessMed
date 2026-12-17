import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { tabRootPaths } from './tabs';
import { registerBackInterceptor, runBackInterceptors } from '../shared/backInterceptors';

// The interceptor list is shared (src/shared/backInterceptors.ts); app screens keep importing it from here.
export { registerBackInterceptor };

const ACTIVE_GAME = /^\/(play|play-zone\/play)\/(?!shop$)[^/]+$/;

/**
 * Android back button:
 *  1. open modal/sheet (registered interceptor) closes first
 *  2. leaving a live game asks for confirmation
 *  3. a tab root that is not Home goes to Home
 *  4. Home: press twice quickly to exit
 *  5. everything else goes back one screen
 */
export function useNativeBackButton(showToast: (msg: string) => void): void {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pathRef = useRef(pathname);
  const lastBackAt = useRef(0);
  pathRef.current = pathname;

  useEffect(() => {
    const handle = CapApp.addListener('backButton', () => {
      if (runBackInterceptors()) return;

      const path = pathRef.current;

      if (ACTIVE_GAME.test(path)) {
        if (window.confirm('Leave this game?')) navigate(-1);
        return;
      }

      if (path === '/') {
        const now = Date.now();
        if (now - lastBackAt.current < 1800) {
          CapApp.exitApp();
        } else {
          lastBackAt.current = now;
          showToast('Press back again to exit');
        }
        return;
      }

      if (tabRootPaths.includes(path)) {
        navigate('/', { replace: true });
        return;
      }

      if (window.history.length > 1) navigate(-1);
      else navigate('/', { replace: true });
    });

    return () => {
      handle.then((h) => h.remove()).catch(() => {});
    };
  }, [navigate, showToast]);
}
