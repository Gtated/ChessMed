/**
 * App-only: the Learn tab's course (levels -> lessons). Screens (LearnScreen, Home "Today's lesson") read this
 * list, so new lessons or levels are added here without changing the screens.
 *  - `route` null = not built yet ("Coming soon", locked).
 *  - `progress` = how to read the player's saved progress for a built lesson.
 *  - Levels unlock in order (levelUnlocked). Inside a level, items open in any order, except in levels marked
 *    `inOrder` (Level 2): there an item opens once the item before it is finished (itemUnlocked).
 *  - Practice items (`practice: true`, practiceData.ts) follow their lesson. Passing (half the puzzles) finishes
 *    them. They never count for the level certificate (levelFinished, certificateLessons).
 * Display only: nothing here awards XP (Chess Basics keeps its own +10 XP per star rule).
 */
import { CHESS_BASICS_TOPICS, type UserBasicsProgress } from '../../data/chessBasicsData';
import type { BotAnimal } from '../voice/animalVoices';
import { LESSONS } from './lessonData';
import { PRACTICES } from './practiceData';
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
  /** A practice (practiceData.ts): N puzzles, half to pass (passScore). Not counted for the level certificate. */
  practice?: boolean;
  /** Not built yet: drawn like a locked circle with a "Soon" tag, can't be opened, skipped by "Continue". Needs route null. */
  comingSoon?: boolean;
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
  /** Items open one after another: each needs the one before it finished (a practice: passed). See itemUnlocked. */
  inOrder?: boolean;
}

/** Level 2's step: finished by winning or drawing a game against Bunny (saved like a lesson, so it syncs too). */
export const BUNNY_GAME_ID = 'play-bunny';
/** Level 1's step: finished by ANY full game against Bunny, win, loss or draw (ArenaScreen). */
export const BUNNY_FIRST_ID = 'play-bunny-first';

export const ANIMAL_NAME: Record<BotAnimal, string> = { bunny: 'Bunny', fox: 'Fox', bear: 'Bear', eagle: 'Eagle', lion: 'Lion' };

/** A practice item on the Learn path (after its lesson). */
const practiceItem = (id: string): CourseLesson => ({
  id, title: PRACTICES[id].title, teacher: PRACTICES[id].teacher,
  description: `${PRACTICES[id].steps.length} puzzles, ${PRACTICES[id].passScore} to pass`,
  route: `/learn/${id}`, progress: 'lesson', practice: true,
});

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
 * got the id 'level-pieces', and the old coming-soon level kept 'level-2' while it is shown as Level 3 (level-3/4/5/6/7 = Levels 4/5/6/7/8).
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
    name: 'Attack the King',
    inOrder: true, // each item needs the one before it (a practice: passed)
    lessons: [
      { id: 'check', title: 'Check', teacher: 'lion', description: 'attack the King', route: '/learn/check', progress: 'lesson' },
      practiceItem('check-practice'),
      { id: 'checkmate', title: 'Checkmate', teacher: 'lion', description: 'trap the King to win', route: '/learn/checkmate', progress: 'lesson' },
      practiceItem('checkmate-practice'),
      { id: 'hanging', title: 'Hanging pieces', teacher: 'fox', description: 'never leave a piece unguarded', route: '/learn/hanging', progress: 'lesson' },
      practiceItem('hanging-practice'),
      // Final test: a real game against Bunny in the Arena. A win or a draw finishes it (markBunnyGameDone).
      { id: BUNNY_GAME_ID, title: 'Play Bunny', teacher: 'bunny', description: 'win or draw a game', route: '/play-zone/arena?learn=bunny', progress: 'bunny' },
    ],
    certificate: { title: 'Level 2 Certificate', hint: 'Finish all 3 lessons, then beat or draw Bunny' },
  },
  {
    id: 'level-2', // shown as Level 3 (see above). CPR and Saving were in Level 2 until Dec 2026 (same ids).
    title: 'Level 3',
    name: 'Defend and count',
    inOrder: true,
    lessons: [
      { id: 'cpr', title: 'Defending check (CPR)', teacher: 'bear', description: 'Capture, Protect, Run', route: '/learn/cpr', progress: 'lesson' },
      practiceItem('cpr-practice'),
      { id: 'saving-pieces', title: 'Saving the pieces', teacher: 'fox', description: 'move, guard or block when attacked', route: '/learn/saving-pieces', progress: 'lesson' },
      practiceItem('saving-practice'),
      { id: 'value', title: 'Value of pieces', teacher: 'bear', description: 'what each piece is worth', route: '/learn/value', progress: 'lesson' },
      practiceItem('value-practice'),
    ],
    certificate: { title: 'Level 3 Certificate', hint: 'Finish all 3 lessons' },
  },
  {
    id: 'level-3', // shown as Level 4
    title: 'Level 4',
    name: 'Castle and promote',
    inOrder: true,
    lessons: [
      { id: 'castling', title: 'Castling', teacher: 'lion', description: 'hide your King in the corner', route: '/learn/castling', progress: 'lesson' },
      practiceItem('castling-practice'),
      { id: 'castling-rules', title: 'Castling rules', teacher: 'lion', description: "when you can't castle", route: '/learn/castling-rules', progress: 'lesson' },
      practiceItem('castling-rules-practice'),
      { id: 'promotion', title: 'Pawn promotion', teacher: 'lion', description: 'a Pawn becomes a Queen', route: '/learn/promotion', progress: 'lesson' },
      practiceItem('promotion-practice'),
    ],
    certificate: { title: 'Level 4 Certificate', hint: 'Finish all 3 lessons' },
  },
  {
    id: 'level-4', // shown as Level 5
    title: 'Level 5',
    name: 'Draw or win?',
    inOrder: true,
    lessons: [
      { id: 'stalemate', title: 'Stalemate', teacher: 'fox', description: 'stuck but not in check', route: '/learn/stalemate', progress: 'lesson' },
      practiceItem('stalemate-practice'),
      { id: 'draws', title: 'Types of draws', teacher: 'fox', description: 'when nobody wins', route: '/learn/draws', progress: 'lesson' },
      practiceItem('draws-practice'),
      { id: 'mate-in-one', title: 'Mate in one', teacher: 'lion', description: 'win in a single move', route: '/learn/mate-in-one', progress: 'lesson' },
      practiceItem('mate-in-one-practice'),
    ],
    certificate: { title: 'Level 5 Certificate', hint: 'Finish all 3 lessons' },
  },
  {
    id: 'level-5', // shown as Level 6
    title: 'Level 6',
    name: 'Double attacks',
    inOrder: true,
    lessons: [
      { id: 'fork', title: 'Fork', teacher: 'fox', description: 'one piece attacks two', route: '/learn/fork', progress: 'lesson' },
      practiceItem('fork-practice'),
      { id: 'pin', title: 'Pin', teacher: 'bear', description: "a piece that can't move away", route: '/learn/pin', progress: 'lesson' },
      practiceItem('pin-practice'),
      { id: 'skewer', title: 'Skewer', teacher: 'lion', description: 'attack the big piece, win the one behind', route: '/learn/skewer', progress: 'lesson' },
      practiceItem('skewer-practice'),
    ],
    certificate: { title: 'Level 6 Certificate', hint: 'Finish all 3 lessons' },
  },
  {
    id: 'level-6', // shown as Level 7
    title: 'Level 7',
    name: 'Hidden attacks',
    inOrder: true,
    lessons: [
      { id: 'discovered-attack', title: 'Discovered attack', teacher: 'fox', description: 'move one, attack with another', route: '/learn/discovered-attack', progress: 'lesson' },
      practiceItem('discovered-attack-practice'),
      { id: 'discovered-check', title: 'Discovered check', teacher: 'bear', description: 'uncover a check', route: '/learn/discovered-check', progress: 'lesson' },
      practiceItem('discovered-check-practice'),
      { id: 'double-check', title: 'Double check', teacher: 'lion', description: 'two checks at once', route: '/learn/double-check', progress: 'lesson' },
      practiceItem('double-check-practice'),
    ],
    certificate: { title: 'Level 7 Certificate', hint: 'Finish all 3 lessons' },
  },
  {
    id: 'level-7', // shown as Level 8
    title: 'Level 8',
    comingSoon: true,
    lessons: [],
    // The topics that were on hold since the Dec 2026 plan (Levels 6-7 became tactics).
    topics: ['Chess notation', 'Two-Rook ladder', 'Mate in two', 'Queen checkmate', 'Opening principles'],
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
  /** Practices only: best score so far (of `total`), once played to the end. */
  bestScore?: number;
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
  /** Practices only: puzzles solved in this run so far, and the best score of any finished run (of all its puzzles). */
  score?: number;
  bestScore?: number;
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
    const total = (LESSONS[l.id] ?? PRACTICES[l.id])?.steps.length || 1;
    const saved = readLessonProgress()[l.id];
    const finished = !!saved?.finished;
    return {
      done: finished ? total : Math.min(total, saved?.step || 0), total,
      stars: saved?.stars || 0, maxStars: 3, finished, continueTo: l.route,
      ...(l.practice && typeof saved?.bestScore === 'number' ? { bestScore: saved.bestScore } : {}),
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

/**
 * Can this item be opened? Its level must be open. In an `inOrder` level (Level 2) it also needs the item before it
 * finished (a practice counts once passed), unless it is the first item, or it already has saved progress (started or
 * finished: testers from before practices keep everything they could open).
 */
export function itemUnlocked(lesson: CourseLesson): boolean {
  const level = levelOfLesson(lesson.id);
  if (!level) return true;
  if (!levelUnlocked(level)) return false;
  return !itemBlockedBy(level, lesson);
}

/** In an inOrder level: the item that must be finished first (null when this one is open). */
function itemBlockedBy(level: CourseLevel, lesson: CourseLesson): CourseLesson | null {
  if (!level.inOrder) return null;
  const i = level.lessons.indexOf(lesson);
  if (i <= 0) return null;
  const prev = level.lessons[i - 1];
  if (lessonProgress(prev)?.finished) return null;
  if (readLessonProgress()[lesson.id]) return null; // already started or finished before
  return prev;
}

/** The toast for a locked item: the level's message, or what to finish first ("Score 4 of 8 in Check practice..."). */
export function itemLockedMessage(lesson: CourseLesson): string | null {
  const level = levelOfLesson(lesson.id);
  if (!level) return null;
  if (!levelUnlocked(level)) return lockedMessage(level);
  const prev = itemBlockedBy(level, lesson);
  if (!prev) return null;
  const pr = prev.practice ? PRACTICES[prev.id] : undefined;
  return pr ? `Score ${pr.passScore} of ${pr.steps.length} in ${prev.title} to open this` : `Finish ${prev.title} first!`;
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
 * Route guard: when this URL opens a lesson that is still locked (its level, or in Level 2 the item before it),
 * returns the toast to show (else null).
 * A lesson matches when the path is the same and every query value of its route is in the URL.
 */
export function lockedMessageForUrl(pathname: string, search: string): string | null {
  const q = new URLSearchParams(search);
  for (const level of COURSE) {
    for (const l of level.lessons) {
      if (!l.route) continue;
      const [path, query] = l.route.split('?');
      if (path !== pathname) continue;
      const need = new URLSearchParams(query || '');
      let match = true;
      need.forEach((v, k) => { if (q.get(k) !== v) match = false; });
      if (match) return itemLockedMessage(l);
    }
  }
  return null;
}

/** The lesson "Continue lesson" points at: the first built, open item that isn't finished, practices included (null when all are done). */
export function currentLesson(): { lesson: CourseLesson; progress: LessonProgress } | null {
  for (const level of COURSE) {
    if (level.comingSoon || !levelUnlocked(level)) continue;
    for (const lesson of level.lessons) {
      const p = lessonProgress(lesson);
      if (p && !p.finished && itemUnlocked(lesson)) return { lesson, progress: p };
    }
  }
  return null;
}

// ---- Level certificates (Learn) ----
// Earned when every lesson of a level is finished. Progress and the earned date are kept on the phone and copied
// to the account (learnSync.ts), so they survive a reinstall. Drawn in the app (titleCertificates.ts), no XP.

/** The items the level certificate needs (and lists): every item except practices. */
export function certificateLessons(level: CourseLevel): CourseLesson[] {
  return level.lessons.filter((l) => !l.practice);
}

/** True when every lesson of the level is built and finished (practices don't count). */
export function levelFinished(level: CourseLevel): boolean {
  const need = certificateLessons(level);
  return !level.comingSoon && need.length > 0 && need.every((l) => lessonProgress(l)?.finished);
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
