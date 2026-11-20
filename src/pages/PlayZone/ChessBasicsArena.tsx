import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, 
  Star, 
  RotateCcw, 
  Lightbulb, 
  ChevronRight, 
  CheckCircle, 
  Award, 
  Trophy, 
  Sparkles,
  BookOpen,
  Volume2,
  VolumeX,
  Share2,
  HelpCircle,
  Play,
  AlertTriangle,
  XCircle,
  FastForward
} from 'lucide-react';
import { 
  CHESS_BASICS_TOPICS, 
  ChessBasicsTopic, 
  ChessBasicsStage, 
  UserBasicsProgress 
} from '../../data/chessBasicsData';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { updateUserProfile, addActivityLog } from '../../lib/chessFirebase';

// Synthesizer audio effects for learning
class LearnAudioSynth {
  private ctx: AudioContext | null = null;
  private soundEnabled: boolean = true;

  constructor() {
    // Initialized on user interaction
  }

  public setEnabled(val: boolean) {
    this.soundEnabled = val;
  }

  public isEnabled(): boolean {
    return this.soundEnabled;
  }

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public playMove() {
    if (!this.soundEnabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } catch {
      // Audio playback fallback
    }
  }

  public playSelect() {
    if (!this.soundEnabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(now + 0.06);
    } catch {
      // Audio playback fallback
    }
  }

  public playStarCollect() {
    if (!this.soundEnabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.setValueAtTime(880.00, now + 0.08); // A5
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(now + 0.35);
    } catch {
      // Audio playback fallback
    }
  }

  public playStageComplete() {
    if (!this.soundEnabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      freqs.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.2, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.09 + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.25);
      });
    } catch {
      // Audio playback fallback
    }
  }

  public playError() {
    if (!this.soundEnabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.linearRampToValueAtTime(110, now + 0.15);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // Audio playback fallback
    }
  }

  public playFail() {
    if (!this.soundEnabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      // Low descending two-tone fail buzz
      [0, 1].forEach(idx => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(idx === 0 ? 140 : 100, now + idx * 0.16);
        gain.gain.setValueAtTime(0.25, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.16 + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.2);
      });
    } catch {
      // Audio playback fallback
    }
  }
}

const synth = new LearnAudioSynth();

// Helper to convert standard square (e.g. "e4") to [row, col] on an 8x8 grid (row 0 is rank 8, col 0 is file a)
function squareToCoord(square: string): { r: number; c: number } {
  const file = square.charCodeAt(0) - 97; // a -> 0, b -> 1, ..., h -> 7
  const rank = parseInt(square[1], 10); // 1 -> 7, 8 -> 0
  const row = 8 - rank;
  return { r: row, c: file };
}

function coordToSquare(r: number, c: number): string {
  const file = String.fromCharCode(97 + c);
  const rank = 8 - r;
  return `${file}${rank}`;
}

export default function ChessBasicsArena() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Progress tracked locally (0 reads/writes unless logged in + stage completed)
  const [progress, setProgress] = useState<UserBasicsProgress>(() => {
    try {
      const saved = localStorage.getItem('chessmed_basics_progress');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Current active topic and stage
  const topicIdParam = searchParams.get('topic') || CHESS_BASICS_TOPICS[0].id;
  const currentTopic = useMemo(() => {
    return CHESS_BASICS_TOPICS.find(t => t.id === topicIdParam) || CHESS_BASICS_TOPICS[0];
  }, [topicIdParam]);

  const [currentStageIdx, setCurrentStageIdx] = useState(0);
  const activeStage: ChessBasicsStage = currentTopic.stages[currentStageIdx] || currentTopic.stages[0];

  // Dynamic stage state
  const [piecePos, setPiecePos] = useState<string>(activeStage.startSquare);
  const [collectedTargets, setCollectedTargets] = useState<string[]>([]);
  const [movesCount, setMovesCount] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [isFailed, setIsFailed] = useState<boolean>(false);
  const [failReason, setFailReason] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [earnedStars, setEarnedStars] = useState<number>(0);
  const [selectedPiece, setSelectedPiece] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [syncingXp, setSyncingXp] = useState<boolean>(false);
  const [autoAdvanceCountdown, setAutoAdvanceCountdown] = useState<number | null>(null);

  const autoAdvanceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Sync sound settings
  useEffect(() => {
    synth.setEnabled(soundOn);
  }, [soundOn]);

  // Clean up auto-advance timers on unmount or stage change
  const clearAutoAdvanceTimers = () => {
    if (autoAdvanceTimeoutRef.current) {
      clearTimeout(autoAdvanceTimeoutRef.current);
      autoAdvanceTimeoutRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setAutoAdvanceCountdown(null);
  };

  useEffect(() => {
    return () => {
      clearAutoAdvanceTimers();
    };
  }, []);

  // Load stage setup whenever topic or stage index changes
  useEffect(() => {
    clearAutoAdvanceTimers();
    if (activeStage) {
      setPiecePos(activeStage.startSquare);
      setCollectedTargets([]);
      setMovesCount(0);
      setIsCompleted(false);
      setIsFailed(false);
      setFailReason('');
      setShowHint(false);
      setEarnedStars(0);
      setSelectedPiece(false);
    }
  }, [activeStage]);

  // Persist progress to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('chessmed_basics_progress', JSON.stringify(progress));
    } catch (e) {
      console.warn("Could not save basics progress to localStorage:", e);
    }
  }, [progress]);

  // Calculate total stars earned across all topics
  const totalStarsEarned = useMemo(() => {
    return Object.values(progress).reduce((acc: number, p) => acc + ((p as any)?.stars || 0), 0);
  }, [progress]);

  const totalPossibleStars = useMemo(() => {
    return CHESS_BASICS_TOPICS.reduce((acc, t) => acc + t.stages.length * 3, 0);
  }, []);

  // Compute legal destination squares for the active piece from current square
  const legalDestinations = useMemo(() => {
    if (!activeStage) return [];
    const fromCoord = squareToCoord(piecePos);
    const dests: string[] = [];
    const obstaclesSet = new Set(activeStage.obstacles || []);
    const enemiesMap = new Map((activeStage.enemyPieces || []).map(e => [e.square, e.piece]));

    const isBlocked = (sq: string) => obstaclesSet.has(sq);

    // Directional ray caster for slider pieces
    const addRays = (dirs: [number, number][]) => {
      for (const [dr, dc] of dirs) {
        let currR = fromCoord.r + dr;
        let currC = fromCoord.c + dc;
        while (currR >= 0 && currR < 8 && currC >= 0 && currC < 8) {
          const sq = coordToSquare(currR, currC);
          if (isBlocked(sq)) {
            break; // Stop at obstacle
          }
          dests.push(sq);
          if (enemiesMap.has(sq)) {
            break; // Can capture enemy, but cannot slide past it
          }
          currR += dr;
          currC += dc;
        }
      }
    };

    switch (activeStage.pieceType) {
      case 'r': // Rook: 4 orthogonal rays
        addRays([[-1, 0], [1, 0], [0, -1], [0, 1]]);
        break;

      case 'b': // Bishop: 4 diagonal rays
        addRays([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
        break;

      case 'q': // Queen: 8 rays (orthogonal + diagonal)
        addRays([[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]);
        break;

      case 'k': // King: 1 step in any direction
        {
          const kingOffsets = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
          for (const [dr, dc] of kingOffsets) {
            const r = fromCoord.r + dr;
            const c = fromCoord.c + dc;
            if (r >= 0 && r < 8 && c >= 0 && c < 8) {
              const sq = coordToSquare(r, c);
              if (!isBlocked(sq)) {
                dests.push(sq);
              }
            }
          }
        }
        break;

      case 'n': // Knight: 8 L-shaped jumps (can jump over obstacles)
        {
          const knightOffsets = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
          ];
          for (const [dr, dc] of knightOffsets) {
            const r = fromCoord.r + dr;
            const c = fromCoord.c + dc;
            if (r >= 0 && r < 8 && c >= 0 && c < 8) {
              const sq = coordToSquare(r, c);
              if (!isBlocked(sq)) {
                dests.push(sq);
              }
            }
          }
        }
        break;

      case 'p': // Pawn: moves forward 1 (or 2 from start), captures diagonally forward
        {
          const forwardDir = activeStage.pieceColor === 'w' ? -1 : 1;
          const startRankRow = activeStage.pieceColor === 'w' ? 6 : 1; // Rank 2 for white, Rank 7 for black

          // 1 square forward
          const f1R = fromCoord.r + forwardDir;
          const f1C = fromCoord.c;
          if (f1R >= 0 && f1R < 8) {
            const f1Sq = coordToSquare(f1R, f1C);
            // In basics exercises, star targets or empty squares are reachable
            if (!isBlocked(f1Sq) && !enemiesMap.has(f1Sq)) {
              dests.push(f1Sq);

              // 2 squares forward if on starting rank and path is clear
              if (fromCoord.r === startRankRow) {
                const f2R = fromCoord.r + forwardDir * 2;
                const f2Sq = coordToSquare(f2R, f1C);
                if (!isBlocked(f2Sq) && !enemiesMap.has(f2Sq)) {
                  dests.push(f2Sq);
                }
              }
            }
          }

          // Diagonal captures (forward left and forward right)
          for (const dc of [-1, 1]) {
            const diagR = fromCoord.r + forwardDir;
            const diagC = fromCoord.c + dc;
            if (diagR >= 0 && diagR < 8 && diagC >= 0 && diagC < 8) {
              const diagSq = coordToSquare(diagR, diagC);
              // In basics pawn lessons, targets placed on diagonals or enemy pieces can be captured
              if (enemiesMap.has(diagSq) || activeStage.targets.includes(diagSq)) {
                dests.push(diagSq);
              }
            }
          }
        }
        break;
    }

    return dests;
  }, [activeStage, piecePos]);

  // Handle player clicking a square on the board
  const handleSquareClick = async (square: string) => {
    if (isCompleted || isFailed) return;

    // Clicking current piece square selects/deselects it
    if (square === piecePos) {
      setSelectedPiece(prev => {
        const next = !prev;
        if (next) synth.playSelect();
        return next;
      });
      return;
    }

    // If piece is not selected yet, ignore clicks on other squares
    if (!selectedPiece) {
      return;
    }

    // Check if target square is a legal move
    if (!legalDestinations.includes(square)) {
      synth.playError();
      return;
    }

    // Move is legal! Execute move
    synth.playMove();
    const newMovesCount = movesCount + 1;
    setMovesCount(newMovesCount);
    setPiecePos(square);
    setSelectedPiece(false); // Hide dots after move until piece is clicked again

    // Check if player landed on a target star or enemy piece
    let updatedCollected = [...collectedTargets];
    if (activeStage.targets.includes(square) && !updatedCollected.includes(square)) {
      synth.playStarCollect();
      updatedCollected.push(square);
      setCollectedTargets(updatedCollected);
    }

    // Check if all targets have been collected
    const allCollected = activeStage.targets.every(t => updatedCollected.includes(t));

    if (allCollected) {
      // Calculate stars earned (1-3 stars based on efficiency)
      let stars = 3;
      if (newMovesCount > activeStage.optimalMoves) {
        stars = newMovesCount === activeStage.optimalMoves + 1 ? 2 : 1;
      }

      setEarnedStars(stars);
      setIsCompleted(true);
      synth.playStageComplete();

      // Automatic progression to next stage: only auto-advance on 3-star runs,
      // allowing players who took an alternative route (1-2 stars) to choose between Replay and Next!
      clearAutoAdvanceTimers();
      if (stars === 3) {
        setAutoAdvanceCountdown(2);
        
        let secondsLeft = 2;
        countdownIntervalRef.current = setInterval(() => {
          secondsLeft -= 1;
          if (secondsLeft <= 0) {
            if (countdownIntervalRef.current) {
              clearInterval(countdownIntervalRef.current);
              countdownIntervalRef.current = null;
            }
          }
          setAutoAdvanceCountdown(Math.max(0, secondsLeft));
        }, 900);

        autoAdvanceTimeoutRef.current = setTimeout(() => {
          handleNextStage();
        }, 1900);
      } else {
        setAutoAdvanceCountdown(null);
      }

      // Update local progress
      const prevData = progress[activeStage.id];
      const bestStars = Math.max(prevData?.stars || 0, stars);
      const bestMoves = prevData ? Math.min(prevData.bestMoves, newMovesCount) : newMovesCount;

      const newProgress: UserBasicsProgress = {
        ...progress,
        [activeStage.id]: {
          completed: true,
          stars: bestStars,
          movesTaken: newMovesCount,
          bestMoves: bestMoves
        }
      };
      setProgress(newProgress);

      // Award XP to user profile if logged in (only first completion or better score)
      if (user && userProfile && (!prevData || stars > prevData.stars)) {
        try {
          setSyncingXp(true);
          const bonusXp = stars * 10;
          await addActivityLog({
            userId: user.uid,
            type: 'quiz_daily',
            title: `Mastered ${activeStage.title}! ♟️`,
            description: `Earned ${stars} ⭐ in Chess Basics (${currentTopic.title}) with ${newMovesCount} moves!`,
            points: bonusXp,
            timestamp: new Date()
          });

          const currentPoints = userProfile.points || 0;
          await updateUserProfile(user.uid, {
            points: currentPoints + bonusXp
          });

          if (refreshProfile) {
            await refreshProfile();
          }
        } catch (err) {
          console.error("Firebase sync error on basics complete:", err);
        } finally {
          setSyncingXp(false);
        }
      }
    } else {
      // Puzzle not yet completed — Check for Puzzle Failure conditions
      const remainingTargets = activeStage.targets.filter(t => !updatedCollected.includes(t));
      const currentCoord = squareToCoord(square);
      let failed = false;
      let reason = 'Puzzle Failed!';

      // 1. Specific pawn forward movement failure:
      // Pawns can only move and capture forward. If ALL remaining targets are behind the pawn
      // or mathematically unreachable (col distance > remaining forward row distance), pawn cannot reach them.
      if (!failed && activeStage.pieceType === 'p' && remainingTargets.length > 0) {
        const forwardDir = activeStage.pieceColor === 'w' ? -1 : 1;
        const canReachAnyTarget = remainingTargets.some(t => {
          const tCoord = squareToCoord(t);
          const rowDiff = (tCoord.r - currentCoord.r) * forwardDir; // must be strictly forward (> 0)
          if (rowDiff <= 0) return false;
          const colDiff = Math.abs(tCoord.c - currentCoord.c);
          return colDiff <= rowDiff;
        });

        if (!canReachAnyTarget) {
          failed = true;
          reason = 'Pawns can only move and capture forward! The remaining star can no longer be reached.';
        }
      }

      // 3. Checkmate in 1 topic:
      // In checkmate topic, each puzzle is strictly mate-in-one. If move was made but didn't solve it, it failed!
      if (!failed && currentTopic.id === 'checkmate') {
        failed = true;
        reason = 'That move is not checkmate. Try another attacking move!';
      }

      if (failed) {
        setIsFailed(true);
        setFailReason(reason);
        synth.playFail();
      }
    }
  };

  // Reset current stage
  const handleResetStage = () => {
    clearAutoAdvanceTimers();
    if (activeStage) {
      setPiecePos(activeStage.startSquare);
      setCollectedTargets([]);
      setMovesCount(0);
      setIsCompleted(false);
      setIsFailed(false);
      setFailReason('');
      setShowHint(false);
      setSelectedPiece(false);
    }
  };

  // Move to next stage in topic, or next topic
  const handleNextStage = () => {
    clearAutoAdvanceTimers();
    setIsFailed(false);
    setFailReason('');
    setIsCompleted(false);
    setSelectedPiece(false);
    if (currentStageIdx < currentTopic.stages.length - 1) {
      setCurrentStageIdx(prev => prev + 1);
    } else {
      // Find next topic
      const currentTopicIdx = CHESS_BASICS_TOPICS.findIndex(t => t.id === currentTopic.id);
      if (currentTopicIdx < CHESS_BASICS_TOPICS.length - 1) {
        const nextTopic = CHESS_BASICS_TOPICS[currentTopicIdx + 1];
        setSearchParams({ topic: nextTopic.id });
        setCurrentStageIdx(0);
      } else {
        // All lessons in chess basics cleared!
        setCurrentStageIdx(0);
      }
    }
  };

  // Topic selector change
  const handleSelectTopic = (topic: ChessBasicsTopic) => {
    setSearchParams({ topic: topic.id });
    setCurrentStageIdx(0);
  };

  // Piece graphic renderer helper
  const getPieceImage = (type: string, color: 'w' | 'b') => {
    const colorChar = color === 'w' ? 'w' : 'b';
    const pieceChar = type.toUpperCase();
    return `https://lichess1.org/assets/piece/cburnett/${colorChar}${pieceChar}.svg`;
  };

  return (
    <div className="min-h-screen bg-brand-primary text-white pt-24 pb-16 selection:bg-brand-accent selection:text-brand-primary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Navigation & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Link 
                to="/" 
                className="text-xs font-bold text-slate-400 hover:text-white transition-colors flex items-center gap-1 uppercase tracking-wider"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back Home
              </Link>
              <span className="text-slate-600">•</span>
              <span className="text-xs font-bold text-brand-accent uppercase tracking-widest flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" /> Free Interactive Chess School
              </span>
            </div>
            <h1 className="text-3xl md:text-5xl font-display font-black tracking-tight uppercase italic flex items-center gap-3">
              Chess <span className="text-brand-accent">Basics</span>
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-xl">
              Learn how the chess pieces move, capture targets, and deliver checkmate through step-by-step interactive puzzles.
            </p>
          </div>

          {/* Overall Stars & Stats Counter */}
          <div className="flex items-center gap-3">
            <div className="glass-card px-4 py-3 rounded-2xl border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Star className="w-5 h-5 fill-current" />
              </div>
              <div>
                <div className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Stars Earned</div>
                <div className="text-lg font-display font-black text-amber-400">
                  {totalStarsEarned} <span className="text-slate-600 text-xs font-normal">/ {totalPossibleStars}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setSoundOn(!soundOn)}
              className="p-3 rounded-xl glass-card border-white/10 hover:border-white/20 text-slate-400 hover:text-white transition-colors"
              title={soundOn ? "Mute Sound" : "Enable Sound"}
            >
              {soundOn ? <Volume2 className="w-5 h-5 text-emerald-400" /> : <VolumeX className="w-5 h-5 text-slate-500" />}
            </button>
          </div>
        </div>

        {/* Topics Carousel / Horizontal Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-4 custom-scrollbar mb-8 -mx-4 px-4 sm:mx-0 sm:px-0">
          {CHESS_BASICS_TOPICS.map((topic) => {
            const isActive = topic.id === currentTopic.id;
            const completedCount = topic.stages.filter(s => progress[s.id]?.completed).length;
            const isTopicCompleted = completedCount === topic.stages.length;

            return (
              <button
                key={topic.id}
                onClick={() => handleSelectTopic(topic)}
                className={`flex-shrink-0 px-4 py-3 rounded-2xl border transition-all flex items-center gap-3 text-left ${
                  isActive 
                    ? 'bg-slate-900 border-brand-accent shadow-lg shadow-brand-accent/10 text-white' 
                    : 'glass-card border-white/5 hover:border-white/20 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm ${
                  isActive ? 'bg-brand-accent text-brand-primary' : 'bg-white/5 text-slate-300'
                }`}>
                  {topic.iconPiece === 'swords' ? '⚔️' : topic.iconPiece === 'target' ? '🎯' : topic.iconPiece.toUpperCase()}
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                    {topic.title}
                    {isTopicCompleted && <CheckCircle className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400/20" />}
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium">
                    {completedCount} / {topic.stages.length} Cleared
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Main Interactive Stage Grid */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Area: Chess Board Interactive Canvas */}
          <div className="lg:col-span-7 xl:col-span-7 flex flex-col items-center">
            
            {/* Stage Progress & Level Step Markers */}
            <div className="w-full max-w-[500px] flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-widest text-slate-400">
                  Stage {currentStageIdx + 1} of {currentTopic.stages.length}
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-xs font-semibold text-brand-accent">
                  {activeStage.title}
                </span>
              </div>

              {/* Stage Step Indicator Dots */}
              <div className="flex items-center gap-1.5">
                {currentTopic.stages.map((stg, sIdx) => {
                  const isDone = progress[stg.id]?.completed;
                  const isCurr = sIdx === currentStageIdx;
                  return (
                    <button
                      key={stg.id}
                      onClick={() => setCurrentStageIdx(sIdx)}
                      className={`h-2.5 rounded-full transition-all ${
                        isCurr 
                          ? 'w-7 bg-brand-accent shadow-sm shadow-brand-accent/50' 
                          : isDone 
                            ? 'w-2.5 bg-emerald-500' 
                            : 'w-2.5 bg-slate-800 hover:bg-slate-700'
                      }`}
                      title={`${stg.title} (${isDone ? 'Completed' : 'Pending'})`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Interactive 8x8 Board Container */}
            <div className="relative w-full max-w-[500px] aspect-square bg-[#1e293b] border-4 border-slate-800 rounded-3xl overflow-hidden shadow-2xl p-2 select-none">
              
              {/* 8x8 Grid of Squares */}
              <div className="w-full h-full grid grid-cols-8 grid-rows-8 rounded-2xl overflow-hidden relative">
                {Array.from({ length: 64 }).map((_, idx) => {
                  const r = Math.floor(idx / 8);
                  const c = idx % 8;
                  const sq = coordToSquare(r, c);
                  const isDark = (r + c) % 2 === 1;

                  const isPieceHere = piecePos === sq;
                  const isLegalDest = legalDestinations.includes(sq);
                  const isTarget = activeStage.targets.includes(sq) && !collectedTargets.includes(sq);
                  const isCollectedTarget = collectedTargets.includes(sq);
                  const isObstacle = (activeStage.obstacles || []).includes(sq);
                  const enemy = (activeStage.enemyPieces || []).find(e => e.square === sq && !collectedTargets.includes(sq));
                  const friendly = (activeStage.extraFriendlyPieces || []).find(f => f.square === sq && f.square !== piecePos);

                  return (
                    <div
                      key={sq}
                      onClick={() => handleSquareClick(sq)}
                      className={`relative flex items-center justify-center transition-colors duration-150 ${
                        isDark ? 'bg-[#769656]' : 'bg-[#eeeed2]'
                      } ${
                        isPieceHere 
                          ? selectedPiece 
                            ? 'ring-inset ring-4 ring-amber-400/90 bg-amber-400/20 cursor-pointer' 
                            : 'cursor-pointer hover:ring-inset hover:ring-2 hover:ring-amber-400/60'
                          : ''
                      } ${
                        selectedPiece && isLegalDest ? 'cursor-pointer hover:brightness-105' : ''
                      }`}
                    >
                      {/* Legal Move Marker Dot - Only appears when piece is clicked */}
                      {selectedPiece && isLegalDest && !isTarget && !enemy && (
                        <div className="w-4 h-4 rounded-full bg-slate-900/35 pointer-events-none transition-transform hover:scale-125" />
                      )}

                      {/* Legal Capture Ring around Target - Only appears when piece is clicked */}
                      {selectedPiece && isLegalDest && (isTarget || enemy) && (
                        <div className="absolute inset-1 rounded-full border-4 border-amber-400/90 animate-pulse pointer-events-none" />
                      )}

                      {/* Target Star Marker */}
                      {isTarget && (
                        <motion.div 
                          initial={{ scale: 0.7 }}
                          animate={{ scale: [1, 1.15, 1] }}
                          transition={{ repeat: Infinity, duration: 1.8 }}
                          className="w-8 h-8 rounded-full bg-amber-400 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-400/50 pointer-events-none z-10"
                        >
                          <Star className="w-5 h-5 fill-slate-950" />
                        </motion.div>
                      )}

                      {/* Collected Target Glow effect */}
                      {isCollectedTarget && sq !== piecePos && (
                        <div className="w-3 h-3 rounded-full bg-amber-400/20 pointer-events-none" />
                      )}

                      {/* Obstacle Stone / Wall */}
                      {isObstacle && (
                        <div className="w-8 h-8 rounded-xl bg-slate-800 border-2 border-slate-700 flex items-center justify-center text-xs shadow-inner pointer-events-none">
                          🪨
                        </div>
                      )}

                      {/* Enemy Piece to Capture or Intersect */}
                      {enemy && (
                        <div className="w-10 h-10 flex items-center justify-center pointer-events-none z-10">
                          <img 
                            src={getPieceImage(enemy.piece[1].toLowerCase(), enemy.piece[0] as 'w' | 'b')} 
                            alt={enemy.piece} 
                            className="w-full h-full object-contain filter drop-shadow-md"
                          />
                        </div>
                      )}

                      {/* Extra Friendly Piece (e.g. King, Pawns, or Rooks in tactical setups) */}
                      {friendly && (
                        <div className="w-10 h-10 flex items-center justify-center pointer-events-none z-10">
                          <img 
                            src={getPieceImage(friendly.piece[1].toLowerCase(), friendly.piece[0] as 'w' | 'b')} 
                            alt={friendly.piece} 
                            className="w-full h-full object-contain filter drop-shadow-md opacity-95"
                          />
                        </div>
                      )}

                      {/* Active Learning Piece */}
                      {isPieceHere && (
                        <motion.div 
                          layoutId="learningPiece"
                          transition={{ type: "spring", stiffness: 350, damping: 25 }}
                          className={`w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center pointer-events-none z-20 transition-transform ${
                            selectedPiece ? 'scale-115 drop-shadow-xl' : 'scale-105'
                          }`}
                        >
                          <img 
                            src={getPieceImage(activeStage.pieceType, activeStage.pieceColor)} 
                            alt={activeStage.pieceType} 
                            className="w-full h-full object-contain filter drop-shadow-lg"
                          />
                        </motion.div>
                      )}

                      {/* Board coordinate labels on borders */}
                      {r === 7 && (
                        <span className={`absolute bottom-0.5 right-1 pointer-events-none text-[9px] font-bold font-mono ${
                          isDark ? 'text-[#eeeed2]/60' : 'text-[#769656]/90'
                        }`}>
                          {String.fromCharCode(97 + c)}
                        </span>
                      )}
                      {c === 0 && (
                        <span className={`absolute top-0.5 left-1 pointer-events-none text-[9px] font-bold font-mono ${
                          isDark ? 'text-[#eeeed2]/60' : 'text-[#769656]/90'
                        }`}>
                          {8 - r}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Completion Overlay Banner with Auto-Advance Countdown */}
              <AnimatePresence>
                {isCompleted && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="absolute inset-0 bg-slate-950/85 backdrop-blur-md rounded-3xl flex flex-col items-center justify-center p-6 text-center z-30"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", delay: 0.1 }}
                      className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 to-yellow-500 flex items-center justify-center text-slate-950 shadow-xl shadow-amber-400/30 mb-4"
                    >
                      <Trophy className="w-8 h-8" />
                    </motion.div>

                    <h3 className="text-2xl sm:text-3xl font-display font-black uppercase text-white tracking-wide mb-1">
                      Stage Completed!
                    </h3>
                    <p className="text-slate-400 text-xs max-w-xs mb-3">
                      {earnedStars === 3 
                        ? 'Masterclass! Optimal solution found!' 
                        : earnedStars === 2 
                          ? 'Well done! Solved with great tactical vision.' 
                          : 'Cleared! Try to find the shorter path next time.'}
                    </p>

                    {/* Star Rating Display */}
                    <div className="flex items-center gap-2 mb-4">
                      {[1, 2, 3].map((starIdx) => (
                        <motion.div
                          key={starIdx}
                          initial={{ scale: 0, rotate: -30 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ delay: 0.15 + starIdx * 0.1 }}
                        >
                          <Star className={`w-8 h-8 ${
                            starIdx <= earnedStars 
                              ? 'text-amber-400 fill-amber-400 filter drop-shadow-md' 
                              : 'text-slate-700'
                          }`} />
                        </motion.div>
                      ))}
                    </div>

                    <div className="text-xs text-slate-400 font-bold mb-4">
                      Moves taken: <span className="text-white font-mono">{movesCount}</span> (Optimal: {activeStage.optimalMoves})
                    </div>

                    {/* Auto-advance notification or alternative route advice */}
                    {autoAdvanceCountdown !== null ? (
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-brand-accent text-xs font-semibold mb-6">
                        <FastForward className="w-3.5 h-3.5 animate-pulse" />
                        <span>Next puzzle in {autoAdvanceCountdown ?? 1}s...</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-accent/10 border border-brand-accent/20 text-brand-accent text-xs font-medium mb-6">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>Nice route! Replay to aim for 3 stars, or continue forward.</span>
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleResetStage}
                        className="px-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" /> Replay
                      </button>

                      <button
                        onClick={handleNextStage}
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brand-accent to-amber-500 hover:brightness-110 text-brand-primary font-display font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-brand-accent/25 transition-all"
                      >
                        Next Now <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Puzzle Failed Overlay Banner */}
              <AnimatePresence>
                {isFailed && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="absolute inset-0 bg-slate-950/90 backdrop-blur-md rounded-3xl flex flex-col items-center justify-center p-6 text-center z-30"
                  >
                    <motion.div
                      initial={{ scale: 0, rotate: -20 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                      className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shadow-xl shadow-rose-500/20 mb-4"
                    >
                      <AlertTriangle className="w-8 h-8" />
                    </motion.div>

                    <h3 className="text-2xl sm:text-3xl font-display font-black uppercase text-white tracking-wide mb-1">
                      Puzzle Failed!
                    </h3>
                    <p className="text-rose-300 text-xs sm:text-sm max-w-xs mb-6 font-medium">
                      {failReason || 'The objective can no longer be reached with that move.'}
                    </p>

                    {/* Action buttons */}
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleResetStage}
                        className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 text-slate-950 font-display font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-rose-500/30 transition-all cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" /> Try Again
                      </button>

                      {activeStage.hint && (
                        <button
                          onClick={() => {
                            handleResetStage();
                            setShowHint(true);
                          }}
                          className="px-4 py-3 rounded-xl border border-white/10 hover:border-white/20 text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Lightbulb className="w-4 h-4 text-amber-400" /> Hint & Retry
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Board Controls Underneath */}
            <div className="w-full max-w-[500px] flex items-center justify-between mt-4 px-2">
              <div className="text-xs font-semibold text-slate-400">
                Moves: <span className="text-white font-bold font-mono">{movesCount}</span> 
                <span className="text-slate-600 ml-1">(Goal: {activeStage.optimalMoves})</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowHint(!showHint)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all flex items-center gap-1.5 ${
                    showHint 
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' 
                      : 'border-white/10 text-slate-400 hover:text-white hover:border-white/20'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" /> Hint
                </button>

                <button
                  onClick={handleResetStage}
                  className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-white hover:border-white/20 text-xs font-bold flex items-center gap-1.5 transition-all"
                  title="Reset Stage Position"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>
            </div>

            {/* Hint Box (Collapsible) */}
            <AnimatePresence>
              {showHint && activeStage.hint && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="w-full max-w-[500px] mt-3 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs flex items-start gap-2.5"
                >
                  <Lightbulb className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-400 uppercase tracking-wide">Coach Tip:</span> {activeStage.hint}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Area: Lesson Instruction Panel & Stage Selector */}
          <div className="lg:col-span-5 xl:col-span-5 space-y-6">
            
            {/* Active Topic Banner Card */}
            <div className="glass-card p-6 rounded-3xl border-white/10 relative overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-brand-accent/20 border border-brand-accent/30 text-brand-accent">
                  {currentTopic.subtitle}
                </span>
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                  Lesson {CHESS_BASICS_TOPICS.findIndex(t => t.id === currentTopic.id) + 1} of {CHESS_BASICS_TOPICS.length}
                </span>
              </div>

              <h2 className="text-2xl font-display font-black text-white uppercase italic mb-2">
                {currentTopic.title}
              </h2>
              <p className="text-slate-400 text-xs leading-relaxed mb-4">
                {currentTopic.description}
              </p>

              {/* Instructions Callout */}
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 mb-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-brand-accent mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" /> Mission Objective
                </div>
                <div className="text-sm font-semibold text-white leading-snug">
                  {activeStage.instructions}
                </div>
              </div>

              {/* Targets Summary */}
              <div className="flex items-center justify-between text-xs pt-2 border-t border-white/5 text-slate-400">
                <span>Targets Remaining:</span>
                <span className="font-mono font-bold text-amber-400">
                  {activeStage.targets.length - collectedTargets.length} / {activeStage.targets.length}
                </span>
              </div>
            </div>

            {/* Stages List in This Topic */}
            <div className="glass-card p-6 rounded-3xl border-white/10">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-300 mb-4 flex items-center justify-between">
                <span>Stages in this Lesson</span>
                <span className="text-xs text-slate-500 font-normal">
                  {currentTopic.stages.filter(s => progress[s.id]?.completed).length} / {currentTopic.stages.length} Completed
                </span>
              </h3>

              <div className="space-y-2.5">
                {currentTopic.stages.map((stage, idx) => {
                  const isCurrent = idx === currentStageIdx;
                  const stageProgress = progress[stage.id];
                  const isDone = stageProgress?.completed;
                  const stars = stageProgress?.stars || 0;

                  return (
                    <button
                      key={stage.id}
                      onClick={() => setCurrentStageIdx(idx)}
                      className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                        isCurrent 
                          ? 'bg-slate-900 border-brand-accent shadow-md shadow-brand-accent/10 text-white' 
                          : isDone 
                            ? 'bg-white/[0.02] border-white/5 hover:border-white/20 text-slate-300' 
                            : 'bg-white/[0.01] border-white/5 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono font-bold text-xs ${
                          isCurrent 
                            ? 'bg-brand-accent text-brand-primary' 
                            : isDone 
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                              : 'bg-white/5 text-slate-500'
                        }`}>
                          {idx + 1}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            {stage.title}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Optimal moves: {stage.optimalMoves}
                          </div>
                        </div>
                      </div>

                      {/* Stars count */}
                      <div className="flex items-center gap-1">
                        {[1, 2, 3].map((starIdx) => (
                          <Star 
                            key={starIdx} 
                            className={`w-3.5 h-3.5 ${
                              starIdx <= stars 
                                ? 'text-amber-400 fill-amber-400' 
                                : 'text-slate-800'
                            }`} 
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Next Topic Teaser */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">Zero XP Deductions</div>
                <div className="text-xs text-slate-300 font-medium">Practice freely without stakes or fear of mistake.</div>
              </div>
              <span className="text-xl">🎓</span>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
