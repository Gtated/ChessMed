/**
 * App-only: live leaderboards for the Ranks screen and the Hall of Fame.
 * One Firestore listener on play_users (the same query the website's boards use) while Ranks or the Hall of
 * Fame is open and the app is in the foreground. The first snapshot costs the same reads as one normal load;
 * after that Firestore only sends the players whose data changed, so XP and positions update live.
 * The listener is shared and stays open for a short while after the last screen closes, so going
 * Ranks -> Hall of Fame -> back does not read everything again.
 * Ranking rules are the website's own (`mergeWithMockLegends`). The Streaks board is NOT built here: it has its
 * own query sorted by streak (streakBoard.ts), so it is never cut off by this unsorted limit(1000) read.
 */
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { mergeWithMockLegends } from '../../lib/chessFirebase';
import type { UserProfile } from '../../types/chessPlay';
import { TITLES, topTitle, type TitleId } from './titles';

/** Hall of Fame: real players with a title, one group per title, highest title first (Super GM ... CM). */
export type FameGroup = { id: TitleId; players: UserProfile[] };
export type LiveBoards = { global: UserProfile[]; daily: UserProfile[]; fame: FameGroup[] };

/** Every real player under their HIGHEST title only, sorted by XP inside each title. */
export function buildFame(users: UserProfile[]): FameGroup[] {
  const groups = new Map<TitleId, UserProfile[]>(TITLES.map((t) => [t.id, []]));
  for (const u of users) {
    const t = topTitle(u);
    if (t) groups.get(t.id)!.push(u);
  }
  return [...TITLES].reverse().map((t) => ({
    id: t.id,
    players: groups.get(t.id)!.sort((a, b) => (b.points || 0) - (a.points || 0)),
  }));
}

export function buildBoards(users: UserProfile[]): LiveBoards {
  // The website's merge joins accounts with the SAME NAME into one row and can carry one account's title
  // onto the other (bug: a CM bought on one "Ganesh Tated" account showed on the other). Each row gets the
  // title of its own account back here, so a title only ever shows next to the account that owns it.
  const byUid = new Map(users.map((u) => [u.uid, u]));
  const ownTitles = (list: UserProfile[]) => list.map((p) => {
    const own = byUid.get(p.uid);
    // Titles unlock by XP: use this account's OWN XP (a merged row's XP may include another account's), and
    // sample "legend" rows (no account) get no XP title.
    return own
      ? { ...p, title: own.title, ownedTitles: own.ownedTitles, titlePoints: own.points || 0 }
      : { ...p, titlePoints: 0 };
  });
  return {
    global: ownTitles(mergeWithMockLegends(users, 'global')),
    daily: ownTitles(mergeWithMockLegends(users, 'daily', 5)),
    // Built from the raw play_users docs only, so sample "legend" players never appear in it.
    fame: buildFame(users),
  };
}

// ---- One shared listener ----
type Sub = { onData: (b: LiveBoards) => void; onError: (e: unknown) => void };
const subs = new Set<Sub>();
let unsub: (() => void) | null = null;
let last: LiveBoards | null = null;
let lingerTimer: number | undefined;
const LINGER_MS = 30000;

function start() {
  if (unsub || document.hidden || !subs.size) return;
  unsub = onSnapshot(
    query(collection(db, 'play_public'), limit(1000)),
    (snap) => {
      const users = snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: (d.data() as UserProfile).uid || d.id }));
      last = buildBoards(users);
      subs.forEach((s) => s.onData(last!));
    },
    (e) => { unsub = null; last = null; subs.forEach((s) => s.onError(e)); },
  );
}
function stop() { unsub?.(); unsub = null; }

let visHooked = false;
function hookVisibility() {
  if (visHooked) return;
  visHooked = true;
  // No reads in the background; picks up again when the app comes back (if a screen still wants it).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stop(); last = null; } else start();
  });
}

/**
 * Calls `onData` with fresh boards on every change (straight away if a recent snapshot is in memory).
 * `fresh` drops the shared listener and starts a new one (the Refresh button). Returns an unsubscribe function.
 */
export function subscribeLiveBoards(onData: (b: LiveBoards) => void, onError: (e: unknown) => void, fresh = false): () => void {
  hookVisibility();
  window.clearTimeout(lingerTimer);
  if (fresh) { stop(); last = null; }
  const s: Sub = { onData, onError };
  subs.add(s);
  if (last) onData(last);
  start();
  return () => {
    subs.delete(s);
    if (!subs.size) lingerTimer = window.setTimeout(() => { if (!subs.size) { stop(); last = null; } }, LINGER_MS);
  };
}
