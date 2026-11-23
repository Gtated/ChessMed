/**
 * App-only: prize XP prices and small prize pictures for the Rewards tab.
 * The website keeps its own prices in src/data/xpShopData.ts (shared file - not changed here).
 * ClaimPrizeModal deducts item.xpCost, so the app passes these app-priced items to it.
 */
import React, { useId } from 'react';
import { PHYSICAL_SHOP_ITEMS, ShopItem } from '../data/xpShopData';

/** XP price of each prize inside the app (set by the owner on 2026-11-24). */
export const APP_PRIZE_XP: Record<string, number> = {
  prize_wristband: 20000,
  prize_silver_medal: 25000,
  prize_gold_medal: 35000,
  prize_chess_set: 100000,
};

/** The physical prizes with app prices, cheapest first. */
export const APP_PRIZES: ShopItem[] = PHYSICAL_SHOP_ITEMS
  .map((it) => ({ ...it, xpCost: APP_PRIZE_XP[it.id] ?? it.xpCost }))
  .sort((a, b) => a.xpCost - b.xpCost);

/** Short name for cards: "ChessMed Silver Grandmaster Medal" -> "Silver Grandmaster Medal". */
export const shortPrizeName = (title: string) => title.replace(/^ChessMed /, '').replace(/\s*\(.*\)\s*$/, '');

/** Background glow behind each picture. */
export const PRIZE_GLOW: Record<ShopItem['imageType'], string> = {
  wristband: 'from-amber-500/25 via-slate-900 to-slate-950',
  silver_medal: 'from-sky-400/25 via-slate-900 to-slate-950',
  gold_medal: 'from-yellow-400/30 via-slate-900 to-slate-950',
  chess_set: 'from-emerald-500/25 via-slate-900 to-slate-950',
};

/** Points of cell (c, r) on a board drawn as a trapezoid (near edge wider than far edge). */
function boardCell(c: number, r: number, cols: number, rows: number) {
  const top = { y: 36, l: 13, r: 51 };
  const bot = { y: 54, l: 4, r: 60 };
  const at = (cc: number, rr: number) => {
    const t = rr / rows;
    const y = top.y + (bot.y - top.y) * t;
    const l = top.l + (bot.l - top.l) * t;
    const rgt = top.r + (bot.r - top.r) * t;
    return `${(l + ((rgt - l) * cc) / cols).toFixed(2)},${y.toFixed(2)}`;
  };
  return [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)].join(' ');
}

/** A small drawn picture of the prize (inline SVG, so it is sharp at any size and needs no download). */
export function PrizeArt({ type, className = 'w-full h-full' }: { type: ShopItem['imageType']; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const g = (n: string) => `${n}-${id}`;
  const url = (n: string) => `url(#${g(n)})`;

  if (type === 'wristband') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={g('band')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#334155" /><stop offset="1" stopColor="#020617" />
          </linearGradient>
          <linearGradient id={g('gold')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fde68a" /><stop offset="0.5" stopColor="#f59e0b" /><stop offset="1" stopColor="#b45309" />
          </linearGradient>
        </defs>
        <g transform="rotate(-16 32 32)">
          {/* back half of the band */}
          <path d="M10 33 A22 11 0 0 1 54 33" fill="none" stroke="#0b1120" strokeWidth="9" />
          <path d="M10 33 A22 11 0 0 1 54 33" fill="none" stroke={url('gold')} strokeWidth="0.8" opacity="0.5" transform="translate(0 -4.2)" />
          {/* front half */}
          <path d="M10 33 A22 11 0 0 0 54 33" fill="none" stroke={url('band')} strokeWidth="9" />
          <path d="M8 31.5 A24 13.5 0 0 0 56 31.5" fill="none" stroke={url('gold')} strokeWidth="1" />
          <path d="M12 34.5 A20 8.5 0 0 0 52 34.5" fill="none" stroke={url('gold')} strokeWidth="1" />
          <text x="32" y="47.6" textAnchor="middle" fontSize="7.5" fontWeight="900" fill={url('gold')}>♞</text>
          <text x="22.5" y="45.4" textAnchor="middle" fontSize="3" fontWeight="800" fill={url('gold')} letterSpacing="0.3" transform="rotate(12 22.5 45)">CHESS</text>
          <text x="41.5" y="45.6" textAnchor="middle" fontSize="3" fontWeight="800" fill={url('gold')} letterSpacing="0.3" transform="rotate(-12 41.5 45)">MED</text>
        </g>
        <ellipse cx="32" cy="58" rx="18" ry="2" fill="#000" opacity="0.35" />
      </svg>
    );
  }

  if (type === 'silver_medal' || type === 'gold_medal') {
    const gold = type === 'gold_medal';
    const metal = gold ? ['#fef3c7', '#facc15', '#b45309'] : ['#f8fafc', '#cbd5e1', '#64748b'];
    const ribbonA = gold ? '#dc2626' : '#2563eb';
    const ribbonB = gold ? '#991b1b' : '#1e3a8a';
    const stripe = gold ? '#fbbf24' : '#e2e8f0';
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={g('disc')} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor={metal[0]} /><stop offset="0.55" stopColor={metal[1]} /><stop offset="1" stopColor={metal[2]} />
          </radialGradient>
          <linearGradient id={g('rim')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={metal[0]} /><stop offset="1" stopColor={metal[2]} />
          </linearGradient>
        </defs>
        {/* ribbon */}
        <polygon points="14,1 25,1 37,29 29,31" fill={ribbonA} />
        <polygon points="18.5,1 21,1 33.5,30 31.5,30.5" fill={stripe} opacity="0.9" />
        <polygon points="50,1 39,1 27,29 35,31" fill={ribbonB} />
        <polygon points="45.5,1 43,1 30.5,30 32.5,30.5" fill={stripe} opacity="0.75" />
        {/* loop + disc */}
        <circle cx="32" cy="27.5" r="2.6" fill="none" stroke={url('rim')} strokeWidth="1.6" />
        <circle cx="32" cy="44" r="16" fill={url('disc')} stroke={url('rim')} strokeWidth="2" />
        <circle cx="32" cy="44" r="11.5" fill="none" stroke={metal[2]} strokeWidth="0.8" opacity="0.7" />
        {/* laurels */}
        {[0, 1, 2, 3].flatMap((i) => {
          const deg = 135 + i * 28; // left side of the disc, top to bottom
          const x = 32 + 13.7 * Math.cos((deg * Math.PI) / 180);
          const y = 44 + 13.7 * Math.sin((deg * Math.PI) / 180);
          return [
            <ellipse key={`l${i}`} cx={x} cy={y} rx="1" ry="2.1" fill={metal[2]} opacity="0.75" transform={`rotate(${deg} ${x} ${y})`} />,
            <ellipse key={`r${i}`} cx={64 - x} cy={y} rx="1" ry="2.1" fill={metal[2]} opacity="0.75" transform={`rotate(${180 - deg} ${64 - x} ${y})`} />,
          ];
        })}
        <text x="32" y="49.5" textAnchor="middle" fontSize="14" fontWeight="900" fill={metal[2]}>♞</text>
        <path d="M23 34 A12 12 0 0 1 30 31" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
      </svg>
    );
  }

  // chess_set: a small board with a white king and a black pawn on it
  const cols = 6;
  const rows = 3;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={g('white')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id={g('black')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#475569" /><stop offset="1" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <polygon points="4,54 60,54 60,57 4,57" fill="#14532d" />
      {Array.from({ length: cols * rows }, (_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        return <polygon key={i} points={boardCell(c, r, cols, rows)} fill={(c + r) % 2 ? '#15803d' : '#ecfccb'} />;
      })}
      {/* black pawn */}
      <g transform="translate(-4 4)">
        <ellipse cx="24" cy="40.5" rx="6" ry="1.4" fill="#000" opacity="0.35" />
        <path d="M18.5 40 h11 l-1.2-2.6 h-1.3 l-1.6-6.4 h1.6 v-2 h-7 v2 h1.6 l-1.6 6.4 h-1.3 z" fill={url('black')} stroke="#94a3b8" strokeWidth="0.5" />
        <circle cx="24" cy="25.6" r="3.6" fill={url('black')} stroke="#94a3b8" strokeWidth="0.5" />
      </g>
      {/* white king */}
      <g transform="translate(2 4)">
        <ellipse cx="40" cy="40.5" rx="7" ry="1.5" fill="#000" opacity="0.35" />
        <path d="M33.5 40 h13 l-1.4-3 h-1.3 l-1.6-9 h1.6 v-2.5 h-2 l1.6-3.2 h-6.8 l1.6 3.2 h-2 v2.5 h1.6 l-1.6 9 h-1.3 z" fill={url('white')} stroke="#64748b" strokeWidth="0.5" />
        <rect x="39.2" y="14.5" width="1.6" height="7" rx="0.4" fill={url('white')} stroke="#64748b" strokeWidth="0.4" />
        <rect x="37.2" y="16.3" width="5.6" height="1.6" rx="0.4" fill={url('white')} stroke="#64748b" strokeWidth="0.4" />
      </g>
    </svg>
  );
}
