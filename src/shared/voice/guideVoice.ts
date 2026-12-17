/**
 * The one voice player (app and website) for everything the animals say (guide lines AND Arena reactions).
 *  - One shared <audio> element, wired to a Web Audio AnalyserNode so getVoiceLevel() can move the
 *    animals' mouths (AnimalFace.tsx). No Web Audio = the sound still plays and the mouth flaps gently.
 *  - Guide lines (walkthroughs, game intros, src/shared/voice/guideVoices.ts): playGuide(id, { once }).
 *    Hindi clip hi/guide/<id>.mp3 when the animals speak Hindi (and it was recorded), otherwise the
 *    English clip /audio/guide/<id>.mp3. No clip = nothing plays (no phone speech for guides).
 *  - Hindi (and every non-English language) clips come from platform().packClipUrl (src/shared/platform.ts):
 *    in the app the downloaded voice pack (src/native/voicePacks.ts), on the website /audio/<lang>/...
 *    App pack not downloaded = the Hindi bubble / caption shows with no voice; never an English clip under Hindi text.
 *  - Only one voice at a time: a new line stops the one before it (stopAllVoices).
 *  - Animal voices Off (voiceSettings.ts) = nothing plays, no bubble, no face; muting cuts a line off at once.
 */
import { useEffect, useState } from 'react';
import type { BotAnimal } from './animalVoices';
import GUIDE_CLIP_LIST from './guideClips.json';
import HINDI_CLIP_LIST from './hindiClips.json';
import LESSON_CLIP_LIST from './lessonClips.json';
import HINDI_LESSON_CLIP_LIST from './hindiLessonClips.json';
import { HINDI_LESSON_LINES as LESSON_HI } from '../learn/hindiLessons';
import { HINDI_PRACTICE_LINES } from '../learn/practiceData';
import { GUIDE_LINE_BY_ID } from './guideVoices';
import { HINDI_GUIDE_LINES } from './hindiVoices';
import { voiceLang, voicesOn, VOICE_SETTINGS_EVENT } from './voiceSettings';
import { platform } from '../platform';

/** A Hindi clip ('guide/x.mp3'): app = the downloaded pack, or null when it isn't on the phone; website = /audio/hi/. */
const hiClip = (path: string): string | null => platform().packClipUrl('hi', path);

export const HI_CLIPS = new Set<string>(HINDI_CLIP_LIST as string[]);
const GUIDE_CLIPS = new Set<string>(GUIDE_CLIP_LIST as string[]);

// ---- Shared audio element + level meter ---------------------------------------------------------
let el: HTMLAudioElement | null = null;
let gen = 0; // bumps on every new clip / stop, so old waiters know they were cut off
const checkers = new Set<() => void>();
const notify = () => [...checkers].forEach((f) => f());

function audioEl(): HTMLAudioElement {
  if (!el) {
    el = new Audio();
    el.preload = 'auto';
    ['ended', 'pause', 'error', 'emptied'].forEach((ev) => el!.addEventListener(ev, notify));
  }
  return el;
}

type AC = typeof AudioContext;
let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let buf: Float32Array<ArrayBuffer> | null = null;
let noWebAudio = false;

/** Creates / resumes the AudioContext, and connects the audio element once the context really runs. */
async function ensureAnalyser(a: HTMLAudioElement): Promise<void> {
  if (noWebAudio) return;
  try {
    if (!ctx) {
      const Ctor: AC | undefined = window.AudioContext || (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;
      if (!Ctor) { noWebAudio = true; return; }
      ctx = new Ctor();
    }
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
    // Only connect while the context runs: a connected element plays through Web Audio only.
    if (!analyser && ctx.state === 'running') {
      const src = ctx.createMediaElementSource(a);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      buf = new Float32Array(analyser.fftSize);
    }
  } catch (e) {
    console.warn('[voice] no Web Audio, mouths flap without the meter', e);
    noWebAudio = true;
  }
}

// Back from the background: wake the context again (otherwise the next clip could be silent).
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); });
}

/** True while a clip is playing. */
export const voicePlaying = (): boolean => !!el && !el.paused && !el.ended;

/** How loud the animal voice is right now, 0..1 (0 when nothing plays). Drives AnimalFace's mouth. */
export function getVoiceLevel(): number {
  if (!voicePlaying()) return 0;
  if (analyser && buf && ctx?.state === 'running') {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let k = 0; k < buf.length; k++) sum += buf[k] * buf[k];
    const rms = Math.sqrt(sum / buf.length);
    return Math.min(1, Math.max(0, (rms - 0.015) * 5.5));
  }
  return 0.35 + 0.35 * Math.sin(performance.now() / 70);
}

/** Where the clip is (seconds), for the bubble's word highlight. */
export const voiceProgress = (): { t: number; d: number } =>
  el && isFinite(el.duration) ? { t: el.currentTime, d: el.duration } : { t: 0, d: 0 };

/** Plays a clip on the shared element. Resolves true once it is really playing, false if it can't play. */
export async function playVoiceClip(url: string): Promise<boolean> {
  const a = audioEl();
  const my = ++gen;
  try { a.pause(); } catch { /* ignore */ }
  notify();
  await ensureAnalyser(a);
  if (my !== gen) return false; // something newer started meanwhile
  a.src = url;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (ok: boolean) => { if (!settled) { settled = true; a.removeEventListener('error', onErr); resolve(ok); } };
    const onErr = () => done(false);
    a.addEventListener('error', onErr);
    a.play().then(() => done(my === gen), () => done(false));
    window.setTimeout(() => done(my === gen && !a.error && !a.paused), 2500); // never wait longer than this
  });
}

/** Resolves when the clip that is playing now ends, is stopped, or is replaced. */
export function waitVoiceEnd(): Promise<void> {
  const my = gen;
  return new Promise<void>((resolve) => {
    const check = () => {
      if (my !== gen || !el || el.paused || el.ended || el.error) { checkers.delete(check); resolve(); }
    };
    checkers.add(check);
    check();
  });
}

// Other things that talk (the phone's text-to-speech in botVoice.ts) register here, so one stop stops all.
const stoppers = new Set<() => void>();
export const onVoiceStop = (f: () => void) => { stoppers.add(f); };

/** Stops whatever an animal is saying right now (clip, phone speech, bubble). */
export function stopAllVoices(): void {
  gen++;
  if (el) { try { el.pause(); } catch { /* ignore */ } }
  notify();
  stoppers.forEach((f) => f());
  setSubtitle(null);
}

// Muting (any switch or mute button) cuts the voice off at once.
if (typeof window !== 'undefined') {
  window.addEventListener(VOICE_SETTINGS_EVENT, () => { if (!voicesOn()) stopAllVoices(); });
}

// ---- Speech bubble state (GuideSubtitle.tsx) --------------------------------------------------------
export type GuideSubtitleLine = { animal: BotAnimal; text: string; id: string } | null;
let subtitle: GuideSubtitleLine = null;
const subtitleListeners = new Set<(s: GuideSubtitleLine) => void>();
function setSubtitle(s: GuideSubtitleLine) {
  if (s === subtitle) return;
  subtitle = s;
  subtitleListeners.forEach((f) => f(s));
}
/** The guide line playing right now (for the speech bubble / the tour's Bunny), or null. */
export function useGuideSubtitle(): GuideSubtitleLine {
  const [s, set] = useState(subtitle);
  useEffect(() => { subtitleListeners.add(set); set(subtitle); return () => { subtitleListeners.delete(set); }; }, []);
  return s;
}

// ---- Guide lines ------------------------------------------------------------------------------
const PLAYED_KEY = 'cm_guide_played';
const readPlayed = (): string[] => { try { return JSON.parse(localStorage.getItem(PLAYED_KEY) || '[]'); } catch { return []; } };

/** True once this guide line has been played on this phone (for "first time" lines). */
export const guideHeard = (id: string): boolean => readPlayed().includes(id);

/** A guide line's text in the language the animals speak (Hindi when chosen and recorded). */
export function guideText(id: string): string {
  // Hindi text when its Hindi clip plays, or when the line has no clip at all yet (nothing plays, so the text
  // can't disagree with an English clip).
  if (voiceLang() === 'hi' && HINDI_GUIDE_LINES[id] && (HI_CLIPS.has(`guide/${id}`) || !GUIDE_CLIPS.has(id))) return HINDI_GUIDE_LINES[id];
  return GUIDE_LINE_BY_ID[id]?.text || '';
}

/**
 * Says one guide line in its animal's voice, with the speech bubble. Stops any line still playing.
 * once: only the first time on this phone. Muted = nothing happens (and the line is NOT marked as played).
 * Resolves when the line has finished: true if it ended by itself (or there was nothing to play), false if
 * another line or a stop cut it off - so callers can play lines one after another.
 */
export async function playGuide(id: string, opts: { once?: boolean } = {}): Promise<boolean> {
  const line = GUIDE_LINE_BY_ID[id];
  if (!line || !voicesOn()) return true;
  if (opts.once) {
    const played = readPlayed();
    if (played.includes(id)) return true;
    try { localStorage.setItem(PLAYED_KEY, JSON.stringify([...played, id].slice(-300))); } catch { /* ignore */ }
  }
  const hi = voiceLang() === 'hi' && HI_CLIPS.has(`guide/${id}`) && HINDI_GUIDE_LINES[id];
  const url = hi ? hiClip(`guide/${id}.mp3`) : GUIDE_CLIPS.has(id) ? `/audio/guide/${id}.mp3` : null;
  if (!url) {
    if (!hi) return true;
    // Hindi voices not downloaded yet: the Hindi bubble only, for a reading time.
    stopAllVoices();
    return showTextOnly({ animal: line.animal, text: hi, id });
  }
  stopAllVoices();
  const my = gen;
  if (!(await playVoiceClip(url))) {
    if (my + 1 === gen) console.warn('[voice] guide clip could not play:', id);
    return gen === my + 1; // failed by itself: let a sequence go on
  }
  const mine = gen;
  setSubtitle({ animal: line.animal, text: hi || line.text, id });
  await waitVoiceEnd();
  const natural = mine === gen && !!el?.ended;
  if (mine === gen) setSubtitle(null);
  return natural;
}

// ---- Learn lessons (LessonScreen.tsx, lessonData.ts) ------------------------------------------------
const LESSON_CLIPS = new Set<string>(LESSON_CLIP_LIST as string[]);
const HI_LESSON_CLIPS = new Set<string>(HINDI_LESSON_CLIP_LIST as string[]);
/** Hindi text of every lesson line: the lessons' own (hindiLessons.ts) and the practice lines (practiceData.ts). */
const HINDI_LESSON_LINES: Record<string, string> = { ...LESSON_HI, ...HINDI_PRACTICE_LINES };

/**
 * The text of a lesson line in the voice language: the Hindi line when Hindi is chosen and that line has a recorded
 * Hindi clip (same rule as playLessonLine), otherwise the English text. So the bubble and the voice always agree.
 */
export function lessonText(id: string, english: string): string {
  if (voiceLang() === 'hi' && HI_LESSON_CLIPS.has(id) && HINDI_LESSON_LINES[id]) return HINDI_LESSON_LINES[id];
  return english;
}

/**
 * Says one lesson line (clip /audio/lessons/<id>.mp3) on the shared player, with the speech bubble.
 * The bubble's id is "lesson:<id>": the lesson screen shows it beside the animal (GuideSubtitle skips it).
 * Muted = nothing plays, no bubble, resolves true at once. No clip recorded yet = bubble only, for about
 * 60 ms per character (at least 2.5 s). Hindi: when the animals speak Hindi and the id has a Hindi line
 * (hindiLessons.ts) AND a recorded clip (hindiLessonClips.json), plays /audio/hi/lessons/<id>.mp3 with the
 * Hindi text in the bubble; otherwise the English clip and text.
 * Resolves true when the line finished by itself, false when a stop or another line cut it off.
 */
export async function playLessonLine(id: string, animal: BotAnimal, text: string): Promise<boolean> {
  if (!voicesOn()) return true;
  stopAllVoices();
  const my = gen;
  const hi = voiceLang() === 'hi' && HI_LESSON_CLIPS.has(id) ? HINDI_LESSON_LINES[id] : undefined;
  const line = { animal, text: hi || text, id: `lesson:${id}` };
  // Hindi: the pack's clip, or none (text only) when the pack isn't downloaded.
  const url = hi ? hiClip(`lessons/${id}.mp3`) : LESSON_CLIPS.has(id) ? `/audio/lessons/${id}.mp3` : null;
  if (url) {
    if (await playVoiceClip(url)) {
      const mine = gen;
      setSubtitle(line);
      await waitVoiceEnd();
      const natural = mine === gen && !!el?.ended;
      if (mine === gen) setSubtitle(null);
      return natural;
    }
    if (gen !== my + 1) return false; // something newer started
    console.warn('[voice] lesson clip could not play:', id);
  }
  return showTextOnly(line);
}

/** Text only: keeps the bubble up for a reading time (60 ms a character, at least 2.5 s) unless something stops it. */
async function showTextOnly(line: { animal: BotAnimal; text: string; id: string }): Promise<boolean> {
  const mine = gen;
  setSubtitle(line);
  const ms = Math.max(2500, line.text.length * 60);
  const t0 = Date.now();
  await new Promise<void>((resolve) => {
    const iv = window.setInterval(() => { if (gen !== mine || Date.now() - t0 >= ms) { window.clearInterval(iv); resolve(); } }, 100);
  });
  if (gen !== mine) return false;
  setSubtitle(null);
  return true;
}

// ---- Story films (StoryFilm.tsx, storyFilms.ts) ---------------------------------------------------------
/** The language a story film is told in: Hindi when the animals speak Hindi and EVERY covered clip has a Hindi
 *  recording (same rule as playLessonLine), otherwise English. Captions and cues follow it. */
export function storyLang(ids: string[]): 'en' | 'hi' {
  return voiceLang() === 'hi' && ids.every((id) => HI_LESSON_CLIPS.has(id) && HINDI_LESSON_LINES[id]) ? 'hi' : 'en';
}

/** True when every covered clip exists in that language (Hindi: and is downloaded in the voice pack). */
export function storyClipsExist(ids: string[], lang: 'en' | 'hi'): boolean {
  return ids.every((id) => (lang === 'hi' ? HI_LESSON_CLIPS.has(id) && !!hiClip(`lessons/${id}.mp3`) : LESSON_CLIPS.has(id)));
}

/**
 * Plays one lesson clip for a story film on the shared player (the teacher's mouth moves with it), WITHOUT the speech
 * bubble (the film screen shows its own caption). Resolves to the audio element while it is playing, or null when
 * voices are off or it can't play. mine() turns false once anything else stops or replaces it (mute, back, a new line).
 */
export async function playStoryClip(id: string, lang: 'en' | 'hi'): Promise<{ audio: HTMLAudioElement; mine: () => boolean } | null> {
  if (!voicesOn()) return null;
  stopAllVoices();
  const url = lang === 'hi' ? hiClip(`lessons/${id}.mp3`) : `/audio/lessons/${id}.mp3`;
  if (!url || !(await playVoiceClip(url))) return null;
  const my = gen;
  return { audio: audioEl(), mine: () => gen === my };
}

/** Says several guide lines one after another (stops if something else starts talking). */
export async function playGuides(ids: string[], opts: { once?: boolean } = {}): Promise<void> {
  for (let k = 0; k < ids.length; k++) {
    if (!(await playGuide(ids[k], opts))) return;
    if (k < ids.length - 1) await new Promise((r) => setTimeout(r, 350));
  }
}

/**
 * Screen intro: says guide line(s) the first time this screen opens on this phone (after a short pause so the
 * screen appears first). Leaving the screen stops it. Pass enabled=false to wait (e.g. until loaded).
 */
export function useGuideIntro(id: string | string[], enabled = true, delayMs = 700): void {
  const key = Array.isArray(id) ? id.join(',') : id;
  useEffect(() => {
    const ids = key.split(',').filter((x) => !guideHeard(x));
    if (!enabled || ids.length === 0) return;
    const t = window.setTimeout(() => { playGuides(ids, { once: true }); }, delayMs);
    return () => window.clearTimeout(t);
  }, [key, enabled, delayMs]);
  useEffect(() => () => stopAllVoices(), []);
}

/** "Hear it again": replays lines even if they were played before. */
export function replayGuide(ids: string | string[]): void {
  playGuides(Array.isArray(ids) ? ids : [ids]);
}
