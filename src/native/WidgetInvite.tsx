/**
 * App-only: a friendly bottom sheet that invites the player to put the streak widget on their home screen
 * (native side: StreakWidgetPlugin.isPinned / requestPin). Display only - no XP, streak or website changes.
 *
 * - <WidgetInviteHost showToast={...} /> lives in NativeShell and owns the sheet.
 * - openWidgetInvite(): open it now (More -> Settings -> Home-screen widget), ignoring the rules below.
 * - maybeShowWidgetInvite(streak): after today's Daily Quiz. Shows only when signed in, streak >= 2, no widget yet,
 *   no tour / other popup / animal voice, not shown in the last 4 days, and shown fewer than 3 times in total.
 *   Counters stay on the phone: localStorage `cm_widget_invite` = { shown, lastShownMs, done }.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Hand, LayoutGrid, MoveDown } from 'lucide-react';
import { App as CapApp } from '@capacitor/app';
import { usePlayAuth } from '../context/PlayAuthContext';
import { haptics } from '../lib/haptics';
import { registerBackInterceptor } from './backButton';
import { isWidgetPinned, onWidgetPinned, requestPinWidget } from './streakWidget';
import { voicePlaying } from '../shared/voice/guideVoice';
import AnimalFace from '../shared/ui/AnimalFace';

const KEY = 'cm_widget_invite';
const OPEN_EVENT = 'cm:widget-invite-open';
const MAYBE_EVENT = 'cm:widget-invite-maybe';
const PINNED_EVENT = 'cm:widget-pinned';
const GAP_MS = 4 * 24 * 3_600_000; // at most once every 4 days
const MAX_SHOWN = 3;
const DELAY_MS = 1500;
const MAX_WAIT_MS = 30_000; // give up (without counting it) if a popup or voice is still busy by then

type InviteState = { shown: number; lastShownMs: number; done: boolean };

function readState(): InviteState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { shown: Number(s.shown) || 0, lastShownMs: Number(s.lastShownMs) || 0, done: !!s.done };
  } catch {
    return { shown: 0, lastShownMs: 0, done: false };
  }
}

function writeState(patch: Partial<InviteState>): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readState(), ...patch })); } catch { /* ignore */ }
}

function markDone(): void {
  writeState({ done: true });
  window.dispatchEvent(new Event(PINNED_EVENT));
}

/** Opens the invitation now (Settings row). */
export function openWidgetInvite(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/** Asks for the invitation after today's Daily Quiz; the host checks all the rules. */
export function maybeShowWidgetInvite(streak: number): void {
  window.dispatchEvent(new CustomEvent(MAYBE_EVENT, { detail: { streak } }));
}

/** Is a widget on the home screen? (null while checking). Updates when one is added from the sheet. */
export function useWidgetPinned(): boolean | null {
  const [pinned, setPinned] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    isWidgetPinned().then((p) => { if (alive) setPinned(p); });
    const onPinned = () => setPinned(true);
    window.addEventListener(PINNED_EVENT, onPinned);
    return () => { alive = false; window.removeEventListener(PINNED_EVENT, onPinned); };
  }, []);
  return pinned;
}

/** Something else is on screen or talking: the tour, AppMessagePopup, the Streak Freeze popup, a result sheet... */
function busy(): boolean {
  return voicePlaying() || !!document.querySelector('[role="dialog"]');
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

export function WidgetInviteHost({ showToast }: { showToast: (msg: string) => void }) {
  const { user, userProfile } = usePlayAuth();
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState(false); // phone/launcher can't pin from the app: show the 3 steps
  const [waiting, setWaiting] = useState(false); // Android's own dialog is up
  const openRef = useRef(false);
  openRef.current = open;
  const profileRef = useRef({ signedIn: false, streak: 0 });
  profileRef.current = { signedIn: !!user && !!userProfile, streak: userProfile?.streak ?? 0 };
  const pending = useRef(false);

  const show = useCallback(() => { setManual(false); setWaiting(false); setOpen(true); }, []);
  const close = useCallback(() => { setOpen(false); setWaiting(false); }, []);

  // App start: a widget already on the home screen means we never need to ask.
  useEffect(() => { isWidgetPinned().then((p) => { if (p) writeState({ done: true }); }); }, []);

  const pinnedNow = useCallback(() => {
    markDone();
    if (!openRef.current) return;
    setOpen(false);
    setWaiting(false);
    haptics.light();
    showToast('Widget added! 🎉');
  }, [showToast]);

  // Android tells us when the widget was really added.
  useEffect(() => onWidgetPinned(pinnedNow), [pinnedNow]);

  // Backup: some launchers don't send the success callback. When the player comes back, look again.
  useEffect(() => {
    if (!waiting) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) isWidgetPinned().then((p) => { if (p) pinnedNow(); });
    }).then((h) => { stop = () => { h.remove(); }; if (cancelled) stop(); }).catch(() => {});
    const t = window.setInterval(() => { isWidgetPinned().then((p) => { if (p) pinnedNow(); }); }, 2000);
    return () => { cancelled = true; stop?.(); window.clearInterval(t); };
  }, [waiting, pinnedNow]);

  // Settings row: always opens.
  useEffect(() => {
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, [show]);

  // After today's Daily Quiz: check every rule, then wait for a quiet moment.
  useEffect(() => {
    const onMaybe = async (e: Event) => {
      if (pending.current || openRef.current) return;
      const fromQuiz = Number((e as CustomEvent).detail?.streak) || 0;
      const ok = () => {
        const { signedIn, streak } = profileRef.current;
        const s = readState();
        return signedIn && Math.max(streak, fromQuiz) >= 2 && !s.done && s.shown < MAX_SHOWN
          && Date.now() - s.lastShownMs >= GAP_MS;
      };
      if (!ok()) return;
      pending.current = true;
      try {
        if (await isWidgetPinned()) { writeState({ done: true }); return; }
        await wait(DELAY_MS);
        const start = Date.now();
        while (busy()) {
          if (Date.now() - start > MAX_WAIT_MS) return;
          await wait(1000);
        }
        if (!ok() || openRef.current) return;
        const s = readState();
        writeState({ shown: s.shown + 1, lastShownMs: Date.now() });
        show();
      } finally {
        pending.current = false;
      }
    };
    window.addEventListener(MAYBE_EVENT, onMaybe);
    return () => window.removeEventListener(MAYBE_EVENT, onMaybe);
  }, [show]);

  // Android back closes the sheet.
  useEffect(() => {
    if (!open) return;
    return registerBackInterceptor(() => { close(); return true; });
  }, [open, close]);

  const add = async () => {
    haptics.medium();
    const supported = await requestPinWidget('large');
    if (supported) setWaiting(true);
    else setManual(true);
  };

  if (!open) return null;
  const streak = userProfile?.streak ?? 0;

  return (
    <div className="fixed inset-0 z-[85] flex items-end" role="dialog" aria-modal="true" aria-label="Add the streak widget">
      <div className="absolute inset-0 bg-black/60" onClick={close} />
      <div
        className="relative w-full max-w-md mx-auto rounded-t-3xl bg-[#0f1524] border-t border-slate-700 px-5 pt-3"
        style={{ paddingBottom: 'calc(20px + var(--sab, 0px))', animation: 'native-sheet-up .22s ease-out' }}
      >
        {/* Fox peeks over the top edge of the card. */}
        <AnimalFace animal="fox" size={52} className="absolute left-1/2 -translate-x-1/2 -top-9 pointer-events-none" />
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-600" />

        {manual ? (
          <div>
            <h2 className="text-xl font-extrabold text-white text-center">Add it in 3 steps</h2>
            <ol className="mt-4 space-y-3">
              <Step n={1} icon={<Hand className="w-5 h-5" />}>Touch and hold an empty spot on your home screen</Step>
              <Step n={2} icon={<LayoutGrid className="w-5 h-5" />}>Tap <b className="text-white">Widgets</b></Step>
              <Step n={3} icon={<MoveDown className="w-5 h-5" />}>Find <b className="text-white">ChessMed</b> and drag the streak widget onto your screen</Step>
            </ol>
            <button onClick={() => { haptics.light(); close(); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">
              OK
            </button>
          </div>
        ) : (
          <div className="text-center">
            <WidgetPreview streak={streak} />
            <h2 className="mt-4 text-xl font-extrabold text-white">Keep your streak in sight 🔥</h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Add the ChessMed widget to your home screen. It shows your streak and opens the daily puzzle in one tap.
            </p>
            <button onClick={add} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-extrabold">
              Add widget
            </button>
            <button onClick={() => { haptics.light(); close(); }} className="native-press mt-2 w-full py-2.5 rounded-xl text-slate-400 font-semibold">
              Not now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** A small drawn copy of the widget (no screenshot), with the player's real streak. */
function WidgetPreview({ streak }: { streak: number }) {
  return (
    <div
      className="mx-auto w-40 rounded-2xl px-4 py-3 text-left shadow-lg border border-orange-400/30"
      style={{ background: 'linear-gradient(135deg, #FFA21F 0%, #EE4A1B 100%)' }}
      aria-label={`Widget preview: ${streak} day streak`}
    >
      <div className="flex items-center gap-2">
        <span className="text-3xl leading-none" aria-hidden>🔥</span>
        <span className="text-3xl font-extrabold text-white leading-none">{streak}</span>
      </div>
      <p className="mt-1 text-xs font-semibold text-orange-100">day streak</p>
    </div>
  );
}

function Step({ n, icon, children }: { n: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-slate-900/80 border border-slate-800 p-3">
      <span className="shrink-0 w-10 h-10 rounded-xl bg-green-500/10 text-green-400 flex items-center justify-center">{icon}</span>
      <span className="text-sm text-slate-300"><b className="text-slate-100">{n}.</b> {children}</span>
    </li>
  );
}
