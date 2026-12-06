/**
 * App-only: the Learn tab's course (levels -> lessons). Screens (LearnScreen, Home "Today's lesson") read this
 * list, so new lessons or levels are added here without changing the screens.
 *  - `route` null = not built yet ("Coming soon", locked).
 *  - `progress` = how to read the player's saved progress for a built lesson.
 *  - Levels unlock in order (levelUnlocked); lessons inside an unlocked level open in any order.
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
  /** progress 'basics' only: the Chess Basics topic this lesson covers (e.g. 'rook'). Only its stages count. */
  basicsTopic?: string;
}

export interface CourseLevel {
  id: string;
  title: string;
  /** Shown on the Learn path's level banner (e.g. "Meet the pieces"). */
  name?: string;
  /** Not open yet: shown as a dimmed "Coming soon" card with its topics. */
  comingSoon?: boolean;
  lessons: CourseLesson[];
  /** Topic names shown on a coming-soon level card. */
  topics?: string[];
  certificate?: { title: string; hint: string };
}

/** Level 2's step: finished by winning or drawing a game against Bunny (saved like a lesson, so it syncs too). */
export const BUNNY_GAME_ID = 'play-bunny';
/** Level 1's step: finished by ANY full game against Bunny, win, loss or draw (ArenaScreen). */
export const BUNNY_FIRST_ID = 'play-bunny-first';

export const ANIMAL_NAME: Record<BotAnimal, string> = { bunny: 'Bunny', fox: 'Fox', bear: 'Bear', eagle: 'Eagle', lion: 'Lion' };

const basicsLesson = (topic: string, title: string, description: string): CourseLesson => ({
  id: `basics-${topic}`, title, teacher: 'bear', description,
  route: `/play-zone/basics?topic=${topic}&from=learn`, progress: 'basics', basicsTopic: topic,
});

/**
 * The course, in order.
 *
 * IDS ARE STORAGE KEYS, TITLES ARE WHAT PEOPLE SEE. A level's `id` is used in saved data and links: the
 * certificate date ('cm_level_cert_<id>'), the account copy (learnSync.ts), the certificate ID printed on it
 * (titleCertificates.ts levelCertId) and /me/certificates?level=<id>. Never rename an id, or earned
 * certificates are lost. Screens must show `title` / `certificate.title`, never the id.
 * That is why (Dec 2026) the old "Level 1" kept its id 'level-1' when it became Level 2, the new pieces level
 * got the id 'level-pieces', and the coming-soon level kept 'level-2' while it is shown as Level 3.
 * Lesson ids are storage keys too ('cm_lesson_progress'), so they never change either.
 */
export const COURSE: CourseLevel[] = [
  {
    id: 'level-pieces', // shown as Level 1
    title: 'Level 1',
    name: 'Meet the pieces',
    lessons: [
      basicsLesson('rook', 'The Rook', 'ranks and files'),
      basicsLesson('bishop', 'The Bishop', 'diagonal mastery'),
      basicsLesson('queen', 'The Queen', 'the strongest piece'),
      basicsLesson('king', 'The King', 'one step in any direction'),
      basicsLesson('knight', 'The Knight', 'the L-shape leaper'),
      basicsLesson('pawn', 'The Pawn', 'steps, captures and promotion'),
      basicsLesson('capture', 'Combat & Capture', 'take free pieces'),
      // Any full game against Bunny finishes it, win or lose (markBunnyFirstDone).
      { id: BUNNY_FIRST_ID, title: 'Your first game', teacher: 'bunny', description: 'play a full game against Bunny, win or lose', route: '/play-zone/arena?learn=bunny-first', progress: 'bunny' },
    ],
    certificate: { title: 'Level 1 Certificate', hint: 'Finish all 7 lessons, then play a full game against Bunny' },
  },
  {
    id: 'level-1', // shown as Level 2 (see above)
    title: 'Level 2',
    name: 'Attack and defend',
    lessons: [
      { id: 'check', title: 'Check', teacher: 'lion', description: 'attack the King', route: '/learn/check', progress: 'lesson' },
      { id: 'checkmate', title: 'Checkmate', teacher: 'lion', description: 'trap the King to win', route: '/learn/checkmate', progress: 'lesson' },
      { id: 'cpr', title: 'Defending check (CPR)', teacher: 'bear', description: 'Capture, Protect, Run', route: '/learn/cpr', progress: 'lesson' },
      { id: 'hanging', title: 'Hanging pieces', teacher: 'fox', description: 'never leave a piece unguarded', route: '/learn/hanging', progress: 'lesson' },
      { id: 'saving-pieces', title: 'Saving the pieces', teacher: 'fox', description: 'move, guard or block when attacked', route: '/learn/saving-pieces', progress: 'lesson' },
      // Final test: a real game against Bunny in the Arena. A win or a draw finishes it (markBunnyGameDone).
      { id: BUNNY_GAME_ID, title: 'Play Bunny', teacher: 'bunny', description: 'win or draw a game', route: '/play-zone/arena?learn=bunny', progress: 'bunny' },
    ],
    certificate: { title: 'Level 2 Certificate', hint: 'Finish all 6 lessons, then beat or draw Bunny' },
  },
  {
    id: 'level-2', // shown as Level 3 (see above)
    title: 'Level 3',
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

function markStepDone(id: string): void {
  if (readLessonProgress()[id]?.finished) return;
  saveLessonProgress(id, { step: 1, finished: true, stars: 0 });
}

/** Called by the Arena when the player wins or draws against Bunny (or has beaten Bunny before). Level 2's step. */
export function markBunnyGameDone(): void { markStepDone(BUNNY_GAME_ID); }

/** Called by the Arena after any full game against Bunny (win, loss or draw). Level 1's "Your first game". */
export function markBunnyFirstDone(): void { markStepDone(BUNNY_FIRST_ID); }

/** Learn / Home call this with the profile's badges: Bunny beaten earlier (badge `bot_bunny`) also finishes
 *  both Bunny steps (beating Bunny was a full game too). */
export function noteBunnyBadge(badges: string[] | undefined | null): void {
  if (badges?.includes('bot_bunny')) { markBunnyGameDone(); markBunnyFirstDone(); }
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
  const topics = l.basicsTopic ? CHESS_BASICS_TOPICS.filter((t) => t.id === l.basicsTopic) : CHESS_BASICS_TOPICS;
  const stages = topics.flatMap((t) => t.stages.map((s) => ({ topic: t.id, id: s.id })));
  const done = stages.filter((s) => saved[s.id]?.completed).length;
  const stars = stages.reduce((a, s) => a + (saved[s.id]?.stars || 0), 0);
  const next = stages.find((s) => !saved[s.id]?.completed);
  const base = l.route.split('?')[0];
  const learn = l.route.includes('from=learn') ? '&from=learn' : '';
  return {
    done, total: stages.length, stars, maxStars: stages.length * 3, finished: !next,
    continueTo: next ? `${base}?topic=${next.topic}&stage=${next.id}${learn}` : l.route,
  };
}

/** Steps that show a level was already started (Bunny games don't count: Bunny can be played from the Play tab). */
function levelStarted(level: CourseLevel): boolean {
  return level.lessons.some((l) => {
    if (l.progress === 'bunny') return false;
    const p = lessonProgress(l);
    return !!p && (p.finished || p.done > 0);
  });
}

/** The level before this one (null for the first level). */
export function previousLevel(level: CourseLevel): CourseLevel | null {
  const i = COURSE.indexOf(level);
  return i > 0 ? COURSE[i - 1] : null;
}

/**
 * A level is open once the level before it is finished (its Bunny game included). Players who already have
 * progress in a level (testers from before the levels were locked) keep it open.
 */
export function levelUnlocked(level: CourseLevel): boolean {
  const prev = previousLevel(level);
  if (!prev) return true;
  return levelFinished(prev) || levelStarted(level);
}

/** The level a lesson belongs to. */
export function levelOfLesson(lessonId: string): CourseLevel | undefined {
  return COURSE.find((lv) => lv.lessons.some((l) => l.id === lessonId));
}

/** The toast for a locked level: "Finish Level 1 first!" (the previous level's title). */
export function lockedMessage(level: CourseLevel): string {
  return `Finish ${previousLevel(level)?.title || 'the level before'} first!`;
}

/**
 * Route guard: when this URL opens a lesson of a level that is still locked, returns that level (else null).
 * A lesson matches when the path is the same and every query value of its route is in the URL.
 */
export function lockedLevelForUrl(pathname: string, search: string): CourseLevel | null {
  const q = new URLSearchParams(search);
  for (const level of COURSE) {
    for (const l of level.lessons) {
      if (!l.route) continue;
      const [path, query] = l.route.split('?');
      if (path !== pathname) continue;
      const need = new URLSearchParams(query || '');
      let match = true;
      need.forEach((v, k) => { if (q.get(k) !== v) match = false; });
      if (match) return levelUnlocked(level) ? null : level;
    }
  }
  return null;
}

/** The lesson "Continue lesson" points at: the first built, unlocked lesson that isn't finished (null when all are done). */
export function currentLesson(): { lesson: CourseLesson; progress: LessonProgress } | null {
  for (const level of COURSE) {
    if (level.comingSoon || !levelUnlocked(level)) continue;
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
