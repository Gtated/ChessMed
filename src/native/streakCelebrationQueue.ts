/**
 * App-only: the daily streak celebration's tiny pending store (the screen is StreakCelebration.tsx).
 *
 * Owner's rule: once a day per signed-in account, the first time countStreakDay() really adds today. It is NEVER
 * shown in the middle of play: countStreakDay() queues it, and <StreakCelebrationHost/> (NativeShell) shows it
 *  - when a screen calls streakCalmPoint() (every result / end screen, after its own animation): a calm moment
 *    stays open for a few seconds, so a count that finishes just after the end screen still shows;
 *  - or, as a fallback, on the next move to a tab screen (Home, Play, Learn, Ranks, More).
 * Shown once per IST day: localStorage cm_streak_celebrated_<uid> = the IST day key.
 */
import { useEffect } from 'react';
import type { StreakResult } from './streakActivity';
import { istDayKey } from './time';

export type PendingCelebration = StreakResult & { uid: string };

const CALM_MS = 8000;
let pending: PendingCelebration | null = null;
let calmUntil = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => { try { fn(); } catch { /* ignore */ } });

const shownKey = (uid: string) => `cm_streak_celebrated_${uid}`;

/** True when this account already saw today's celebration (on this phone). */
export function celebratedToday(uid: string): boolean {
  try { return localStorage.getItem(shownKey(uid)) === istDayKey(new Date()); } catch { return false; }
}

/** Remembers that today's celebration was shown, so it never shows twice. */
export function markCelebrated(uid: string): void {
  try { localStorage.setItem(shownKey(uid), istDayKey(new Date())); } catch { /* ignore */ }
}

/** Called by countStreakDay() when today really moved the streak. */
export function queueStreakCelebration(uid: string, r: StreakResult): void {
  if (!r.changed || celebratedToday(uid)) return;
  pending = { ...r, uid };
  emit();
}

/** The waiting celebration (without taking it). */
export function peekPending(): PendingCelebration | null {
  return pending;
}

/** Takes the waiting celebration (it is then gone from the store). */
export function takePending(): PendingCelebration | null {
  const p = pending;
  pending = null;
  return p;
}

/** A result / end screen is showing (after its own animation): a good moment for the celebration.
 *  Stays calm for a few seconds (or `ms`), so a count that finishes just after still shows. */
export function streakCalmPoint(ms = CALM_MS): void {
  calmUntil = Date.now() + ms;
  emit();
}

// True while the streak celebration is on screen (other popups, e.g. TitleUnlock, wait for it).
let showing = false;
export function setStreakShowing(v: boolean): void {
  if (showing === v) return;
  showing = v;
  emit();
}
export function streakShowing(): boolean {
  return showing;
}

/** A new round / game started: not calm any more. */
export function streakBusy(): void {
  calmUntil = 0;
}

export function isCalm(): boolean {
  return Date.now() < calmUntil;
}

export function subscribeStreakCelebration(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/**
 * For result screens: calm while `on` is true (starting `delayMs` after it turns true, so the screen's own animation
 * plays first); not calm any more once it turns false (a new round / game started) or the screen closes.
 */
export function useStreakCalm(on: boolean, delayMs = 1200): void {
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => streakCalmPoint(Infinity), delayMs);
    return () => { window.clearTimeout(t); streakBusy(); };
  }, [on, delayMs]);
}
