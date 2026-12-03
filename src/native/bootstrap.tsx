import { StrictMode } from 'react';
import type { Root } from 'react-dom/client';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { installNativeFetch, installNativeWindowOpen } from './runtime';

/** Called from src/main.tsx only when running inside the Android app. */
export async function bootNative(root: Root): Promise<void> {
  installNativeFetch();
  installNativeWindowOpen();
  document.documentElement.classList.add('native-app');

  // Open connections to the profile-picture servers early so avatars appear faster.
  for (const href of ['https://api.dicebear.com', 'https://lh3.googleusercontent.com']) {
    const link = document.createElement('link');
    link.rel = 'preconnect'; link.href = href; link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  }

  // The website's PWA service worker must never control the app (it would serve old cached bundles).
  navigator.serviceWorker?.getRegistrations?.()
    .then((regs) => regs.forEach((r) => r.unregister()))
    .catch(() => {});

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0F172A' });
  } catch {
    /* status bar tweaks are best-effort (ignored on edge-to-edge Android 15+) */
  }

  const { default: NativeApp } = await import('./NativeApp');
  root.render(
    <StrictMode>
      <NativeApp />
    </StrictMode>,
  );

  // Android's icon splash goes as soon as the first frame is painted: the app's own launch screen
  // (LaunchScreen.tsx: logo + "ChessMed", same navy) is already on screen underneath and holds until Home is
  // ready. It also plays the welcome chime. Hard fallback so the native splash can never get stuck.
  const hide = () => SplashScreen.hide({ fadeOutDuration: 150 }).catch(() => {});
  requestAnimationFrame(() => requestAnimationFrame(hide));
  setTimeout(hide, 4000);
}
