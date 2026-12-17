import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Zap, Swords, Puzzle, Star, CheckCircle2, Circle, ChevronRight, Clock, Trophy, Gift, HelpCircle, Snowflake, BookOpen, X } from 'lucide-react';
import AnimalFace from '../../shared/ui/AnimalFace';
import { ANIMAL_NAME, currentLesson, noteBunnyBadge } from '../../shared/learn/course';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { getUserActivities, getGlobalRatingLeaderboard } from '../../lib/chessFirebase';
import { useQuizDoneToday } from '../../shared/progress/dailyQuiz';
import type { ActivityLog } from '../../types/chessPlay';
import { haptics } from '../../lib/haptics';
import { Avatar, Skeleton } from '../ui';
import { istCountdown, istDayKey, toDate } from '../../shared/progress/time';
import { isStreakAlive } from '../../shared/progress/streakRule';
import { freezesOf, MAX_FREEZES, streakDayMarks, type FreezeFields } from '../../shared/progress/streakFreeze';
import { nextStreakMilestone } from '../../shared/progress/progress';
import { PlayerName, TitleBadge, nextTitle } from '../../shared/progress/titles';
import { markLaunchReady } from '../LaunchScreen';

const DAY_MS = 86400000;

type TaskId = 'quiz' | 'puzzle' | 'game';
// XP shown here is display text only, taken from the existing rules (app rewards / updateUserGamesRating). Every app game is free.
const TASKS: { id: TaskId; title: string; xp: string; to: string; icon: typeof Swords }[] = [
  { id: 'quiz', title: 'Daily quiz', xp: '+150 XP', to: '/play-zone/quiz', icon: HelpCircle },
  { id: 'puzzle', title: 'Solve 1 puzzle', xp: '+50 XP', to: '/play-zone/tactics', icon: Puzzle },
  { id: 'game', title: 'Play 1 game', xp: '+100 XP win', to: '/play-zone/arena', icon: Swords },
];

const GAME_TYPES = new Set(['game_win', 'game_loss', 'rating_update', 'tournament_rating_update']);
const isPuzzle = (a: ActivityLog) => a.type === 'quiz_win' || (a.type === 'quiz_correct' && /puzzle/i.test(a.title || ''));
const isGame = (a: ActivityLog) => GAME_TYPES.has(a.type);

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function timeAgo(ts: any): string {
  const d = toDate(ts);
  if (!d) return '';
  const mins = Math.max(1, Math.round((Date.now() - d.getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

export default function HomeScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [activity, setActivity] = useState<ActivityLog[] | null>(null);
  const [rank, setRank] = useState<number | null>(null);
  const [clock, setClock] = useState(istCountdown());

  useEffect(() => {
    const t = setInterval(() => setClock(istCountdown()), 30000);
    return () => clearInterval(t);
  }, []);

  // Has today's daily quiz been attempted? (from the quiz attempts, not lastQuizAttempt: see dailyQuiz.ts)
  const quizDone = useQuizDoneToday(user?.uid);

  // Recent activity (also used to tick off today's puzzle / game).
  useEffect(() => {
    if (!user || user.isAnonymous) { setActivity([]); return; }
    let alive = true;
    getUserActivities(user.uid, 30).then((a) => alive && setActivity(a)).catch(() => alive && setActivity([]));
    return () => { alive = false; };
  }, [user?.uid]);

  // Leaderboard position (same list as the Ranks tab's "All-time" view).
  useEffect(() => {
    if (!user) { setRank(null); return; }
    let alive = true;
    getGlobalRatingLeaderboard()
      .then((list) => { if (alive) { const i = (list || []).findIndex((p) => p.uid === user.uid); setRank(i >= 0 ? i + 1 : null); } })
      .catch(() => alive && setRank(null));
    return () => { alive = false; };
  }, [user?.uid]);

  const go = (path: string) => { haptics.light(); navigate(path); };
  const signIn = () => { haptics.light(); setAuthOpen(true); };
  const p = userProfile;
  const signedIn = !!user && !!p;

  // Tell the launch screen Home has real content (not the loading placeholders) so it can fade.
  useEffect(() => { if (!loading || p) requestAnimationFrame(() => markLaunchReady()); }, [loading, p]);

  if (loading && !p) {
    return (
      <div className="px-4 pt-6 space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-36" />
        <Skeleton className="h-40" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  // ---- Today ----
  const now = new Date();
  const todayKey = istDayKey(now);
  const lastQuiz = toDate(p?.lastQuizAttempt);
  const quizToday = quizDone;
  // Any activity today (quiz, puzzle, game...) keeps the streak: lastQuizAttempt is the last streak activity.
  const playedToday = !!lastQuiz && istDayKey(lastQuiz) === todayKey;
  const todays = (activity || []).filter((a) => { const d = toDate(a.timestamp); return !!d && istDayKey(d) === todayKey; });
  const done: Record<TaskId, boolean> = {
    quiz: quizToday,
    puzzle: todays.some(isPuzzle),
    game: todays.some(isGame),
  };
  const doneCount = TASKS.filter((t) => done[t.id]).length;
  const nextTask = TASKS.find((t) => !done[t.id]);

  // ---- Streak ----
  // Play every IST day: alive while the last activity was today or yesterday; it breaks at 12 AM IST.
  const streakAlive = isStreakAlive(p, now); // shared rule: streakRule.ts (same as the Streaks board + widget)
  const streak = streakAlive ? p!.streak : 0;
  const milestone = nextStreakMilestone(streak);
  // This IST week, Monday to Sunday. A day is lit if it falls inside the latest streak run (even one that has
  // since broken, so days really played this week stay lit); days covered by a Streak Freeze show a snowflake and
  // don't use up a streak day. Other days before today were missed; days after today are still to come.
  const anchor = lastQuiz ? istDayKey(lastQuiz) : null;
  const freezes = freezesOf(p as FreezeFields | null);
  const todayMs = Date.parse(todayKey); // midnight UTC of today's IST date
  const mondayMs = todayMs - ((new Date(todayMs).getUTCDay() + 6) % 7) * DAY_MS;
  const dayKeys = Array.from({ length: 7 }, (_, i) => new Date(mondayMs + i * DAY_MS).toISOString().slice(0, 10));
  const marks = streakDayMarks(anchor, p?.streak ?? 0, (p as FreezeFields | null)?.streakFreezeDays, dayKeys);
  const days = dayKeys.map((key, i) => {
    const lit = marks.get(key) === 'lit';
    const frozen = marks.get(key) === 'frozen';
    return { key, lit, frozen, today: key === todayKey, missed: !lit && !frozen && key < todayKey, label: 'MTWTFSS'[i] };
  });

  const goal = nextTitle(p);
  const goalPct = goal ? Math.min(100, ((p?.points ?? 0) / goal.xp) * 100) : 100;

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => (signedIn ? go('/me') : signIn())} aria-label={signedIn ? 'Open your profile' : 'Sign in'}
          className="native-press shrink-0 rounded-full">
          <Avatar src={p?.photoURL || user?.photoURL} name={p ? p.fullName || p.username : undefined} size={48} className="border-2 border-green-500/60" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-400">{greeting()}</p>
          <h1 className="text-xl font-bold text-white truncate">{signedIn ? <PlayerName user={p} name={p!.fullName?.split(' ')[0] || p!.username || 'Player'} /> : 'Welcome to ChessMed'}</h1>
        </div>
        {signedIn && (
          <button onClick={() => go('/rewards')} aria-label={`${p!.points.toLocaleString('en-IN')} XP. Open Rewards`}
            className="native-press shrink-0 flex items-center gap-1.5 pl-2.5 pr-3 py-1.5 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 text-slate-950 text-sm font-extrabold shadow-lg shadow-amber-900/30">
            <Gift className="w-4 h-4" /> {p!.points.toLocaleString('en-IN')} XP
          </button>
        )}
      </div>

      {signedIn ? (
        <>
          {/* Streak */}
          <section data-tour="streak" className="rounded-2xl p-4 bg-gradient-to-br from-orange-500/15 to-slate-900 border border-orange-500/30">
            <div className="flex items-center gap-3">
              <Flame className={`w-10 h-10 ${streak ? 'text-orange-400' : 'text-slate-600'}`} />
              <div className="flex-1 min-w-0">
                <p className="text-2xl font-extrabold text-white leading-none">{streak} day{streak === 1 ? '' : 's'}</p>
                <p className="text-xs text-slate-400 mt-1">Daily streak</p>
              </div>
              {milestone && (
                <div className="text-right">
                  <p className="text-xs text-slate-400">Day {milestone.day} bonus</p>
                  <p className="text-sm font-bold text-green-400">+{milestone.bonusXp.toLocaleString()} XP</p>
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5">
              {days.map((d) => (
                <div key={d.key} className="flex flex-col items-center gap-1">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center ${d.lit ? 'bg-orange-500 text-slate-950' : d.frozen ? 'bg-sky-400/20 text-sky-300 border border-sky-400/50' : d.today ? 'border-2 border-dashed border-orange-400/60 text-orange-300' : d.missed ? 'bg-red-500/10 border border-red-400/25 text-red-400/70' : 'bg-slate-800/50 text-slate-700'}`}>
                    {d.lit ? <Flame className="w-4 h-4" /> : d.frozen ? <Snowflake className="w-4 h-4" /> : d.missed ? <X className="w-3.5 h-3.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                  </span>
                  <span className={`text-[10px] ${d.today ? 'text-white font-bold' : 'text-slate-500'}`}>{d.label}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl bg-sky-400/10 border border-sky-400/25 px-3 py-2">
              <span className="flex gap-1">
                {Array.from({ length: MAX_FREEZES }, (_, i) => (
                  <Snowflake key={i} className={`w-4 h-4 ${i < freezes ? 'text-sky-300' : 'text-slate-700'}`} />
                ))}
              </span>
              <span className="text-xs text-slate-300 flex-1">
                <b className="text-white">{freezes}/{MAX_FREEZES} Streak Freezes</b> · {freezes > 0 ? 'a missed day won’t break your streak' : 'earn one every 7 streak days'}
              </span>
            </div>

            <p className="mt-3 text-sm text-slate-300">
              {playedToday && !streak
                ? <>Play again tomorrow to start a new streak.</>
                : playedToday
                ? <>Streak safe for today. {milestone ? <>{milestone.daysLeft} more day{milestone.daysLeft === 1 ? '' : 's'} to the day-{milestone.day} bonus.</> : 'You have reached every streak bonus!'}</>
                : streakAlive
                  ? <>Play today to keep your streak — <b className="text-white">{clock}</b> left (until 12 AM).</>
                  : <>Play today to start a new streak.</>}
            </p>
          </section>

          <TodaysLesson onOpen={go} badges={userProfile?.badges} />

          {/* Today's tasks */}
          <section className="rounded-2xl bg-slate-900/80 border border-slate-800">
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <h2 className="text-sm font-semibold text-slate-300">Today’s tasks</h2>
              <span className="text-xs font-semibold text-slate-400">{doneCount}/{TASKS.length} done</span>
            </div>
            <ul className="divide-y divide-slate-800">
              {TASKS.map((t) => {
                const ok = done[t.id];
                return (
                  <li key={t.id}>
                    <button onClick={() => go(t.to)} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
                      {ok ? <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" /> : <Circle className="w-6 h-6 text-slate-600 shrink-0" />}
                      <span className={`flex-1 ${ok ? 'text-slate-400 line-through' : 'text-white'}`}>{t.title}</span>
                      <span className={`text-xs font-bold ${ok ? 'text-emerald-400' : 'text-green-400'}`}>{ok ? 'Done' : t.xp}</span>
                      <ChevronRight className="w-4 h-4 text-slate-600" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* The one strong green button on this screen */}
          <button data-tour="continue" onClick={() => go(nextTask ? nextTask.to : '/play-zone')} className="native-press w-full rounded-2xl p-4 flex items-center gap-3 bg-gradient-to-r from-green-500 to-green-600 text-slate-950 text-left">
            {nextTask ? <nextTask.icon className="w-8 h-8" /> : <Swords className="w-8 h-8" />}
            <span className="flex-1">
              <span className="block font-extrabold text-lg leading-tight">{nextTask ? 'Continue' : 'Play now'}</span>
              <span className="text-sm font-medium opacity-80">{nextTask ? `${nextTask.title} · ${nextTask.xp}` : 'All tasks done — keep earning XP'}</span>
            </span>
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* XP, next title, rank, rating */}
          <section data-tour="xp" className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
            <button onClick={() => go('/rewards')} className="native-press w-full text-left">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm text-slate-400"><Zap className="w-4 h-4 text-green-500" /> Your XP</span>
                <span className="flex items-center gap-1 text-xs text-slate-400"><Gift className="w-3.5 h-3.5" /> Rewards <ChevronRight className="w-3.5 h-3.5" /></span>
              </div>
              <p className="mt-1 text-2xl font-extrabold text-white">{p!.points.toLocaleString()}</p>
              <div className="mt-2 h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-green-600 to-yellow-300 transition-all duration-500" style={{ width: `${goalPct}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-slate-400 flex items-center gap-1.5">
                {!goal ? 'Every title unlocked!' : <>{Math.max(0, goal.xp - p!.points).toLocaleString()} XP to <TitleBadge title={goal} /> {goal.name}</>}
              </p>
            </button>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button onClick={() => go('/play-zone/leaderboard')} className="native-press rounded-xl bg-slate-950/50 p-3 text-left">
                <span className="flex items-center gap-1 text-xs text-slate-400"><Trophy className="w-3.5 h-3.5 text-green-500" /> Rank</span>
                <span className="block mt-0.5 text-lg font-extrabold text-white">{rank ? `#${rank}` : '—'}</span>
              </button>
              <div className="rounded-xl bg-slate-950/50 p-3">
                <span className="flex items-center gap-1 text-xs text-slate-400"><Star className="w-3.5 h-3.5 text-green-500" /> Rating</span>
                <span className="block mt-0.5 text-lg font-extrabold text-white">{p!.rating}</span>
              </div>
            </div>
          </section>

          <DailyChallenge clock={clock} onClick={() => go('/play-zone/leaderboard')} />

          {/* Recent activity */}
          {!user!.isAnonymous && (
            <section>
              <h2 className="text-sm font-semibold text-slate-300 mb-2">Recent activity</h2>
              {activity === null ? (
                <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
              ) : activity.length === 0 ? (
                <p className="text-sm text-slate-500">Play a game or solve a puzzle to see your activity here.</p>
              ) : (
                <ul className="rounded-2xl bg-slate-900/80 border border-slate-800 divide-y divide-slate-800">
                  {activity.slice(0, 5).map((a, i) => (
                    <li key={a.id || i} className="flex items-center gap-3 px-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white truncate">{a.title}</p>
                        <p className="text-xs text-slate-500">{timeAgo(a.timestamp)}</p>
                      </div>
                      {a.points > 0 && <span className="text-sm font-bold text-emerald-400">+{a.points} XP</span>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      ) : (
        <>
          {/* Signed out: explain the daily loop, one strong button */}
          <section data-tour="intro" className="rounded-2xl p-4 bg-gradient-to-br from-green-600/15 to-slate-900 border border-green-600/30">
            <p className="font-semibold text-white">Play a little every day, earn chess titles</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li className="flex items-center gap-2"><Flame className="w-4 h-4 text-orange-400" /> Build a daily streak — bonus XP at 7, 14, 21 and 28 days</li>
              <li className="flex items-center gap-2"><Zap className="w-4 h-4 text-green-500" /> Earn XP from quizzes, puzzles and games</li>
              <li className="flex items-center gap-2"><Gift className="w-4 h-4 text-emerald-400" /> Reach XP milestones to unlock titles like GM before your name</li>
            </ul>
            <button data-tour="signin" onClick={signIn} className="native-press mt-4 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-bold">
              Sign in / Play as guest
            </button>
          </section>

          <section className="rounded-2xl bg-slate-900/80 border border-slate-800">
            <h2 className="px-4 pt-4 pb-2 text-sm font-semibold text-slate-300">Today’s tasks</h2>
            <ul className="divide-y divide-slate-800">
              {TASKS.map((t) => (
                <li key={t.id}>
                  <button onClick={() => go(t.to)} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
                    <t.icon className="w-5 h-5 text-slate-400 shrink-0" />
                    <span className="flex-1 text-white">{t.title}</span>
                    <span className="text-xs font-bold text-green-400">{t.xp}</span>
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>
                </li>
              ))}
            </ul>
            <p className="px-4 pb-4 pt-1 text-xs text-slate-500">Sign in to save your progress and keep a streak.</p>
          </section>

          <button onClick={() => go('/play-zone')} className="native-press w-full rounded-2xl p-4 flex items-center gap-3 border border-green-500/50 text-green-400 text-left">
            <Swords className="w-7 h-7" />
            <span className="flex-1"><span className="block font-bold text-white">Play now</span><span className="text-sm text-slate-400">See every game</span></span>
            <ChevronRight className="w-5 h-5" />
          </button>

          <DailyChallenge clock={clock} onClick={() => go('/play-zone/leaderboard')} />
        </>
      )}

      <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

/** Same lesson as the Learn tab's Continue card (course.ts). Hidden once every available lesson is finished. */
function TodaysLesson({ onOpen, badges }: { onOpen: (path: string) => void; badges?: string[] }) {
  noteBunnyBadge(badges); // Bunny beaten before -> the "Play Bunny" step is done
  const current = currentLesson();
  if (!current) return null;
  const { lesson, progress } = current;
  const pct = progress.total ? Math.min(100, (progress.done / progress.total) * 100) : 0;
  return (
    <section className="rounded-2xl p-4 bg-gradient-to-br from-emerald-500/15 to-slate-900 border border-emerald-400/30">
      <div className="flex items-center gap-3">
        <AnimalFace animal={lesson.teacher} size={72} className="shrink-0 -my-1" />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold tracking-widest text-emerald-300">TODAY’S LESSON</p>
          <p className="text-lg font-extrabold text-white leading-tight truncate">{lesson.title}</p>
          <p className="text-xs text-slate-400">{ANIMAL_NAME[lesson.teacher]} is teaching · {lesson.practice ? 'puzzle' : 'step'} {Math.min(progress.done + 1, progress.total)} of {progress.total}</p>
        </div>
      </div>
      <div className="mt-3 h-2 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-300" style={{ width: `${pct}%` }} />
      </div>
      <button onClick={() => onOpen(progress.continueTo)} className="native-press mt-3 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2">
        <BookOpen className="w-4 h-4" /> Continue lesson
      </button>
    </section>
  );
}

function DailyChallenge({ clock, onClick }: { clock: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="native-press w-full rounded-2xl p-4 bg-slate-900/80 border border-slate-800 text-left">
      <span className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-bold text-green-400"><Flame className="w-4 h-4" /> Daily Challenge</span>
        <span className="flex items-center gap-1 text-xs text-slate-300"><Clock className="w-3.5 h-3.5" /> ends in {clock}</span>
      </span>
      <span className="block mt-1.5 text-sm text-slate-400">Earn the most XP today. #1 earns the Daily Champion badge.</span>
    </button>
  );
}
