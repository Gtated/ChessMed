import { readLessonProgress } from './course';

/**
 * App-only: which Learn steps (step.type 'learn') the child has already listened to all the way through.
 * The first time, LessonScreen hides Next until the teacher's line (and demo move) has finished; after that the step
 * is "heard" and Next comes after the usual ~1.5 s. Saved on the phone as 'cm_learn_heard' = ["<lessonId>:<stepId>"].
 * Steps of a lesson that was already finished count as heard. If storage fails, every step counts as heard, so
 * nobody is ever stuck.
 */
const KEY = 'cm_learn_heard';

function read(): string[] {
  const list = JSON.parse(localStorage.getItem(KEY) || '[]');
  return Array.isArray(list) ? list : [];
}

export function hasHeard(lessonId: string, stepId: string): boolean {
  try {
    if (readLessonProgress()[lessonId]?.finished) return true;
    return read().includes(`${lessonId}:${stepId}`);
  } catch { return true; }
}

export function markHeard(lessonId: string, stepId: string): void {
  try {
    const list = read();
    const k = `${lessonId}:${stepId}`;
    if (!list.includes(k)) localStorage.setItem(KEY, JSON.stringify([...list, k]));
  } catch { /* ignore */ }
}
