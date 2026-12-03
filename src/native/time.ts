/** Time helpers for the app. India Standard Time is UTC+5:30 (no daylight saving). */

const IST_OFFSET_MS = 5.5 * 3600 * 1000;

/** Time left until midnight IST (when the Daily Challenge resets), e.g. "5h 07m". */
export function istCountdown(): string {
  const istMs = Date.now() + IST_OFFSET_MS;
  const left = Math.max(0, 86400 - Math.floor((istMs % 86400000) / 1000));
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/**
 * The date key the website's QuizSection / GuessPlayerSection use to pick today's quiz and superstar
 * (UTC date). The app must use the SAME key so a quiz answered on the website counts in the app and vice versa.
 */
export function gameDayStr(): string {
  return new Date().toISOString().split('T')[0];
}

/** "YYYY-MM-DD" of the IST calendar day that contains `d`. */
export function istDayKey(d: Date): string {
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * How many IST calendar days `to` is after `from` (0 = same day, 1 = the next day...).
 * The app's streak rule (owner's decision, 4 Dec 2026): play every IST day; the streak is alive while the last
 * activity was today or yesterday (gap <= 1) and breaks at 12 AM IST after a day with no play.
 */
export function istDaysBetween(from: Date, to: Date): number {
  return Math.round((Date.parse(istDayKey(to)) - Date.parse(istDayKey(from))) / 86400000);
}

/** Converts a Firestore Timestamp / {seconds} / Date / ISO string to a Date (or null). */
export function toDate(ts: any): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (typeof ts.toDate === 'function') return ts.toDate();
  if (typeof ts.seconds === 'number') return new Date(ts.seconds * 1000);
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}
