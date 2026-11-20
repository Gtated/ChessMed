import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Chess, Square } from 'chess.js';
import { 
  Trophy, 
  ArrowLeft, 
  RotateCcw, 
  Lightbulb, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle, 
  Volume2, 
  VolumeX, 
  Sparkles,
  Zap
} from 'lucide-react';
import ChessBoard from '../../components/ChessBoard';
import SEO from '../../components/SEO';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { 
  getDailyLichessPuzzle, 
  getNextLichessPuzzle, 
  ParsedLichessPuzzle 
} from '../../services/lichessPuzzleService';
import { submitLichessPuzzleAttempt, recordLichessPuzzleMistake } from '../../lib/chessFirebase';
import { puzzleAudio } from '../../lib/puzzleAudio';
import GameEntryConfirmationModal, { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { isNativePlatform } from '../../lib/devicePlatform';

type PuzzleMode = 'daily' | 'infinite';

export default function LichessPuzzleArena() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const [showFeeModal, setShowFeeModal] = useState<boolean>(false);
  const [pendingNextMode, setPendingNextMode] = useState<PuzzleMode | null>(null);

  // State
  const [mode, setMode] = useState<PuzzleMode>('daily');
  const [loading, setLoading] = useState<boolean>(true);
  const [puzzleData, setPuzzleData] = useState<ParsedLichessPuzzle | null>(null);
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isOpponentThinking, setIsOpponentThinking] = useState<boolean>(false);
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [mistakes, setMistakes] = useState<number>(0);
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [hintText, setHintText] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'info' | 'error' | 'success' }>({
    text: '',
    type: 'info'
  });
  const [isMuted, setIsMuted] = useState<boolean>(puzzleAudio.getIsMuted());
  const [earnedXp, setEarnedXp] = useState<number | null>(null);
  const [deductedXp, setDeductedXp] = useState<number | null>(null);
  const [alreadySolvedToday, setAlreadySolvedToday] = useState<boolean>(false);

  // Sync ref for chess instance to prevent race conditions during opponent responses
  const chessRef = useRef<Chess>(chess);
  useEffect(() => {
    chessRef.current = chess;
  }, [chess]);

  // Check if today's daily puzzle was already solved
  useEffect(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const solvedToday = localStorage.getItem(`chessmed_daily_lichess_${todayStr}`);
    if (solvedToday) {
      setAlreadySolvedToday(true);
    }
  }, []);

  // Load puzzle
  const loadPuzzle = useCallback(async (targetMode: PuzzleMode) => {
    setLoading(true);
    setIsSolved(false);
    setMistakes(0);
    setHintLevel(0);
    setHintText('');
    setEarnedXp(null);
    setCurrentStep(0);
    setIsOpponentThinking(false);

    try {
      const parsed = targetMode === 'daily' 
        ? await getDailyLichessPuzzle() 
        : await getNextLichessPuzzle();

      setPuzzleData(parsed);

      // Create new chess instance and load initial board position
      const newChess = new Chess(parsed.initialFen);
      chessRef.current = newChess;
      setChess(newChess);

      setStatusMessage({
        text: `${parsed.playerColor === 'white' ? 'White' : 'Black'} to move — find the best tactical move!`,
        type: 'info'
      });
    } catch (err) {
      console.error("Failed to load Lichess puzzle:", err);
      setStatusMessage({
        text: 'Failed to load puzzle from Lichess. Please try again.',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  }, []);

  // Initialize on mount or mode change
  useEffect(() => {
    loadPuzzle(mode);
  }, [mode, loadPuzzle]);

  // Toggle sound
  const handleToggleMute = () => {
    const muted = puzzleAudio.toggleMute();
    setIsMuted(muted);
  };

  // Reset current puzzle to initial position
  const handleReset = () => {
    if (!puzzleData) return;
    const resetChess = new Chess(puzzleData.initialFen);
    chessRef.current = resetChess;
    setChess(resetChess);
    setCurrentStep(0);
    setIsSolved(false);
    setHintLevel(0);
    setHintText('');
    setStatusMessage({
      text: `Position reset. ${puzzleData.playerColor === 'white' ? 'White' : 'Black'} to move.`,
      type: 'info'
    });
  };

  // Request progressive hint
  const handleRequestHint = () => {
    if (!puzzleData || isSolved || currentStep >= puzzleData.solution.length) return;

    puzzleAudio.playHint();
    const nextLevel = hintLevel + 1;
    setHintLevel(nextLevel);

    const targetUci = puzzleData.solution[currentStep];
    const fromSquare = targetUci.substring(0, 2);
    const toSquare = targetUci.substring(2, 4);

    if (nextLevel === 1) {
      // Level 1: Reveal the piece that needs to move
      const currentBoard = chessRef.current.board();
      let pieceName = 'piece';
      for (const row of currentBoard) {
        for (const sq of row) {
          if (sq && sq.square === fromSquare) {
            const names: Record<string, string> = {
              p: 'Pawn',
              n: 'Knight',
              b: 'Bishop',
              r: 'Rook',
              q: 'Queen',
              k: 'King'
            };
            pieceName = names[sq.type] || 'piece';
            break;
          }
        }
      }
      setHintText(`Hint 1: Look closely at your ${pieceName} on ${fromSquare.toUpperCase()}.`);
    } else if (nextLevel === 2) {
      // Level 2: Reveal tactical theme
      const themesJoined = puzzleData.themes.slice(0, 3).join(', ');
      setHintText(`Hint 2: Tactical motive involves [${themesJoined}]. The piece goes towards ${toSquare.toUpperCase()}.`);
    } else {
      // Level 3: Reveal exact move
      setHintText(`Solution: Play ${fromSquare.toUpperCase()} to ${toSquare.toUpperCase()}!`);
    }
  };

  // Handle player's move on the board
  const handleMove = async (from: Square, to: Square, promotion?: string) => {
    if (!puzzleData || isSolved || isOpponentThinking) return;

    const currentExpectedUci = puzzleData.solution[currentStep];
    if (!currentExpectedUci) return;

    // Build UCI string for the made move
    let playedUci = `${from}${to}`;
    if (promotion) {
      playedUci += promotion.toLowerCase();
    } else {
      // Check if auto-promotion to Queen applies
      const piece = chessRef.current.get(from);
      if (piece && piece.type === 'p' && (to[1] === '8' || to[1] === '1')) {
        playedUci += 'q';
      }
    }

    // Verify if move matches Lichess verified solution or delivers checkmate
    let isCorrect = playedUci === currentExpectedUci;
    if (!isCorrect) {
      try {
        const altChess = new Chess(chessRef.current.fen());
        const altRes = altChess.move({
          from,
          to,
          promotion: playedUci.length > 4 ? playedUci[4] : undefined
        });
        if (altRes && (altChess.isCheckmate() || altChess.isGameOver())) {
          isCorrect = true;
        }
      } catch {}
    }

    if (isCorrect) {
      // 1. Legitimate move played! Apply to chess instance
      const moveRes = chessRef.current.move({
        from,
        to,
        promotion: playedUci.length > 4 ? playedUci[4] : undefined
      });

      if (!moveRes) {
        console.warn("Valid solution move failed chess.js validation:", playedUci);
        return;
      }

      // Re-trigger React state update with cloned chess
      const updatedChess = new Chess(chessRef.current.fen());
      chessRef.current = updatedChess;
      setChess(updatedChess);
      puzzleAudio.playCorrect();

      const nextStepIndex = currentStep + 1;
      setCurrentStep(nextStepIndex);

      // Check if the puzzle is fully solved!
      if (nextStepIndex >= puzzleData.solution.length || updatedChess.isCheckmate() || updatedChess.isGameOver()) {
        setIsSolved(true);
        puzzleAudio.playVictory();
        setStatusMessage({
          text: 'Tactical Puzzle Solved! Outstanding tactical execution.',
          type: 'success'
        });

        // Award XP if logged in
        if (user && userProfile) {
          try {
            const isDailyChallenge = mode === 'daily';
            const res = await submitLichessPuzzleAttempt(
              user.uid,
              userProfile,
              puzzleData.puzzleId,
              puzzleData.rating,
              isDailyChallenge
            );
            setEarnedXp(res.pointsAwarded);
            if (isDailyChallenge) {
              setAlreadySolvedToday(true);
            }
            refreshProfile();
          } catch (e) {
            console.warn("Failed saving puzzle XP to Firebase:", e);
          }
        }
      } else {
        // Puzzle has continuing opponent response
        setStatusMessage({
          text: 'Best move! Computer is responding...',
          type: 'success'
        });
        setIsOpponentThinking(true);

        // Play opponent response with natural delay
        setTimeout(() => {
          const oppUci = puzzleData.solution[nextStepIndex];
          if (oppUci) {
            const oppFrom = oppUci.substring(0, 2) as Square;
            const oppTo = oppUci.substring(2, 4) as Square;
            const oppPromo = oppUci.length > 4 ? oppUci[4] : undefined;

            chessRef.current.move({
              from: oppFrom,
              to: oppTo,
              promotion: oppPromo
            });

            const oppUpdated = new Chess(chessRef.current.fen());
            chessRef.current = oppUpdated;
            setChess(oppUpdated);
            puzzleAudio.playMove();

            const afterOppStep = nextStepIndex + 1;
            if (afterOppStep >= puzzleData.solution.length || oppUpdated.isGameOver()) {
              setIsSolved(true);
              puzzleAudio.playVictory();
              setIsOpponentThinking(false);
              setStatusMessage({
                text: 'Tactical Puzzle Solved! Outstanding tactical execution.',
                type: 'success'
              });
            } else {
              setCurrentStep(afterOppStep);
              setIsOpponentThinking(false);
              setStatusMessage({
                text: `Computer played ${oppFrom.toUpperCase()}-${oppTo.toUpperCase()}. Find the continuation!`,
                type: 'info'
              });
            }
          }
        }, 500);
      }
    } else {
      // Wrong move! Revert board back to valid state
      puzzleAudio.playIncorrect();
      setMistakes(prev => prev + 1);
      
      // Re-instantiate chess board at the current valid step FEN
      const revertChess = new Chess(chessRef.current.fen());
      chessRef.current = revertChess;
      setChess(revertChess);

      // Deduct XP on mistake if user is signed in
      if (user && userProfile) {
        recordLichessPuzzleMistake(user.uid, userProfile, puzzleData.puzzleId, 10)
          .then(res => {
            if (res.pointsDeducted > 0) {
              setDeductedXp(res.pointsDeducted);
              refreshProfile();
            }
          })
          .catch(e => console.warn("Failed recording mistake deduction:", e));

        setStatusMessage({
          text: 'Incorrect move! -10 XP deducted. Study the position and try again!',
          type: 'error'
        });
      } else {
        setStatusMessage({
          text: 'Incorrect move! (-10 XP penalty applies when signed in). Study the position and try again!',
          type: 'error'
        });
      }
    }
  };

  return (
    <div className="native-puzzle-screen min-h-screen bg-slate-950 text-white pt-20 sm:pt-24 pb-24 px-3 sm:px-6 select-none">
      <SEO 
        title="Tactical Chess Puzzles | ChessMed"
        description="Solve tactical chess puzzles with interactive hints, resets, and unlimited practice."
      />

      <div className="max-w-xl mx-auto flex flex-col items-center">
        {/* Top Header Bar: Clean Back button + Mode Switcher + Sound Toggle */}
        <div className="native-puzzle-header w-full max-w-[500px] flex items-center justify-between gap-2 mb-3">
          <Link 
            to="/play-zone" 
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white bg-slate-900/90 border border-slate-800 px-3 py-2 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Hub</span>
          </Link>

          {/* Mode Switcher */}
          <div className="flex bg-slate-900/90 border border-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'daily' 
                  ? 'bg-emerald-500 text-white shadow-sm' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Daily
            </button>
            <button
              onClick={() => setMode('infinite')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'infinite' 
                  ? 'bg-emerald-500 text-white shadow-sm' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Practice
            </button>
            <Link
              to="/play-zone/storm"
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 transition-all"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Storm</span>
            </Link>
          </div>

          {/* Sound Toggle */}
          <button
            onClick={handleToggleMute}
            className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            title={isMuted ? "Unmute sound" : "Mute sound"}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>

        {/* Minimalist Turn & Info Bar */}
        <div className="w-full max-w-[500px] flex items-center justify-between mb-2 px-1 text-xs">
          <div className="flex items-center gap-2">
            <div className={`w-3.5 h-3.5 rounded-full border shadow-sm ${
              puzzleData?.playerColor === 'white' ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-600'
            }`} />
            <span className="font-bold text-slate-200 uppercase tracking-wider text-[11px]">
              {isSolved ? (
                <span className="text-emerald-400 font-black">Puzzle Solved!</span>
              ) : isOpponentThinking ? (
                <span className="text-amber-400 font-black animate-pulse">Opponent moving...</span>
              ) : (
                `${puzzleData?.playerColor === 'white' ? 'White' : 'Black'} to move`
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {puzzleData?.setupMoveSan && (
              <span className="text-[11px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded-md">
                Last: <strong className="text-amber-300">{puzzleData.setupMoveSan}</strong>
              </span>
            )}
            {puzzleData?.rating && (
              <span className="text-[11px] font-mono text-slate-400">
                ⚡ {puzzleData.rating}
              </span>
            )}
          </div>
        </div>

        {/* Centered Chessboard */}
        <div className={`native-puzzle-board relative w-full max-w-[500px] mx-auto rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-800/80 bg-slate-900/60 shadow-2xl p-1 sm:p-2 mb-3 ${loading ? 'is-loading' : ''}`}>
          {loading && (
            <div className="native-puzzle-loading absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md p-6 text-center" role={isNativePlatform() ? 'status' : undefined} aria-live={isNativePlatform() ? 'polite' : undefined}>
              <div className="bg-slate-900/80 border border-slate-800 p-6 rounded-3xl max-w-xs w-full space-y-3 shadow-2xl">
                <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
                  <div className="absolute inset-0 border-3 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
                  <Sparkles className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase text-white tracking-wider">Loading Tactical Puzzle</h4>
                  <p className="text-[11px] text-slate-400 font-semibold mt-1">Fetching position from Lichess...</p>
                </div>
              </div>
            </div>
          )}

          {puzzleData && (
            <ChessBoard
              key={puzzleData.puzzleId}
              chess={chess}
              orientation={puzzleData.playerColor}
              onMove={handleMove}
              interactive={!isSolved && !isOpponentThinking && !loading}
              movableColor={puzzleData.playerColor}
              theme="green"
            />
          )}

          {/* Solved Overlay */}
          {isSolved && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-md p-6 text-center animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mb-3 shadow-xl">
                <Trophy className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-display font-black uppercase text-white italic tracking-tight mb-1">
                Puzzle Solved!
              </h3>
              
              {earnedXp !== null && earnedXp > 0 && (
                <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-emerald-400 font-black text-xs mb-4">
                  <Sparkles className="w-3.5 h-3.5" /> +{earnedXp} XP Earned
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => {
                    loadPuzzle(mode === 'daily' ? 'infinite' : mode);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 text-white font-black uppercase text-xs tracking-wider hover:brightness-110 shadow-lg shadow-emerald-500/25 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>Next Puzzle</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={handleReset}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold uppercase text-xs tracking-wider hover:text-white transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Replay
                </button>
              </div>
            </div>
          )}
        </div>

        {/* The 3 Core Action Controls: Get Hint, Reset, Next Puzzle */}
        <div className="native-puzzle-actions w-full max-w-[500px] grid grid-cols-3 gap-2 sm:gap-3 mb-3">
          <button
            onClick={handleRequestHint}
            disabled={isSolved || loading || hintLevel >= 3}
            className="py-3 px-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 font-bold uppercase text-[11px] sm:text-xs tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
            title="Get tactical hint"
          >
            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">{hintLevel === 0 ? 'Get Hint' : hintLevel === 1 ? 'Hint 2' : 'Solution'}</span>
          </button>

          <button
            onClick={handleReset}
            disabled={loading}
            className="py-3 px-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 hover:text-white font-bold uppercase text-[11px] sm:text-xs tracking-wider transition-all disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
            title="Reset position to start"
          >
            <RotateCcw className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Reset</span>
          </button>

          <button
            onClick={() => loadPuzzle('infinite')}
            disabled={loading}
            className="py-3 px-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-white font-black uppercase text-[11px] sm:text-xs tracking-wider shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            title="Load next tactical puzzle"
          >
            <span>Next Puzzle</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Hint Box (Shown only when hint is requested) */}
        {hintText && (
          <div className="w-full max-w-[500px] mb-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center gap-2 animate-fade-in">
            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{hintText}</span>
          </div>
        )}

        {/* Compact Status Feedback Message */}
        {statusMessage.text && (
          <div className={`w-full max-w-[500px] p-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : statusMessage.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-slate-900/80 border-slate-800 text-slate-400'
          }`}>
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <div className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
            )}
            <span className="truncate">{statusMessage.text}</span>
          </div>
        )}
      </div>

      <GameEntryConfirmationModal
        isOpen={showFeeModal}
        onClose={() => {
          setShowFeeModal(false);
          setPendingNextMode(null);
        }}
        config={GAME_XP_FEES.puzzles}
        onConfirm={() => {
          const nextTarget = pendingNextMode || (mode === 'daily' ? 'infinite' : mode);
          setShowFeeModal(false);
          setPendingNextMode(null);
          loadPuzzle(nextTarget);
        }}
      />
    </div>
  );
}
