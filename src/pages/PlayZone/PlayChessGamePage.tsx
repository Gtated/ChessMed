import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Chess, Square } from 'chess.js';
import { 
  RotateCcw, 
  Clock, 
  Compass, 
  Zap, 
  Play, 
  Copy, 
  CheckCircle, 
  Infinity, 
  ListOrdered
} from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import ChessBoard from '../../components/ChessBoard';
import PlayAuthModal from '../../components/PlayAuthModal';
import { updateUserGamesRating } from '../../lib/chessFirebase';
import { ChessAiLevel, CHESS_AI_LEVELS, getBestAIMove } from '../../lib/chessEngineAi';
import { isNativePlatform } from '../../lib/devicePlatform';

// Piece value mapping for material score calculations
const PIECE_VALUES: Record<string, number> = {
  p: 1, n: 3, b: 3, r: 5, q: 9, k: 0,
  P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0
};

// Deep cloner for a Chess instance preserving moves history where possible
const safeCloneChess = (sourceChess: Chess): Chess => {
  const cloned = new Chess();
  try {
    const historicalMoves = sourceChess.history();
    for (const mv of historicalMoves) {
      cloned.move(mv);
    }
  } catch (err) {
    try {
      cloned.load(sourceChess.fen());
    } catch (err2) {
      console.error("[safeCloneChess] FEN load backup failed:", err2);
    }
  }
  return cloned;
};

interface GameOptions {
  timeLimit: number; // in seconds (0 = untimed)
  increment: number; // in seconds
  aiLevel: ChessAiLevel;
}

export default function PlayChessGamePage() {
  const navigate = useNavigate();
  const { userProfile, loading: authLoading } = usePlayAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Primary Game Settings State
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOptions, setGameOptions] = useState<GameOptions>({
    timeLimit: 180, // 3 min blitz default
    increment: 2,
    aiLevel: 1 // Defaults to 🐰 Bunny Blitz
  });

  // Core chess.js instance
  const [chess, setChess] = useState(() => new Chess());
  const [fen, setFen] = useState(chess.fen());
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [gameResult, setGameResult] = useState<{ winner: string; reason: string } | null>(null);
  
  // Clocks/Timers State
  const [whiteTime, setWhiteTime] = useState(180);
  const [blackTime, setBlackTime] = useState(180);
  const [activePlayer, setActivePlayer] = useState<'w' | 'b'>('w');
  const timerInterval = useRef<NodeJS.Timeout | null>(null);

  // Preferences
  const [preferredColor, setPreferredColor] = useState<'white' | 'black' | 'random'>('white');
  const [boardTheme, setBoardTheme] = useState<'green' | 'gold' | 'wood'>('green');
  const [playerName, setPlayerName] = useState(userProfile?.fullName || userProfile?.username || 'You');
  const [botChatNotification, setBotChatNotification] = useState<string | null>(null);

  // Copy PGN Notification State
  const [pgnCopied, setPgnCopied] = useState(false);

  // ChessMed Elo Rating Sync
  const processedRatingsRef = useRef<Record<string, boolean>>({});

  // Sync user profile name
  useEffect(() => {
    if (userProfile && (playerName === 'You' || playerName === 'Challenger White')) {
      setPlayerName(userProfile.fullName || userProfile.username);
    }
  }, [userProfile]);

  // Elo rating settlement on game completion vs Animal Bot
  useEffect(() => {
    if (!gameResult || !userProfile) return;

    const matchId = `animal_bot_${gameOptions.aiLevel}_${chess.history().length}_${Date.now()}`;
    if (processedRatingsRef.current[matchId]) return;
    processedRatingsRef.current[matchId] = true;

    let outcome: 'win' | 'loss' | 'draw' = 'draw';
    if (orientation === 'white') {
      outcome = gameResult.winner === 'white' ? 'win' : gameResult.winner === 'black' ? 'loss' : 'draw';
    } else {
      outcome = gameResult.winner === 'black' ? 'win' : gameResult.winner === 'white' ? 'loss' : 'draw';
    }

    const uploadEloChange = async () => {
      try {
        const historyLength = chess.history().length;
        console.log(`[ChessMed Arena] Updating rating for: ${userProfile.uid}, outcome: ${outcome}, moves: ${historyLength}`);
        await updateUserGamesRating(userProfile.uid, outcome, false, historyLength);
      } catch (err) {
        console.error("Failed to automatically settle ChessMed Rating:", err);
      }
    };
    uploadEloChange();
  }, [gameResult, gameOptions.aiLevel, orientation, userProfile, chess]);

  // Web Audio Synthesizer sound cues
  const playAudioNote = (type: 'move' | 'check' | 'gameover' | 'start') => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'move') {
        osc.frequency.setValueAtTime(320, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      } else if (type === 'check') {
        osc.frequency.setValueAtTime(640, ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
        osc.start();
        osc.stop(ctx.currentTime + 0.22);
      } else if (type === 'gameover') {
        osc.frequency.setValueAtTime(240, ctx.currentTime);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
        osc.start();
        osc.stop(ctx.currentTime + 0.45);
      } else if (type === 'start') {
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch {
      // Audio context is blocked/unsupported
    }
  };

  // Setup Refs to avoid stale closures
  const chessRef = useRef(chess);
  useEffect(() => {
    chessRef.current = chess;
  }, [chess]);

  // Clock countdown timer
  useEffect(() => {
    if (!isPlaying || gameResult) {
      if (timerInterval.current) clearInterval(timerInterval.current);
      return;
    }

    if (gameOptions.timeLimit === 0) {
      return; // Untimed friendly
    }

    timerInterval.current = setInterval(() => {
      if (activePlayer === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 1) {
            handleGameOver('black', 'Flags Down (White ran out of time)');
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 1) {
            handleGameOver('white', 'Flags Down (Black ran out of time)');
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => {
      if (timerInterval.current) clearInterval(timerInterval.current);
    };
  }, [isPlaying, activePlayer, gameResult, gameOptions.timeLimit]);

  // Terminal GameOver state setter
  const handleGameOver = (winner: string, reason: string) => {
    setGameResult({ winner, reason });
    setIsPlaying(false);
    if (timerInterval.current) clearInterval(timerInterval.current);
    playAudioNote('gameover');
  };

  // Automated Animal AI response move logic
  useEffect(() => {
    const isAiTurn = (orientation === 'white' && activePlayer === 'b') || 
                     (orientation === 'black' && activePlayer === 'w');

    if (isAiTurn && isPlaying && !gameResult) {
      // Fast, snappy response (120ms delay for natural visual feel without lag)
      const waitTimer = setTimeout(() => {
        makeAIMove();
      }, 120);
      return () => clearTimeout(waitTimer);
    }
  }, [activePlayer, gameOptions.aiLevel, isPlaying, gameResult, fen, orientation]);

  // Execute AI Bot move
  const makeAIMove = () => {
    const currentChess = chessRef.current;
    if (currentChess.isGameOver()) return;

    const selectedMove = getBestAIMove(currentChess, gameOptions.aiLevel || 1);
    if (!selectedMove) return;

    try {
      const turnBef = currentChess.turn();
      const resultMove = currentChess.move({ from: selectedMove.from, to: selectedMove.to, promotion: 'q' });
      
      if (resultMove) {
        const nextChess = safeCloneChess(currentChess);
        
        // Apply clock increment to AI player
        if (turnBef === 'w') {
          setWhiteTime(prev => prev + gameOptions.increment);
        } else {
          setBlackTime(prev => prev + gameOptions.increment);
        }
        playAudioNote(nextChess.isCheck() ? 'check' : 'move');
        
        // Sync states synchronously
        setChess(nextChess);
        chessRef.current = nextChess;
        setFen(nextChess.fen());
        setActivePlayer(nextChess.turn());
        
        // Check game over
        if (nextChess.isCheckmate()) {
          const isPlayerDefeated = (orientation === 'white' && turnBef === 'b') || (orientation === 'black' && turnBef === 'w');
          const aiConfig = CHESS_AI_LEVELS[gameOptions.aiLevel] || CHESS_AI_LEVELS[1];
          const reasonMsg = isPlayerDefeated 
            ? `Checkmate! ${aiConfig.emoji} ${aiConfig.name} (${aiConfig.title}) wins.` 
            : `Checkmate! You defeated ${aiConfig.emoji} ${aiConfig.name} (${aiConfig.tag})!`;
          handleGameOver(turnBef === 'w' ? 'white' : 'black', reasonMsg);
        } else if (nextChess.isDraw()) {
          let state = 'Draw by Mutual Agreement';
          if (nextChess.isStalemate()) state = 'Stalemate (No Legal Moves Available)';
          else if (nextChess.isThreefoldRepetition()) state = 'Draw by Threefold Repetition';
          else if (nextChess.isInsufficientMaterial()) state = 'Draw by Insufficient Material';
          handleGameOver('draw', state);
        }
      }
    } catch (err) {
      console.error("[AI Move Error]", err);
    }
  };

  // Main board move handler
  const handleBoardMove = async (from: Square, to: Square) => {
    if (!isPlaying || gameResult) return;

    const currentChess = chessRef.current;
    
    // Prevent moving during AI turn
    const isAiTurn = (orientation === 'white' && currentChess.turn() === 'b') ||
                     (orientation === 'black' && currentChess.turn() === 'w');
    if (isAiTurn) return;

    try {
      const turnBef = currentChess.turn();
      const playMove = currentChess.move({ from, to, promotion: 'q' });
      
      if (playMove) {
        const nextChess = safeCloneChess(currentChess);
        
        // Add increment
        if (turnBef === 'w') {
          setWhiteTime((prev) => prev + gameOptions.increment);
        } else {
          setBlackTime((prev) => prev + gameOptions.increment);
        }
        playAudioNote(nextChess.isCheck() ? 'check' : 'move');

        // Sync states synchronously
        setChess(nextChess);
        chessRef.current = nextChess;
        setFen(nextChess.fen());
        setActivePlayer(nextChess.turn());

        // Check game over
        if (nextChess.isCheckmate()) {
          const victor = turnBef === 'w' ? 'white' : 'black';
          const aiConfig = CHESS_AI_LEVELS[gameOptions.aiLevel] || CHESS_AI_LEVELS[1];
          const reason = `Checkmate! Outstanding tactical victory against ${aiConfig.emoji} ${aiConfig.name}!`;
          handleGameOver(victor, reason);
        } else if (nextChess.isDraw()) {
          let state = 'Draw by Mutual Agreement';
          if (nextChess.isStalemate()) state = 'Stalemate (No Moves Available)';
          else if (nextChess.isThreefoldRepetition()) state = 'Threefold Repetition';
          else if (nextChess.isInsufficientMaterial()) state = 'Insufficient Material to Mate';
          handleGameOver('draw', state);
        }
      }
    } catch (err) {
      console.warn('Illegal move blocked attempt:', err);
    }
  };

  // Master Captured pieces list analyzer
  const capturedPieces = useMemo(() => {
    const initial = {
      w: { p: 8, n: 2, b: 2, r: 2, q: 1 },
      b: { p: 8, n: 2, b: 2, r: 2, q: 1 }
    };
    
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p) {
          initial[p.color][p.type]--;
        }
      }
    }

    const byWhite: { type: string; value: number }[] = [];
    const byBlack: { type: string; value: number }[] = [];
    let whiteScore = 0;
    let blackScore = 0;

    // Pieces captured by white (missing black pieces)
    for (const [type, count] of Object.entries(initial.b)) {
      for (let i = 0; i < count; i++) {
        byWhite.push({ type: type.toUpperCase(), value: PIECE_VALUES[type] || 0 });
        whiteScore += PIECE_VALUES[type] || 0;
      }
    }

    // Pieces captured by black (missing white pieces)
    for (const [type, count] of Object.entries(initial.w)) {
      for (let i = 0; i < count; i++) {
        byBlack.push({ type, value: PIECE_VALUES[type] || 0 });
        blackScore += PIECE_VALUES[type] || 0;
      }
    }

    return {
      byWhite,
      byBlack,
      advantage: whiteScore - blackScore
    };
  }, [fen]);

  // History list formatter (decoded moves)
  const formattedMovesHistory = useMemo(() => {
    const list = chess.history();
    const sets = [];
    for (let i = 0; i < list.length; i += 2) {
      sets.push({
        num: Math.floor(i / 2) + 1,
        w: list[i],
        b: list[i + 1] || ''
      });
    }
    return sets;
  }, [fen, chess]);

  // Initialization Trigger
  const initMatchSetup = () => {
    const resetChess = new Chess();
    setChess(resetChess);
    chessRef.current = resetChess;
    setFen(resetChess.fen());
    setActivePlayer('w');

    // Color resolution
    const chosenSide = preferredColor === 'random'
      ? (Math.random() > 0.5 ? 'white' : 'black')
      : preferredColor;
    setOrientation(chosenSide);

    const initialTime = gameOptions.timeLimit || 180;
    setWhiteTime(initialTime);
    setBlackTime(initialTime);
    setGameResult(null);
    setBotChatNotification(null);
    setIsPlaying(true);
    playAudioNote('start');
  };

  // Action buttons
  const claimResignation = () => {
    const victor = orientation === 'white' ? 'black' : 'white';
    handleGameOver(victor, `${playerName} surrendered the match.`);
  };

  const offerDraw = () => {
    const bot = CHESS_AI_LEVELS[gameOptions.aiLevel] || CHESS_AI_LEVELS[1];
    const botAdvantage = orientation === 'white' ? -capturedPieces.advantage : capturedPieces.advantage;
    
    // If position is roughly equal, bot accepts
    if (botAdvantage <= 1) {
      setBotChatNotification(`${bot.emoji} ${bot.name}: "A noble standoff! I accept your draw offer."`);
      setTimeout(() => {
        handleGameOver('draw', `Draw agreed with ${bot.emoji} ${bot.name}.`);
      }, 800);
    } else {
      // Bot declines with personality
      setBotChatNotification(`${bot.emoji} ${bot.name}: "I decline! My claws have a strong tactical advantage!"`);
      setTimeout(() => setBotChatNotification(null), 3500);
    }
  };

  // Timing helper
  const renderReadableClockTime = (secs: number) => {
    if (gameOptions.timeLimit === 0) return <Infinity className="w-5 h-5 text-indigo-400 stroke-[3]" />;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Clipboard copies PGN
  const exportPgnCode = () => {
    const code = chess.pgn();
    navigator.clipboard.writeText(code || "1. e4 e5 FEN: " + fen);
    setPgnCopied(true);
    setTimeout(() => {
      setPgnCopied(false);
    }, 2000);
  };

  // Determine allowed movable color (strictly player's color)
  const movableColor: 'white' | 'black' | 'both' | 'none' = useMemo(() => {
    if (!isPlaying || gameResult) return 'none';
    return orientation === 'white' ? 'white' : 'black';
  }, [isPlaying, gameResult, orientation]);

  const botInfo = CHESS_AI_LEVELS[gameOptions.aiLevel] || CHESS_AI_LEVELS[1];
  const displayedWhitePlayer = orientation === 'white' ? playerName : `${botInfo.emoji} ${botInfo.name}`;
  const displayedBlackPlayer = orientation === 'black' ? playerName : `${botInfo.emoji} ${botInfo.name}`;

  const isGameActive = isPlaying || !!gameResult;

  if (authLoading) {
    return (
      <div className="native-arena-loading pt-32 pb-16 min-h-screen bg-brand-primary flex items-center justify-center text-center" role={isNativePlatform() ? 'status' : undefined} aria-live={isNativePlatform() ? 'polite' : undefined}>
        <div className="bg-slate-900/60 border border-slate-800 p-8 rounded-3xl max-w-xs w-full space-y-4 shadow-2xl backdrop-blur-md">
          <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
            <div className="absolute inset-0 border-4 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
            <span className="text-2xl select-none">♕</span>
          </div>
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-wider">ChessMed Arena</h3>
            <p className="text-slate-400 text-[11px] font-semibold mt-1">Initializing animal grandmasters...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`native-arena-screen pb-12 min-h-screen bg-brand-primary text-slate-150 transition-all duration-300 ${isGameActive ? 'pt-16 sm:pt-20' : 'pt-24'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        
        {/* Dynamic Header */}
        <div className={`flex flex-col md:flex-row md:items-center justify-between border-b border-slate-850/70 transition-all duration-300 ${
          isGameActive ? 'pb-3.5 mb-5 gap-3' : 'pb-6 mb-8 gap-6'
        }`}>
          <div>
            <div className="flex items-center gap-2">
              <span className="section-label">ChessMed Arena</span>
              {isPlaying && (
                <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full animate-pulse flex items-center gap-1">
                  ● Match in progress
                </span>
              )}
              <span className="bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full flex items-center gap-1">
                🐾 {botInfo.name}
              </span>
            </div>
            <h1 className="text-2xl font-display font-black text-white uppercase italic tracking-wider mt-1.5 flex items-center gap-2">
              <span>♕ Animal Chess Arena</span>
            </h1>
            <p className="text-slate-400 text-[11px] mt-1 font-semibold">
              Challenge 5 charismatic animal chess bots with instant moves (from playful 🐰 Bunny to ruthless 🦁 Lion GM like Lichess).
            </p>
          </div>
          
          <button
            onClick={() => navigate('/play-zone')}
            className="self-start md:self-auto bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white border border-slate-800 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all"
          >
            <Compass className="w-4 h-4 text-emerald-500" />
            <span>Back to Play Hub</span>
          </button>
        </div>

        {/* Setup Configuration Screen */}
        {!isGameActive && (
          <div className="max-w-2xl mx-auto space-y-6">
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/40 border border-slate-850 rounded-3xl p-6 sm:p-8 space-y-6"
            >
              <div className="text-center space-y-2">
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 text-slate-950 font-black flex items-center justify-center text-4xl shadow-xl shadow-amber-500/15 mx-auto">
                  {botInfo.emoji}
                </div>
                <h2 className="text-2xl font-display font-black uppercase text-white tracking-widest">
                  Choose Animal Opponent
                </h2>
                <p className="text-slate-400 text-xs font-semibold max-w-sm mx-auto">
                  Select your animal master to battle with instant calculations and distinctive personality!
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5">
                
                {/* 5 Animal Characters Selection Carousel */}
                <div className="space-y-3 p-4 sm:p-5 rounded-3xl bg-slate-950/70 border border-slate-800/90 shadow-xl">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] uppercase font-black tracking-widest text-slate-300 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-400" /> Animal Characters (5 Levels)
                    </label>
                    <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${botInfo.colorScheme.activeBg}`}>
                      {botInfo.emoji} {botInfo.name}
                    </span>
                  </div>

                  {/* 5 Animal Character Cards */}
                  <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
                    {([1, 2, 3, 4, 5] as ChessAiLevel[]).map((lvl) => {
                      const bot = CHESS_AI_LEVELS[lvl];
                      const isSelected = gameOptions.aiLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            setGameOptions(prev => ({ ...prev, aiLevel: lvl }));
                          }}
                          className={`py-3 px-1 rounded-2xl text-center transition-all border cursor-pointer flex flex-col items-center justify-center gap-1 ${
                            isSelected
                              ? `${bot.colorScheme.activeBg} font-black shadow-lg ${bot.colorScheme.glow} scale-[1.04] ring-2 ring-amber-400/40`
                              : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-white hover:border-slate-700'
                          }`}
                        >
                          <span className="text-2xl select-none filter drop-shadow">{bot.emoji}</span>
                          <span className="text-[11px] font-black leading-tight">{bot.animal}</span>
                          <span className="text-[9px] font-mono opacity-80 font-bold">{bot.rating}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Animal Profile Showcase Card */}
                  <div className={`p-4 rounded-2xl border transition-all ${botInfo.colorScheme.bg} ${botInfo.colorScheme.border} space-y-2.5`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="text-3xl filter drop-shadow">
                          {botInfo.emoji}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className={`text-sm font-black uppercase tracking-wider ${botInfo.colorScheme.text}`}>
                              {botInfo.name}
                            </h4>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${botInfo.colorScheme.badgeBg} font-bold`}>
                              {botInfo.tag}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 font-semibold italic">
                            "{botInfo.quote}"
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-400 font-black bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg shrink-0">
                        ⚡ Instant Moves
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed font-medium pt-1 border-t border-white/5">
                      {botInfo.description}
                    </p>
                    
                    {/* Strength Meter (1 to 5 bars) */}
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[9px] uppercase font-black text-slate-400 mr-1 tracking-wider">Difficulty:</span>
                      {([1, 2, 3, 4, 5] as ChessAiLevel[]).map((bar) => (
                        <div
                          key={bar}
                          className={`h-1.5 flex-1 rounded-full transition-all ${
                            bar <= gameOptions.aiLevel
                              ? botInfo.colorScheme.dot
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Preferred Color Selection */}
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black tracking-widest text-slate-500 flex items-center gap-1">
                    👑 Choose Your Pieces
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setPreferredColor('white')}
                      className={`py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border cursor-pointer flex items-center justify-center gap-1.5 ${
                        preferredColor === 'white'
                          ? 'bg-white/15 border-white/50 text-white shadow-md'
                          : 'bg-slate-950/40 border-slate-800 text-slate-500 hover:text-slate-350'
                      }`}
                    >
                      <span>⬜</span>
                      <span>White</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreferredColor('black')}
                      className={`py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border cursor-pointer flex items-center justify-center gap-1.5 ${
                        preferredColor === 'black'
                          ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 shadow-md'
                          : 'bg-slate-950/40 border-slate-800 text-slate-500 hover:text-slate-350'
                      }`}
                    >
                      <span>⬛</span>
                      <span>Black</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreferredColor('random')}
                      className={`py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border cursor-pointer flex items-center justify-center gap-1.5 ${
                        preferredColor === 'random'
                          ? 'bg-purple-500/15 border-purple-500/50 text-purple-300 shadow-md'
                          : 'bg-slate-950/40 border-slate-800 text-slate-500 hover:text-slate-350'
                      }`}
                    >
                      <span>🎲</span>
                      <span>Random</span>
                    </button>
                  </div>
                </div>

                {/* Clock Speed Formats */}
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-black tracking-widest text-slate-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-400" /> Time Controls Format
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {/* Bullet */}
                    <button
                      type="button"
                      onClick={() => setGameOptions(prev => ({ ...prev, timeLimit: 60, increment: 0 }))}
                      className={`py-2.5 border rounded-2xl text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center ${
                        gameOptions.timeLimit === 60 && gameOptions.increment === 0
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                          : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>1+0 Bullet</span>
                    </button>

                    {/* Blitz */}
                    <button
                      type="button"
                      onClick={() => setGameOptions(prev => ({ ...prev, timeLimit: 180, increment: 2 }))}
                      className={`py-2.5 border rounded-2xl text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center ${
                        gameOptions.timeLimit === 180 && gameOptions.increment === 2
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                          : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>3+2 Blitz</span>
                    </button>

                    {/* Rapid */}
                    <button
                      type="button"
                      onClick={() => setGameOptions(prev => ({ ...prev, timeLimit: 600, increment: 5 }))}
                      className={`py-2.5 border rounded-2xl text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center ${
                        gameOptions.timeLimit === 600 && gameOptions.increment === 5
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                          : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>10+5 Rapid</span>
                    </button>

                    {/* Untimed */}
                    <button
                      type="button"
                      onClick={() => setGameOptions(prev => ({ ...prev, timeLimit: 0, increment: 0 }))}
                      className={`py-2.5 border rounded-2xl text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center ${
                        gameOptions.timeLimit === 0
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                          : 'border-slate-800 bg-slate-950/40 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>Untimed</span>
                    </button>
                  </div>
                </div>

                {/* Player Display Name */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-black tracking-widest text-slate-500">
                    Your Name
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 hover:border-slate-750 focus:border-amber-500 focus:outline-none rounded-xl py-2.5 px-3.5 text-xs font-bold text-white transition-all"
                  />
                </div>

              </div>

              <button
                type="button"
                onClick={initMatchSetup}
                className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black uppercase text-xs tracking-widest py-4 rounded-2xl transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer mt-4 shadow-xl shadow-amber-500/20"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>
                  Challenge {botInfo.emoji} {botInfo.name} ({botInfo.tag})
                </span>
              </button>
            </motion.div>
          </div>
        )}

        {/* Real Play Zone Grid Layout (Active Match or Post-Game) */}
        {isGameActive && (
          <div className="native-arena-game grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fade-in">
            
            {/* 1. Chess Board Main Center (Lg: spans 7 or 8) */}
            <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3.5">
              
              {/* Opponent Player Dashboard Panel (Top) */}
              <div className="bg-slate-900/40 border border-slate-850 rounded-xl py-2.5 px-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-slate-950 border border-slate-850 flex items-center justify-center text-xl shadow select-none">
                    {botInfo.emoji}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-black uppercase tracking-wider text-white leading-tight">
                        {orientation === 'white' ? displayedBlackPlayer : displayedWhitePlayer}
                      </h4>
                      <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${botInfo.colorScheme.badgeBg} font-black`}>
                        {botInfo.title}
                      </span>
                    </div>
                    
                    {/* Captured pieces tray by black */}
                    <div className="flex flex-wrap items-center gap-0.5 mt-0.5">
                      {orientation === 'white' ? (
                        <>
                          {capturedPieces.byBlack.map((item, id) => (
                            <span key={id} className="text-sm opacity-70 filter drop-shadow font-serif select-none" title={`Pawn Value ${item.value}`}>
                              {item.type === 'p' ? '♙' : item.type === 'r' ? '♖' : item.type === 'n' ? '♘' : item.type === 'b' ? '♗' : '♕'}
                            </span>
                          ))}
                          {capturedPieces.advantage < 0 && (
                            <span className="text-[10px] text-amber-500 font-extrabold ml-1.5 bg-amber-500/10 border border-amber-500/20 px-1 py-0.2 rounded font-mono">
                              +{Math.abs(capturedPieces.advantage)}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          {capturedPieces.byWhite.map((item, id) => (
                            <span key={id} className="text-sm opacity-70 filter drop-shadow font-serif select-none" title={`Pawn Value ${item.value}`}>
                              {item.type === 'P' ? '♟' : item.type === 'R' ? '♜' : item.type === 'N' ? '♞' : item.type === 'B' ? '♝' : '♛'}
                            </span>
                          ))}
                          {capturedPieces.advantage > 0 && (
                            <span className="text-[10px] text-amber-500 font-extrabold ml-1.5 bg-amber-500/10 border border-amber-500/20 px-1 py-0.2 rounded font-mono">
                              +{capturedPieces.advantage}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Digital Clock */}
                <div className={`px-4 py-1.5 rounded-xl border-2 font-mono text-xl sm:text-2xl font-black tracking-widest flex items-center gap-2 transition-all shrink-0 ${
                  activePlayer === (orientation === 'white' ? 'b' : 'w')
                    ? 'bg-amber-500/15 border-amber-500 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.25)] animate-pulse'
                    : 'bg-slate-950 border-slate-850 text-slate-500'
                }`}>
                  <Clock className={`w-4 h-4 shrink-0 ${activePlayer === (orientation === 'white' ? 'b' : 'w') ? 'text-amber-400' : 'text-slate-650'}`} />
                  <span>{renderReadableClockTime(orientation === 'white' ? blackTime : whiteTime)}</span>
                </div>
              </div>

              {/* Bot Character Chat Toast (e.g. Draw responses) */}
              <AnimatePresence>
                {botChatNotification && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="bg-amber-500/15 border border-amber-500/40 text-amber-300 px-4 py-2.5 rounded-xl text-xs font-bold text-center shadow-lg"
                  >
                    {botChatNotification}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Interactive Chess Board */}
              <div className="native-arena-board-frame relative">
                <ChessBoard 
                  chess={chess}
                  orientation={orientation}
                  interactive={isPlaying && !gameResult}
                  onMove={handleBoardMove}
                  theme={boardTheme}
                  movableColor={movableColor}
                />

                {/* Check alert notification */}
                {chess.isCheck() && (
                  <div className="absolute top-3 left-3 z-10 bg-rose-950/80 border border-rose-500 text-rose-300 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg animate-bounce">
                    ⚠️ King In Check!
                  </div>
                )}
              </div>

              {/* Self Player Profile Panel (Bottom) */}
              <div className="bg-slate-900/40 border border-slate-850 rounded-xl py-2.5 px-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-gradient-to-tr from-amber-500 to-indigo-600 text-white font-black flex items-center justify-center text-sm shadow">
                    ♕
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-white leading-tight">
                      {orientation === 'white' ? displayedWhitePlayer : displayedBlackPlayer}
                    </h4>

                    {/* Captured pieces tray by self */}
                    <div className="flex flex-wrap items-center gap-0.5 mt-0.5">
                      {orientation === 'white' ? (
                        <>
                          {capturedPieces.byWhite.map((item, id) => (
                            <span key={id} className="text-sm opacity-70 filter drop-shadow font-serif select-none" title={`Pawn Value ${item.value}`}>
                              {item.type === 'P' ? '♟' : item.type === 'R' ? '♜' : item.type === 'N' ? '♞' : item.type === 'B' ? '♝' : '♛'}
                            </span>
                          ))}
                          {capturedPieces.advantage > 0 && (
                            <span className="text-[10px] text-amber-500 font-extrabold ml-1.5 bg-amber-500/10 border border-amber-500/20 px-1 py-0.2 rounded font-mono">
                              +{capturedPieces.advantage}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          {capturedPieces.byBlack.map((item, id) => (
                            <span key={id} className="text-sm opacity-70 filter drop-shadow font-serif select-none" title={`Pawn Value ${item.value}`}>
                              {item.type === 'p' ? '♙' : item.type === 'r' ? '♜' : item.type === 'n' ? '♞' : item.type === 'b' ? '♝' : '♛'}
                            </span>
                          ))}
                          {capturedPieces.advantage < 0 && (
                            <span className="text-[10px] text-amber-500 font-extrabold ml-1.5 bg-amber-500/10 border border-amber-500/20 px-1 py-0.2 rounded font-mono">
                              +{Math.abs(capturedPieces.advantage)}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Digital Clock */}
                <div className={`px-4 py-1.5 rounded-xl border-2 font-mono text-xl sm:text-2xl font-black tracking-widest flex items-center gap-2 transition-all shrink-0 ${
                  activePlayer === (orientation === 'white' ? 'w' : 'b')
                    ? 'bg-amber-500/15 border-amber-500 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.25)] animate-pulse'
                    : 'bg-slate-950 border-slate-850 text-slate-500'
                }`}>
                  <Clock className={`w-4 h-4 shrink-0 ${activePlayer === (orientation === 'white' ? 'w' : 'b') ? 'text-amber-400' : 'text-slate-650'}`} />
                  <span>{renderReadableClockTime(orientation === 'white' ? whiteTime : blackTime)}</span>
                </div>
              </div>

            </div>

            {/* 2. Control Hub & PGN Notation Board Panel (Lg: spans 5 or 4) */}
            <div className="native-arena-controls lg:col-span-5 xl:col-span-4 bg-slate-900/30 border border-slate-850 rounded-3xl p-5 sm:p-6 space-y-5">
              
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-850/50">
                <h3 className="text-sm font-display font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                  <ListOrdered className="w-4 h-4 text-amber-500" /> Match Controls
                </h3>
                <button
                  onClick={() => setOrientation(prev => prev === 'white' ? 'black' : 'white')}
                  className="bg-slate-950 hover:bg-slate-850 border border-slate-850 text-slate-400 hover:text-white text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl transition-all cursor-pointer"
                  title="Rotate perspective"
                >
                  Flip Board ⇆
                </button>
              </div>

              {/* Board Style Customizer */}
              <div className="bg-slate-950/40 border border-slate-850/60 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Board Theme</span>
                  <span className="text-[10px] capitalize font-extrabold text-amber-400">{boardTheme} Board</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setBoardTheme('green')}
                    className={`py-1.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      boardTheme === 'green'
                        ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400 font-black'
                        : 'bg-slate-950/40 border-slate-800/85 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#769656] border border-white/20 inline-block" />
                    Green
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardTheme('gold')}
                    className={`py-1.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      boardTheme === 'gold'
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 font-black'
                        : 'bg-slate-950/40 border-slate-800/85 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1e293b] border border-amber-500/50 inline-block" />
                    Gold
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardTheme('wood')}
                    className={`py-1.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      boardTheme === 'wood'
                        ? 'bg-amber-700/15 border-amber-700/50 text-amber-500 font-black'
                        : 'bg-slate-950/40 border-slate-800/85 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#b58863] border border-white/20 inline-block" />
                    Wood
                  </button>
                </div>
              </div>

              {/* In-Game Action Drawer Buttons */}
              <div className="space-y-3">
                <div className={`native-arena-actions grid ${isNativePlatform() ? 'grid-cols-3' : 'grid-cols-2'} gap-2.5`}>
                  <button
                    type="button"
                    onClick={claimResignation}
                    disabled={!isPlaying}
                    className="py-2.5 border border-rose-500/20 hover:border-rose-500/40 bg-rose-500/5 hover:bg-rose-500/10 text-rose-400 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                  >
                    🏳 Surrender
                  </button>

                  {isNativePlatform() && (
                    <button
                      type="button"
                      onClick={() => setOrientation(prev => prev === 'white' ? 'black' : 'white')}
                      disabled={!isPlaying}
                      className="py-2.5 border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 text-amber-300 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-1"
                    >
                      ⇆ Flip
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={offerDraw}
                    disabled={!isPlaying}
                    className="py-2.5 border border-slate-800 hover:border-slate-700 bg-slate-950/80 text-slate-300 hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                  >
                    🤝 Claim Draw
                  </button>
                </div>

                <div className="bg-slate-950/50 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-500 font-bold">
                    <span>Format:</span>
                    <span className="text-slate-300 font-black uppercase">
                      {gameOptions.timeLimit === 0 ? 'Unlimited' : `${gameOptions.timeLimit / 60}m + ${gameOptions.increment}s`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500 font-bold">
                    <span>Current Turn:</span>
                    <span className="text-white font-extrabold capitalize">
                      {chess.turn() === 'w' ? 'White to move' : 'Black to move'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500 font-bold">
                    <span>Opponent:</span>
                    <span className="text-amber-400 font-extrabold">
                      {botInfo.emoji} {botInfo.name} ({botInfo.tag})
                    </span>
                  </div>
                </div>
              </div>

              {/* Move Notation Sheet History */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-500">Move History</h4>
                  <button
                    type="button"
                    onClick={exportPgnCode}
                    className="text-[10px] text-amber-500 hover:text-amber-400 font-extrabold uppercase flex items-center gap-1 cursor-pointer transition-all"
                  >
                    {pgnCopied ? (
                      <span className="text-emerald-400 flex items-center gap-0.5"><CheckCircle className="w-3 h-3" /> PGN Copied!</span>
                    ) : (
                      <span className="flex items-center gap-0.5"><Copy className="w-3 h-3" /> Export PGN</span>
                    )}
                  </button>
                </div>

                <div className="h-56 overflow-y-auto bg-slate-950/60 border border-slate-850/60 rounded-2xl p-3 space-y-1 custom-scrollbar">
                  {formattedMovesHistory.length === 0 ? (
                    <div className="text-center py-14 text-slate-600 space-y-1.5">
                      <p className="font-serif italic text-lg opacity-50">♘</p>
                      <p className="text-[10px] uppercase font-black tracking-wider">
                        Make your first move!
                      </p>
                    </div>
                  ) : (
                    formattedMovesHistory.map((set) => (
                      <div key={set.num} className="grid grid-cols-12 py-1 px-2 border-b border-slate-850/30 text-xs font-semibold hover:bg-slate-900/40 rounded-lg">
                        <span className="col-span-3 text-slate-600 font-mono font-bold">{set.num}.</span>
                        <span className="col-span-4 text-white font-black font-mono">{set.w}</span>
                        <span className="col-span-5 text-amber-500 font-black font-mono">{set.b}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Reset/New match trigger */}
              {gameResult && (
                <button
                  type="button"
                  onClick={() => {
                    const cleanChess = new Chess();
                    setChess(cleanChess);
                    chessRef.current = cleanChess;
                    setFen(cleanChess.fen());
                    setGameResult(null);
                    setIsPlaying(false);
                  }}
                  className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-slate-950 font-black uppercase text-xs tracking-widest rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                >
                  <RotateCcw className="w-4 h-4 text-slate-950" />
                  <span>Choose Another Animal / New Game</span>
                </button>
              )}

            </div>

          </div>
        )}

      </div>

      {/* Floating Game Over Celebration / Result Modal */}
      <AnimatePresence>
        {gameResult && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-7 max-w-sm w-full text-center space-y-5 shadow-2xl relative overflow-hidden"
            >
              <div className="absolute -top-10 -left-10 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl" />
              <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl" />

              <div className="h-16 w-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-3xl mx-auto animate-bounce">
                {gameResult.winner === 'draw' ? '🤝' : '👑'}
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-500 bg-amber-500/5 px-3 py-1 rounded-full border border-amber-500/10">
                  Game Over
                </span>
                <h3 className="text-xl font-display font-black text-white uppercase italic tracking-wider pt-2">
                  {gameResult.winner === 'draw' 
                    ? '⚔ Match Drawn' 
                    : `🏆 ${gameResult.winner === 'white' ? displayedWhitePlayer : displayedBlackPlayer} wins!`}
                </h3>
                <p className="text-slate-400 text-xs font-semibold px-2">
                  {gameResult.reason}
                </p>
              </div>

              <div className="bg-slate-950 border border-slate-850 p-3.5 rounded-2xl space-y-1.5">
                <p className="text-[10px] uppercase font-black tracking-widest text-slate-500">Summary</p>
                <p className="text-[11px] text-slate-300 font-bold font-mono">Moves: {chess.history().length}</p>
                <p className="text-[10px] text-amber-400 font-bold">
                  Opponent: {botInfo.emoji} {botInfo.name} ({botInfo.tag})
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    initMatchSetup();
                  }}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black uppercase text-[10px] tracking-widest py-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 font-bold"
                >
                  <span>Rematch</span>
                  <span>{botInfo.emoji}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const newLobbyChess = new Chess();
                    setChess(newLobbyChess);
                    chessRef.current = newLobbyChess;
                    setFen(newLobbyChess.fen());
                    setGameResult(null);
                    setIsPlaying(false);
                  }}
                  className="bg-slate-950 hover:bg-slate-850 border border-slate-800 text-white font-black uppercase text-[10px] tracking-widest py-3 rounded-xl transition-all cursor-pointer"
                >
                  Change Animal
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <PlayAuthModal 
        isOpen={authModalOpen} 
        onClose={() => setAuthModalOpen(false)} 
      />
    </div>
  );
}
