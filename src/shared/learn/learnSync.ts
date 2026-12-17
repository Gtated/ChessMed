/**
 * App-only: keeps Learn progress in the player's account, so it survives an uninstall or a new phone.
 *
 * The screens still read and write the phone's localStorage exactly as before (fast, works offline):
 *   - Learn lessons:       'cm_lesson_progress'        (course.ts saveLessonProgress)
 *   - Chess Basics stars:  'chessmed_basics_progress'  (BasicsScreen.tsx)
 *   - Level certificates:  'cm_level_cert_<levelId>'   (course.ts levelEarnedDate: the date it was earned)
 * This module copies them to Firestore play_users/{uid}.appLearn (one small map, written a moment after a
 * change), and on sign-in merges the account's copy back into the phone, keeping the best of both
 * (finished wins, most stars, furthest step, earliest certificate date).
 *
 * Another player signing in on the same phone does not inherit the previous player's progress
 * ('cm_learn_owner' remembers whose progress is on the phone). No XP or money is involved.
 */
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

const LESSONS_KEY = 'cm_lesson_progress';
const BASICS_KEY = 'chessmed_basics_progress';
const CERT_PREFIX = 'cm_level_cert_';
const OWNER_KEY = 'cm_learn_owner';
const PUSH_DELAY_MS = 1500;

type Lesson = { step?: number; finished?: boolean; stars?: number; [k: string]: unknown };
type Stage = { completed?: boolean; stars?: number; [k: string]: unknown };
export type AppLearn = {
  lessons?: Record<string, Lesson>;
  basics?: Record<string, Stage>;
  levelCerts?: Record<string, string>;
};

const readJson = <T,>(key: string): T => {
  try { return (JSON.parse(localStorage.getItem(key) || '{}') || {}) as T; } catch { return {} as T; }
};

function certKeys(): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CERT_PREFIX)) out.push(k);
    }
  } catch { /* storage blocked */ }
  return out;
}

function readLocal(): AppLearn {
  const levelCerts: Record<string, string> = {};
  for (const k of certKeys()) {
    const v = localStorage.getItem(k);
    if (v && !isNaN(Date.parse(v))) levelCerts[k.slice(CERT_PREFIX.length)] = v;
  }
  return { lessons: readJson(LESSONS_KEY), basics: readJson(BASICS_KEY), levelCerts };
}

function writeLocal(a: AppLearn): void {
  try {
    localStorage.setItem(LESSONS_KEY, JSON.stringify(a.lessons || {}));
    localStorage.setItem(BASICS_KEY, JSON.stringify(a.basics || {}));
    for (const k of certKeys()) localStorage.removeItem(k);
    for (const [id, iso] of Object.entries(a.levelCerts || {})) localStorage.setItem(CERT_PREFIX + id, iso);
  } catch { /* storage blocked */ }
}

/** JSON with sorted keys, so the same data always compares equal. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v ?? null);
}

const num = (n: unknown) => (typeof n === 'number' && isFinite(n) ? n : 0);

function mergeLesson(a?: Lesson, b?: Lesson): Lesson | undefined {
  if (!a || !b) return a || b;
  const score = (l: Lesson) => (l.finished ? 1e6 : 0) + num(l.stars) * 1e3 + num(l.step);
  const base = score(a) >= score(b) ? a : b;
  const out: Lesson = { ...base, finished: !!(a.finished || b.finished), stars: Math.max(num(a.stars), num(b.stars)) };
  if (a.bestScore !== undefined || b.bestScore !== undefined) out.bestScore = Math.max(num(a.bestScore), num(b.bestScore)); // practices
  return out;
}

function mergeStage(a?: Stage, b?: Stage): Stage | undefined {
  if (!a || !b) return a || b;
  const score = (s: Stage) => (s.completed ? 10 : 0) + num(s.stars);
  const base = score(a) >= score(b) ? a : b;
  return { ...base, completed: !!(a.completed || b.completed), stars: Math.max(num(a.stars), num(b.stars)) };
}

function mergeMap<T>(a: Record<string, T> = {}, b: Record<string, T> = {}, f: (x?: T, y?: T) => T | undefined) {
  const out: Record<string, T> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const v = f(a[k], b[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function merge(a: AppLearn, b: AppLearn): AppLearn {
  return {
    lessons: mergeMap(a.lessons, b.lessons, mergeLesson),
    basics: mergeMap(a.basics, b.basics, mergeStage),
    levelCerts: mergeMap(a.levelCerts, b.levelCerts, (x, y) => (!x || !y ? x || y : Date.parse(x) <= Date.parse(y) ? x : y)),
  };
}

let uid: string | null = null;
let lastPushed = '';
let timer = 0;

async function push(): Promise<void> {
  if (!uid) return;
  const data = readLocal();
  const key = stable(data);
  if (key === lastPushed) return;
  try {
    await updateDoc(doc(db, 'play_users', uid), { appLearn: data });
    lastPushed = key;
  } catch (e) {
    console.warn('[learn] could not save progress to the account (kept on the phone):', e);
  }
}

/** Call after any change to lesson / Basics progress or a certificate date. Saves it to the account shortly. */
export function learnProgressChanged(): void {
  if (!uid) return;
  clearTimeout(timer);
  timer = window.setTimeout(() => { void push(); }, PUSH_DELAY_MS);
}

/**
 * Call once when a player's profile has loaded. Merges the account's progress into the phone (and the phone's
 * into the account). Returns true when the phone's progress changed, so open screens should re-read it.
 */
export function restoreLearnProgress(userId: string, server: AppLearn | null | undefined): boolean {
  uid = userId;
  const serverData = server && typeof server === 'object' ? server : {};
  lastPushed = stable({ lessons: serverData.lessons || {}, basics: serverData.basics || {}, levelCerts: serverData.levelCerts || {} });
  let owner: string | null = null;
  try { owner = localStorage.getItem(OWNER_KEY); } catch { /* ignore */ }
  const before = readLocal();
  // Progress on the phone that belongs to someone else is not mixed in (it stays in THEIR account).
  const merged = merge(owner && owner !== userId ? {} : before, serverData);
  const changed = stable(merged) !== stable(before);
  if (changed) writeLocal(merged);
  try { localStorage.setItem(OWNER_KEY, userId); } catch { /* ignore */ }
  learnProgressChanged(); // uploads only if the account is missing something
  return changed;
}

/** Signed out: stop saving to the old account. */
export function forgetLearnUser(): void {
  clearTimeout(timer);
  uid = null;
}
