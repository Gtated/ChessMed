/**
 * App: Square Sprint (board-coordinates trainer). The game itself is the shared component
 * src/components/games/SquareSprint.tsx; this screen loads/saves the player's data.
 *
 * Rewards (owner's spec, 28 Nov 2026): free to play. XP per round = min(score, 30), only for the first 5 rounds
 * of the IST day; later rounds still count for personal bests. XP goes through calculateAllowedXp +
 * updateUserProfile like the puzzles, so dailyXpEarned (Daily Challenge / Daily Champion) and the daily cap
 * work, and remember() counts the day for the streak.
 * Saved on play_users/{uid}: squareSprintBest {easy, normal, hard}, squareSprintDay {date, rounds}.
 * Every round is logged in play_activities (type "square_sprint", with level / score / accuracy).
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { addActivityLog, calculateAllowedXp, getIstTodayStr, updateUserProfile } from '../../lib/chessFirebase';
import type { UserProfile } from '../../types/chessPlay';
import { haptics } from '../../lib/haptics';
import SquareSprint, { type SprintEvent, type SprintLevel, type SprintResult } from '../../components/games/SquareSprint';
import { guideHeard, guideText, speakGuide, useGuideIntro } from '../voice/botVoice';
import { GameHeader, SignInCard } from '../shell';
import { useLiveProfile } from '../ui/gameBits';
import { Skeleton } from '../ui/basics';
import { streakCalmPoint } from '../progress/streakCelebrationQueue';

const XP_ROUNDS_PER_DAY = 5;
const XP_MAX_PER_ROUND = 30;
const SOUND_OFF_KEY = 'cm_square_sprint_sound_off';
const LEVEL_NAME: Record<SprintLevel, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

type SprintFields = {
  squareSprintBest?: Partial<Record<SprintLevel, number>>;
  squareSprintDay?: { date: string; rounds: number };
};
type Profile = UserProfile & SprintFields;

const roundsToday = (p: Profile | null | undefined) => {
  const d = p?.squareSprintDay;
  return d && d.date === getIstTodayStr() ? d.rounds || 0 : 0;
};

export default function SquareSprintScreen() {
  useGuideIntro(['sprint-01', 'sprint-03']); // first visit: Eagle explains the game, then the levels
  const navigate = useNavigate();
  const { user, userProfile, loading } = usePlayAuth();
  const { profileRef, remember } = useLiveProfile();
  const [soundOn, setSoundOn] = useState(() => { try { return localStorage.getItem(SOUND_OFF_KEY) !== '1'; } catch { return true; } });
  // Bests also kept on screen right after a round (before the profile refresh arrives).
  const [localBest, setLocalBest] = useState<Partial<Record<SprintLevel, number>>>({});

  const header = <GameHeader title="Square Sprint" subtitle="Find the square before time runs out" guide={['sprint-01', 'sprint-03']} />;
  if (loading && !userProfile) return <div className="pb-6">{header}<div className="px-4 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-48" /></div></div>;
  if (!user) return <div className="pb-6">{header}<SignInCard game="Square Sprint" blurb="Learn the chessboard: tap the square the Eagle calls out. Free to play." /></div>;

  const profile = userProfile as Profile | null;
  const saved = profile?.squareSprintBest || {};
  const bests: Partial<Record<SprintLevel, number>> = {
    easy: Math.max(saved.easy || 0, localBest.easy || 0),
    normal: Math.max(saved.normal || 0, localBest.normal || 0),
    hard: Math.max(saved.hard || 0, localBest.hard || 0),
  };
  const left = Math.max(0, XP_ROUNDS_PER_DAY - roundsToday(profile));
  const xpNote = left > 0
    ? `Free · up to +${XP_MAX_PER_ROUND} XP a round · ${left} of ${XP_ROUNDS_PER_DAY} XP rounds left today`
    : `Free · today's ${XP_ROUNDS_PER_DAY} XP rounds are done. Keep playing for personal bests!`;

  const toggleSound = () => {
    haptics.selection();
    setSoundOn((on) => { try { localStorage.setItem(SOUND_OFF_KEY, on ? '1' : '0'); } catch { /* ignore */ } return !on; });
  };

  // Eagle's voice: countdown (first Hard round explains the flipped board) and the results line.
  const onEvent = (e: SprintEvent) => {
    if (e.type === 'countdown') {
      if (e.level === 'hard' && !guideHeard('sprint-05')) speakGuide('sprint-05', { once: true });
      else speakGuide('sprint-04');
      return;
    }
    const p = (profileRef.current || userProfile) as Profile | null;
    const fifthXpRound = roundsToday(p) + 1 === XP_ROUNDS_PER_DAY; // this round used the last XP round of the day
    speakGuide(fifthXpRound ? 'sprint-08' : e.newBest ? 'sprint-06' : ['sprint-07a', 'sprint-07b', 'sprint-07c', 'sprint-07d'][e.eagleIndex] || 'sprint-07a');
  };

  const onRoundEnd = async (r: SprintResult) => {
    const p = (profileRef.current || userProfile) as Profile | null;
    if (!p) return { xp: 0, note: 'Sign in to save your rounds.' };
    const today = getIstTodayStr();
    const done = roundsToday(p);
    const wanted = done < XP_ROUNDS_PER_DAY ? Math.min(r.score, XP_MAX_PER_ROUND) : 0;
    const best = { ...(p.squareSprintBest || {}) };
    if (r.score > (best[r.level] || 0)) best[r.level] = r.score;
    setLocalBest((b) => ({ ...b, [r.level]: Math.max(b[r.level] || 0, r.score) }));

    const updates: Partial<Profile> = { squareSprintBest: best, squareSprintDay: { date: today, rounds: done + 1 } };
    let xp = 0;
    if (wanted > 0) {
      const { pointsEarned, newDailyXpEarned, todayStr } = calculateAllowedXp(p, wanted);
      xp = pointsEarned;
      if (xp > 0) Object.assign(updates, { points: (p.points || 0) + xp, dailyXpEarned: newDailyXpEarned, lastXpDate: todayStr });
    }
    try {
      await updateUserProfile(user.uid, updates as Partial<UserProfile>);
      remember({ ...p, ...updates } as UserProfile); // also counts today for the streak
      // Daily streak celebration: may show once the results screen has had its moment.
      window.setTimeout(() => streakCalmPoint(), 1500);
    } catch (e) {
      console.warn('Square Sprint not saved:', e);
      return { xp: 0, note: 'Could not save this round. Check your connection.' };
    }
    // Round log for a future parent report (extra fields are allowed by the activity rules).
    addActivityLog({
      userId: user.uid, type: 'square_sprint',
      title: `Square Sprint (${LEVEL_NAME[r.level]}): ${r.score} squares`,
      description: `Found ${r.score} squares in 60 seconds with ${r.accuracy}% accuracy (best ${r.bestStreak} in a row)${xp ? `, +${xp} XP` : ''}.`,
      points: xp, timestamp: new Date(),
      level: r.level, score: r.score, accuracy: r.accuracy, bestStreak: r.bestStreak,
    } as Parameters<typeof addActivityLog>[0]).catch(() => {});

    const note = wanted === 0 ? `No XP after ${XP_ROUNDS_PER_DAY} rounds a day. Bests still count!`
      : xp === 0 ? 'Daily XP limit reached.'
      : xp < wanted ? 'Daily XP limit reached.'
      : undefined;
    return { xp, note };
  };

  return (
    <div className="pb-6">
      {header}
      <SquareSprint
        bests={bests}
        soundOn={soundOn}
        onToggleSound={toggleSound}
        haptic={(k) => (k === 'error' ? haptics.error() : k === 'success' ? haptics.success() : k === 'selection' ? haptics.selection() : haptics.light())}
        onRoundEnd={onRoundEnd}
        onEvent={onEvent}
        eagleLines={['sprint-07a', 'sprint-07b', 'sprint-07c', 'sprint-07d'].map(guideText)}
        onBack={() => { haptics.light(); navigate('/play-zone'); }}
        xpNote={xpNote}
      />
    </div>
  );
}
