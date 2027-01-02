// Same screens as in the app (src/native/tournament there). Change both.
/** Small pieces shared by the tournament screens. */
import React from 'react';
import { Avatar } from '../ui/basics';
import { TitleBadge } from '../progress/titles';

export function Trophy({ size = 64, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M14 12H6C6 26 12 32 20 33M50 12H58C58 26 52 32 44 33" fill="none" stroke="#d9971c" strokeWidth="5" strokeLinecap="round" />
      <path d="M14 6H50V24A18 18 0 0 1 14 24Z" fill="#ffc93c" /><path d="M20 6H27V38C23 35 20 30 20 24Z" fill="#ffe48f" />
      <path d="M28 41H36V49H28Z" fill="#d9971c" /><rect x="17" y="49" width="30" height="9" rx="3" fill="#8a5d10" />
    </svg>
  );
}
const METAL = { 1: ['#ffc93c', '#c98a12'], 2: ['#dbe3ea', '#94a3b0'], 3: ['#e59a5c', '#a8612b'] } as Record<number, string[]>;
export const metalOf = (place: number) => METAL[place]?.[0] || '#7dd13b';
export function Medal({ place, size = 52 }: { place: number; size?: number; key?: React.Key }) {
  const [c, d] = METAL[place] || ['#a8d88c', '#5d9a3c'];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path d="M12 2H22L28 20H18Z" fill="#d64545" /><path d="M36 2H26L20 20H30Z" fill="#f0705f" />
      <circle cx="24" cy="31" r="15" fill={d} /><circle cx="24" cy="30" r="13" fill={c} />
      <text x="24" y="36" textAnchor="middle" fontSize={place > 9 ? 13 : 16} fontWeight="800" fill="#2a1c03">{place}</text>
    </svg>
  );
}
export function Flame() {
  return <svg width="13" height="17" viewBox="0 0 14 18" aria-hidden="true" className="shrink-0"><path d="M7 1C8 5 13 7 13 12A6 6 0 0 1 1 12C1 9 3 8 4 6C5 7 5 8 6 8C7 6 6 3 7 1Z" fill="#ff8a1f" /></svg>;
}
/** First name with the chess title before it. */
export function Name({ n, t, className = '' }: { n: string; t?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.35em] min-w-0 max-w-full align-bottom ${className}`}>
      {t && <TitleBadge title={{ id: 'cm', name: t, xp: 0, short: t }} />}<span className="truncate">{n}</span>
    </span>
  );
}
export const Face = ({ p, n, size, className = '' }: { p: string; n: string; size: number; className?: string; key?: React.Key }) => <Avatar src={p} name={n} size={size} className={className} />;

export const CARD = 'rounded-[18px] border border-[#2f5f42] bg-[#123a26]';
export const GOLD = 'rounded-[22px] border-2 border-[#f7b731] bg-[#2b3312]';
export const GREEN_BTN = 'native-press w-full h-[54px] rounded-[18px] bg-[#7dd13b] text-[#12290a] text-lg font-extrabold shadow-[0_5px_0_#468a17] flex items-center justify-center gap-2 disabled:opacity-60';
export const PLAIN_BTN = 'native-press w-full h-[54px] rounded-[18px] bg-[#1d4a31] border border-[#537a60] text-white text-base font-extrabold flex items-center justify-center gap-2';
export const SOFT = 'text-[#c6dfcb]';
