import type { CapacitorConfig } from '@capacitor/cli';

/**
 * ChessMed Android app.
 *
 * appId: use com.chessmed.twa to UPDATE your existing Google Play listing in place (keeps installs & reviews).
 *        Change to a new id only if you want a brand-new listing.
 */
const config: CapacitorConfig = {
  appId: 'com.chessmed.twa',
  appName: 'ChessMed Academy',
  webDir: 'dist',
  backgroundColor: '#090d16',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: false, // hidden by src/native/bootstrap.tsx once the first screen is painted
      backgroundColor: '#090d16',
      showSpinner: false,
      androidScaleType: 'CENTER_INSIDE',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#090d16',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    FirebaseAuthentication: {
      // Google sign-in returns an ID token to JS; your existing Firebase Auth session is created there.
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
