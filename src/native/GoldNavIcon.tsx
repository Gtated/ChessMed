/**
 * App-only: gold duotone icons for the bottom tabs (Home, Play, Learn, Ranks, More). Drawn in code, no image files.
 * active: bright gold with a glow; inactive: muted antique gold. Gradient ids are unique per icon (useId).
 */
import React, { useId } from 'react';

export type GoldIconName = 'home' | 'play' | 'learn' | 'ranks' | 'more';

const SHAPES: Record<GoldIconName, (id: string) => React.ReactNode> = {
  home: (id) => (<>
    <path d="M4 13 L14 4 L24 13 V24 a1.5 1.5 0 0 1 -1.5 1.5 H5.5 A1.5 1.5 0 0 1 4 24 Z" fill={`url(#${id}B)`}/>
 <path d="M2.5 13.5 L14 3 L25.5 13.5" fill="none" stroke={`url(#${id}T)`} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
 <rect x="11" y="16" width="6" height="9.5" rx="1.2" fill="#7c4a03"/>
 <rect x="6.5" y="14" width="3.4" height="3.4" rx=".6" fill="#fff6d1" opacity=".9"/>
  </>),
  play: (id) => (<>
    <path d="M5 4 L16.5 15.5 L14.5 17.5 L3 6 Z" fill={`url(#${id}T)`}/>
 <path d="M23 4 L11.5 15.5 L13.5 17.5 L25 6 Z" fill={`url(#${id}B)`}/>
 <path d="M3 4 h4 l-4 4z M25 4 h-4 l4 4z" fill="#fff6d1"/>
 <rect x="5.2" y="17.3" width="7.6" height="2.6" rx="1.2" transform="rotate(45 9 18.6)" fill="#7c4a03"/>
 <rect x="15.2" y="17.3" width="7.6" height="2.6" rx="1.2" transform="rotate(-45 19 18.6)" fill="#7c4a03"/>
 <circle cx="5.5" cy="22.5" r="2.3" fill={`url(#${id}T)`}/><circle cx="22.5" cy="22.5" r="2.3" fill={`url(#${id}T)`}/>
  </>),
  learn: (id) => (<>
    <path d="M14 7 C10 5 6 5 3 6.2 V22.5 C6 21.3 10 21.3 14 23.3 Z" fill={`url(#${id}T)`}/>
 <path d="M14 7 C18 5 22 5 25 6.2 V22.5 C22 21.3 18 21.3 14 23.3 Z" fill={`url(#${id}B)`}/>
 <path d="M14 7 V23.3" stroke="#7c4a03" strokeWidth="1.4"/>
 <path d="M6 10 h5 M6 13.5 h5 M17 10 h5 M17 13.5 h5" stroke="#7c4a03" strokeWidth="1.3" strokeLinecap="round" opacity=".55"/>
 <path d="M19.5 15.5 l1.1 2.2 2.4 .35 -1.75 1.7 .4 2.4 -2.15-1.15 -2.15 1.15 .4-2.4 -1.75-1.7 2.4-.35z" fill="#fff6d1"/>
  </>),
  ranks: (id) => (<>
    <path d="M8 4 H20 V11 a6 6 0 0 1 -12 0 Z" fill={`url(#${id}T)`}/>
 <path d="M8 6.5 H4.5 a3.5 3.5 0 0 0 4.2 5.6 M20 6.5 h3.5 a3.5 3.5 0 0 1 -4.2 5.6" fill="none" stroke={`url(#${id}B)`} strokeWidth="2"/>
 <path d="M12.3 16.5 h3.4 v4 h-3.4z" fill={`url(#${id}B)`}/>
 <rect x="8" y="20.5" width="12" height="4.5" rx="1.3" fill={`url(#${id}B)`}/>
 <path d="M14 6.3 l1.2 2.4 2.6 .4 -1.9 1.8 .45 2.6 -2.35-1.25 -2.35 1.25 .45-2.6 -1.9-1.8 2.6-.4z" fill="#fff6d1"/>
  </>),
  more: (id) => (<>
    <rect x="3.5" y="3.5" width="9" height="9" rx="2.6" fill={`url(#${id}T)`}/>
 <rect x="15.5" y="3.5" width="9" height="9" rx="2.6" fill={`url(#${id}B)`}/>
 <rect x="3.5" y="15.5" width="9" height="9" rx="2.6" fill={`url(#${id}B)`}/>
 <rect x="15.5" y="15.5" width="9" height="9" rx="4.5" fill={`url(#${id}T)`}/>
  </>),
};

export default function GoldNavIcon({ name, active, size = 26 }: { name: GoldIconName; active: boolean; size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true"
      style={{ opacity: active ? 1 : 0.8, filter: active ? 'drop-shadow(0 2px 4px rgba(245,179,1,.55))' : undefined, transition: 'all .2s' }}>
      <defs>
        <linearGradient id={`${id}T`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={active ? '#ffe58a' : '#d9c48a'} />
          <stop offset="1" stopColor={active ? '#f5b301' : '#a8893f'} />
        </linearGradient>
        <linearGradient id={`${id}B`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={active ? '#f2b705' : '#a08240'} />
          <stop offset="1" stopColor={active ? '#c47f00' : '#6f5a2c'} />
        </linearGradient>
      </defs>
      {SHAPES[name](id)}
    </svg>
  );
}
