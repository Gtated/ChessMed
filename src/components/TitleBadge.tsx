import React from 'react';

/** Virtual titles earned with XP (no real-world prizes). Keep in sync with XP_TITLES in server.ts. */
export interface XpTitle {
  id: 'cm' | 'fm' | 'im' | 'gm' | 'sgm';
  label: string; // shown in the red badge
  name: string; // full name
  cost: number; // XP used to earn it
  rank: number; // higher = better
}

export const XP_TITLES: XpTitle[] = [
  { id: 'cm', label: 'CM', name: 'Cookie Master', cost: 5000, rank: 1 },
  { id: 'fm', label: 'FM', name: 'Fun Master', cost: 15000, rank: 2 },
  { id: 'im', label: 'IM', name: 'International Master', cost: 25000, rank: 3 },
  { id: 'gm', label: 'GM', name: 'Grandmaster', cost: 50000, rank: 4 },
  { id: 'sgm', label: 'Super GM', name: 'Super Grandmaster', cost: 100000, rank: 5 },
];

export const getXpTitle = (id?: string | null) => XP_TITLES.find((t) => t.id === id) || null;

/** Small red badge shown before a player's name, like titles on Chess.com. Renders nothing without a title. */
export function TitleBadge({ title, className = '' }: { title?: string | null; className?: string }) {
  const t = getXpTitle(title);
  if (!t) return null;
  return (
    <span
      className={
        'inline-flex items-center align-middle rounded-[4px] bg-[#B71C1C] px-1.5 py-[1px] mr-1.5 text-[0.75em] font-black leading-tight text-white tracking-wide not-italic normal-case ' +
        className
      }
    >
      {t.label}
    </span>
  );
}

/** Player name with their title badge in front, e.g. [GM] Claude. */
export function PlayerName({ name, title, className = '' }: { name: string; title?: string | null; className?: string }) {
  return (
    <span className={className}>
      <TitleBadge title={title} />
      {name}
    </span>
  );
}
