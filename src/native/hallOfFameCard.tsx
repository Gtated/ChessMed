/**
 * App-only: the gold "Hall of Fame" entry card (Ranks screen and Rewards screen).
 * With `fame` (live data from Ranks) it shows the number of titled players and the faces of the top ones;
 * without it (Rewards, which doesn't open the leaderboard listener) it shows a plain invitation.
 */
import React from 'react';
import { ChevronRight, Crown } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { Avatar } from './ui';
import type { FameGroup } from '../shared/progress/liveRanks';

export function HallOfFameCard({ fame, onOpen, className = '' }: { fame?: FameGroup[] | null; onOpen: () => void; className?: string }) {
  const players = fame?.flatMap((g) => g.players) ?? [];
  const top = players.slice(0, 3); // groups are highest title first, so these are the best players
  return (
    <button
      onClick={() => { haptics.light(); onOpen(); }}
      className={`hof-card native-press w-full text-left rounded-2xl px-4 py-3.5 border border-amber-400/50 flex items-center gap-3 ${className}`}
    >
      <span className="w-11 h-11 shrink-0 rounded-full bg-amber-400/15 border border-amber-300/40 flex items-center justify-center">
        <Crown className="w-6 h-6 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-extrabold text-amber-100 tracking-tight">Hall of Fame</span>
        <span className="block text-xs text-amber-100/70 truncate">
          {fame
            ? players.length
              ? `${players.length} titled player${players.length === 1 ? '' : 's'} · unlock a title to join`
              : 'No one yet. Be the first titled player!'
            : 'Every player with a title. Will you be next?'}
        </span>
      </span>
      {top.length > 0 && (
        <span className="flex -space-x-2 shrink-0">
          {top.map((p) => (
            <span key={p.uid} className="inline-flex rounded-full ring-2 ring-amber-900">
              <Avatar src={p.photoURL} name={p.fullName || p.username || 'Player'} size={26} />
            </span>
          ))}
        </span>
      )}
      <ChevronRight className="w-4 h-4 shrink-0 text-amber-200/70" />
    </button>
  );
}
