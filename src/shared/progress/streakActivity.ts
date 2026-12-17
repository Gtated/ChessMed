/**
 * App-only: ANY activity keeps the daily streak (owner's decision, 27 Nov 2026), like Duolingo.
 * Puzzles, Storm, Arena games, Guess the Player, Coin Rush, Chess Basics, the Daily Quiz and Trivia all count.
 *
 * Daily rule (owner's decision, 4 Dec 2026), in India time (IST): the first activity of a new IST day -> +1 if
 * the last one was yesterday; if a whole IST day was missed -> back to 1 (unless a Streak Freeze covers it, see
 * streakFreeze.ts); later activities that day change nothing. (The website still uses its older 36h rule.)
 * Milestone bonus XP + badges at 7/14/21/28 days work exactly as before (calculateStreakMilestones).
 *
 * It writes `lastQuizAttempt` (the field every streak check reads: website, Home, widget, freezes), so the
 * website keeps the streak going too. "Is today's quiz done?" is NOT read from that field (see dailyQuiz.ts).
 * Counted once per day per account: the first activity runs a small transaction, later ones are skipped.
 */
import { doc, getDoc, runTransaction, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { addActivityLog, calculateStreakMilestones } from '../../lib/chessFirebase';
import { checkStreakFreeze, withFreezeApplied } from './streakFreeze';
import { istDayKey, istDaysBetween, toDate } from './time';
import { queueStreakCelebration } from './streakCelebrationQueue';

const doneKey = (uid: string) => `cm_streak_counted_${uid}`;
const localDay = (d = new Date()) => istDayKey(d); // the IST day

/** True if this account's activity has already been counted today (on this phone). */
function countedToday(uid: string): boolean {
  try { return localStorage.getItem(doneKey(uid)) === localDay(); } catch { return false; }
}

/** What counting today did (for the daily celebration, StreakCelebration.tsx). */
export type StreakResult = {
  changed: boolean;
  /** The streak before today (after any freeze); 0 when a new streak starts. */
  from: number;
  to: number;
  bonusXp: number;
  /** 7 / 14 / 21 / 28 when today reached one of them. */
  milestone?: number;
  /** The badge given with the bonus XP (e.g. streak_7), if any. */
  badge?: string;
  /** A Streak Freeze covered yesterday. */
  freezeUsed: boolean;
  /** A Streak Freeze was really given for this milestone (not when already full). */
  freezeEarned: boolean;
  /** IST days covered by freezes (for the week row). */
  frozenDays: string[];
};

const MILESTONES = [7, 14, 21, 28];
const running = new Map<string, Promise<StreakResult | null>>();

/**
 * Counts today for the streak. Call it when the player finishes something (a puzzle, a game, a round...).
 * Resolves to what happened (null when nothing was done: guest, already counted, offline...). When today really
 * moved the streak, the daily celebration is queued (shown later at a calm moment, see streakCelebrationQueue.ts).
 * Never throws.
 */
export function countStreakDay(uid: string | null | undefined, isAnonymous = false): Promise<StreakResult | null> {
  if (!uid || isAnonymous || countedToday(uid)) return Promise.resolve(null);
  const busy = running.get(uid);
  if (busy) return busy;
  const job = (async (): Promise<StreakResult | null> => {
    try {
      // 1) A missed day may be covered by a Streak Freeze first (same as opening the app).
      const fr = await checkStreakFreeze(uid).catch(() => null);
      // 2) Count today.
      const ref = doc(db, 'play_users', uid);
      const res = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return null;
        const p = snap.data() as { streak?: number; lastQuizAttempt?: unknown; badges?: string[]; points?: number; streakFreezeDays?: string[] };
        const now = new Date();
        const streak = typeof p.streak === 'number' ? p.streak : 0;
        const last = toDate(p.lastQuizAttempt);
        const frozenDays = Array.isArray(p.streakFreezeDays) ? p.streakFreezeDays : [];
        let next: number;
        const gap = last ? istDaysBetween(last, now) : Infinity;
        if (gap <= 0) {
          if (streak > 0) return { changed: false, from: streak, to: streak, bonus: 0, frozenDays }; // today already counted (e.g. on the website)
          next = 1;
        } else if (gap === 1) {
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
        return { changed: true, from: next === 1 ? 0 : streak, to: next, bonus: m.bonusXp, badge: m.newBadges[0], frozenDays };
      });
      try { localStorage.setItem(doneKey(uid), localDay()); } catch { /* ignore */ }
      if (!res) return null;
      if (res.bonus) {
        addActivityLog({
          userId: uid, type: 'streak_milestone', title: `🔥 ${res.to}-Day Streak Milestone!`,
          description: `Completed ${res.to} consecutive active days! Awarded +${res.bonus} Streak Bonus XP!`,
          points: res.bonus, timestamp: new Date(),
        }).catch(() => {});
      }
      // A 7-day milestone gives a Streak Freeze: give it now (same transaction as on app open), so the
      // celebration can show it. Only when one was really given (not when already full).
      let freezeEarned = false;
      if (res.changed && res.to >= 7 && res.to % 7 === 0) {
        const after = await checkStreakFreeze(uid).catch(() => null);
        freezeEarned = !!after?.earned;
      }
      // Yesterday was covered by a freeze: used just now, or already on app open (NativeShell checks first).
      const yesterday = istDayKey(new Date(Date.now() - 86400000));
      const freezeUsed = (fr?.used ?? 0) > 0 || (res.changed && res.from > 0 && res.frozenDays.includes(yesterday));
      const out: StreakResult = {
        changed: res.changed, from: res.from, to: res.to, bonusXp: res.bonus,
        milestone: MILESTONES.includes(res.to) && res.changed ? res.to : undefined,
        badge: res.badge, freezeUsed, freezeEarned, frozenDays: res.frozenDays,
      };
      if (out.changed) queueStreakCelebration(uid, out);
      return out;
    } catch (e) {
      console.warn('[streak] could not count today:', e);
      return null;
    } finally {
      running.delete(uid);
    }
  })();
  running.set(uid, job);
  return job;
}

/**
 * Same as countStreakDay, as a boolean: true if the streak or profile changed (the caller should then refresh
 * the profile). Never throws; does nothing for guests or when offline.
 */
export function countStreakActivity(uid: string | null | undefined, isAnonymous = false): Promise<boolean> {
  return countStreakDay(uid, isAnonymous).then((r) => !!r?.changed);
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
