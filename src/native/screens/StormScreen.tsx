import { useGuideIntro } from '../botVoice';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chess, Square } from 'chess.js';
import { Zap, Timer, Flame, X, Volume2, VolumeX, Trophy, SkipForward, Play } from 'lucide-react';
import ChessBoard from '../../components/ChessBoard';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { markStormPuzzleSeen, ParsedLichessPuzzle } from '../../services/lichessPuzzleService';
import { appInitialStormQueue as getInitialStormQueue, appNextPuzzle as getNextLichessPuzzle } from '../stormPuzzles'; // checked library (no broken puzzles)
import { submitPuzzleStormRun } from '../../lib/chessFirebase';
import { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { puzzleAudio } from '../../lib/puzzleAudio';
import { haptics } from '../../lib/haptics';
import { registerBackInterceptor } from '../backButton';
import { GameHeader, SignInCard, BottomSheet, FeeRules, NotEnoughXpCard, useLiveProfile } from '../gameUi';
import '../arena.css';
import { useStreakCalm } from '../streakCelebrationQueue';

/**
 * App version of Puzzle Storm. Timer (3:00), strikes (3), streak time bonuses, puzzle queue and XP
 * (submitPuzzleStormRun: +10 per puzzle, +25 for a 5+ streak, +50 for a new best, max 500) are the SAME as
 * the website's PuzzleStormArena. The 200 XP entry is paid per run, like the website.
 */
const START_SECONDS = 180;
const MAX_STRIKES = 3;
const FEE = GAME_XP_FEES.storm.entryFee;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const timeBonusFor = (streak: number) => (streak === 5 ? 3 : streak === 12 ? 5 : streak === 20 ? 10 : streak > 20 && streak % 10 === 0 ? 10 : 0);

type Phase = 'lobby' | 'playing' | 'over';

export default function StormScreen() {
  useGuideIntro('storm-01'); // first visit: the animal guide explains this screen
  const navigate = useNavigate();
  const { user, userProfile, loading: authLoading } = usePlayAuth();
  const { profileRef, payFee, remember } = useLiveProfile();
  const bestKey = user ? `chessmed_storm_best_${user.uid}` : 'chessmed_storm_guest_best';

  const [phase, setPhase] = useState<Phase>('lobby');
  // Daily streak celebration: may show after the round-end screen.
  useStreakCalm(phase === 'over');
  const [timeLeft, setTimeLeft] = useState(START_SECONDS);
  const [strikes, setStrikes] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [bonus, setBonus] = useState<number | null>(null);
  const [puzzle, setPuzzle] = useState<ParsedLichessPuzzle | null>(null);
  const [chess, setChess] = useState(() => new Chess());
  const [thinking, setThinking] = useState(false);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const [muted, setMuted] = useState(puzzleAudio.getIsMuted());
  const [earned, setEarned] = useState<number | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [paying, setPaying] = useState(false);
  const [feeError, setFeeError] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);

  // Refs so timers and quick moves always see current values.
  const phaseRef = useRef<Phase>('lobby');
  const chessRef = useRef(chess);
  const puzzleRef = useRef<ParsedLichessPuzzle | null>(null);
  const stepRef = useRef(0);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const bestStreakRef = useRef(0);
  const strikesRef = useRef(0);
  const queueRef = useRef<ParsedLichessPuzzle[]>([]);
  const seenRef = useRef<Set<string>>(new Set());
  const advancingRef = useRef(false);

  useEffect(() => {
    try { setBest(parseInt(localStorage.getItem(bestKey) || localStorage.getItem('chessmed_storm_global_best') || '0', 10) || 0); } catch { /* ignore */ }
  }, [bestKey]);

  // Full screen while a run is live (tab bar hidden), back button asks first.
  useEffect(() => {
    const live = phase === 'playing';
    document.documentElement.classList.toggle('arena-live', live);
    return () => document.documentElement.classList.remove('arena-live');
  }, [phase]);
  useEffect(() => {
    if (phase !== 'playing') return;
    return registerBackInterceptor(() => { setConfirmQuit(true); return true; });
  }, [phase]);

  const setBoard = (c: Chess) => { chessRef.current = c; setChess(c); };

  const setup = useCallback((p: ParsedLichessPuzzle) => {
    advancingRef.current = false;
    markStormPuzzleSeen(p.puzzleId);
    seenRef.current.add(p.puzzleId);
    puzzleRef.current = p; setPuzzle(p);
    stepRef.current = 0;
    setBoard(new Chess(p.initialFen));
    setThinking(false);
  }, []);

  // Same background top-up as the website.
  const refill = useCallback(async (len: number, minRating?: number) => {
    if (len >= 18) return;
    try {
      const next = await getNextLichessPuzzle(minRating || 1200);
      if (!queueRef.current.some((p) => p.puzzleId === next.puzzleId)) queueRef.current = [...queueRef.current, next];
    } catch { /* built-in library covers it */ }
  }, []);

  const advance = useCallback(() => {
    let q = queueRef.current.length ? queueRef.current : getInitialStormQueue(Array.from(seenRef.current));
    if (!q.length) q = getInitialStormQueue();
    const [next, ...rest] = q;
    queueRef.current = rest;
    if (next) { setup(next); refill(rest.length, next.rating); }
  }, [setup, refill]);

  const gameOver = useCallback(async () => {
    if (phaseRef.current !== 'playing') return;
    phaseRef.current = 'over'; setPhase('over');
    setConfirmQuit(false);
    puzzleAudio.playIncorrect();
    haptics.medium();
    const final = scoreRef.current;
    let prev = 0;
    try { prev = parseInt(localStorage.getItem(bestKey) || '0', 10) || 0; } catch { /* ignore */ }
    if (final > prev) {
      setNewBest(true); setBest(final);
      try { localStorage.setItem(bestKey, String(final)); } catch { /* ignore */ }
    }
    const profile = profileRef.current;
    if (user && profile && final > 0) {
      try {
        const r = await submitPuzzleStormRun(user.uid, profile, final, bestStreakRef.current);
        setEarned(r.pointsAwarded);
        remember(r.updatedProfile);
      } catch (e) { console.warn('Storm result not saved:', e); setEarned(0); }
    } else setEarned(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, bestKey]);

  // Countdown
  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) { gameOver(); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, gameOver]);

  const startRun = () => {
    const q = getInitialStormQueue(Array.from(seenRef.current));
    seenRef.current.clear();
    if (!q.length) { setFeeError('Could not load puzzles. Please try again.'); return; }
    queueRef.current = q.slice(1);
    setup(q[0]);
    scoreRef.current = 0; streakRef.current = 0; bestStreakRef.current = 0; strikesRef.current = 0;
    setScore(0); setStreak(0); setBestStreak(0); setStrikes(0);
    setTimeLeft(START_SECONDS); setNewBest(false); setEarned(null); setBonus(null);
    phaseRef.current = 'playing'; setPhase('playing');
    puzzleAudio.playCorrect();
    refill(q.length - 1, q[0].rating);
  };

  const payAndStart = async () => {
    if (paying) return;
    setPaying(true); setFeeError(null);
    const r = await payFee(FEE, 'Puzzle Storm');
    setPaying(false);
    if (r === 'ok') { haptics.medium(); startRun(); }
    else if (r === 'low') { haptics.error(); setFeeError(`You need ${FEE} XP to start a run.`); }
    else setFeeError('Could not start. Check your connection and try again.');
  };

  const solvedOne = () => {
    advancingRef.current = true;
    scoreRef.current += 1; setScore(scoreRef.current);
    streakRef.current += 1; setStreak(streakRef.current);
    if (streakRef.current > bestStreakRef.current) { bestStreakRef.current = streakRef.current; setBestStreak(streakRef.current); }
    puzzleAudio.playCombo(streakRef.current);
    haptics.light();
    setFlash('good'); setTimeout(() => setFlash(null), 250);
    const add = timeBonusFor(streakRef.current);
    if (add > 0) {
      puzzleAudio.playTimeBonus();
      setTimeLeft((s) => s + add);
      setBonus(add); setTimeout(() => setBonus(null), 1200);
    }
    setTimeout(() => { if (phaseRef.current === 'playing') advance(); }, 120);
  };

  const strike = (skip: boolean) => {
    puzzleAudio.playStrike();
    haptics.error();
    setFlash('bad'); setTimeout(() => setFlash(null), 300);
    streakRef.current = 0; setStreak(0);
    strikesRef.current += 1; setStrikes(strikesRef.current);
    if (strikesRef.current >= MAX_STRIKES) { gameOver(); return; }
    advancingRef.current = true;
    setTimeout(() => { if (phaseRef.current === 'playing') advance(); }, skip ? 0 : 220);
  };

  // Same move checking as PuzzleStormArena.handleMove.
  const onMove = (from: Square, to: Square, promotion?: string) => {
    const p = puzzleRef.current;
    if (phaseRef.current !== 'playing' || !p || thinking || advancingRef.current) return;
    const step = stepRef.current;
    const expected = p.solution[step];
    if (!expected) return;
    let played = `${from}${to}`;
    if (promotion) played += promotion.toLowerCase();
    else {
      const piece = chessRef.current.get(from);
      if (piece && piece.type === 'p' && (to[1] === '8' || to[1] === '1')) played += 'q';
    }
    let correct = played === expected;
    if (!correct) {
      try {
        const alt = new Chess(chessRef.current.fen());
        if (alt.move({ from, to, promotion: played.length > 4 ? played[4] : undefined }) && alt.isCheckmate()) correct = true;
      } catch { /* illegal */ }
    }
    if (!correct) { strike(false); return; }

    try { chessRef.current.move({ from, to, promotion: played.length > 4 ? played[4] : undefined }); } catch { return; }
    const after = new Chess(chessRef.current.fen());
    setBoard(after);
    puzzleAudio.playMove();
    const next = step + 1;
    if (next >= p.solution.length || after.isCheckmate() || after.isGameOver()) { solvedOne(); return; }

    stepRef.current = next;
    setThinking(true);
    setTimeout(() => {
      if (phaseRef.current !== 'playing') return;
      const opp = p.solution[next];
      if (!opp) { setThinking(false); advancingRef.current = true; advance(); return; }
      try { chessRef.current.move({ from: opp.substring(0, 2) as Square, to: opp.substring(2, 4) as Square, promotion: opp.length > 4 ? opp[4] : undefined }); } catch { /* ignore */ }
      const o = new Chess(chessRef.current.fen());
      setBoard(o);
      puzzleAudio.playMove();
      setThinking(false);
      if (next + 1 >= p.solution.length || o.isGameOver()) { solvedOne(); return; }
      stepRef.current = next + 1;
    }, 140);
  };

  const muteBtn = (
    <button aria-label={muted ? 'Sound on' : 'Mute'} onClick={() => { haptics.selection(); setMuted(puzzleAudio.toggleMute()); }} className="native-press w-11 h-11 mr-1 rounded-full flex items-center justify-center text-slate-300">
      {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
    </button>
  );

  /* ------------------------------------------------------------------ LOBBY */
  if (phase === 'lobby') {
    const points = userProfile?.points ?? 0;
    return (
      <div className="pb-6">
        <GameHeader title="Puzzle Storm" subtitle={`Your best: ${best}`} right={muteBtn} guide={['storm-01']} />
        {authLoading ? null : !user ? (
          <SignInCard game="Puzzle Storm" blurb="Solve as many puzzles as you can in 3 minutes and earn up to 500 XP." />
        ) : userProfile && points < FEE ? (
          <NotEnoughXpCard fee={FEE} points={points} />
        ) : (
          <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
            <span className="w-12 h-12 rounded-xl bg-purple-400/10 text-purple-300 flex items-center justify-center"><Zap className="w-6 h-6" /></span>
            <p className="mt-3 text-lg font-bold text-white">3 minutes. As many puzzles as you can.</p>
            <p className="mt-1 text-sm text-slate-400">A wrong move is a strike and skips the puzzle. Three strikes and the run ends. Streaks add bonus time.</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat icon={<Timer className="w-4 h-4 text-sky-300" />} value="3:00" label="Time" />
              <Stat icon={<X className="w-4 h-4 text-rose-300" />} value="3" label="Strikes" />
              <Stat icon={<Flame className="w-4 h-4 text-orange-300" />} value="+3s" label="at 5 streak" />
            </div>
            <div className="mt-4">
              <FeeRules rows={[
                { label: 'Entry fee (per run)', value: `${FEE} XP`, tone: 'text-slate-100' },
                { label: 'Each puzzle solved', value: '+10 XP', tone: 'text-emerald-300' },
                { label: 'Streak of 5 or more', value: '+25 XP', tone: 'text-emerald-300' },
                { label: 'New personal best', value: '+50 XP', tone: 'text-emerald-300' },
              ]} />
            </div>
            <p className="mt-3 text-xs text-slate-500">You have {points.toLocaleString()} XP. Up to 500 XP per run.</p>
            {feeError && <p className="mt-2 text-sm text-rose-300">{feeError}</p>}
            <button onClick={payAndStart} disabled={paying} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2 disabled:opacity-60">
              <Play className="w-4 h-4 fill-slate-950" /> {paying ? 'Starting…' : `Start · ${FEE} XP`}
            </button>
          </div>
        )}
      </div>
    );
  }

  /* --------------------------------------------------------------- PLAYING / OVER */
  const side = puzzle?.playerColor === 'black' ? 'Black' : 'White';
  const low = timeLeft <= 15 && phase === 'playing';
  return (
    <div className="native-wide flex flex-col min-h-[calc(100dvh-var(--sat,0px)-var(--sab,0px))]">
      <div className="nl-top">
      {/* Scoreboard */}
      <div className="flex items-center gap-3 px-3 pt-3 pb-2">
        <button aria-label="End run" onClick={() => { haptics.light(); if (phase === 'playing') setConfirmQuit(true); else navigate('/play-zone'); }} className="native-press w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300">
          <X className="w-5 h-5" />
        </button>
        <div className={`relative px-4 py-1.5 rounded-xl font-mono text-2xl font-bold ${low ? 'bg-rose-950 text-rose-300' : 'bg-slate-900 text-white'}`}>
          {fmt(timeLeft)}
          {bonus && <span className="arena-pop absolute -top-3 -right-3 px-1.5 py-0.5 rounded-md bg-emerald-500 text-white text-xs font-bold">+{bonus}s</span>}
        </div>
        <div className="flex-1" />
        <div className="text-right">
          <p className="text-3xl font-extrabold text-green-400 leading-none">{score}</p>
          <p className="text-[11px] text-slate-500">solved</p>
        </div>
      </div>
      <div className="flex items-center justify-between px-4 pb-2 text-sm">
        <span className="flex items-center gap-1.5 text-slate-300">
          <span className={`w-3 h-3 rounded-full border ${side === 'White' ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-500'}`} /> {side} to move
        </span>
        <span className="flex items-center gap-3">
          <span className={`flex items-center gap-1 ${streak >= 5 ? 'text-orange-300' : 'text-slate-400'}`}><Flame className="w-4 h-4" /> {streak}</span>
          <span className="flex items-center gap-1" aria-label={`${strikes} of 3 strikes`}>
            {[0, 1, 2].map((i) => <span key={i} className={`w-5 h-5 rounded-full flex items-center justify-center ${i < strikes ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-600'}`}><X className="w-3 h-3" /></span>)}
          </span>
        </span>
      </div>

      </div>

      {/* Board (landscape: left half) */}
      <div className={`nl-board relative transition-shadow ${flash === 'good' ? 'shadow-[0_0_0_3px_rgba(52,211,153,.8)]' : flash === 'bad' ? 'shadow-[0_0_0_3px_rgba(244,63,94,.9)] native-shake' : ''}`}>
        {puzzle && (
          <ChessBoard key={puzzle.puzzleId} chess={chess} orientation={puzzle.playerColor} onMove={onMove}
            interactive={phase === 'playing' && !thinking} movableColor={puzzle.playerColor} />
        )}
      </div>

      <div className="nl-side">
      <div className="mt-auto grid grid-cols-2 gap-2 px-3 pt-3" style={{ paddingBottom: 'calc(12px + var(--sab, 0px))' }}>
        <button onClick={() => { if (phase === 'playing' && !thinking && !advancingRef.current) strike(true); }} disabled={phase !== 'playing'} className="native-press py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40">
          <SkipForward className="w-4 h-4" /> Skip (1 strike)
        </button>
        <button onClick={() => { haptics.selection(); setMuted(puzzleAudio.toggleMute()); }} className="native-press py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center justify-center gap-1.5">
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />} {muted ? 'Muted' : 'Sound'}
        </button>
      </div>
      </div>

      {/* Quit confirmation */}
      <BottomSheet open={confirmQuit && phase === 'playing'} onClose={() => setConfirmQuit(false)}>
        <p className="text-lg font-bold text-white">End this run?</p>
        <p className="mt-1 text-sm text-slate-400">Your {score} solved puzzle{score === 1 ? '' : 's'} will still count for XP.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={() => setConfirmQuit(false)} className="native-press py-3 rounded-xl bg-slate-800 text-white font-semibold">Keep going</button>
          <button onClick={() => gameOver()} className="native-press py-3 rounded-xl bg-rose-600 text-white font-bold">End run</button>
        </div>
      </BottomSheet>

      {/* Results */}
      <BottomSheet open={phase === 'over'}>
        <div className="text-center">
          <Trophy className={`w-14 h-14 mx-auto ${newBest ? 'text-green-400' : 'text-slate-400'}`} />
          <p className="mt-2 text-2xl font-extrabold text-white">{newBest ? 'New best!' : 'Run over'}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat value={String(score)} label="Solved" />
            <Stat value={String(bestStreak)} label="Best streak" />
            <Stat value={earned === null ? '…' : `+${earned}`} label="XP" tone="text-emerald-300" />
          </div>
          <p className="mt-3 text-xs text-slate-500">Your best: {best}</p>
          <button onClick={() => { setPhase('lobby'); phaseRef.current = 'lobby'; }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">
            Play again
          </button>
          <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">Back to games</button>
        </div>
      </BottomSheet>
    </div>
  );
}

function Stat({ icon, value, label, tone = 'text-white' }: { icon?: React.ReactNode; value: string; label: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-slate-950/50 border border-slate-800 px-2 py-2.5">
      {icon && <div className="flex justify-center mb-1">{icon}</div>}
      <p className={`text-lg font-extrabold leading-tight ${tone}`}>{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  );
}
