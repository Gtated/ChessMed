import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Chess, type Square } from 'chess.js';
import { X, Lightbulb, ChevronRight, Star, ExternalLink, CheckCircle2 } from 'lucide-react';
import ChessBoard, { type BoardShape } from '../../components/ChessBoard';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { updateUserProfile, addActivityLog } from '../../lib/chessFirebase';
import { haptics } from '../../lib/haptics';
import { useLiveProfile } from '../gameUi';
import AnimalFace from '../AnimalFace';
import AnimalMuteButton from '../AnimalMuteButton';
import { getVoiceLevel, playLessonLine, stopAllVoices, useGuideSubtitle } from '../guideVoice';
import { registerBackInterceptor } from '../backButton';
import { LESSONS, LESSON_LINES, type BoardHint, type Lesson, type LessonStep } from '../lessonData';
import { COURSE, lessonProgress, readLessonProgress, saveLessonProgress } from '../course';
import '../arena.css';

/**
 * App-only: a Learn lesson (route /learn/:lessonId), e.g. Check and Checkmate taught by Lion.
 * Lesson lines, positions and answers come from lessonData.ts exactly as the owner approved them.
 *  - Step types: learn (Lion explains, maybe plays a demo move), try / real / boss (play a move in `answers`;
 *    boss findAll = find every answer), quiz (buttons, or tap the piece).
 *  - Hint ladder on every answered step: 1st mistake = hint1, 2nd = lit-up board (hint2), 3rd = Lion shows it.
 *    The Hint button climbs the same ladder without counting a mistake.
 *  - Stars: 3 = no hint and nothing shown, 2 = hints but nothing shown, 1 = an answer was shown.
 *  - XP: same rule as Chess Basics (+10 XP per star, first finish or more stars than before, signed-in only).
 *  - Progress on the phone: localStorage 'cm_lesson_progress' (course.ts). Leaving keeps the step.
 */
export default function LessonScreen() {
  const { lessonId = '' } = useParams();
  const lesson = LESSONS[lessonId];
  if (!lesson) return <Navigate to="/learn" replace />;
  return <LessonPlayer key={lesson.id} lesson={lesson} />;
}

/** Small tone player (same as Chess Basics). */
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
const soundCorrect = () => { tone(660, 0.1); window.setTimeout(() => tone(880, 0.18), 90); };
const soundWrong = () => tone(180, 0.18, 0.05);

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const sideToMove = (fen: string): 'white' | 'black' => (fen.split(' ')[1] === 'b' ? 'black' : 'white');
const isMoveStep = (s: LessonStep) => s.type === 'try' || s.type === 'real' || s.type === 'boss';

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

/** The next built lesson after this one in the course (for "Next lesson"). */
function nextLessonRoute(id: string): string | null {
  const all = COURSE.filter((l) => !l.comingSoon).flatMap((l) => l.lessons);
  const i = all.findIndex((l) => l.id === id);
  for (let k = i + 1; k < all.length && i >= 0; k++) {
    const p = lessonProgress(all[k]);
    if (p) return p.continueTo;
  }
  return null;
}

// `key` is listed because this project's React types don't add it to function components automatically.
function LessonPlayer({ lesson }: { lesson: Lesson; key?: React.Key }) {
  const navigate = useNavigate();
  const { user } = usePlayAuth();
  const { profileRef, remember } = useLiveProfile();
  const steps = lesson.steps;
  const teacher = lesson.teacher;

  // Where to start: the saved step, or step 1 for a new or finished (replayed) lesson.
  const initial = useMemo(() => {
    const saved = readLessonProgress()[lesson.id];
    if (saved && !saved.finished) {
      return { idx: Math.min(Math.max(0, saved.step || 0), steps.length - 1), usedHint: !!saved.usedHint, shown: !!saved.shown };
    }
    return { idx: 0, usedHint: false, shown: false };
  }, [lesson.id, steps.length]);

  const [idx, setIdx] = useState(initial.idx);
  const step = steps[idx];
  const usedHintRef = useRef(initial.usedHint);
  const shownRef = useRef(initial.shown);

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
  const [canNext, setCanNext] = useState(false);
  const [quizPicked, setQuizPicked] = useState<string | null>(null);
  const [quizWrong, setQuizWrong] = useState<string | null>(null);
  const [quizReveal, setQuizReveal] = useState(false);
  const [done, setDone] = useState<{ stars: number; xp: number | null } | null>(null);
  const finishingRef = useRef(false);
  const tokenRef = useRef(0); // bumps on every step change, so old timers / voice lines know to stop
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    const my = tokenRef.current;
    timers.current.push(window.setTimeout(() => { if (my === tokenRef.current) fn(); }, ms));
  };

  const chess = useMemo(() => new Chess(boardFen), [boardFen]);
  const orientation = isMoveStep(step) ? sideToMove(step.fen) : 'white';

  const persist = (stepIdx: number) => {
    const prev = readLessonProgress()[lesson.id];
    saveLessonProgress(lesson.id, {
      step: stepIdx, finished: !!prev?.finished, stars: prev?.stars || 0,
      usedHint: usedHintRef.current, shown: shownRef.current,
    });
  };

  // Android back / leaving the screen.
  useEffect(() => registerBackInterceptor(() => { navigate('/learn'); return true; }), [navigate]);
  useEffect(() => () => { tokenRef.current++; stopAllVoices(); }, []);

  // New step: reset everything, then Lion says the line (and a learn step plays its demo move after).
  useEffect(() => {
    if (done) return;
    const my = ++tokenRef.current;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setBoardFen(step.fen); setBoardKey((k) => k + 1);
    setShapes(step.type === 'learn' ? hintShapes(step.hint2) : []);
    setRung(0); rungRef.current = 0;
    setSolved(false); setBusy(false); setFlash(false); setFound([]); setNote(null); setCanNext(false);
    setQuizPicked(null); setQuizWrong(null); setQuizReveal(false);
    persist(idx);
    if (step.type === 'learn') later(() => setCanNext(true), 1500);
    later(async () => {
      await playLessonLine(step.id, teacher, step.say);
      if (my !== tokenRef.current || step.type !== 'learn' || !step.demo) return;
      later(() => {
        const m = playSan(step.fen, step.demo!);
        if (!m) return;
        tone(330, 0.08);
        setBoardFen(m.fen);
        setShapes((s) => [...s, { orig: m.from, dest: m.to, brush: 'green' }]);
      }, 500);
    }, 450);
    return () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetBoard = () => { setBoardFen(step.fen); setBoardKey((k) => k + 1); setBusy(false); };

  const say = (line: { id: string; text: string }) => { playLessonLine(line.id, teacher, line.text); };

  const correct = () => {
    setSolved(true); setBusy(false);
    soundCorrect(); haptics.light();
    say(pick(LESSON_LINES.correct));
  };

  /** Lion shows the answer (third rung). */
  const reveal = () => {
    shownRef.current = true; persist(idx);
    setSolved(true);
    say(LESSON_LINES.show[0]);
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
    if (r === 1) { if (step.hint1) playLessonLine(`${step.id}-h1`, teacher, step.hint1); }
    else if (r === 2) { setShapes(hintShapes(step.hint2)); say(LESSON_LINES.hint2[0]); }
    else reveal();
  };

  const wrongMove = () => {
    soundWrong(); haptics.error();
    setFlash(true); setBusy(true);
    later(() => { setFlash(false); resetBoard(); climb(); }, 500);
  };

  const onMove = (from: Square, to: Square) => {
    if (!isMoveStep(step) || solved || busy) return;
    let san: string | null = null;
    let fen = boardFen;
    try {
      const c = new Chess(boardFen);
      const m = c.move({ from, to, promotion: 'q' });
      if (m) { san = m.san; fen = c.fen(); }
    } catch { /* not legal */ }
    if (!san) { resetBoard(); return; }
    setBoardFen(fen);
    const answers = step.answers || [];
    if (!answers.includes(san)) { wrongMove(); return; }
    if (!step.findAll) { correct(); return; }
    if (found.includes(san)) {
      setNote('Already found'); setBusy(true);
      later(() => { setNote(null); resetBoard(); }, 1000);
      return;
    }
    const nf = [...found, san];
    setFound(nf);
    if (nf.length >= answers.length) { correct(); return; }
    soundCorrect(); haptics.light();
    say(LESSON_LINES.foundOne[0]);
    setBusy(true);
    later(resetBoard, 1000);
  };

  const onQuizButton = (opt: string) => {
    if (step.quiz?.kind !== 'buttons' || solved || busy) return;
    if (opt === step.quiz.correct) { setQuizPicked(opt); correct(); return; }
    soundWrong(); haptics.error();
    setQuizWrong(opt); setBusy(true);
    later(() => { setQuizWrong(null); setBusy(false); climb(); }, 500);
  };

  const onSquareTap = (sq: string) => {
    if (step.quiz?.kind !== 'tapPiece' || solved || busy) return;
    if (!new Chess(step.fen).get(sq as Square)) return; // empty square: nothing
    if (sq === step.quiz.correct) {
      setShapes((s) => [...s, { orig: sq, brush: 'green' }]);
      correct();
      return;
    }
    soundWrong(); haptics.error();
    setFlash(true); setBusy(true);
    later(() => { setFlash(false); setBusy(false); climb(); }, 500);
  };

  const finish = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    tokenRef.current++;
    const stars = shownRef.current ? 1 : usedHintRef.current ? 2 : 3;
    const prev = readLessonProgress()[lesson.id];
    saveLessonProgress(lesson.id, { step: 0, finished: true, stars: Math.max(prev?.stars || 0, stars) });
    const earns = !!user && (!prev?.finished || stars > (prev?.stars || 0));
    setDone({ stars, xp: earns ? null : 0 });
    soundCorrect(); haptics.success();
    window.setTimeout(() => playLessonLine(lesson.doneLine.id, teacher, lesson.doneLine.text), 400);
    const profile = profileRef.current;
    if (!earns || !user || !profile) return;
    try {
      const bonus = stars * 10;
      await addActivityLog({
        userId: user.uid, type: 'quiz_daily', title: `Finished the ${lesson.title} lesson! 🦁`,
        description: `Earned ${stars} ⭐ in the ${lesson.title} lesson`, points: bonus, timestamp: new Date(),
      });
      const points = (profile.points || 0) + bonus;
      await updateUserProfile(user.uid, { points });
      remember({ ...profile, points });
      setDone({ stars, xp: bonus });
    } catch (e) {
      console.error('Lesson XP not saved:', e);
      setDone({ stars, xp: 0 });
    }
  };

  const next = () => {
    haptics.light();
    stopAllVoices();
    if (idx < steps.length - 1) setIdx(idx + 1);
    else finish();
  };

  const replayLine = () => { haptics.selection(); playLessonLine(step.id, teacher, step.say); };

  // Lion's bubble: the lesson line playing now, otherwise this step's line (also when muted).
  const live = useGuideSubtitle();
  const liveLine = live && live.id.startsWith('lesson:') ? live : null;
  const bubbleText = done ? lesson.doneLine.text : liveLine ? liveLine.text : step.say;

  const progressPct = done ? 100 : (idx / steps.length) * 100;
  const movable = isMoveStep(step) && !solved && !busy && !done;
  const showNext = step.type === 'learn' ? canNext : solved;

  return (
    <div className="pb-44">
      {/* Header */}
      <header className="flex items-center gap-2 px-2 pt-2 pb-2">
        <button onClick={() => { haptics.light(); navigate('/learn'); }} aria-label="Close lesson" className="native-press w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-slate-200">
          <X className="w-6 h-6" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-white leading-tight truncate">{lesson.title}</h1>
          <p className="text-xs text-slate-400">{done ? 'Lesson complete' : `Step ${idx + 1} of ${steps.length}`}</p>
          <div className="mt-1 h-1 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-300 transition-all duration-500" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
        <AnimalMuteButton />
      </header>

      {/* Lion + speech bubble */}
      <div className="mx-4 mt-1 flex items-start gap-2">
        <button onClick={done ? undefined : replayLine} aria-label="Hear it again" className="native-press shrink-0 -ml-1">
          <AnimalFace animal={teacher} getLevel={getVoiceLevel} size={64} />
        </button>
        <div className="relative flex-1 min-w-0 rounded-2xl rounded-tl-md bg-slate-900/90 border border-amber-400/30 px-3 py-2">
          <p className={`text-sm leading-snug ${liveLine ? 'text-white' : 'text-slate-300'}`}>{bubbleText}</p>
        </div>
      </div>

      {done ? (
        <EndCard
          stars={done.stars} xp={done.xp} signedIn={!!user}
          nextRoute={nextLessonRoute(lesson.id)}
          onNext={(r) => { haptics.light(); stopAllVoices(); navigate(r, { replace: true }); }}
          onBack={() => { haptics.light(); navigate('/learn'); }}
        />
      ) : (
        <>
          {/* Task line */}
          {(step.task || isMoveStep(step)) && (
            <div className="mx-4 mt-3 flex items-baseline justify-between gap-2">
              {step.task && <p className="font-bold text-white">{step.task}</p>}
              {isMoveStep(step) && <p className="shrink-0 text-xs font-semibold text-slate-400">{sideToMove(step.fen) === 'white' ? 'White' : 'Black'} to move</p>}
            </div>
          )}
          {rung >= 1 && step.hint1 && (
            <p className="mx-4 mt-2 flex items-start gap-2 rounded-xl p-2.5 bg-green-500/10 border border-green-500/25 text-sm text-green-200">
              <Lightbulb className="w-4 h-4 mt-0.5 shrink-0 text-green-400" /> {step.hint1}
            </p>
          )}
          {step.findAll && (
            <p className="mx-4 mt-2 text-sm font-semibold text-amber-300">
              {found.length} of {(step.answers || []).length} found
              {note && <span className="ml-2 text-slate-400 font-normal">· {note}</span>}
            </p>
          )}

          {/* Board */}
          <div className="relative mt-3 native-board-fit">
            <ChessBoard
              key={`${step.id}-${boardKey}`}
              chess={chess}
              orientation={orientation}
              onMove={onMove}
              interactive={movable}
              shapes={shapes}
              onSquareTap={onSquareTap}
            />
            {flash && <div className="pointer-events-none absolute inset-0 bg-rose-500/30 rounded-md" />}
          </div>

          {(step.type === 'real' || step.type === 'boss') && step.lichessId && (
            <button
              onClick={() => window.open(`https://lichess.org/training/${step.lichessId}`, '_blank')}
              className="native-press mx-4 mt-2 inline-flex items-center gap-1 text-xs text-slate-400 underline underline-offset-2"
            >
              Real game from Lichess <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </>
      )}

      {/* Answer area above the tab bar */}
      {!done && (
        <div className="native-dock fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 75%, rgba(15, 23, 42,0))' }}>
          <div className="pb-2 space-y-2">
            {step.quiz?.kind === 'buttons' && (
              <div className="flex gap-2">
                {step.quiz.options.map((opt) => {
                  const right = opt === step.quiz!.correct;
                  const green = (quizPicked === opt) || (quizReveal && right);
                  const red = quizWrong === opt;
                  return (
                    <button key={opt} onClick={() => onQuizButton(opt)} disabled={solved && !green}
                      className={`native-press flex-1 py-4 rounded-2xl border-2 text-lg font-extrabold transition-colors ${
                        green ? 'bg-green-500 border-green-400 text-slate-950' : red ? 'bg-rose-500/30 border-rose-400 text-white native-shake' : 'bg-slate-900 border-slate-700 text-white disabled:opacity-40'}`}>
                      {green && <CheckCircle2 className="inline w-5 h-5 mr-1 -mt-1" />}{opt}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex gap-2">
              {isMoveStep(step) && !solved && (
                <button onClick={() => { haptics.selection(); climb(); }} disabled={busy || rung >= 3}
                  className="native-press px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center gap-1.5 disabled:opacity-40">
                  <Lightbulb className="w-4 h-4 text-green-400" /> Hint
                </button>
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

function EndCard({ stars, xp, signedIn, nextRoute, onNext, onBack }: {
  stars: number; xp: number | null; signedIn: boolean; nextRoute: string | null;
  onNext: (route: string) => void; onBack: () => void;
}) {
  return (
    <div className="relative mx-4 mt-5 overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-emerald-500/20 to-slate-900 border border-emerald-400/30 text-center">
      <Confetti />
      <div className="flex justify-center gap-1">
        {[1, 2, 3].map((n) => <Star key={n} className={`w-12 h-12 ${n <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'}`} />)}
      </div>
      <p className="mt-2 text-2xl font-extrabold text-white">Lesson complete!</p>
      <p className="mt-1 text-sm text-slate-400">
        {stars === 3 ? 'Perfect: no hints needed!' : stars === 2 ? 'Great! Play again without hints for 3 stars.' : 'Well done! Play again to earn more stars.'}
      </p>
      {signedIn ? (
        <p className="mt-3 text-sm font-semibold text-emerald-300">
          {xp === null ? 'Saving XP…' : xp > 0 ? `+${xp} XP` : 'No new XP (you already had these stars).'}
        </p>
      ) : (
        <p className="mt-3 text-sm text-slate-500">Sign in to earn XP for your stars.</p>
      )}
      {nextRoute && (
        <button onClick={() => onNext(nextRoute)} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
          Next lesson <ChevronRight className="w-4 h-4" />
        </button>
      )}
      <button onClick={onBack} className={`native-press ${nextRoute ? 'mt-2' : 'mt-5'} w-full py-3 rounded-xl ${nextRoute ? 'text-slate-300' : 'bg-green-500 text-slate-950'} font-bold`}>
        Back to Learn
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
