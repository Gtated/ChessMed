/**
 * App-only: the "Streaks" leaderboard.
 *  - source: play_users, read as `streak > 0, ordered by streak (highest first), top 300` (not an unsorted list),
 *  - a streak counts only while ALIVE, using the same rule as Home and the widget (streakRule.ts):
 *    streak > 0 AND lastQuizAttempt is today or yesterday in India time,
 *  - sorted by streak (highest first), ties broken by XP,
 *  - cached for about 5 minutes (Refresh skips the cache).
 * Firestore index: none extra needed. `where(streak > 0)` + `orderBy(streak desc)` is on ONE field, which
 * Firestore's automatic single-field index covers.
 * Only public fields are kept (no email, phone or address), so nothing private is cached or shown.
 */
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { getIstTodayStr } from '../../lib/chessFirebase';
import type { UserProfile } from '../../types/chessPlay';
import { isStreakAlive } from './streakRule';

const TTL_MS = 5 * 60 * 1000;
const KEY = 'native_streak_board_v2'; // v2: rows carry lastQuizAttempt (+ cutoff)
/** How many of the highest streaks are read. */
export const STREAK_BOARD_LIMIT = 300;

export type StreakEntry = Pick<UserProfile,
  'uid' | 'username' | 'fullName' | 'photoURL' | 'streak' | 'points' | 'lastQuizAttempt' | 'title' | 'ownedTitles' | 'gamesPlayed'>;

/** `cutoff`: when the read hit the limit, the lowest streak in it (players below it were not read); else null. */
export type StreakBoard = { list: StreakEntry[]; cutoff: number | null };

let mem: { t: number; day: string; data: StreakEntry[]; cutoff: number | null } | null = null;

/** Highest streak first, then most XP. */
export const byStreak = (a: { streak?: number; points?: number }, b: { streak?: number; points?: number }) =>
  (b.streak || 0) - (a.streak || 0) || (b.points || 0) - (a.points || 0);

function toSeconds(ts: any): { seconds: number } | null {
  if (!ts) return null;
  if (typeof ts.seconds === 'number') return { seconds: ts.seconds };
  if (typeof ts.toDate === 'function') return { seconds: Math.floor(ts.toDate().getTime() / 1000) };
  const ms = ts instanceof Date ? ts.getTime() : new Date(ts).getTime();
  return Number.isFinite(ms) ? { seconds: Math.floor(ms / 1000) } : null;
}

const pick = (p: UserProfile): StreakEntry => ({
  uid: p.uid, username: p.username, fullName: p.fullName, photoURL: p.photoURL, streak: p.streak, points: p.points,
  // Kept as plain {seconds} so the localStorage cache keeps it (toDate() reads {seconds}).
  lastQuizAttempt: toSeconds(p.lastQuizAttempt), title: p.title, ownedTitles: p.ownedTitles, gamesPlayed: p.gamesPlayed,
});

/** Alive streaks only, highest first. Re-run on cached lists too, so a streak that broke since can't show. */
const clean = (list: StreakEntry[], now = new Date()) => list.filter((p) => isStreakAlive(p, now)).sort(byStreak);
const fromCache = (c: { data: StreakEntry[]; cutoff?: number | null }): StreakBoard => ({ list: clean(c.data), cutoff: c.cutoff ?? null });

/** `force` (the Refresh button) skips the 5-minute cache. */
export async function getStreakLeaderboard(force = false): Promise<StreakBoard> {
  const today = getIstTodayStr();
  if (!force && mem && mem.day === today && Date.now() - mem.t < TTL_MS) return fromCache(mem);
  if (!force) {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (c && c.day === today && Date.now() - c.t < TTL_MS && Array.isArray(c.data)) { mem = c; return fromCache(c); }
    } catch { /* ignore */ }
  }
  try {
    const snap = await getDocs(query(
      collection(db, 'play_public'),
      where('streak', '>', 0),
      orderBy('streak', 'desc'),
      limit(STREAK_BOARD_LIMIT),
    ));
    const raw = snap.docs.map((d) => pick({ ...(d.data() as UserProfile), uid: (d.data() as UserProfile).uid || d.id }));
    const cutoff = raw.length >= STREAK_BOARD_LIMIT ? (raw[raw.length - 1].streak || 0) : null;
    const data = clean(raw);
    mem = { t: Date.now(), day: today, data, cutoff };
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* ignore */ }
    return { list: data, cutoff };
  } catch (e) {
    // Offline / quota: fall back to the last list we had (filtered again, so a broken streak can't sneak back in).
    try {
      const c = mem || JSON.parse(localStorage.getItem(KEY) || 'null');
      if (c && Array.isArray(c.data)) return fromCache(c);
    } catch { /* ignore */ }
    throw e;
  }
}

/**
 * Puts MY row in the board from my own profile (the same data Home shows), so the board can't show a different
 * streak for me than Home does. If my streak is alive but I wasn't in the loaded list, I'm slotted in where I
 * belong, unless the read was cut off and I'd sit below the lowest streak read (players we never read may be
 * ahead of me): then `rank` is null and `beyond` is true (shown as "300+").
 */
export function placeMe<T extends StreakEntry>(list: T[], cutoff: number | null, me: T | null | undefined, now = new Date()):
  { list: T[]; rank: number | null; beyond: boolean } {
  if (!me?.uid) return { list, rank: null, beyond: false };
  const wasIn = list.some((p) => p.uid === me.uid);
  const others = wasIn ? list.filter((p) => p.uid !== me.uid) : list;
  if (!isStreakAlive(me, now)) return { list: others, rank: null, beyond: false };
  let i = others.findIndex((p) => byStreak(me, p) < 0); // first row I beat
  if (i < 0) i = others.length;
  if (!wasIn && cutoff != null && i >= others.length && (me.streak || 0) <= cutoff) return { list: others, rank: null, beyond: true };
  return { list: [...others.slice(0, i), me, ...others.slice(i)], rank: i + 1, beyond: false };
}
