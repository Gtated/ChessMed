import React from 'react';
import { useQuizDoneToday } from '../progress/dailyQuiz';
import { useNavigate } from 'react-router-dom';
import { Play, Zap, Check } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { ScreenHeader } from '../shell';

interface Game {
  to: string;
  emoji: string;
  title: string;
  sub: string;
  /** What the game earns, e.g. "+50 XP per solve". Every game in the app is FREE (no entry fees - Google Play
   *  Families policy, 1.2.8); the website keeps its GAME_XP_FEES. */
  reward: string;
  /** Tile colours (full Tailwind class names so they are kept in the build). */
  card: string;
  btn: string;
  badge?: string;
}

// Arena reward text mirrors updateUserGamesRating (win +100 XP, draw +15 XP); Basics mirrors ChessBasicsArena (+10 XP per star).
const ARENA = { to: '/play-zone/arena', title: 'Arena', sub: 'Play real chess against 5 animal bots', reward: 'Win +100 XP · Draw +15 XP' };
const BOTS = ['🐰', '🦊', '🐻', '🦅', '🦁'];

// Chess Basics is not listed here any more: it lives in the Learn tab.
const GROUPS: { title: string; games: Game[] }[] = [
  {
    title: '🎯 Train',
    games: [
      { to: '/play-zone/tactics', emoji: '🧩', title: 'Puzzles', sub: 'Find the winning move', reward: '+50 XP per solve',
        card: 'from-sky-500/25 to-sky-900/10 border-sky-400/30', btn: 'bg-sky-400 text-slate-950' },
      { to: '/play-zone/storm', emoji: '⚡', title: 'Puzzle Storm', sub: '3 minutes, as many puzzles as you can', reward: '+10 XP per puzzle', badge: 'FAST',
        card: 'from-purple-500/25 to-purple-900/10 border-purple-400/30', btn: 'bg-purple-400 text-slate-950' },
    ],
  },
  {
    title: '🔥 Daily',
    games: [
      { to: '/play-zone/quiz', emoji: '❓', title: 'Daily Quiz', sub: 'One question a day keeps your streak alive', reward: '+150 XP if right', badge: 'DAILY',
        card: 'from-green-500/25 to-green-900/10 border-green-400/30', btn: 'bg-green-500 text-slate-950' },
      { to: '/play-zone/guess-player', emoji: '🕵️', title: 'Guess the Player', sub: 'Name the legend from the clues', reward: 'Up to +150 XP per legend',
        card: 'from-fuchsia-500/25 to-fuchsia-900/10 border-fuchsia-400/30', btn: 'bg-fuchsia-400 text-slate-950' },
    ],
  },
  {
    title: '🎉 Fun',
    games: [
      { to: '/play-zone/trivia', emoji: '🏆', title: 'Chess Trivia', sub: 'Beat the clock on chess history', reward: 'Up to +150 XP a round',
        card: 'from-cyan-500/25 to-cyan-900/10 border-cyan-400/30', btn: 'bg-cyan-400 text-slate-950' },
      { to: '/play-zone/coin-rush', emoji: '🪙', title: 'Knight Coin Rush', sub: 'Jump the knight, grab every coin', reward: 'Up to +40 XP a level',
        card: 'from-orange-500/25 to-orange-900/10 border-orange-400/30', btn: 'bg-orange-400 text-slate-950' },
      { to: '/play-zone/square-sprint', emoji: '🎯', title: 'Square Sprint', sub: 'Tap the square the Eagle calls, 60 seconds', reward: 'Up to +30 XP a round', badge: 'NEW',
        card: 'from-amber-500/25 to-amber-900/10 border-amber-400/30', btn: 'bg-amber-400 text-slate-950' },
    ],
  },
];

/** The app's Play hub: every game in one place. (The paid Puzzle Tournament is intentionally not listed.) */
export default function PlayHubScreen() {
  const navigate = useNavigate();
  const { user, userProfile } = usePlayAuth();
  const go = (to: string) => { haptics.light(); navigate(to); };

  const points = userProfile?.points ?? null;
  const quizDone = useQuizDoneToday(user?.uid); // not lastQuizAttempt: any game now updates that (dailyQuiz.ts)

  let tile = 0; // for the staggered entrance animation

  return (
    <div className="pb-6">
      <ScreenHeader title="Play" subtitle="Pick a game · every game earns XP for titles" />

      {user && points !== null && (
        <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 text-sm">
          <Zap className="w-4 h-4 text-green-400" />
          <span className="text-slate-300">Your XP</span>
          <span className="ml-auto font-extrabold text-white">{points.toLocaleString()}</span>
        </div>
      )}

      {/* 🎅 Christmas special (shown until 6 Jan 2027): Santa Bot, always unlocked */}
      {Date.now() < Date.UTC(2027, 0, 7) && (
        <div className="px-4 mb-3 play-in">
          <button onClick={() => go('/play-zone/arena?bot=santa')} className="native-press snow-cap relative w-full overflow-hidden rounded-3xl p-4 text-left bg-gradient-to-br from-red-500 to-red-700 text-white shadow-lg shadow-red-900/40">
            <span aria-hidden className="absolute -right-3 -bottom-5 text-[96px] leading-none opacity-25 select-none">🎄</span>
            <span className="relative flex items-center gap-3">
              <span className="text-5xl leading-none play-bob" aria-hidden>🎅</span>
              <span className="flex-1 min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold tracking-widest">CHRISTMAS SPECIAL</span>
                <span className="mt-1 block text-xl font-extrabold leading-tight">Play Santa Bot</span>
                <span className="block text-sm opacity-90">Beat Santa (1500) and win the Santa Badge!</span>
              </span>
              <span className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-red-600 text-sm font-extrabold">
                <Play className="w-4 h-4 fill-current" /> Play
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Featured: Arena */}
      <div className="px-4 play-in">
        <button onClick={() => go(ARENA.to)} className="native-press snow-cap relative w-full overflow-hidden rounded-3xl p-5 text-left bg-gradient-to-br from-green-500 to-green-700 text-slate-950 shadow-lg shadow-green-900/40">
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
              <span className="text-xs font-bold opacity-85">Free · {ARENA.reward}</span>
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
              const done = g.to === '/play-zone/quiz' && quizDone;
              const badge = done ? 'DONE ✓' : g.badge ?? 'FREE';
              return (
                <li key={g.to} className="play-in" style={{ animationDelay: `${0.04 * ++tile}s` }}>
                  <button onClick={() => go(g.to)} className={`native-press relative w-full h-full min-h-[200px] rounded-2xl p-3.5 flex flex-col text-left bg-gradient-to-br border ${g.card}`}>
                    {badge && (
                      <span className={`absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold tracking-wider ${done ? 'bg-emerald-400 text-slate-950' : 'bg-slate-950/50 text-white'}`}>{badge}</span>
                    )}
                    <span className="text-4xl leading-none play-bob" style={{ animationDelay: `${(tile % 5) * 0.3}s` }} aria-hidden>{g.emoji}</span>
                    <span className="mt-3 block font-extrabold text-white leading-tight">{g.title}</span>
                    <span className="mt-1 block text-xs text-slate-300/80 line-clamp-2">{g.sub}</span>
                    <span className="mt-auto pt-2 block text-[11px] text-slate-400 line-clamp-1">Free · {g.reward}</span>
                    <span className={`mt-2 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-extrabold ${
                      done ? 'bg-slate-800 text-emerald-300' : g.btn}`}>
                      {done ? <><Check className="w-4 h-4" /> Done today</> : <><Play className="w-4 h-4 fill-current" /> Play</>}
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
