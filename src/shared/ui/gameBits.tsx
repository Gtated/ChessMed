/** Game-screen pieces used by the app AND the website (moved from src/native/gameUi.tsx). */
import React, { useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import type { UserProfile } from '../../types/chessPlay';
import { haptics } from '../../lib/haptics';
import { countStreakActivity } from '../progress/streakActivity';
import { replayGuide } from '../voice/botVoice';
import { useVoicesOn } from '../voice/voiceSettings';

/** 🔊 "Hear it again": replays this screen's guide intro (hidden while Animal voices is Off). */
export function HearAgainButton({ ids }: { ids: string[] }) {
  if (!useVoicesOn()) return null;
  return (
    <button aria-label="Hear it again" onClick={() => { haptics.selection(); replayGuide(ids); }}
      className="native-press shrink-0 h-9 px-2.5 mr-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-200 flex items-center gap-1 text-xs font-semibold">
      <Volume2 className="w-4 h-4 text-amber-300" /> Hear it
    </button>
  );
}

/**
 * Latest known profile for app game screens. After any XP write the next XP call must start from the NEW
 * balance even before the auth context refreshes, otherwise that write would undo the last one.
 * Use `profileRef.current` (not `userProfile`) when calling the XP functions.
 * Every game in the app is FREE (Google Play Families policy, 1.2.8): there is no entry fee and XP is never
 * taken away. `startGame` only counts today for the daily streak (playing anything keeps the streak).
 */
export function useLiveProfile() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const profileRef = useRef<UserProfile | null>(userProfile);
  useEffect(() => { if (userProfile) profileRef.current = userProfile; }, [userProfile]);

  const startGame = () => {
    if (!user) return;
    countStreakActivity(user.uid).finally(() => refreshProfile().catch(() => {}));
  };
  const remember = (p: UserProfile | null | undefined) => {
    if (p) profileRef.current = p;
    countStreakActivity(user?.uid).finally(() => refreshProfile().catch(() => {}));
  };
  return { profileRef, startGame, remember };
}

/** Rewards list for a game lobby, e.g. "Each puzzle solved +50 XP". Rewards only - never fees or losses. */
export function RewardRules({ rows }: { rows: { label: string; value: string; tone: string }[] }) {
  return (
    <ul className="rounded-2xl bg-slate-950/50 border border-slate-800 divide-y divide-slate-800">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center justify-between px-4 py-3 text-sm">
          <span className="text-slate-300">{r.label}</span>
          <span className={`font-bold ${r.tone}`}>{r.value}</span>
        </li>
      ))}
    </ul>
  );
}
