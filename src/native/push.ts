import { PushNotifications } from '@capacitor/push-notifications';
import { updateUserProfile } from '../lib/chessFirebase';

const PROMPTED_KEY = 'chessmed_push_prompted_v1';
let listenersAttached = false;

/**
 * Asks for notification permission (once, at a calm moment after sign-in), registers with FCM and stores the
 * device token on the player's profile (play_users/{uid}.fcmToken) so a server job can target them later.
 * Safe to call repeatedly. Does nothing if google-services.json is not configured.
 */
export async function initPush(uid: string, onOpenRoute: (route: string) => void): Promise<void> {
  try {
    if (!listenersAttached) {
      listenersAttached = true;

      await PushNotifications.createChannel({
        id: 'default',
        name: 'ChessMed updates',
        description: 'Daily puzzles, tournaments and rewards',
        importance: 4,
      }).catch(() => {});

      PushNotifications.addListener('registration', (token) => {
        updateUserProfile(uid, { fcmToken: token.value, fcmUpdatedAt: new Date().toISOString() } as any).catch(() => {});
      });

      PushNotifications.addListener('registrationError', (err) => {
        console.debug('Push registration error (is google-services.json present?)', err);
      });

      PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const route = (action.notification?.data as any)?.route;
        if (typeof route === 'string' && route.startsWith('/')) onOpenRoute(route);
      });
    }

    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
      if (localStorage.getItem(PROMPTED_KEY)) return; // don't nag if they already dismissed once
      localStorage.setItem(PROMPTED_KEY, '1');
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive === 'granted') await PushNotifications.register();
  } catch (e) {
    console.debug('Push init skipped', e);
  }
}
