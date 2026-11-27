/**
 * App-only: ANY activity keeps the daily streak (owner's decision, 27 Nov 2026), like Duolingo.
 * Puzzles, Storm, Arena games, Guess the Player, Coin Rush, Chess Basics, the Daily Quiz and Trivia all count.
 *
 * Same rules as the website's quiz streak (submitQuizAnswer in src/lib/chessFirebase.ts), just triggered by
 * any game: first activity of a new day within 36h of the last one -> +1; more than 36h -> back to 1 (unless a
 * Streak Freeze covers it, see streakFreeze.ts); later activities that day change nothing.
 * Milestone bonus XP + badges at 7/14/21/28 days work exactly as before (calculateStreakMilestones).
 *
 * It writes `lastQuizAttempt` (the field every streak check reads: website, Home, widget, freezes), so the
 * website keeps the streak going too. "Is today's quiz done?" is NOT read from that field (see dailyQuiz.ts).
 * Counted once per day per account: the first activity runs a small transaction, later ones are skipped.
 */
import { doc, getDoc, runTransaction, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { addActivityLog, calculateStreakMilestones, isSameDay } from '../lib/chessFirebase';
import { checkStreakFreeze, withFreezeApplied } from './streakFreeze';
import { toDate } from './time';

const GRACE_HOURS = 36;
const doneKey = (uid: string) => `cm_streak_counted_${uid}`;
const localDay = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; // same "day" as isSameDay
const running = new Map<string, Promise<boolean>>();

/** True if this account's activity has already been counted today (on this phone). */
function countedToday(uid: string): boolean {
  try { return localStorage.getItem(doneKey(uid)) === localDay(); } catch { return false; }
}

/**
 * Counts today for the streak. Call it when the player finishes something (a puzzle, a game, a round...).
 * Resolves to true if the streak or profile changed (the caller should then refresh the profile).
 * Never throws; does nothing for guests or when offline.
 */
export function countStreakActivity(uid: string | null | undefined, isAnonymous = false): Promise<boolean> {
  if (!uid || isAnonymous || countedToday(uid)) return Promise.resolve(false);
  const busy = running.get(uid);
  if (busy) return busy;
  const job = (async () => {
    try {
      // 1) A missed day may be covered by a Streak Freeze first (same as opening the app).
      await checkStreakFreeze(uid).catch(() => null);
      // 2) Count today.
      const ref = doc(db, 'play_users', uid);
      const res = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return null;
        const p = snap.data() as { streak?: number; lastQuizAttempt?: unknown; badges?: string[]; points?: number };
        const now = new Date();
        const streak = typeof p.streak === 'number' ? p.streak : 0;
        const last = toDate(p.lastQuizAttempt);
        let next: number;
        if (last && isSameDay(last, now)) {
          if (streak > 0) return { changed: false, streak, bonus: 0 }; // today already counted (e.g. on the website)
          next = 1;
        } else if (last && (now.getTime() - last.getTime()) / 3600000 <= GRACE_HOURS) {
          next = streak + 1;
        } else {
          next = 1;
        }
        const badges = [...(p.badges || [])];
        const m = calculateStreakMilestones(next, badges);
        const updates: Record<string, unknown> = { streak: next, lastQuizAttempt: Timestamp.fromDate(now) };
        if (m.bonusXp > 0) {
          // Same as the quiz: bonus XP + streak badge in one write (the rules allow this exact pairing).
          updates.points = (p.points || 0) + m.bonusXp;
          updates.badges = [...badges, ...m.newBadges];
        }
        tx.update(ref, updates);
        return { changed: true, streak: next, bonus: m.bonusXp };
      });
      try { localStorage.setItem(doneKey(uid), localDay()); } catch { /* ignore */ }
      if (res?.bonus) {
        addActivityLog({
          userId: uid, type: 'streak_milestone', title: `🔥 ${res.streak}-Day Streak Milestone!`,
          description: `Completed ${res.streak} consecutive active days! Awarded +${res.bonus} Streak Bonus XP!`,
          points: res.bonus, timestamp: new Date(),
        }).catch(() => {});
      }
      return !!res?.changed;
    } catch (e) {
      console.warn('[streak] could not count today:', e);
      return false;
    } finally {
      running.delete(uid);
    }
  })();
  running.set(uid, job);
  return job;
}

const FRESH_FIELDS = ['streak', 'lastQuizAttempt', 'points', 'badges', 'lastXpDate', 'dailyXpEarned',
  'streakFreezes', 'streakFreezeDays', 'streakFreezeAwardedFor'] as const;

/**
 * For the Daily Quiz and Trivia: count today FIRST, then hand back the profile with the fresh streak fields,
 * so the quiz/trivia save sees "already played today" and keeps the streak (a wrong answer no longer resets it,
 * and today is never counted twice). Falls back to the Streak Freeze check when offline.
 */
export async function withStreakCounted<T extends object>(uid: string, profile: T, isAnonymous = false): Promise<T> {
  if (isAnonymous) return withFreezeApplied(uid, profile);
  try {
    const counted = await Promise.race([
      countStreakActivity(uid).then(() => countedToday(uid)),
      new Promise<false>((res) => setTimeout(() => res(false), 5000)), // never keep the player waiting
    ]);
    if (!counted) return withFreezeApplied(uid, profile);
    const snap = await getDoc(doc(db, 'play_users', uid));
    if (!snap.exists()) return profile;
    const d = snap.data() as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    for (const k of FRESH_FIELDS) if (k in d) patch[k] = d[k];
    return { ...profile, ...patch };
  } catch {
    return withFreezeApplied(uid, profile);
  }
}
