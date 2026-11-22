import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Puzzle, Zap, Coins, ChevronRight, HelpCircle, UserSearch, Brain, BookOpen } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { GAME_XP_FEES } from '../../components/GameEntryConfirmationModal';
import { ScreenHeader } from '../ui';

interface Game {
  to: string;
  icon: typeof Swords;
  title: string;
  sub: string;
  /** Key in GAME_XP_FEES; games without one are free to enter. */
  feeKey?: string;
  /** Overrides the fee chip text (e.g. Guess the Player charges once per run in the app). */
  feeLabel?: string;
  /** Reward text for games that are not in GAME_XP_FEES. */
  reward?: string;
  tone: string;
}

// Arena reward text mirrors updateUserGamesRating (win +100 XP, draw +15 XP); Basics mirrors ChessBasicsArena (+10 XP per star).
const ARENA: Game = { to: '/play-zone/arena', icon: Swords, title: 'Arena', sub: 'Rated games vs animal bots', reward: 'Win +100 XP · Draw +15 XP', tone: '' };

const GROUPS: { title: string; games: Game[] }[] = [
  {
    title: 'Daily',
    games: [
      { to: '/play-zone/quiz', icon: HelpCircle, title: 'Daily Quiz', sub: 'One question a day keeps your streak alive', feeKey: 'quiz', tone: 'text-amber-300 bg-amber-400/10' },
      { to: '/play-zone/guess-player', icon: UserSearch, title: 'Guess the Player', sub: 'Name the legend from the clues', feeKey: 'guess-player', feeLabel: '150 XP per run', reward: 'Up to +150 XP per legend, until you miss', tone: 'text-fuchsia-300 bg-fuchsia-400/10' },
    ],
  },
  {
    title: 'Train',
    games: [
      { to: '/play-zone/tactics', icon: Puzzle, title: 'Puzzles', sub: 'Train your tactics', feeKey: 'puzzles', reward: '+50 XP per solve · -10 XP per mistake', tone: 'text-sky-300 bg-sky-400/10' },
      { to: '/play-zone/storm', icon: Zap, title: 'Storm', sub: '3 minutes, as many puzzles as you can', feeKey: 'storm', tone: 'text-purple-300 bg-purple-400/10' },
      { to: '/play-zone/basics', icon: BookOpen, title: 'Chess Basics', sub: 'Interactive lessons from the first move', reward: '+10 XP per star (up to 30 per lesson)', tone: 'text-emerald-300 bg-emerald-400/10' },
    ],
  },
  {
    title: 'Fun',
    games: [
      { to: '/play-zone/trivia', icon: Brain, title: 'Chess Trivia', sub: 'Test your chess knowledge', feeKey: 'trivia', tone: 'text-cyan-300 bg-cyan-400/10' },
      { to: '/play-zone/coin-rush', icon: Coins, title: 'Knight Coin Rush', sub: 'Race the knight through the maze', feeKey: 'coin-rush', tone: 'text-orange-300 bg-orange-400/10' },
    ],
  },
];

function feeOf(g: Game) {
  const cfg = g.feeKey ? GAME_XP_FEES[g.feeKey] : undefined;
  const fee = cfg?.entryFee ?? 0;
  return { fee, feeText: g.feeLabel ?? (fee ? `${fee} XP entry` : 'Free'), reward: g.reward ?? cfg?.rewardsSummary ?? '' };
}

/** The app's Play hub: every game in one place. (The paid Puzzle Tournament is intentionally not listed.) */
export default function PlayHubScreen() {
  const navigate = useNavigate();
  const go = (to: string) => { haptics.light(); navigate(to); };
  const arena = feeOf(ARENA);

  return (
    <div className="pb-6">
      <ScreenHeader title="Play" subtitle="Every game earns XP towards real prizes" />

      {/* Featured: the single strong yellow card on this screen */}
      <div className="px-4">
        <button onClick={() => go(ARENA.to)} className="native-press w-full rounded-2xl p-5 flex items-center gap-4 text-left bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950">
          <Swords className="w-10 h-10 shrink-0" />
          <span className="flex-1 min-w-0">
            <span className="block text-xl font-extrabold leading-tight">{ARENA.title}</span>
            <span className="block text-sm font-medium opacity-85">{ARENA.sub}</span>
            <span className="mt-2 flex flex-wrap gap-1.5">
              <Chip className="bg-slate-950/15">{arena.fee ? `${arena.fee} XP entry` : 'Free entry'}</Chip>
              <Chip className="bg-slate-950/15">{arena.reward}</Chip>
            </span>
          </span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>
      </div>

      {GROUPS.map((group) => (
        <section key={group.title} className="mt-6">
          <h2 className="px-4 mb-2 text-sm font-semibold text-slate-300">{group.title}</h2>
          <ul className="px-4 space-y-3">
            {group.games.map((g) => {
              const { fee, feeText, reward } = feeOf(g);
              const Icon = g.icon;
              return (
                <li key={g.to}>
                  <button onClick={() => go(g.to)} className="native-press w-full min-h-[88px] rounded-2xl p-4 flex items-center gap-4 text-left bg-slate-900/80 border border-slate-800">
                    <span className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center ${g.tone}`}><Icon className="w-6 h-6" /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-white">{g.title}</span>
                      <span className="block text-sm text-slate-400">{g.sub}</span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        <Chip className={fee ? 'bg-slate-800 text-slate-200' : 'bg-emerald-500/15 text-emerald-300'}>{feeText}</Chip>
                        {reward && <Chip className="bg-amber-400/10 text-amber-300">{reward}</Chip>}
                      </span>
                    </span>
                    <ChevronRight className="w-5 h-5 shrink-0 text-slate-500" />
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

function Chip({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${className}`}>{children}</span>;
}
