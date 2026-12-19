import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { TABS, tabForPath, tabRootPaths } from './tabs';

export { Avatar, Skeleton, ScreenLoader, Toast } from '../shared/ui/basics';

/**
 * On-screen back arrow: goes back one screen, or (if the screen was opened directly, e.g. from a
 * notification) to the root of the tab it belongs to.
 */
export function useGoBack() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return () => {
    haptics.light();
    const idx = (window.history.state && (window.history.state as { idx?: number }).idx) || 0;
    if (idx > 0) { navigate(-1); return; }
    const root = TABS.find((t) => t.id === tabForPath(pathname))?.root || '/';
    navigate(root === pathname ? '/' : root, { replace: true });
  };
}

export function BackButton() {
  const goBack = useGoBack();
  return (
    <button onClick={goBack} aria-label="Back" className="native-press w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-slate-200">
      <ArrowLeft className="w-6 h-6" />
    </button>
  );
}

/** Page title. Shows a back arrow on every screen that is not one of the bottom-tab roots. */
export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { pathname } = useLocation();
  if (!tabRootPaths.includes(pathname)) {
    return (
      <header className="flex items-center gap-2 px-2 pt-2 pb-3">
        <BackButton />
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-white leading-tight truncate">{title}</h1>
          {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
        </div>
      </header>
    );
  }
  return (
    <header className="px-4 pt-4 pb-3">
      <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
      {subtitle && <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>}
    </header>
  );
}
