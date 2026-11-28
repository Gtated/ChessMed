/**
 * Square Sprint: a board-coordinates trainer (ChessMed's own design, written from scratch).
 * A square name (e.g. "e4") is shown; tap that square on the board. 60-second rounds.
 *
 * Self-contained so both the app and (later) the website can use it: no router, no Firebase, no app imports.
 * The host screen passes the player's personal bests and saves the result in `onRoundEnd`
 * (which may return the XP that was awarded, shown on the results screen).
 *
 * Levels: Easy (labels, White at the bottom) · Normal (no labels) · Hard (no labels; every target picks
 * White or Black at the bottom at random and the board turns round).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';

export type SprintLevel = 'easy' | 'normal' | 'hard';
export type SprintResult = { level: SprintLevel; score: number; attempts: number; accuracy: number; bestStreak: number };
export type SprintSave = { xp: number; note?: string } | void;

export const SPRINT_LEVELS: { id: SprintLevel; label: string; hint: string }[] = [
  { id: 'easy', label: 'Easy', hint: 'Letters and numbers on the board' },
  { id: 'normal', label: 'Normal', hint: 'No labels, White at the bottom' },
  { id: 'hard', label: 'Hard', hint: 'No labels, board turns White / Black' },
];

const ROUND_MS = 60_000;
const FILES = 'abcdefgh';
const LIGHT = '#f0d9b5'; // same square colours as the app's board
const DARK = '#b58863';
const EAGLE_LINES = ['Sharp eyes!', 'Eagle vision!', 'Nice spotting!', 'You see the whole board!'];

const sqName = (f: number, r: number) => `${FILES[f]}${r + 1}`; // f, r = 0..7
const randomSquare = (not?: string) => {
  let s: string;
  do s = sqName(Math.floor(Math.random() * 8), Math.floor(Math.random() * 8)); while (s === not);
  return s;
};

// ---- Little sounds (Web Audio, no files) ----
let actx: AudioContext | null = null;
function tone(freq: number, dur: number, vol = 0.18, type: OscillatorType = 'sine', delay = 0) {
  try {
    if (!actx) actx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    const t = actx.currentTime + delay;
    const o = actx.createOscillator(); const g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* audio not available */ }
}
const SOUNDS = {
  right: () => { tone(880, 0.08, 0.16); tone(1175, 0.12, 0.14, 'sine', 0.05); },
  wrong: () => tone(150, 0.22, 0.2, 'sawtooth'),
  tick: () => tone(660, 0.12, 0.16),
  go: () => tone(990, 0.25, 0.2),
  end: () => { tone(784, 0.15, 0.16); tone(988, 0.15, 0.16, 'sine', 0.12); tone(1319, 0.35, 0.16, 'sine', 0.24); },
};

type Haptic = 'light' | 'error' | 'success' | 'selection';
type Phase = 'start' | 'countdown' | 'playing' | 'results';

/** Moments the host can react to (e.g. the app's Eagle voice). eagleIndex = which EAGLE_LINES line is shown. */
export type SprintEvent =
  | { type: 'countdown'; level: SprintLevel }
  | { type: 'results'; level: SprintLevel; newBest: boolean; eagleIndex: number };

export default function SquareSprint({
  bests, soundOn, onToggleSound, haptic, onRoundEnd, onBack, xpNote, onEvent, eagleLines,
}: {
  /** Optional: the 4 Eagle results lines (e.g. in the language the app's voices speak). */
  eagleLines?: string[];
  /** Optional: told when the countdown starts and when the results show. */
  onEvent?: (e: SprintEvent) => void;
  /** Personal best score per level. */
  bests: Partial<Record<SprintLevel, number>>;
  soundOn: boolean;
  onToggleSound?: () => void;
  haptic?: (kind: Haptic) => void;
  /** Save the round (personal best, XP...). Return the XP awarded to show it on the results screen. */
  onRoundEnd?: (r: SprintResult) => Promise<SprintSave> | SprintSave;
  onBack: () => void;
  /** Small line on the start screen, e.g. "XP rounds left today: 3 of 5". */
  xpNote?: string;
}) {
  const [phase, setPhase] = useState<Phase>('start');
  const [level, setLevel] = useState<SprintLevel>('easy');
  const [count, setCount] = useState(3);
  const [target, setTarget] = useState('e4');
  const [flipped, setFlipped] = useState(false); // Black at the bottom
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [msLeft, setMsLeft] = useState(ROUND_MS);
  const [flash, setFlash] = useState<{ sq: string; ok: boolean; key: number } | null>(null);
  const [reveal, setReveal] = useState<string | null>(null);
  const [result, setResult] = useState<SprintResult | null>(null);
  const [saved, setSaved] = useState<{ xp: number; note?: string } | null | 'saving'>(null);
  const [prevBest, setPrevBest] = useState(0);
  const lines = eagleLines && eagleLines.length === EAGLE_LINES.length ? eagleLines : EAGLE_LINES;
  const [eagleLine, setEagleLine] = useState(lines[0]);

  const endAt = useRef(0);
  const live = useRef({ score: 0, attempts: 0, bestStreak: 0 });
  const timers = useRef<number[]>([]);
  const sound = useCallback((k: keyof typeof SOUNDS) => { if (soundOn) SOUNDS[k](); }, [soundOn]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const nextTarget = useCallback((prev?: string) => {
    setTarget(randomSquare(prev));
    if (level === 'hard') setFlipped(Math.random() < 0.5);
  }, [level]);

  // ---- Start / countdown ----
  const start = () => {
    haptic?.('light');
    setScore(0); setAttempts(0); setStreak(0); setBestStreak(0); setFlash(null); setReveal(null);
    live.current = { score: 0, attempts: 0, bestStreak: 0 };
    setFlipped(false); setResult(null); setSaved(null);
    setPrevBest(bests[level] || 0);
    setCount(3); setPhase('countdown'); sound('tick');
    onEvent?.({ type: 'countdown', level });
  };
  useEffect(() => {
    if (phase !== 'countdown') return;
    const t = window.setTimeout(() => {
      if (count > 1) { setCount(count - 1); sound('tick'); haptic?.('selection'); return; }
      sound('go'); haptic?.('light');
      setTarget(randomSquare());
      setFlipped(level === 'hard' ? Math.random() < 0.5 : false);
      endAt.current = Date.now() + ROUND_MS;
      setMsLeft(ROUND_MS);
      setPhase('playing');
    }, 750);
    return () => window.clearTimeout(t);
  }, [phase, count]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Clock ----
  useEffect(() => {
    if (phase !== 'playing') return;
    const t = window.setInterval(() => {
      const left = Math.max(0, endAt.current - Date.now());
      setMsLeft(left);
      if (left <= 0) finish();
    }, 100);
    return () => window.clearInterval(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    setPhase('results');
    sound('end'); haptic?.('success');
    const { score: s, attempts: a, bestStreak: b } = live.current;
    const r: SprintResult = { level, score: s, attempts: a, accuracy: a ? Math.round((s / a) * 100) : 0, bestStreak: b };
    setResult(r);
    const eagleIndex = Math.floor(Math.random() * lines.length);
    setEagleLine(lines[eagleIndex]);
    onEvent?.({ type: 'results', level, newBest: s > prevBest && s > 0, eagleIndex }); // same test as the "New personal best!" label
    if (onRoundEnd) {
      setSaved('saving');
      Promise.resolve(onRoundEnd(r)).then((x) => setSaved(x || null), () => setSaved({ xp: 0, note: 'Could not save this round.' }));
    }
  };

  // ---- Taps ----
  const tap = (sq: string) => {
    if (phase !== 'playing') return;
    live.current.attempts += 1;
    setAttempts(live.current.attempts);
    if (sq === target) {
      live.current.score += 1;
      setScore(live.current.score);
      setStreak((s) => {
        const n = s + 1;
        if (n > live.current.bestStreak) { live.current.bestStreak = n; setBestStreak(n); }
        return n;
      });
      setFlash({ sq, ok: true, key: Date.now() });
      sound('right'); haptic?.('light');
      nextTarget(target);
    } else {
      setStreak(0);
      setFlash({ sq, ok: false, key: Date.now() });
      setReveal(target);
      sound('wrong'); haptic?.('error');
      later(() => setReveal((r) => (r === target ? null : r)), 400);
    }
  };

  const secs = Math.ceil(msLeft / 1000);
  const labels = level === 'easy';

  // ---- Board ----
  const board = (
    <div className="relative mx-auto w-full" style={{ maxWidth: 'min(92vw, 56vh, 440px)' }}>
      <div
        className="grid grid-cols-8 aspect-square w-full rounded-lg overflow-hidden shadow-lg shadow-black/40 select-none"
        style={{ transform: `rotate(${flipped ? 180 : 0}deg)`, transition: 'transform 320ms ease', touchAction: 'manipulation' }}
      >
        {Array.from({ length: 64 }, (_, i) => {
          const r = 7 - Math.floor(i / 8); // rank index, 8th rank at the top
          const f = i % 8;
          const sq = sqName(f, r);
          const light = (f + r) % 2 === 1;
          const isFlash = flash?.sq === sq;
          const isReveal = reveal === sq;
          return (
            <button
              key={sq}
              type="button"
              aria-label={sq}
              onPointerDown={(e) => { e.preventDefault(); tap(sq); }}
              className="relative aspect-square outline-none"
              style={{ background: light ? LIGHT : DARK }}
            >
              {isFlash && (
                <span key={flash!.key} className={`absolute inset-0 ${flash!.ok ? 'ss-flash-ok' : 'ss-flash-bad'}`} />
              )}
              {isReveal && <span className="absolute inset-[8%] rounded-md border-4 border-emerald-500 ss-pulse" />}
              {labels && f === 0 && (
                <span className="absolute top-0.5 left-1 text-[11px] font-bold leading-none" style={{ color: light ? DARK : LIGHT }}>{r + 1}</span>
              )}
              {labels && r === 0 && (
                <span className="absolute bottom-0.5 right-1 text-[11px] font-bold leading-none" style={{ color: light ? DARK : LIGHT }}>{FILES[f]}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="px-4 pb-8">
      <style>{`
        @keyframes ss-ok { from { background: rgba(34,197,94,.85); } to { background: rgba(34,197,94,0); } }
        @keyframes ss-bad { 0% { background: rgba(239,68,68,.85); transform: translateX(0); } 20% { transform: translateX(-4px); }
          40% { transform: translateX(4px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); }
          100% { background: rgba(239,68,68,0); transform: translateX(0); } }
        @keyframes ss-pulse { from { opacity: 1; } to { opacity: .35; } }
        @keyframes ss-pop { from { transform: scale(.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .ss-flash-ok { animation: ss-ok 450ms ease-out forwards; }
        .ss-flash-bad { animation: ss-bad 400ms ease-out forwards; }
        .ss-pulse { animation: ss-pulse 400ms ease-in-out infinite alternate; }
        .ss-pop { animation: ss-pop 260ms ease-out; }
      `}</style>

      {phase === 'start' && (
        <div className="space-y-4">
          <div className="rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
            <div className="flex items-center gap-3">
              <span className="text-4xl" aria-hidden>🦅</span>
              <div>
                <p className="text-lg font-bold text-white">Find the square, fast!</p>
                <p className="text-sm text-slate-400">I'll call a square like <b className="text-white">e4</b>. Tap it on the board. 60 seconds!</p>
              </div>
            </div>
          </div>
          <div className="space-y-2" role="radiogroup" aria-label="Level">
            {SPRINT_LEVELS.map((l) => (
              <button key={l.id} role="radio" aria-checked={level === l.id}
                onClick={() => { haptic?.('selection'); setLevel(l.id); }}
                className={`w-full flex items-center gap-3 rounded-2xl px-4 py-3.5 border-2 text-left transition-colors ${level === l.id ? 'border-amber-400 bg-amber-400/10' : 'border-slate-800 bg-slate-900/80'}`}>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-white">{l.label}</span>
                  <span className="block text-xs text-slate-400">{l.hint}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[10px] uppercase tracking-wide text-slate-500">Best</span>
                  <span className="block font-extrabold text-amber-300">{bests[l.id] || 0}</span>
                </span>
              </button>
            ))}
          </div>
          {xpNote && <p className="text-center text-xs text-slate-400">{xpNote}</p>}
          <button onClick={start} className="w-full py-4 rounded-2xl bg-green-500 text-slate-950 text-lg font-extrabold active:scale-[.98] transition-transform">
            Play
          </button>
          {onToggleSound && (
            <button onClick={onToggleSound} className="w-full py-2 text-sm text-slate-400">
              Sound: <b className="text-slate-200">{soundOn ? 'On' : 'Off'}</b>
            </button>
          )}
        </div>
      )}

      {phase === 'countdown' && (
        <div className="flex flex-col items-center justify-center" style={{ minHeight: '60vh' }}>
          <p className="text-slate-400 font-semibold">Get ready…</p>
          <p key={count} className="ss-pop mt-2 text-8xl font-black text-amber-300">{count}</p>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm font-bold">
            <span className="px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-white">✅ {score}</span>
            <span className={`px-3 py-1.5 rounded-full border ${secs <= 10 ? 'bg-rose-500/15 border-rose-500/40 text-rose-200' : 'bg-slate-900 border-slate-800 text-white'}`}>⏱ {secs}s</span>
            <span className="px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-white">🔥 {streak}</span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full bg-amber-400" style={{ width: `${(msLeft / ROUND_MS) * 100}%`, transition: 'width 100ms linear' }} />
          </div>
          <div className="text-center">
            <p key={target} className="ss-pop text-6xl font-black tracking-tight text-white leading-none">{target}</p>
            {level === 'hard' && (
              <p className="mt-1.5 text-xs font-bold text-slate-300">Playing as <span className={flipped ? 'text-slate-100' : 'text-amber-200'}>{flipped ? '⚫ Black' : '⚪ White'}</span></p>
            )}
          </div>
          {board}
        </div>
      )}

      {phase === 'results' && result && (
        <div className="space-y-4 text-center">
          <div className="rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
            <p className="text-5xl" aria-hidden>🦅</p>
            <p className="mt-1 text-xl font-extrabold text-white">“{eagleLine}”</p>
            {result.score > prevBest && result.score > 0 && (
              <p className="ss-pop mt-2 inline-block px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-sm font-black">🏆 New personal best!</p>
            )}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[['Score', String(result.score)], ['Accuracy', `${result.accuracy}%`], ['Best in a row', String(result.bestStreak)]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-950/60 border border-slate-800 p-2.5">
                  <p className="text-[11px] text-slate-400">{k}</p>
                  <p className="text-2xl font-extrabold text-white">{v}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-slate-300">
              {saved === 'saving' ? 'Saving…'
                : saved ? <>{saved.xp > 0 ? <b className="text-emerald-300">+{saved.xp} XP</b> : null}{saved.xp > 0 && saved.note ? ' · ' : ''}{saved.note}</>
                : null}
            </p>
          </div>
          <button onClick={start} className="w-full py-4 rounded-2xl bg-green-500 text-slate-950 text-lg font-extrabold active:scale-[.98] transition-transform">Play again</button>
          <button onClick={() => { haptic?.('light'); setPhase('start'); }} className="w-full py-3 rounded-2xl border border-slate-700 text-slate-200 font-semibold">Change level</button>
          <button onClick={onBack} className="w-full py-2 text-slate-400 font-semibold">Back</button>
        </div>
      )}
    </div>
  );
}
