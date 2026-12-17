import { StrictMode, useEffect } from 'react';
import type { Root } from 'react-dom/client';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { installNativeFetch, installNativeWindowOpen } from './runtime';
import { installAppPlatform } from './appPlatform';

/**
 * Live updates: tells the updater "this bundle works" only after React has rendered the app shell
 * (effects don't run when that render crashed), then starts the update check a little later so it
 * doesn't compete with startup. A bundle that crashes before this is rolled back by the plugin.
 */
function LiveUpdateReady() {
  useEffect(() => {
    let timer = 0;
    const raf = requestAnimationFrame(() => {
      import('./liveUpdate').then((m) => {
        m.markAppReady();
        timer = window.setTimeout(() => m.startLiveUpdates(), 3000);
      }).catch(() => {});
    });
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); };
  }, []);
  return null;
}

/** Called from src/main.tsx only when running inside the Android app. */
export async function bootNative(root: Root): Promise<void> {
  // Shared code (src/shared) asks the platform for voice packs, phone speech and keep-awake: the app's answers first.
  installAppPlatform();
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
      <LiveUpdateReady />
    </StrictMode>,
  );

  // Only ONE launch screen: Android's icon splash stays until the first screen is ready (LaunchScreen.tsx hides
  // it and plays the welcome chime, at most ~6 s). Last-resort fallback in case React never gets that far.
  setTimeout(() => SplashScreen.hide({ fadeOutDuration: 150 }).catch(() => {}), 8000);
}
