import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, GraduationCap, Swords, Trophy, User } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { usePlayAuth } from '../context/PlayAuthContext';

/** Phone bottom bar on the website's Learn / Playzone / Ranks / My home pages (same tabs as the Android app). */
export default function MobileAppBottomNav() {
  const location = useLocation();
  const path = location.pathname;
  const { user } = usePlayAuth();

  const isLearn = path === '/learn' || path.startsWith('/learn/') || path === '/play-zone/basics';
  const isRanks = path.startsWith('/play-zone/leaderboard');
  const isMe = path === '/me' || path.startsWith('/me/') || path === '/rewards';
  const isHome = path === '/home';

  const navItems = [
    { to: user ? '/home' : '/', label: 'Home', icon: Home, active: isHome },
    { to: '/learn', label: 'Learn', icon: GraduationCap, active: isLearn },
    { to: '/play-zone', label: 'Play', icon: Swords, active: !isLearn && !isRanks && !isMe && !isHome },
    { to: '/play-zone/leaderboard', label: 'Ranks', icon: Trophy, active: isRanks },
    { to: '/me', label: 'Me', icon: User, active: isMe },
  ];

  return (
    <nav className="web-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-50 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800/90 px-2 pt-1.5 pb-2.5 safe-area-bottom shadow-2xl shadow-black">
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
                  ? 'text-[#22c55e] font-bold scale-105'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div
                className={`p-1 rounded-lg ${
                  item.active ? 'bg-[#22c55e]/10' : 'bg-transparent'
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
