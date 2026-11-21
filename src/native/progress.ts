/**
 * Read-only progress maths for the app's Home and Rewards screens.
 * Nothing here awards or deducts XP - it only mirrors the existing rules for display.
 */
import { calculateStreakMilestones } from '../lib/chessFirebase';

/** Physical prize milestones every 25,000 XP - same formula as PlayZoneHome / XPShopPage. */
export const PRIZE_STEP = 25000;

export function prizeProgress(points: number) {
  const pts = Math.max(0, points || 0);
  const next = Math.max(PRIZE_STEP, Math.ceil((pts + 1) / PRIZE_STEP) * PRIZE_STEP);
  const prev = next - PRIZE_STEP;
  const pct = Math.min(100, Math.max(0, ((pts - prev) / PRIZE_STEP) * 100));
  return { next, prev, pct, left: next - pts };
}

/** Streak milestone days; the bonus XP comes from calculateStreakMilestones (the real rule). */
export const STREAK_DAYS = [7, 14, 21, 28];

export function nextStreakMilestone(streak: number): { day: number; bonusXp: number; daysLeft: number } | null {
  const day = STREAK_DAYS.find((d) => d > (streak || 0));
  if (!day) return null;
  return { day, bonusXp: calculateStreakMilestones(day, []).bonusXp, daysLeft: day - (streak || 0) };
}
