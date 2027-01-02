/**
 * Website-only: the website's shell parts for the shared screens (src/shared/shell.tsx). Same jobs as the app's
 * (title bar, slide-up sheet, sign-in card, loading placeholder), drawn in the website's style: Archivo/Inter
 * headings, green #22c55e accent, and a centred dialog instead of a bottom sheet on wide screens.
 */
import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, X } from 'lucide-react';
import PlayAuthModal from '../components/PlayAuthModal';
import type { ShellHeaderProps, ShellParts } from '../shared/shell';
import { Skeleton } from '../shared/ui/basics';
import { HearAgainButton } from '../shared/ui/gameBits';
import AnimalMuteButton from '../shared/ui/AnimalMuteButton';
import { registerBackInterceptor, runBackInterceptors } from '../shared/backInterceptors';
import { VOICE_LANGUAGES, VOICE_SETTINGS_EVENT, setVoiceLang, voiceLang, type VoiceLang } from '../shared/voice/voiceSettings';

/** Where "back" goes when the page was opened directly (no history inside the site). */
function parentOf(pathname: string): string {
  if (pathname.startsWith('/learn/') || pathname === '/play-zone/basics') return '/learn';
  if (pathname.startsWith('/play-zone/leaderboard/')) return '/play-zone/leaderboard';
  if (pathname.startsWith('/me/')) return '/me';
  if (pathname.startsWith('/play-zone/') || pathname.startsWith('/play') || pathname.startsWith('/tournament/')) return '/play-zone';
  return '/';
}

function useGoBack() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return () => {
    if (runBackInterceptors()) return; // an open sheet / pop-up closes first
    const idx = (window.history.state && (window.history.state as { idx?: number }).idx) || 0;
    if (idx > 0) navigate(-1);
    else navigate(parentOf(pathname), { replace: true });
  };
}

function BackButton() {
  const goBack = useGoBack();
  return (
    <button onClick={goBack} aria-label="Back"
      className="native-press w-10 h-10 shrink-0 rounded-[12px] bg-[#111a2e] border border-[#1e293b] flex items-center justify-center text-[#e2e8f0] hover:text-white hover:border-[#334155] cursor-pointer">
      <ArrowLeft className="w-5 h-5" />
    </button>
  );
}

function Header({ title, subtitle, right, guide }: ShellHeaderProps) {
  return (
    <header className="web-screen-header flex items-center gap-3 px-3 pt-3 pb-3">
      <BackButton />
      <div className="flex-1 min-w-0">
        <h1 className="font-game text-xl sm:text-2xl leading-tight text-white truncate">{title}</h1>
        {subtitle && <p className="text-xs sm:text-sm text-slate-400 truncate normal-case not-italic">{subtitle}</p>}
      </div>
      {guide && guide.length > 0 && <HearAgainButton ids={guide} />}
      {guide && guide.length > 0 && <AnimalMuteButton className="-mx-1" />}
      {right}
    </header>
  );
}

function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="web-screen-header px-4 pt-5 pb-4">
      <h1 className="font-game text-3xl sm:text-4xl text-white">{title}</h1>
      {subtitle && <p className="text-sm sm:text-base text-slate-400 mt-1">{subtitle}</p>}
    </header>
  );
}

/** Phones: slides up from the bottom. Wider screens: a centred dialog. Esc / the backdrop close it. */
function BottomSheet({ open, onClose, children }: { open: boolean; onClose?: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open || !onClose) return;
    const off = registerBackInterceptor(() => { onClose(); return true; });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { off(); window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="web-sheet relative w-full max-w-md max-h-[100dvh] sm:max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#111a2e] border-t sm:border border-[#1e293b] px-5 pt-3 pb-5 sm:pt-5 shadow-2xl">
        <div className="sm:hidden mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-600" />
        {onClose && (
          <button onClick={onClose} aria-label="Close" className="hidden sm:flex absolute right-3 top-3 w-9 h-9 rounded-full items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

function SignInCard({ game, blurb }: { game: string; blurb: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-4 rounded-[20px] p-6 bg-[#111a2e] border border-[#1e293b] text-center">
      <span className="mx-auto w-14 h-14 rounded-2xl bg-[#22c55e]/15 flex items-center justify-center text-[#22c55e]"><Lock className="w-7 h-7" /></span>
      <p className="mt-3 font-game text-xl text-white">Sign in to play {game}</p>
      <p className="mt-1 text-sm text-slate-400">{blurb}</p>
      <button onClick={() => setOpen(true)} className="game-btn mt-5 w-full py-3.5 bg-[#22c55e] text-[#0b1220] shadow-[0_4px_0_#15803d] cursor-pointer">
        Sign in / Play as guest
      </button>
      <PlayAuthModal isOpen={open} onClose={() => setOpen(false)} />
    </div>
  );
}

/** Above the Learn path: the animals' voice language (no download on the website: every clip is on the site). */
function VoiceLanguageStrip({ className = '' }: { className?: string }) {
  const [lang, setLang] = useState<VoiceLang>(voiceLang);
  useEffect(() => {
    const update = () => setLang(voiceLang());
    window.addEventListener(VOICE_SETTINGS_EVENT, update);
    return () => window.removeEventListener(VOICE_SETTINGS_EVENT, update);
  }, []);
  return (
    <div className={`flex items-center justify-between gap-3 rounded-[16px] bg-[#111a2e] border border-[#1e293b] pl-4 pr-1.5 py-1.5 ${className}`}>
      <span className="text-sm font-semibold text-slate-300">Animal voices</span>
      <div className="flex gap-1" role="radiogroup" aria-label="Voice language">
        {VOICE_LANGUAGES.map((l) => (
          <button key={l.id} role="radio" aria-checked={lang === l.id} onClick={() => setVoiceLang(l.id)}
            className={`px-3.5 py-1.5 rounded-[12px] text-sm font-bold cursor-pointer transition-colors ${
              lang === l.id ? 'bg-[#22c55e] text-[#0b1220]' : 'text-slate-300 hover:bg-white/5'}`}>
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export const webShell: ShellParts = {
  kind: 'web',
  Header,
  BottomSheet,
  SignInCard,
  Skeleton,
  ScreenHeader,
  BackButton,
  useGoBack,
  LearnBanner: VoiceLanguageStrip,
};
