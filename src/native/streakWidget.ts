/**
 * App-only: keeps the Android home-screen streak widget up to date (native side:
 * android/app/src/main/java/com/chessmed/twa/StreakWidget*.java). The widget works out "alive / done today"
 * itself from the streak and the time of the last daily quiz, using the same 36h / India-time rules as HomeScreen.
 * Calls fail quietly on builds without the native plugin.
 */
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { UserProfile } from '../types/chessPlay';
import { toDate } from './time';

interface StreakWidgetPlugin {
  update(data: { streak: number; lastQuizMs: number; signedIn: boolean }): Promise<void>;
  takeLaunchRoute(): Promise<{ route?: string }>;
  addListener(event: 'route', cb: (data: { route: string }) => void): Promise<PluginListenerHandle>;
}

const StreakWidget = registerPlugin<StreakWidgetPlugin>('StreakWidget');

let lastSent = '';

/** Sends the player's streak to the widget (only when something changed). */
export function syncStreakWidget(profile: UserProfile | null | undefined): void {
  const data = {
    streak: profile?.streak ?? 0,
    lastQuizMs: toDate(profile?.lastQuizAttempt)?.getTime() ?? 0,
    signedIn: !!profile,
  };
  const key = JSON.stringify(data);
  if (key === lastSent) return;
  lastSent = key;
  StreakWidget.update(data).catch(() => { lastSent = ''; });
}

/** Opens the screen the widget asked for: on a cold start, and on taps while the app is already open. */
export function listenForWidgetRoutes(go: (route: string) => void): () => void {
  let handle: PluginListenerHandle | undefined;
  let stopped = false;
  StreakWidget.takeLaunchRoute().then((r) => { if (!stopped && r?.route) go(r.route); }).catch(() => {});
  StreakWidget.addListener('route', ({ route }) => { if (route) go(route); })
    .then((h) => { handle = h; if (stopped) h.remove(); })
    .catch(() => {});
  return () => { stopped = true; handle?.remove(); };
}
