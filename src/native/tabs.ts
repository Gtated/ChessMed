export type TabId = 'home' | 'play' | 'learn' | 'ranks' | 'more';

/** Bottom tabs. Icons are drawn by GoldNavIcon (src/native/GoldNavIcon.tsx), named after the tab id. */
export interface TabDef {
  id: TabId;
  label: string;
  root: string;
}

export const TABS: TabDef[] = [
  { id: 'home', label: 'Home', root: '/' },
  { id: 'play', label: 'Play', root: '/play-zone' },
  { id: 'learn', label: 'Learn', root: '/learn' },
  { id: 'ranks', label: 'Ranks', root: '/play-zone/leaderboard' },
  { id: 'more', label: 'More', root: '/more' },
];

export const tabRootPaths = TABS.map((t) => t.root).concat(['/ranks']);

/** Which tab "owns" a given URL (used to highlight the bar and remember each tab's own screen stack). */
export function tabForPath(path: string): TabId {
  if (path === '/') return 'home';
  if (path.startsWith('/play-zone/leaderboard') || path === '/ranks') return 'ranks';
  if (path === '/learn' || path.startsWith('/learn/') || path.startsWith('/play-zone/basics')) return 'learn';
  if (
    path === '/more' ||
    path.startsWith('/more/') ||
    // Everything that used to be in the Rewards and Profile tabs
    path.startsWith('/rewards') ||
    path.startsWith('/shop') ||
    path.startsWith('/play/shop') ||
    path.startsWith('/play-zone/shop') ||
    path.startsWith('/me') ||
    path.startsWith('/hub') ||
    path.startsWith('/certificates') ||
    path.startsWith('/play-zone/verify') ||
    path === '/privacy-policy' ||
    path === '/rewards-rules' ||
    path === '/delete-account'
  ) return 'more';
  return 'play';
}
