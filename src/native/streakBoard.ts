/**
 * App-only: the "Streaks" leaderboard. Same logic as the website's getStreakLeaderboard():
 *  - source: play_users (like the other boards),
 *  - a streak counts only while ACTIVE: streak > 0 AND lastXpDate is today or yesterday in India time,
 *  - sorted by streak (highest first), ties broken by XP,
 *  - cached for about 5 minutes.
 * Only public fields are kept (no email, phone or address), so nothing private is cached or shown.
 */
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getIstTodayStr } from '../lib/chessFirebase';
import type { UserProfile } from '../types/chessPlay';

const TTL_MS = 5 * 60 * 1000;
const KEY = 'native_streak_board_v1';

export type StreakEntry = Pick<UserProfile,
  'uid' | 'username' | 'fullName' | 'photoURL' | 'streak' | 'points' | 'lastXpDate' | 'title' | 'ownedTitles' | 'gamesPlayed'>;

let mem: { t: number; day: string; data: StreakEntry[] } | null = null;

/** Yesterday's India-time date (YYYY-MM-DD) for a given India-time today. */
function dayBefore(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
}

/** True while the streak is still alive: streak > 0 and the player earned XP today or yesterday (IST). */
export function hasActiveStreak(p: Pick<UserProfile, 'streak' | 'lastXpDate'> | null | undefined, today = getIstTodayStr()): boolean {
  if (!p || !(p.streak > 0) || !p.lastXpDate) return false;
  return p.lastXpDate === today || p.lastXpDate === dayBefore(today);
}

const pick = (p: UserProfile): StreakEntry => ({
  uid: p.uid, username: p.username, fullName: p.fullName, photoURL: p.photoURL, streak: p.streak, points: p.points,
  lastXpDate: p.lastXpDate, title: p.title, ownedTitles: p.ownedTitles, gamesPlayed: p.gamesPlayed,
});

export async function getStreakLeaderboard(force = false): Promise<StreakEntry[]> {
  const today = getIstTodayStr();
  if (!force && mem && mem.day === today && Date.now() - mem.t < TTL_MS) return mem.data;
  if (!force) {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (c && c.day === today && Date.now() - c.t < TTL_MS && Array.isArray(c.data)) { mem = c; return c.data; }
    } catch { /* ignore */ }
  }
  try {
    const snap = await getDocs(query(collection(db, 'play_users'), limit(1000)));
    const data = snap.docs
      .map((d) => ({ ...(d.data() as UserProfile), uid: (d.data() as UserProfile).uid || d.id }))
      .filter((p) => hasActiveStreak(p, today))
      .sort((a, b) => (b.streak || 0) - (a.streak || 0) || (b.points || 0) - (a.points || 0))
      .map(pick);
    mem = { t: Date.now(), day: today, data };
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* ignore */ }
    return data;
  } catch (e) {
    // Offline / quota: fall back to the last list we had (filtered again, so a stale day can't sneak back in).
    try {
      const c = mem || JSON.parse(localStorage.getItem(KEY) || 'null');
      if (c && Array.isArray(c.data)) return (c.data as StreakEntry[]).filter((p) => hasActiveStreak(p, today));
    } catch { /* ignore */ }
    throw e;
  }
}
