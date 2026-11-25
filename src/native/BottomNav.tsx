import React, { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { haptics } from '../lib/haptics';
import { TABS, TabId, tabForPath } from './tabs';

/**
 * Native-style bottom navigation. Each tab remembers the last screen you were on inside it,
 * so switching tabs restores that tab's own stack; tapping the active tab returns to its root.
 */
export default function BottomNav() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const active = tabForPath(pathname);
  const lastByTab = useRef<Record<TabId, string>>({
    home: '/', play: '/play-zone', rewards: '/rewards', ranks: '/play-zone/leaderboard', profile: '/me',
  });

  useEffect(() => {
    lastByTab.current[active] = pathname + search;
  }, [active, pathname, search]);

  const onTap = (id: TabId, root: string) => {
    haptics.selection();
    if (id === active) {
      if (pathname !== root) navigate(root);
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigate(lastByTab.current[id] || root);
    }
  };

  return (
    <nav className="native-nav" aria-label="Main navigation">
      <div className="flex items-stretch justify-around h-[60px] max-w-md mx-auto">
        {TABS.map(({ id, label, root, icon: Icon }) => {
          const on = id === active;
          return (
            <button
              key={id}
              type="button"
              data-tour={`tab-${id}`}
              onClick={() => onTap(id, root)}
              aria-current={on ? 'page' : undefined}
              className={`native-press flex-1 flex flex-col items-center justify-center gap-0.5 ${on ? 'text-green-500' : 'text-slate-400'}`}
            >
              <span className={`px-4 py-1 rounded-full transition-colors ${on ? 'bg-green-500/15' : ''}`}>
                <Icon className="w-[22px] h-[22px]" strokeWidth={on ? 2.5 : 1.8} />
              </span>
              <span className={`text-[10.5px] leading-none ${on ? 'font-bold' : 'font-medium'}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
