/**
 * App-only: THE "is this streak alive?" rule. Home, the Streaks board and the home-screen widget all use it, so
 * they always agree. (The widget's native side, StreakWidgetRenderer.java, redraws at midnight without the app,
 * so it repeats this exact rule in Java on the same inputs: `streak` and the time of `lastQuizAttempt`.)
 *
 * Rule (owner's decision, 4 Dec 2026): alive while streak > 0 AND the last streak activity (`lastQuizAttempt`,
 * written by any game, puzzle or quiz: see streakActivity.ts) was today or yesterday in India time.
 * It breaks at 12 AM IST after a whole day with no play. `lastXpDate` is NOT used.
 */
import { istDaysBetween, toDate } from './time';

type StreakFields = { streak?: number; lastQuizAttempt?: unknown } | null | undefined;

/** When the player last did something that counts for the streak (or null). */
export function lastStreakActivity(p: StreakFields): Date | null {
  return toDate(p?.lastQuizAttempt);
}

/** True while the streak is alive (see the rule above). */
export function isStreakAlive(p: StreakFields, now: Date = new Date()): boolean {
  const last = lastStreakActivity(p);
  return (p?.streak ?? 0) > 0 && !!last && istDaysBetween(last, now) <= 1;
}

/** The streak to show: the real number while alive, otherwise 0. */
export function aliveStreak(p: StreakFields, now: Date = new Date()): number {
  return isStreakAlive(p, now) ? (p!.streak as number) : 0;
}
