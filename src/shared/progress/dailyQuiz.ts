/**
 * App-only: "Has this player done today's Daily Quiz?" for Home and the Play hub.
 * This used to be read from `lastQuizAttempt`, but since any activity now keeps the streak (streakActivity.ts)
 * that field means "last streak activity", not "last quiz". So we ask the quiz attempts themselves
 * (checkQuizAttemptToday, which looks on the phone first), and remember the answer for today.
 */
import { useEffect, useState } from 'react';
import { checkQuizAttemptToday, getDailyQuizForDate } from '../../lib/chessFirebase';
import { gameDayStr } from './time';

const key = (uid: string) => `cm_quiz_done_${uid}`;

/** Remember on this phone that today's quiz is done (QuizScreen calls it after answering). */
export function markQuizDone(uid: string): void {
  try { localStorage.setItem(key(uid), gameDayStr()); } catch { /* ignore */ }
}

function doneLocally(uid: string): boolean {
  try { return localStorage.getItem(key(uid)) === gameDayStr(); } catch { return false; }
}

export function useQuizDoneToday(uid: string | null | undefined): boolean {
  const [done, setDone] = useState(() => !!uid && doneLocally(uid));
  useEffect(() => {
    if (!uid) { setDone(false); return; }
    if (doneLocally(uid)) { setDone(true); return; }
    setDone(false);
    let alive = true;
    (async () => {
      try {
        const q = await getDailyQuizForDate(gameDayStr()); // same key as QuizScreen
        if (!q) return;
        const attempt = await checkQuizAttemptToday(uid, q.id).catch(() => null);
        if (attempt) markQuizDone(uid);
        if (alive) setDone(!!attempt);
      } catch { /* offline: unknown, show as not done */ }
    })();
    return () => { alive = false; };
  }, [uid]);
  return done;
}
