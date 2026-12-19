/**
 * App-only: Hall of Fame. Every real player who has earned an XP title, highest title at the top
 * (Super GM, GM, IM, FM, CM). Each player shows once, under their highest title, sorted by XP.
 * Live from the shared play_users listener (liveRanks.ts). Sample "legend" players are never listed.
 */
import { useGuideIntro } from '../voice/botVoice';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, WifiOff, ChevronRight, Sparkles } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import type { UserProfile } from '../../types/chessPlay';
import { haptics } from '../../lib/haptics';
import { Avatar, Skeleton } from '../ui/basics';
import { ScreenHeader } from '../shell';
import { PlayerName, TITLES, TitleBadge, nextTitle, topTitle, type TitleId } from '../progress/titles';
import { subscribeLiveBoards, type FameGroup } from '../progress/liveRanks';

const GROUP_PAGE = 20;
const nameOf = (p: UserProfile) => p.fullName || p.username || 'Player';

/** Look of each title's section: the higher the title, the richer the colour. */
const STYLE: Record<TitleId, { icon: string; ring: string; head: string; glow: string }> = {
  sgm: { icon: '👑', ring: 'border-amber-300/60', head: 'from-amber-400/30 via-yellow-300/10 to-transparent text-amber-200', glow: 'shadow-lg shadow-amber-400/20' },
  gm:  { icon: '🏆', ring: 'border-amber-500/40', head: 'from-amber-500/20 to-transparent text-amber-300', glow: 'shadow-md shadow-amber-500/10' },
  im:  { icon: '🥇', ring: 'border-yellow-600/35', head: 'from-yellow-600/15 to-transparent text-yellow-300', glow: '' },
  fm:  { icon: '🥈', ring: 'border-slate-400/30', head: 'from-slate-400/15 to-transparent text-slate-200', glow: '' },
  cm:  { icon: '♟️', ring: 'border-orange-700/30', head: 'from-orange-700/15 to-transparent text-orange-300', glow: '' },
};

export default function HallOfFameScreen() {
  useGuideIntro('hof-01'); // first visit: the animal guide explains this screen
  const navigate = useNavigate();
  const { user, userProfile } = usePlayAuth();
  const [fame, setFame] = useState<FameGroup[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [shown, setShown] = useState<Partial<Record<TitleId, number>>>({});

  useEffect(() => {
    setFailed(false);
    return subscribeLiveBoards((b) => { setFame(b.fame); setFailed(false); }, () => setFailed(true), retry > 0);
  }, [retry]);

  const total = fame?.reduce((n, g) => n + g.players.length, 0) ?? 0;
  const myTitle = topTitle(userProfile);
  const next = userProfile ? nextTitle(userProfile) : TITLES[0];
  const points = userProfile?.points || 0;
  // My own row uses my live profile, so a title I just earned shows straight away.
  const view = (p: UserProfile): UserProfile =>
    user && userProfile && p.uid === user.uid ? { ...p, title: userProfile.title, ownedTitles: userProfile.ownedTitles } : p;

  return (
    <div className="pb-8">
      <ScreenHeader title="Hall of Fame" subtitle="Every ChessMed player who has earned a title" />

      {/* Hero */}
      <div className="hof-card mx-4 rounded-3xl p-5 text-center border border-amber-400/50">
        <Crown className="w-10 h-10 mx-auto text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]" />
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-amber-100">Hall of Fame</h2>
        <p className="mt-1 text-sm text-amber-100/80">
          {fame ? (total ? <><b className="text-white">{total}</b> titled player{total === 1 ? '' : 's'} so far. Will you be next?</> : 'No one has earned a title yet. Be the very first!') : 'The best of ChessMed, all in one place.'}
        </p>
      </div>

      {/* My goal */}
      {userProfile && (myTitle && !next ? (
        <div className="mx-4 mt-3 rounded-2xl p-4 bg-slate-900/80 border border-amber-400/40 flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
          <p className="text-sm text-slate-200">You hold every title. You're at the very top of the Hall of Fame!</p>
        </div>
      ) : next && (
        <button onClick={() => { haptics.light(); navigate('/rewards'); }} className="native-press mx-4 mt-3 w-[calc(100%-2rem)] text-left rounded-2xl p-4 bg-slate-900/80 border border-slate-800">
          <div className="flex items-center gap-3">
            <span className="text-lg"><TitleBadge title={next} /></span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white">
                {myTitle ? <>You're in! Next: {next.name}</> : <>Get into the Hall of Fame</>}
              </p>
              <p className="text-xs text-slate-400">
                {`${Math.max(0, next.xp - points).toLocaleString()} XP more to unlock ${next.short}`}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-600 to-yellow-300" style={{ width: `${Math.min(100, (points / next.xp) * 100)}%` }} />
          </div>
        </button>
      ))}

      {/* Groups */}
      {!fame ? (
        failed ? (
          <div className="mt-10 text-center px-4">
            <WifiOff className="w-10 h-10 mx-auto text-slate-600" />
            <p className="mt-3 text-slate-300 font-semibold">Couldn’t load the Hall of Fame</p>
            <p className="text-sm text-slate-500">Check your connection and try again.</p>
            <button onClick={() => { haptics.light(); setRetry((r) => r + 1); }} className="native-press mt-4 px-6 py-2.5 rounded-xl bg-green-500 text-slate-950 font-bold">Retry</button>
          </div>
        ) : (
          <div className="px-4 mt-5 space-y-3" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-20" />)}</div>
        )
      ) : (
        <div className="px-4 mt-5 space-y-4">
          {fame.map((g) => {
            const t = TITLES.find((x) => x.id === g.id)!;
            const s = STYLE[g.id];
            const limitN = shown[g.id] ?? GROUP_PAGE;
            return (
              <section key={g.id} className={`rounded-2xl bg-slate-900/80 border overflow-hidden ${s.ring} ${s.glow}`}>
                <header className={`flex items-center gap-2 px-4 py-3 bg-gradient-to-r ${s.head}`}>
                  <span className="text-xl" aria-hidden>{s.icon}</span>
                  <span className="text-base"><TitleBadge title={t} /></span>
                  <span className="flex-1 min-w-0 font-bold truncate">{t.name}</span>
                  <span className="shrink-0 text-xs font-bold px-2 py-0.5 rounded-full bg-slate-950/50 text-slate-200">{g.players.length}</span>
                </header>
                {g.players.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-slate-500">No {t.short} yet. Be the first! <span className="text-slate-600">· {t.xp.toLocaleString()} XP</span></p>
                ) : (
                  <ul className="divide-y divide-slate-800">
                    {g.players.slice(0, limitN).map((p) => {
                      const me = p.uid === user?.uid;
                      return (
                        <li key={p.uid} className={`flex items-center gap-3 px-3 py-2.5 ${me ? 'bg-amber-400/10' : ''}`}>
                          <Avatar src={p.photoURL} name={nameOf(p)} size={36} lazy />
                          <p className="flex-1 min-w-0 text-sm font-semibold text-white truncate flex items-center">
                            <PlayerName user={view(p)} name={nameOf(p)} className="min-w-0" />
                            {me && <span className="ml-1.5 shrink-0 text-[10px] text-amber-300 font-bold">YOU</span>}
                          </p>
                          <span className="shrink-0 text-sm font-extrabold text-white">{(p.points || 0).toLocaleString()}<span className="text-[10px] font-semibold text-slate-500"> XP</span></span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {g.players.length > limitN && (
                  <button onClick={() => { haptics.light(); setShown((m) => ({ ...m, [g.id]: limitN + GROUP_PAGE })); }} className="native-press w-full py-2.5 border-t border-slate-800 text-sm text-slate-300 font-semibold">
                    Show all {g.players.length}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
