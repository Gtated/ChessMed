import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Compass, ShieldCheck, UserCog, CalendarCheck, Mail, LogOut, ChevronRight, ExternalLink, Vibrate, Share2, Flame, Users, FileText, Gift, Medal } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { haptics, HAPTICS_OFF_KEY } from '../../lib/haptics';
import { Avatar, ScreenHeader, Skeleton } from '../ui';
import { shareAchievement } from '../share';
import { ALL_BADGES, earnedBadgeIds } from '../badges';
import { PlayerName, topTitle } from '../titles';
import { replayAppTour } from '../AppTour';
import { useReferralState } from './BadgesScreen';

export default function ProfileScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading, logout } = usePlayAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [vibration, setVibration] = useState(() => { try { return localStorage.getItem(HAPTICS_OFF_KEY) !== '1'; } catch { return true; } });
  const toggleVibration = () => {
    const on = !vibration;
    try { localStorage.setItem(HAPTICS_OFF_KEY, on ? '0' : '1'); } catch {}
    setVibration(on);
    if (on) haptics.medium(); // a short buzz so the player feels it is back on
  };

  // Referral counts also unlock referral badges (used for the badge count below).
  const referral = useReferralState();

  const open = (path: string) => { haptics.light(); navigate(path); };

  if (loading && !userProfile) {
    return <div className="px-4 pt-6 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;
  }

  const p = userProfile;
  const earnedIds = earnedBadgeIds(p, referral);
  const collected = ALL_BADGES.filter((b) => earnedIds.has(b.id)).length;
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

      <button onClick={() => open('/me/book-class')} className="native-press mx-4 mt-3 w-[calc(100%-2rem)] py-3.5 rounded-2xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-green-900/30">
        <CalendarCheck className="w-5 h-5" /> Book a free class
      </button>

      {/* The full badge list has its own page in More now. */}
      {p && (
        <button onClick={() => open('/more/badges')} className="native-press mx-4 mt-3 w-[calc(100%-2rem)] rounded-2xl bg-slate-900/80 border border-slate-800 px-4 py-3 flex items-center gap-3 text-left">
          <Medal className="w-5 h-5 text-amber-400" />
          <span className="flex-1 text-white font-semibold">{collected} badge{collected === 1 ? '' : 's'}</span>
          <span className="text-xs text-slate-400">See all</span>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>
      )}

      <Group title="Your account">
        <Row icon={<UserCog />} label="Your details" hint={p && user && !user.isAnonymous && !p.phone ? 'Add your phone number' : undefined} onClick={() => open('/me/details')} />
        <Row icon={<Users />} label="Refer & Earn" hint="Invite friends and unlock badges" onClick={() => open('/me/refer')} />
        <Row icon={<Award />} label="My certificates" onClick={() => open('/me/certificates')} />
        <Row icon={<ShieldCheck />} label="Verify a certificate" onClick={() => open('/me/verify')} />
      </Group>

      <Group title="Settings">
        <li>
          <button role="switch" aria-checked={vibration} onClick={toggleVibration} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
            <span className="text-green-500"><Vibrate className="w-5 h-5" /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-white">Vibration</span>
              <span className="block text-xs text-slate-500">Buzz on taps, moves and results</span>
            </span>
            <span className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${vibration ? 'bg-green-500' : 'bg-slate-700'}`}>
              <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${vibration ? 'left-6' : 'left-1'}`} />
            </span>
          </button>
        </li>
        {/* Animal voices + voice language moved to More -> Settings. */}
      </Group>

      {/* Everything here stays inside the app (no website links, so players can't reach paid website pages). */}
      <Group title="ChessMed">
        <Row icon={<Mail />} label="Contact us" hint="WhatsApp, email or send a message" onClick={() => open('/me/contact')} />
        <Row icon={<Compass />} label="How ChessMed works" hint="Replay the quick app tour" onClick={() => { haptics.selection(); navigate('/'); replayAppTour(); }} />
        <Row icon={<Gift />} label="XP titles rules" onClick={() => open('/rewards-rules')} />
        <Row icon={<FileText />} label="Privacy policy" onClick={() => open('/privacy-policy')} />
      </Group>

      {user && (
        <button
          onClick={async () => { haptics.medium(); await logout(); navigate('/', { replace: true }); }}
          className="native-press mx-4 mt-5 w-[calc(100%-2rem)] flex items-center justify-center gap-2 py-3 rounded-xl border border-rose-500/40 text-rose-400 font-semibold"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      )}

      <p className="text-center text-xs text-slate-600 mt-6">ChessMed</p>
      {/* Kept low-key on purpose, but Google Play requires in-app account deletion to be findable.
          Opens the info page, which has the actual Delete button (signed-in, non-guest accounts only). */}
      <div className="text-center mt-1">
        <button onClick={() => open('/delete-account')} className="py-2 px-3 text-[11px] text-slate-600 underline underline-offset-2">
          Delete account
        </button>
      </div>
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


function Row({ icon, label, hint, onClick, external }: { icon: React.ReactNode; label: string; hint?: string; onClick: () => void; external?: boolean }) {
  return (
    <li>
      <button onClick={onClick} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
        <span className="text-green-500 [&>svg]:w-5 [&>svg]:h-5">{icon}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-white">{label}</span>
          {hint && <span className="block text-xs text-green-400/90">{hint}</span>}
        </span>
        {external ? <ExternalLink className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
      </button>
    </li>
  );
}
