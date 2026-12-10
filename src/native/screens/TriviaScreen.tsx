import { useGuideIntro } from '../botVoice';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Brain, Lock, ChevronRight, CheckCircle2, XCircle, Flame, Timer, X, Play } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { submitTriviaGameResult } from '../../lib/chessFirebase';
import { TRIVIA_QUESTIONS, DIFFICULTY_LEVELS, TriviaQuestion } from '../../data/triviaQuestions';
import { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { haptics } from '../../lib/haptics';
import { withStreakCounted } from '../streakActivity';
import { registerBackInterceptor } from '../backButton';
import { GameHeader, SignInCard, BottomSheet, FeeRules, NotEnoughXpCard, useLiveProfile } from '../gameUi';
import '../arena.css';
import { useStreakCalm } from '../streakCelebrationQueue';

/**
 * App version of Chess Trivia. Question picking (15 per round), 25 s timer, scoring (level points + speed bonus
 * + streak bonus, -10 per wrong/timeout, floor -40), the -40 round cost taken from the result, level locks and
 * submitTriviaGameResult are the SAME as the website's TriviaGameSection. The 100 XP entry is paid per round,
 * like the website's fee popup. Mirror logic fixes in both files.
 */
const FEE = GAME_XP_FEES.trivia.entryFee;
const SECONDS = 25;
const ROUND = 15;
const CATEGORIES = ['All', 'World Champions', 'Chess History', 'Openings', 'Famous Games', 'Modern Chess', 'Indian Chess', 'Chess Culture'];
const LETTERS = ['A', 'B', 'C', 'D'];

function playSfx(ok: boolean) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = ok ? 'sine' : 'sawtooth';
    o.frequency.setValueAtTime(ok ? 659 : 140, ctx.currentTime);
    if (ok) o.frequency.setValueAtTime(784, ctx.currentTime + 0.08);
    g.gain.setValueAtTime(0.1, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.3);
  } catch { /* audio blocked */ }
}

type Phase = 'lobby' | 'playing' | 'score';

export default function TriviaScreen() {
  useGuideIntro('trivia-01'); // first visit: the animal guide explains this screen
  const navigate = useNavigate();
  const { user, userProfile, loading: authLoading } = usePlayAuth();
  const { profileRef, payFee, remember } = useLiveProfile();

  const [category, setCategory] = useState('All');
  const [level, setLevel] = useState(DIFFICULTY_LEVELS[0].id);
  const [phase, setPhase] = useState<Phase>('lobby');
  // Daily streak celebration: may show after the score screen.
  useStreakCalm(phase === 'score');
  const [questions, setQuestions] = useState<TriviaQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS);
  const [picked, setPicked] = useState<number | null>(null); // -1 = timed out
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [lastGain, setLastGain] = useState<number | null>(null);
  const [paying, setPaying] = useState(false);
  const [feeError, setFeeError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const pointsRef = useRef(0);
  useEffect(() => { pointsRef.current = points; }, [points]);

  const answered = picked !== null;
  const q = questions[idx];
  const levelObj = DIFFICULTY_LEVELS.find((d) => d.id === level) || DIFFICULTY_LEVELS[0];
  const balance = userProfile?.points ?? 0;

  // Full screen during a round; back asks before quitting.
  useEffect(() => {
    document.documentElement.classList.toggle('arena-live', phase === 'playing');
    return () => document.documentElement.classList.remove('arena-live');
  }, [phase]);
  useEffect(() => {
    if (phase !== 'playing') return;
    return registerBackInterceptor(() => { setConfirmQuit(true); return true; });
  }, [phase]);

  // Countdown (same as the website: timeout = wrong answer).
  useEffect(() => {
    if (phase !== 'playing' || answered) return;
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          playSfx(false); haptics.error();
          setPicked(-1); setStreak(0); setLastGain(-10);
          setPoints((p) => Math.max(-40, p - 10));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, idx, answered]);

  // Same question picking as TriviaGameSection.startTriviaQuiz.
  const buildRound = (diffId: string) => {
    const pool = TRIVIA_QUESTIONS.filter((x) => x.difficulty === diffId);
    const shuffle = <T,>(a: T[]) => [...a].sort(() => 0.5 - Math.random());
    const list = category === 'All'
      ? shuffle(pool)
      : [...shuffle(pool.filter((x) => x.category === category)), ...shuffle(pool.filter((x) => x.category !== category))];
    return list.slice(0, ROUND);
  };

  const start = async () => {
    if (paying) return;
    setPaying(true); setFeeError(null);
    const r = await payFee(FEE, 'Chess Trivia');
    setPaying(false);
    if (r === 'low') { haptics.error(); setFeeError(`You need ${FEE} XP to play a round.`); return; }
    if (r === 'error') { setFeeError('Could not start. Check your connection and try again.'); return; }
    haptics.medium();
    setQuestions(buildRound(level));
    setIdx(0); setTimeLeft(SECONDS); setPicked(null); setStreak(0); setMaxStreak(0);
    setPoints(0); pointsRef.current = 0; setCorrect(0); setLastGain(null);
    setPhase('playing');
  };

  const choose = (i: number) => {
    if (answered || !q) return;
    setPicked(i);
    if (i === q.correctAnswerIndex) {
      playSfx(true); haptics.success();
      const s = streak + 1;
      setStreak(s); setMaxStreak((m) => Math.max(m, s));
      setCorrect((c) => c + 1);
      const speed = timeLeft >= 15 ? Math.round((timeLeft - 15) * 2) : 0;
      const streakBonus = s >= 2 ? Math.round(s * 5) : 0;
      const gain = levelObj.points + speed + streakBonus;
      setLastGain(gain);
      setPoints((p) => p + gain);
    } else {
      playSfx(false); haptics.error();
      setStreak(0); setLastGain(-10);
      setPoints((p) => Math.max(-40, p - 10));
    }
  };

  const finish = async (played: number) => {
    setPhase('score'); setConfirmQuit(false);
    const profile = profileRef.current;
    if (!user || !profile) return;
    setSaving(true);
    try {
      const r = await submitTriviaGameResult(user.uid, await withStreakCounted(user.uid, profile), pointsRef.current - 40, played, correct, maxStreak, levelObj.label);
      remember(r.updatedProfile);
    } catch (e) {
      console.error('Trivia result not saved:', e);
    } finally {
      setSaving(false);
    }
  };

  const next = () => {
    haptics.light();
    if (idx + 1 < questions.length) { setIdx(idx + 1); setTimeLeft(SECONDS); setPicked(null); setLastGain(null); }
    else finish(questions.length);
  };

  /* ------------------------------------------------------------------ LOBBY */
  if (phase === 'lobby') {
    return (
      <div className="pb-36">
        <GameHeader title="Chess Trivia" subtitle={`${ROUND} questions · ${SECONDS} s each`} guide={['trivia-01']} />
        {authLoading ? null : !user ? (
          <SignInCard game="Chess Trivia" blurb="Answer 15 chess history questions. Fast answers and streaks earn bonus XP." />
        ) : userProfile && balance < FEE ? (
          <NotEnoughXpCard fee={FEE} points={balance} />
        ) : (
          <>
            <h2 className="px-4 mb-2 text-sm font-semibold text-slate-300">Topic</h2>
            <div className="arena-scroll flex gap-2 overflow-x-auto px-4 pb-1">
              {CATEGORIES.map((c) => (
                <button key={c} onClick={() => { haptics.selection(); setCategory(c); }}
                  className={`native-press shrink-0 px-4 py-2 rounded-full text-sm font-semibold border ${category === c ? 'bg-cyan-400 text-slate-950 border-cyan-400' : 'bg-slate-900/70 border-slate-800 text-slate-300'}`}>
                  {c === 'All' ? 'All topics' : c}
                </button>
              ))}
            </div>

            <h2 className="px-4 mt-5 mb-2 text-sm font-semibold text-slate-300">Level</h2>
            <ul className="px-4 space-y-2">
              {DIFFICULTY_LEVELS.map((d) => {
                const unlocked = balance >= d.minPointsRequired;
                const active = level === d.id;
                return (
                  <li key={d.id}>
                    <button disabled={!unlocked} onClick={() => { haptics.selection(); setLevel(d.id); }}
                      className={`native-press w-full flex items-center gap-3 rounded-2xl p-3.5 border text-left ${active && unlocked ? 'bg-cyan-400/10 border-cyan-400/60' : 'bg-slate-900/70 border-slate-800'} disabled:opacity-50`}>
                      <span className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${active && unlocked ? 'border-cyan-400' : 'border-slate-600'}`}>
                        {active && unlocked && <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold text-white">{d.label}</span>
                        <span className="block text-xs text-slate-400 truncate">{d.text}</span>
                      </span>
                      {unlocked
                        ? <span className="text-sm font-bold text-emerald-300">+{d.points}/Q</span>
                        : <span className="flex items-center gap-1 text-xs text-slate-400"><Lock className="w-3.5 h-3.5" /> {d.minPointsRequired.toLocaleString()} XP</span>}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mx-4 mt-5">
              <FeeRules rows={[
                { label: 'Entry fee (per round)', value: `${FEE} XP`, tone: 'text-slate-100' },
                { label: 'Correct answer', value: `+${levelObj.points} XP + bonuses`, tone: 'text-emerald-300' },
                { label: 'Fast answer (in 10 s)', value: 'up to +20 XP', tone: 'text-emerald-300' },
                { label: 'Wrong or too slow', value: '-10 XP', tone: 'text-rose-300' },
              ]} />
              <p className="mt-2 text-xs text-slate-500">40 XP is taken from each round’s score. A round can win up to +150 XP. You have {balance.toLocaleString()} XP.</p>
              {feeError && <p className="mt-2 text-sm text-rose-300">{feeError}</p>}
            </div>

            <div className="native-dock fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 75%, rgba(15, 23, 42,0))' }}>
              <button onClick={start} disabled={paying} className="native-press mb-2 w-full py-4 rounded-2xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2 disabled:opacity-60">
                <Play className="w-4 h-4 fill-slate-950" /> {paying ? 'Starting…' : `Play ${levelObj.label} · ${FEE} XP`}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  /* --------------------------------------------------------------- PLAYING */
  if (phase === 'playing' && q) {
    const low = timeLeft <= 5 && !answered;
    return (
      <div className="flex flex-col min-h-[calc(100dvh-var(--sat,0px)-var(--sab,0px))] px-4">
        <div className="flex items-center gap-3 pt-3 pb-2">
          <button aria-label="Quit round" onClick={() => { haptics.light(); setConfirmQuit(true); }} className="native-press w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300">
            <X className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-cyan-400 transition-all" style={{ width: `${((idx + (answered ? 1 : 0)) / questions.length) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-400">Question {idx + 1} of {questions.length}</p>
          </div>
          <span className={`flex items-center gap-1 px-3 py-1.5 rounded-xl font-mono text-lg font-bold ${low ? 'bg-rose-950 text-rose-300' : 'bg-slate-900 text-white'}`}>
            <Timer className="w-4 h-4" /> {timeLeft}
          </span>
        </div>

        <div className="flex items-center justify-between text-sm py-1">
          <span className="px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">{q.category}</span>
          <span className="flex items-center gap-3">
            <span className={`flex items-center gap-1 ${streak >= 2 ? 'text-orange-300' : 'text-slate-500'}`}><Flame className="w-4 h-4" /> {streak}</span>
            <span className={`font-bold ${points >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{points >= 0 ? '+' : ''}{points} pts</span>
          </span>
        </div>

        <p className="mt-3 text-xl font-bold text-white leading-snug">{q.question}</p>

        <div className="mt-5 space-y-2.5">
          {q.options.map((opt, i) => {
            const isRight = i === q.correctAnswerIndex;
            const isPicked = picked === i;
            const style = !answered
              ? 'bg-slate-900/80 border-slate-700 text-slate-100'
              : isRight ? 'bg-emerald-500/15 border-emerald-400 text-emerald-100'
              : isPicked ? 'bg-rose-500/15 border-rose-400 text-rose-100'
              : 'bg-slate-900/40 border-slate-800 text-slate-500';
            return (
              <button key={i} disabled={answered} onClick={() => choose(i)} className={`native-press w-full flex items-center gap-3 rounded-2xl border p-3.5 text-left ${style}`}>
                <span className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-sm font-bold ${answered && isRight ? 'bg-emerald-400 text-slate-950' : answered && isPicked ? 'bg-rose-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  {answered && isRight ? <CheckCircle2 className="w-5 h-5" /> : answered && isPicked ? <XCircle className="w-5 h-5" /> : LETTERS[i]}
                </span>
                <span className="font-medium">{opt}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="mt-4 rounded-2xl p-3.5 bg-slate-900/80 border border-slate-800">
            <p className={`text-sm font-bold ${picked === q.correctAnswerIndex ? 'text-emerald-300' : 'text-rose-300'}`}>
              {picked === -1 ? 'Time’s up' : picked === q.correctAnswerIndex ? 'Correct' : 'Not quite'}
              {lastGain !== null && <span className="ml-2">{lastGain > 0 ? `+${lastGain}` : lastGain} pts</span>}
            </p>
            <p className="mt-1 text-sm text-slate-300 leading-relaxed">{q.explanation}</p>
          </div>
        )}

        <div className="mt-auto pt-4" style={{ paddingBottom: 'calc(12px + var(--sab, 0px))' }}>
          <button onClick={next} disabled={!answered} className="native-press w-full py-4 rounded-2xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1 disabled:opacity-30">
            {idx + 1 < questions.length ? 'Next question' : 'See results'} <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <BottomSheet open={confirmQuit} onClose={() => setConfirmQuit(false)}>
          <p className="text-lg font-bold text-white">Quit this round?</p>
          <p className="mt-1 text-sm text-slate-400">Your score so far ({points} pts, minus the 40 XP round cost) will be saved.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button onClick={() => setConfirmQuit(false)} className="native-press py-3 rounded-xl bg-slate-800 text-white font-semibold">Keep playing</button>
            <button onClick={() => finish(idx + (answered ? 1 : 0))} className="native-press py-3 rounded-xl bg-rose-600 text-white font-bold">Quit</button>
          </div>
        </BottomSheet>
      </div>
    );
  }

  /* ------------------------------------------------------------------ SCORE */
  const net = Math.max(-100, Math.min(points - 40, 150)); // same clamp as submitTriviaGameResult
  return (
    <div className="pb-6">
      <GameHeader title="Chess Trivia" subtitle={`${levelObj.label} · round finished`} />
      <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800 text-center">
        <span className="mx-auto w-14 h-14 rounded-2xl bg-cyan-400/10 text-cyan-300 flex items-center justify-center"><Brain className="w-7 h-7" /></span>
        <p className="mt-3 text-4xl font-extrabold text-white">{correct}<span className="text-slate-500 text-2xl"> / {questions.length}</span></p>
        <p className="text-sm text-slate-400">correct answers</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-950/50 border border-slate-800 py-2.5"><p className="text-lg font-extrabold text-white">{points}</p><p className="text-[11px] text-slate-500">Points</p></div>
          <div className="rounded-xl bg-slate-950/50 border border-slate-800 py-2.5"><p className="text-lg font-extrabold text-orange-300">{maxStreak}</p><p className="text-[11px] text-slate-500">Best streak</p></div>
          <div className="rounded-xl bg-slate-950/50 border border-slate-800 py-2.5"><p className={`text-lg font-extrabold ${net >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{net >= 0 ? '+' : ''}{net}</p><p className="text-[11px] text-slate-500">XP result</p></div>
        </div>
        <p className="mt-3 text-xs text-slate-500">{saving ? 'Saving…' : 'XP result = points minus the 40 XP round cost (daily XP limit applies).'}</p>
        <button onClick={() => { haptics.light(); setPhase('lobby'); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">Play again</button>
        <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">Back to games</button>
      </div>
    </div>
  );
}
