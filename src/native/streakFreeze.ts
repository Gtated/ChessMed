/**
 * App-only: Streak Freezes (like Duolingo).
 *
 * Rules (owner's decision, 26 Nov 2026):
 *  - Free, never bought. Every player starts with 1. +1 at every 7-day streak milestone (7, 14, 21, 28, 35 ...).
 *  - You can hold at most MAX_FREEZES (2). A freeze earned while full is lost.
 *  - If the streak would break (last daily quiz more than 36h ago, the same rule the website uses) and you
 *    have enough freezes for the missed IST days, they are used automatically when you next open the app.
 *    If you missed more days than you have freezes, none are used and the streak breaks as normal.
 *  - A frozen day keeps the streak but does not add +1. Milestone bonus XP works as before.
 *
 * How it stays compatible with the website without changing website code: using a freeze moves
 * `lastQuizAttempt` to 23:59 IST yesterday (and `lastXpDate` to yesterday if it was older), so the website's
 * existing 36h / IST rules see an unbroken streak. Points are never touched.
 *
 * Fields on play_users/{uid}: streakFreezes (0..2), streakFreezeDays (IST days covered, last 14),
 * streakFreezeAwardedFor (the milestone a freeze was last given for, so each milestone gives one only once).
 */
import { doc, runTransaction, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { istDayKey, toDate } from './time';

export const MAX_FREEZES = 2;
const STARTER_FREEZES = 1;
const GRACE_HOURS = 36;
const DAY_MS = 86400000;

export type FreezeFields = { streakFreezes?: number; streakFreezeDays?: string[]; streakFreezeAwardedFor?: number };

export type FreezeResult = { used: number; earned: boolean; streak: number; left: number; changed: boolean; patch: Record<string, unknown> };

const shiftDay = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** Freezes the player holds (a player who never had the field gets the starter freeze). */
export function freezesOf(p: FreezeFields | null | undefined): number {
  if (!p) return 0;
  const n = typeof p.streakFreezes === 'number' ? p.streakFreezes : STARTER_FREEZES;
  return Math.max(0, Math.min(MAX_FREEZES, Math.floor(n)));
}

/** Checks the player's streak, uses freezes if needed, gives earned ones. Safe to call often (a transaction). */
export async function checkStreakFreeze(uid: string, now = new Date()): Promise<FreezeResult | null> {
  const ref = doc(db, 'play_users', uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return null;
    const p = snap.data() as FreezeFields & { streak?: number; lastQuizAttempt?: unknown; lastXpDate?: string };
    const streak = typeof p.streak === 'number' ? p.streak : 0;
    const updates: Record<string, unknown> = {};
    let freezes = freezesOf(p);
    if (p.streakFreezes !== freezes) updates.streakFreezes = freezes;

    // 1) Use freezes for missed days.
    let used = 0;
    const last = toDate(p.lastQuizAttempt);
    const hours = last ? (now.getTime() - last.getTime()) / 3600000 : Infinity;
    let alive = streak > 0 && hours <= GRACE_HOURS;
    if (streak > 0 && last && !alive) {
      const today = istDayKey(now);
      const lastDay = istDayKey(last);
      const missed = Math.round((Date.parse(today) - Date.parse(lastDay)) / DAY_MS) - 1;
      // missed can be 0 when the quiz was early yesterday and it's now past the 36h window: one freeze covers it.
      const need = Math.max(1, missed);
      if (need <= freezes) {
        const yesterday = shiftDay(today, -1);
        const covered = Array.from({ length: Math.max(0, missed) }, (_, i) => shiftDay(lastDay, i + 1));
        freezes -= need;
        used = need;
        alive = true;
        updates.streakFreezes = freezes;
        updates.streakFreezeDays = [...(Array.isArray(p.streakFreezeDays) ? p.streakFreezeDays : []), ...covered].slice(-14);
        updates.lastQuizAttempt = Timestamp.fromMillis(Date.parse(`${today}T00:00:00+05:30`) - 60000); // 23:59 IST yesterday
        if (!p.lastXpDate || p.lastXpDate < yesterday) { updates.lastXpDate = yesterday; updates.dailyXpEarned = 0; }
      }
    }

    // 2) Earn a freeze at each 7-day milestone of the current run.
    let earned = false;
    let awarded = typeof p.streakFreezeAwardedFor === 'number' ? p.streakFreezeAwardedFor : 0;
    if (streak < awarded) { awarded = 0; updates.streakFreezeAwardedFor = 0; } // a new run started
    if (alive && streak >= 7) {
      const m = Math.floor(streak / 7) * 7;
      if (m > awarded) {
        updates.streakFreezeAwardedFor = m;
        if (freezes < MAX_FREEZES) { freezes += 1; earned = true; updates.streakFreezes = freezes; }
      }
    }

    const changed = Object.keys(updates).length > 0;
    if (changed) tx.update(ref, updates);
    return { used, earned, streak, left: freezes, changed, patch: updates };
  });
}

/**
 * For the 7-day row on Home: which of the last 7 IST days are inside the streak run ("lit"), and which of
 * those were covered by a freeze. Walks back from the last quiz day; frozen days don't use up a streak day.
 */
export function streakDayMarks(anchor: string | null, streak: number, frozenDays: string[] | undefined, keys: string[]) {
  const frozen = new Set(frozenDays || []);
  const marks = new Map<string, 'lit' | 'frozen'>();
  if (!anchor || streak <= 0) return marks;
  let real = 0;
  for (let day = anchor, i = 0; i < 60 && day >= keys[0]; day = shiftDay(day, -1), i++) {
    if (frozen.has(day)) { marks.set(day, 'frozen'); continue; }
    if (real >= streak) break;
    real += 1;
    marks.set(day, 'lit');
  }
  return marks;
}

/**
 * Call right before saving a quiz / trivia result: applies any freeze first and returns the profile with the
 * new lastQuizAttempt etc., so the save (which works from the in-memory profile) doesn't undo the freeze.
 */
export async function withFreezeApplied<T extends object>(uid: string, profile: T): Promise<T> {
  try {
    // Don't keep the player waiting when offline (transactions need the network).
    const r = await Promise.race([checkStreakFreeze(uid), new Promise<null>((res) => setTimeout(() => res(null), 4000))]);
    return r && r.changed ? { ...profile, ...r.patch } : profile;
  } catch {
    return profile;
  }
}
