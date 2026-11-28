import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Compass, ShieldCheck, UserCog, CalendarCheck, Mail, LogOut, ChevronRight, ExternalLink, Vibrate, Volume2, Languages, Share2, Flame, Users, FileText, Gift } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { haptics, HAPTICS_OFF_KEY } from '../../lib/haptics';
import { Avatar, ScreenHeader, Skeleton } from '../ui';
import { shareAchievement } from '../share';
import { getReferralState, ReferralState } from '../referral';
import { ALL_BADGES, AppBadge, BadgeEmblem, badgeEmoji, earnedBadgeIds } from '../badges';
import { BottomSheet } from '../gameUi';
import { PlayerName, topTitle } from '../titles';
import { replayAppTour } from '../AppTour';
import { setVoiceLang, setVoicesOn, voiceLang, voicesOn, type VoiceLang } from '../voiceSettings';
import { speakBotLine, stopBotVoice } from '../botVoice';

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

  // Animal voices (guides + Arena) and the language the animals speak. The app itself stays in English.
  const [voices, setVoices] = useState(voicesOn);
  const [lang, setLang] = useState<VoiceLang>(voiceLang);
  const toggleVoices = () => {
    haptics.selection();
    const on = !voices;
    setVoicesOn(on); setVoices(on);
    if (!on) stopBotVoice();
  };
  const chooseLang = (l: VoiceLang) => {
    haptics.selection();
    setVoiceLang(l); setLang(l);
    if (voices) speakBotLine('bunny', 'game_start', 0); // a short sample in the chosen language
  };

  // Refer & Earn: the row only shows when the server has the feature on; the counts also unlock referral badges.
  const [referral, setReferral] = useState<ReferralState | null>(null);
  useEffect(() => {
    if (!user || user.isAnonymous) { setReferral(null); return; }
    let alive = true;
    getReferralState().then((s) => { if (alive) setReferral(s); });
    return () => { alive = false; };
  }, [user]);
  // (Refer & Earn is always listed; the screen itself says "coming soon" until the server has it switched on.)
  const [badgeOpen, setBadgeOpen] = useState<AppBadge | null>(null);

  const open = (path: string) => { haptics.light(); navigate(path); };

  if (loading && !userProfile) {
    return <div className="px-4 pt-6 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;
  }

  const p = userProfile;
  const earnedIds = earnedBadgeIds(p, referral);
  // Collected badges first (in list order), then the locked ones.
  const badgeList = [...ALL_BADGES.filter((b) => earnedIds.has(b.id)), ...ALL_BADGES.filter((b) => !earnedIds.has(b.id))];
  const collected = ALL_BADGES.filter((b) => earnedIds.has(b.id)).length;
  const myName = p ? p.fullName || p.username || 'ChessMed player' : '';
  const myTitle = topTitle(p)?.short;
  const shareStreak = () => p && shareAchievement({
    emoji: '🔥', big: `${p.streak} day${p.streak === 1 ? '' : 's'}`, label: 'daily chess streak', name: myName, title: myTitle,
    message: `🔥 I'm on a ${p.streak}-day chess streak on ChessMed! Join me and earn XP and chess titles.`,
  });
  const shareBadge = (b: AppBadge) => shareAchievement({
    emoji: badgeEmoji(b), big: b.title, label: b.description.replace(/\s*\(.*?\)\s*/g, ' ').trim(), name: myName, title: myTitle,
    message: `${badgeEmoji(b)} I just earned the "${b.title}" badge on ChessMed!`,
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

      {p && (
        <section className="mx-4 mt-3 rounded-2xl bg-slate-900/80 border border-slate-800 p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-bold text-white">Badges</h2>
            <span className="text-xs font-semibold text-green-400">{collected} of {ALL_BADGES.length} collected</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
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
                <button onClick={() => { setBadgeOpen(null); open('/me/refer'); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold flex items-center justify-center gap-2">
                  <Users className="w-4 h-4" /> Invite friends
                </button>
              ) : null}
              <button onClick={() => setBadgeOpen(null)} className="native-press mt-2 w-full py-3 rounded-xl text-slate-400 font-semibold">Close</button>
            </div>
          );
        })()}
      </BottomSheet>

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
        <li>
          <button role="switch" aria-checked={voices} onClick={toggleVoices} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
            <span className="text-green-500"><Volume2 className="w-5 h-5" /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-white">Animal voices</span>
              <span className="block text-xs text-slate-500">Guides and Arena animals talk to you</span>
            </span>
            <span className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${voices ? 'bg-green-500' : 'bg-slate-700'}`}>
              <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${voices ? 'left-6' : 'left-1'}`} />
            </span>
          </button>
        </li>
        <li className="flex items-center gap-3 px-4 py-3.5">
          <span className="text-green-500"><Languages className="w-5 h-5" /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-white">Voice language</span>
            <span className="block text-xs text-slate-500">Only the animals' voices. The app stays in English.</span>
          </span>
          <span role="radiogroup" aria-label="Voice language" className="shrink-0 flex rounded-full bg-slate-800 p-0.5">
            {([['en', 'English'], ['hi', 'हिन्दी']] as const).map(([id, label]) => (
              <button key={id} role="radio" aria-checked={lang === id} onClick={() => chooseLang(id)}
                className={`native-press px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${lang === id ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}`}>
                {label}
              </button>
            ))}
          </span>
        </li>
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
