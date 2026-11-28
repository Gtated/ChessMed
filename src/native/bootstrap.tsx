import { StrictMode } from 'react';
import type { Root } from 'react-dom/client';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { installNativeFetch, installNativeWindowOpen } from './runtime';

/** Called from src/main.tsx only when running inside the Android app. */
export async function bootNative(root: Root): Promise<void> {
  const bootStart = performance.now();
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

  // Hide the splash once the first frame is painted, but keep the logo up for at least ~1.2 s after launch
  // so players actually see it; hard fallback so it can never get stuck.
  // The welcome chime plays once per app launch, as the splash fades (not when returning from the background).
  let chimed = false;
  const hide = () => {
    if (!chimed) { chimed = true; import('./startupSound').then((m) => m.playStartupSound()).catch(() => {}); }
    return SplashScreen.hide({ fadeOutDuration: 300 }).catch(() => {});
  };
  requestAnimationFrame(() => setTimeout(hide, Math.max(350, 1200 - (performance.now() - bootStart))));
  setTimeout(hide, 4000);
}
