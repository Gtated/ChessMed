/** Shared building blocks for the app-first game screens (QuizScreen, GuessPlayerScreen). */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Zap, ChevronRight, Volume2 } from 'lucide-react';
import PlayAuthModal from '../components/PlayAuthModal';
import { usePlayAuth } from '../context/PlayAuthContext';
import { deductUserEntryFee } from '../lib/chessFirebase';
import type { UserProfile } from '../types/chessPlay';
import { haptics } from '../lib/haptics';
import { registerBackInterceptor } from './backButton';
import { countStreakActivity } from './streakActivity';
import { BackButton } from './ui';
import { replayGuide } from './botVoice';
import { voicesOn, VOICE_SETTINGS_EVENT } from './voiceSettings';

/** Top bar with a back arrow. Goes back in history, or to the screen's own tab if it was opened directly. */
export function GameHeader({ title, subtitle, right, guide }: { title: string; subtitle?: string; right?: React.ReactNode; guide?: string[] }) {
  return (
    <header className="flex items-center gap-2 px-2 pt-2 pb-3">
      <BackButton />
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-bold text-white leading-tight truncate">{title}</h1>
        {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
      </div>
      {guide && guide.length > 0 && <HearAgainButton ids={guide} />}
      {right}
    </header>
  );
}

/** 🔊 "Hear it again": replays this screen's guide intro (hidden while Animal voices is Off). */
export function HearAgainButton({ ids }: { ids: string[] }) {
  const [on, setOn] = useState(voicesOn);
  useEffect(() => {
    const update = () => setOn(voicesOn());
    window.addEventListener(VOICE_SETTINGS_EVENT, update);
    return () => window.removeEventListener(VOICE_SETTINGS_EVENT, update);
  }, []);
  if (!on) return null;
  return (
    <button aria-label="Hear it again" onClick={() => { haptics.selection(); replayGuide(ids); }}
      className="native-press shrink-0 h-9 px-2.5 mr-1 rounded-full bg-slate-800/80 border border-slate-700 text-slate-200 flex items-center gap-1 text-xs font-semibold">
      <Volume2 className="w-4 h-4 text-amber-300" /> Hear it
    </button>
  );
}

/** Shown instead of the game when nobody is signed in (no silent redirect). */
export function SignInCard({ game, blurb }: { game: string; blurb: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-4 rounded-2xl p-5 bg-gradient-to-br from-green-600/15 to-slate-900 border border-green-600/30 text-center">
      <span className="mx-auto w-14 h-14 rounded-2xl bg-slate-950/60 flex items-center justify-center text-green-500"><Lock className="w-7 h-7" /></span>
      <p className="mt-3 text-lg font-bold text-white">Sign in to play {game}</p>
      <p className="mt-1 text-sm text-slate-400">{blurb}</p>
      <button onClick={() => { haptics.light(); setOpen(true); }} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">
        Sign in / Play as guest
      </button>
      <PlayAuthModal isOpen={open} onClose={() => setOpen(false)} />
    </div>
  );
}

/** Shown when the player cannot cover the entry fee. Points to free games - never to buying XP. */
export function NotEnoughXpCard({ fee, points }: { fee: number; points: number }) {
  const navigate = useNavigate();
  return (
    <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-rose-500/30 text-center">
      <span className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-300"><Zap className="w-7 h-7" /></span>
      <p className="mt-3 text-lg font-bold text-white">Not enough XP</p>
      <p className="mt-1 text-sm text-slate-400">
        This game needs <b className="text-white">{fee} XP</b> and you have <b className="text-white">{points.toLocaleString()} XP</b>. Earn XP in free games like Chess Basics and the Arena, then come back.
      </p>
      <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
        Earn XP in free games <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

/** Slide-up sheet. The Android back button closes it (if `onClose` is given). */
export function BottomSheet({ open, onClose, children }: { open: boolean; onClose?: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open || !onClose) return;
    return registerBackInterceptor(() => { onClose(); return true; });
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        className="relative w-full max-w-md mx-auto max-h-[100dvh] overflow-y-auto rounded-t-3xl bg-[#0f1524] border-t border-slate-700 px-5 pt-3"
        style={{ paddingBottom: 'calc(20px + var(--sab, 0px))', animation: 'native-sheet-up .22s ease-out' }}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-600" />
        {children}
      </div>
    </div>
  );
}

/**
 * Latest known profile + entry-fee payment for app game screens. After paying a fee (or any XP write) the
 * next XP call must start from the NEW balance even before the auth context refreshes, otherwise that write
 * would put the fee back. Use `profileRef.current` (not `userProfile`) when calling the XP functions.
 */
export function useLiveProfile() {
  const { user, userProfile, refreshProfile } = usePlayAuth();
  const profileRef = useRef<UserProfile | null>(userProfile);
  useEffect(() => { if (userProfile) profileRef.current = userProfile; }, [userProfile]);

  /** Same deduction as the website's GameEntryConfirmationModal (deductUserEntryFee). */
  const payFee = async (fee: number, gameTitle: string): Promise<'ok' | 'low' | 'error'> => {
    if (!user || !profileRef.current) return 'error';
    try {
      const r = await deductUserEntryFee(user.uid, profileRef.current, fee, gameTitle);
      if (!r.success) return 'low';
      profileRef.current = r.updatedProfile;
      // Playing anything keeps the daily streak (streakActivity.ts); refresh after so the new streak shows.
      countStreakActivity(user.uid).finally(() => refreshProfile().catch(() => {}));
      return 'ok';
    } catch (e) {
      console.error('Entry fee failed:', e);
      return 'error';
    }
  };
  const remember = (p: UserProfile | null | undefined) => {
    if (p) profileRef.current = p;
    countStreakActivity(user?.uid).finally(() => refreshProfile().catch(() => {}));
  };
  return { profileRef, payFee, remember };
}

/** Rules line for an entry-fee game, e.g. "100 XP entry · Correct +150 XP · Wrong -100 XP". */
export function FeeRules({ rows }: { rows: { label: string; value: string; tone: string }[] }) {
  return (
    <ul className="rounded-2xl bg-slate-950/50 border border-slate-800 divide-y divide-slate-800">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center justify-between px-4 py-3 text-sm">
          <span className="text-slate-300">{r.label}</span>
          <span className={`font-bold ${r.tone}`}>{r.value}</span>
        </li>
      ))}
    </ul>
  );
}
