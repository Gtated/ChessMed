/**
 * App-only: ChessMed's welcome chime, played once when the app is opened (cold start), as the splash fades.
 * An original, soft ~1.8 s rising bell arpeggio made with the Web Audio API - no audio file, no npm package.
 * It plays on the phone's MEDIA volume. Players can turn it off in Profile > Settings ("Welcome sound").
 */
export const STARTUP_SOUND_OFF_KEY = 'chessmed_startup_sound_off';

export function startupSoundOn(): boolean {
  try { return localStorage.getItem(STARTUP_SOUND_OFF_KEY) !== '1'; } catch { return true; }
}

export function setStartupSound(on: boolean): void {
  try { localStorage.setItem(STARTUP_SOUND_OFF_KEY, on ? '0' : '1'); } catch { /* ignore */ }
}

/** One soft bell note: a sine plus a quiet octave overtone, quick attack, long gentle fade. */
function bell(ctx: AudioContext, out: AudioNode, freq: number, at: number, len: number, vol: number) {
  for (const [mult, gainMul] of [[1, 1], [2, 0.18], [3, 0.05]] as const) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * mult;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol * gainMul, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len / mult);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + len + 0.05);
  }
}

/** Plays the welcome chime (does nothing if turned off or if audio isn't available). */
export async function playStartupSound(force = false): Promise<void> {
  if (!force && !startupSoundOn()) return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});

    // Master volume + a light echo so it sounds warm, not beepy.
    const master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.18;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.25;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    master.connect(delay); delay.connect(feedback).connect(delay); delay.connect(wet).connect(ctx.destination);

    // Rising major arpeggio (D5 F#5 A5) landing on a bright D6 + A5 chord.
    const t = ctx.currentTime + 0.05;
    bell(ctx, master, 587.33, t, 1.0, 0.7);
    bell(ctx, master, 739.99, t + 0.12, 1.0, 0.7);
    bell(ctx, master, 880.0, t + 0.24, 1.1, 0.75);
    bell(ctx, master, 1174.66, t + 0.42, 1.6, 0.8);
    bell(ctx, master, 880.0, t + 0.42, 1.6, 0.35);

    window.setTimeout(() => { ctx.close().catch(() => {}); }, 2600);
  } catch {
    /* sound is a nice-to-have; never break app start */
  }
}
