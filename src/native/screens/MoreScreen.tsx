import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Gift, ChevronRight, ChevronDown, Medal, Award, Crown, Sparkles, CalendarCheck, Users, Volume2, Languages, Compass,
  Mail, FileText, ShieldCheck, Trash2, LifeBuoy, BookOpen, Vibrate, Music, Smartphone,
} from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { getUserCertificates } from '../../lib/certificateService';
import { haptics, HAPTICS_OFF_KEY } from '../../lib/haptics';
import { Avatar, ScreenHeader } from '../ui';
import { ALL_BADGES, earnedBadgeIds } from '../badges';
import { PlayerName, TitleBadge, nextTitle, ownedTitleIds } from '../titles';
import { earnedLevelCertificates } from '../course';
import { replayAppTour } from '../AppTour';
import { openWidgetInvite, useWidgetPinned } from '../WidgetInvite';
import { setVoiceLang, setVoicesOn, voiceLang, type VoiceLang, useVoicesOn, useSfxOn, setSfxOn } from '../voiceSettings';
import { playSfx, stopSfx } from '../sfx';
import { speakBotLine, stopBotVoice } from '../botVoice';
import { useReferralState } from './BadgesScreen';

/**
 * More tab: profile card, the Rewards card (the main thing here), a grid of shortcuts and the settings.
 * Display only - title numbers come from TITLES / nextTitle (the server still does the real claim).
 */
export default function MoreScreen() {
  const navigate = useNavigate();
  const { user, userProfile } = usePlayAuth();
  const referral = useReferralState();
  const p = user ? userProfile : null;
  const open = (path: string) => { haptics.light(); navigate(path); };

  // Certificates: issued ones (same list as the Certificates screen) + one per XP title owned.
  const [issued, setIssued] = useState<number | null>(null);
  useEffect(() => {
    if (!user || user.isAnonymous) { setIssued(0); return; }
    let alive = true;
    getUserCertificates(user.uid).then((c) => alive && setIssued((c || []).length)).catch(() => alive && setIssued(0));
    return () => { alive = false; };
  }, [user?.uid]);

  const points = p?.points ?? 0;
  const goal = nextTitle(p);
  const goalPct = goal ? Math.min(100, (points / goal.xp) * 100) : 100;
  const badgeCount = p ? ALL_BADGES.filter((b) => earnedBadgeIds(p, referral).has(b.id)).length : 0;
  const certCount = (issued ?? 0) + ownedTitleIds(p).size + (p ? earnedLevelCertificates().length : 0);
  const myName = p ? p.fullName || p.username || 'ChessMed player' : '';

  return (
    <div className="pb-8">
      <ScreenHeader title="More" />

      {/* 1. Profile card */}
      <button onClick={() => open('/me')} className="native-press mx-4 w-[calc(100%-2rem)] rounded-2xl bg-slate-900/80 border border-slate-800 p-4 flex items-center gap-3 text-left">
        <Avatar src={p?.photoURL || user?.photoURL} name={myName || undefined} size={52} className="border-2 border-green-500/60" />
        <span className="flex-1 min-w-0">
          <span className="block text-base font-bold text-white truncate">{p ? <PlayerName user={p} /> : 'You’re not signed in'}</span>
          <span className="block text-xs text-slate-400">{p ? `View profile · ${p.streak || 0}-day streak` : 'Sign in or play as a guest'}</span>
        </span>
        <ChevronRight className="w-5 h-5 text-slate-500" />
      </button>

      {/* 2. Rewards card (the eye-catcher) */}
      <section className="mx-4 mt-3 rounded-2xl p-4 border-2 border-amber-400/80 bg-gradient-to-br from-amber-400/15 via-slate-900 to-slate-900 shadow-[0_0_24px_rgba(251,191,36,0.25)]">
        <div className="flex items-center gap-3">
          <span className="shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-900/40">
            <Gift className="w-7 h-7" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-lg font-extrabold text-white leading-tight">Rewards</span>
            <span className="block text-sm text-amber-200">{points.toLocaleString('en-IN')} XP to spend on titles</span>
          </span>
        </div>
        {p && (
          <>
            <p className="mt-3 text-xs text-slate-300 flex items-center gap-1.5 flex-wrap">
              {!goal ? 'Every title earned!' : points >= goal.xp
                ? <>Next title: <TitleBadge title={goal} /> {goal.name} · ready to earn</>
                : <>Next title: <TitleBadge title={goal} /> {goal.name} · {(goal.xp - points).toLocaleString('en-IN')} XP to go</>}
            </p>
            <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500" style={{ width: `${goalPct}%` }} />
            </div>
          </>
        )}
        <button onClick={() => open('/rewards')} className="native-press mt-4 w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-extrabold flex items-center justify-center gap-2">
          <Gift className="w-4 h-4" /> Open Rewards
        </button>
      </section>

      {/* 3. Shortcuts */}
      <ul className="mx-4 mt-3 grid grid-cols-2 gap-3">
        <Tile icon={<Medal />} name="Badges" status={p ? `${badgeCount} earned` : 'Sign in to collect'} onClick={() => open('/more/badges')} />
        <Tile icon={<Award />} name="Certificates" status={p ? `${certCount} earned` : 'Your certificates'} onClick={() => open('/me/certificates')} />
        <Tile icon={<Crown />} name="Hall of Fame" status="Title holders" onClick={() => open('/more/hall-of-fame')} />
        <Tile icon={<Sparkles />} name="Membership" status="Free plan" onClick={() => open('/more/membership')} />
        <Tile icon={<CalendarCheck />} name="Book a class" status="1-on-1 coaching" onClick={() => open('/me/book-class')} />
        <Tile icon={<Users />} name="Invite friends" status="Unlock badges" onClick={() => open('/me/refer')} />
      </ul>

      {/* 4. Settings */}
      <Settings onTour={() => { haptics.selection(); navigate('/'); replayAppTour(); }} open={open} />
    </div>
  );
}

function Tile({ icon, name, status, onClick }: { icon: React.ReactNode; name: string; status: string; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className="native-press w-full min-h-[92px] h-full rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5 flex flex-col items-start text-left">
        <span className="text-amber-400 [&>svg]:w-6 [&>svg]:h-6">{icon}</span>
        <span className="mt-auto pt-2 block font-bold text-white leading-tight">{name}</span>
        <span className="block text-xs text-slate-400 truncate max-w-full">{status}</span>
      </button>
    </li>
  );
}

function Settings({ onTour, open }: { onTour: () => void; open: (path: string) => void }) {
  // Animal voices (guides + Arena) and the language the animals speak (moved here from Profile).
  const voices = useVoicesOn();
  const widgetPinned = useWidgetPinned();
  const [lang, setLang] = useState<VoiceLang>(voiceLang);
  const [helpOpen, setHelpOpen] = useState(false);
  // Vibration (moved here from Profile; same key, so the setting is kept).
  const [vibration, setVibration] = useState(() => { try { return localStorage.getItem(HAPTICS_OFF_KEY) !== '1'; } catch { return true; } });
  const toggleVibration = () => {
    const on = !vibration;
    try { localStorage.setItem(HAPTICS_OFF_KEY, on ? '0' : '1'); } catch {}
    setVibration(on);
    if (on) haptics.medium(); // a short buzz so the player feels it is back on
  };
  // Sound effects (lessons), separate from Animal voices.
  const sfx = useSfxOn();
  const toggleSfx = () => {
    haptics.selection();
    if (sfx) stopSfx();
    setSfxOn(!sfx);
    if (!sfx) window.setTimeout(() => playSfx('correct'), 50); // a short sample so the player hears it is on
  };
  const toggleVoices = () => {
    haptics.selection();
    setVoicesOn(!voices);
    if (voices) stopBotVoice();
  };
  const chooseLang = (l: VoiceLang) => {
    haptics.selection();
    setVoiceLang(l); setLang(l);
    if (voices) speakBotLine('bunny', 'game_start', 0); // a short sample in the chosen language
  };

  return (
    <section className="mt-5">
      <h2 className="px-5 mb-2 text-xs font-semibold text-slate-500">Settings</h2>
      <ul className="mx-4 rounded-2xl bg-slate-900/80 border border-slate-800 divide-y divide-slate-800">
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
            <span className="block text-white">Animal voice language</span>
            <span className="block text-xs text-slate-500">Only the animals' voices. The app stays in English.</span>
          </span>
          <span role="radiogroup" aria-label="Animal voice language" className="shrink-0 flex rounded-full bg-slate-800 p-0.5">
            {([['en', 'English'], ['hi', 'हिन्दी']] as const).map(([id, label]) => (
              <button key={id} role="radio" aria-checked={lang === id} onClick={() => chooseLang(id)}
                className={`native-press px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${lang === id ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}`}>
                {label}
              </button>
            ))}
          </span>
        </li>
        <li>
          <button role="switch" aria-checked={sfx} onClick={toggleSfx} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
            <span className="text-green-500"><Music className="w-5 h-5" /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-white">Sound effects</span>
              <span className="block text-xs text-slate-500">Chimes for right and wrong answers in lessons</span>
            </span>
            <span className={`relative shrink-0 w-12 h-7 rounded-full transition-colors ${sfx ? 'bg-green-500' : 'bg-slate-700'}`}>
              <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${sfx ? 'left-6' : 'left-1'}`} />
            </span>
          </button>
        </li>
        <Row icon={<Smartphone />} label="Home-screen widget" hint={widgetPinned ? 'Added ✓' : 'Show your streak on your home screen'}
          onClick={() => { haptics.light(); openWidgetInvite(); }} />
        <Row icon={<Compass />} label="How ChessMed works" hint="Replay the quick app tour" onClick={onTour} />
        <li>
          <button onClick={() => { haptics.selection(); setHelpOpen((o) => !o); }} aria-expanded={helpOpen} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
            <span className="text-green-500"><LifeBuoy className="w-5 h-5" /></span>
            <span className="flex-1 min-w-0 text-white">Contact, privacy & account</span>
            <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${helpOpen ? 'rotate-180' : ''}`} />
          </button>
          {helpOpen && (
            <ul className="pb-1 pl-8 divide-y divide-slate-800/70">
              <Row icon={<Mail />} label="Contact us" hint="WhatsApp, email or send a message" onClick={() => open('/me/contact')} />
              <Row icon={<FileText />} label="Privacy policy" onClick={() => open('/privacy-policy')} />
              <Row icon={<ShieldCheck />} label="XP titles rules" onClick={() => open('/rewards-rules')} />
              <Row icon={<Trash2 />} label="Delete account" onClick={() => open('/delete-account')} />
            </ul>
          )}
        </li>
      </ul>
      <AppVersion />
    </section>
  );
}

/** "Version 1.2.5 (live 1)": shows which live update testers are on. */
function AppVersion() {
  const [label, setLabel] = useState('');
  useEffect(() => {
    let alive = true;
    import('../liveUpdate').then((m) => m.appVersionLabel()).then((v) => { if (alive) setLabel(v); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!label) return null;
  return <p className="mt-3 text-center text-xs text-slate-600">ChessMed version {label}</p>;
}

function Row({ icon, label, hint, onClick }: { icon: React.ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className="native-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
        <span className="text-green-500 [&>svg]:w-5 [&>svg]:h-5">{icon}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-white">{label}</span>
          {hint && <span className="block text-xs text-slate-500">{hint}</span>}
        </span>
        <ChevronRight className="w-4 h-4 text-slate-500" />
      </button>
    </li>
  );
}

/** More -> Membership: everyone is on the free plan for now; the premium course comes in a later update. */
export function MembershipScreen() {
  const navigate = useNavigate();
  return (
    <div className="pb-8">
      <ScreenHeader title="Membership" />
      <section className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800 text-center">
        <span className="mx-auto w-14 h-14 rounded-2xl bg-amber-400/15 flex items-center justify-center text-amber-400"><Sparkles className="w-7 h-7" /></span>
        <p className="mt-3 text-xs font-bold tracking-widest text-amber-400">YOUR PLAN</p>
        <p className="text-2xl font-extrabold text-white">Free plan</p>
        <p className="mt-2 text-sm text-slate-300">Every game, Chess Basics, XP titles and badges are free.</p>
        <div className="mt-4 rounded-xl bg-slate-950/60 border border-slate-800 p-3 text-left">
          <p className="font-bold text-white flex items-center gap-2"><BookOpen className="w-4 h-4 text-emerald-400" /> Premium course</p>
          <p className="mt-1 text-sm text-slate-400">Coming soon. More levels of lessons with the animal teachers.</p>
        </div>
        <button onClick={() => { haptics.light(); navigate('/learn'); }} className="native-press mt-4 w-full py-3 rounded-xl bg-green-500 text-slate-950 font-extrabold">
          Go to Learn
        </button>
      </section>
    </div>
  );
}
