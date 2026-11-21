import { Capacitor } from '@capacitor/core';

/** Thrown when the native Google sign-in plugin is missing from this build (no google-services.json). */
export const GOOGLE_NOT_CONFIGURED = 'native/google-not-configured';

/**
 * Native Google sign-in. Google blocks OAuth popups/redirects inside WebViews, so inside the app we use the
 * Android account picker (via @capacitor-firebase/authentication) to get a Google ID token, then hand it to
 * your EXISTING Firebase Auth session through PlayAuthContext.loginWithGoogleCredential().
 *
 * The plugin only loads when android/app/google-services.json is present (it needs the native Firebase app).
 * Without it, Capacitor reports the plugin as "not implemented on android"; we turn that into a clear error.
 */
export async function nativeGoogleIdToken(): Promise<string | null> {
  if (!Capacitor.isPluginAvailable('FirebaseAuthentication')) {
    throw Object.assign(new Error('Google sign-in is not set up in this app build yet.'), { code: GOOGLE_NOT_CONFIGURED });
  }
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  try {
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true } as any);
    return result.credential?.idToken ?? null;
  } catch (e: any) {
    const msg = String(e?.message || e || '').toLowerCase();
    if (msg.includes('cancel') || msg.includes('dismiss') || e?.code === 'SIGN_IN_CANCELED') return null;
    if (msg.includes('not implemented')) {
      throw Object.assign(new Error('Google sign-in is not set up in this app build yet.'), { code: GOOGLE_NOT_CONFIGURED });
    }
    throw e;
  }
}
