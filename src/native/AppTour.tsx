/**
 * App-only first-run tour: small step-by-step boxes that point at parts of the app (Home cards, bottom tabs)
 * and explain what ChessMed is and how XP / streaks / titles work (8 steps; Bunny sits on the card and reads
 * each one out loud - hidden while Animal voices is Off, the text card stays).
 * Shown once on the Home screen (remembered on this phone); "How ChessMed works" in More replays it.
 * Display text only - it does not change any XP rules (numbers come from the existing rules / TITLES list).
 */
import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { registerBackInterceptor } from './backButton';
import { TITLES, TitleBadge } from './titles';
import { speakGuide, stopBotVoice, getVoiceLevel } from './botVoice';
import { useVoicesOn } from './voiceSettings';
import AnimalFace from './AnimalFace';
import AnimalMuteButton from './AnimalMuteButton';

const DONE_KEY = 'cm_app_tour_v1';
export const START_TOUR_EVENT = 'cm:start-tour';

/** Ask the tour to start again (used by Profile -> "How ChessMed works"). */
export function replayAppTour() {
  window.dispatchEvent(new Event(START_TOUR_EVENT));
}

interface Step {
  /** data-tour ids to point at, first one found wins; none found = a box in the middle of the screen. */
  targets?: string[];
  emoji: string;
  title: string;
  body: React.ReactNode;
}

const fmt = (n: number) => n.toLocaleString('en-IN');

function buildSteps(signedIn: boolean): Step[] {
  return [
    {
      emoji: '♟️',
      title: 'Welcome to ChessMed!',
      body: <>Play a little chess every day, earn <b>XP</b>, keep a <b>streak</b> and win chess <b>titles</b> like GM. Here’s a quick tour, it takes 30 seconds.</>,
    },
    {
      targets: ['xp', 'intro'],
      emoji: '⚡',
      title: 'How XP works',
      body: (
        <ul className="space-y-1.5">
          <li>✅ <b>Earn XP</b>: daily quiz (+150 for a right answer), puzzles and winning games.</li>
          <li>🎟️ Some games take a small <b>XP entry fee</b>. It’s always shown before you start.</li>
          <li>🚫 XP can’t be bought. It is only earned by playing.</li>
        </ul>
      ),
    },
    {
      targets: ['streak', 'intro'],
      emoji: '🔥',
      title: 'Keep your daily streak',
      body: (
        <>
          <b>Play anything</b> every day (a puzzle, a game or the quiz) to grow your streak. Bonus XP at:
          <span className="mt-2 grid grid-cols-4 gap-1.5 text-center">
            {[[7, 500], [14, 1200], [21, 2000], [28, 3500]].map(([d, xp]) => (
              <span key={d} className="rounded-lg bg-orange-500/15 border border-orange-500/30 py-1">
                <span className="block text-[11px] text-orange-300">Day {d}</span>
                <span className="block text-xs font-bold text-white">+{fmt(xp)}</span>
              </span>
            ))}
          </span>
        </>
      ),
    },
    {
      targets: ['tab-more'],
      emoji: '🏅',
      title: 'Turn XP into titles',
      body: (
        <>
          In <b>More → Rewards</b>, use your XP to earn a title. It shows before your name everywhere.
          <span className="mt-2 flex flex-wrap gap-1.5">
            {TITLES.map((t) => (
              <span key={t.id} className="flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-200">
                <TitleBadge title={t} /> {fmt(t.xp)}
              </span>
            ))}
          </span>
          <span className="block mt-2 text-xs text-slate-400">Earning a title uses up that much XP.</span>
        </>
      ),
    },
    {
      targets: ['tab-play'],
      emoji: '⚔️',
      title: 'Play',
      body: <>Daily quiz, puzzles, Puzzle Storm and the <b>Arena</b>. Beat each animal bot to unlock the next one and win its badge.</>,
    },
    {
      targets: ['tab-ranks'],
      emoji: '🏆',
      title: 'Climb the ranks',
      body: <>See where you stand. The top XP earner of each day wins the <b>Daily Champion</b> badge.</>,
    },
    {
      targets: ['tab-more'],
      emoji: '👤',
      title: 'More: your profile & settings',
      body: <>Your profile, badges, certificates and settings. You can watch this tour again from here (<b>How ChessMed works</b>).</>,
    },
    {
      targets: signedIn ? ['continue'] : ['signin'],
      emoji: '🚀',
      title: 'You’re ready!',
      body: signedIn
        ? <>Start with today’s tasks here. Tip: add the <b>ChessMed streak widget</b> to your phone’s home screen.</>
        : <>Tap here to sign in or play as a guest and get your <b>3,000 XP</b>.</>,
    },
  ];
}

// Bunny's voice line for each of the 8 steps (src/native/guideVoices.ts).
const stepVoice = (i: number, signedIn: boolean): string | null =>
  ['tour-01', 'tour-02', 'tour-03', 'tour-04', 'tour-05', 'tour-06', 'tour-07', signedIn ? 'tour-08a' : 'tour-08b'][i] ?? null;

type Box = { top: number; left: number; width: number; height: number };

function findTarget(ids?: string[]): HTMLElement | null {
  for (const id of ids || []) {
    const el = document.querySelector<HTMLElement>(`[data-tour="${id}"]`);
    if (el && el.offsetParent !== null) return el;
  }
  return null;
}

export default function AppTour({ signedIn, ready }: { signedIn: boolean; ready: boolean }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [vh, setVh] = useState(() => window.innerHeight);
  const voicesOn = useVoicesOn();

  const steps = buildSteps(signedIn);
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;

  // First launch: start once the Home screen has loaded.
  useEffect(() => {
    if (!ready || open || pathname !== '/') return;
    let done = false;
    try { done = localStorage.getItem(DONE_KEY) === '1'; } catch { /* storage blocked: show it */ }
    if (done) return;
    const t = window.setTimeout(() => { setI(0); setOpen(true); }, 900);
    return () => window.clearTimeout(t);
  }, [ready, pathname, open]);

  // Replay from Profile (it navigates to Home first).
  useEffect(() => {
    const start = () => window.setTimeout(() => { setI(0); setOpen(true); }, 400);
    window.addEventListener(START_TOUR_EVENT, start);
    return () => window.removeEventListener(START_TOUR_EVENT, start);
  }, []);

  const finish = useCallback(() => {
    try { localStorage.setItem(DONE_KEY, '1'); } catch { /* ignore */ }
    stopBotVoice();
    setOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const next = () => { haptics.selection(); if (last) finish(); else setI((x) => x + 1); };
  const back = () => { haptics.selection(); setI((x) => Math.max(0, x - 1)); };

  // Bunny reads each step out loud (a new step stops the line before it).
  useEffect(() => {
    if (!open) return;
    const id = stepVoice(i, signedIn);
    if (id) speakGuide(id); else stopBotVoice();
  }, [open, i, signedIn]);

  // Android back: previous step, or close on the first one.
  useEffect(() => {
    if (!open) return;
    return registerBackInterceptor(() => { if (i > 0) setI(i - 1); else finish(); return true; });
  }, [open, i, finish]);

  // Leaving Home (e.g. a notification opened another screen) closes the tour without marking it done.
  useEffect(() => { if (open && pathname !== '/') { stopBotVoice(); setOpen(false); } }, [pathname, open]);

  // Measure the highlighted element (scrolling it into view first), and keep it measured.
  useLayoutEffect(() => {
    if (!open) return;
    const el = findTarget(step.targets);
    if (!el) { setBox(null); return; }
    const inNav = !!el.closest('.native-nav');
    if (!inNav) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setVh(window.innerHeight);
      setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    const timers = [120, 300, 550].map((ms) => window.setTimeout(measure, ms));
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      timers.forEach(window.clearTimeout);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, i, signedIn]);

  if (!open) return null;

  const PAD = 6;
  const FACE = 150;
  const faceRoom = voicesOn ? FACE - 40 : 0; // Bunny sticks out above the card by this much
  const hole = box && { top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 };
  // The box goes below the highlight when it is in the top half of the screen, otherwise above it.
  const below = !!hole && hole.top + hole.height / 2 < vh / 2;
  const cardPos: React.CSSProperties = !hole
    ? { top: '50%', transform: 'translateY(-50%)' }
    : below
      ? { top: hole.top + hole.height + 14 + faceRoom }
      : { bottom: vh - hole.top + 14 };
  const caretLeft = hole ? Math.min(Math.max(hole.left + hole.width / 2, 36), window.innerWidth - 36) : 0;

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="App tour">
      {/* Dim everything; the highlight is a "hole" made with a big shadow around the target. */}
      {hole ? (
        <div
          className="fixed rounded-2xl border-2 border-amber-400 pointer-events-none transition-all duration-300 ease-out"
          style={{ ...hole, boxShadow: '0 0 0 9999px rgba(2, 6, 15, 0.8)' }}
        />
      ) : (
        <div className="fixed inset-0 bg-[rgba(2,6,15,0.8)]" />
      )}
      {/* Catches taps so the app underneath can't be used during the tour. */}
      <div className="fixed inset-0" />

      {hole && (
        <div
          className="fixed w-3.5 h-3.5 rotate-45 bg-slate-900 border-amber-400/60 transition-all duration-300"
          style={below
            ? { top: hole.top + hole.height + 8, left: caretLeft - 7, borderLeftWidth: 1, borderTopWidth: 1 }
            : { top: hole.top - 22, left: caretLeft - 7, borderRightWidth: 1, borderBottomWidth: 1 }}
        />
      )}

      <div className="fixed left-4 right-4 mx-auto max-w-sm transition-all duration-300 ease-out" style={cardPos}>
        {voicesOn && (
          <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none z-10" style={{ top: -faceRoom }} aria-hidden>
            <AnimalFace animal="bunny" getLevel={getVoiceLevel} size={FACE} />
          </div>
        )}
        <div key={i} className="tour-pop rounded-2xl bg-slate-900 border border-amber-400/60 shadow-2xl shadow-black/60 p-4 text-slate-200" style={voicesOn ? { paddingTop: 44 } : undefined}>
          <div className="flex items-start gap-3">
            <span className="text-3xl leading-none">{step.emoji}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-amber-400">Step {i + 1} of {steps.length}</p>
              <h2 className="text-lg font-extrabold text-white leading-tight">{step.title}</h2>
            </div>
            <AnimalMuteButton small className="-mt-2" />
            <button onClick={finish} aria-label="Skip tour" className="native-press -mr-1 -mt-1 p-1.5 text-slate-500">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-2 text-sm leading-relaxed">{step.body}</div>

          <div className="mt-4 flex items-center gap-2">
            <div className="flex-1 flex gap-1">
              {steps.map((_, k) => (
                <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-5 bg-amber-400' : k < i ? 'w-1.5 bg-amber-400/50' : 'w-1.5 bg-slate-700'}`} />
              ))}
            </div>
            {i === 0
              ? <button onClick={finish} className="native-press px-3 py-2 text-sm font-semibold text-slate-400">Skip</button>
              : <button onClick={back} className="native-press px-3 py-2 text-sm font-semibold text-slate-300">Back</button>}
            <button onClick={next} className="native-press px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-sm font-extrabold">
              {i === 0 ? 'Show me' : last ? 'Let’s play!' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
