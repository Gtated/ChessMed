/**
 * Small building blocks used by the app AND the website (moved from src/native/ui.tsx): profile picture,
 * loading placeholders, toast.
 */
import React, { useState } from 'react';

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
