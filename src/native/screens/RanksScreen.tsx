import { useGuideIntro } from '../../shared/voice/botVoice';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Clock, Flame, Search, RefreshCw, X, WifiOff, Share2 } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { getGlobalRatingLeaderboard, getDailyXpLeaderboard } from '../../lib/chessFirebase';
import type { UserProfile } from '../../types/chessPlay';
import { haptics } from '../../lib/haptics';
import { Avatar as PhotoAvatar, Skeleton } from '../ui';
import { istCountdown } from '../../shared/progress/time';
import { shareAchievement } from '../share';
import { PlayerName, topTitle } from '../../shared/progress/titles';
import { getStreakLeaderboard, placeMe, STREAK_BOARD_LIMIT, type StreakBoard } from '../../shared/progress/streakBoard';
import { aliveStreak } from '../../shared/progress/streakRule';
import { subscribeLiveBoards, type FameGroup } from '../../shared/progress/liveRanks';
import { useNavigate } from 'react-router-dom';
import { HallOfFameCard } from '../hallOfFameCard';

type Tab = 'global' | 'daily' | 'streak';
const PAGE = 30;

const nameOf = (p: UserProfile) => p.fullName || p.username || 'Player';
const xpOf = (p: UserProfile, tab: Tab) => (tab === 'daily' ? p.dailyXpEarned || 0 : p.points || 0);
/** Alive streak only (same rule as Home and the widget: streakRule.ts); a broken streak counts as 0. */
const streakOf = (p: UserProfile) => aliveStreak(p);
const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

/** The number on the right of a row: XP, or "🔥 23 days" on the Streaks tab. */
function Score({ p, tab, small = false }: { p: UserProfile; tab: Tab; small?: boolean }) {
  if (tab === 'streak') return <>🔥 {days(streakOf(p))}</>;
  return <>{xpOf(p, tab).toLocaleString()}<span className={`text-[10px] font-semibold ${small ? 'text-slate-400' : 'text-slate-500'}`}> XP</span></>;
}

const TAB_LIST: { id: Tab; label: string; icon?: typeof Flame }[] = [
  { id: 'global', label: 'All-time XP' },
  { id: 'daily', label: "Today's XP" },
  { id: 'streak', label: 'Streaks', icon: Flame },
];

function Avatar({ p, size = 40, ring = '', lazy = false }: { p: UserProfile; size?: number; ring?: string; lazy?: boolean }) {
  return <PhotoAvatar src={p.photoURL} name={nameOf(p)} size={size} className={ring} lazy={lazy} />;
}

export default function RanksScreen() {
  useGuideIntro('ranks-01'); // first visit: the animal guide explains this screen
  const { user, userProfile } = usePlayAuth();
  const [tab, setTab] = useState<Tab>('global');
  const [data, setData] = useState<Partial<Record<Tab, UserProfile[]>>>({});
  // Streaks has its own sorted query (streakBoard.ts); `cutoff` says whether the top-300 read was cut off.
  const [streakCutoff, setStreakCutoff] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [clock, setClock] = useState(istCountdown());
  const [authOpen, setAuthOpen] = useState(false);
  // Live mode: a Firestore listener keeps all three boards up to date. `liveKey` restarts it (Refresh button).
  const [live, setLive] = useState(false);
  const [liveKey, setLiveKey] = useState(0);
  const [fame, setFame] = useState<FameGroup[] | null>(null);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const navigate = useNavigate();

  const load = useCallback(async (which: Tab, force = false) => {
    if (!force && data[which]) { setLoading(false); return; }
    setLoading(true); setFailed(false);
    try {
      let list: UserProfile[];
      if (which === 'streak') {
        const b: StreakBoard = await getStreakLeaderboard(force); // force = Refresh: skips the 5-minute cache
        list = b.list as UserProfile[];
        setStreakCutoff(b.cutoff);
      } else {
        list = which === 'daily' ? await getDailyXpLeaderboard() : await getGlobalRatingLeaderboard();
      }
      setData((d) => ({ ...d, [which]: list || [] }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [data]);

  useEffect(() => {
    const unsub = subscribeLiveBoards(
      ({ global, daily, fame: f }) => {
        setData((d) => ({ ...d, global, daily }));
        setFame(f); setLive(true);
        if (tabRef.current !== 'streak') { setFailed(false); setLoading(false); }
      },
      () => { setLive(false); if (tabRef.current !== 'streak') load(tabRef.current, true); },
      liveKey > 0,
    );
    // Streaks isn't in the live listener: (re)load it here. After Refresh (liveKey > 0) skip the 5-minute cache.
    if (tab === 'streak') load('streak', liveKey > 0);
    return () => { unsub(); setLive(false); };
    // eslint-disable-next-line
  }, [liveKey]);
  // Before the first live snapshot (or if live fails), show the cached boards. Streaks always loads its own query.
  useEffect(() => { if (!live || tab === 'streak') load(tab); /* eslint-disable-next-line */ }, [tab]);

  // Refresh: restarts the live boards and re-reads Streaks without the 5-minute cache (see the liveKey effect).
  const refresh = () => {
    haptics.light(); setLoading(true); setFailed(false);
    if (tab !== 'streak') setData((d) => ({ ...d, streak: undefined })); // re-read Streaks next time it opens
    setLiveKey((k) => k + 1);
  };
  useEffect(() => {
    if (tab !== 'daily') return;
    const t = setInterval(() => setClock(istCountdown()), 20000);
    return () => clearInterval(t);
  }, [tab]);

  // Streaks: my row comes from my own profile (what Home shows), slotted in even when I'm outside the loaded top
  // list, so the board never shows a different streak for me than Home. `myBeyond` = below the top-300 read.
  const streakPlaced = useMemo(() => {
    const raw = data.streak;
    if (tab !== 'streak' || !raw) return null;
    const mine = user && userProfile ? ({ ...userProfile, uid: user.uid } as UserProfile) : null;
    return placeMe(raw, streakCutoff, mine);
  }, [tab, data.streak, streakCutoff, user, userProfile]);
  const list = streakPlaced ? streakPlaced.list : data[tab] ?? [];
  const myBeyond = !!streakPlaced?.beyond;
  const q = query.trim().toLowerCase();
  // Search matches name/username only — never e-mail or other private details.
  const filtered = useMemo(
    () => (q ? list.filter((p) => nameOf(p).toLowerCase().includes(q) || (p.username || '').toLowerCase().includes(q)) : list),
    [list, q],
  );

  const myIndex = user ? list.findIndex((p) => p.uid === user.uid) : -1;
  // My card shows my live numbers from the board when I'm on it (the profile in memory can lag behind).
  const myLive = myIndex >= 0 ? list[myIndex] : undefined;
  const me: UserProfile | null = userProfile && myLive
    ? { ...userProfile, points: myLive.points, dailyXpEarned: myLive.dailyXpEarned, streak: myLive.streak, lastXpDate: myLive.lastXpDate }
    : userProfile;
  const podium = !q && list.length >= 3 ? [list[1], list[0], list[2]] : [];
  const rest = q ? filtered : list.slice(podium.length ? 3 : 0);
  const restOffset = q ? 0 : podium.length ? 3 : 0;
  // Is my own row on screen right now? (podium, or within the rows shown so far)
  const meVisible = myIndex >= 0 && (q ? filtered.slice(0, shown).some((p) => p.uid === user?.uid) : myIndex < restOffset + shown);

  // My own row uses my live profile, so a title I just earned shows even if the list is cached.
  const view = (p: UserProfile): UserProfile =>
    user && userProfile && p.uid === user.uid ? { ...p, title: userProfile.title, ownedTitles: userProfile.ownedTitles } : p;

  const shareRank = () => {
    if (!me || myIndex < 0) return;
    const rank = myIndex + 1;
    const xp = xpOf(me, tab).toLocaleString();
    const name = nameOf(me);
    const title = topTitle(me)?.short;
    if (tab === 'streak') {
      const s = streakOf(me);
      shareAchievement({ emoji: '🔥', big: `#${rank}`, label: `on the ChessMed streak board · ${days(s)}`, name, title,
        message: `I'm #${rank} on the ChessMed streak board with a ${s}-day streak! 🔥 Can you beat me?` });
      return;
    }
    shareAchievement(tab === 'daily'
      ? { emoji: rank === 1 ? '🏆' : '🔥', big: `#${rank}`, label: "on today's Daily Challenge", name, title,
          message: `I'm #${rank} on today's ChessMed Daily Challenge with ${xp} XP!${rank === 1 ? ' 🏆' : ''} Can you beat me?` }
      : { emoji: rank === 1 ? '👑' : '♟️', big: `#${rank}`, label: `of all ChessMed players · ${xp} XP`, name, title,
          message: `I'm ranked #${rank} of all ChessMed players with ${xp} XP! ♟️ Can you beat me?` });
  };

  const switchTab = (t: Tab) => { if (t !== tab) { haptics.selection(); setShown(PAGE); setQuery(''); setSearching(false); setTab(t); } };

  return (
    <div className="px-4 pt-4 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          Ranks
          {live && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-500/15 text-green-400 text-[10px] font-bold uppercase tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" /> Live
            </span>
          )}
        </h1>
        <div className="flex gap-2">
          <button aria-label="Search players" onClick={() => { haptics.light(); setSearching((s) => !s); setQuery(''); }} className="native-press w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300">
            {searching ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>
          <button aria-label="Refresh" onClick={refresh} className="native-press w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300">
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {searching && (
        <input
          autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search players"
          className="mt-3 w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder:text-slate-500 outline-none focus:border-green-500/60"
        />
      )}

      {/* Hall of Fame entry (gold, so players notice it and aim for a title) */}
      <HallOfFameCard fame={fame} onOpen={() => navigate('/play-zone/leaderboard/hall-of-fame')} className="mt-4" />

      {/* Segmented control */}
      <div className="mt-4 p-1 rounded-2xl bg-slate-900 border border-slate-800 grid grid-cols-3 gap-1" role="tablist">
        {TAB_LIST.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => switchTab(id)}
            className={`native-press py-2.5 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-1 ${tab === id ? 'bg-green-500 text-slate-950' : 'text-slate-400'}`}>
            {Icon && <Icon className="w-4 h-4" />}{label}
          </button>
        ))}
      </div>

      {/* Daily challenge banner */}
      {tab === 'daily' && (
        <div className="mt-3 rounded-2xl p-4 bg-gradient-to-br from-green-600/15 to-slate-900 border border-green-600/30">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-green-400 font-bold text-sm"><Flame className="w-4 h-4" /> Daily Challenge</span>
            <span className="flex items-center gap-1 text-xs text-slate-300"><Clock className="w-3.5 h-3.5" /> resets in {clock}</span>
          </div>
          <p className="mt-2 text-sm text-slate-300">Earn the most XP today. <b className="text-white">#1</b> earns the <b className="text-white">Daily Champion</b> badge.</p>
        </div>
      )}

      {/* Your rank */}
      <div className="mt-3">
        {!user || !userProfile ? (
          <button onClick={() => { haptics.light(); setAuthOpen(true); }} className="native-press w-full text-left rounded-2xl p-4 bg-slate-900/80 border border-slate-800">
            <span className="block font-semibold text-white">See where you stand</span>
            <span className="block text-sm text-slate-400">Sign in to join the leaderboard.</span>
          </button>
        ) : (
          <div className="rounded-2xl p-4 bg-slate-900/80 border border-green-500/30 flex items-center gap-3">
            <Avatar p={userProfile} size={44} ring="ring-2 ring-green-500/70" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-slate-400">Your rank</p>
              <p className="font-bold text-white truncate"><PlayerName user={userProfile} name={nameOf(userProfile)} /></p>
            </div>
            <div className="text-right">
              <p className="text-xl font-extrabold text-green-500">{myIndex >= 0 ? `#${myIndex + 1}` : tab === 'streak' && myBeyond ? `#${STREAK_BOARD_LIMIT}+` : '—'}</p>
              <p className="text-xs text-slate-400">{tab === 'streak' ? `🔥 ${days(streakOf(me!))}` : `${xpOf(me!, tab).toLocaleString()} XP`}</p>
            </div>
            {myIndex >= 0 && (
              <button aria-label="Share your rank" onClick={shareRank} className="native-press w-10 h-10 rounded-full bg-green-500 text-slate-950 flex items-center justify-center shrink-0">
                <Share2 className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
        {user && userProfile && myIndex < 0 && !loading && !failed && (
          <p className="mt-1.5 px-1 text-xs text-slate-500">{tab === 'daily' ? 'Only the top 5 are listed today. Earn more XP to get in!' : tab === 'streak' ? (streakOf(userProfile) > 0 ? `You're outside the top ${STREAK_BOARD_LIMIT}. Keep your streak going to climb the board.` : 'Start a streak today!') : 'Play a game or solve a puzzle to get ranked.'}</p>
        )}
      </div>

      {/* Content */}
      {loading && !list.length ? (
        <div className="mt-5 space-y-3" aria-busy="true">
          <div className="flex items-end justify-center gap-3"><Skeleton className="h-28 w-24" /><Skeleton className="h-36 w-24" /><Skeleton className="h-24 w-24" /></div>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : failed && !list.length ? (
        <div className="mt-8 text-center">
          <WifiOff className="w-10 h-10 mx-auto text-slate-600" />
          <p className="mt-3 text-slate-300 font-semibold">Couldn’t load the rankings</p>
          <p className="text-sm text-slate-500">Check your connection and try again.</p>
          <button onClick={refresh} className="native-press mt-4 px-6 py-2.5 rounded-xl bg-green-500 text-slate-950 font-bold">Retry</button>
        </div>
      ) : !list.length ? (
        <p className="mt-10 text-center text-slate-500">{tab === 'daily' ? 'No one has earned XP yet today. Be the first!' : tab === 'streak' ? "No active streaks yet. Solve today's puzzle to start one!" : 'No players yet.'}</p>
      ) : (
        <>
          {/* Podium */}
          {podium.length === 3 && (
            <div className="mt-6 grid grid-cols-3 gap-2 items-end">
              {podium.map((p) => {
                const rank = list.indexOf(p) + 1;
                const gold = rank === 1;
                const tone = rank === 1 ? 'text-green-500 border-green-500/50' : rank === 2 ? 'text-slate-200 border-slate-400/40' : 'text-orange-400 border-orange-500/40';
                return (
                  <div key={p.uid} className={`rounded-2xl border bg-slate-900/80 px-2 pb-3 pt-3 text-center ${tone} ${gold ? 'pb-5 -translate-y-2' : ''} ${p.uid === user?.uid ? 'ring-2 ring-green-500/60' : ''}`}>
                    {gold ? <Crown className="w-5 h-5 mx-auto mb-1 text-green-500" /> : <span className="block text-sm font-extrabold mb-1">#{rank}</span>}
                    <div className="flex justify-center"><Avatar p={p} size={gold ? 56 : 48} /></div>
                    <p className="mt-2 text-xs font-semibold text-white truncate"><PlayerName user={view(p)} name={nameOf(p)} /></p>
                    <p className="text-sm font-extrabold"><Score p={p} tab={tab} small /></p>
                    {tab === 'daily' && rank === 1 && <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/15 text-green-400">Champion badge</span>}
                  </div>
                );
              })}
            </div>
          )}

          {/* List */}
          {rest.length > 0 && (
            <ul className="mt-5 rounded-2xl bg-slate-900/80 border border-slate-800 divide-y divide-slate-800 overflow-hidden">
              {rest.slice(0, shown).map((p, i) => {
                const rank = q ? list.indexOf(p) + 1 : restOffset + i + 1;
                const me = p.uid === user?.uid;
                return (
                  <li key={p.uid} className={`flex items-center gap-3 px-3 py-3 ${me ? 'bg-green-500/10' : ''}`}>
                    <span className="w-8 text-center text-sm font-bold text-slate-400">{rank}</span>
                    <Avatar p={p} size={38} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate flex items-center min-w-0"><PlayerName user={view(p)} name={nameOf(p)} className="min-w-0" />{me && <span className="ml-1.5 shrink-0 text-[10px] text-green-400 font-bold">YOU</span>}</p>
                      {tab !== 'streak' && <p className="text-xs text-slate-500">{p.gamesPlayed || 0} games</p>}
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-white"><Score p={p} tab={tab} /></span>
                  </li>
                );
              })}
            </ul>
          )}
          {q && rest.length === 0 && <p className="mt-8 text-center text-slate-500">No players match “{query}”.</p>}
          {rest.length > shown && (
            <button onClick={() => { haptics.light(); setShown((s) => s + PAGE); }} className="native-press mt-3 w-full py-3 rounded-xl border border-slate-700 text-slate-300 font-semibold">
              Show more
            </button>
          )}
        </>
      )}

      {/* Streaks: my own row pinned at the bottom when it isn't on screen */}
      {tab === 'streak' && user && userProfile && !loading && !failed && !meVisible && (
        <div className="mt-4 rounded-2xl bg-slate-900/80 border border-green-500/30 flex items-center gap-3 px-3 py-3">
          <span className="w-8 text-center text-sm font-bold text-slate-400">{myIndex >= 0 ? myIndex + 1 : myBeyond ? `${STREAK_BOARD_LIMIT}+` : '—'}</span>
          <Avatar p={userProfile} size={38} />
          <p className="flex-1 min-w-0 text-sm font-semibold text-white truncate flex items-center">
            <PlayerName user={userProfile} name={nameOf(userProfile)} className="min-w-0" />
            <span className="ml-1.5 shrink-0 text-[10px] text-green-400 font-bold">YOU</span>
          </p>
          <span className="shrink-0 text-sm font-extrabold text-white">
            {streakOf(userProfile) > 0 ? `🔥 ${days(streakOf(userProfile))}` : <span className="text-xs font-semibold text-green-400">Start a streak today!</span>}
          </span>
        </div>
      )}

      <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
