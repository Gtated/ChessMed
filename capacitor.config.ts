import type { CapacitorConfig } from '@capacitor/cli';

/**
 * ChessMed Android app.
 *
 * appId: use com.chessmed.twa to UPDATE your existing Google Play listing in place (keeps installs & reviews).
 *        Change to a new id only if you want a brand-new listing.
 */
const config: CapacitorConfig = {
  appId: 'com.chessmed.twa',
  appName: 'ChessMed',
  webDir: 'dist',
  backgroundColor: '#0F172A',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: false, // hidden by src/native/bootstrap.tsx once the first screen is painted
      backgroundColor: '#0F172A',
      showSpinner: false,
      androidScaleType: 'CENTER_INSIDE',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0F172A',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    FirebaseAuthentication: {
      // Google sign-in returns an ID token to JS; your existing Firebase Auth session is created there.
      skipNativeAuth: true,
      providers: ['google.com', 'phone'],
    },
    // Live updates of the web code, self-hosted (src/native/liveUpdate.ts, scripts/publish-live-update.mjs).
    CapacitorUpdater: {
      autoUpdate: false, // we run our own update check (manual mode)
      statsUrl: '', // no stats sent anywhere
      resetWhenUpdate: true, // a new AAB from Play always wins over an older live update
    },
  },
};

export default config;
