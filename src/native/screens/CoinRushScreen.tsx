import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Timer, Footprints, Coins, Volume2, VolumeX, X, Play, Trophy, RotateCcw, ChevronRight } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { updateUserProfile, addActivityLog } from '../../lib/chessFirebase';
import { RUSH_LEVELS, Enemy } from '../../pages/PlayZone/CoinRushGame';
import { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { haptics } from '../../lib/haptics';
import { registerBackInterceptor } from '../backButton';
import { GameHeader, SignInCard, BottomSheet, FeeRules, NotEnoughXpCard, useLiveProfile } from '../gameUi';
import '../arena.css';

/**
 * App version of Knight Coin Rush. Levels (RUSH_LEVELS), knight moves, guard patrols, damage rules, lives,
 * score and XP are the SAME as the website's CoinRushGame:
 *  - 100 XP entry when starting level 1 (later levels continue without a new fee, like the website),
 *  - level cleared: min(level reward + score/500, 40) XP,
 *  - all 3 hearts lost: -100 XP (the website's "entry fee lost").
 * Only the screen is rebuilt (no browser alert() pop-ups). Mirror logic fixes in both files.
 */
const FEE = GAME_XP_FEES['coin-rush'].entryFee;
const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
type Phase = 'lobby' | 'intro' | 'playing' | 'cleared' | 'over' | 'finished';

let audioCtx: AudioContext | null = null;
function beep(freq: number, dur = 0.1, type: OscillatorType = 'sine') {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(0.08, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* audio blocked */ }
}

export default function CoinRushScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading: authLoading } = usePlayAuth();
  const { profileRef, payFee, remember } = useLiveProfile();

  const [phase, setPhase] = useState<Phase>('lobby');
  const [levelIdx, setLevelIdx] = useState(0);
  const level = RUSH_LEVELS[levelIdx];
  const [knight, setKnight] = useState({ r: level.startR, c: level.startC });
  const [coins, setCoins] = useState(level.coins);
  const [enemies, setEnemies] = useState<Enemy[]>(() => JSON.parse(JSON.stringify(level.enemies)));
  const [movesLeft, setMovesLeft] = useState(level.moveLimit);
  const [timeLeft, setTimeLeft] = useState(level.timeLimit);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [levelXp, setLevelXp] = useState<number | null>(null);
  const [runXp, setRunXp] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [hitSq, setHitSq] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [paying, setPaying] = useState(false);
  const [feeError, setFeeError] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const livesRef = useRef(3);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const sound = (f: number, d?: number, t?: OscillatorType) => { if (!muted) beep(f, d, t); };
  const showToast = (msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const setupLevel = (idx: number) => {
    const cfg = RUSH_LEVELS[idx];
    setLevelIdx(idx);
    setKnight({ r: cfg.startR, c: cfg.startC });
    setCoins([...cfg.coins]);
    setEnemies(JSON.parse(JSON.stringify(cfg.enemies)));
    setMovesLeft(cfg.moveLimit);
    setTimeLeft(cfg.timeLimit);
    setLevelXp(null);
  };

  // Full screen while a level is on; back asks before quitting.
  const live = phase === 'intro' || phase === 'playing';
  useEffect(() => {
    document.documentElement.classList.toggle('arena-live', live);
    return () => document.documentElement.classList.remove('arena-live');
  }, [live]);
  useEffect(() => {
    if (!live) return;
    return registerBackInterceptor(() => { setConfirmQuit(true); return true; });
  }, [live]);

  // Countdown
  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) { clearInterval(t); loseLife('Out of time'); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, levelIdx]);

  const legal = KNIGHT
    .map(([dr, dc]) => ({ r: knight.r + dr, c: knight.c + dc }))
    .filter(({ r, c }) => r >= 0 && r < level.rows && c >= 0 && c < level.cols && !level.obstacles.some((o) => o.r === r && o.c === c));

  const loseLife = (reason: string) => {
    sound(120, 0.3, 'sawtooth'); haptics.error();
    const left = livesRef.current - 1;
    livesRef.current = left; setLives(left);
    setKnight({ r: level.startR, c: level.startC });
    setMovesLeft(level.moveLimit);
    setTimeLeft(level.timeLimit);
    if (left > 0) { showToast(`${reason}. Back to the start, ${left} heart${left === 1 ? '' : 's'} left.`); return; }

    setPhase('over');
    const profile = profileRef.current;
    if (user && profile) {
      // Same as the website: losing every heart costs 100 XP.
      const points = Math.max(0, (profile.points || 0) - 100);
      addActivityLog({
        userId: user.uid, type: 'coin_rush_defeat', title: `Coin Rush: Defeated in Level ${level.number} ❌`,
        description: `Depleted all hearts in "${level.name}". Entry fee (-100 XP) lost.`, points: -100, timestamp: new Date(),
      }).catch(() => {});
      updateUserProfile(user.uid, { points }).catch(() => {});
      remember({ ...profile, points });
    }
  };

  const clearLevel = async (scoreBefore: number, timeAtClear: number, movesAtClear: number) => {
    sound(880, 0.3); haptics.success();
    setPhase('cleared');
    setScore(scoreBefore + timeAtClear * 10 + movesAtClear * 100);
    const profile = profileRef.current;
    if (!user || !profile) { setLevelXp(0); return; }
    // Same formula as the website (uses the score before the level bonus), capped at 40 XP.
    const reward = Math.min(level.xpReward + Math.round(scoreBefore / 500), 40);
    try {
      await addActivityLog({
        userId: user.uid, type: 'coin_rush_level_clear', title: `Cleared Level ${level.number}! 🪙`,
        description: `Mastered "${level.name}" with ${livesRef.current} HP remaining, scoring +${reward} Reward XP!`, points: reward, timestamp: new Date(),
      });
      const points = (profile.points || 0) + reward;
      await updateUserProfile(user.uid, { points });
      remember({ ...profile, points });
      setLevelXp(reward); setRunXp((x) => x + reward);
    } catch (e) {
      console.error('Coin Rush XP not saved:', e);
      setLevelXp(0);
    }
  };

  // Same move rules as CoinRushGame.makeMove.
  const tap = (r: number, c: number) => {
    if (phase !== 'playing' && phase !== 'intro') return;
    if (phase === 'intro') return;
    if (!legal.some((m) => m.r === r && m.c === c)) { haptics.selection(); return; }
    sound(420, 0.07); haptics.light();
    const moves = movesLeft - 1;
    setMovesLeft(moves);
    setKnight({ r, c });

    let left = coins;
    let newScore = score;
    if (coins.some((k) => k.r === r && k.c === c)) {
      sound(990, 0.12);
      left = coins.filter((k) => !(k.r === r && k.c === c));
      setCoins(left);
      newScore = score + 100;
      setScore(newScore);
    }

    const moved = enemies.map((e) => {
      let { r: er, c: ec, dir } = e;
      if (e.type === 'rook') {
        ec += dir;
        if (e.minC !== undefined && e.maxC !== undefined) {
          if (ec > e.maxC) { ec = e.maxC - 1; dir = -1; } else if (ec < e.minC) { ec = e.minC + 1; dir = 1; }
        }
      } else {
        er += dir;
        if (e.minR !== undefined && e.maxR !== undefined) {
          if (er > e.maxR) { er = e.maxR - 1; dir = -1; } else if (er < e.minR) { er = e.minR + 1; dir = 1; }
        }
      }
      return { ...e, r: er, c: ec, dir };
    });
    setEnemies(moved);

    let hit: string | null = null;
    if (moved.some((e) => e.r === r && e.c === c)) hit = 'You ran into a guard';
    else if (moved.some((e) => e.type === 'rook' && e.r === r)) hit = 'Spotted by the rook (same row)';
    else if (moved.some((e) => e.type === 'bishop' && Math.abs(e.r - r) === Math.abs(e.c - c))) hit = 'Spotted by the bishop (diagonal)';
    if (hit) { setHitSq(`${r}-${c}`); setTimeout(() => setHitSq(null), 400); loseLife(hit); return; }

    if (left.length === 0 && r === level.exitR && c === level.exitC) { clearLevel(newScore, timeLeft, moves); return; }
    if (left.length === 0 && coins.length > 0) showToast('All coins collected. Run to the castle gate!');
    if (moves <= 0) loseLife('Out of moves');
  };

  const payAndStart = async () => {
    if (paying) return;
    setPaying(true); setFeeError(null);
    const r = await payFee(FEE, 'Knight Coin Rush');
    setPaying(false);
    if (r === 'low') { haptics.error(); setFeeError(`You need ${FEE} XP to start.`); return; }
    if (r === 'error') { setFeeError('Could not start. Check your connection and try again.'); return; }
    haptics.medium(); sound(523, 0.15);
    livesRef.current = 3; setLives(3); setScore(0); setRunXp(0);
    setupLevel(0);
    setPhase('intro');
  };

  const nextLevel = () => {
    haptics.light();
    if (levelIdx < RUSH_LEVELS.length - 1) { setupLevel(levelIdx + 1); setPhase('intro'); }
    else setPhase('finished');
  };

  // Retrying a later level is free (same as the website); level 1 goes back to the paid start.
  const retry = () => {
    haptics.light();
    if (levelIdx === 0) { setPhase('lobby'); return; }
    livesRef.current = 3; setLives(3); setScore(0);
    setupLevel(levelIdx); setPhase('intro');
  };

  const quit = () => { setConfirmQuit(false); setPhase('lobby'); };

  /* ------------------------------------------------------------------ LOBBY */
  if (phase === 'lobby' || phase === 'finished') {
    const balance = userProfile?.points ?? 0;
    return (
      <div className="pb-6">
        <GameHeader title="Knight Coin Rush" subtitle={`${RUSH_LEVELS.length} levels · knight moves only`} />
        {phase === 'finished' && (
          <div className="mx-4 mb-3 rounded-2xl p-4 bg-green-500/10 border border-green-500/30 flex items-center gap-3">
            <Trophy className="w-8 h-8 text-green-400 shrink-0" />
            <div><p className="font-bold text-white">All levels cleared!</p><p className="text-sm text-slate-300">You earned +{runXp} XP this run.</p></div>
          </div>
        )}
        {authLoading ? null : !user ? (
          <SignInCard game="Knight Coin Rush" blurb="Leap the knight through mazes, grab every coin and reach the castle gate." />
        ) : userProfile && balance < FEE ? (
          <NotEnoughXpCard fee={FEE} points={balance} />
        ) : (
          <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
            <span className="w-12 h-12 rounded-xl bg-orange-400/10 text-orange-300 flex items-center justify-center text-2xl">♞</span>
            <p className="mt-3 text-lg font-bold text-white">Collect every coin, then reach the gate</p>
            <p className="mt-1 text-sm text-slate-400">Tap a glowing square to jump in an L-shape. Stay out of the rook’s row and the bishop’s diagonals. You have 3 hearts.</p>
            <ol className="mt-4 space-y-1.5">
              {RUSH_LEVELS.map((l) => (
                <li key={l.number} className="flex items-center justify-between text-sm">
                  <span className="text-slate-300"><span className="text-slate-500 mr-2">{l.number}</span>{l.name}</span>
                  <span className="text-xs text-slate-500">{l.rows}×{l.cols}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4">
              <FeeRules rows={[
                { label: 'Entry fee (start at level 1)', value: `${FEE} XP`, tone: 'text-slate-100' },
                { label: 'Each level cleared', value: 'up to +40 XP', tone: 'text-emerald-300' },
                { label: 'Lose all 3 hearts', value: '-100 XP', tone: 'text-rose-300' },
              ]} />
            </div>
            <p className="mt-3 text-xs text-slate-500">You have {balance.toLocaleString()} XP.</p>
            {feeError && <p className="mt-2 text-sm text-rose-300">{feeError}</p>}
            <button onClick={payAndStart} disabled={paying} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2 disabled:opacity-60">
              <Play className="w-4 h-4 fill-slate-950" /> {paying ? 'Starting…' : `Start · ${FEE} XP`}
            </button>
          </div>
        )}
      </div>
    );
  }

  /* --------------------------------------------------------------- GAME */
  const exitOpen = coins.length === 0;
  const danger = (r: number, c: number) => enemies.some((e) => (e.type === 'rook' && e.r === r) || (e.type === 'bishop' && Math.abs(e.r - r) === Math.abs(e.c - c)));
  return (
    <div className="flex flex-col min-h-[calc(100dvh-var(--sat,0px)-var(--sab,0px))]">
      {/* HUD */}
      <div className="flex items-center gap-3 px-3 pt-3 pb-2">
        <button aria-label="Quit" onClick={() => { haptics.light(); setConfirmQuit(true); }} className="native-press w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300">
          <X className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-slate-500">Level {level.number} of {RUSH_LEVELS.length}</p>
          <p className="font-bold text-white truncate">{level.name}</p>
        </div>
        <button aria-label={muted ? 'Sound on' : 'Mute'} onClick={() => { haptics.selection(); setMuted((m) => !m); }} className="native-press w-10 h-10 rounded-full flex items-center justify-center text-slate-300">
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 px-3 pb-3">
        <Hud icon={<Heart className="w-4 h-4 text-rose-400 fill-rose-400" />} value={`${lives}`} label="Hearts" />
        <Hud icon={<Timer className="w-4 h-4 text-sky-300" />} value={`${timeLeft}s`} label="Time" warn={timeLeft <= 10 && phase === 'playing'} />
        <Hud icon={<Footprints className="w-4 h-4 text-slate-300" />} value={`${movesLeft}`} label="Moves" warn={movesLeft <= 3} />
        <Hud icon={<Coins className="w-4 h-4 text-green-400" />} value={`${level.coins.length - coins.length}/${level.coins.length}`} label="Coins" />
      </div>

      {/* Board */}
      <div className="relative px-2">
        <div className="grid w-full aspect-square rounded-xl overflow-hidden mx-auto" style={{ gridTemplateColumns: `repeat(${level.cols}, minmax(0,1fr))`, gridTemplateRows: `repeat(${level.rows}, minmax(0,1fr))`, aspectRatio: `${level.cols} / ${level.rows}`, maxWidth: `min(100%, calc(var(--board-max) * ${level.cols} / ${level.rows}))` }}>
          {Array.from({ length: level.rows }).flatMap((_, r) => Array.from({ length: level.cols }).map((__, c) => {
            const dark = (r + c) % 2 === 1;
            const isKnight = knight.r === r && knight.c === c;
            const coin = coins.some((k) => k.r === r && k.c === c);
            const wall = level.obstacles.some((o) => o.r === r && o.c === c);
            const exit = level.exitR === r && level.exitC === c;
            const enemy = enemies.find((e) => e.r === r && e.c === c);
            const canGo = phase === 'playing' && legal.some((m) => m.r === r && m.c === c);
            const hot = !wall && !enemy && danger(r, c);
            return (
              <button key={`${r}-${c}`} onClick={() => tap(r, c)} aria-label={`row ${r + 1} column ${c + 1}`}
                className={`relative flex items-center justify-center ${wall ? 'bg-slate-800' : dark ? 'bg-[#b58863]' : 'bg-[#f0d9b5]'} ${hitSq === `${r}-${c}` ? 'native-shake' : ''}`}>
                {hot && <span className="absolute inset-0 bg-rose-600/25" />}
                {wall && <span className="text-base">🧱</span>}
                {exit && <span className={`text-xl ${exitOpen ? '' : 'opacity-40 grayscale'}`}>🏰</span>}
                {coin && <span className="absolute w-[52%] h-[52%] rounded-full bg-green-500 border-2 border-green-300 shadow-md shadow-green-800/60 flex items-center justify-center text-[10px] font-black text-green-950">₵</span>}
                {enemy && <span className="absolute text-[180%] leading-none text-slate-950 drop-shadow">{enemy.type === 'rook' ? '♜' : '♝'}</span>}
                {canGo && <span className={`absolute ${coin || exit ? 'inset-[6%] rounded-full border-4 border-emerald-500/80' : 'w-[30%] h-[30%] rounded-full bg-emerald-600/70'}`} />}
                {isKnight && <span className="absolute text-[200%] leading-none text-white" style={{ textShadow: '0 0 2px #000, 0 2px 4px rgba(0,0,0,.6)' }}>♞</span>}
              </button>
            );
          }))}
        </div>

        {/* Level intro */}
        {phase === 'intro' && (
          <div className="absolute inset-0 mx-2 rounded-xl bg-slate-950/90 flex flex-col items-center justify-center text-center p-6">
            <p className="text-xs text-slate-400">Level {level.number}</p>
            <p className="mt-1 text-xl font-bold text-white">{level.name}</p>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">{level.tips}</p>
            <p className="mt-3 text-xs text-slate-500">{level.moveLimit} moves · {level.timeLimit} s · {level.coins.length} coins</p>
            <button onClick={() => { haptics.medium(); sound(523, 0.12); setPhase('playing'); }} className="native-press mt-5 px-8 py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center gap-2">
              <Play className="w-4 h-4 fill-slate-950" /> Go
            </button>
          </div>
        )}
      </div>

      {toast && <p className="mx-3 mt-3 rounded-xl px-3 py-2.5 bg-rose-500/15 border border-rose-500/30 text-sm text-rose-100">{toast}</p>}
      <p className="mx-3 mt-3 text-sm text-slate-400">
        {exitOpen ? 'Gate open: jump to the 🏰.' : 'Tap a green dot to jump. Red squares are watched by guards.'}
      </p>
      <div className="mt-auto" style={{ paddingBottom: 'calc(12px + var(--sab, 0px))' }} />

      <BottomSheet open={confirmQuit} onClose={() => setConfirmQuit(false)}>
        <p className="text-lg font-bold text-white">Quit Coin Rush?</p>
        <p className="mt-1 text-sm text-slate-400">XP from cleared levels is kept. Starting again from level 1 costs {FEE} XP.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={() => setConfirmQuit(false)} className="native-press py-3 rounded-xl bg-slate-800 text-white font-semibold">Keep playing</button>
          <button onClick={quit} className="native-press py-3 rounded-xl bg-rose-600 text-white font-bold">Quit</button>
        </div>
      </BottomSheet>

      <BottomSheet open={phase === 'cleared'}>
        <div className="text-center">
          <span className="text-5xl">🏰</span>
          <p className="mt-2 text-2xl font-extrabold text-white">Level cleared!</p>
          <p className="mt-1 text-sm text-slate-400">Score {score.toLocaleString()} · {lives} heart{lives === 1 ? '' : 's'} left</p>
          {user && <p className="mt-3 text-lg font-bold text-emerald-300">{levelXp === null ? 'Saving XP…' : `+${levelXp} XP`}</p>}
          <button onClick={nextLevel} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
            {levelIdx < RUSH_LEVELS.length - 1 ? 'Next level' : 'Finish'} <ChevronRight className="w-4 h-4" />
          </button>
          <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">Back to games</button>
        </div>
      </BottomSheet>

      <BottomSheet open={phase === 'over'}>
        <div className="text-center">
          <span className="text-5xl">💔</span>
          <p className="mt-2 text-2xl font-extrabold text-white">Out of hearts</p>
          <p className="mt-1 text-sm text-slate-400">You reached level {level.number}. {user ? '100 XP was lost.' : ''}</p>
          <button onClick={retry} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2">
            <RotateCcw className="w-4 h-4" /> {levelIdx === 0 ? 'Try again' : `Retry level ${level.number}`}
          </button>
          <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">Back to games</button>
        </div>
      </BottomSheet>
    </div>
  );
}

function Hud({ icon, value, label, warn }: { icon: React.ReactNode; value: string; label: string; warn?: boolean }) {
  return (
    <div className={`rounded-xl border px-2 py-1.5 text-center ${warn ? 'bg-rose-950 border-rose-800' : 'bg-slate-900 border-slate-800'}`}>
      <p className="flex items-center justify-center gap-1 font-bold text-white">{icon}{value}</p>
      <p className="text-[10px] text-slate-500">{label}</p>
    </div>
  );
}
