/**
 * App-only: the Learn tab's course (levels -> lessons). Screens (LearnScreen, Home "Today's lesson") read this
 * list, so new lessons or Level 2 are added here without changing the screens.
 *  - `route` null = not built yet ("Coming soon", locked).
 *  - `progress` = how to read the player's saved progress for a built lesson.
 * Display only: nothing here awards XP (Chess Basics keeps its own +10 XP per star rule).
 */
import { CHESS_BASICS_TOPICS, type UserBasicsProgress } from '../data/chessBasicsData';
import type { BotAnimal } from './animalVoices';
import { LESSONS } from './lessonData';
import { learnProgressChanged } from './learnSync';

export interface CourseLesson {
  id: string;
  title: string;
  teacher: BotAnimal;
  description: string;
  route: string | null;
  /** Built lessons that save progress on the phone. */
  progress?: 'basics' | 'lesson' | 'bunny';
}

export interface CourseLevel {
  id: string;
  title: string;
  /** Shown on the Learn path's level banner (e.g. "Chess foundations"). */
  name?: string;
  /** Not open yet: shown as a dimmed "Coming soon" card with its topics. */
  comingSoon?: boolean;
  lessons: CourseLesson[];
  /** Topic names shown on a coming-soon level card. */
  topics?: string[];
  certificate?: { title: string; hint: string };
}

/** Course step finished by winning or drawing a game against Bunny (saved like a lesson, so it syncs too). */
export const BUNNY_GAME_ID = 'play-bunny';

export const ANIMAL_NAME: Record<BotAnimal, string> = { bunny: 'Bunny', fox: 'Fox', bear: 'Bear', eagle: 'Eagle', lion: 'Lion' };

export const COURSE: CourseLevel[] = [
  {
    id: 'level-1',
    title: 'Level 1',
    name: 'Chess foundations',
    lessons: [
      { id: 'basics', title: 'Chess Basics', teacher: 'bear', description: 'how every piece moves', route: '/play-zone/basics', progress: 'basics' },
      { id: 'check', title: 'Check', teacher: 'lion', description: 'attack the King', route: '/learn/check', progress: 'lesson' },
      { id: 'checkmate', title: 'Checkmate', teacher: 'lion', description: 'trap the King to win', route: '/learn/checkmate', progress: 'lesson' },
      { id: 'cpr', title: 'Defending check (CPR)', teacher: 'bear', description: 'Capture, Protect, Run', route: '/learn/cpr', progress: 'lesson' },
      { id: 'hanging', title: 'Hanging pieces', teacher: 'fox', description: 'never leave a piece unguarded', route: '/learn/hanging', progress: 'lesson' },
      { id: 'saving-pieces', title: 'Saving the pieces', teacher: 'fox', description: 'move, guard or block when attacked', route: '/learn/saving-pieces', progress: 'lesson' },
      // Final test: a real game against Bunny in the Arena. A win or a draw finishes it (markBunnyGameDone). The Arena opens on Bunny until Bunny is beaten.
      { id: BUNNY_GAME_ID, title: 'Play Bunny', teacher: 'bunny', description: 'win or draw a game', route: '/play-zone/arena?learn=bunny', progress: 'bunny' },
    ],
    certificate: { title: 'Level 1 Certificate', hint: 'Finish all 6 lessons, then beat or draw Bunny' },
  },
  {
    id: 'level-2',
    title: 'Level 2',
    comingSoon: true,
    lessons: [],
    topics: ['Castling', 'Value of pieces', 'Mate in one', 'Chess notation', 'Stalemate', 'Queen + Rook & double-Rook mate', 'Mate in two', 'Single-Queen checkmate', 'Opening principles'],
  },
];

export interface LessonProgress {
  /** Steps finished / total steps. */
  done: number;
  total: number;
  stars: number;
  maxStars: number;
  finished: boolean;
  /** Where "Continue lesson" opens (the next unfinished step). */
  continueTo: string;
}

const BASICS_KEY = 'chessmed_basics_progress'; // same key as BasicsScreen / the website's ChessBasicsArena

function readBasics(): UserBasicsProgress {
  try { return JSON.parse(localStorage.getItem(BASICS_KEY) || '{}') || {}; } catch { return {}; }
}

/** Learn lessons (LessonScreen.tsx): saved on the phone as { [lessonId]: { step, finished, stars } }. */
export const LESSON_PROGRESS_KEY = 'cm_lesson_progress';
export interface SavedLesson {
  /** Step to continue at (0-based). */
  step: number;
  finished: boolean;
  /** Best stars so far (0 until finished once). */
  stars: number;
  /** This run so far: a hint was used / an answer was shown (so leaving and coming back keeps the star count honest). */
  usedHint?: boolean;
  shown?: boolean;
}
export function readLessonProgress(): Record<string, SavedLesson | undefined> {
  try { return JSON.parse(localStorage.getItem(LESSON_PROGRESS_KEY) || '{}') || {}; } catch { return {}; }
}
export function saveLessonProgress(id: string, p: SavedLesson): void {
  try { localStorage.setItem(LESSON_PROGRESS_KEY, JSON.stringify({ ...readLessonProgress(), [id]: p })); } catch { /* ignore */ }
  learnProgressChanged(); // also saved to the account (learnSync.ts)
}

/** Called by the Arena when the player wins or draws against Bunny (or has beaten Bunny before). */
export function markBunnyGameDone(): void {
  if (readLessonProgress()[BUNNY_GAME_ID]?.finished) return;
  saveLessonProgress(BUNNY_GAME_ID, { step: 1, finished: true, stars: 0 });
}

/** Learn / Home call this with the profile's badges: Bunny beaten earlier (badge `bot_bunny`) also finishes the step. */
export function noteBunnyBadge(badges: string[] | undefined | null): void {
  if (badges?.includes('bot_bunny')) markBunnyGameDone();
}

/** Progress of a built lesson (null for "Coming soon" lessons). Read fresh each call (it lives in localStorage). */
export function lessonProgress(l: CourseLesson): LessonProgress | null {
  if (!l.route) return null;
  if (l.progress === 'lesson') {
    const total = LESSONS[l.id]?.steps.length || 1;
    const saved = readLessonProgress()[l.id];
    const finished = !!saved?.finished;
    return {
      done: finished ? total : Math.min(total, saved?.step || 0), total,
      stars: saved?.stars || 0, maxStars: 3, finished, continueTo: l.route,
    };
  }
  if (l.progress === 'bunny') {
    const finished = !!readLessonProgress()[l.id]?.finished;
    return { done: finished ? 1 : 0, total: 1, stars: 0, maxStars: 0, finished, continueTo: l.route };
  }
  if (l.progress !== 'basics') return { done: 0, total: 1, stars: 0, maxStars: 0, finished: false, continueTo: l.route };
  const saved = readBasics() as Record<string, { completed?: boolean; stars?: number } | undefined>;
  const stages = CHESS_BASICS_TOPICS.flatMap((t) => t.stages.map((s) => ({ topic: t.id, id: s.id })));
  const done = stages.filter((s) => saved[s.id]?.completed).length;
  const stars = stages.reduce((a, s) => a + (saved[s.id]?.stars || 0), 0);
  const next = stages.find((s) => !saved[s.id]?.completed);
  return {
    done, total: stages.length, stars, maxStars: stages.length * 3, finished: !next,
    continueTo: next ? `${l.route}?topic=${next.topic}&stage=${next.id}` : l.route,
  };
}

/** The lesson "Continue lesson" points at: the first built lesson that isn't finished (null when all are done). */
export function currentLesson(): { lesson: CourseLesson; progress: LessonProgress } | null {
  for (const level of COURSE) {
    if (level.comingSoon) continue;
    for (const lesson of level.lessons) {
      const p = lessonProgress(lesson);
      if (p && !p.finished) return { lesson, progress: p };
    }
  }
  return null;
}

// ---- Level certificates (Learn) ----
// Earned when every lesson of a level is finished. Progress and the earned date are kept on the phone and copied
// to the account (learnSync.ts), so they survive a reinstall. Drawn in the app (titleCertificates.ts), no XP.

/** True when every lesson of the level is built and finished. */
export function levelFinished(level: CourseLevel): boolean {
  return !level.comingSoon && level.lessons.length > 0 && level.lessons.every((l) => lessonProgress(l)?.finished);
}

const levelDateKey = (levelId: string) => `cm_level_cert_${levelId}`;

/** Date the level certificate was earned. The first call after the level is finished saves "now". */
export function levelEarnedDate(level: CourseLevel): Date | null {
  if (!levelFinished(level)) return null;
  try {
    const v = localStorage.getItem(levelDateKey(level.id));
    const d = v ? new Date(v) : null;
    if (d && !isNaN(d.getTime())) return d;
    const now = new Date();
    localStorage.setItem(levelDateKey(level.id), now.toISOString());
    learnProgressChanged();
    return now;
  } catch { return new Date(); }
}

/** Levels whose certificate is earned, with the date. */
export function earnedLevelCertificates(): { level: CourseLevel; earned: Date }[] {
  return COURSE.filter((l) => l.certificate && levelFinished(l)).map((level) => ({ level, earned: levelEarnedDate(level)! }));
}
