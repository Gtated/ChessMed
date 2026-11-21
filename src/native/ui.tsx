import React from 'react';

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

export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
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
