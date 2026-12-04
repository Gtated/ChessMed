import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { haptics } from '../lib/haptics';
import { TABS, TabId, tabForPath } from './tabs';
import GoldNavIcon from './GoldNavIcon';

/**
 * Native-style bottom navigation (gold tab bar). Each tab remembers the last screen you were on inside it,
 * so switching tabs restores that tab's own stack; tapping the active tab returns to its root.
 */
export default function BottomNav() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const active = tabForPath(pathname);
  const lastByTab = useRef<Record<TabId, string>>({
    home: '/', play: '/play-zone', learn: '/learn', ranks: '/play-zone/leaderboard', more: '/more',
  });
  // The tapped tab's icon pops (scale 1 -> 1.12 -> 1); the counter restarts the animation on every tap.
  const [pop, setPop] = useState<{ id: TabId; n: number } | null>(null);

  useEffect(() => {
    lastByTab.current[active] = pathname + search;
  }, [active, pathname, search]);

  const onTap = (id: TabId, root: string) => {
    haptics.selection();
    setPop((p) => ({ id, n: (p?.n || 0) + 1 }));
    if (id === active) {
      if (pathname !== root) navigate(root);
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigate(lastByTab.current[id] || root);
    }
  };

  return (
    <nav className="native-nav" aria-label="Main navigation">
      {/* 63px + the 1px gold top line = 64px, the height every screen reserves above the safe area */}
      <div className="flex items-stretch justify-around h-[63px] max-w-md mx-auto">
        {TABS.map(({ id, label, root }) => {
          const on = id === active;
          const popping = pop?.id === id;
          return (
            <button
              key={id}
              type="button"
              data-tour={`tab-${id}`}
              onClick={() => onTap(id, root)}
              aria-current={on ? 'page' : undefined}
              className="native-press flex-1 flex flex-col items-center justify-center gap-0.5"
            >
              <span className={`relative flex items-center justify-center h-[34px] px-3.5 rounded-full transition-colors ${on ? 'native-nav-glow' : ''}`}>
                <span key={popping ? pop!.n : 0} className={`flex ${popping ? 'native-nav-pop' : ''}`}>
                  <GoldNavIcon name={id} active={on} size={on ? 30 : 26} />
                </span>
              </span>
              <span className={`text-[10.5px] leading-none ${on ? 'font-bold text-[#ffd54a]' : 'font-medium text-[#a08a55]'}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
