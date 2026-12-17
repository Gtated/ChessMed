/**
 * App-only: keeps the Android home-screen streak widget up to date (native side:
 * android/app/src/main/java/com/chessmed/twa/StreakWidget*.java). The widget works out "alive / done today"
 * itself from the streak and the time of the last streak activity, using the shared rule in streakRule.ts
 * (isStreakAlive: the same one Home and the Streaks board use; breaks at 12 AM IST after a missed day).
 * Calls fail quietly on builds without the native plugin.
 */
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { UserProfile } from '../types/chessPlay';
import { lastStreakActivity } from '../shared/progress/streakRule';
import type { FreezeFields } from '../shared/progress/streakFreeze';

interface StreakWidgetPlugin {
  update(data: { streak: number; lastQuizMs: number; signedIn: boolean; frozenDays: string }): Promise<void>;
  takeLaunchRoute(): Promise<{ route?: string }>;
  addListener(event: 'route', cb: (data: { route: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: 'pinned', cb: () => void): Promise<PluginListenerHandle>;
  isPinned(): Promise<{ pinned: boolean }>;
  requestPin(opts: { size: 'large' | 'small' }): Promise<{ supported: boolean }>;
}

const StreakWidget = registerPlugin<StreakWidgetPlugin>('StreakWidget');

let lastSent = '';

/** Sends the player's streak to the widget (only when something changed). */
export function syncStreakWidget(profile: UserProfile | null | undefined): void {
  const data = {
    streak: profile?.streak ?? 0,
    // Same inputs as isStreakAlive() (streakRule.ts); the native renderer applies that same rule at draw time,
    // so it stays right after midnight even while the app is closed.
    lastQuizMs: lastStreakActivity(profile)?.getTime() ?? 0,
    signedIn: !!profile,
    // IST days covered by a Streak Freeze, as comma-separated day numbers (days since 1 Jan 1970).
    frozenDays: ((profile as FreezeFields | null | undefined)?.streakFreezeDays || [])
      .map((k) => Math.floor(Date.parse(k) / 86400000)).filter((n) => Number.isFinite(n)).join(','),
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

/** Is either streak widget on the home screen? false on builds without the plugin. */
export async function isWidgetPinned(): Promise<boolean> {
  try { return !!(await StreakWidget.isPinned())?.pinned; } catch { return false; }
}

/**
 * Asks Android to show its own "Add to home screen" dialog for the widget. Resolves false when this phone or
 * launcher can't pin widgets from an app (or on builds without the plugin), so the caller shows manual steps.
 */
export async function requestPinWidget(size: 'large' | 'small' = 'large'): Promise<boolean> {
  try { return !!(await StreakWidget.requestPin({ size }))?.supported; } catch { return false; }
}

/** Called when the player really added a widget after requestPinWidget. Returns an unsubscribe function. */
export function onWidgetPinned(cb: () => void): () => void {
  let handle: PluginListenerHandle | undefined;
  let stopped = false;
  StreakWidget.addListener('pinned', () => cb())
    .then((h) => { handle = h; if (stopped) h.remove(); })
    .catch(() => {});
  return () => { stopped = true; handle?.remove(); };
}
