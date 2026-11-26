/**
 * App-only: live leaderboards for the Ranks screen.
 * One Firestore listener on play_users (the same query the website's boards use) while the Ranks screen is
 * open and the app is in the foreground. The first snapshot costs the same reads as one normal load; after
 * that Firestore only sends the players whose data changed, so XP and positions update live.
 * Ranking rules are the website's own (`mergeWithMockLegends`) and the streak rules from streakBoard.ts.
 */
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getIstTodayStr, mergeWithMockLegends } from '../lib/chessFirebase';
import type { UserProfile } from '../types/chessPlay';
import { hasActiveStreak } from './streakBoard';

export type LiveBoards = { global: UserProfile[]; daily: UserProfile[]; streak: UserProfile[] };

export function buildBoards(users: UserProfile[]): LiveBoards {
  const today = getIstTodayStr();
  const streak = users
    .filter((p) => hasActiveStreak(p, today))
    .sort((a, b) => (b.streak || 0) - (a.streak || 0) || (b.points || 0) - (a.points || 0));
  // The website's merge joins accounts with the SAME NAME into one row and can carry one account's title
  // onto the other (bug: a CM bought on one "Ganesh Tated" account showed on the other). Each row gets the
  // title of its own account back here, so a title only ever shows next to the account that owns it.
  const byUid = new Map(users.map((u) => [u.uid, u]));
  const ownTitles = (list: UserProfile[]) => list.map((p) => {
    const own = byUid.get(p.uid);
    return own ? { ...p, title: own.title, ownedTitles: own.ownedTitles } : p;
  });
  return {
    global: ownTitles(mergeWithMockLegends(users, 'global')),
    daily: ownTitles(mergeWithMockLegends(users, 'daily', 5)),
    streak,
  };
}

/**
 * Calls `onData` with fresh boards on every change. Pauses while the app is hidden (no reads in the
 * background) and resumes when it comes back. Returns an unsubscribe function.
 */
export function subscribeLiveBoards(onData: (b: LiveBoards) => void, onError: (e: unknown) => void): () => void {
  let unsub: (() => void) | null = null;
  const start = () => {
    if (unsub) return;
    unsub = onSnapshot(
      query(collection(db, 'play_users'), limit(1000)),
      (snap) => {
        const users = snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: (d.data() as UserProfile).uid || d.id }));
        onData(buildBoards(users));
      },
      (e) => { unsub = null; onError(e); },
    );
  };
  const stop = () => { unsub?.(); unsub = null; };
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener('visibilitychange', onVis);
  if (!document.hidden) start();
  return () => { document.removeEventListener('visibilitychange', onVis); stop(); };
}
