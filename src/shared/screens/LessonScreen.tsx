import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Chess, type Square } from 'chess.js';
import { X, Lightbulb, ChevronRight, Star, CheckCircle2, Play, RotateCcw, Check, Volume2, Hand, Handshake, Swords } from 'lucide-react';
import ChessBoard, { type BoardShape } from '../../components/ChessBoard';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { updateUserProfile, addActivityLog } from '../../lib/chessFirebase';
import { haptics } from '../../lib/haptics';
import { useLiveProfile } from '../ui/gameBits';
import AnimalFace from '../ui/AnimalFace';
import AnimalMuteButton from '../ui/AnimalMuteButton';
import { getVoiceLevel, lessonText, playLessonLine, stopAllVoices, useGuideSubtitle } from '../voice/guideVoice';
import { registerBackInterceptor } from '../backInterceptors';
import { playSfx, playSfxOver, preloadSfx, stopSfx } from '../voice/sfx';
import { keepAwake } from '../keepAwake';
import { streakCalmPoint } from '../progress/streakCelebrationQueue';
import { LESSONS, LESSON_LINES, type BoardHint, type Lesson, type LessonStep } from '../learn/lessonData';
import type { BotAnimal } from '../voice/animalVoices';
import { ANIMAL_NAME, readLessonProgress, saveLessonProgress } from '../learn/course';
import { hasHeard, markHeard } from '../learn/learnHeard';
import { PRACTICES, type Practice } from '../learn/practiceData';
import { buttonLabel } from '../learn/hindiLessons';
import { voiceLang, voicesOn } from '../voice/voiceSettings';
import { STORY_FILMS } from '../learn/storyFilms';
import StoryFilmPlayer from '../ui/StoryFilm';
import './arena.css';

/**
 * App-only: a Learn lesson (route /learn/:lessonId), e.g. Check and Checkmate (Lion) or Defending check (CPR, Bear).
 * Lesson lines, positions and answers come from lessonData.ts exactly as the owner approved them.
 *  - The teacher (lesson.teacher) gives the face, voice and feedback lines (lesson.feedback, else Lion's LESSON_LINES).
 *  - Step types: learn (the teacher explains, maybe plays a demo move), try / real / boss (play a move in `answers`;
 *    boss findAll = find every answer), quiz (buttons, or tap the piece).
 *  - Mistakes climb a ladder: 1st = the teacher says hint1 (in the speech bubble), 2nd = lit-up board (hint2),
 *    3rd = the teacher shows it. The Hint button lights up the board (hint2) at once; no hint text box.
 *  - Layout stays still while a step is played: fixed-height bubble, one-line task, fixed counter row, overlays.
 *  - Bubble text follows the voice language (lessonText): Hindi only where a Hindi clip exists.
 *  - Stars: 3 = no hint and nothing shown, 2 = hints but nothing shown, 1 = an answer was shown.
 *  - XP: same rule as Chess Basics (+10 XP per star, first finish or more stars than before, signed-in only).
 *  - Progress on the phone: localStorage 'cm_lesson_progress' (course.ts). Leaving keeps the step.
 *  - Story films (storyFilms.ts, StoryFilm.tsx): a lesson with a film plays it INSTEAD of its first steps (covers) when it
 *    starts from the beginning, then the board starts at the first step not covered. A resumed lesson skips the film.
 *    "Story" in the header plays it again and returns to the same step. If the film can't load, the old steps play.
 *  - Practices (practiceData.ts, /learn/<practice id>): the same player with 8 puzzles. The teacher says the intro, then
 *    puzzle 1 (no film). Bubble = the task (Hindi taskHi); puzzles have no clip of their own. 1st mistake = the practice's
 *    hint line, 2nd = lit board, 3rd = answer shown. A puzzle scores 1 when solved before the answer is shown.
 *    Saved after every puzzle ({ step, score }), so leaving keeps the puzzle and the score. 4 of 8 passes:
 *    finished, stars 8 = 3 / 6-7 = 2 / 4-5 = 1, XP like a lesson. Below 4: retry line and "Try again" from puzzle 1.
 */
export default function LessonScreen() {
  const { lessonId = '' } = useParams();
  const lesson = LESSONS[lessonId];
  const practice = PRACTICES[lessonId];
  if (practice) return <LessonPlayer key={practice.id} lesson={practiceLesson(practice)} practice={practice} />;
  if (!lesson) return <Navigate to="/learn" replace />;
  return <LessonPlayer key={lesson.id} lesson={lesson} />;
}

/** A practice as a Lesson for the player: its puzzles, and the teacher's usual feedback lines (from its lesson). */
function practiceLesson(p: Practice): Lesson {
  return { id: p.id, title: p.title, teacher: p.teacher, steps: p.steps, doneLine: p.lines.pass, feedback: LESSONS[p.after]?.feedback };
}

/** Practice stars from the score: all right = 3, at least 75% = 2, the pass mark = 1 (below it: none). */
const practiceStars = (score: number, total: number, pass: number) =>
  (score >= total ? 3 : score >= Math.ceil(total * 0.75) ? 2 : score >= pass ? 1 : 0);

/** Small tone player: only the quiet tick of a demo move now (answers use sfx.ts). */
let audioCtx: AudioContext | null = null;
function tone(freq: number, dur = 0.12, vol = 0.08) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* audio blocked */ }
}
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const sideToMove = (fen: string): 'white' | 'black' => (fen.split(' ')[1] === 'b' ? 'black' : 'white');
const isMoveStep = (s: LessonStep) => s.type === 'try' || s.type === 'real' || s.type === 'boss';
/** Lessons where every board (also learn and quiz steps) is seen from the side to move. Check and Checkmate keep
 *  their approved look (learn / quiz boards from White's side). Mate in one: its Black-to-move quiz (m1-04). */
const BOARD_FOLLOWS_SIDE_TO_MOVE = new Set(['cpr', 'hanging', 'saving-pieces', 'mate-in-one']);
const TEACHER_EMOJI: Record<BotAnimal, string> = { bunny: '🐰', fox: '🦊', bear: '🐻', eagle: '🦅', lion: '🦁' };
/** Hindi animal names for the "Listen to ..." hint. */
const ANIMAL_NAME_HI: Record<BotAnimal, string> = { bunny: 'खरगोश', fox: 'लोमड़ी', bear: 'भालू', eagle: 'बाज़', lion: 'शेर' };
/** Letter badges for the three CPR answers. */
const OPTION_LETTER: Record<string, string> = { Capture: 'C', Protect: 'P', Run: 'R' };

/** The King's square and every square around it. */
function kingZone(sq: string): string[] {
  const f = sq.charCodeAt(0) - 97, r = parseInt(sq[1], 10);
  const out: string[] = [];
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
    const nf = f + df, nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 1 && nr <= 8) out.push(`${String.fromCharCode(97 + nf)}${nr}`);
  }
  return out;
}

function hintShapes(h?: BoardHint): BoardShape[] {
  if (!h) return [];
  return [
    ...(h.squares || []).map((s) => ({ orig: s, brush: 'green' as const })),
    ...(h.arrows || []).map(([a, b]) => ({ orig: a, dest: b, brush: 'blue' as const })),
    ...(h.kingZone ? kingZone(h.kingZone).map((s) => ({ orig: s, brush: 'yellow' as const })) : []),
  ];
}

/** Plays a SAN move from a position; null if it isn't legal. */
function playSan(fen: string, san: string): { fen: string; from: string; to: string } | null {
  try {
    const c = new Chess(fen);
    const m = c.move(san);
    return m ? { fen: c.fen(), from: m.from, to: m.to } : null;
  } catch { return null; }
}

/** Position key for "the same position again" (pieces + side to move + castling rights). */
const posKey = (fen: string) => fen.split(' ').slice(0, 3).join(' ');

const DEMO_LINE_GAP = 800; // ms between the moves of a demoLine (and of an `after` line)

/** A learn step's moves played one by one: its demoLine, or its demo followed by `after` (null = the plain single demo). */
const demoMovesOf = (s: LessonStep): string[] | null =>
  s.demoLine?.length ? s.demoLine : s.demo && s.after?.length ? [s.demo, ...s.after] : null;

/**
 * The child's move from -> to (with a promotion piece when a Pawn reaches the last row). A King dropped on his own
 * Rook castles (when that castling is legal). Returns the SAN and the new position, or null if it isn't legal.
 */
function childMove(fen: string, from: string, to: string, promotion?: string): { san: string; fen: string } | null {
  try {
    const c = new Chess(fen);
    const moves = c.moves({ verbose: true }).filter((m) => m.from === from);
    const piece = c.get(from as Square);
    const target = c.get(to as Square);
    let mv = moves.find((m) => m.to === to && (!m.promotion || m.promotion === (promotion || 'q')));
    if (!mv && piece?.type === 'k' && target?.type === 'r' && target.color === piece.color) {
      // King onto his own Rook: castle towards that Rook.
      const flag = to[0] === 'h' ? 'k' : to[0] === 'a' ? 'q' : '';
      mv = moves.find((m) => !!flag && m.flags.includes(flag));
    }
    if (!mv) return null;
    c.move(mv.san);
    return { san: mv.san, fen: c.fen() };
  } catch { return null; }
}

/** The King from his home square two squares sideways or onto his own corner Rook (allowed or not). */
function isCastleTry(fen: string, from: string, to: string): boolean {
  try {
    const c = new Chess(fen);
    const k = c.get(from as Square);
    return k?.type === 'k' && from[0] === 'e' && to[1] === from[1] && ['a', 'c', 'g', 'h'].includes(to[0]);
  } catch { return false; }
}

/** True when this from -> to is a Pawn reaching the last row (the child picks the new piece). */
function isPromotion(fen: string, from: string, to: string): boolean {
  try { return new Chess(fen).moves({ verbose: true }).some((m) => m.from === from && m.to === to && !!m.promotion); } catch { return false; }
}

const PIECE_IMG = (color: 'w' | 'b', p: string) => `https://lichess1.org/assets/piece/cburnett/${color}${p.toUpperCase()}.svg`;
const PROMO_PIECES: { p: string; name: string; hi: string }[] = [
  { p: 'q', name: 'Queen', hi: 'Queen' }, { p: 'r', name: 'Rook', hi: 'Rook' },
  { p: 'b', name: 'Bishop', hi: 'Bishop' }, { p: 'n', name: 'Knight', hi: 'Knight' },
];

// `key` is listed because this project's React types don't add it to function components automatically.
function LessonPlayer({ lesson, practice }: { lesson: Lesson; practice?: Practice; key?: React.Key }) {
  const navigate = useNavigate();
  const { user } = usePlayAuth();
  const { profileRef, remember } = useLiveProfile();
  const steps = lesson.steps;
  const teacher = lesson.teacher;
  const lines = lesson.feedback ?? LESSON_LINES; // the teacher's own praise / hint / show lines

  const story = STORY_FILMS[lesson.id];
  // Steps the film tells (always the first ones); the board starts after them.
  const storySkip = story && steps.slice(0, story.covers.length).map((s) => s.id).join() === story.covers.join() && story.covers.length < steps.length
    ? story.covers.length : 0;

  // Where to start: the saved step, or step 1 for a new or finished (replayed) lesson (with a film: the film, then the
  // first step it doesn't cover).
  const initial = useMemo(() => {
    const saved = readLessonProgress()[lesson.id];
    if (practice) {
      // Practice: saved step = the next puzzle to play (steps.length = all played, only Finish left).
      const at = saved && !saved.finished ? Math.max(0, saved.step || 0) : 0;
      const resume = at > 0;
      return {
        idx: Math.min(at, steps.length - 1), usedHint: false, shown: false, film: false,
        score: resume ? Math.max(0, saved?.score || 0) : 0, intro: !resume, solvedAtStart: at >= steps.length,
      };
    }
    if (saved && !saved.finished && (saved.step || 0) > 0) {
      return { idx: Math.min(Math.max(0, saved.step || 0), steps.length - 1), usedHint: !!saved.usedHint, shown: !!saved.shown, film: false, score: 0, intro: false, solvedAtStart: false };
    }
    const keep = saved && !saved.finished; // saved at step 1: keep its hint flags
    return { idx: storySkip, usedHint: !!(keep && saved.usedHint), shown: !!(keep && saved.shown), film: storySkip > 0, score: 0, intro: false, solvedAtStart: false };
  }, [lesson.id, steps.length, storySkip, practice]);

  const [idx, setIdx] = useState(initial.idx);
  const [showFilm, setShowFilm] = useState(initial.film);
  const step = steps[idx];
  const usedHintRef = useRef(initial.usedHint);
  const shownRef = useRef(initial.shown);
  // Practice: puzzles solved this run, the intro still to say, and a run left with only Finish to press.
  const scoreRef = useRef(initial.score);
  const [score, setScore] = useState(initial.score);
  const introRef = useRef(initial.intro);
  const solvedAtStartRef = useRef(initial.solvedAtStart);
  const hindi = voiceLang() === 'hi';

  const [boardFen, setBoardFen] = useState(step.fen);
  const [boardKey, setBoardKey] = useState(0);
  const [shapes, setShapes] = useState<BoardShape[]>([]);
  const [rung, setRung] = useState(0);
  const rungRef = useRef(0);
  const [solved, setSolved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [hintLit, setHintLit] = useState(false); // hint2 squares / arrows are lit on the board
  const [restLine, setRestLine] = useState<{ id: string; text: string } | null>(null); // bubble text after hint1
  const [canNext, setCanNext] = useState(false);
  // A Pawn reached the last row: the piece picker is open over the board.
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  // Practice button question answered: its `why` text shows.
  const [showWhy, setShowWhy] = useState(false);
  // Overlay 'repetition': how many times the start position has been on the board.
  const [repCount, setRepCount] = useState(1);
  // First visit to a learn step: Next waits until the teacher's line (and demo move) is over (learnHeard.ts).
  const [listening, setListening] = useState(false);
  const listeningRef = useRef(false);
  const demoDoneRef = useRef(false);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizWrong, setQuizWrong] = useState<string | null>(null);
  const [quizReveal, setQuizReveal] = useState(false);
  // xp: what this finish earns (known at once); xpLater: saving it failed ("XP will be added later").
  const [done, setDone] = useState<{ stars: number; xp: number; xpLater?: boolean; score?: number; passed?: boolean } | null>(null);
  const finishingRef = useRef(false);
  const [popped, setPopped] = useState(0); // result-card stars shown so far (they pop in one by one)
  const tokenRef = useRef(0); // bumps on every step change, so old timers / voice lines know to stop
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    const my = tokenRef.current;
    timers.current.push(window.setTimeout(() => { if (my === tokenRef.current) fn(); }, ms));
  };

  const chess = useMemo(() => new Chess(boardFen), [boardFen]);
  const orientation = isMoveStep(step) || BOARD_FOLLOWS_SIDE_TO_MOVE.has(lesson.id) ? sideToMove(step.fen) : 'white';
  /** Practice: the task in the voice language (the bubble and the task line). */
  const taskText = practice ? (hindi ? step.sayHi || practice.taskHi : step.task || step.say) : '';

  /** Practice: saved only at the start of a run and after every puzzle (step = the next puzzle, with the score). */
  const savePractice = (nextStep: number, sc: number) => {
    const prev = readLessonProgress()[lesson.id];
    saveLessonProgress(lesson.id, {
      step: nextStep, finished: !!prev?.finished, stars: prev?.stars || 0, score: sc,
      ...(typeof prev?.bestScore === 'number' ? { bestScore: prev.bestScore } : {}),
    });
  };

  const persist = (stepIdx: number) => {
    if (practice) return; // practices save in savePractice
    const prev = readLessonProgress()[lesson.id];
    saveLessonProgress(lesson.id, {
      step: stepIdx, finished: !!prev?.finished, stars: prev?.stars || 0,
      usedHint: usedHintRef.current, shown: shownRef.current,
    });
  };

  // Android back / leaving the screen.
  useEffect(() => registerBackInterceptor(() => { navigate('/learn'); return true; }), [navigate]);
  // Leaving (close, back, Next lesson) stops the voice AND the sound effect; stale steps stay quiet (tokenRef).
  useEffect(() => { preloadSfx(); return () => { tokenRef.current++; stopAllVoices(); stopSfx(); }; }, []);
  // Kids just watch and listen (story film, listen-first steps): keep the screen on while the lesson is open.
  useEffect(() => { keepAwake(true); return () => keepAwake(false); }, []);
  /** Sound effect first, then (if still on the same step) the next thing, so the teacher never talks over it. */
  const afterSfx = (name: Parameters<typeof playSfx>[0], then: () => void, minMs = 0) => {
    const my = tokenRef.current;
    Promise.all([playSfx(name), wait(minMs)]).then(() => { if (my === tokenRef.current) then(); });
  };

  // New step: reset everything, then the teacher says the line (and a learn step plays its demo move after).
  useEffect(() => {
    if (done || showFilm) return;
    const my = ++tokenRef.current;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setBoardFen(step.fen); setBoardKey((k) => k + 1);
    setShapes(step.type === 'learn' ? hintShapes(step.hint2) : []);
    setRung(0); rungRef.current = 0;
    setSolved(false); setBusy(false); setFlash(false); setFound([]); setNote(null); setCanNext(false);
    setHintLit(false); setRestLine(null);
    setQuizPicked(null); setQuizWrong(null); setQuizReveal(false);
    setPromo(null); setShowWhy(false); setRepCount(1);
    persist(idx);
    demoDoneRef.current = false;
    const firstTime = !practice && step.type === 'learn' && !hasHeard(lesson.id, step.id);
    listeningRef.current = firstTime; setListening(firstTime);
    if (practice) {
      if (solvedAtStartRef.current) { solvedAtStartRef.current = false; setSolved(true); return; } // all played: Finish
      if (idx === 0 && scoreRef.current === 0) savePractice(0, 0);
      // The intro once at the start of a run; puzzles have no clip of their own (the bubble shows the task).
      if (introRef.current) {
        introRef.current = false;
        const intro = practice.lines.intro;
        later(() => { playLessonLine(intro.id, teacher, lessonText(intro.id, intro.text)); }, 450);
      }
      return;
    }
    if (step.type === 'learn' && !firstTime) later(() => setCanNext(true), 1500);
    if (firstTime) later(unlockNext, 45000); // safety net: never stuck
    later(async () => {
      const muted = !voicesOn();
      const ok = await playLessonLine(step.id, teacher, step.say);
      if (my !== tokenRef.current || step.type !== 'learn') return;
      if (firstTime) { lineOver(ok, muted); return; }
      if (step.demo || demoMovesOf(step)) later(playDemo, 500);
    }, 450);
    return () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  }, [idx, showFilm]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The film ended (Let's play / Skip), or it couldn't load (watched=false): at the very start the old steps play. */
  const filmDone = (watched: boolean) => {
    if (!watched && idx === storySkip && !readLessonProgress()[lesson.id]?.step) setIdx(0);
    setShowFilm(false);
  };
  const watchStory = () => {
    haptics.light();
    tokenRef.current++; stopAllVoices(); stopSfx();
    setShowFilm(true);
  };

  /**
   * Plays SAN moves one by one from `fen` (DEMO_LINE_GAP apart, the first at `firstAt` ms), each with the move tick and a
   * green arrow over `base` shapes. An illegal move stops the line quietly (a console warning). Returns the time (ms)
   * of the last move played (firstAt - DEMO_LINE_GAP when none was).
   */
  const playLine = (fen: string, sans: string[], base: BoardShape[], firstAt = 0, onPlayed?: (fen: string) => void): number => {
    let at = firstAt - DEMO_LINE_GAP;
    let f = fen;
    for (const san of sans) {
      const m = playSan(f, san);
      if (!m) { console.warn(`[Learn] ${step.id}: "${san}" is not legal here, the line stops`); break; }
      f = m.fen;
      at += DEMO_LINE_GAP;
      later(() => {
        tone(330, 0.08);
        setBoardFen(m.fen);
        setShapes([...base, { orig: m.from, dest: m.to, brush: 'green' }]);
        onPlayed?.(m.fen);
      }, at);
    }
    return at;
  };

  /** A learn step's demo move, or its demoLine / demo + `after` one move at a time (once per visit to the step). */
  const playDemo = () => {
    if (step.type !== 'learn' || demoDoneRef.current) return;
    const line = demoMovesOf(step);
    if (line) {
      demoDoneRef.current = true;
      const start = posKey(step.fen);
      let seen = 1;
      playLine(step.fen, line, hintShapes(step.hint2), 0, (f) => { if (posKey(f) === start) setRepCount(++seen); });
      return;
    }
    if (!step.demo) return;
    demoDoneRef.current = true;
    const m = playSan(step.fen, step.demo);
    if (!m) return;
    tone(330, 0.08);
    setBoardFen(m.fen);
    setShapes((s) => [...s, { orig: m.from, dest: m.to, brush: 'green' }]);
  };
  /** First-time learn step: show Next (or Finish) and remember the step as heard. */
  const unlockNext = () => {
    if (!listeningRef.current) return;
    listeningRef.current = false; setListening(false);
    setCanNext(true);
    markHeard(lesson.id, step.id);
  };
  /** First-time learn step: the teacher's line is over. Then the demo move (if any, +600 ms to see it land), then Next.
   *  ok = the line ended by itself. Voices off: a reading time first. Cut off with voices on (the "hear it again" tap
   *  restarted it): wait for the restarted line, which calls this again (replayLine). */
  const lineOver = (ok: boolean, muted: boolean) => {
    if (!listeningRef.current) return;
    const afterLine = () => {
      const line = demoMovesOf(step);
      if (step.type === 'learn' && line && !demoDoneRef.current) {
        later(playDemo, 500); later(unlockNext, 500 + (line.length - 1) * DEMO_LINE_GAP + 600);
      } else if (step.type === 'learn' && step.demo && !demoDoneRef.current) { later(playDemo, 500); later(unlockNext, 1100); }
      else unlockNext();
    };
    if (muted || !voicesOn()) later(afterLine, Math.max(2500, lessonText(step.id, step.say).length * 60));
    else if (ok) afterLine();
  };

  const resetBoard = () => { setBoardFen(step.fen); setBoardKey((k) => k + 1); setBusy(false); };

  const say = (line: { id: string; text: string }) => { playLessonLine(line.id, teacher, lessonText(line.id, line.text)); };

  /** Practice: this puzzle is over (solved, or the answer was shown): save the next puzzle and the score. */
  const puzzleOver = (scored: boolean) => {
    if (!practice) return;
    if (scored) { scoreRef.current += 1; setScore(scoreRef.current); }
    savePractice(idx + 1, scoreRef.current);
  };

  /** counted: the practice point was already saved (a correct move whose `after` line is still playing). */
  const correct = (counted = false) => {
    if (!counted) puzzleOver(true);
    setSolved(true); setBusy(false);
    stopAllVoices(); haptics.light();
    afterSfx('correct', () => say(pick(lines.correct)));
  };

  /** The teacher shows the answer (third rung). */
  const reveal = () => {
    shownRef.current = true; persist(idx);
    puzzleOver(false);
    setSolved(true);
    say(lines.show[0]);
    if (step.quiz?.kind === 'buttons') { setQuizReveal(true); return; }
    if (step.quiz?.kind === 'tapPiece') { setShapes((s) => [...s, { orig: step.quiz!.correct, brush: 'green' }]); return; }
    const left = (step.answers || []).filter((a) => !found.includes(a));
    const moves = left.map((a) => playSan(step.fen, a)).filter(Boolean) as { fen: string; from: string; to: string }[];
    if (moves[0]) {
      setBoardFen(moves[0].fen); setBoardKey((k) => k + 1);
      setShapes((s) => [...s, ...moves.map((m) => ({ orig: m.from, dest: m.to, brush: 'green' as const }))]);
    }
  };

  /** Next rung of the hint ladder (a mistake, or the Hint button). */
  const climb = () => {
    if (rungRef.current >= 3) return;
    const r = ++rungRef.current;
    setRung(r);
    usedHintRef.current = true; persist(idx);
    if (r === 1) {
      // Said, and shown only in the speech bubble (it stays there for this step, also when voices are off).
      // A practice has one hint line for every puzzle.
      const h = practice ? practice.lines.hint : step.hint1 ? { id: `${step.id}-h1`, text: step.hint1 } : null;
      if (h) { setRestLine(h); say(h); }
    }
    else if (r === 2) { lightHint(); }
    else reveal();
  };

  /** Lights up the step's hint2 squares / arrows and says the teacher's "I've lit it up" line. */
  const lightHint = () => {
    setShapes(hintShapes(step.hint2)); setHintLit(true);
    say(lines.hint2[0]);
  };

  /** The Hint button: lights the board straight away (no text). Counts as a hint for the stars. */
  const hintButton = () => {
    if (hintLit || busy || solved) return;
    haptics.selection();
    usedHintRef.current = true; persist(idx);
    lightHint(); // mistakes keep their own ladder (1st = hint1, 2nd = lit board, 3rd = answer shown)
  };

  const wrongMove = () => {
    stopAllVoices(); haptics.error();
    setFlash(true); setBusy(true);
    afterSfx('wrong', () => { setFlash(false); resetBoard(); climb(); }, 500);
  };

  const onMove = (from: Square, to: Square) => {
    if (!isMoveStep(step) || solved || busy || promo) return;
    // A Pawn on the last row: the child picks the piece first (tapping outside the picker cancels).
    if (isPromotion(boardFen, from, to)) { haptics.selection(); setPromo({ from, to }); return; }
    playChildMove(from, to);
  };

  /** The promotion picker: a piece was picked (or null = cancelled, the Pawn goes back). */
  const onPromotionPick = (piece: string | null) => {
    const pr = promo;
    setPromo(null);
    if (!pr) return;
    if (!piece) { resetBoard(); return; }
    haptics.light();
    playChildMove(pr.from, pr.to, piece);
  };

  const playChildMove = (from: string, to: string, promotion?: string) => {
    const played = childMove(boardFen, from, to, promotion);
    // A castling try that isn't allowed here is a wrong move (hint ladder); anything else illegal just goes back.
    if (!played) { if (isCastleTry(boardFen, from, to)) wrongMove(); else resetBoard(); return; }
    const { san, fen } = played;
    setBoardFen(fen); // Chessground already moved the Rook too when the King castled (its autoCastle)
    const answers = step.answers || [];
    if (!answers.includes(san)) { wrongMove(); return; }
    if (!step.findAll) {
      const after = step.after || [];
      if (!after.length) { correct(); return; }
      // The app answers with the `after` moves (board locked), so the child sees what the move wins; then the praise.
      // The practice point is saved at once, so leaving during the line still counts it.
      stopAllVoices(); haptics.light();
      puzzleOver(true);
      setBusy(true);
      const last = playLine(fen, after, [], DEMO_LINE_GAP);
      later(() => correct(true), Math.max(last, 0) + 600);
      return;
    }
    if (found.includes(san)) {
      setNote('Already found'); setBusy(true);
      later(() => { setNote(null); resetBoard(); }, 1000);
      return;
    }
    const nf = [...found, san];
    setFound(nf);
    if (nf.length >= answers.length) { correct(); return; }
    stopAllVoices(); haptics.light();
    afterSfx('correct', () => say(lines.foundOne[0]));
    setBusy(true);
    later(resetBoard, 1000);
  };

  const onQuizButton = (opt: string) => {
    if (step.quiz?.kind !== 'buttons' || solved || busy) return;
    if (practice) {
      // Practice button question: only the first tap counts. Right = 1 point; wrong = the hint line, the right
      // button turns green, the wrong one red. The `why` text shows either way, then Next.
      setShowWhy(true);
      if (opt === step.quiz.correct) { setQuizPicked(opt); correct(); return; }
      setQuizWrong(opt); setQuizReveal(true);
      puzzleOver(false);
      setSolved(true);
      stopAllVoices(); haptics.error();
      const h = practice.lines.hint;
      setRestLine(h);
      afterSfx('wrong', () => say(h));
      return;
    }
    if (opt === step.quiz.correct) { setQuizPicked(opt); correct(); return; }
    stopAllVoices(); haptics.error();
    setQuizWrong(opt); setBusy(true);
    afterSfx('wrong', () => { setQuizWrong(null); setBusy(false); climb(); }, 500);
  };

  const onSquareTap = (sq: string) => {
    if (step.quiz?.kind !== 'tapPiece' || solved || busy) return;
    if (!new Chess(step.fen).get(sq as Square)) return; // empty square: nothing
    if (sq === step.quiz.correct) {
      setShapes((s) => [...s, { orig: sq, brush: 'green' }]);
      correct();
      return;
    }
    stopAllVoices(); haptics.error();
    setFlash(true); setBusy(true);
    afterSfx('wrong', () => { setFlash(false); setBusy(false); climb(); }, 500);
  };

  const finish = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const my = ++tokenRef.current;
    const prev = readLessonProgress()[lesson.id];
    if (practice) {
      const sc = scoreRef.current;
      const passed = sc >= practice.passScore;
      const best = Math.max(prev?.bestScore || 0, sc);
      if (!passed) {
        // Not cleared: nothing opens. A practice cleared before stays cleared (replaying never locks anything).
        saveLessonProgress(lesson.id, { step: 0, finished: !!prev?.finished, stars: prev?.stars || 0, score: 0, bestScore: best });
        setDone({ stars: 0, xp: 0, score: sc, passed: false });
        stopAllVoices(); haptics.light();
        setPopped(0);
        say(practice.lines.retry);
        return;
      }
    }
    const stars = practice ? practiceStars(scoreRef.current, steps.length, practice.passScore) : shownRef.current ? 1 : usedHintRef.current ? 2 : 3;
    saveLessonProgress(lesson.id, {
      step: 0, finished: true, stars: Math.max(prev?.stars || 0, stars),
      ...(practice ? { score: 0, bestScore: Math.max(prev?.bestScore || 0, scoreRef.current) } : {}),
    });
    const earns = !!user && (!prev?.finished || stars > (prev?.stars || 0));
    const extra = practice ? { score: scoreRef.current, passed: true } : {};
    const bonus = earns ? stars * 10 : 0;
    // The XP is known now: show it at once (it counts up with the stars) and save it in the background.
    setDone({ stars, xp: bonus, ...extra });
    stopAllVoices(); haptics.success();
    setPopped(0);
    // Fanfare (with the confetti) and, ~300 ms after the card appears, the stars pop one by one while it plays
    // (each with its own sound + a light tap), then the closing line, then the daily streak celebration may show.
    // Not awaited: the buttons work at once, and leaving bumps tokenRef so the rest stays quiet.
    (async () => {
      playSfx('complete');
      await wait(300);
      for (let n = 1; n <= stars; n++) {
        if (my !== tokenRef.current) return;
        setPopped(n);
        playSfxOver('star');
        haptics.light();
        if (n < stars) await wait(350);
      }
      if (my !== tokenRef.current) return;
      // A practice: its pass line. The celebration waits for it (at least 1.5 s after the last star).
      const closing = playLessonLine(lesson.doneLine.id, teacher, lessonText(lesson.doneLine.id, lesson.doneLine.text));
      await Promise.all([wait(1500), Promise.race([closing, wait(12000)])]);
      if (my !== tokenRef.current) return;
      streakCalmPoint();
    })();
    const profile = profileRef.current;
    if (!earns || !user || !profile) return;
    try {
      await addActivityLog({
        userId: user.uid, type: 'quiz_daily',
        title: practice ? `Cleared ${lesson.title}! ${TEACHER_EMOJI[teacher]}` : `Finished the ${lesson.title} lesson! ${TEACHER_EMOJI[teacher]}`,
        description: practice ? `Earned ${stars} ⭐ in ${lesson.title} (${scoreRef.current} / ${steps.length})` : `Earned ${stars} ⭐ in the ${lesson.title} lesson`,
        points: bonus, timestamp: new Date(),
      });
      const points = (profile.points || 0) + bonus;
      await updateUserProfile(user.uid, { points });
      remember({ ...profile, points });
    } catch (e) {
      console.error('Lesson XP not saved:', e);
      setDone((d) => (d ? { ...d, xpLater: true } : d));
    }
  };

  /** Practice not cleared: the same puzzles again from puzzle 1, score reset (no intro this time). */
  const tryAgain = () => {
    haptics.light();
    tokenRef.current++; stopAllVoices(); stopSfx();
    scoreRef.current = 0; setScore(0);
    finishingRef.current = false;
    usedHintRef.current = false; shownRef.current = false;
    savePractice(0, 0);
    setDone(null);
    if (idx === 0) setBoardKey((k) => k + 1);
    setIdx(0);
  };

  const next = () => {
    haptics.light();
    tokenRef.current++; stopAllVoices(); stopSfx(); // stale first, so a pending praise line stays quiet
    if (idx < steps.length - 1) setIdx(idx + 1);
    else finish();
  };

  const replayLine = () => {
    haptics.selection();
    const line = restLine || (practice ? { id: step.id, text: taskText } : { id: step.id, text: step.say });
    if (!listeningRef.current) { say(line); return; }
    // First-time learn step: Next comes when this restarted line ends.
    const my = tokenRef.current;
    const muted = !voicesOn();
    playLessonLine(line.id, teacher, lessonText(line.id, line.text)).then((ok) => { if (my === tokenRef.current) lineOver(ok, muted); });
  };

  // The teacher's bubble: the lesson line playing now, otherwise this step's line (also when muted).
  const live = useGuideSubtitle();
  const liveLine = live && live.id.startsWith('lesson:') ? live : null;
  const resting = done
    ? (practice && !done.passed ? practice.lines.retry : lesson.doneLine)
    : restLine || { id: step.id, text: practice ? taskText : step.say };
  const bubbleText = liveLine ? liveLine.text : lessonText(resting.id, resting.text);

  const progressPct = done ? 100 : (idx / steps.length) * 100;
  const movable = isMoveStep(step) && !solved && !busy && !done && !promo;
  const showNext = step.type === 'learn' ? canNext : solved;

  return (
    // lesson-layout / lesson-board: no style in the app; the website's desktop layout puts the board on the left.
    <div className="lesson-layout pb-44">
      {/* Header */}
      <header className="flex items-center gap-2 px-2 pt-2 pb-2">
        <button onClick={() => { haptics.light(); navigate('/learn'); }} aria-label="Close lesson" className="native-press w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-slate-200">
          <X className="w-6 h-6" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-white leading-tight truncate">{lesson.title}</h1>
          <p className="text-xs text-slate-400 flex items-center gap-2">
            <span>{done ? (practice ? (done.passed ? 'Practice cleared' : 'Practice over') : 'Lesson complete') : showFilm ? 'Story time' : `${practice ? 'Puzzle' : 'Step'} ${idx + 1} of ${steps.length}`}</span>
            {practice && !done && (
              <span className="inline-flex items-center gap-0.5 px-1.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold" aria-label={`${score} solved`}>
                <Check className="w-3 h-3" strokeWidth={3} /> {score}
              </span>
            )}
          </p>
          <div className="mt-1 h-1 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-300 transition-all duration-500" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
        {storySkip > 0 && !done && !showFilm && (
          <button onClick={watchStory} aria-label="Watch the story again" className="native-press shrink-0 h-9 px-2.5 rounded-full bg-slate-900 border border-slate-700 text-xs font-bold text-amber-300 flex items-center gap-1">
            <Play className="w-3.5 h-3.5 fill-amber-300" /> Story
          </button>
        )}
        <AnimalMuteButton />
      </header>

      {showFilm && story ? (
        <StoryFilmPlayer story={story} animal={teacher} onDone={filmDone} />
      ) : (<>
      {/* Teacher + speech bubble */}
      <div className="mx-4 mt-1 flex items-start gap-2">
        <button onClick={done ? undefined : replayLine} aria-label="Hear it again" className="native-press shrink-0 -ml-1">
          <AnimalFace animal={teacher} getLevel={getVoiceLevel} size={64} />
        </button>
        <div className="relative flex-1 min-w-0 rounded-2xl rounded-tl-md bg-slate-900/90 border border-amber-400/30 px-3 py-2">
          {/* Fixed height (3 lines) so a longer or shorter line never moves the board. */}
          <p className={`text-sm leading-snug line-clamp-3 ${liveLine ? 'text-white' : 'text-slate-300'}`}
            style={{ height: 'calc(3 * 1.375 * 0.875rem)' }} aria-label={bubbleText}>{bubbleText}</p>
        </div>
      </div>

      {done && practice && !done.passed ? (
        <PracticeRetryCard
          score={done.score || 0} total={steps.length} pass={practice.passScore} hindi={hindi}
          onRetry={tryAgain}
          onBack={() => { haptics.light(); tokenRef.current++; stopAllVoices(); stopSfx(); navigate('/learn'); }}
        />
      ) : done ? (
        <EndCard
          stars={done.stars} popped={popped} xp={done.xp} xpLater={!!done.xpLater} signedIn={!!user}
          practice={practice ? { score: done.score || 0, total: steps.length } : undefined}
          onBack={() => { haptics.light(); tokenRef.current++; stopAllVoices(); stopSfx(); navigate('/learn'); }}
        />
      ) : (
        <>
          {/* Task line */}
          {(step.task || isMoveStep(step)) && (
            <div className="mx-4 mt-3 h-6 flex items-baseline justify-between gap-2">
              {step.task && <p className="min-w-0 truncate font-bold text-white">{practice ? taskText : step.task}</p>}
              {isMoveStep(step) && <p className="shrink-0 text-xs font-semibold text-slate-400">{sideToMove(step.fen) === 'white' ? 'White' : 'Black'} to move</p>}
            </div>
          )}
          {/* "1 of 3 found" row: always the same height (empty when the step doesn't use it). */}
          <p className="mx-4 mt-1 h-5 text-sm font-semibold text-amber-300 leading-5">
            {step.findAll ? `${found.length} of ${(step.answers || []).length} found` : ''}
          </p>

          {/* Board */}
          <div className="lesson-board relative mt-3 native-board-fit">
            <ChessBoard
              key={`${step.id}-${boardKey}`}
              chess={chess}
              orientation={orientation}
              onMove={onMove}
              interactive={movable}
              shapes={shapes}
              onSquareTap={onSquareTap}
              castleOnRook
            />
            {step.type === 'learn' && step.overlay && (
              <StepOverlay key={`overlay-${step.id}-${boardKey}`} kind={step.overlay} rep={repCount} />
            )}
            {promo && (
              <PromotionPicker color={sideToMove(boardFen) === 'white' ? 'w' : 'b'} hindi={hindi} onPick={onPromotionPick} />
            )}
            {flash && <div className="pointer-events-none absolute inset-0 bg-rose-500/30 rounded-md" />}
            {/* Messages float over the board, so nothing above it moves. */}
            {note && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="px-4 py-2 rounded-full bg-slate-900/95 border border-slate-700 text-sm font-semibold text-slate-100 shadow-xl">{note}</span>
              </div>
            )}
          </div>
        </>
      )}

      </>)}

      {/* Answer area above the tab bar */}
      {!done && !showFilm && (
        <div className="native-dock fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 75%, rgba(15, 23, 42,0))' }}>
          <div className="pb-2 space-y-2">
            {/* Practice button question: why the answer is right (text only), after the tap. */}
            {showWhy && step.why && (
              <p className="px-1 text-sm leading-snug text-slate-200" aria-live="polite">{hindi ? step.why.hi : step.why.en}</p>
            )}
            {step.quiz?.kind === 'buttons' && (
              <div className={step.quiz.options.length >= 3
                ? 'grid grid-cols-3 max-[359px]:grid-cols-1 gap-2' // CPR: three equal buttons (stacked on very small phones)
                : 'flex gap-2'}>
                {step.quiz.options.map((opt, _i, options) => {
                  const right = opt === step.quiz!.correct;
                  const green = (quizPicked === opt) || (quizReveal && right);
                  const red = quizWrong === opt;
                  // Letter badges only when every button has one (CPR); "Move the King / Block / Capture" stays plain.
                  const letter = options.length >= 3 && options.every((o) => OPTION_LETTER[o]) ? OPTION_LETTER[opt] : undefined;
                  return (
                    <button key={opt} onClick={() => onQuizButton(opt)} disabled={solved && !green}
                      className={`native-press flex-1 ${letter ? 'min-w-0' : ''} rounded-2xl border-2 font-extrabold transition-colors ${
                        letter ? 'py-3 px-1 text-base flex flex-col max-[359px]:flex-row items-center justify-center gap-1 max-[359px]:gap-2'
                          : options.length >= 3 ? 'min-w-0 py-3 px-1.5 text-[15px] leading-tight' : 'py-4 text-lg'} ${
                        green ? 'bg-green-500 border-green-400 text-slate-950' : red ? 'bg-rose-500/30 border-rose-400 text-white native-shake' : 'bg-slate-900 border-slate-700 text-white disabled:opacity-40'}`}>
                      {letter && (
                        <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-sm font-black ${
                          green ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-400 text-slate-950'}`}>
                          {green ? <CheckCircle2 className="w-5 h-5" /> : letter}
                        </span>
                      )}
                      {!letter && green && <CheckCircle2 className="inline w-5 h-5 mr-1 -mt-1" />}
                      {letter ? <span className="truncate max-w-full">{buttonLabel(opt, hindi)}</span> : buttonLabel(opt, hindi)}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex gap-2">
              {isMoveStep(step) && !solved && (
                <button onClick={hintButton} disabled={busy || hintLit || rung >= 3}
                  className="native-press px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center gap-1.5 disabled:opacity-40">
                  <Lightbulb className="w-4 h-4 text-green-400" /> Hint
                </button>
              )}
              {!showNext && listening && step.type === 'learn' && (
                // Same height as the Next button, so nothing moves when it appears.
                <div className="flex-1 min-h-[52px] flex items-center justify-center gap-1.5 text-sm text-slate-400" aria-live="polite">
                  <Volume2 className="w-4 h-4 text-amber-300/80 animate-pulse" />
                  {hindi ? `${ANIMAL_NAME_HI[teacher]} की बात सुनिए…` : `Listen to ${ANIMAL_NAME[teacher]}…`}
                </div>
              )}
              {showNext && (
                <button onClick={next} className="native-press flex-1 py-3.5 rounded-2xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-1">
                  {idx < steps.length - 1 ? 'Next' : 'Finish'} <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Lesson result. "Continue" always goes back to the Learn path, which shows the lesson cleared, grows the gold
 *  road to the next lesson and moves the START bubble there (LearnScreen). */
function EndCard({ stars, popped, xp, xpLater, signedIn, practice, onBack }: {
  stars: number; popped: number; xp: number; xpLater: boolean; signedIn: boolean; practice?: { score: number; total: number }; onBack: () => void;
}) {
  // The XP counts up with the stars: +10 per star popped so far.
  const shownXp = Math.round(xp * Math.min(1, popped / Math.max(1, stars)));
  return (
    <div className="relative mx-4 mt-5 overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-emerald-500/20 to-slate-900 border border-emerald-400/30 text-center">
      <Confetti />
      <div className="flex justify-center gap-1">
        {[1, 2, 3].map((n) => {
          const lit = n <= stars && n <= popped;
          return (
            <span key={`${n}-${lit}`} className={`relative inline-flex ${lit ? 'lesson-star-pop' : ''}`}>
              <Star className={`w-12 h-12 ${lit ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`} />
              {lit && <span className="lesson-star-sparkle" />}
            </span>
          );
        })}
      </div>
      {practice ? (<>
        <p className="mt-2 text-2xl font-extrabold text-white">Practice cleared! {practice.score} / {practice.total}</p>
        <p className="mt-1 text-sm text-slate-400">
          {stars === 3 ? 'Perfect: every puzzle solved!' : 'Well done! Play again and solve more for more stars.'}
        </p>
      </>) : (<>
        <p className="mt-2 text-2xl font-extrabold text-white">Lesson complete!</p>
        <p className="mt-1 text-sm text-slate-400">
          {stars === 3 ? 'Perfect: no hints needed!' : stars === 2 ? 'Great! Play again without hints for 3 stars.' : 'Well done! Play again to earn more stars.'}
        </p>
      </>)}
      {signedIn ? (
        <p className="mt-3 text-sm font-semibold text-emerald-300">
          {xp > 0 ? (xpLater ? 'XP will be added later' : `+${shownXp} XP`) : 'No new XP (you already had these stars).'}
        </p>
      ) : (
        <p className="mt-3 text-sm text-slate-500">Sign in to earn XP for your stars.</p>
      )}
      <button onClick={onBack} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
        Continue <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

/** Practice below the pass mark: the score, what is needed, and Try again (the same puzzles) or Back. */
function PracticeRetryCard({ score, total, pass, hindi, onRetry, onBack }: {
  score: number; total: number; pass: number; hindi: boolean; onRetry: () => void; onBack: () => void;
}) {
  return (
    <div className="relative mx-4 mt-5 overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 text-center">
      <p className="text-4xl font-black text-white">{score} / {total}</p>
      <p className="mt-2 text-base font-bold text-amber-300">
        {hindi ? `आगे बढ़ने के लिए ${pass} चाहिए` : `You need ${pass} to go on`}
      </p>
      <button onClick={onRetry} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2">
        <RotateCcw className="w-4 h-4" /> {hindi ? 'फिर से कोशिश करें' : 'Try again'}
      </button>
      <button onClick={onBack} className="native-press mt-2 w-full py-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold">
        {hindi ? 'वापस' : 'Back'}
      </button>
    </div>
  );
}

const CONFETTI_COLORS = ['#22c55e', '#facc15', '#f97316', '#38bdf8', '#f43f5e', '#ffffff'];

/** Small CSS confetti burst (same as Rewards). */
function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="native-confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 7) * 0.08}s`,
            animationDuration: `${1.4 + (i % 5) * 0.25}s`,
            transform: `rotate(${i * 29}deg)`,
          }}
        />
      ))}
    </div>
  );
}

/** The promotion picker over the board: Queen first, big tap targets. Tapping outside cancels (the Pawn goes back). */
function PromotionPicker({ color, hindi, onPick }: { color: 'w' | 'b'; hindi: boolean; onPick: (piece: string | null) => void }) {
  return (
    <div className="absolute left-0 top-0 w-full aspect-square z-20 flex items-center justify-center bg-slate-950/60 rounded-md" onClick={() => onPick(null)}>
      <div className="rounded-2xl bg-slate-900 border border-amber-400/40 p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <p className="text-center text-sm font-bold text-amber-300 mb-2">{hindi ? 'Pawn क्या बनेगा?' : 'Your Pawn becomes...'}</p>
        <div className="grid grid-cols-4 gap-2">
          {PROMO_PIECES.map((x, i) => (
            <button key={x.p} type="button" onClick={() => onPick(x.p)} aria-label={hindi ? x.hi : x.name}
              className={`native-press w-16 h-16 max-[359px]:w-14 max-[359px]:h-14 rounded-xl flex items-center justify-center border-2 ${
                i === 0 ? 'bg-amber-400/20 border-amber-400' : 'bg-slate-800 border-slate-600'}`}>
              <img src={PIECE_IMG(color, x.p)} alt="" className="w-12 h-12 max-[359px]:w-10 max-[359px]:h-10" draggable={false} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Small animations over a learn step's board (no words, only numbers). */
function StepOverlay({ kind, rep }: { kind: 'repetition' | 'fiftyMoves' | 'handshake'; rep: number; key?: React.Key }) {
  if (kind === 'repetition') {
    return (
      <div className="pointer-events-none absolute top-2 right-2 z-10">
        <span key={rep} className={`lesson-pop min-w-[44px] h-11 px-2 rounded-full flex items-center justify-center text-xl font-black shadow-xl border-2 ${
          rep >= 3 ? 'bg-amber-400 text-slate-950 border-amber-200' : 'bg-slate-900/95 text-amber-300 border-amber-400/60'}`}>
          {rep >= 3 ? '×3' : rep}
        </span>
      </div>
    );
  }
  if (kind === 'fiftyMoves') return <FiftyMoves />;
  return (
    <div className="pointer-events-none absolute left-0 top-0 w-full aspect-square z-10 flex items-center justify-center">
      <div className="relative w-40 h-24 flex items-center justify-center">
        <Hand className="lesson-hand-l absolute w-12 h-12 text-amber-200" strokeWidth={2} />
        <Hand className="lesson-hand-r absolute w-12 h-12 text-amber-200" strokeWidth={2} />
        <div className="lesson-shake absolute flex flex-col items-center gap-1">
          <span className="w-16 h-16 rounded-full bg-slate-900/95 border-2 border-amber-400 flex items-center justify-center shadow-xl">
            <Handshake className="w-9 h-9 text-amber-300" />
          </span>
          <span className="px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-base font-black shadow-xl">½ – ½</span>
        </div>
      </div>
    </div>
  );
}

/** Overlay 'fiftyMoves': a counter 0 -> 50 in about 2.5 s, with a crossed-out Pawn and capture sign. */
function FiftyMoves() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const v = Math.min(50, Math.round(((t - t0 - 600) / 2500) * 50));
      setN(Math.max(0, v));
      if (v < 50) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const crossed = (child: React.ReactNode) => (
    <span className="relative w-8 h-8 flex items-center justify-center">
      {child}
      <span className="absolute w-9 h-[3px] bg-rose-500 rotate-45 rounded-full" />
    </span>
  );
  return (
    <div className="pointer-events-none absolute left-0 top-0 w-full aspect-square z-10 flex items-center justify-center">
      <div className="rounded-3xl bg-slate-900/90 border-2 border-amber-400/60 px-5 py-3 flex flex-col items-center shadow-2xl">
        <span className={`text-5xl font-black tabular-nums ${n >= 50 ? 'text-amber-300' : 'text-white'}`}>{n}</span>
        <span className="mt-1 flex items-center gap-3">
          {crossed(<img src={PIECE_IMG('w', 'p')} alt="" className="w-7 h-7" />)}
          {crossed(<Swords className="w-6 h-6 text-slate-200" />)}
        </span>
      </div>
    </div>
  );
}
