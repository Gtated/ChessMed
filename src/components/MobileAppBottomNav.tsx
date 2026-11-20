import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Swords, Puzzle, Zap, Trophy, User } from 'lucide-react';
import { haptics } from '../lib/haptics';

export default function MobileAppBottomNav() {
  const location = useLocation();
  const path = location.pathname;

  const isPlayActive = path === '/play' || path.startsWith('/play/') || path === '/play-zone/arena';
  const isPuzzlesActive = path === '/play-zone/puzzles' || path === '/play-zone/tactics';
  const isStormActive = path === '/play-zone/storm' || path === '/storm';
  const isLeaderboardActive = path === '/play-zone/leaderboard';
  const isHubActive = path === '/play-zone' || path === '/shop' || path === '/rewards' || path.startsWith('/play-zone/guess-player') || path.startsWith('/play-zone/quiz');

  const navItems = [
    {
      to: '/play-zone/arena',
      label: 'Play',
      icon: Swords,
      active: isPlayActive,
    },
    {
      to: '/play-zone/tactics',
      label: 'Puzzles',
      icon: Puzzle,
      active: isPuzzlesActive,
    },
    {
      to: '/play-zone/storm',
      label: 'Storm',
      icon: Zap,
      active: isStormActive,
    },
    {
      to: '/play-zone/leaderboard',
      label: 'Ranks',
      icon: Trophy,
      active: isLeaderboardActive,
    },
    {
      to: '/play-zone',
      label: 'Hub',
      icon: User,
      active: isHubActive,
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800/90 px-2 pt-1.5 pb-2.5 safe-area-bottom shadow-2xl shadow-black">
      <div className="max-w-md mx-auto flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => haptics.selection()}
              className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
                item.active
                  ? 'text-amber-400 font-bold scale-105'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div
                className={`p-1 rounded-lg ${
                  item.active ? 'bg-amber-400/10' : 'bg-transparent'
                }`}
              >
                <Icon className={`w-5 h-5 ${item.active ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              </div>
              <span className="text-[10px] tracking-tight mt-0.5">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
