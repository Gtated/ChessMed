import { useGuideIntro } from '../botVoice';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { countStreakActivity } from '../streakActivity';
import { Chess, Square } from 'chess.js';
import { Lightbulb, RotateCcw, ChevronRight, Volume2, VolumeX, CheckCircle2, Zap, Trophy, Play, Puzzle } from 'lucide-react';
import ChessBoard from '../../components/ChessBoard';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { ParsedLichessPuzzle } from '../../services/lichessPuzzleService';
import { appNextPuzzle as getNextLichessPuzzle } from '../stormPuzzles'; // checked library (no broken puzzles)
import { submitLichessPuzzleAttempt, recordLichessPuzzleMistake } from '../../lib/chessFirebase';
import type { UserProfile } from '../../types/chessPlay';
import { puzzleAudio } from '../../lib/puzzleAudio';
import { haptics } from '../../lib/haptics';
import { Skeleton } from '../ui';
import { GameHeader, BottomSheet, SignInCard, NotEnoughXpCard, FeeRules, useLiveProfile } from '../gameUi';
import { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { useStreakCalm } from '../streakCelebrationQueue';

/**
 * App version of Puzzles: endless practice puzzles. Puzzle loading, move checking, hints and XP
 * (submitLichessPuzzleAttempt: +50 practice, recordLichessPuzzleMistake: -10) are the SAME as the website's
 * LichessPuzzleArena - only the screen is rebuilt for the phone. Mirror logic fixes in both files.
 * Entry: GAME_XP_FEES.puzzles is paid once per visit, like the website (pay on launch, then play on).
 * App-only guard: a puzzle that was already solved on this phone does not pay XP again (Replay).
 */
const FEE = GAME_XP_FEES.puzzles.entryFee;
const REWARD = 50;
const PIECE: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

const wasSolved = (id: string) => { try { return localStorage.getItem(`chessmed_lichess_solved_${id}`) === 'true'; } catch { return false; } };

export default function PuzzlesScreen() {
  useGuideIntro('puzzles-01'); // first visit: the animal guide explains this screen
  const { user, userProfile, refreshProfile, loading: authLoading } = usePlayAuth();
  const { payFee } = useLiveProfile();
  const [started, setStarted] = useState(false);
  const [paying, setPaying] = useState(false);
  const [feeError, setFeeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [puzzle, setPuzzle] = useState<ParsedLichessPuzzle | null>(null);
  const [chess, setChess] = useState(() => new Chess());
  const [step, setStep] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [solved, setSolved] = useState(false);
  // Daily streak celebration: may show once the puzzle is solved (before the next one loads).
  useStreakCalm(solved);
  const [mistakes, setMistakes] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [hint, setHint] = useState('');
  const [message, setMessage] = useState<{ text: string; tone: 'info' | 'error' | 'success' }>({ text: '', tone: 'info' });
  const [muted, setMuted] = useState(puzzleAudio.getIsMuted());
  const [earned, setEarned] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shake, setShake] = useState(false);

  const chessRef = useRef(chess);
  useEffect(() => { chessRef.current = chess; }, [chess]);
  // Latest profile: a mistake and a solve can follow each other before the context refreshes.
  const profileRef = useRef<UserProfile | null>(userProfile);
  useEffect(() => { if (userProfile) profileRef.current = userProfile; }, [userProfile]);
  const scoredRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true); setLoadError(false); setSolved(false); setMistakes(0); setHintLevel(0); setHint('');
    setEarned(null); setStep(0); setThinking(false); setSheetOpen(false); scoredRef.current = false;
    try {
      const p = await getNextLichessPuzzle();
      setPuzzle(p);
      const c = new Chess(p.initialFen);
      chessRef.current = c; setChess(c);
      setMessage({ text: 'Find the best move.', tone: 'info' });
    } catch (e) {
      console.error('Puzzle load failed:', e);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const payAndStart = async () => {
    if (paying) return;
    setPaying(true); setFeeError(null);
    const r = await payFee(FEE, GAME_XP_FEES.puzzles.gameTitle);
    setPaying(false);
    if (r === 'ok') { haptics.medium(); setStarted(true); load(); }
    else if (r === 'low') { haptics.error(); setFeeError(`You need ${FEE} XP to start.`); }
    else setFeeError('Could not start. Check your connection and try again.');
  };

  const reset = () => {
    if (!puzzle) return;
    haptics.light();
    const c = new Chess(puzzle.initialFen);
    chessRef.current = c; setChess(c);
    setStep(0); setSolved(false); setHintLevel(0); setHint(''); setSheetOpen(false);
    setMessage({ text: 'Position reset. Find the best move.', tone: 'info' });
  };

  // Same 3 hint levels as the website.
  const askHint = () => {
    if (!puzzle || solved || step >= puzzle.solution.length) return;
    haptics.selection();
    puzzleAudio.playHint();
    const level = hintLevel + 1;
    setHintLevel(level);
    const uci = puzzle.solution[step];
    const from = uci.substring(0, 2), to = uci.substring(2, 4);
    if (level === 1) {
      const piece = chessRef.current.get(from as Square);
      setHint(`Look at your ${piece ? PIECE[piece.type] : 'piece'} on ${from}.`);
    } else if (level === 2) {
      setHint(`Theme: ${puzzle.themes.slice(0, 3).join(', ') || 'tactic'}. The piece goes to ${to}.`);
    } else {
      setHint(`Solution: ${from} to ${to}.`);
    }
  };

  const finish = async () => {
    setSolved(true);
    puzzleAudio.playVictory();
    haptics.success();
    setMessage({ text: 'Puzzle solved!', tone: 'success' });
    setSheetOpen(true);
    if (!puzzle || scoredRef.current) return;
    scoredRef.current = true;
    const profile = profileRef.current;
    if (!user || !profile) return;
    if (wasSolved(puzzle.puzzleId)) { setEarned(0); return; } // replay: no XP twice for the same puzzle
    try {
      const r = await submitLichessPuzzleAttempt(user.uid, profile, puzzle.puzzleId, puzzle.rating, false);
      profileRef.current = r.updatedProfile;
      setEarned(r.pointsAwarded);
      countStreakActivity(user.uid).finally(() => refreshProfile().catch(() => {}));
    } catch (e) {
      console.warn('Saving puzzle XP failed:', e);
    }
  };

  // Same move checking as LichessPuzzleArena.handleMove.
  const onMove = async (from: Square, to: Square, promotion?: string) => {
    if (!puzzle || solved || thinking) return;
    const expected = puzzle.solution[step];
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
        const r = alt.move({ from, to, promotion: played.length > 4 ? played[4] : undefined });
        if (r && (alt.isCheckmate() || alt.isGameOver())) correct = true;
      } catch { /* illegal */ }
    }

    if (!correct) {
      puzzleAudio.playIncorrect();
      haptics.error();
      setShake(true); setTimeout(() => setShake(false), 400);
      setMistakes((n) => n + 1);
      const c = new Chess(chessRef.current.fen());
      chessRef.current = c; setChess(c);
      const profile = profileRef.current;
      if (user && profile) {
        setMessage({ text: 'Not the best move. -10 XP. Try again.', tone: 'error' });
        recordLichessPuzzleMistake(user.uid, profile, puzzle.puzzleId, 10)
          .then((r) => { profileRef.current = r.updatedProfile; countStreakActivity(user.uid).then((c) => { if (c || r.pointsDeducted > 0) refreshProfile().catch(() => {}); }); })
          .catch((e) => console.warn('Mistake not saved:', e));
      } else {
        setMessage({ text: 'Not the best move. Try again.', tone: 'error' });
      }
      return;
    }

    try {
      chessRef.current.move({ from, to, promotion: played.length > 4 ? played[4] : undefined });
    } catch { return; }
    const after = new Chess(chessRef.current.fen());
    chessRef.current = after; setChess(after);
    puzzleAudio.playCorrect();
    haptics.light();
    setHint(''); setHintLevel(0);
    const next = step + 1;
    setStep(next);
    if (next >= puzzle.solution.length || after.isCheckmate() || after.isGameOver()) { await finish(); return; }

    setMessage({ text: 'Best move! Keep going.', tone: 'success' });
    setThinking(true);
    setTimeout(() => {
      const opp = puzzle.solution[next];
      if (!opp) { setThinking(false); return; }
      try {
        chessRef.current.move({ from: opp.substring(0, 2) as Square, to: opp.substring(2, 4) as Square, promotion: opp.length > 4 ? opp[4] : undefined });
      } catch { /* ignore */ }
      const o = new Chess(chessRef.current.fen());
      chessRef.current = o; setChess(o);
      puzzleAudio.playMove();
      const afterOpp = next + 1;
      setThinking(false);
      if (afterOpp >= puzzle.solution.length || o.isGameOver()) { finish(); return; }
      setStep(afterOpp);
      setMessage({ text: `Opponent played ${opp.substring(0, 2)}-${opp.substring(2, 4)}. Find the next move.`, tone: 'info' });
    }, 500);
  };

  const side = puzzle?.playerColor === 'black' ? 'Black' : 'White';
  const muteBtn = (
    <button aria-label={muted ? 'Sound on' : 'Mute'} onClick={() => { haptics.selection(); setMuted(puzzleAudio.toggleMute()); }} className="native-press w-11 h-11 mr-1 rounded-full flex items-center justify-center text-slate-300">
      {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
    </button>
  );

  /* ------------------------------------------------------------------ LOBBY (entry fee, once per visit) */
  if (!started) {
    const points = userProfile?.points ?? 0;
    return (
      <div className="pb-6">
        <GameHeader title="Puzzles" subtitle="Train your tactics" right={muteBtn} guide={['puzzles-01']} />
        {authLoading ? null : !user ? (
          <SignInCard game="Puzzles" blurb={`Solve endless tactics puzzles and earn +${REWARD} XP for each one.`} />
        ) : userProfile && points < FEE ? (
          <NotEnoughXpCard fee={FEE} points={points} />
        ) : (
          <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
            <span className="w-12 h-12 rounded-xl bg-sky-400/10 text-sky-300 flex items-center justify-center"><Puzzle className="w-6 h-6" /></span>
            <p className="mt-3 text-lg font-bold text-white">Endless tactics puzzles</p>
            <p className="mt-1 text-sm text-slate-400">Find the best move. Pay once and solve as many puzzles as you like.</p>
            <div className="mt-4">
              <FeeRules rows={[
                { label: 'Entry fee', value: `${FEE} XP`, tone: 'text-slate-100' },
                { label: 'Each puzzle solved', value: `+${REWARD} XP`, tone: 'text-emerald-300' },
                { label: 'Each wrong move', value: '-10 XP', tone: 'text-rose-300' },
              ]} />
            </div>
            <p className="mt-3 text-xs text-slate-500">You have {points.toLocaleString()} XP.</p>
            {feeError && <p className="mt-2 text-sm text-rose-300">{feeError}</p>}
            <button onClick={payAndStart} disabled={paying} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2 disabled:opacity-60">
              <Play className="w-4 h-4 fill-slate-950" /> {paying ? 'Starting…' : `Start · ${FEE} XP`}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="native-wide pb-40">
      <div className="nl-top">
      <GameHeader title="Puzzles" subtitle={`Practice · +${REWARD} XP each`} right={muteBtn} guide={['puzzles-01']} />

      {/* Turn line */}
      <div className="mx-4 mb-2 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 font-semibold text-slate-100">
          <span className={`w-3.5 h-3.5 rounded-full border ${side === 'White' ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-500'}`} />
          {loading ? 'Loading…' : solved ? <span className="text-emerald-300">Solved</span> : thinking ? <span className="text-green-400">Opponent is moving…</span> : `${side} to move`}
        </span>
        <span className="flex items-center gap-2 text-xs text-slate-400">
          {puzzle?.setupMoveSan && !loading && <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800">Last move <b className="text-green-400">{puzzle.setupMoveSan}</b></span>}
          {puzzle?.rating && !loading && <span>Rating {puzzle.rating}</span>}
        </span>
      </div>

      </div>

      {/* Board, edge to edge (landscape: left half) */}
      <div className={`nl-board relative ${shake ? 'native-shake' : ''}`}>
        {loading ? (
          <Skeleton className="aspect-square w-full !rounded-none" />
        ) : loadError || !puzzle ? (
          <div className="aspect-square w-full flex flex-col items-center justify-center gap-3 bg-slate-900/60 px-8 text-center">
            <p className="text-slate-300">Couldn’t load a puzzle. Check your connection.</p>
            <button onClick={() => load()} className="native-press px-5 py-2.5 rounded-xl bg-green-500 text-slate-950 font-bold">Try again</button>
          </div>
        ) : (
          <ChessBoard key={puzzle.puzzleId} chess={chess} orientation={puzzle.playerColor} onMove={onMove}
            interactive={!solved && !thinking} movableColor={puzzle.playerColor} />
        )}
      </div>

      {/* Below the board (landscape: right-hand panel) */}
      <div className="nl-side">
      {/* Hint + status */}
      <div className="mx-4 mt-3 space-y-2">
        {hint && (
          <p className="flex items-start gap-2 rounded-2xl p-3 bg-green-500/10 border border-green-500/25 text-sm text-green-200">
            <Lightbulb className="w-4 h-4 mt-0.5 shrink-0 text-green-400" /> {hint}
          </p>
        )}
        {message.text && !loading && (
          <p className={`rounded-2xl px-3 py-2.5 text-sm ${message.tone === 'error' ? 'bg-rose-500/10 text-rose-200' : message.tone === 'success' ? 'bg-emerald-500/10 text-emerald-200' : 'bg-slate-900/70 text-slate-300'}`}>
            {message.text}
          </p>
        )}
        {!user && <p className="text-xs text-slate-500">Sign in to earn XP for solved puzzles.</p>}
      </div>

      {/* Actions above the tab bar */}
      <div className="native-dock fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 75%, rgba(15, 23, 42,0))' }}>
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2 pb-2">
          <button onClick={askHint} disabled={loading || solved || hintLevel >= 3} className="native-press py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40">
            <Lightbulb className="w-4 h-4 text-green-400" /> {hintLevel === 0 ? 'Hint' : hintLevel === 1 ? 'Hint 2' : 'Answer'}
          </button>
          <button onClick={reset} disabled={loading || !puzzle} className="native-press py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40">
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
          <button onClick={() => { haptics.light(); load(); }} disabled={loading} className="native-press py-3.5 rounded-2xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1 disabled:opacity-40">
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      </div>

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        <div className="text-center">
          {mistakes === 0 ? <Trophy className="w-14 h-14 mx-auto text-green-400" /> : <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-400" />}
          <p className="mt-2 text-2xl font-extrabold text-white">Puzzle solved!</p>
          <p className="mt-1 text-sm text-slate-400">{mistakes === 0 ? 'Clean solve, no mistakes.' : `${mistakes} mistake${mistakes > 1 ? 's' : ''} on the way.`}</p>
          {user && (
            <div className="mt-4 rounded-2xl bg-slate-900 border border-slate-800 p-3">
              <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><Zap className="w-3.5 h-3.5 text-green-500" /> XP</p>
              <p className="text-2xl font-extrabold text-emerald-300">{earned === null ? '…' : `+${earned}`}</p>
              {earned === 0 && <p className="text-xs text-slate-500 mt-1">Already solved before, so no XP this time.</p>}
            </div>
          )}
          <button onClick={() => { haptics.light(); load(); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
            Next puzzle <ChevronRight className="w-4 h-4" />
          </button>
          <button onClick={reset} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">Replay this puzzle</button>
        </div>
      </BottomSheet>
    </div>
  );
}
