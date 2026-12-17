/**
 * Read-only progress maths for the app's Home screen.
 * Nothing here awards or deducts XP - it only mirrors the existing rules for display.
 */
import { calculateStreakMilestones } from '../../lib/chessFirebase';

/** Streak milestone days; the bonus XP comes from calculateStreakMilestones (the real rule). */
export const STREAK_DAYS = [7, 14, 21, 28];

export function nextStreakMilestone(streak: number): { day: number; bonusXp: number; daysLeft: number } | null {
  const day = STREAK_DAYS.find((d) => d > (streak || 0));
  if (!day) return null;
  return { day, bonusXp: calculateStreakMilestones(day, []).bonusXp, daysLeft: day - (streak || 0) };
}
