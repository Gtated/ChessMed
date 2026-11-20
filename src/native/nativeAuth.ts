/**
 * Native Google sign-in. Google blocks OAuth popups/redirects inside WebViews, so inside the app we use the
 * Android account picker (via @capacitor-firebase/authentication) to get a Google ID token, then hand it to
 * your EXISTING Firebase Auth session through PlayAuthContext.loginWithGoogleCredential().
 */
export async function nativeGoogleIdToken(): Promise<string | null> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
  try {
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true } as any);
    return result.credential?.idToken ?? null;
  } catch (e: any) {
    const msg = String(e?.message || e || '').toLowerCase();
    if (msg.includes('cancel') || msg.includes('dismiss') || e?.code === 'SIGN_IN_CANCELED') return null;
    throw e;
  }
}
