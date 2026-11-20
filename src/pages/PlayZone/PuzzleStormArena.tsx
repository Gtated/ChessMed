import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Chess, Square } from 'chess.js';
import { 
  Zap, 
  ArrowLeft, 
  RotateCcw, 
  Play, 
  Volume2, 
  VolumeX, 
  Trophy, 
  Flame, 
  Clock, 
  AlertOctagon, 
  CheckCircle2, 
  Sparkles, 
  ChevronRight,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import ChessBoard from '../../components/ChessBoard';
import SEO from '../../components/SEO';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { 
  ParsedLichessPuzzle, 
  getInitialStormQueue, 
  getNextLichessPuzzle,
  markStormPuzzleSeen,
  getPuzzleDifficultyTier
} from '../../services/lichessPuzzleService';
import { submitPuzzleStormRun } from '../../lib/chessFirebase';
import { puzzleAudio } from '../../lib/puzzleAudio';
import GameEntryConfirmationModal, { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { isNativePlatform } from '../../lib/devicePlatform';

const INITIAL_TIME_SECONDS = 180; // 3 Minutes standard Lichess Storm
const MAX_STRIKES = 3;

export default function PuzzleStormArena() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const location = useLocation();
  const [showFeeModal, setShowFeeModal] = useState<boolean>(false);
  // Track if user already confirmed and paid the entry fee from the game selection menu
  const [hasPaidEntry, setHasPaidEntry] = useState<boolean>(() => {
    try {
      if (sessionStorage.getItem('chessmed_storm_ticket_paid') === 'true') return true;
    } catch {}
    return Boolean((location.state as any)?.feePaid);
  });

  // Game flow states
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'gameover'>('idle');
  const [timeLeft, setTimeLeft] = useState<number>(INITIAL_TIME_SECONDS);
  const [strikes, setStrikes] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [currentStreak, setCurrentStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);

  // Time bonus popup animation trigger
  const [bonusAdded, setBonusAdded] = useState<number | null>(null);

  // Board and Puzzle states
  const [puzzleQueue, setPuzzleQueue] = useState<ParsedLichessPuzzle[]>([]);
  const [currentPuzzle, setCurrentPuzzle] = useState<ParsedLichessPuzzle | null>(null);
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isOpponentThinking, setIsOpponentThinking] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(puzzleAudio.getIsMuted());

  // Results & stats
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
  const [isNewHigh, setIsNewHigh] = useState<boolean>(false);
  const [submittingResult, setSubmittingResult] = useState<boolean>(false);

  // Fast refs to prevent race conditions during rapid tactical inputs
  const chessRef = useRef<Chess>(chess);
  useEffect(() => {
    chessRef.current = chess;
  }, [chess]);

  const timerRef = useRef<any>(null);
  const gameStateRef = useRef<'idle' | 'playing' | 'gameover'>('idle');
  const scoreRef = useRef<number>(0);
  const streakRef = useRef<number>(0);
  const bestStreakRef = useRef<number>(0);
  const seenThisRunIdsRef = useRef<Set<string>>(new Set());
  const puzzleQueueRef = useRef<ParsedLichessPuzzle[]>([]);
  const isAdvancingRef = useRef<boolean>(false);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    scoreRef.current = score;
    streakRef.current = currentStreak;
    bestStreakRef.current = bestStreak;
  }, [score, currentStreak, bestStreak]);

  // Load high score from local storage
  useEffect(() => {
    const key = user?.uid ? `chessmed_storm_best_${user.uid}` : 'chessmed_storm_guest_best';
    const saved = localStorage.getItem(key) || localStorage.getItem('chessmed_storm_global_best') || '0';
    setHighScore(parseInt(saved, 10) || 0);
  }, [user]);

  // Background puzzle prefetcher: keeps the queue filled with fresh Lichess puzzles
  const replenishQueueIfNeeded = useCallback(async (currentLength: number, minRating?: number) => {
    if (currentLength < 18) {
      try {
        const nextPuzzle = await getNextLichessPuzzle(minRating || 1200);
        setPuzzleQueue(prev => {
          if (prev.some(p => p.puzzleId === nextPuzzle.puzzleId)) return prev;
          const updated = [...prev, nextPuzzle];
          puzzleQueueRef.current = updated;
          return updated;
        });
      } catch (err) {
        // Fallback library will handle queue
      }
    }
  }, []);

  // Lobby start button handler:
  // Starts sprint directly - entry fee was confirmed when selecting Puzzle Storm
  const handleLobbyStart = () => {
    try {
      sessionStorage.removeItem('chessmed_storm_ticket_paid');
    } catch {}
    setHasPaidEntry(false);
    handleStartGame();
  };

  // Set active puzzle on board and track seen state
  const setupPuzzle = useCallback((puzzle: ParsedLichessPuzzle) => {
    isAdvancingRef.current = false;
    markStormPuzzleSeen(puzzle.puzzleId);
    seenThisRunIdsRef.current.add(puzzle.puzzleId);
    setCurrentPuzzle(puzzle);
    const newChess = new Chess(puzzle.initialFen);
    chessRef.current = newChess;
    setChess(newChess);
    setCurrentStep(0);
    setIsOpponentThinking(false);
  }, []);

  // End Game handler
  const handleGameOver = useCallback(async (reason: 'time' | 'strikes') => {
    if (gameStateRef.current === 'gameover') return;
    gameStateRef.current = 'gameover';
    setGameState('gameover');
    clearInterval(timerRef.current);

    puzzleAudio.playIncorrect();

    const finalScore = scoreRef.current;
    const finalBestStreak = bestStreakRef.current;

    // Check high score
    const key = user?.uid ? `chessmed_storm_best_${user.uid}` : 'chessmed_storm_guest_best';
    const prevBest = parseInt(localStorage.getItem(key) || '0', 10);
    const isNewBest = finalScore > prevBest;
    if (isNewBest) {
      setIsNewHigh(true);
      setHighScore(finalScore);
      localStorage.setItem(key, String(finalScore));
    }

    // Submit and award XP if logged in
    if (user && userProfile && finalScore > 0) {
      setSubmittingResult(true);
      try {
        const res = await submitPuzzleStormRun(user.uid, userProfile, finalScore, finalBestStreak);
        setEarnedXp(res.pointsAwarded);
        refreshProfile();
      } catch (e) {
        console.warn("Failed saving storm score to Firebase:", e);
      } finally {
        setSubmittingResult(false);
      }
    }
  }, [user, userProfile, refreshProfile]);

  // Main countdown timer effect
  useEffect(() => {
    if (gameState === 'playing') {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleGameOver('time');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [gameState, handleGameOver]);

  // Start a new Puzzle Storm run with freshly randomized non-repeating puzzles
  const handleStartGame = () => {
    // Generate a fresh queue excluding puzzles seen in recent runs
    const queue = getInitialStormQueue(Array.from(seenThisRunIdsRef.current));
    seenThisRunIdsRef.current.clear();
    const firstPuzzle = queue[0];
    const remaining = queue.slice(1);

    puzzleQueueRef.current = remaining;
    setPuzzleQueue(remaining);
    setupPuzzle(firstPuzzle);

    scoreRef.current = 0;
    streakRef.current = 0;
    bestStreakRef.current = 0;
    gameStateRef.current = 'playing';
    isAdvancingRef.current = false;

    setScore(0);
    setStrikes(0);
    setCurrentStreak(0);
    setBestStreak(0);
    setTimeLeft(INITIAL_TIME_SECONDS);
    setIsNewHigh(false);
    setEarnedXp(null);
    setBonusAdded(null);
    setGameState('playing');

    puzzleAudio.playCorrect();

    // Kick off prefetch for next wave
    replenishQueueIfNeeded(remaining.length, firstPuzzle.rating);
  };

  // Move directly to the next puzzle in queue upon completion
  const advanceToNextPuzzle = useCallback(() => {
    let queue = [...puzzleQueueRef.current];
    if (queue.length === 0) {
      queue = getInitialStormQueue(Array.from(seenThisRunIdsRef.current));
    }
    const nextPuzzle = queue[0];
    const rest = queue.slice(1);
    puzzleQueueRef.current = rest;
    setPuzzleQueue(rest);
    if (nextPuzzle) {
      setupPuzzle(nextPuzzle);
      replenishQueueIfNeeded(rest.length, nextPuzzle.rating);
    } else {
      const fresh = getInitialStormQueue();
      if (fresh.length > 0) {
        puzzleQueueRef.current = fresh.slice(1);
        setPuzzleQueue(fresh.slice(1));
        setupPuzzle(fresh[0]);
      }
    }
  }, [setupPuzzle, replenishQueueIfNeeded]);

  // Skip puzzle (costs 1 strike as per tactical sprint rules)
  const handleSkipPuzzle = () => {
    if (gameState !== 'playing' || !currentPuzzle || isOpponentThinking || isAdvancingRef.current) return;
    puzzleAudio.playStrike();
    setCurrentStreak(0);
    const nextStrikes = strikes + 1;
    setStrikes(nextStrikes);
    if (nextStrikes >= MAX_STRIKES) {
      handleGameOver('strikes');
    } else {
      advanceToNextPuzzle();
    }
  };

  // Player move handler
  const handleMove = async (from: Square, to: Square, promotion?: string) => {
    if (gameState !== 'playing' || !currentPuzzle || isOpponentThinking || isAdvancingRef.current) return;

    const currentExpectedUci = currentPuzzle.solution[currentStep];
    if (!currentExpectedUci) return;

    // Build UCI move
    let playedUci = `${from}${to}`;
    if (promotion) {
      playedUci += promotion.toLowerCase();
    } else {
      const piece = chessRef.current.get(from);
      if (piece && piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
        playedUci += 'q';
      }
    }

    // CHECK CORRECTNESS:
    // Matches expected solution move OR executes a valid checkmate
    let isCorrectMove = playedUci === currentExpectedUci;
    if (!isCorrectMove) {
      try {
        const altChess = new Chess(chessRef.current.fen());
        const altRes = altChess.move({
          from,
          to,
          promotion: playedUci.length > 4 ? playedUci[4] : undefined
        });
        if (altRes && altChess.isCheckmate()) {
          isCorrectMove = true;
        }
      } catch {}
    }

    if (isCorrectMove) {
      // Correct move!
      const moveRes = chessRef.current.move({
        from,
        to,
        promotion: playedUci.length > 4 ? playedUci[4] : undefined
      });

      if (!moveRes) return;

      let updatedChess = chessRef.current;
      try {
        updatedChess = new Chess(chessRef.current.fen());
      } catch (err) {
        console.warn("Failed creating updatedChess instance:", err);
      }
      chessRef.current = updatedChess;
      setChess(updatedChess);
      puzzleAudio.playMove();

      const nextStepIndex = currentStep + 1;

      // PUZZLE FULLY SOLVED!
      // Instantly solved if:
      // 1. All moves in solution finished
      // 2. OR player delivered checkmate (King has no moves)
      // 3. OR the board reached a game-over state
      const isCheckmate = updatedChess.isCheckmate();
      const isGameOver = updatedChess.isGameOver();
      const isSolutionComplete = nextStepIndex >= currentPuzzle.solution.length;

      if (isSolutionComplete || isCheckmate || isGameOver) {
        isAdvancingRef.current = true;
        const nextScore = score + 1;
        const nextStreak = currentStreak + 1;
        scoreRef.current = nextScore;
        streakRef.current = nextStreak;
        if (nextStreak > bestStreakRef.current) {
          bestStreakRef.current = nextStreak;
        }
        setScore(nextScore);
        setCurrentStreak(nextStreak);
        if (nextStreak > bestStreak) {
          setBestStreak(nextStreak);
        }

        // Audio feedback: plays pitch-scaled combo sound
        puzzleAudio.playCombo(nextStreak);

        // Check for Streak Bonus Time (+3s at 5 streak, +5s at 12 streak, +10s at 20 streak)
        let timeBonus = 0;
        if (nextStreak === 5) timeBonus = 3;
        else if (nextStreak === 12) timeBonus = 5;
        else if (nextStreak === 20) timeBonus = 10;
        else if (nextStreak > 20 && nextStreak % 10 === 0) timeBonus = 10;

        if (timeBonus > 0) {
          puzzleAudio.playTimeBonus();
          setTimeLeft(prev => prev + timeBonus);
          setBonusAdded(timeBonus);
          setTimeout(() => setBonusAdded(null), 1200);
        }

        // Short visual feedback pause (120ms) so user sees the winning move
        // before instantly receiving the next puzzle
        setTimeout(() => {
          if (gameStateRef.current === 'playing') {
            advanceToNextPuzzle();
          }
        }, 120);
      } else {
        // Computer opponent replies
        setCurrentStep(nextStepIndex);
        setIsOpponentThinking(true);
        setTimeout(() => {
          if (gameStateRef.current !== 'playing') return;
          const oppUci = currentPuzzle.solution[nextStepIndex];
          if (oppUci) {
            const oppFrom = oppUci.substring(0, 2) as Square;
            const oppTo = oppUci.substring(2, 4) as Square;
            const oppPromo = oppUci.length > 4 ? oppUci[4] : undefined;

            try {
              chessRef.current.move({
                from: oppFrom,
                to: oppTo,
                promotion: oppPromo
              });
            } catch (e) {
              console.warn("Opponent move execution:", e);
            }

            let oppUpdated = chessRef.current;
            try {
              oppUpdated = new Chess(chessRef.current.fen());
            } catch (err) {
              console.warn("Failed creating oppUpdated instance:", err);
            }
            chessRef.current = oppUpdated;
            setChess(oppUpdated);
            puzzleAudio.playMove();

            const afterOppStep = nextStepIndex + 1;
            // Check if puzzle completed after computer reply
            if (afterOppStep >= currentPuzzle.solution.length || oppUpdated.isGameOver()) {
              isAdvancingRef.current = true;
              const nextScore = scoreRef.current + 1;
              const nextStreak = streakRef.current + 1;
              scoreRef.current = nextScore;
              streakRef.current = nextStreak;
              if (nextStreak > bestStreakRef.current) {
                bestStreakRef.current = nextStreak;
              }
              setScore(nextScore);
              setCurrentStreak(nextStreak);
              if (nextStreak > bestStreak) {
                setBestStreak(nextStreak);
              }
              puzzleAudio.playCombo(nextStreak);
              setIsOpponentThinking(false);
              setTimeout(() => {
                if (gameStateRef.current === 'playing') {
                  advanceToNextPuzzle();
                }
              }, 120);
            } else {
              setCurrentStep(afterOppStep);
              setIsOpponentThinking(false);
            }
          } else {
            isAdvancingRef.current = true;
            setIsOpponentThinking(false);
            advanceToNextPuzzle();
          }
        }, 140);
      }
    } else {
      // WRONG MOVE: STRIKE!
      puzzleAudio.playStrike();
      setCurrentStreak(0); // reset streak
      const nextStrikes = strikes + 1;
      setStrikes(nextStrikes);

      if (nextStrikes >= MAX_STRIKES) {
        handleGameOver('strikes');
      } else {
        // Flash shake and immediately skip to next puzzle on mistake
        setTimeout(() => {
          if (gameStateRef.current === 'playing') {
            advanceToNextPuzzle();
          }
        }, 220);
      }
    }
  };

  // Toggle Sound
  const handleToggleMute = () => {
    const muted = puzzleAudio.toggleMute();
    setIsMuted(muted);
  };

  // Format seconds to mm:ss
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="native-storm-screen min-h-screen bg-slate-950 text-white pt-24 pb-20 px-4 select-none relative overflow-hidden font-sans">
      <SEO 
        title="Puzzle Storm — Fast-Paced Chess Tactical Sprint | ChessMed"
        description="Solve as many tactical chess puzzles as you can in 3 minutes! Beat your high score, build combos, and climb the ChessMed Arena leaderboards."
        keywords="puzzle storm, chess storm, tactical chess sprint, lichess puzzle storm, chess tactics speedrun"
        canonical="/play-zone/storm"
      />

      {/* Atmospheric Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-amber-500/5 blur-[140px] rounded-full pointer-events-none -z-10" />
      <div className="absolute top-1/3 right-10 w-[400px] h-[400px] bg-orange-500/5 blur-[120px] rounded-full pointer-events-none -z-10" />

      <div className="max-w-6xl mx-auto">
        {/* Navigation / Header Bar */}
        <div className="native-storm-header flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link 
              to="/play-zone"
              className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition-all flex items-center gap-2 text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4" /> Play Zone
            </Link>
            <Link 
              to="/play-zone/puzzles"
              className="hidden sm:inline-flex px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-800 text-slate-400 hover:text-white text-xs font-bold"
            >
              Daily Puzzles
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-amber-400 text-xs font-black">
              <Trophy className="w-4 h-4" />
              <span>High Score: {highScore}</span>
            </div>
            <button
              onClick={handleToggleMute}
              className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-white transition-all cursor-pointer"
              title={isMuted ? "Unmute Sound" : "Mute Sound"}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* VIEW 1: START SCREEN (LOBBY) */}
        {/* ========================================================================= */}
        {gameState === 'idle' && (
          <div className="max-w-xl mx-auto py-12 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 shadow-2xl shadow-amber-500/20 mb-6 font-black animate-bounce">
              <Zap className="w-10 h-10 fill-current" />
            </div>

            <div className="inline-block px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-black uppercase tracking-widest mb-3">
              Fast-Paced Tactical Sprint
            </div>

            <h1 className="text-4xl sm:text-5xl font-display font-black text-white italic tracking-tight uppercase mb-4">
              PUZZLE <span className="text-amber-400">STORM</span>
            </h1>

            <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-md mx-auto mb-8">
              Solve as many chess puzzles as you can in <strong className="text-white">3 minutes</strong>. 
              One wrong move gives a strike. Three strikes and you're out!
            </p>

            {/* Feature Badges */}
            <div className="grid grid-cols-3 gap-3 mb-10 text-left">
              <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                <Clock className="w-5 h-5 text-amber-400 mb-2" />
                <div className="text-xs font-black text-white uppercase">3 Minutes</div>
                <div className="text-[10px] text-slate-500 font-medium">Sprint countdown</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                <Flame className="w-5 h-5 text-orange-500 mb-2" />
                <div className="text-xs font-black text-white uppercase">Combos</div>
                <div className="text-[10px] text-slate-500 font-medium">+Time bonus on streaks</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                <AlertOctagon className="w-5 h-5 text-rose-400 mb-2" />
                <div className="text-xs font-black text-white uppercase">3 Strikes</div>
                <div className="text-[10px] text-slate-500 font-medium">3 errors max</div>
              </div>
            </div>

            {/* Randomized Pool Anti-Memorization Callout */}
            <div className="mb-8 py-2.5 px-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-slate-300 text-xs flex items-center justify-center gap-2 max-w-md mx-auto">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span><strong className="text-white">Randomized Puzzle Pool:</strong> 260+ curated tactical positions — a unique set every time you play!</span>
            </div>

            {/* Fee badge */}
            <div className="mb-6 flex flex-col items-center justify-center gap-1.5">
              <span className="px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-xs flex items-center gap-1.5 shadow-sm">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> 200 XP Entry Ticket Active
              </span>
              <span className="text-[11px] text-slate-400 font-medium">Click below to start your 3-minute tactical sprint!</span>
            </div>

            <button
              onClick={handleLobbyStart}
              className="w-full sm:w-80 py-4 px-8 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-display font-black text-base uppercase tracking-widest hover:brightness-110 shadow-xl shadow-amber-500/25 transition-all cursor-pointer flex items-center justify-center gap-3 mx-auto"
            >
              <Play className="w-5 h-5 fill-current" /> Start Puzzle Storm
            </button>

            {highScore > 0 && (
              <div className="mt-6 text-xs text-slate-400 flex items-center justify-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>Your personal best: <strong className="text-amber-300 font-bold">{highScore}</strong> puzzles</span>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: ACTIVE GAME HUD & CHESSBOARD */}
        {/* ========================================================================= */}
        {gameState === 'playing' && currentPuzzle && (
          <div className="native-storm-game grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Interactive Chessboard */}
            <div className="lg:col-span-8 flex flex-col items-center">
              {/* Turn & Player Notification + Difficulty Escalation Level */}
              {(() => {
                const diffTier = getPuzzleDifficultyTier(currentPuzzle.rating);
                return (
                  <div className="w-full max-w-[560px] flex flex-wrap items-center justify-between mb-3 px-2 gap-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-3.5 h-3.5 rounded-full border shadow-sm ${currentPuzzle.playerColor === 'white' ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-700'}`} />
                      <span className="text-xs font-black uppercase tracking-wider text-slate-200">
                        {currentPuzzle.playerColor === 'white' ? 'White' : 'Black'} to move
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-sm ${diffTier.badgeClass}`}>
                        Level {diffTier.levelNumber}: {diffTier.levelTitle}
                      </span>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 bg-slate-900/60 px-2.5 py-0.5 rounded-lg border border-slate-800">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider">Rating</span>
                        <span className="text-amber-400 font-black">{currentPuzzle.rating}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Board Container */}
              <div className="native-storm-board w-full max-w-[560px] mx-auto rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-800/80 shadow-2xl bg-slate-900/60 relative p-1 sm:p-2">
                <ChessBoard
                  key={currentPuzzle.puzzleId}
                  chess={chess}
                  orientation={currentPuzzle.playerColor}
                  onMove={handleMove}
                  interactive={!isOpponentThinking}
                  theme="green"
                  movableColor={currentPuzzle.playerColor}
                />

                {/* Opponent Thinking Overlay indicator */}
                {isOpponentThinking && (
                  <div className="absolute top-3 right-3 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-2 text-[11px] font-bold text-slate-300 pointer-events-none" role={isNativePlatform() ? 'status' : undefined} aria-live={isNativePlatform() ? 'polite' : undefined}>
                    <RefreshCw className="w-3 h-3 animate-spin text-amber-400" /> Computer responding...
                  </div>
                )}
              </div>

              {/* Solution themes and progressive level info */}
              {(() => {
                const diffTier = getPuzzleDifficultyTier(currentPuzzle.rating);
                return (
                  <div className="w-full max-w-[560px] mt-3 flex items-center justify-between px-2 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className="text-amber-400 font-black">Puzzle #{score + 1}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-300">{diffTier.shortDesc}</span>
                    </span>
                    <span className="truncate max-w-[200px] text-slate-500">{currentPuzzle.themes?.slice(0, 2).join(' • ') || 'Tactics'}</span>
                  </div>
                );
              })()}
            </div>

            {/* Right Column: Dynamic Storm Dashboard */}
            <div className="lg:col-span-4 space-y-4">
              {/* Level Escalation Tracker Card */}
              {(() => {
                const diffTier = getPuzzleDifficultyTier(currentPuzzle.rating);
                return (
                  <div className="glass-card p-4 rounded-3xl border-slate-800 bg-slate-900/50 relative overflow-hidden">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Current Level</span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${diffTier.badgeClass}`}>
                        LVL {diffTier.levelNumber}
                      </span>
                    </div>
                    <div className="text-base font-black text-white uppercase font-display flex items-center gap-2">
                      <span>{diffTier.levelTitle}</span>
                      <span className="text-xs text-amber-400 font-mono">({currentPuzzle.rating} Elo)</span>
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/80 text-[11px]">
                      <span className="text-slate-400 font-medium">Tactical Focus:</span>
                      <span className="text-slate-200 font-bold">{diffTier.shortDesc}</span>
                    </div>
                  </div>
                );
              })()}
              {/* Main Timer & Score Card */}
              <div className="glass-card p-6 rounded-3xl border-slate-800 bg-slate-900/60 relative overflow-hidden">
                {/* Time bonus alert overlay */}
                {bonusAdded && (
                  <div className="absolute top-4 right-4 animate-bounce bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-black px-2.5 py-1 rounded-lg flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> +{bonusAdded}s BONUS!
                  </div>
                )}

                <div className="space-y-6">
                  {/* Countdown Display */}
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-1">Time Remaining</span>
                    <div className={`text-5xl font-display font-black tracking-tight flex items-center gap-3 ${timeLeft <= 30 ? 'text-rose-400 animate-pulse' : 'text-white'}`}>
                      <Clock className="w-8 h-8 opacity-70" />
                      <span>{formatTime(timeLeft)}</span>
                    </div>
                  </div>

                  {/* Score & Streak counters */}
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-800">
                    <div>
                      <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-1">Puzzles Solved</span>
                      <div className="text-3xl font-display font-black text-amber-400">
                        {score}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-1">Streak</span>
                      <div className="text-3xl font-display font-black text-orange-500 flex items-center gap-1">
                        <Flame className={`w-6 h-6 ${currentStreak > 0 ? 'fill-current' : 'opacity-40'}`} />
                        <span>{currentStreak}</span>
                      </div>
                    </div>
                  </div>

                  {/* Strikes Indicators */}
                  <div className="pt-4 border-t border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Strikes (3 Max)</span>
                      <span className="text-xs font-bold text-slate-500">{strikes} / {MAX_STRIKES}</span>
                    </div>
                    <div className="flex gap-2">
                      {[1, 2, 3].map((num) => (
                        <div 
                          key={num} 
                          className={`flex-1 h-3 rounded-full border transition-all ${
                            strikes >= num 
                              ? 'bg-rose-500 border-rose-400 shadow-md shadow-rose-500/40' 
                              : 'bg-slate-800/80 border-slate-700/60'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Combo Rules Helper */}
              <div className="glass-card p-5 rounded-3xl border-slate-800 bg-slate-900/30 text-xs space-y-2">
                <div className="text-[11px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-500" /> Combo Multipliers
                </div>
                <p className="text-slate-500 text-[11px] leading-relaxed">
                  • 5 in a row: <span className="text-emerald-400 font-bold">+3 seconds</span><br />
                  • 12 in a row: <span className="text-emerald-400 font-bold">+5 seconds</span><br />
                  • 20 in a row: <span className="text-emerald-400 font-bold">+10 seconds</span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="native-storm-actions space-y-2">
                <button
                  onClick={handleSkipPuzzle}
                  className="w-full py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-300 hover:text-amber-400 hover:border-amber-500/30 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  title="Skip this puzzle (adds 1 strike)"
                >
                  <ChevronRight className="w-4 h-4" /> Skip Puzzle (Costs 1 Strike)
                </button>

                <button
                  onClick={() => handleGameOver('time')}
                  className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-800/80 text-slate-500 hover:text-rose-400 text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                >
                  End Run Early
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 3: GAME OVER & SUMMARY MODAL */}
        {/* ========================================================================= */}
        {gameState === 'gameover' && (
          <div className="max-w-lg mx-auto py-8">
            <div className="glass-card p-8 rounded-3xl border-slate-800 bg-slate-900/90 shadow-2xl relative overflow-hidden text-center space-y-6">
              {isNewHigh && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-400 text-[10px] font-black uppercase tracking-widest animate-bounce">
                  <Sparkles className="w-3.5 h-3.5" /> NEW HIGH SCORE!
                </div>
              )}

              <div>
                <span className="text-[10px] font-black uppercase text-slate-500 tracking-widest block mb-1">Puzzle Storm Results</span>
                <h2 className="text-4xl font-display font-black text-white uppercase italic">
                  {strikes >= MAX_STRIKES ? 'Three Strikes!' : "Time's Up!"}
                </h2>
              </div>

              {/* Big Score Display */}
              <div className="py-6 px-4 rounded-2xl bg-slate-950/80 border border-slate-800">
                <div className="text-6xl font-display font-black text-amber-400 tracking-tight">
                  {score}
                </div>
                <div className="text-xs font-black uppercase tracking-widest text-slate-400 mt-1">
                  Puzzles Solved
                </div>
              </div>

              {/* Run Metrics */}
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/50">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Highest Streak</span>
                  <span className="text-xl font-black text-orange-400 flex items-center gap-1">
                    <Flame className="w-5 h-5 fill-current" /> {bestStreak}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/50">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">All-Time Best</span>
                  <span className="text-xl font-black text-amber-300 flex items-center gap-1">
                    <Trophy className="w-5 h-5" /> {highScore}
                  </span>
                </div>
              </div>

              {/* XP Award Banner */}
              {earnedXp !== null && earnedXp > 0 && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs font-bold text-emerald-400">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Storm Performance Reward
                  </span>
                  <span className="font-black text-sm">+{earnedXp} XP</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-4">
                <button
                  onClick={() => setShowFeeModal(true)}
                  className="py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 font-black uppercase text-xs tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                >
                  <RotateCcw className="w-4 h-4" /> Play Again (200 XP)
                </button>
                <Link
                  to="/play-zone/puzzles"
                  className="py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black uppercase text-xs tracking-wider transition-all flex items-center justify-center gap-2"
                >
                  Daily Puzzles
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      <GameEntryConfirmationModal
        isOpen={showFeeModal}
        onClose={() => setShowFeeModal(false)}
        config={GAME_XP_FEES.storm}
        onConfirm={() => {
          setShowFeeModal(false);
          handleStartGame();
        }}
      />
    </div>
  );
}
