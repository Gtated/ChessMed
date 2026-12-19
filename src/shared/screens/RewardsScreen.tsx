import { useGuideIntro } from '../voice/botVoice';
import React, { useState } from 'react';
import { platform } from '../platform';
import { useNavigate } from 'react-router-dom';
import { Zap, Lock, CheckCircle2, ChevronRight, Info, Award } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { haptics } from '../../lib/haptics';
import { ScreenHeader } from '../shell';
import { Skeleton } from '../ui/basics';
import { TITLES, TitleBadge, PlayerName, ownedTitleIds, nextTitle } from '../progress/titles';

/**
 * Rewards tab: the title ladder (CM, FM, IM, GM, Super GM).
 * Since 1.2.8 (Google Play Families policy) titles UNLOCK when the player's XP reaches them - nothing is spent
 * or claimed, so there is no button here. The "You're now a CM!" celebration is TitleUnlock.tsx (NativeShell).
 * No real-world prizes in the app, and XP can never be bought.
 */
export default function RewardsScreen() {
  useGuideIntro('rewards-01'); // first visit: the animal guide explains this screen
  const navigate = useNavigate();
  const { user, userProfile, loading } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);

  if (loading && !userProfile) {
    return (
      <div className="px-4 pt-6 space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-1/2" /><Skeleton className="h-36" /><Skeleton className="h-24" /><Skeleton className="h-24" />
      </div>
    );
  }

  const signedIn = !!user && !!userProfile;
  const guest = !!user?.isAnonymous;
  const profile = userProfile;
  const points = profile?.points ?? 0;
  const owned = ownedTitleIds(profile);
  const next = nextTitle(profile);
  const name = profile?.fullName || profile?.username || 'Player';

  return (
    <div className="pb-8">
      <ScreenHeader title="Rewards" subtitle="Reach XP milestones to unlock titles" />

      {/* XP + next title */}
      <div className="mx-4 rounded-2xl p-4 bg-gradient-to-br from-green-600/15 to-slate-900 border border-green-600/30">
        {signedIn ? (
          <>
            <p className="text-lg font-bold text-white min-w-0 truncate"><PlayerName user={profile} /></p>
            <p className="mt-3 text-xs text-slate-400">Your XP</p>
            <p className="flex items-center gap-2 text-3xl font-extrabold text-white">
              <Zap className="w-6 h-6 text-green-500" /> {points.toLocaleString()}
            </p>
            {next ? (
              <>
                <div className="mt-4 flex justify-between gap-2 text-xs">
                  <span className="text-slate-300 flex items-center gap-1.5 min-w-0">
                    Next: <TitleBadge title={next} /> <b className="text-white truncate">{next.name}</b>
                  </span>
                  <span className="text-green-400 font-semibold shrink-0">{Math.max(0, next.xp - points).toLocaleString()} XP to go</span>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-slate-950/70 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-green-600 to-yellow-300 transition-all duration-500" style={{ width: `${Math.min(100, (points / next.xp) * 100)}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-400">Unlocks by itself at {next.xp.toLocaleString()} XP. Keep playing!</p>
              </>
            ) : (
              <p className="mt-3 text-sm font-semibold text-emerald-300">You have unlocked every title. Amazing!</p>
            )}
            {guest && (
              <p className="mt-3 text-xs text-slate-400">Playing as a guest. Sign in with Google or email from Profile to keep your XP and titles.</p>
            )}
          </>
        ) : (
          <>
            <p className="font-semibold text-white">Earn XP, unlock titles</p>
            <p className="text-sm text-slate-400 mt-1">Sign in to see your XP and unlock titles like <TitleBadge title={TITLES[3]} /> that show before your name.</p>
            <button onClick={() => { haptics.light(); setAuthOpen(true); }} className="native-press mt-3 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-bold">
              Sign in / Play as guest
            </button>
          </>
        )}
      </div>

      {/* Titles */}
      <h2 className="px-4 mt-6 mb-1 text-sm font-semibold text-slate-300">Titles</h2>
      <div className="mx-4 mb-3 rounded-xl bg-slate-900/60 border border-slate-800 px-3.5 py-3 text-[13px] leading-relaxed text-slate-400">
        <p>
          Titles unlock by themselves when your XP reaches them. Your XP is never used up. A title shows as a badge before your name, like{' '}
          <span className="font-semibold text-white whitespace-nowrap"><PlayerName user={{ ownedTitles: [TITLES[3].id] }} name={signedIn ? name.split(' ')[0] : 'Player'} /></span>,
          on leaderboards, your profile and share cards.
        </p>
        <p className="mt-1.5 flex items-start gap-1.5">
          <Award className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
          <span>Every title also gives you a personal certificate in {platform().kind === 'app' ? 'More › Certificates' : 'Me › Certificates'}.</span>
        </p>
      </div>
      <ul className="px-4 space-y-3">
        {TITLES.map((t) => {
          const has = owned.has(t.id);
          const isNext = signedIn && !has && next?.id === t.id;
          const pct = Math.min(100, (points / t.xp) * 100);
          return (
            <li key={t.id} className={`rounded-2xl border bg-slate-900/80 p-3 ${has ? 'border-emerald-500/40' : isNext ? 'border-green-500/50 shadow-lg shadow-green-500/10' : 'border-slate-800'}`}>
              <div className="flex items-center gap-3">
                <span className="w-16 h-12 shrink-0 rounded-xl bg-slate-950/60 border border-white/5 flex items-center justify-center text-lg">
                  <TitleBadge title={t} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white leading-snug truncate">{t.name}</p>
                  <p className="text-xs text-slate-400">{has ? 'Unlocked' : `Unlocks at ${t.xp.toLocaleString()} XP`}</p>
                </div>
                {has ? (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300"><CheckCircle2 className="w-3.5 h-3.5" /> Unlocked</span>
                ) : isNext ? (
                  <span className="shrink-0 px-2 py-1 rounded-full text-[11px] font-bold bg-green-500/15 text-green-300">Next</span>
                ) : (
                  <Lock className="w-4 h-4 shrink-0 text-slate-500" aria-label="Locked" />
                )}
              </div>
              {signedIn && !has && (
                <div className="mt-2.5">
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-green-600 to-yellow-300" style={{ width: `${pct}%` }} /></div>
                  <p className="mt-1 flex justify-between text-[11px] text-slate-500">
                    <span>{points.toLocaleString()} / {t.xp.toLocaleString()} XP</span>
                    {isNext && <span className="font-semibold text-green-400">{(t.xp - points).toLocaleString()} XP to go</span>}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <button onClick={() => { haptics.light(); navigate('/rewards-rules'); }} className="native-press mx-4 mt-3 w-[calc(100%-2rem)] flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 text-left">
        <Info className="w-5 h-5 text-green-500" />
        <span className="flex-1 text-white">How titles work</span>
        <ChevronRight className="w-4 h-4 text-slate-500" />
      </button>

      <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
