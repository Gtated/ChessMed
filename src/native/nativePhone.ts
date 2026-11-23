import type { PluginListenerHandle } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

/**
 * Native Firebase phone (SMS) verification for the Android app.
 *
 * The website's invisible reCAPTCHA is rejected inside the app's WebView (auth/invalid-app-credential),
 * so the app asks Android's native Firebase SDK to send the SMS instead (Play Integrity, no reCAPTCHA).
 *
 * The phone sign-in happens only in the NATIVE Firebase layer, which is separate from the JS login the
 * app uses (Google sign-in there runs with skipNativeAuth). We take that phone user's ID token for
 * /api/verify/phone/confirm and then sign the native layer out again, so the main account is untouched.
 */

export type NativeSmsStart =
  | { verified: true; phoneIdToken: string }
  | { verified: false; confirm: (code: string) => Promise<string> };

let autoVerifiedToken: Promise<string> | null = null;
let lateHandle: PluginListenerHandle | null = null;

async function takePhoneIdToken(): Promise<string> {
  const { token } = await FirebaseAuthentication.getIdToken({ forceRefresh: false });
  try {
    await FirebaseAuthentication.signOut();
  } catch {
    /* ignore */
  }
  if (!token) throw new Error('Phone verification failed. Please try again.');
  return token;
}

function toError(e: { message?: string; code?: string }) {
  return Object.assign(new Error(e?.message || 'Could not send the SMS. Please try again.'), { code: e?.code });
}

/**
 * Sends the SMS code. Resolves when the code is sent (enter it with `confirm`), or straight away with a token
 * if Android verified the number instantly. `onAutoVerified` fires if Android reads the SMS by itself later.
 */
export async function nativeSendSmsCode(
  phoneNumber: string,
  opts: { resend?: boolean; onAutoVerified?: (phoneIdToken: string) => void } = {}
): Promise<NativeSmsStart> {
  await lateHandle?.remove();
  lateHandle = null;
  autoVerifiedToken = null;

  const handles: PluginListenerHandle[] = [];
  const cleanup = () => handles.forEach((h) => h.remove());

  return new Promise<NativeSmsStart>(async (resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };

    handles.push(
      await FirebaseAuthentication.addListener('phoneCodeSent', async (e) => {
        const verificationId = e.verificationId;
        // Keep listening: Android may auto-read the SMS and sign in by itself.
        lateHandle = await FirebaseAuthentication.addListener('phoneVerificationCompleted', () => {
          autoVerifiedToken = takePhoneIdToken();
          autoVerifiedToken.then((t) => opts.onAutoVerified?.(t)).catch(() => {});
          lateHandle?.remove();
          lateHandle = null;
        });
        finish(() =>
          resolve({
            verified: false,
            confirm: async (code: string) => {
              if (autoVerifiedToken) return autoVerifiedToken;
              await lateHandle?.remove();
              lateHandle = null;
              await FirebaseAuthentication.confirmVerificationCode({ verificationId, verificationCode: code });
              return takePhoneIdToken();
            },
          })
        );
      }),
      await FirebaseAuthentication.addListener('phoneVerificationCompleted', () => {
        finish(() => takePhoneIdToken().then((t) => resolve({ verified: true, phoneIdToken: t }), reject));
      }),
      await FirebaseAuthentication.addListener('phoneVerificationFailed', (e) => {
        finish(() => reject(toError(e)));
      })
    );

    try {
      await FirebaseAuthentication.signInWithPhoneNumber({
        phoneNumber,
        skipNativeAuth: false,
        resendCode: !!opts.resend,
      } as any);
    } catch (e: any) {
      finish(() => reject(toError(e)));
    }
  });
}
