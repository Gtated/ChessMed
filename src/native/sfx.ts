/**
 * App-only sound effects for the Learn lessons (files in public/audio/sfx/, made with ElevenLabs).
 *  - playSfx(name) resolves when the sound ends, so callers can play Lion's line AFTER it (never on top).
 *  - One at a time: a new sound stops the one playing. stopSfx() stops it at once.
 *  - Missing / failing file: a small Web Audio tone instead; the promise still resolves.
 *  - Safety cap: never waits longer than the sound's length + 300 ms (4 s at most).
 *  - Off in More -> Settings -> Sound effects (cm_sfx_on): plays nothing and resolves at once.
 */
import { sfxOn } from './voiceSettings';

export type SfxName = 'correct' | 'wrong' | 'star' | 'complete';
const NAMES: SfxName[] = ['correct', 'wrong', 'star', 'complete'];
const VOLUME = 0.8; // a little below the voices, so Lion stays clear
const MAX_WAIT = 4000;

const els: Partial<Record<SfxName, HTMLAudioElement>> = {};
let current: { el: HTMLAudioElement | null; finish: () => void } | null = null;

/** Loads the four sounds once, so they start instantly. Safe to call many times. */
export function preloadSfx(): void {
  for (const n of NAMES) {
    if (els[n]) continue;
    try {
      const a = new Audio(`/audio/sfx/${n}.mp3`);
      a.preload = 'auto';
      a.volume = VOLUME;
      a.load();
      els[n] = a;
    } catch { /* no audio support: tones are used */ }
  }
}

// ---- Fallback tones (same sounds LessonScreen used before) ----
let ctx: AudioContext | null = null;
function tone(freq: number, dur = 0.12, vol = 0.08, at = 0) {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    const t = ctx.currentTime + at;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur);
  } catch { /* audio blocked */ }
}
/** Plays the tone version; returns how long it lasts (ms). */
function fallback(name: SfxName): number {
  switch (name) {
    case 'correct': tone(660, 0.1); tone(880, 0.18, 0.08, 0.09); return 300;
    case 'wrong': tone(180, 0.18, 0.05); return 200;
    case 'star': tone(1320, 0.08, 0.06); return 120;
    case 'complete': [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.35 : 0.14, 0.08, i * 0.12)); return 750;
  }
}

/** Stops the sound effect playing now (if any). */
export function stopSfx(): void {
  const c = current;
  current = null;
  if (!c) return;
  try { if (c.el) { c.el.pause(); c.el.currentTime = 0; } } catch { /* ignore */ }
  c.finish();
}

export function playSfx(name: SfxName): Promise<void> {
  stopSfx();
  if (!sfxOn()) return Promise.resolve();
  preloadSfx();
  const el = els[name] || null;

  return new Promise<void>((resolve) => {
    let settled = false;
    let cap: number | undefined;
    const me = {
      el,
      finish: () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(cap);
        if (el) { el.onended = null; el.onerror = null; }
        if (current === me) current = null;
        resolve();
      },
    };
    current = me;
    const armCap = (ms: number) => { window.clearTimeout(cap); cap = window.setTimeout(me.finish, Math.min(MAX_WAIT, ms)); };
    const useTone = () => {
      if (settled || current !== me) return;
      me.el = null;
      armCap(fallback(name));
    };

    if (!el) { useTone(); return; }
    armCap(MAX_WAIT);
    el.onended = me.finish;
    el.onerror = useTone;
    try {
      el.currentTime = 0;
      el.volume = VOLUME;
      const p = el.play();
      const capFromLength = () => { if (isFinite(el.duration) && el.duration > 0) armCap(el.duration * 1000 + 300); };
      if (p && typeof p.then === 'function') p.then(capFromLength, useTone); else capFromLength();
    } catch { useTone(); }
  });
}

/**
 * Plays a short sound ON TOP of the one playing now (it does not stop it), e.g. the lesson-end stars while the
 * fanfare is still going. Fire and forget; same on/off setting and tone fallback as playSfx.
 */
export function playSfxOver(name: SfxName): void {
  if (!sfxOn()) return;
  preloadSfx();
  const src = els[name];
  if (!src) { fallback(name); return; }
  try {
    const a = src.cloneNode(true) as HTMLAudioElement;
    a.volume = VOLUME;
    const p = a.play();
    if (p && typeof p.then === 'function') p.catch(() => fallback(name));
  } catch { fallback(name); }
}
