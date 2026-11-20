import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { App as CapacitorApp } from '@capacitor/app';

export const isNativePlatform = (): boolean => {
  if (typeof window === 'undefined') return false;
  return Capacitor.isNativePlatform();
};

export const isStandaloneApp = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    Capacitor.isNativePlatform() ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true ||
    document.referrer.includes('android-app://')
  );
};

export const isMobileOrAppEnvironment = (): boolean => {
  if (typeof window === 'undefined') return false;
  
  // 1. Installed standalone PWA (Home screen WebAPK) or Capacitor native app
  if (isStandaloneApp()) return true;

  // 2. Mobile User Agent (Android, iPhone, iPad, etc.)
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return true;

  // 3. Touch device with compact viewport (phones and small tablets)
  if (('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.innerWidth <= 840) return true;

  return false;
};

let hasInitializedBackListener = false;

export const initNativeAppPlugins = async () => {
  if (!isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#090d16' });
  } catch (err) {
    console.debug('StatusBar configuration note:', err);
  }

  try {
    await SplashScreen.hide();
  } catch (err) {
    console.debug('SplashScreen note:', err);
  }

  // Handle native Android hardware back button & swipe-to-go-back gesture
  if (!hasInitializedBackListener) {
    hasInitializedBackListener = true;
    try {
      CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        const currentPath = window.location.pathname;
        if (currentPath === '/' || currentPath === '/play-zone') {
          // At root or play-zone hub, minimize/exit app cleanly
          CapacitorApp.exitApp();
        } else if (canGoBack || window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = '/play-zone';
        }
      });
    } catch (err) {
      console.debug('Android backButton listener note:', err);
    }
  }
};


/** Public site origin. Inside the Android app window.location.origin is https://localhost, so use the real site. */
export const publicOrigin = (): string =>
  isNativePlatform() ? 'https://chessmed.com' : window.location.origin;
