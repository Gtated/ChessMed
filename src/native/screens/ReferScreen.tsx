import React, { useCallback, useEffect, useState } from 'react';
import { Gift, Share2, Copy, Users, CheckCircle2, Clock } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { haptics } from '../../lib/haptics';
import { Skeleton } from '../ui';
import { GameHeader, SignInCard } from '../gameUi';
import { shareAchievement } from '../share';
import { getReferralState, claimReferralCode, completeReferral, inviteMessage, ReferralState } from '../referral';

/** App-only Refer & Earn screen (/me/refer). The server decides and pays everything - see server.ts. */
export default function ReferScreen() {
  const { user, userProfile, refreshProfile, loading: authLoading } = usePlayAuth();
  const [state, setState] = useState<ReferralState | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const s = await getReferralState();
    setState(s);
    if (s.enabled && s.referral?.status === 'pending') {
      const r = await completeReferral();
      if (r.rewarded) {
        haptics.success();
        setMsg({ text: `+${(r.xp ?? s.reward ?? 0).toLocaleString()} XP referral bonus added!`, ok: true });
        refreshProfile().catch(() => {});
        setState(await getReferralState());
      }
    }
  }, [refreshProfile]);

  useEffect(() => { if (user && !user.isAnonymous) load(); }, [user, load]);

  const xp = state?.reward ?? 1000;

  const share = () => {
    if (!state?.code) return;
    shareAchievement({
      emoji: '🎁', big: state.code, label: `Use my code · we both get ${xp.toLocaleString()} XP`,
      name: userProfile?.fullName || userProfile?.username || 'ChessMed player',
      message: inviteMessage(state.code, xp),
    });
  };

  const copy = async () => {
    if (!state?.code) return;
    try { await navigator.clipboard.writeText(state.code); haptics.light(); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };

  const claim = async () => {
    if (busy || !code.trim()) return;
    setBusy(true); setMsg(null);
    try {
      await claimReferralCode(code);
      haptics.success();
      setMsg({ text: `Code added! Play the Daily Quiz or any game and you both get ${xp.toLocaleString()} XP.`, ok: true });
      setCode('');
      await load();
    } catch (e: any) {
      haptics.error();
      setMsg({ text: e?.message || 'Could not add the code.', ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-8">
      <GameHeader title="Refer & Earn" subtitle={`Invite friends · ${xp.toLocaleString()} XP each`} />
      {authLoading ? null : !user ? (
        <SignInCard game="Refer & Earn" blurb={`Invite friends and you both get ${xp.toLocaleString()} XP.`} />
      ) : user.isAnonymous ? (
        <p className="mx-4 rounded-2xl p-4 bg-slate-900/80 border border-slate-800 text-sm text-slate-300">Guest accounts can't use Refer & Earn. Sign in with Google or email from Profile.</p>
      ) : !state ? (
        <div className="mx-4 space-y-3"><Skeleton className="h-44" /><Skeleton className="h-28" /></div>
      ) : !state.enabled ? (
        <p className="mx-4 rounded-2xl p-4 bg-slate-900/80 border border-slate-800 text-sm text-slate-300">Refer & Earn is coming soon.</p>
      ) : (
        <div className="mx-4 space-y-3">
          {/* Your code */}
          <div className="rounded-2xl p-5 bg-gradient-to-br from-green-600/15 to-slate-900 border border-green-600/30 text-center">
            <Gift className="w-10 h-10 mx-auto text-green-500" />
            <p className="mt-2 text-lg font-bold text-white">Invite a friend, you both get {xp.toLocaleString()} XP</p>
            <p className="mt-1 text-sm text-slate-400">They enter your code in the app, then play the Daily Quiz or any game.</p>
            <button onClick={copy} className="native-press mt-4 mx-auto px-5 py-3 rounded-xl bg-slate-950/70 border border-green-500/40 flex items-center gap-3">
              <span className="text-2xl font-extrabold tracking-[0.25em] text-green-400">{state.code}</span>
              {copied ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5 text-slate-400" />}
            </button>
            <button onClick={share} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-2">
              <Share2 className="w-4 h-4" /> Share my code
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-2">
            <Stat icon={<Users className="w-4 h-4 text-sky-300" />} value={state.invited ?? 0} label="Used your code" />
            <Stat icon={<CheckCircle2 className="w-4 h-4 text-emerald-300" />} value={state.rewarded ?? 0} label={`Paid (max ${state.maxRewarded ?? 25})`} />
          </div>

          {/* Joined with someone's code */}
          {state.referral ? (
            <div className="rounded-2xl p-4 bg-slate-900/80 border border-slate-800 flex items-start gap-3">
              {state.referral.status === 'rewarded'
                ? <><CheckCircle2 className="w-5 h-5 mt-0.5 text-emerald-400 shrink-0" /><p className="text-sm text-slate-300">You joined with a friend's code and got your {xp.toLocaleString()} XP bonus.</p></>
                : <><Clock className="w-5 h-5 mt-0.5 text-green-400 shrink-0" /><p className="text-sm text-slate-300">Friend's code added. Play the Daily Quiz or any game to unlock {xp.toLocaleString()} XP for you both.</p></>}
            </div>
          ) : state.canEnterCode ? (
            <div className="rounded-2xl p-4 bg-slate-900/80 border border-slate-800">
              <p className="font-semibold text-white">Got a friend's code?</p>
              <p className="text-xs text-slate-500">You can add one in your first 7 days.</p>
              <div className="mt-3 flex gap-2">
                <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  placeholder="ABC234" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
                  className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white tracking-[0.2em] font-bold placeholder:text-slate-600 outline-none focus:border-green-500/60" />
                <button onClick={claim} disabled={busy || code.length !== 6} className="native-press px-5 rounded-xl bg-green-500 text-slate-950 font-bold disabled:opacity-40">
                  {busy ? '…' : 'Add'}
                </button>
              </div>
            </div>
          ) : null}

          {msg && <p className={`rounded-2xl px-3 py-2.5 text-sm ${msg.ok ? 'bg-emerald-500/10 text-emerald-200' : 'bg-rose-500/10 text-rose-200'}`}>{msg.text}</p>}
        </div>
      )}
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className="rounded-2xl p-3 bg-slate-900/80 border border-slate-800 text-center">
      <p className="flex items-center justify-center gap-1.5 text-2xl font-extrabold text-white">{icon}{value}</p>
      <p className="text-xs text-slate-400">{label}</p>
    </div>
  );
}
