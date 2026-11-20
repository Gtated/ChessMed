import { Home, BookOpen, Swords, Trophy, User } from 'lucide-react';

export type TabId = 'home' | 'learn' | 'play' | 'ranks' | 'profile';

export interface TabDef {
  id: TabId;
  label: string;
  root: string;
  icon: typeof Home;
}

export const TABS: TabDef[] = [
  { id: 'home', label: 'Home', root: '/', icon: Home },
  { id: 'learn', label: 'Learn', root: '/learn', icon: BookOpen },
  { id: 'play', label: 'Play', root: '/play-zone', icon: Swords },
  { id: 'ranks', label: 'Ranks', root: '/play-zone/leaderboard', icon: Trophy },
  { id: 'profile', label: 'Profile', root: '/me', icon: User },
];

export const tabRootPaths = TABS.map((t) => t.root).concat(['/ranks']);

/** Which tab "owns" a given URL (used to highlight the bar and remember each tab's own screen stack). */
export function tabForPath(path: string): TabId {
  if (path === '/') return 'home';
  if (
    path.startsWith('/learn') ||
    path.startsWith('/play-zone/basics') ||
    path.startsWith('/play-zone/quiz') ||
    path.startsWith('/play-zone/trivia') ||
    path.startsWith('/play-zone/guess-player')
  ) return 'learn';
  if (path.startsWith('/play-zone/leaderboard') || path === '/ranks') return 'ranks';
  if (
    path.startsWith('/me') ||
    path.startsWith('/hub') ||
    path.startsWith('/shop') ||
    path.startsWith('/rewards') ||
    path.startsWith('/play/shop') ||
    path.startsWith('/play-zone/shop') ||
    path.startsWith('/certificates') ||
    path.startsWith('/play-zone/verify')
  ) return 'profile';
  return 'play';
}
