/**
 * Animal Bot ladder (app only): Bunny is open; each next animal unlocks when you BEAT the one before it,
 * and every win earns that animal's badge (badges only - no XP, no prizes).
 *
 * Signed-in players: progress = the bot badges in play_users/{uid}.badges (added with arrayUnion; allowed by
 * the existing Firestore rules because points/XP don't change). Not signed in: kept on this phone only.
 */
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { ChessAiLevel } from '../../lib/chessEngineAi';

export const BOT_BADGE_IDS: Record<ChessAiLevel, string> = {
  1: 'bot_bunny',
  2: 'bot_fox',
  3: 'bot_bear',
  4: 'bot_eagle',
  5: 'bot_lion',
  6: 'bot_santa', // 🎅 Christmas special - not part of the ladder
};

/** 🎅 Santa Bot: always unlocked, and beating him never unlocks or skips an animal. */
export const SANTA_LEVEL = 6 as const;
const SANTA_LOCAL_KEY = 'cm_santa_beaten';

/** Has this player beaten Santa (profile badge, or this device when not signed in)? */
export function beatSanta(badges: string[] | undefined | null, signedIn: boolean): boolean {
  if (signedIn) return !!badges?.includes('bot_santa');
  try { return localStorage.getItem(SANTA_LOCAL_KEY) === '1'; } catch { return false; }
}

const LOCAL_KEY = 'cm_bots_beaten';

function localBeaten(): number {
  try { return parseInt(localStorage.getItem(LOCAL_KEY) || '0', 10) || 0; } catch { return 0; }
}

/** Highest bot level this player has beaten (0 = none yet). */
export function highestBeaten(badges: string[] | undefined | null, signedIn: boolean): number {
  if (!signedIn) return localBeaten();
  let best = 0;
  for (const lvl of [1, 2, 3, 4, 5] as ChessAiLevel[]) if (badges?.includes(BOT_BADGE_IDS[lvl])) best = lvl;
  return best;
}

export const isBotUnlocked = (level: ChessAiLevel, beaten: number) => level === SANTA_LEVEL || level <= beaten + 1;

/** Saves a win. Returns true when it is a NEW badge (first time beating this animal). */
export async function recordBotWin(level: ChessAiLevel, uid: string | null | undefined, badges: string[] | undefined | null): Promise<boolean> {
  if (!uid && level === SANTA_LEVEL) {
    const isNew = !beatSanta(null, false);
    try { localStorage.setItem(SANTA_LOCAL_KEY, '1'); } catch { /* storage blocked */ }
    return isNew;
  }
  if (!uid) {
    const prev = localBeaten();
    if (level > prev) { try { localStorage.setItem(LOCAL_KEY, String(level)); } catch { /* storage blocked */ } }
    return level > prev;
  }
  const id = BOT_BADGE_IDS[level];
  if (badges?.includes(id)) return false;
  await updateDoc(doc(db, 'play_users', uid), { badges: arrayUnion(id) });
  return true;
}
