/**
 * App-only: XP Titles (CM, FM, IM, GM, Super GM). Players earn them with XP on the Rewards tab.
 * The server (POST /api/titles/claim) takes the XP and writes `title` + `ownedTitles` on play_users/{uid};
 * the app only reads those fields and never writes them. Titles can never be paid for with money.
 */
import React from 'react';
import { auth } from '../lib/firebase';

export type TitleId = 'cm' | 'fm' | 'im' | 'gm' | 'sgm';

export interface TitleDef {
  id: TitleId;
  /** Short label inside the red badge. */
  short: string;
  name: string;
  xp: number;
}

/** Lowest to highest. */
export const TITLES: TitleDef[] = [
  { id: 'cm', short: 'CM', name: 'Cookie Master', xp: 5000 },
  { id: 'fm', short: 'FM', name: 'Fun Master', xp: 15000 },
  { id: 'im', short: 'IM', name: 'International Master', xp: 25000 },
  { id: 'gm', short: 'GM', name: 'Grandmaster', xp: 50000 },
  { id: 'sgm', short: 'Super GM', name: 'Super Grandmaster', xp: 100000 },
];

const RANK: Record<string, number> = Object.fromEntries(TITLES.map((t, i) => [t.id, i]));

interface HasTitle { title?: string | null; ownedTitles?: string[] | null }

/** Ids the player owns (from `ownedTitles`, plus `title` in case only that is set). */
export function ownedTitleIds(p?: HasTitle | null): Set<TitleId> {
  const ids = [...(p?.ownedTitles || []), ...(p?.title ? [p.title] : [])].filter((id) => id in RANK);
  return new Set(ids as TitleId[]);
}

/** The highest title the player owns, or null. */
export function topTitle(p?: HasTitle | null): TitleDef | null {
  let best: TitleDef | null = null;
  for (const id of ownedTitleIds(p)) if (!best || RANK[id] > RANK[best.id]) best = TITLES[RANK[id]];
  return best;
}

/** Red title badge, e.g. [GM]. Same style for every title; sized from the surrounding text. */
export function TitleBadge({ title, className = '' }: { title: TitleDef; className?: string }) {
  return (
    <span
      className={`inline-flex items-center shrink-0 rounded-[3px] px-[0.35em] text-[0.78em] font-bold leading-[1.45] text-white whitespace-nowrap ${className}`}
      style={{ backgroundColor: '#B71C1C' }}
    >
      {title.short}
    </span>
  );
}

/**
 * A player's name with their highest title before it: [GM] Claude. Players without a title show just the name.
 * Use this everywhere the app shows a player name. `name` overrides the name taken from the profile.
 */
export function PlayerName({ user, name, className = '' }: {
  user?: (HasTitle & { fullName?: string; username?: string }) | null;
  name?: string;
  className?: string;
}) {
  const t = topTitle(user);
  const text = name ?? (user?.fullName || user?.username || 'Player');
  if (!t) return <span className={className}>{text}</span>;
  return (
    <span className={`inline-flex items-center gap-[0.3em] max-w-full min-w-0 align-bottom ${className}`}>
      <TitleBadge title={t} />
      <span className="truncate">{text}</span>
    </span>
  );
}

/** Plain-text form for share messages and canvas cards: "GM Claude". */
export function titledName(p: (HasTitle & { fullName?: string; username?: string }) | null | undefined, name?: string): string {
  const text = name ?? (p?.fullName || p?.username || 'Player');
  const t = topTitle(p);
  return t ? `${t.short} ${text}` : text;
}

export interface ClaimResult { ok: true; title: TitleId; xp: number; ownedTitles: TitleId[] }

/** Asks the server to give this title. Throws with the server's own error text (shown to the player as-is). */
export async function claimTitle(title: TitleId): Promise<ClaimResult> {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) throw new Error('Please sign in again.');
  const token = await u.getIdToken();
  let res: Response;
  try {
    res = await fetch('/api/titles/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title }),
    });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !(data as any).ok) throw new Error((data as any).error || 'Something went wrong. Please try again.');
  return data as ClaimResult;
}

/** The next title to aim for: the lowest one not owned yet (null when all are earned). */
export function nextTitle(p?: HasTitle | null): TitleDef | null {
  const owned = ownedTitleIds(p);
  return TITLES.find((t) => !owned.has(t.id)) || null;
}
