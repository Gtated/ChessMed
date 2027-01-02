// Same screens as in the app (src/native/tournament there). Change both.
/**
 * App-only: the phone's side of online tournaments. Moves and buttons go to the tournament server (it is the
 * referee); everything that changes comes back live from the database.
 */
import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocFromServer, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';

const BASE: string = (((import.meta as any).env?.VITE_TOURNAMENT_API as string | undefined)
  || 'https://asia-southeast1-chessmed-bb8d2.cloudfunctions.net/tournament').replace(/\/$/, '');

export type Side = 'w' | 'b';
export interface Face { u: string; n: string; p: string; r: number; t: string; s: number; k: number | null; f?: boolean }
export interface Row { u: string; n: string; p: string; t: string; r: number; s: number; f: number; g: number; k: number }
export interface Arena {
  tid: string; name: string; startsAt: number; endsAt: number | null; minutes: number; limit: number; inc: number;
  minRating: number | null; maxRating: number | null; maxPlayers: number; prizes: string[]; test?: boolean; link?: boolean; paused?: boolean;
  status: 'upcoming' | 'live' | 'checking' | 'finished' | 'cancelled' | 'deleted'; joined?: number; games?: number;
  podium?: Row[]; faces?: { n: string; p: string }[]; endedAt?: number;
}
export interface Me {
  u: string; n: string; p: string; t: string; r: number; s: number; fire: number; games: number; w: number; d: number; l: number;
  rank: number | null; gid: string | null; out?: boolean; left?: boolean; last: { g: string; r: 'w' | 'd' | 'l' | 'x'; pts: number; ns?: boolean } | null;
}
export interface Game {
  white: Face; black: Face; fen: string; moves: string; ply: number; clock: [number, number]; inc: number; last: number; started: number;
  status: 'play' | 'done'; result: Side | 'd' | null; why: string | null; draw: Side | null; cheer: { c: Side; i: number; at: number } | null;
}
export interface Board { top: Row[]; players: number; playing: number; games: number }

// ---- the server's clock ------------------------------------------------------------------------------------------
// Phones are often a few seconds wrong. Every answer carries the server's time; the quickest answer is the best guess.
let offset = 0;
let bestTrip = Infinity;
let bestAt = 0;
export const serverNow = () => Date.now() + offset;
function learnTime(now: unknown, sent: number) {
  if (typeof now !== 'number') return;
  const trip = Date.now() - sent;
  if (trip <= bestTrip || Date.now() - bestAt > 5 * 60_000) { bestTrip = trip; bestAt = Date.now(); offset = now - (sent + trip / 2); }
}

export class ServerNo extends Error {
  code: string; info: any;
  constructor(code: string, info?: any) { super(code); this.code = code; this.info = info; }
}

/** Asks the tournament server. Throws ServerNo('offline') when it can't be reached, ServerNo(reason) when it says no. */
export async function ask<T = any>(name: string, body: Record<string, unknown> = {}, timeout = 8000): Promise<T> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const stop = new AbortController();
  const timer = window.setTimeout(() => stop.abort(), timeout);
  const sent = Date.now();
  let res: Response; let data: any;
  try {
    res = await fetch(`${BASE}/${name}`, {
      method: 'POST', signal: stop.signal, body: JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    data = await res.json();
  } catch {
    throw new ServerNo('offline');
  } finally {
    window.clearTimeout(timer);
  }
  learnTime(data?.now, sent);
  if (!res.ok) throw new ServerNo(data?.err || 'server', data);
  return data as T;
}

const WORDS: Record<string, string> = {
  offline: 'No internet. Please check your connection and try again.',
  guest: 'Guests can’t join. Please sign in with your own account.',
  'sign-in': 'Please sign in again.',
  closed: 'This tournament is closed.',
  'too-late': 'The tournament is almost over, so nobody can join now.',
  full: 'This tournament is full.',
  removed: 'You can’t join this tournament.',
  rating: 'This tournament is for a different rating.',
  'draw-too-early': 'You can offer a draw after move 10.',
  'draw-wait': 'You offered a draw a moment ago. Play on for now.',
};
export const words = (e: unknown) => (e instanceof ServerNo && WORDS[e.code]) || 'Something went wrong. Please try again.';

// ---- live data ---------------------------------------------------------------------------------------------------
/** A live document: undefined while loading, null when it doesn't exist. */
function useLive<T>(path: string | null): T | null | undefined {
  const [state, setState] = useState<{ path: string | null; data: T | null | undefined }>({ path, data: undefined });
  useEffect(() => {
    if (!path) return;
    return onSnapshot(doc(db, path), (s) => setState({ path, data: s.exists() ? (s.data() as T) : null }),
      (e) => { console.debug('[tournament]', path, e.code); setState({ path, data: null }); });
  }, [path]);
  return path && state.path === path ? state.data : undefined;
}
export function useArena(tid: string | null): Arena | null | undefined {
  const a = useLive<Omit<Arena, 'tid'>>(tid ? `arenas/${tid}` : null);
  return a ? { ...a, tid: tid! } : (a as null | undefined);
}
export const useMe = (tid: string | null, uid: string | null) => useLive<Me>(tid && uid ? `arenas/${tid}/players/${uid}` : null);
export const useBoard = (tid: string | null) => useLive<Board>(tid ? `arenas/${tid}/board/live` : null);
export const useGame = (tid: string, gid: string) => useLive<Game>(`arenas/${tid}/games/${gid}`);
/** Reads the game straight from the server: used when the live connection has been quiet for a while. */
export async function fetchGame(tid: string, gid: string): Promise<Game | null> {
  const s = await getDocFromServer(doc(db, `arenas/${tid}/games/${gid}`));
  return s.exists() ? (s.data() as Game) : null;
}
/** The full table after the tournament (100 players a page). */
export async function fetchPage(tid: string, page: number): Promise<Row[]> {
  const s = await getDoc(doc(db, `arenas/${tid}/board/p${page}`));
  return s.exists() ? (s.data().rows as Row[]) : [];
}

// ---- which tournament to show on Home and Play ---------------------------------------------------------------------
const DAY = 86_400_000;
const KEY = 'cm_next_tournament';
let shared: Arena | null = null;
try { shared = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* ignore */ }
let loadedAt = 0; let loadedFor: string | null = null; let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());

/** Running first, then the next one, then yesterday's results. */
function pick(list: Arena[]): Arena | null {
  const now = serverNow();
  const live = list.filter((a) => a.status === 'live');
  const next = list.filter((a) => a.status === 'upcoming' && a.startsAt > now - 10 * 60_000).sort((a, b) => a.startsAt - b.startsAt);
  const over = list.filter((a) => (a.status === 'checking' || a.status === 'finished') && now - (a.endedAt || a.startsAt) < DAY)
    .sort((a, b) => b.startsAt - a.startsAt);
  return live[0] || next[0] || over[0] || null;
}
export function loadNext(uid: string | null, force = false): Promise<void> {
  if (loading) return loading;
  if (!force && loadedFor === uid && Date.now() - loadedAt < 60_000) return Promise.resolve();
  loading = (async () => {
    try {
      const list: Arena[] = (await getDocs(query(collection(db, 'arenas'), where('listed', '==', true)))).docs
        .map((d) => ({ ...(d.data() as Omit<Arena, 'tid'>), tid: d.id }));
      if (uid) { // a hidden test tournament, only for the accounts the owner chose
        const mine = await getDoc(doc(db, `arena_testers/${uid}`)).catch(() => null);
        const t = mine?.exists() ? await getDoc(doc(db, `arenas/${mine.data().tid}`)).catch(() => null) : null;
        if (t?.exists()) list.push({ ...(t.data() as Omit<Arena, 'tid'>), tid: t.id });
      }
      shared = pick(list); loadedAt = Date.now(); loadedFor = uid;
      try { localStorage.setItem(KEY, JSON.stringify(shared)); } catch { /* ignore */ }
    } catch (e) { console.debug('[tournament] list', e); } finally { loading = null; tell(); }
  })();
  return loading;
}
export function useNext(uid: string | null): Arena | null {
  const [, turn] = useState(0);
  useEffect(() => {
    const fn = () => turn((n) => n + 1);
    listeners.add(fn);
    void loadNext(uid);
    const back = () => { if (!document.hidden) void loadNext(uid); };
    document.addEventListener('visibilitychange', back);
    return () => { listeners.delete(fn); document.removeEventListener('visibilitychange', back); };
  }, [uid]);
  return shared;
}

/** Re-renders every `ms` and returns the server's time. */
export function useNow(ms = 1000): number {
  const [now, set] = useState(serverNow);
  useEffect(() => { const t = window.setInterval(() => set(serverNow()), ms); return () => window.clearInterval(t); }, [ms]);
  return now;
}

// ---- words and numbers -------------------------------------------------------------------------------------------
const two = (n: number) => String(n).padStart(2, '0');
/** 4:32, or 1:04:32 */
export function clockText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
/** "1d 23h 40m", "3h 20m", "12:05" */
export function untilText(ms: number): string {
  const m = Math.floor(ms / 60_000);
  if (m >= 1440) return `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h ${m % 60}m`;
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return clockText(ms);
}
export const dayText = (t: number) => new Date(t).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const timeText = (t: number) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
export const nth = (n: number) => { const v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };
export const gameTime = (a: { limit: number; inc: number }) => {
  const min = a.limit / 60;
  return { top: a.limit < 60 ? `${a.limit} sec` : `${Number.isInteger(min) ? min : min.toFixed(1)} min`, sub: a.inc ? `+${a.inc} sec a move` : 'no extra time' };
};
export const CHEERS = ['Good luck!', 'Nice move!', 'Wow!', 'Good game!', 'Thank you!', 'Oops!'];
export const WHY: Record<string, string> = {
  mate: 'Checkmate', time: 'Time ran out', resign: 'Resigned', noshow: 'No first move', stalemate: 'Stalemate', material: 'Not enough pieces to win',
  fifty: '50 moves without a capture', repetition: 'Same position 3 times', agreed: 'Draw agreed', length: 'Very long game', removed: 'Opponent was removed',
};
