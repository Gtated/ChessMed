import { useEffect, useState } from 'react';
import { Check, Flame, Trophy, Zap } from 'lucide-react';
import { XP_TITLES, getXpTitle } from '../TitleBadge';
import { usePlayAuth } from '../../context/PlayAuthContext';
import {
  getDailyXpLeaderboard,
  getGlobalRatingLeaderboard,
  getStreakLeaderboard,
} from '../../lib/chessFirebase';
import { UserProfile } from '../../types/chessPlay';

type LeaderboardTab = 'daily' | 'xp' | 'streaks';

type DayState = 'played' | 'freeze' | 'empty';

interface WeekDayCell {
  label: string;
  state: DayState;
}

const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const EXAMPLE_WEEK: WeekDayCell[] = [
  { label: 'Mon', state: 'played' },
  { label: 'Tue', state: 'played' },
  { label: 'Wed', state: 'played' },
  { label: 'Thu', state: 'freeze' },
  { label: 'Fri', state: 'played' },
  { label: 'Sat', state: 'empty' },
  { label: 'Sun', state: 'empty' },
];

const SAMPLE_LEADERBOARD: Record<
  LeaderboardTab,
  Array<{ name: string; value: string; titleBadge?: string }>
> = {
  daily: [
    { name: 'Player 1', value: '420 XP', titleBadge: 'CM' },
    { name: 'Player 2', value: '360 XP' },
    { name: 'Player 3', value: '290 XP' },
    { name: 'Player 4', value: '240 XP' },
    { name: 'Player 5', value: '180 XP' },
  ],
  xp: [
    { name: 'Player 1', value: '54,200 XP', titleBadge: 'GM' },
    { name: 'Player 2', value: '28,900 XP', titleBadge: 'IM' },
    { name: 'Player 3', value: '17,400 XP', titleBadge: 'FM' },
    { name: 'Player 4', value: '8,600 XP', titleBadge: 'CM' },
    { name: 'Player 5', value: '4,100 XP' },
  ],
  streaks: [
    { name: 'Player 1', value: '42 days', titleBadge: 'IM' },
    { name: 'Player 2', value: '31 days', titleBadge: 'FM' },
    { name: 'Player 3', value: '19 days', titleBadge: 'CM' },
    { name: 'Player 4', value: '14 days' },
    { name: 'Player 5', value: '9 days' },
  ],
};

function buildSignedInWeek(streak: number): WeekDayCell[] {
  // JS getDay(): 0 Sun, 1 Mon ... 6 Sat -> convert to 0 Mon .. 6 Sun
  const todayIdx = (new Date().getDay() + 6) % 7;
  const clamped = Math.min(Math.max(streak, 0), 7);
  const playedIndices = new Set<number>();

  for (let i = 0; i < clamped; i++) {
    const idx = todayIdx - i;
    if (idx >= 0) {
      playedIndices.add(idx);
    }
  }

  return WEEK_LABELS.map((label, idx) => ({
    label,
    state: playedIndices.has(idx) ? 'played' : 'empty',
  }));
}

function isRealPlayer(p: UserProfile): boolean {
  if (!p || !p.uid) return false;
  if (p.uid.startsWith('mock') || p.uid.startsWith('legend')) return false;
  return Boolean(p.username || p.fullName);
}

export default function StreaksAndTitlesSection() {
  const { user, userProfile } = usePlayAuth();
  const isSignedIn = Boolean(userProfile && user && !user.isAnonymous);
  const userStreak = isSignedIn && typeof userProfile?.streak === 'number' ? userProfile.streak : 0;

  const weekCells: WeekDayCell[] =
    isSignedIn && userStreak > 0 ? buildSignedInWeek(userStreak) : EXAMPLE_WEEK;
  const showingExampleWeek = !(isSignedIn && userStreak > 0);

  const [activeTab, setActiveTab] = useState<LeaderboardTab>('daily');
  const [rows, setRows] = useState<Array<{ name: string; value: string; titleBadge?: string }>>([]);
  const [isSample, setIsSample] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);

    const fetcher =
      activeTab === 'daily'
        ? getDailyXpLeaderboard(5)
        : activeTab === 'xp'
        ? getGlobalRatingLeaderboard(5)
        : getStreakLeaderboard(5);

    fetcher
      .then((list) => {
        if (!mounted) return;
        const real = (list || []).filter(isRealPlayer).slice(0, 5);

        const nonZero =
          activeTab === 'daily'
            ? real.filter((u) => (u.dailyXpEarned || 0) > 0)
            : activeTab === 'streaks'
            ? real.filter((u) => (u.streak || 0) > 0)
            : real.filter((u) => (u.points || 0) > 0);

        if (nonZero.length > 0) {
          setRows(
            nonZero.map((u) => {
              const titleObj = getXpTitle(u.title);
              const val =
                activeTab === 'daily'
                  ? `${(u.dailyXpEarned || 0).toLocaleString()} XP`
                  : activeTab === 'xp'
                  ? `${(u.points || 0).toLocaleString()} XP`
                  : `${u.streak || 0} ${u.streak === 1 ? 'day' : 'days'}`;
              return {
                name: u.username || u.fullName || 'Player',
                value: val,
                titleBadge: titleObj?.label,
              };
            })
          );
          setIsSample(false);
        } else {
          setRows(SAMPLE_LEADERBOARD[activeTab]);
          setIsSample(true);
        }
      })
      .catch(() => {
        if (!mounted) return;
        setRows(SAMPLE_LEADERBOARD[activeTab]);
        setIsSample(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [activeTab]);

  return (
    <section id="ranks" className="bg-[#0b1220] py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <span className="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-[#f97316] mb-2">
            STREAKS &amp; RANKS
          </span>
          <h2 className="font-game text-3xl sm:text-4xl lg:text-5xl text-white tracking-tight">
            COME BACK DAILY. GET YOUR TITLE.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Side: Week Streak Row + Title Ladder */}
          <div className="lg:col-span-7 space-y-6">
            {/* Week Streak Card */}
            <div className="bg-[#111a2e] border border-[#1e293b] rounded-[22px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-2">
                  <Flame className="w-5 h-5 text-[#f97316]" aria-hidden="true" />
                  <h3 className="font-game text-xl text-white">
                    {showingExampleWeek
                      ? 'DAILY STREAK TRACKER'
                      : `${userStreak} DAY STREAK`}
                  </h3>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#0b1220] border border-[#1e293b] text-[#94a3b8]">
                  {showingExampleWeek ? 'Example week' : 'Your week'}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-2 sm:gap-3">
                {weekCells.map((cell) => (
                  <div
                    key={cell.label}
                    className="flex flex-col items-center gap-2"
                  >
                    <div
                      className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center border-2 ${
                        cell.state === 'played'
                          ? 'bg-[#f97316] border-[#fb923c] text-[#0b1220]'
                          : cell.state === 'freeze'
                          ? 'bg-[#1d4ed8] border-[#3b82f6] text-white'
                          : 'bg-[#0b1220] border-[#1e293b] text-[#475569]'
                      }`}
                      aria-label={`${cell.label}: ${cell.state}`}
                    >
                      {cell.state === 'played' && (
                        <Check className="w-5 h-5 stroke-[3]" aria-hidden="true" />
                      )}
                      {cell.state === 'freeze' && (
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          aria-hidden="true"
                        >
                          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
                        </svg>
                      )}
                    </div>
                    <span className="text-[11px] sm:text-xs font-bold text-[#94a3b8]">
                      {cell.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t border-[#1e293b] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#94a3b8] font-medium">
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#f97316]" aria-hidden="true" />
                  Played day
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#1d4ed8]" aria-hidden="true" />
                  Streak freeze
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#0b1220] border border-[#334155]" aria-hidden="true" />
                  Upcoming day
                </span>
              </div>
            </div>

            {/* Title Ladder Card (uses existing XP_TITLES from TitleBadge.tsx) */}
            <div className="bg-[#111a2e] border border-[#1e293b] rounded-[22px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <h3 className="font-game text-xl text-white">
                  CHESSMED TITLE LADDER
                </h3>
                <span className="text-xs font-semibold text-[#94a3b8]">
                  Earned by playing only
                </span>
              </div>

              <div className="space-y-2.5">
                {XP_TITLES.map((title) => (
                  <div
                    key={title.id}
                    className="flex items-center justify-between gap-3 bg-[#0b1220] border border-[#1e293b] rounded-[14px] px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="inline-flex items-center justify-center rounded-[6px] px-2.5 py-1 text-xs font-black tracking-wide text-white shrink-0"
                        style={{ backgroundColor: '#B71C1C' }}
                      >
                        {title.label}
                      </span>
                      <span className="text-sm font-bold text-[#e2e8f0] truncate">
                        {title.name}
                      </span>
                    </div>

                    <span className="font-game text-sm sm:text-base text-[#fbbf24] tabular-nums shrink-0">
                      {title.cost.toLocaleString()} XP
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Side: Live Top 5 Leaderboard */}
          <div className="lg:col-span-5 bg-[#111a2e] border border-[#1e293b] rounded-[22px] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#fbbf24]" aria-hidden="true" />
                <h3 className="font-game text-xl text-white">LEADERBOARD</h3>
              </div>
              {isSample && !loading && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#0b1220] border border-[#334155] text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  Sample
                </span>
              )}
            </div>

            {/* Tabs */}
            <div
              className="grid grid-cols-3 gap-1.5 bg-[#0b1220] p-1.5 rounded-[14px] border border-[#1e293b] mb-5"
              role="tablist"
              aria-label="Leaderboard categories"
            >
              {(
                [
                  { id: 'daily', label: 'Daily' },
                  { id: 'xp', label: 'Most XP' },
                  { id: 'streaks', label: 'Streaks' },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-2 px-2 rounded-[10px] text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#22c55e] text-[#0b1220]'
                        : 'text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Rows */}
            <div className="space-y-2.5">
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-14 rounded-[14px] bg-[#0b1220] border border-[#1e293b] animate-pulse"
                    />
                  ))
                : rows.map((row, idx) => (
                    <div
                      key={`${activeTab}-${idx}-${row.name}`}
                      className="flex items-center justify-between gap-3 bg-[#0b1220] border border-[#1e293b] rounded-[14px] px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-game text-sm shrink-0 ${
                            idx === 0
                              ? 'bg-[#fbbf24] text-[#0b1220]'
                              : idx === 1
                              ? 'bg-[#94a3b8] text-[#0b1220]'
                              : idx === 2
                              ? 'bg-[#f97316] text-[#0b1220]'
                              : 'bg-[#1e293b] text-[#e2e8f0]'
                          }`}
                        >
                          {idx + 1}
                        </span>

                        <div className="flex items-center gap-1.5 min-w-0">
                          {row.titleBadge && (
                            <span
                              className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-black text-white shrink-0"
                              style={{ backgroundColor: '#B71C1C' }}
                            >
                              {row.titleBadge}
                            </span>
                          )}
                          <span className="text-sm font-bold text-[#e2e8f0] truncate">
                            {row.name}
                          </span>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-extrabold text-[#22c55e] tabular-nums shrink-0">
                        {activeTab === 'streaks' ? (
                          <Flame className="w-3.5 h-3.5 text-[#f97316]" aria-hidden="true" />
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-[#fbbf24]" aria-hidden="true" />
                        )}
                        {row.value}
                      </span>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
