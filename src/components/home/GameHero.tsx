import { useState, useCallback, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Chess, Square } from 'chess.js';
import { Zap, Flame, Trophy, RotateCcw, ArrowRight } from 'lucide-react';
import ChessBoard from '../ChessBoard';
import { usePlayAuth } from '../../context/PlayAuthContext';

// Black: king g8, pawns f7, g7, h7. White: rook e1, king g1, pawns f2, g2, h2. White to move; Re8#.
const PUZZLE_FEN = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';

type PuzzleStatus = 'idle' | 'solved' | 'wrong';

function LionMascot() {
  return (
    <svg
      width="56"
      height="56"
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Mane */}
      <circle cx="32" cy="33" r="25" fill="#c2410c" />
      <circle cx="15" cy="20" r="8" fill="#ea580c" />
      <circle cx="49" cy="20" r="8" fill="#ea580c" />
      <circle cx="11" cy="34" r="8" fill="#ea580c" />
      <circle cx="53" cy="34" r="8" fill="#ea580c" />
      <circle cx="20" cy="50" r="8" fill="#ea580c" />
      <circle cx="44" cy="50" r="8" fill="#ea580c" />
      <circle cx="32" cy="11" r="8" fill="#ea580c" />
      {/* Ears */}
      <circle cx="19" cy="20" r="6" fill="#f97316" />
      <circle cx="45" cy="20" r="6" fill="#f97316" />
      <circle cx="19" cy="20" r="3" fill="#fed7aa" />
      <circle cx="45" cy="20" r="3" fill="#fed7aa" />
      {/* Face */}
      <circle cx="32" cy="34" r="18" fill="#f97316" />
      {/* Muzzle */}
      <ellipse cx="32" cy="40" rx="9" ry="6.5" fill="#ffedd5" />
      {/* Eyes */}
      <circle cx="25" cy="31" r="2.7" fill="#0b1220" />
      <circle cx="39" cy="31" r="2.7" fill="#0b1220" />
      <circle cx="25.9" cy="30.1" r="0.9" fill="#ffffff" />
      <circle cx="39.9" cy="30.1" r="0.9" fill="#ffffff" />
      {/* Nose & Smile */}
      <path d="M29 37.5h6L32 41.2l-3-3.7z" fill="#0b1220" />
      <path
        d="M28.5 43c1 1.4 2.2 1.8 3.5 1.8s2.5-.4 3.5-1.8"
        stroke="#0b1220"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function GameHero() {
  const { user, userProfile } = usePlayAuth();
  const [chess, setChess] = useState<Chess>(() => new Chess(PUZZLE_FEN));
  const [status, setStatus] = useState<PuzzleStatus>('idle');
  const [boardVersion, setBoardVersion] = useState(0);
  const resetTimerRef = useRef<number | null>(null);

  const isSignedIn = Boolean(userProfile && user && !user.isAnonymous);
  const streakCount = isSignedIn && typeof userProfile?.streak === 'number' ? userProfile.streak : 0;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const resetPuzzle = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setChess(new Chess(PUZZLE_FEN));
    setStatus('idle');
    setBoardVersion((v) => v + 1);
  }, []);

  const handleMove = useCallback((from: Square, to: Square) => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    const next = new Chess(PUZZLE_FEN);
    const move = next.move({ from, to, promotion: 'q' });
    if (!move) {
      setChess(new Chess(PUZZLE_FEN));
      setBoardVersion((v) => v + 1);
      return;
    }

    setChess(next);

    if (from === 'e1' && to === 'e8' && next.isCheckmate()) {
      setStatus('solved');
      return;
    }

    setStatus('wrong');
    resetTimerRef.current = window.setTimeout(() => {
      setChess(new Chess(PUZZLE_FEN));
      setBoardVersion((v) => v + 1);
      resetTimerRef.current = null;
    }, 650);
  }, []);

  return (
    <section className="bg-[#0b1220] py-12 sm:py-16 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#111a2e] border border-[#1e293b] text-xs sm:text-sm font-semibold text-[#e2e8f0]">
              <span className="w-2 h-2 rounded-full bg-[#22c55e] shrink-0" aria-hidden="true" />
              <span>Free to play · Kids and beginners · English and Hindi voices</span>
            </div>

            <h1 className="font-game text-5xl sm:text-6xl lg:text-7xl leading-[0.98] tracking-tight text-white">
              <span className="block">LEARN CHESS.</span>
              <span className="block text-[#22c55e]">LEVEL UP</span>
              <span className="block">EVERY DAY.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#94a3b8] max-w-xl leading-relaxed">
              Start from your very first move with guided lessons, solve daily puzzles, earn XP, and play in weekly tournaments built for kids and beginners.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-1">
              <Link
                to="/learn"
                className="game-btn game-btn-green px-7 py-4 text-sm sm:text-base"
              >
                START LEARNING FREE
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                to="/play-zone"
                className="game-btn game-btn-dark px-7 py-4 text-sm sm:text-base"
              >
                PLAY A GAME
              </Link>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs sm:text-sm font-semibold text-[#e2e8f0]">
              <div className="inline-flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#111a2e] border border-[#1e293b] flex items-center justify-center text-[#fbbf24]">
                  <Zap className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>XP for every puzzle</span>
              </div>

              <div className="inline-flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#111a2e] border border-[#1e293b] flex items-center justify-center text-[#f97316]">
                  <Flame className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>Daily streaks</span>
              </div>

              <div className="inline-flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#111a2e] border border-[#1e293b] flex items-center justify-center text-[#a78bfa]">
                  <Trophy className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>Weekly tournaments</span>
              </div>
            </div>
          </div>

          {/* Right Column: Puzzle of the Day Card */}
          <div className="lg:col-span-5">
            <div className="relative bg-[#111a2e] border border-[#1e293b] rounded-[24px] p-4 sm:p-6">
              {/* Tilted orange streak sticker: only shown when signed in with an active streak */}
              {streakCount > 0 && (
                <div className="absolute -top-4 -right-2 sm:-right-4 z-20 rotate-3 bg-[#f97316] text-[#0b1220] px-3.5 py-1.5 rounded-[12px] border-2 border-[#0b1220] shadow-[0_4px_0_#9a3412] font-game text-xs sm:text-sm tracking-wide">
                  {streakCount} DAY STREAK
                </div>
              )}

              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#fbbf24] block">
                    INTERACTIVE BOARD
                  </span>
                  <h2 className="font-game text-xl sm:text-2xl text-white leading-tight">
                    PUZZLE OF THE DAY
                  </h2>
                </div>

                {status === 'solved' && (
                  <button
                    type="button"
                    onClick={resetPuzzle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0b1220] border border-[#1e293b] text-xs font-bold text-[#e2e8f0] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Replay
                  </button>
                )}
              </div>

              {/* Status Banner */}
              {status !== 'idle' && (
                <div
                  role="status"
                  className={`mb-3 px-4 py-2.5 rounded-[14px] text-sm font-extrabold flex items-center justify-between ${
                    status === 'solved'
                      ? 'bg-[#22c55e] text-[#0b1220]'
                      : 'bg-[#f97316] text-[#0b1220]'
                  }`}
                >
                  <span className="font-game text-base">
                    {status === 'solved' ? 'Checkmate! +20 XP' : 'Try again'}
                  </span>
                  {status === 'wrong' && (
                    <span className="text-xs font-bold">Resetting...</span>
                  )}
                </div>
              )}

              {/* Existing ChessBoard Component */}
              <div className="w-full">
                <ChessBoard
                  key={boardVersion}
                  chess={chess}
                  orientation="white"
                  onMove={handleMove}
                  interactive={status !== 'solved'}
                  theme="green"
                  movableColor="white"
                />
              </div>

              {/* Lion Mascot & Speech Bubble */}
              <div className="mt-4 flex items-center gap-3.5">
                <LionMascot />
                <div className="relative flex-1 bg-[#0b1220] border border-[#1e293b] rounded-[16px] px-4 py-3">
                  <div
                    className="w-2.5 h-2.5 bg-[#0b1220] border-l border-b border-[#1e293b] rotate-45 absolute -left-[6px] top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <p className="text-xs sm:text-sm font-semibold text-[#e2e8f0] leading-snug">
                    {status === 'solved'
                      ? 'Checkmate! +20 XP'
                      : status === 'wrong'
                      ? 'Try again'
                      : 'White to move. Can you checkmate in one?'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
