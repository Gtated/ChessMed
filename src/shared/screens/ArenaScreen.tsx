import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { countStreakActivity } from '../progress/streakActivity';
import { Chess, Square } from 'chess.js';
import { Flag, Handshake, Undo2, Copy, Check, Play, Volume2, VolumeX, ArrowLeft, Lock, MessageCircle, MessageCircleOff } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import ChessBoard from '../../components/ChessBoard';
import PlayAuthModal from '../../components/PlayAuthModal';
import { updateUserGamesRating } from '../../lib/chessFirebase';
import { ChessAiLevel, CHESS_AI_LEVELS } from '../../lib/chessEngineAi';
import { askBot, askEval } from '../bot/botClient';
import { useBotReactions } from '../voice/botReactions';
import { setBotVoice, speakGuide, useGuideIntro, getVoiceLevel, LEVEL_ANIMAL } from '../voice/botVoice';
import { useVoicesOn } from '../voice/voiceSettings';
import AnimalFace from '../ui/AnimalFace';
import AnimalMuteButton from '../ui/AnimalMuteButton';
import type { BotAnimal, ReactionEvent } from '../voice/animalVoices';
import { BOT_BADGE_IDS, SANTA_LEVEL, beatSanta, highestBeaten, isBotUnlocked, recordBotWin } from '../progress/botProgress';
import { BOT_BADGES, BadgeEmblem } from '../progress/badges';
import { markBunnyFirstDone, markBunnyGameDone } from '../learn/course';
import { haptics } from '../../lib/haptics';
import { registerBackInterceptor } from '../backInterceptors';
import { BackButton, ScreenHeader, useGoBack } from '../shell';
import { Skeleton } from '../ui/basics';
import { HearAgainButton } from '../ui/gameBits';
import './arena.css';
import type { UserProfile } from '../../types/chessPlay';
import { PlayerName } from '../progress/titles';
import { useStreakCalm } from '../progress/streakCelebrationQueue';

/**
 * App version of the Arena. Clocks, draw/resign handling and Elo settlement (updateUserGamesRating) are the
 * SAME as the website's PlayChessGamePage. Differences (app only, website untouched):
 *  - the bots use the stronger app engine in src/native/bot (runs in a Web Worker) instead of getBestAIMove;
 *  - the animals are a ladder: Bunny is open, beating one unlocks the next and earns its badge (botProgress.ts).
 */

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** "Play as" picker: the same cburnett Kings as the board. */
const SIDE_KING = { w: 'https://lichess1.org/assets/piece/cburnett/wK.svg', b: 'https://lichess1.org/assets/piece/cburnett/bK.svg' };
const GLYPH: Record<string, string> ={ p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' };

const TIME_CONTROLS = [
  { id: 'bullet', label: 'Bullet', sub: '1 + 0', timeLimit: 60, increment: 0 },
  { id: 'blitz', label: 'Blitz', sub: '3 + 2', timeLimit: 180, increment: 2 },
  { id: 'rapid', label: 'Rapid', sub: '10 + 5', timeLimit: 600, increment: 5 },
  { id: 'casual', label: 'Casual', sub: 'No clock', timeLimit: 0, increment: 0 },
] as const;

const safeCloneChess = (src: Chess): Chess => {
  const cloned = new Chess();
  try {
    for (const mv of src.history()) cloned.move(mv);
  } catch {
    try { cloned.load(src.fen()); } catch { /* ignore */ }
  }
  return cloned;
};

const fmt = (secs: number) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

function playAudioNote(type: 'move' | 'check' | 'gameover' | 'start') {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    const cfg = { move: [320, 0.08, 0.12], check: [640, 0.12, 0.22], gameover: [240, 0.15, 0.45], start: [440, 0.12, 0.35] }[type];
    osc.frequency.setValueAtTime(cfg[0], ctx.currentTime);
    gain.gain.setValueAtTime(cfg[1], ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + cfg[2]);
    osc.start(); osc.stop(ctx.currentTime + cfg[2]);
  } catch { /* audio blocked */ }
}

/** App-only difficulty badge for the selected opponent (soft fill + text in the animal's colour). */
const DIFFICULTY: Record<number, { peppers: string; name: string; cls: string }> = {
  1: { peppers: '🌶️', name: 'Easy', cls: 'bg-emerald-500/20 text-emerald-400' },
  2: { peppers: '🌶️🌶️', name: 'Casual', cls: 'bg-sky-500/20 text-sky-400' },
  3: { peppers: '🌶️🌶️🌶️', name: 'Medium', cls: 'bg-purple-500/20 text-purple-400' },
  4: { peppers: '🌶️🌶️🌶️🌶️', name: 'Hard', cls: 'bg-amber-500/20 text-amber-400' },
  5: { peppers: '🔥', name: 'Super Strong', cls: 'bg-rose-500/20 text-rose-400' },
  6: { peppers: '🎄', name: 'Christmas Special', cls: 'bg-red-500/20 text-red-300' },
};

export default function ArenaScreen() {
  useGuideIntro('arena-01'); // first visit: Bunny welcomes the player to the Arena
  const { user, userProfile, loading: authLoading, refreshProfile } = usePlayAuth();
  const goBack = useGoBack();
  const navigate = useNavigate();
  // Learn > Level 1 "Play Bunny" opens /play-zone/arena?learn=bunny: the game starts at once against Bunny,
  // no clock, playing White (no setup screen). The result sheet then offers "Back to Learn".
  const [params, setParams] = useSearchParams();
  // Learn > Level 1 "Your first game" opens ?learn=bunny-first the same way (any full game finishes it).
  const [learnMode] = useState(() => {
    const v = params.get('learn');
    return v === 'bunny' || v === 'bunny-first' ? v : null;
  });
  const fromLearn = !!learnMode;

  const [santaLink] = useState(() => params.get('bot') === 'santa');
  const [aiLevel, setAiLevel] = useState<ChessAiLevel>(() => (santaLink ? SANTA_LEVEL : 1));
  const [tc, setTc] = useState<(typeof TIME_CONTROLS)[number]>(() => (fromLearn ? TIME_CONTROLS[3] : TIME_CONTROLS[1]));
  const [preferredColor, setPreferredColor] = useState<'white' | 'black' | 'random'>('white');

  const [isPlaying, setIsPlaying] = useState(false);
  const [chess, setChess] = useState(() => new Chess());
  const [fen, setFen] = useState(chess.fen());
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [gameResult, setGameResult] = useState<{ winner: string; reason: string } | null>(null);
  // Daily streak celebration: may show after the game-over card.
  useStreakCalm(!!gameResult, 1800);
  const [whiteTime, setWhiteTime] = useState(180);
  const [blackTime, setBlackTime] = useState(180);
  const [activePlayer, setActivePlayer] = useState<'w' | 'b'>('w');
  const [botChat, setBotChat] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [pgnCopied, setPgnCopied] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const [drawAgreed, setDrawAgreed] = useState(false); // draw accepted, game ends 0.8 s later: no Undo meanwhile
  const [lockedHint, setLockedHint] = useState<string | null>(null);
  // Result of this game for the ladder: a newly earned badge (and the animal it unlocked).
  const [ladderWin, setLadderWin] = useState<{ level: ChessAiLevel; isNew: boolean } | null>(null);
  const [localBeaten, setLocalBeaten] = useState(0);
  const [santaWonHere, setSantaWonHere] = useState(false);

  // Ladder: highest animal beaten (from the profile badges, or this phone when not signed in).
  const beaten = Math.max(highestBeaten(userProfile?.badges, !!user && !!userProfile), localBeaten);
  const unlocked = (lvl: ChessAiLevel) => isBotUnlocked(lvl, beaten);
  const santaDone = santaWonHere || beatSanta(userProfile?.badges, !!user && !!userProfile);
  // Open the screen on the next animal to beat (or the Lion when all are beaten).
  const pickedLevelRef = useRef(fromLearn || santaLink); // from Learn: stay on Bunny; ?bot=santa: stay on Santa
  useEffect(() => {
    if (authLoading || pickedLevelRef.current) return;
    pickedLevelRef.current = true;
    setAiLevel(Math.min(5, beaten + 1) as ChessAiLevel);
  }, [authLoading, beaten]);
  // Beat Bunny before this step existed? The Learn "Play Bunny" step counts as done.
  useEffect(() => { if (beaten >= 1) { markBunnyGameDone(); markBunnyFirstDone(); } }, [beaten]);
  // Never leave a locked animal selected (e.g. after signing out).
  useEffect(() => { if (!isPlaying && !unlocked(aiLevel)) setAiLevel(Math.min(5, beaten + 1) as ChessAiLevel); }, [beaten]);
  const gameTokenRef = useRef(0);
  const thinkingRef = useRef(false);

  const timerInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const processedRatingsRef = useRef<Record<string, boolean>>({});
  const chessRef = useRef(chess);
  const soundRef = useRef(soundOn);
  useEffect(() => { chessRef.current = chess; }, [chess]);
  useEffect(() => { soundRef.current = soundOn; }, [soundOn]);

  const bot = CHESS_AI_LEVELS[aiLevel] || CHESS_AI_LEVELS[1];
  const difficulty = DIFFICULTY[aiLevel] || DIFFICULTY[1];
  const playerName = userProfile?.fullName || userProfile?.username || 'You';
  const isGameActive = isPlaying || !!gameResult;
  const sound = (t: Parameters<typeof playAudioNote>[0]) => { if (soundRef.current) playAudioNote(t); };

  // Talking animals: reactions to moves (bubble + voice). Same Animal voices switch as Profile / mute buttons.
  const voiceOn = useVoicesOn();
  const reactions = useBotReactions({ level: aiLevel, emoji: bot.emoji, name: bot.name, setBotChat, soundOn, voiceOn });
  // Position scores (centipawns, White's view) after each ply of the current game, for good-move / blunder.
  const evalsRef = useRef<Record<number, number>>({ 0: 0 });
  /** After a move: score the position, then pick at most one reaction (most important first). */
  const reactToMove = (next: Chess, mv: { captured?: string }, byBot: boolean) => {
    const token = gameTokenRef.current;
    const ply = next.history().length;
    const sign = orientation === 'white' ? 1 : -1; // turns White's view into the player's view
    const inCheck = next.inCheck();
    askEval({ moves: next.history({ verbose: true }).map((m) => ({ from: m.from, to: m.to, promotion: m.promotion })) })
      .then((e) => {
        if (token !== gameTokenRef.current || next.isGameOver()) return; // game ended / restarted: the end line covers it
        if (e !== null) evalsRef.current[ply] = e;
        const now = e === null ? null : e * sign;
        const p1 = evalsRef.current[ply - 1], p2 = evalsRef.current[ply - 2];
        const before1 = p1 === undefined ? null : p1 * sign;
        const before2 = p2 === undefined ? before1 : p2 * sign;
        const order: ReactionEvent[] = [];
        if (!byBot && now !== null && before1 !== null && now - before1 <= -200) order.push('player_blunder');
        if (!byBot && now !== null && ((before1 !== null && now - before1 >= 150) || (mv.captured && before2 !== null && now - before2 >= 150))) order.push('player_good_move');
        if (inCheck) order.push(byBot ? 'bot_checks' : 'player_checks');
        if (mv.captured) order.push(byBot ? 'bot_captures' : 'player_captures');
        if (now !== null && now <= -400) order.push('bot_winning');
        if (now !== null && now >= 400) order.push('bot_losing');
        for (const ev of order) if (reactions.say(ev, ply)) break;
      })
      .catch(() => {});
  };

  // Hide the tab bar while a match is running (full-screen board)
  useEffect(() => {
    document.documentElement.classList.toggle('arena-live', isPlaying);
    return () => document.documentElement.classList.remove('arena-live');
  }, [isPlaying]);

  // Android back button during a live game: ask before leaving
  useEffect(() => {
    if (!isPlaying) return;
    return registerBackInterceptor(() => { setConfirmLeave(true); return true; });
  }, [isPlaying]);

  // Elo settlement when a game ends (same call as the website)
  useEffect(() => {
    if (!gameResult || !userProfile) return;
    const matchId = `animal_bot_${aiLevel}_${chess.history().length}_${Date.now()}`;
    if (processedRatingsRef.current[matchId]) return;
    processedRatingsRef.current[matchId] = true;
    let outcome: 'win' | 'loss' | 'draw' = 'draw';
    if (orientation === 'white') outcome = gameResult.winner === 'white' ? 'win' : gameResult.winner === 'black' ? 'loss' : 'draw';
    else outcome = gameResult.winner === 'black' ? 'win' : gameResult.winner === 'white' ? 'loss' : 'draw';
    updateUserGamesRating(userProfile.uid, outcome, false, chess.history().length)
      .catch((e) => console.error('Failed to settle ChessMed rating:', e))
      // Any finished game keeps the daily streak (streakActivity.ts).
      .finally(() => countStreakActivity(userProfile.uid).then((c) => { if (c) refreshProfile().catch(() => {}); }));
  }, [gameResult, aiLevel, orientation, userProfile, chess]);

  // Ladder: a WIN against an animal earns its badge (first time) and unlocks the next one. Badges only, no XP.
  const ladderSettledRef = useRef<object | null>(null);
  useEffect(() => {
    if (!gameResult || ladderSettledRef.current === gameResult) return;
    ladderSettledRef.current = gameResult;
    // Learn > Level 1 final step: a win OR a draw against Bunny (course.ts). An agreed draw only counts after
    // 20 moves each, so offering a draw on move 1 isn't a shortcut to the certificate.
    if (aiLevel === 1) {
      const agreed = gameResult.reason.startsWith('Draw agreed');
      if (gameResult.winner === orientation || (gameResult.winner === 'draw' && (!agreed || chess.history().length >= 40))) markBunnyGameDone();
      // Learn > Level 1 "Your first game": ANY full game against Bunny, win or lose. Checkmate, stalemate, a draw
      // or the clock end it fully; resigning (or agreeing a draw) only counts after 10 moves by the child.
      const childMoves = chess.history({ verbose: true }).filter((m) => m.color === orientation[0]).length;
      const cutShort = agreed || gameResult.reason.endsWith('resigned.');
      if (!cutShort || childMoves >= 10) markBunnyFirstDone();
    }
    if (gameResult.winner !== orientation) return;
    const lvl = aiLevel;
    const signedIn = !!user && !!userProfile;
    recordBotWin(lvl, signedIn ? userProfile!.uid : null, userProfile?.badges)
      .then((isNew) => {
        setLadderWin({ level: lvl, isNew });
        if (lvl === SANTA_LEVEL) setSantaWonHere(true);
        else if (!signedIn) setLocalBeaten((b) => Math.max(b, lvl));
        if (signedIn && isNew) refreshProfile().catch(() => {}); // new badge (animal or Santa): Badges screen updates now
        if (isNew) haptics.success();
      })
      .catch((e) => { console.error('Could not save the bot badge:', e); setLadderWin({ level: lvl, isNew: false }); });
  }, [gameResult, orientation, aiLevel, user, userProfile]);

  const handleGameOver = (winner: string, reason: string) => {
    gameTokenRef.current++;
    setGameResult({ winner, reason });
    setIsPlaying(false);
    if (timerInterval.current) clearInterval(timerInterval.current);
    sound('gameover');
    haptics.success();
    reactions.say(winner === 'draw' ? 'draw' : winner === orientation ? 'player_wins' : 'bot_wins', -1, true);
  };

  // Clocks
  useEffect(() => {
    if (!isPlaying || gameResult) { if (timerInterval.current) clearInterval(timerInterval.current); return; }
    if (tc.timeLimit === 0) return;
    timerInterval.current = setInterval(() => {
      if (activePlayer === 'w') {
        setWhiteTime((p) => { if (p <= 1) { handleGameOver('black', 'Flags down - White ran out of time'); return 0; } return p - 1; });
      } else {
        setBlackTime((p) => { if (p <= 1) { handleGameOver('white', 'Flags down - Black ran out of time'); return 0; } return p - 1; });
      }
    }, 1000);
    return () => { if (timerInterval.current) clearInterval(timerInterval.current); };
  }, [isPlaying, activePlayer, gameResult, tc.timeLimit]);

  // Bot replies
  useEffect(() => {
    const isAiTurn = (orientation === 'white' && activePlayer === 'b') || (orientation === 'black' && activePlayer === 'w');
    if (isAiTurn && isPlaying && !gameResult) {
      const t = setTimeout(makeAIMove, 120);
      return () => clearTimeout(t);
    }
  }, [activePlayer, aiLevel, isPlaying, gameResult, fen, orientation]);

  const finishIfOver = (next: Chess, mover: 'w' | 'b', byBot: boolean) => {
    if (next.isCheckmate()) {
      const winner = mover === 'w' ? 'white' : 'black';
      const reason = byBot
        ? `Checkmate! ${bot.emoji} ${bot.name} wins.`
        : `Checkmate! You beat ${bot.emoji} ${bot.name}!`;
      // for bot mates the player is the loser; the winner colour is the bot's, handled by `winner`
      handleGameOver(winner, reason);
    } else if (next.isDraw()) {
      let state = 'Draw';
      if (next.isStalemate()) state = 'Stalemate';
      else if (next.isThreefoldRepetition()) state = 'Draw by threefold repetition';
      else if (next.isInsufficientMaterial()) state = 'Draw by insufficient material';
      handleGameOver('draw', state);
    }
  };

  const makeAIMove = async () => {
    const cur = chessRef.current;
    if (cur.isGameOver() || thinkingRef.current) return;
    const token = gameTokenRef.current;
    const fenAtStart = cur.fen();
    const botIsWhite = cur.turn() === 'w';
    thinkingRef.current = true;
    setBotThinking(true);
    const started = Date.now();
    let selected: { from: string; to: string; promotion?: string } | null = null;
    try {
      selected = await askBot({
        moves: cur.history({ verbose: true }).map((m) => ({ from: m.from, to: m.to, promotion: m.promotion })),
        level: (aiLevel || 1) as ChessAiLevel,
        clockSecs: tc.timeLimit > 0 ? (botIsWhite ? whiteTime : blackTime) : 0,
        incrementSecs: tc.increment,
      });
      // Feel natural: never answer faster than ~0.5s (the easy bots compute in a few ms).
      const minThink = tc.timeLimit === 60 ? 250 : 550;
      const wait = minThink - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    } catch (err) {
      console.error('[AI Move Error]', err);
    } finally {
      thinkingRef.current = false;
      setBotThinking(false);
    }
    // The game may have ended, restarted or moved on while the bot was thinking.
    if (!selected || token !== gameTokenRef.current || chessRef.current !== cur || cur.fen() !== fenAtStart) return;
    try {
      const turnBef = cur.turn();
      const res = cur.move({ from: selected.from, to: selected.to, promotion: selected.promotion || 'q' });
      if (!res) return;
      const next = safeCloneChess(cur);
      if (turnBef === 'w') setWhiteTime((p) => p + tc.increment); else setBlackTime((p) => p + tc.increment);
      sound(next.isCheck() ? 'check' : 'move');
      if (next.isCheck()) haptics.medium();
      setChess(next); chessRef.current = next; setFen(next.fen()); setActivePlayer(next.turn());
      finishIfOver(next, turnBef, true);
      reactToMove(next, res, true);
    } catch (err) {
      console.error('[AI Move Error]', err);
    }
  };

  const handleBoardMove = (from: Square, to: Square) => {
    if (!isPlaying || gameResult) return;
    const cur = chessRef.current;
    const isAiTurn = (orientation === 'white' && cur.turn() === 'b') || (orientation === 'black' && cur.turn() === 'w');
    if (isAiTurn) return;
    try {
      const turnBef = cur.turn();
      const mv = cur.move({ from, to, promotion: 'q' });
      if (!mv) return;
      const next = safeCloneChess(cur);
      if (turnBef === 'w') setWhiteTime((p) => p + tc.increment); else setBlackTime((p) => p + tc.increment);
      sound(next.isCheck() ? 'check' : 'move');
      if (mv.captured) haptics.medium(); else haptics.light();
      setChess(next); chessRef.current = next; setFen(next.fen()); setActivePlayer(next.turn());
      finishIfOver(next, turnBef, false);
      reactToMove(next, mv, false);
    } catch (err) {
      console.warn('Illegal move blocked:', err);
    }
  };

  const startMatch = () => {
    if (!unlocked(aiLevel)) return;
    haptics.medium();
    gameTokenRef.current++;
    setLadderWin(null);
    const fresh = new Chess();
    setChess(fresh); chessRef.current = fresh; setFen(fresh.fen()); setActivePlayer('w');
    const side = preferredColor === 'random' ? (Math.random() > 0.5 ? 'white' : 'black') : preferredColor;
    setOrientation(side);
    const t = tc.timeLimit || 180;
    setWhiteTime(t); setBlackTime(t);
    setGameResult(null); setBotChat(null); setConfirmLeave(false); setDrawAgreed(false);
    setIsPlaying(true);
    sound('start');
    evalsRef.current = { 0: 0 };
    reactions.reset();
    reactions.say('game_start', 0, true);
  };

  // From Learn: start the Bunny game straight away (once) and drop ?learn, so going back/reloading doesn't restart it.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!fromLearn || autoStartedRef.current) return;
    autoStartedRef.current = true;
    startMatch();
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Undo (app only): on the player's turn, take back the bot's last reply and the player's move before it.
  // Only while the game is on and the bot isn't thinking. Clocks keep running as they are.
  const playerColor = orientation === 'white' ? 'w' : 'b';
  // Never after the game is over: checkmate, stalemate, any draw (also an agreed one still on its way), resign, time.
  const canUndo = isPlaying && !gameResult && !drawAgreed && !chess.isGameOver() && !botThinking && chess.turn() === playerColor
    && chess.history({ verbose: true }).some((m) => m.color === playerColor);
  const undoMove = () => {
    if (!canUndo) return;
    haptics.light();
    gameTokenRef.current++; // drops any late reaction for the moves taken back
    const next = safeCloneChess(chessRef.current);
    next.undo(); // the bot's reply
    if (next.turn() !== playerColor) next.undo(); // the player's move
    const ply = next.history().length;
    for (const k of Object.keys(evalsRef.current)) if (Number(k) > ply) delete evalsRef.current[Number(k)];
    setChess(next); chessRef.current = next; setFen(next.fen()); setActivePlayer(next.turn());
    setBotChat(null);
    sound('move');
  };

  const resign = () => {
    setConfirmLeave(false);
    handleGameOver(orientation === 'white' ? 'black' : 'white', `${playerName} resigned.`);
  };

  const captured = useMemo(() => {
    const initial = { w: { p: 8, n: 2, b: 2, r: 2, q: 1 }, b: { p: 8, n: 2, b: 2, r: 2, q: 1 } } as Record<'w' | 'b', Record<string, number>>;
    for (const row of chess.board()) for (const sq of row) if (sq) initial[sq.color][sq.type]--;
    const build = (side: 'w' | 'b') => {
      const out: string[] = []; let score = 0;
      for (const t of ['q', 'r', 'b', 'n', 'p']) for (let i = 0; i < Math.max(0, initial[side][t] || 0); i++) { out.push(t); score += PIECE_VALUES[t]; }
      return { pieces: out, score };
    };
    const byWhite = build('b'); // black pieces missing = captured by white
    const byBlack = build('w');
    return { byWhite, byBlack, advantage: byWhite.score - byBlack.score };
  }, [fen]);

  const offerDraw = () => {
    haptics.light();
    const botAdv = orientation === 'white' ? -captured.advantage : captured.advantage;
    if (botAdv <= 1) {
      setBotChat(`${bot.emoji} ${bot.name}: “A noble standoff! I accept.”`);
      setDrawAgreed(true);
      setTimeout(() => handleGameOver('draw', `Draw agreed with ${bot.emoji} ${bot.name}.`), 800);
    } else {
      setBotChat(`${bot.emoji} ${bot.name}: “I decline - I’m doing too well!”`);
      setTimeout(() => setBotChat(null), 3000);
    }
  };

  const copyPgn = () => {
    navigator.clipboard?.writeText(chess.pgn() || fen).catch(() => {});
    haptics.light();
    setPgnCopied(true); setTimeout(() => setPgnCopied(false), 1800);
  };

  const movableColor: 'white' | 'black' | 'none' = !isPlaying || gameResult ? 'none' : orientation;
  const moves = chess.history();
  const moveStripRef = useRef<HTMLDivElement>(null);
  useEffect(() => { moveStripRef.current?.scrollTo({ left: moveStripRef.current.scrollWidth, top: moveStripRef.current.scrollHeight, behavior: 'smooth' }); }, [moves.length]);

  if (authLoading) {
    return <div className="px-4 pt-2 space-y-3" aria-busy="true"><div className="-ml-2"><BackButton /></div><Skeleton className="h-10 w-1/2" /><Skeleton className="h-28" /><Skeleton className="h-40" /></div>;
  }

  /* ---------------------------------------------------------------- SETUP */
  if (!isGameActive) {
    return (
      <div className="pb-40">
        <div className="relative">
          <ScreenHeader title="Arena" subtitle="Pick an opponent and play" />
          <div className="absolute right-2 top-2.5 flex items-center"><HearAgainButton ids={['arena-01']} /><AnimalMuteButton /></div>
        </div>

        {!user && (
          <button onClick={() => { haptics.light(); setAuthOpen(true); }} className="native-press mx-4 mb-3 w-[calc(100%-2rem)] text-left rounded-xl px-4 py-3 bg-green-500/10 border border-green-500/30">
            <span className="block text-sm font-semibold text-green-400">Sign in to save your rating</span>
            <span className="block text-xs text-slate-400">Guests can play, but results aren’t recorded.</span>
          </button>
        )}

        {/* Opponent carousel */}
        <h2 className="px-4 text-xs uppercase tracking-wider text-slate-500 mb-2">Opponent</h2>
        <div className="arena-scroll flex gap-3 overflow-x-auto px-4 pb-1">
          {([SANTA_LEVEL, 1, 2, 3, 4, 5] as ChessAiLevel[]).map((lvl) => {
            const b = CHESS_AI_LEVELS[lvl];
            const on = lvl === aiLevel;
            const open = unlocked(lvl);
            const isSanta = lvl === SANTA_LEVEL;
            const done = isSanta ? santaDone : lvl <= beaten;
            return (
              <button key={lvl}
                onClick={() => {
                  if (!open) {
                    haptics.light();
                    const prev = CHESS_AI_LEVELS[(lvl - 1) as ChessAiLevel];
                    setLockedHint(`Beat ${prev.emoji} ${prev.animal} to unlock ${b.emoji} ${b.animal}.`);
                    speakGuide('arena-locked');
                    return;
                  }
                  haptics.selection(); setLockedHint(null); setAiLevel(lvl);
                  if (!isSanta) speakGuide(`arena-${LEVEL_ANIMAL[lvl]}`, { once: true }); // each animal says hello the first time
                }}
                aria-label={open ? `${b.animal}, ${b.rating} Elo` : `${b.animal}, locked`}
                className={`arena-snap native-press relative shrink-0 w-[92px] rounded-2xl py-3 text-center border transition-all ${on ? `${b.colorScheme.activeBg} ring-2 ${isSanta ? 'ring-red-400/60' : 'ring-green-500/50'}` : isSanta ? 'bg-gradient-to-b from-red-600/30 to-slate-900/70 border-red-500/40 text-red-100' : 'bg-slate-900/70 border-slate-800 text-slate-400'}`}>
                {isSanta && <span className="absolute -top-0 left-1/2 -translate-x-1/2 px-1.5 rounded-b-md bg-red-500 text-[9px] font-extrabold tracking-wider text-white">XMAS</span>}
                <span className={`block text-4xl leading-none ${open ? '' : 'grayscale opacity-30'}`}>{b.emoji}</span>
                <span className="block mt-2 text-sm font-bold">{b.animal}</span>
                <span className="block text-[11px] opacity-80">{open ? `${b.rating} Elo` : 'Locked'}</span>
                {!open && <Lock className="absolute top-2 right-2 w-3.5 h-3.5 text-slate-500" />}
                {done && <Check className="absolute top-2 right-2 w-4 h-4 text-green-400" />}
              </button>
            );
          })}
        </div>

        {lockedHint && <p className="mx-4 mt-2 text-xs text-amber-300 flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 shrink-0" />{lockedHint}</p>}
        <p className="px-4 mt-2 text-[11px] text-slate-500">🎅 Santa is open to everyone: beat him for the Santa Badge · Animals: beat each one to unlock the next · {beaten}/5 beaten</p>

        {/* Selected opponent */}
        <div className="mx-4 mt-3 rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{bot.emoji}</span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-white leading-tight truncate">{bot.name}</p>
              <p className="text-xs text-slate-400 truncate">{bot.title} · {bot.tag.split('•')[0].trim()}</p>
            </div>
            {/* Difficulty: a label, not a control (no tap, no border) */}
            <span role="img" aria-label={`Difficulty: ${difficulty.name}`}
              className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-bold ${difficulty.cls}`}>
              {difficulty.peppers} {difficulty.name}
            </span>
          </div>
          <p className="mt-3 text-sm text-slate-300">{bot.description}</p>
          <p className="mt-2 text-sm italic text-slate-400">“{bot.quote}”</p>
        </div>

        {/* Time control */}
        <h2 className="px-4 mt-5 text-xs uppercase tracking-wider text-slate-500 mb-2">Time</h2>
        <div className="px-4 grid grid-cols-4 gap-2">
          {TIME_CONTROLS.map((t) => (
            <button key={t.id} onClick={() => { haptics.selection(); setTc(t); }}
              className={`native-press rounded-xl py-2.5 text-center border ${tc.id === t.id ? 'bg-green-500 text-slate-950 border-green-500' : 'bg-slate-900/70 border-slate-800 text-slate-300'}`}>
              <span className="block text-sm font-bold leading-tight">{t.label}</span>
              <span className={`block text-[11px] ${tc.id === t.id ? 'text-slate-800' : 'text-slate-500'}`}>{t.sub}</span>
            </button>
          ))}
        </div>

        {/* Colour */}
        <h2 className="px-4 mt-5 text-xs uppercase tracking-wider text-slate-500 mb-2">Play as</h2>
        <div className="px-4 grid grid-cols-3 gap-2.5">
          {([['white', 'White', 'You move first'], ['random', 'Random', 'Surprise me'], ['black', 'Black', 'Bot moves first']] as const).map(([id, label, sub]) => {
            const on = preferredColor === id;
            const tile = id === 'white'
              ? 'linear-gradient(145deg, #f8fafc 0%, #cbd5e1 100%)'
              : id === 'black'
                ? 'linear-gradient(145deg, #334155 0%, #0b1120 100%)'
                : 'linear-gradient(135deg, #e2e8f0 0%, #e2e8f0 50%, #1e293b 50%, #0b1120 100%)';
            return (
              <button key={id} onClick={() => { haptics.selection(); setPreferredColor(id); }} aria-pressed={on}
                className={`native-press relative rounded-2xl p-2 pb-2.5 text-center border transition-all ${on ? 'bg-green-500/10 border-green-500 ring-2 ring-green-500/40' : 'bg-slate-900/70 border-slate-800'}`}>
                <span className="relative block mx-auto w-full aspect-square rounded-xl overflow-hidden shadow-inner"
                  style={{ background: tile, boxShadow: on ? '0 6px 18px rgba(34,197,94,.25)' : 'inset 0 0 0 1px rgba(255,255,255,.06)' }}>
                  {id === 'random' ? (
                    <>
                      <img src={SIDE_KING.w} alt="" className="absolute left-[2%] top-[2%] w-[62%] h-[62%] drop-shadow-md" />
                      <img src={SIDE_KING.b} alt="" className="absolute right-[2%] bottom-[2%] w-[62%] h-[62%] drop-shadow-md" />
                    </>
                  ) : (
                    <img src={id === 'white' ? SIDE_KING.w : SIDE_KING.b} alt="" className="absolute inset-[10%] w-[80%] h-[80%] drop-shadow-lg" />
                  )}
                </span>
                {on && (
                  <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-green-500 text-slate-950 flex items-center justify-center shadow">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                )}
                <span className={`block mt-2 text-sm font-bold leading-tight ${on ? 'text-white' : 'text-slate-300'}`}>{label}</span>
                <span className={`block text-[10px] leading-tight ${on ? 'text-green-300' : 'text-slate-500'}`}>{sub}</span>
              </button>
            );
          })}
        </div>

        {/* Sticky start button above the tab bar */}
        <div className="native-dock fixed left-0 right-0 z-50 px-4 pt-2" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 70%, rgba(15, 23, 42,0))' }}>
          <button onClick={startMatch} className="native-press w-full py-4 rounded-2xl bg-gradient-to-r from-green-500 to-green-600 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-green-600/20">
            <Play className="w-5 h-5 fill-slate-950" /> Play {bot.emoji} {bot.animal}
          </button>
        </div>
        <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      </div>
    );
  }

  /* ----------------------------------------------------------------- GAME */
  const playerIsWhite = orientation === 'white';
  const playerTime = playerIsWhite ? whiteTime : blackTime;
  const botTime = playerIsWhite ? blackTime : whiteTime;
  const playerTurn = (activePlayer === 'w') === playerIsWhite;
  const playerCaps = playerIsWhite ? captured.byWhite : captured.byBlack;
  const botCaps = playerIsWhite ? captured.byBlack : captured.byWhite;
  const playerAdv = playerIsWhite ? captured.advantage : -captured.advantage;

  // The opponent's talking face (mouth moves with its voice); the emoji while Animal voices is Off.
  const botAnimal = (aiLevel === SANTA_LEVEL ? 'bunny' : LEVEL_ANIMAL[aiLevel] || 'bunny') as BotAnimal; // Santa: emoji, no animated face
  const renderBar = ({ emoji, name, who, sub, time, active, caps, adv, isBot }: { emoji: string; name: string; who?: UserProfile | null; sub: string; time: number; active: boolean; caps: { pieces: string[] }; adv: number; isBot?: boolean }) => (
    <div className="flex items-center gap-3 px-3 py-2">
      {isBot && voiceOn && aiLevel !== SANTA_LEVEL
        ? <AnimalFace animal={botAnimal} getLevel={getVoiceLevel} size={72} className="shrink-0 -my-3 -ml-2 -mr-1" />
        : <span className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-2xl">{emoji}</span>}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-white truncate">{who ? <PlayerName user={who} name={name} /> : name} <span className="text-xs font-normal text-slate-500">{sub}</span></p>
        <p className="text-sm leading-tight text-slate-300 h-5 truncate">
          {caps.pieces.map((t, i) => <span key={i}>{GLYPH[t]}</span>)}
          {adv > 0 && <span className="ml-1 text-xs text-slate-400">+{adv}</span>}
        </p>
      </div>
      {isBot && <AnimalMuteButton className="-mx-1" />}
      <div className={`min-w-[84px] text-center rounded-lg px-3 py-1.5 font-mono text-xl font-bold ${active ? 'bg-green-500 text-slate-950' : 'bg-slate-800 text-slate-300'} ${tc.timeLimit > 0 && time <= 10 && active ? 'arena-clock-low !bg-rose-950' : ''}`}>
        {tc.timeLimit === 0 ? '∞' : fmt(time)}
      </div>
    </div>
  );

  const sheetResult = gameResult
    ? gameResult.winner === 'draw' ? { icon: '🤝', title: 'Draw', tone: 'text-slate-200' }
      : gameResult.winner === orientation ? { icon: '🏆', title: 'Victory!', tone: 'text-green-500' }
      : { icon: '💔', title: 'Defeat', tone: 'text-rose-400' }
    : null;

  return (
    <div className="native-wide flex flex-col min-h-[calc(100dvh-var(--sat,0px)-var(--sab,0px))]">
      {/* Top: opponent (landscape: top of the right-hand panel) */}
      <div className="nl-top">
      {learnMode === 'bunny-first' && (
        <p className="mx-3 mt-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-center text-sm font-bold text-emerald-200">
          Your first game: win or lose, just finish it!
        </p>
      )}
      {renderBar({ emoji: bot.emoji, name: bot.name, sub: botThinking ? 'thinking…' : `${bot.rating}`, time: botTime, active: !playerTurn && isPlaying, caps: botCaps, adv: -playerAdv > 0 ? -playerAdv : 0, isBot: true })}
      </div>

      {/* Board, edge to edge (landscape: left half) */}
      <div className="nl-board relative">
        <ChessBoard chess={chess} orientation={orientation} interactive={isPlaying && !gameResult} onMove={handleBoardMove} movableColor={movableColor} />
        {chess.isCheck() && isPlaying && (
          <span className="absolute top-2 left-2 z-10 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold tracking-wide">CHECK</span>
        )}
      </div>

      {/* Everything below the board (landscape: right-hand panel) */}
      <div className="nl-side">
      {/* Bottom: you */}
      {renderBar({ emoji: '🧑', name: playerName, who: userProfile, sub: userProfile ? `${userProfile.rating}` : 'Guest', time: playerTime, active: playerTurn && isPlaying, caps: playerCaps, adv: playerAdv > 0 ? playerAdv : 0 })}

      {/* Bot chat bubble */}
      {botChat && <div className="mx-3 mb-1 px-3 py-2 rounded-xl bg-slate-800 text-slate-100 text-sm">{botChat}</div>}

      {/* Move strip */}
      <div ref={moveStripRef} className="nl-moves arena-scroll flex gap-3 overflow-x-auto px-3 py-2 text-sm text-slate-300 border-y border-slate-800/80 whitespace-nowrap">
        {moves.length === 0 ? <span className="text-slate-500">Your move…</span> : moves.map((m, i) => (
          <span key={i} className={i === moves.length - 1 ? 'text-green-400 font-bold' : ''}>
            {i % 2 === 0 && <span className="text-slate-500 mr-1">{i / 2 + 1}.</span>}{m}
          </span>
        ))}
      </div>

      {/* Actions */}
      <div className="mt-auto grid grid-cols-6 gap-1.5 px-3 pt-3" style={{ paddingBottom: 'calc(12px + var(--sab, 0px))' }}>
        <ActionBtn icon={<Flag className="w-5 h-5" />} label="Resign" onClick={() => { haptics.light(); setConfirmLeave(true); }} disabled={!isPlaying} />
        <ActionBtn icon={<Handshake className="w-5 h-5" />} label="Draw" onClick={offerDraw} disabled={!isPlaying} />
        <ActionBtn icon={<Undo2 className="w-5 h-5" />} label="Undo" onClick={undoMove} disabled={!canUndo} />
        <ActionBtn icon={pgnCopied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />} label={pgnCopied ? 'Copied' : 'PGN'} onClick={copyPgn} />
        <ActionBtn icon={soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />} label={soundOn ? 'Sound' : 'Muted'} onClick={() => { haptics.selection(); setSoundOn((s) => !s); }} />
        <ActionBtn icon={voiceOn ? <MessageCircle className="w-5 h-5" /> : <MessageCircleOff className="w-5 h-5" />} label={voiceOn ? 'Voice' : 'No voice'} onClick={() => { haptics.selection(); setBotVoice(!voiceOn); }} />
      </div>
      </div>

      {/* Resign / leave confirmation */}
      {confirmLeave && isPlaying && (
        <div className="fixed inset-0 z-[80] bg-black/60 flex items-end" onClick={() => setConfirmLeave(false)}>
          <div className="arena-sheet w-full max-w-lg mx-auto rounded-t-3xl bg-slate-900 border-t border-slate-700 p-5" style={{ paddingBottom: 'calc(20px + var(--sab, 0px))' }} onClick={(e) => e.stopPropagation()}>
            <p className="text-lg font-bold text-white">Resign this game?</p>
            <p className="text-sm text-slate-400 mt-1">You’ll lose the game against {bot.emoji} {bot.name}.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button onClick={() => setConfirmLeave(false)} className="native-press py-3 rounded-xl bg-slate-800 text-white font-semibold">Keep playing</button>
              <button onClick={resign} className="native-press py-3 rounded-xl bg-rose-600 text-white font-bold">Resign</button>
            </div>
          </div>
        </div>
      )}

      {/* Game over sheet */}
      {gameResult && sheetResult && (
        <div className="fixed inset-0 z-[80] bg-black/60 flex items-end">
          <div className="arena-sheet w-full max-w-lg mx-auto rounded-t-3xl bg-slate-900 border-t border-slate-700 p-5 text-center" style={{ paddingBottom: 'calc(20px + var(--sab, 0px))' }}>
            <div className="arena-pop text-6xl">{sheetResult.icon}</div>
            <p className={`mt-2 text-3xl font-extrabold ${sheetResult.tone}`}>{sheetResult.title}</p>
            <p className="mt-1 text-sm text-slate-400">{gameResult.reason}</p>
            {ladderWin?.isNew && (() => {
              const badge = BOT_BADGES.find((x) => x.id === BOT_BADGE_IDS[ladderWin.level]);
              const next = ladderWin.level < 5 ? CHESS_AI_LEVELS[(ladderWin.level + 1) as ChessAiLevel] : null;
              const santaWin = ladderWin.level === SANTA_LEVEL;
              if (!badge) return null;
              return (
                <div className="mt-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 p-3 flex items-center gap-3 text-left">
                  <BadgeEmblem badge={badge} size={52} />
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-amber-300">New badge: {badge.title}</p>
                    <p className="text-xs text-slate-300">{santaWin ? <>🎅 Ho ho ho! You beat Santa. Merry Christmas! 🎄</> : next ? <>{next.emoji} {next.animal} is now unlocked!</> : <>You beat every animal!</>}</p>
                    {!user && <p className="text-[11px] text-slate-400 mt-0.5">Sign in to keep badges on your profile.</p>}
                  </div>
                </div>
              );
            })()}
            {!user && <button onClick={() => setAuthOpen(true)} className="mt-3 text-sm text-green-400 underline">Sign in to save results</button>}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={startMatch} className="native-press py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold">Rematch</button>
              <button onClick={() => { haptics.light(); setGameResult(null); setIsPlaying(false); }} className="native-press py-3.5 rounded-xl bg-slate-800 text-white font-semibold">New opponent</button>
            </div>
            {fromLearn ? (
              // Came from Learn ("Play Bunny" / "Your first game"): the path shows the step cleared (and the certificate).
              <button onClick={() => { haptics.light(); setGameResult(null); navigate('/learn'); }} className="native-press mt-3 w-full py-3 rounded-xl border border-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to Learn
              </button>
            ) : (
              <button onClick={goBack} className="native-press mt-3 w-full py-3 rounded-xl border border-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Back to games
              </button>
            )}
            <button onClick={copyPgn} className="native-press mt-3 w-full py-2.5 text-sm text-slate-400">{pgnCopied ? 'PGN copied' : 'Copy game (PGN)'}</button>
          </div>
          <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
        </div>
      )}
    </div>
  );
}

function ActionBtn({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="native-press flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 disabled:opacity-40">
      {icon}<span className="text-[11px] font-semibold">{label}</span>
    </button>
  );
}
