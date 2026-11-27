import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Lock, CheckCircle2, ChevronRight, Info, Loader2, Award } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { haptics } from '../../lib/haptics';
import { ScreenHeader, Skeleton } from '../ui';
import { BottomSheet } from '../gameUi';
import { TITLES, TitleDef, TitleBadge, PlayerName, ownedTitleIds, nextTitle, claimTitle } from '../titles';
import { rememberTitleEarned } from '../titleCertificates';
import { HallOfFameCard } from '../hallOfFameCard';

/**
 * Rewards tab: players use XP they earned by playing to earn titles (CM, FM, IM, GM, Super GM).
 * The server (/api/titles/claim) checks the balance, takes the XP and saves the title - the app only asks.
 * No real-world prizes in the app, and XP can never be bought.
 */
export default function RewardsScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading, refreshProfile } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [confirm, setConfirm] = useState<TitleDef | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [won, setWon] = useState<TitleDef | null>(null);
  // Shown straight after success, before the profile refresh brings the server's new fields.
  const [fresh, setFresh] = useState<{ xp: number; ownedTitles: string[] } | null>(null);

  if (loading && !userProfile) {
    return (
      <div className="px-4 pt-6 space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-1/2" /><Skeleton className="h-36" /><Skeleton className="h-24" /><Skeleton className="h-24" />
      </div>
    );
  }

  const signedIn = !!user && !!userProfile;
  const guest = !!user?.isAnonymous;
  const profile = userProfile && fresh ? { ...userProfile, points: fresh.xp, ownedTitles: fresh.ownedTitles } : userProfile;
  const points = profile?.points ?? 0;
  const owned = ownedTitleIds(profile);
  const next = nextTitle(profile);
  const name = profile?.fullName || profile?.username || 'Player';

  const ask = (t: TitleDef) => {
    haptics.light();
    if (!signedIn) { setAuthOpen(true); return; }
    setError(null);
    setConfirm(t);
  };

  const earn = async () => {
    if (!confirm || busy) return;
    setBusy(true); setError(null);
    try {
      const r = await claimTitle(confirm.id);
      setFresh({ xp: r.xp, ownedTitles: r.ownedTitles || [...owned, confirm.id] });
      if (user) rememberTitleEarned(user.uid, confirm.id);
      haptics.success();
      setWon(confirm);
      setConfirm(null);
      refreshProfile().then(() => setFresh(null)).catch(() => {});
    } catch (e: any) {
      haptics.error();
      setError(e?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-8">
      <ScreenHeader title="Rewards" subtitle="Earn titles with the XP you win" />

      {/* Balance + next title */}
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
                  <span className="text-green-400 font-semibold shrink-0">
                    {points >= next.xp ? 'Ready to earn' : `${(next.xp - points).toLocaleString()} to go`}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-slate-950/70 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-green-600 to-yellow-300 transition-all duration-500" style={{ width: `${Math.min(100, (points / next.xp) * 100)}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-400">Unlocks at {next.xp.toLocaleString()} XP.</p>
              </>
            ) : (
              <p className="mt-3 text-sm font-semibold text-emerald-300">You have earned every title. Amazing!</p>
            )}
            {guest && (
              <p className="mt-3 text-xs text-slate-400">Guest accounts can't earn titles. Sign in with Google or email from Profile to keep your XP and earn them.</p>
            )}
          </>
        ) : (
          <>
            <p className="font-semibold text-white">Earn XP, earn titles</p>
            <p className="text-sm text-slate-400 mt-1">Sign in to see your XP and earn titles like <TitleBadge title={TITLES[3]} /> that show before your name.</p>
            <button onClick={() => { haptics.light(); setAuthOpen(true); }} className="native-press mt-3 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-bold">
              Sign in / Play as guest
            </button>
          </>
        )}
      </div>

      {/* Hall of Fame: where titled players are shown off */}
      <HallOfFameCard onOpen={() => navigate('/play-zone/leaderboard/hall-of-fame')} className="mx-4 mt-4 w-[calc(100%-2rem)]" />

      {/* Titles */}
      <h2 className="px-4 mt-6 mb-1 text-sm font-semibold text-slate-300">Titles</h2>
      <div className="mx-4 mb-3 rounded-xl bg-slate-900/60 border border-slate-800 px-3.5 py-3 text-[13px] leading-relaxed text-slate-400">
        <p>
          Use your XP to earn a title. It shows as a badge before your name, like{' '}
          <span className="font-semibold text-white whitespace-nowrap"><PlayerName user={{ ownedTitles: [TITLES[3].id] }} name={signedIn ? name.split(' ')[0] : 'Player'} /></span>,
          on leaderboards, your profile and share cards.
        </p>
        <p className="mt-1.5 flex items-start gap-1.5">
          <Award className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
          <span>Every title also gives you a personal certificate in Profile › My certificates.</span>
        </p>
      </div>
      <ul className="px-4 space-y-3">
        {TITLES.map((t) => {
          const has = owned.has(t.id);
          const ready = signedIn && !guest && !has && points >= t.xp;
          const pct = Math.min(100, (points / t.xp) * 100);
          return (
            <li key={t.id} className={`rounded-2xl border bg-slate-900/80 p-3 ${has ? 'border-emerald-500/40' : ready ? 'border-green-500/50 shadow-lg shadow-green-500/10' : 'border-slate-800'}`}>
              <div className="flex items-center gap-3">
                <span className="w-16 h-12 shrink-0 rounded-xl bg-slate-950/60 border border-white/5 flex items-center justify-center text-lg">
                  <TitleBadge title={t} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white leading-snug truncate">{t.name}</p>
                  <p className="text-xs text-slate-400">{has ? 'Earned' : `Unlocks at ${t.xp.toLocaleString()} XP`}</p>
                </div>
                {has ? (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300"><CheckCircle2 className="w-3.5 h-3.5" /> Earned</span>
                ) : ready ? (
                  <button onClick={() => ask(t)} className="native-press shrink-0 px-3.5 py-2 rounded-xl bg-green-500 text-slate-950 text-sm font-bold">Get title</button>
                ) : (
                  <Lock className="w-4 h-4 shrink-0 text-slate-500" aria-label="Locked" />
                )}
              </div>
              {signedIn && !has && !ready && (
                <div className="mt-2.5">
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-green-600 to-yellow-300" style={{ width: `${pct}%` }} /></div>
                  <p className="mt-1 flex justify-between text-[11px] text-slate-500">
                    <span>{Math.floor(pct)}% there</span>
                    <span>{guest ? 'Sign in to earn titles' : `${(t.xp - points).toLocaleString()} XP more`}</span>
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

      {/* Confirm */}
      <BottomSheet open={!!confirm} onClose={busy ? undefined : () => setConfirm(null)}>
        {confirm && (
          <div className="text-center">
            <div className="text-3xl flex justify-center"><TitleBadge title={confirm} /></div>
            <p className="mt-4 text-lg font-bold text-white">Use {confirm.xp.toLocaleString()} XP to earn the {confirm.name} title?</p>
            <p className="mt-1 text-sm text-slate-400">The title is yours for good and shows before your name everywhere. Your XP balance goes down by {confirm.xp.toLocaleString()}.</p>
            {error && <p className="mt-3 text-sm text-rose-300" role="alert">{error}</p>}
            <button onClick={earn} disabled={busy} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Earning…</> : `Earn ${confirm.short}`}
            </button>
            <button onClick={() => setConfirm(null)} disabled={busy} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Not now</button>
          </div>
        )}
      </BottomSheet>

      {/* Celebration */}
      <BottomSheet open={!!won} onClose={() => setWon(null)}>
        {won && (
          <div className="relative text-center overflow-hidden">
            <Confetti />
            <p className="text-5xl">🎉</p>
            <p className="mt-2 text-2xl font-extrabold text-white">You're now a{/^[aeiou]/i.test(won.name) ? 'n' : ''} {won.name}!</p>
            <p className="mt-3 text-xl font-bold text-white flex justify-center"><PlayerName user={{ ownedTitles: [won.id] }} name={name} /></p>
            <p className="mt-2 text-sm text-slate-400">Your title now shows on the leaderboard and your profile, and your certificate is ready.</p>
            <button
              onClick={() => { haptics.light(); const id = won.id; setWon(null); navigate(`/me/certificates?title=${id}`); }}
              className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2"
            >
              <Award className="w-5 h-5" /> View my certificate
            </button>
            <button onClick={() => setWon(null)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Awesome</button>
          </div>
        )}
      </BottomSheet>

      <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

const CONFETTI_COLORS = ['#22c55e', '#facc15', '#f97316', '#38bdf8', '#f43f5e', '#ffffff'];

/** Small CSS confetti burst (no library). */
function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="native-confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 7) * 0.08}s`,
            animationDuration: `${1.4 + (i % 5) * 0.25}s`,
            transform: `rotate(${i * 29}deg)`,
          }}
        />
      ))}
    </div>
  );
}
