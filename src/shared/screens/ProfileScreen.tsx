import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, UserCog, LogOut, ChevronRight, Share2, Flame, Medal, Award, Crown } from 'lucide-react';
import { platform } from '../platform';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { haptics } from '../../lib/haptics';
import { Avatar, Skeleton } from '../ui/basics';
import { ScreenHeader } from '../shell';
import { shareAchievement } from '../ui/shareCard';
import { PlayerName, topTitle } from '../progress/titles';

/**
 * Profile (/me, from More -> profile card): only things about the player. Everything else (Book a class, Badges,
 * Refer & Earn, My certificates, Contact, How ChessMed works, XP titles rules, Privacy policy, Delete account,
 * Vibration) lives on the More page, so nothing is repeated here.
 */
export default function ProfileScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading, logout } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);

  const open = (path: string) => { haptics.light(); navigate(path); };

  if (loading && !userProfile) {
    return <div className="px-4 pt-6 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;
  }

  const p = userProfile;
  const myName = p ? p.fullName || p.username || 'ChessMed player' : '';
  const myTitle = topTitle(p)?.short;
  const shareStreak = () => p && shareAchievement({
    emoji: '🔥', big: `${p.streak} day${p.streak === 1 ? '' : 's'}`, label: 'daily chess streak', name: myName, title: myTitle,
    message: `🔥 I'm on a ${p.streak}-day chess streak on ChessMed! Join me and earn XP and chess titles.`,
  });

  return (
    <div className="pb-8">
      <ScreenHeader title="Profile" />

      <div className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
        {p && user ? (
          <>
            <div className="flex items-center gap-4">
              <Avatar src={p.photoURL || user.photoURL} name={myName} size={64} className="border-2 border-green-500/60" />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold text-white truncate"><PlayerName user={p} /></p>
                <p className="text-sm text-slate-400 truncate">{user.isAnonymous ? 'Guest account' : p.email}</p>
                <p className="text-xs text-green-500 mt-1">Rating {p.rating} · {p.points.toLocaleString()} XP · {p.streak}-day streak</p>
              </div>
            </div>
            {(p.streak || 0) > 0 && (
              <button onClick={shareStreak} className="native-press mt-3 w-full py-2.5 rounded-xl bg-green-500/15 border border-green-500/30 text-green-400 text-sm font-bold flex items-center justify-center gap-2">
                <Flame className="w-4 h-4" /> Share my {p.streak}-day streak <Share2 className="w-4 h-4" />
              </button>
            )}
          </>
        ) : (
          <div>
            <p className="font-semibold text-white">You’re not signed in</p>
            <button onClick={() => setAuthOpen(true)} className="native-press mt-3 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-bold">Sign in</button>
          </div>
        )}
      </div>

      <Group title="Your account">
        <Row icon={<UserCog />} label="Your details" hint={p && user && !user.isAnonymous && !p.phone ? 'Add your phone number' : undefined} onClick={() => open('/me/details')} />
        <Row icon={<ShieldCheck />} label="Verify a certificate" onClick={() => open('/me/verify')} />
      </Group>

      {/* The app opens these from its More tab; the website has no More tab, so they live here. */}
      {platform().kind === 'web' && (
        <Group title="Your progress">
          <Row icon={<Medal />} label="Badges" onClick={() => open('/me/badges')} />
          <Row icon={<Award />} label="Certificates" onClick={() => open('/me/certificates')} />
          <Row icon={<Crown />} label="Rewards · XP titles" onClick={() => open('/rewards')} />
        </Group>
      )}

      {user && (
        <button
          onClick={async () => { haptics.medium(); await logout(); navigate('/', { replace: true }); }}
          className="native-press mx-4 mt-5 w-[calc(100%-2rem)] flex items-center justify-center gap-2 py-3 rounded-xl border border-rose-500/40 text-rose-400 font-semibold"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      )}

      <PlayAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h2 className="px-5 mb-2 text-xs font-semibold text-slate-500">{title}</h2>
      <ul className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 divide-y divide-slate-800">{children}</ul>
    </section>
  );
}

function Row({ icon, label, hint, onClick }: { icon: React.ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
        <span className="text-green-500 [&>svg]:w-5 [&>svg]:h-5">{icon}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-white">{label}</span>
          {hint && <span className="block text-xs text-green-400/90">{hint}</span>}
        </span>
        <ChevronRight className="w-4 h-4 text-slate-500" />
      </button>
    </li>
  );
}
