import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { Gift, Award, ShieldCheck, UserCog, GraduationCap, CalendarCheck, Mail, HelpCircle, LogOut, ChevronRight, ExternalLink, Vibrate, Share2, Flame, Users } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { CHESS_BADGES } from '../../types/chessPlay';
import { haptics, HAPTICS_OFF_KEY } from '../../lib/haptics';
import { PUBLIC_ORIGIN } from '../runtime';
import { Avatar, ScreenHeader, Skeleton } from '../ui';
import { shareAchievement } from '../share';
import { getReferralState } from '../referral';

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

  // Refer & Earn row only shows when the server has the feature switched on.
  const [referOn, setReferOn] = useState(false);
  useEffect(() => {
    if (!user || user.isAnonymous) { setReferOn(false); return; }
    let alive = true;
    getReferralState().then((s) => { if (alive) setReferOn(s.enabled); });
    return () => { alive = false; };
  }, [user]);

  const open = (path: string) => { haptics.light(); navigate(path); };
  const external = (path: string) => { haptics.light(); Browser.open({ url: PUBLIC_ORIGIN + path }).catch(() => {}); };

  if (loading && !userProfile) {
    return <div className="px-4 pt-6 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;
  }

  const p = userProfile;
  const earned = CHESS_BADGES.filter((b) => p?.badges?.includes(b.id));
  const myName = p ? p.fullName || p.username || 'ChessMed player' : '';
  const shareStreak = () => p && shareAchievement({
    emoji: '🔥', big: `${p.streak} day${p.streak === 1 ? '' : 's'}`, label: 'daily chess streak', name: myName,
    message: `🔥 I'm on a ${p.streak}-day chess streak on ChessMed! Join me and earn XP for real prizes.`,
  });
  const shareBadge = (b: (typeof CHESS_BADGES)[number]) => shareAchievement({
    emoji: '🏅', big: b.title, label: b.description.replace(/\s*\(.*?\)\s*/g, ' ').trim(), name: myName,
    message: `🏅 I just earned the "${b.title}" badge on ChessMed!`,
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
                <p className="text-lg font-bold text-white truncate">{p.fullName || p.username}</p>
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

      {p && (
        <div className="mx-4 mt-3 rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-2">Badges</h2>
          {earned.length === 0 ? (
            <p className="text-sm text-slate-500">Keep a daily streak to unlock your first badge.</p>
          ) : (
            <>
            <div className="flex flex-wrap gap-2">
              {earned.map((b) => (
                <button key={b.id} title={b.description} onClick={() => shareBadge(b)} className="native-press px-3 py-1.5 rounded-full text-xs font-semibold bg-green-500/15 text-green-400 border border-green-500/30 flex items-center gap-1.5">
                  {b.title} <Share2 className="w-3 h-3" />
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">Tap a badge to share it.</p>
            </>
          )}
        </div>
      )}

      <Group title="Your account">
        <Row icon={<UserCog />} label="Prizes, address & details" hint={p && user && (!p.phone || !p.shippingAddress) ? 'Add your address so we can send prizes' : undefined} onClick={() => open('/me/details')} />
        {referOn && <Row icon={<Users />} label="Refer & Earn" hint="Invite a friend, you both get 1,000 XP" onClick={() => open('/me/refer')} />}
        <Row icon={<Gift />} label="XP rewards" onClick={() => open('/rewards')} />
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
      </Group>

      {/* ChessMed Academy: these open the website (chessmed.com) in an in-app browser tab */}
      <section className="mt-5">
        <h2 className="px-5 mb-2 text-xs font-semibold text-slate-500">ChessMed Academy</h2>
        <div className="mx-4 relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-green-500/25 via-slate-900 to-slate-900 border border-green-500/30">
          <span aria-hidden className="absolute -right-3 -top-4 text-[110px] leading-none text-green-400/10 select-none">♞</span>
          <span className="relative inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-500/15 text-green-300 text-[10px] font-extrabold tracking-widest">
            <GraduationCap className="w-3.5 h-3.5" /> LIVE COACHING
          </span>
          <p className="relative mt-2 text-lg font-extrabold text-white leading-tight">Learn with a ChessMed coach</p>
          <p className="relative mt-1 text-sm text-slate-400">Online classes with expert coaches. Try your first class free.</p>
          <button onClick={() => external('/book-free-trial')} className="native-press relative mt-4 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2">
            <CalendarCheck className="w-5 h-5" /> Book a free trial class
          </button>
          <button onClick={() => external('/pricing')} className="native-press relative mt-2 w-full py-2.5 rounded-xl border border-slate-700 bg-slate-900/60 text-slate-200 font-semibold flex items-center justify-center gap-2">
            <GraduationCap className="w-4 h-4" /> See coaching plans
          </button>
        </div>
        <div className="mx-4 mt-3 grid grid-cols-2 gap-3">
          <WebTile icon={<Mail />} label="Contact us" sub="Talk to our team" onClick={() => external('/contact')} />
          <WebTile icon={<HelpCircle />} label="FAQ" sub="Common questions" onClick={() => external('/faq')} />
        </div>
        <p className="mt-2 px-5 text-[11px] text-slate-500 flex items-center gap-1"><ExternalLink className="w-3 h-3" /> These open chessmed.com</p>
      </section>

      {user && (
        <button
          onClick={async () => { haptics.medium(); await logout(); navigate('/', { replace: true }); }}
          className="native-press mx-4 mt-5 w-[calc(100%-2rem)] flex items-center justify-center gap-2 py-3 rounded-xl border border-rose-500/40 text-rose-400 font-semibold"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      )}

      <p className="text-center text-xs text-slate-600 mt-6">ChessMed</p>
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

function WebTile({ icon, label, sub, onClick }: { icon: React.ReactNode; label: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="native-press relative rounded-2xl p-4 text-left bg-slate-900/80 border border-slate-800">
      <ExternalLink className="absolute top-3 right-3 w-3.5 h-3.5 text-slate-500" />
      <span className="w-10 h-10 rounded-xl bg-green-500/10 text-green-400 flex items-center justify-center [&>svg]:w-5 [&>svg]:h-5">{icon}</span>
      <span className="mt-3 block font-bold text-white">{label}</span>
      <span className="block text-xs text-slate-400">{sub}</span>
    </button>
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
