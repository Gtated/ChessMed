import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Share2, Users } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { haptics } from '../../lib/haptics';
import { ScreenHeader } from '../shell';
import { Skeleton } from '../ui/basics';
import { shareAchievement } from '../ui/shareCard';
import { getReferralState, ReferralState } from '../progress/referral';
import { ALL_BADGES, AppBadge, BadgeEmblem, badgeEmoji, earnedBadgeIds } from '../progress/badges';
import { BottomSheet, SignInCard } from '../shell';
import { topTitle } from '../progress/titles';

/** Hook: the referral counts (they unlock referral badges). Null for guests / signed out. */
export function useReferralState(): ReferralState | null {
  const { user } = usePlayAuth();
  const [referral, setReferral] = useState<ReferralState | null>(null);
  useEffect(() => {
    if (!user || user.isAnonymous) { setReferral(null); return; }
    let alive = true;
    getReferralState().then((s) => { if (alive) setReferral(s); });
    return () => { alive = false; };
  }, [user]);
  return referral;
}

/** More -> Badges: every badge (collected first), tap one to see how to earn it or share it. (Moved from Profile.) */
export default function BadgesScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading } = usePlayAuth();
  const referral = useReferralState();
  const [badgeOpen, setBadgeOpen] = useState<AppBadge | null>(null);

  if (loading && !userProfile) {
    return <div className="px-4 pt-6 space-y-3"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-64" /></div>;
  }

  const p = userProfile;
  const earnedIds = earnedBadgeIds(p, referral);
  const badgeList = [...ALL_BADGES.filter((b) => earnedIds.has(b.id)), ...ALL_BADGES.filter((b) => !earnedIds.has(b.id))];
  const collected = ALL_BADGES.filter((b) => earnedIds.has(b.id)).length;
  const myName = p ? p.fullName || p.username || 'ChessMed player' : '';
  const myTitle = topTitle(p)?.short;
  const shareBadge = (b: AppBadge) => shareAchievement({
    emoji: badgeEmoji(b), big: b.title, label: b.description.replace(/\s*\(.*?\)\s*/g, ' ').trim(), name: myName, title: myTitle,
    message: `${badgeEmoji(b)} I just earned the "${b.title}" badge on ChessMed!`,
  });

  return (
    <div className="pb-8">
      <ScreenHeader title="Badges" subtitle={p && user ? `${collected} of ${ALL_BADGES.length} collected` : undefined} />

      {!(p && user) ? (
        <SignInCard game="Badges" blurb="Sign in to collect badges and share them." />
      ) : (
        <section className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-300" style={{ width: `${(collected / ALL_BADGES.length) * 100}%` }} />
          </div>
          <ul className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-x-2 gap-y-4">
            {badgeList.map((b) => {
              const has = earnedIds.has(b.id);
              return (
                <li key={b.id}>
                  <button onClick={() => { haptics.light(); setBadgeOpen(b); }} className="native-press w-full flex flex-col items-center text-center">
                    <BadgeEmblem badge={b} size={64} locked={!has} />
                    <span className={`mt-1.5 text-[11px] font-semibold leading-tight line-clamp-2 ${has ? 'text-white' : 'text-slate-500'}`}>{b.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-slate-500 text-center">Tap a badge to see how to earn it{collected > 0 ? ' or share it' : ''}.</p>
        </section>
      )}

      <BottomSheet open={!!badgeOpen} onClose={() => setBadgeOpen(null)}>
        {badgeOpen && (() => {
          const b = badgeOpen;
          const has = earnedIds.has(b.id);
          const isReferral = b.id.startsWith('ref_');
          return (
            <div className="text-center">
              <div className="flex justify-center"><BadgeEmblem badge={b} size={120} locked={!has} /></div>
              <p className="mt-3 text-xl font-extrabold text-white">{b.title}</p>
              <p className={`mt-1 text-xs font-bold tracking-wider ${has ? 'text-green-400' : 'text-slate-500'}`}>{has ? 'COLLECTED' : 'LOCKED'}</p>
              <p className="mt-2 text-sm text-slate-300">{has ? b.description : `How to earn it: ${b.description}`}</p>
              {has ? (
                <button onClick={() => shareBadge(b)} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2">
                  <Share2 className="w-4 h-4" /> Share this badge
                </button>
              ) : isReferral && b.id !== 'ref_joined' ? (
                <button onClick={() => { setBadgeOpen(null); haptics.light(); navigate('/me/refer'); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2">
                  <Users className="w-4 h-4" /> Invite friends
                </button>
              ) : null}
              <button onClick={() => setBadgeOpen(null)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Close</button>
            </div>
          );
        })()}
      </BottomSheet>
    </div>
  );
}
