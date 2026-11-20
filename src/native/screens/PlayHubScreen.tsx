import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Puzzle, Zap, Trophy, Coins, ChevronRight } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { ScreenHeader } from '../ui';

const MAIN = [
  { to: '/play-zone/arena', icon: Swords, title: 'Arena', sub: 'Play rated games', grad: 'from-amber-400 to-amber-600', dark: true },
  { to: '/play-zone/tactics', icon: Puzzle, title: 'Puzzles', sub: 'Train your tactics', grad: 'from-sky-500 to-indigo-600' },
  { to: '/play-zone/storm', icon: Zap, title: 'Storm', sub: 'Solve as many as you can', grad: 'from-fuchsia-500 to-purple-700' },
];
const MORE = [
  { to: '/play-zone/puzzle-tournament', icon: Trophy, title: 'Puzzle tournament' },
  { to: '/play-zone/coin-rush', icon: Coins, title: 'Coin Rush' },
];

export default function PlayHubScreen() {
  const navigate = useNavigate();
  const go = (to: string) => { haptics.light(); navigate(to); };
  return (
    <div className="pb-6">
      <ScreenHeader title="Play" subtitle="Pick a mode" />
      <div className="px-4 space-y-3">
        {MAIN.map(({ to, icon: Icon, title, sub, grad, dark }) => (
          <button key={to} onClick={() => go(to)} className={`native-press w-full rounded-2xl p-5 flex items-center gap-4 text-left bg-gradient-to-br ${grad} ${dark ? 'text-slate-950' : 'text-white'}`}>
            <Icon className="w-9 h-9" />
            <span className="flex-1">
              <span className="block text-xl font-extrabold leading-tight">{title}</span>
              <span className="block text-sm opacity-85">{sub}</span>
            </span>
            <ChevronRight className="w-5 h-5" />
          </button>
        ))}
      </div>

      <h2 className="px-4 mt-6 mb-2 text-sm font-semibold text-slate-300">More ways to play</h2>
      <ul className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 divide-y divide-slate-800">
        {MORE.map(({ to, icon: Icon, title }) => (
          <li key={to}>
            <button onClick={() => go(to)} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
              <Icon className="w-5 h-5 text-amber-400" />
              <span className="flex-1 text-white">{title}</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
