import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { tabRootPaths } from './tabs';

type Interceptor = () => boolean; // return true if the back press was handled
const interceptors: Interceptor[] = [];

/** Let a modal/sheet claim the Android back button while it is open. Returns an unregister fn. */
export function registerBackInterceptor(fn: Interceptor): () => void {
  interceptors.push(fn);
  return () => {
    const i = interceptors.indexOf(fn);
    if (i >= 0) interceptors.splice(i, 1);
  };
}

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
      for (let i = interceptors.length - 1; i >= 0; i--) {
        if (interceptors[i]()) return;
      }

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
