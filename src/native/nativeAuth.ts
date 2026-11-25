import { Capacitor } from '@capacitor/core';

/** Thrown when the native Google sign-in plugin is missing from this build (no google-services.json). */
export const GOOGLE_NOT_CONFIGURED = 'native/google-not-configured';
/** Thrown when both Google sign-in flows (Credential Manager + legacy) failed on this phone. */
export const GOOGLE_UNAVAILABLE = 'native/google-unavailable';

const UNAVAILABLE_MESSAGE = 'Google sign-in isn’t available on this phone. Please use email instead.';

/** True when the user closed the account picker (Credential Manager or legacy Google Sign-In: status 12501). */
function isCancel(e: any): boolean {
  const msg = String(e?.message || e || '').toLowerCase();
  return msg.includes('cancel') || msg.includes('dismiss') || e?.code === 'SIGN_IN_CANCELED' || /\b12501\b/.test(msg);
}

/** True for Credential Manager failures such as "Your device doesn't support credential manager" / NoCredentialException. */
function isCredentialManagerError(e: any): boolean {
  const text = `${e?.code || ''} ${e?.message || e || ''}`.toLowerCase();
  return /credential ?manager|doesn.?t support|does not support|unsupported|nocredential|no credential|getcredential|credential/.test(text);
}

/**
 * Native Google sign-in. Google blocks OAuth popups/redirects inside WebViews, so inside the app we use the
 * Android account picker (via @capacitor-firebase/authentication) to get a Google ID token, then hand it to
 * your EXISTING Firebase Auth session through PlayAuthContext.loginWithGoogleCredential().
 *
 * First try: Android Credential Manager (plugin default). Some phones (older Google Play services) fail with
 * "Your device doesn't support credential manager" - then we retry ONCE with the legacy Google Sign-In flow.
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
    if (isCancel(e)) return null;
    const msg = String(e?.message || e || '').toLowerCase();
    if (msg.includes('not implemented')) {
      throw Object.assign(new Error('Google sign-in is not set up in this app build yet.'), { code: GOOGLE_NOT_CONFIGURED });
    }
    if (!isCredentialManagerError(e)) throw e;
    console.warn('[nativeAuth] Credential Manager sign-in failed, retrying with legacy Google Sign-In:', e);
  }
  // Second (last) try: legacy Google Sign-In flow, same result shape.
  try {
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true, useCredentialManager: false } as any);
    return result.credential?.idToken ?? null;
  } catch (e: any) {
    if (isCancel(e)) return null;
    console.warn('[nativeAuth] Legacy Google sign-in failed:', e);
    throw Object.assign(new Error(UNAVAILABLE_MESSAGE), { code: GOOGLE_UNAVAILABLE });
  }
}
