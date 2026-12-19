/** Shared building blocks for the app-first game screens (QuizScreen, GuessPlayerScreen). */
import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import PlayAuthModal from '../components/PlayAuthModal';
import { haptics } from '../lib/haptics';
import { registerBackInterceptor } from './backButton';
import { BackButton } from './ui';
import AnimalMuteButton from '../shared/ui/AnimalMuteButton';
import { HearAgainButton } from '../shared/ui/gameBits';

export { HearAgainButton, useLiveProfile, RewardRules } from '../shared/ui/gameBits';

/**
 * Top bar with a back arrow. Goes back in history, or to the screen's own tab if it was opened directly.
 * guide: the screen's spoken intro ids -> a Hear it again button + the animal mute button.
 */
export function GameHeader({ title, subtitle, right, guide }: { title: string; subtitle?: string; right?: React.ReactNode; guide?: string[] }) {
  return (
    <header className="flex items-center gap-2 px-2 pt-2 pb-3">
      <BackButton />
      <div className="flex-1 min-w-0">
        <h1 className="text-lg font-bold text-white leading-tight truncate">{title}</h1>
        {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
      </div>
      {guide && guide.length > 0 && <HearAgainButton ids={guide} />}
      {guide && guide.length > 0 && <AnimalMuteButton className="-mx-1" />}
      {right}
    </header>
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
