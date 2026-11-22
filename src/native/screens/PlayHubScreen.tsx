import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Zap, Check, Lock } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { ScreenHeader } from '../ui';

interface Game {
  to: string;
  emoji: string;
  title: string;
  sub: string;
  /** Key in GAME_XP_FEES; games without one are free to enter. */
  feeKey?: string;
  /** Overrides the fee chip text (e.g. Guess the Player charges once per run in the app). */
  feeLabel?: string;
  /** Reward text for games that are not in GAME_XP_FEES. */
  reward?: string;
  /** Tile colours (full Tailwind class names so they are kept in the build). */
  card: string;
  btn: string;
  badge?: string;
}

// Arena reward text mirrors updateUserGamesRating (win +100 XP, draw +15 XP); Basics mirrors ChessBasicsArena (+10 XP per star).
const ARENA = { to: '/play-zone/arena', title: 'Arena', sub: 'Play real chess against 5 animal bots', reward: 'Win +100 XP · Draw +15 XP' };
const BOTS = ['🐰', '🦊', '🐻', '🦅', '🦁'];

const GROUPS: { title: string; games: Game[] }[] = [
  {
    title: '🔥 Daily',
    games: [
      { to: '/play-zone/quiz', emoji: '❓', title: 'Daily Quiz', sub: 'One question a day keeps your streak alive', feeKey: 'quiz', badge: 'DAILY',
        card: 'from-green-500/25 to-green-900/10 border-green-400/30', btn: 'bg-green-500 text-slate-950' },
      { to: '/play-zone/guess-player', emoji: '🕵️', title: 'Guess the Player', sub: 'Name the legend from the clues', feeKey: 'guess-player', feeLabel: '150 XP per run', reward: 'Up to +150 XP per legend',
        card: 'from-fuchsia-500/25 to-fuchsia-900/10 border-fuchsia-400/30', btn: 'bg-fuchsia-400 text-slate-950' },
    ],
  },
  {
    title: '🎯 Train',
    games: [
      { to: '/play-zone/tactics', emoji: '🧩', title: 'Puzzles', sub: 'Find the winning move', feeKey: 'puzzles', reward: '+50 XP per solve',
        card: 'from-sky-500/25 to-sky-900/10 border-sky-400/30', btn: 'bg-sky-400 text-slate-950' },
      { to: '/play-zone/storm', emoji: '⚡', title: 'Puzzle Storm', sub: '3 minutes, as many puzzles as you can', feeKey: 'storm', badge: 'FAST',
        card: 'from-purple-500/25 to-purple-900/10 border-purple-400/30', btn: 'bg-purple-400 text-slate-950' },
      { to: '/play-zone/basics', emoji: '📘', title: 'Chess Basics', sub: 'Learn every piece step by step', reward: '+10 XP per star',
        card: 'from-emerald-500/25 to-emerald-900/10 border-emerald-400/30', btn: 'bg-emerald-400 text-slate-950' },
    ],
  },
  {
    title: '🎉 Fun',
    games: [
      { to: '/play-zone/trivia', emoji: '🏆', title: 'Chess Trivia', sub: 'Beat the clock on chess history', feeKey: 'trivia',
        card: 'from-cyan-500/25 to-cyan-900/10 border-cyan-400/30', btn: 'bg-cyan-400 text-slate-950' },
      { to: '/play-zone/coin-rush', emoji: '🪙', title: 'Knight Coin Rush', sub: 'Jump the knight, grab every coin', feeKey: 'coin-rush',
        card: 'from-orange-500/25 to-orange-900/10 border-orange-400/30', btn: 'bg-orange-400 text-slate-950' },
    ],
  },
];

function feeOf(g: { feeKey?: string; feeLabel?: string; reward?: string }) {
  const cfg = g.feeKey ? GAME_XP_FEES[g.feeKey] : undefined;
  const fee = cfg?.entryFee ?? 0;
  return { fee, feeText: g.feeLabel ?? (fee ? `${fee} XP entry` : 'Free'), reward: g.reward ?? cfg?.rewardsSummary ?? '' };
}

const istDay = (d: Date) => new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
function toDate(v: any): Date | null {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/** The app's Play hub: every game in one place. (The paid Puzzle Tournament is intentionally not listed.) */
export default function PlayHubScreen() {
  const navigate = useNavigate();
  const { user, userProfile } = usePlayAuth();
  const go = (to: string) => { haptics.light(); navigate(to); };

  const points = userProfile?.points ?? null;
  const lastQuiz = toDate(userProfile?.lastQuizAttempt);
  const quizDone = !!lastQuiz && istDay(lastQuiz) === istDay(new Date());

  let tile = 0; // for the staggered entrance animation

  return (
    <div className="pb-6">
      <ScreenHeader title="Play" subtitle="Pick a game · every game earns XP for real prizes" />

      {user && points !== null && (
        <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 text-sm">
          <Zap className="w-4 h-4 text-green-400" />
          <span className="text-slate-300">Your XP</span>
          <span className="ml-auto font-extrabold text-white">{points.toLocaleString()}</span>
        </div>
      )}

      {/* Featured: Arena */}
      <div className="px-4 play-in">
        <button onClick={() => go(ARENA.to)} className="native-press relative w-full overflow-hidden rounded-3xl p-5 text-left bg-gradient-to-br from-green-500 to-green-700 text-slate-950 shadow-lg shadow-green-900/40">
          <span aria-hidden className="absolute inset-0 opacity-60 play-checker" />
          <span aria-hidden className="absolute -right-4 -bottom-6 text-[120px] leading-none opacity-20 select-none">♞</span>
          <span className="relative block">
            <span className="inline-block px-2 py-0.5 rounded-full bg-slate-950/20 text-[10px] font-extrabold tracking-widest">♟ PLAY CHESS</span>
            <span className="mt-2 block text-2xl font-extrabold leading-tight">{ARENA.title}</span>
            <span className="block text-sm font-medium opacity-85">{ARENA.sub}</span>
            <span className="mt-3 flex gap-2 text-3xl" aria-hidden>
              {BOTS.map((b, i) => <span key={b} className="play-bob" style={{ animationDelay: `${i * 0.18}s` }}>{b}</span>)}
            </span>
            <span className="mt-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold opacity-85">Free entry · {ARENA.reward}</span>
              <span className="play-pulse shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-950 text-green-400 text-sm font-extrabold">
                <Play className="w-4 h-4 fill-current" /> Play now
              </span>
            </span>
          </span>
        </button>
      </div>

      {GROUPS.map((group) => (
        <section key={group.title} className="mt-6">
          <h2 className="px-4 mb-2 text-base font-bold text-white">{group.title}</h2>
          <ul className="px-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {group.games.map((g) => {
              const { fee, feeText, reward } = feeOf(g);
              const done = g.to === '/play-zone/quiz' && quizDone;
              const short = !!user && points !== null && fee > 0 && points < fee && !done;
              const badge = done ? 'DONE ✓' : g.badge ?? (fee ? null : 'FREE');
              return (
                <li key={g.to} className="play-in" style={{ animationDelay: `${0.04 * ++tile}s` }}>
                  <button onClick={() => go(g.to)} className={`native-press relative w-full h-full min-h-[200px] rounded-2xl p-3.5 flex flex-col text-left bg-gradient-to-br border ${g.card}`}>
                    {badge && (
                      <span className={`absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold tracking-wider ${done ? 'bg-emerald-400 text-slate-950' : 'bg-slate-950/50 text-white'}`}>{badge}</span>
                    )}
                    <span className="text-4xl leading-none play-bob" style={{ animationDelay: `${(tile % 5) * 0.3}s` }} aria-hidden>{g.emoji}</span>
                    <span className="mt-3 block font-extrabold text-white leading-tight">{g.title}</span>
                    <span className="mt-1 block text-xs text-slate-300/80 line-clamp-2">{g.sub}</span>
                    <span className="mt-auto pt-2 block text-[11px] text-slate-400 line-clamp-1">{feeText}{reward ? ` · ${reward}` : ''}</span>
                    <span className={`mt-2 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-extrabold ${
                      done ? 'bg-slate-800 text-emerald-300' : short ? 'bg-slate-800 text-slate-400' : g.btn}`}>
                      {done ? <><Check className="w-4 h-4" /> Done today</>
                        : short ? <><Lock className="w-3.5 h-3.5" /> Need {fee} XP</>
                        : <><Play className="w-4 h-4 fill-current" /> Play</>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
