import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Crown, Lock, CheckCircle2, Loader2, Sparkles, Zap } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { auth } from '../../lib/firebase';
import { cacheProfileLocally, getCachedProfileLocally } from '../../lib/chessFirebase';
import PlayAuthModal from '../../components/PlayAuthModal';
import SEO from '../../components/SEO';
import { XP_TITLES, XpTitle, TitleBadge, getXpTitle } from '../../components/TitleBadge';

/** Rewards: players use XP they have earned to get virtual titles shown before their name. */
export default function TitlesPage() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const [confirming, setConfirming] = useState<XpTitle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<XpTitle | null>(null);
  const [showSignIn, setShowSignIn] = useState(false);
  const [local, setLocal] = useState<{ xp: number; owned: string[]; title?: string } | null>(null);

  const signedIn = !!user && !user.isAnonymous;
  const xp = local ? local.xp : userProfile?.points || 0;
  const owned: string[] = local ? local.owned : userProfile?.ownedTitles || [];
  const currentTitle = local ? local.title : userProfile?.title;
  const name = userProfile?.fullName || userProfile?.username || 'Player';
  const nextTitle = XP_TITLES.find((t) => !owned.includes(t.id));

  const earn = async (t: XpTitle) => {
    const current = auth.currentUser;
    if (!current) return;
    setBusy(true);
    setError(null);
    try {
      const idToken = await current.getIdToken();
      const res = await fetch('/api/titles/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ title: t.id }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      setLocal({ xp: data.xp, owned: data.ownedTitles, title: data.title });
      const cached = getCachedProfileLocally(current.uid);
      if (cached) cacheProfileLocally(current.uid, { ...cached, points: data.xp, ownedTitles: data.ownedTitles, title: data.title });
      setConfirming(null);
      setCelebrate(t);
      refreshProfile().catch(() => {});
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 pt-28 pb-20 px-4">
      <SEO
        title="XP Titles | ChessMed PlayZone"
        description="Earn XP by solving puzzles and playing chess, then use it to earn titles like CM, FM, IM, GM and Super GM shown before your name."
        canonical="/rewards"
      />
      <div className="mx-auto max-w-3xl">
        <Link to="/play-zone" className="inline-flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-white mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to PlayZone
        </Link>

        <div className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-red-950/30 p-6 sm:p-8 mb-6">
          <div className="flex items-center gap-2 text-red-400 text-xs font-black uppercase tracking-widest mb-2">
            <Crown className="w-4 h-4" /> XP Titles
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white mb-2">Earn your title</h1>
          <p className="text-slate-400 text-sm sm:text-base">
            Solve puzzles, play games and keep your streak to earn XP. Then use your XP to earn a title that shows
            before your name everywhere on ChessMed.
          </p>
          {signedIn ? (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <div className="rounded-2xl bg-slate-950/70 border border-slate-800 px-4 py-3">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">Your XP</div>
                <div className="text-2xl font-black text-white flex items-center gap-1.5">
                  <Zap className="w-5 h-5 text-amber-400" /> {xp.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-950/70 border border-slate-800 px-4 py-3">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">You appear as</div>
                <div className="text-xl font-black text-white">
                  <TitleBadge title={currentTitle} />
                  {name}
                </div>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowSignIn(true)}
              className="mt-5 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-black uppercase tracking-wider text-slate-950 hover:bg-emerald-400"
            >
              Sign in to earn titles
            </button>
          )}
        </div>

        {error && !confirming && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm font-semibold text-red-300">{error}</div>
        )}

        <div className="space-y-3">
          {XP_TITLES.map((t) => {
            const earned = owned.includes(t.id);
            const ready = !earned && xp >= t.cost;
            const pct = Math.min(100, Math.round((xp / t.cost) * 100));
            return (
              <div
                key={t.id}
                className={
                  'rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 ' +
                  (earned ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-slate-800 bg-slate-900/70')
                }
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="inline-flex min-w-[3.25rem] justify-center rounded-md bg-[#B71C1C] px-2 py-1 text-sm font-black text-white">
                    {t.label}
                  </span>
                  <div className="min-w-0">
                    <div className="font-black text-white">{t.name}</div>
                    <div className="text-xs font-semibold text-slate-400">
                      {earned ? 'Earned' : 'Unlocks at ' + t.cost.toLocaleString('en-IN') + ' XP'}
                    </div>
                    {!earned && signedIn && (
                      <div className="mt-2 h-1.5 w-full max-w-xs rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-red-500" style={{ width: pct + '%' }} />
                      </div>
                    )}
                  </div>
                </div>
                <div className="sm:w-40">
                  {earned ? (
                    <div className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 py-2.5 text-sm font-black text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" /> Earned
                    </div>
                  ) : ready && signedIn ? (
                    <button
                      onClick={() => { setError(null); setConfirming(t); }}
                      className="w-full rounded-xl bg-gradient-to-r from-red-600 to-red-500 py-2.5 text-sm font-black uppercase tracking-wider text-white hover:brightness-110"
                    >
                      Get title
                    </button>
                  ) : (
                    <div className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 py-2.5 text-sm font-bold text-slate-500">
                      <Lock className="w-4 h-4" /> {signedIn ? (t.cost - xp).toLocaleString('en-IN') + ' XP to go' : 'Locked'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {signedIn && nextTitle && (
          <p className="mt-6 text-center text-sm text-slate-400">
            Keep playing daily puzzles and games to reach <strong className="text-white">{nextTitle.name}</strong>.
          </p>
        )}
        <p className="mt-3 text-center text-xs text-slate-500">
          Getting a title uses up its XP from your balance. Titles are yours to keep. See the{' '}
          <Link to="/rewards-rules" className="underline hover:text-slate-300">rewards rules</Link>.
        </p>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm" onClick={() => !busy && setConfirming(null)} />
          <div className="relative w-full max-w-sm rounded-3xl border border-slate-800 bg-slate-900 p-6 text-center">
            <span className="inline-flex rounded-md bg-[#B71C1C] px-3 py-1.5 text-lg font-black text-white">{confirming.label}</span>
            <h2 className="mt-4 text-xl font-black text-white">Earn the {confirming.name} title?</h2>
            <p className="mt-2 text-sm text-slate-400">
              Use {confirming.cost.toLocaleString('en-IN')} XP to earn it. You'll appear as{' '}
              <span className="font-bold text-white"><TitleBadge title={confirming.id} />{name}</span>.
            </p>
            {error && <p className="mt-3 text-sm font-semibold text-red-400">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirming(null)}
                disabled={busy}
                className="flex-1 rounded-xl border border-slate-700 py-3 text-sm font-bold text-slate-300 hover:bg-slate-800"
              >
                Not now
              </button>
              <button
                onClick={() => earn(confirming)}
                disabled={busy}
                className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-black text-white hover:bg-red-500 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Earn ' + confirming.label}
              </button>
            </div>
          </div>
        </div>
      )}

      {celebrate && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" onClick={() => setCelebrate(null)}>
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm" />
          <div className="relative w-full max-w-sm rounded-3xl border border-amber-500/30 bg-slate-900 p-8 text-center">
            <Sparkles className="w-10 h-10 mx-auto text-amber-400" />
            <h2 className="mt-3 text-2xl font-black text-white">You're now a {celebrate.name}!</h2>
            <p className="mt-3 text-xl font-black text-white">
              <TitleBadge title={getXpTitle(local?.title)?.id || celebrate.id} />
              {name}
            </p>
            <p className="mt-2 text-sm text-slate-400">Your title now shows before your name on ChessMed.</p>
            <button className="mt-5 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950">Awesome!</button>
          </div>
        </div>
      )}

      <PlayAuthModal isOpen={showSignIn} onClose={() => setShowSignIn(false)} />
    </div>
  );
}
