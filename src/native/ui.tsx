import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { TABS, tabForPath, tabRootPaths } from './tabs';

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

const loadedPhotos = new Set<string>();

/** Ask Google for a photo close to the size we show (default Google photos are bigger than needed). */
function sizedPhoto(url: string, px: number) {
  if (/googleusercontent\.com/.test(url)) return url.replace(/=s\d+(-c)?$/, '') + `=s${px}-c`;
  return url;
}

/**
 * Round profile picture. The player's initial shows at once; the photo fades in when it has loaded,
 * and if it fails the initial simply stays (no empty grey circle while waiting).
 */
export function Avatar({ src, name, size = 40, className = '', lazy = false }: {
  src?: string | null; name?: string; size?: number; className?: string; lazy?: boolean;
}) {
  const url = src ? sizedPhoto(src, Math.round(size * 2)) : '';
  const [loaded, setLoaded] = useState(() => !!url && loadedPhotos.has(url));
  const [failed, setFailed] = useState(false);
  const initial = (name || '♞').trim().charAt(0).toUpperCase() || '♞';
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={`relative shrink-0 inline-flex items-center justify-center rounded-full overflow-hidden bg-slate-800 text-green-400 font-bold ${className}`}>
      {!loaded && initial}
      {url && !failed && (
        <img
          src={url} alt="" referrerPolicy="no-referrer" decoding="async" loading={lazy ? 'lazy' : 'eager'}
          onLoad={() => { loadedPhotos.add(url); setLoaded(true); }}
          onError={() => setFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </span>
  );
}

export function BackButton() {
  const goBack = useGoBack();
  return (
    <button onClick={goBack} aria-label="Back" className="native-press w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-slate-200">
      <ArrowLeft className="w-6 h-6" />
    </button>
  );
}

// `key` is listed because this project's React types don't add it to function components automatically.
export function Skeleton({ className = '' }: { className?: string; key?: React.Key }) {
  return <div className={`native-skeleton ${className}`} />;
}

/** Full-screen route loading state (shown while a lazy screen loads). */
export function ScreenLoader() {
  return (
    <div className="px-4 pt-6 space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-28 w-full" />
      <div className="grid grid-cols-3 gap-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
      <Skeleton className="h-40 w-full" />
    </div>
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

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-slate-800 text-slate-100 text-sm shadow-xl border border-slate-700"
      style={{ bottom: 'calc(76px + var(--sab, 0px))' }}
      role="status"
    >
      {message}
    </div>
  );
}
