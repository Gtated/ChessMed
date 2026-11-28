/**
 * App-only: makes the Arena animals talk, and plays the guide lines (walkthroughs, game intros: speakGuide).
 *  1. The animal's ElevenLabs clip at /audio/bots/<animal>/<event>-<index>.mp3 is played
 *     (made by scripts/generate-bot-voices.mjs, shipped inside the app).
 *  2. Only if that clip is missing, the phone's text-to-speech says the line (@capacitor-community/text-to-speech)
 *     with the animal's ttsPitch/ttsRate from animalVoices.ts, in Indian English (en-IN), US English as fallback.
 * Only one line plays at a time: a new line always stops the one before it.
 * Voices on/off and the voice language (English / Hindi) come from voiceSettings.ts (Profile -> Settings);
 * the Arena's Voice button uses the same switch. Hindi clips: public/audio/hi/... (list: hindiClips.json).
 */
import { useEffect, useState } from 'react';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { BOT_LINES, BOT_VOICES, type BotAnimal, type ReactionEvent } from './animalVoices';
import BOT_CLIPS from './botClips.json';
import GUIDE_CLIP_LIST from './guideClips.json';
import HINDI_CLIP_LIST from './hindiClips.json';
import { GUIDE_LINE_BY_ID } from './guideVoices';
import { HINDI_BOT_LINES, HINDI_GUIDE_LINES } from './hindiVoices';
import { voiceLang, voicesOn, setVoicesOn } from './voiceSettings';

export const botVoiceOn = voicesOn;
export const setBotVoice = setVoicesOn;
const HI_CLIPS = new Set<string>(HINDI_CLIP_LIST as string[]);

/** Level 1-5 -> animal. */
export const LEVEL_ANIMAL: Record<number, BotAnimal> = { 1: 'bunny', 2: 'fox', 3: 'bear', 4: 'eagle', 5: 'lion' };

// Which clips ship with the app: written by scripts/generate-bot-voices.mjs, so no network check is needed.
const CLIPS = new Set<string>(BOT_CLIPS as string[]);

/** Plays a clip. Resolves true once it is really playing, false if it can't play (then we use speech). */
function playClip(url: string, isCurrent: () => boolean): Promise<boolean> {
  return new Promise((resolve) => {
    const a = new Audio(url);
    let settled = false;
    const done = (ok: boolean) => { if (!settled) { settled = true; resolve(ok); } };
    a.onerror = () => { if (current === a) current = null; done(false); };
    a.onended = () => { if (current === a) current = null; };
    a.onplaying = () => done(true);
    if (!isCurrent()) return done(true); // a newer line already started
    current = a;
    a.play().then(() => done(true), () => { if (current === a) current = null; done(false); });
    window.setTimeout(() => done(!a.error), 2500); // never wait longer than this
  });
}

let current: HTMLAudioElement | null = null;
const badVoice = new Set<number>(); // phone voices that turned out silent
let speakToken = 0;
let lang: string | null = null;

// ---- Male / female voice per animal -------------------------------------------------------------
// The phone's engine has several English voices. Bear and Lion use a male voice (deep and heavy),
// Bunny and Fox a female one (light), Eagle male too (new voice Nov 2026). If no matching voice is on the phone,
// the animal uses the default voice. Pitch/rate are ttsPitch/ttsRate from animalVoices.ts either way.
type Gender = 'male' | 'female';
const ANIMAL_GENDER: Partial<Record<BotAnimal, Gender>> = { bunny: 'female', fox: 'female', bear: 'male', eagle: 'male', lion: 'male' };
// Google Speech Services voice codes (the part after "-x-" in e.g. "en-in-x-end-local").
const GOOGLE_MALE = new Set(['iol', 'iom', 'tpd', 'enc', 'end', 'gbb', 'gbd', 'rjs', 'aub', 'aud']);
const GOOGLE_FEMALE = new Set(['sfg', 'iob', 'iog', 'tpc', 'tpf', 'ahp', 'cxx', 'ena', 'gba', 'gbc', 'gbg', 'aua', 'auc', 'afh']);
const LANG_ORDER = ['en-IN', 'en-US', 'en-GB', 'en-AU'];

/** Male / female from a voice's name, or null when the name doesn't say. */
export function voiceGender(voiceName: string): Gender | null {
  const n = voiceName.toLowerCase();
  const code = /-x-([a-z]{3})/.exec(n)?.[1];
  if (code && GOOGLE_MALE.has(code)) return 'male';
  if (code && GOOGLE_FEMALE.has(code)) return 'female';
  if (/smtm\d|(^|[^e])male/.test(n)) return 'male';    // Samsung "SMTm00", or "...male..."
  if (/smtf\d|female/.test(n)) return 'female';
  return null;
}

type VoicePick = { index: number; lang: string } | null;
let voicePicks: Promise<Record<Gender, VoicePick>> | null = null;

/** Finds the best offline English voice of each gender (Indian English first). Looked up once. */
function findVoices(): Promise<Record<Gender, VoicePick>> {
  if (!voicePicks) {
    voicePicks = TextToSpeech.getSupportedVoices()
      .then(({ voices }) => {
        const best = (g: Gender): VoicePick => {
          let pick: VoicePick = null;
          let rank = Infinity;
          voices.forEach((v, index) => {
            // Offline voices only, so a voice never goes silent without internet.
            if (!v.localService || voiceGender(v.voiceURI) !== g) return;
            const l = LANG_ORDER.indexOf(v.lang);
            if (l >= 0 && l < rank) { rank = l; pick = { index, lang: v.lang }; }
          });
          return pick;
        };
        return { male: best('male'), female: best('female') };
      })
      .catch(() => ({ male: null, female: null }));
  }
  return voicePicks;
}

async function pickLang(): Promise<string> {
  if (lang) return lang;
  try {
    const { supported } = await TextToSpeech.isLanguageSupported({ lang: 'en-IN' });
    lang = supported ? 'en-IN' : 'en-US';
  } catch {
    lang = 'en-US';
  }
  return lang;
}

/** Stops whatever an animal is saying right now. */
export function stopBotVoice(): void {
  speakToken++;
  if (current) { try { current.pause(); } catch { /* ignore */ } current = null; }
  TextToSpeech.stop().catch(() => {});
  setSubtitle(null);
}

/** The Arena line to use: the Hindi clip + text when Hindi is chosen and that clip exists, else English. */
function botClip(animal: BotAnimal, event: ReactionEvent, index: number): { url: string | null; text: string } {
  const hi = HINDI_BOT_LINES[animal]?.[event]?.[index];
  if (voiceLang() === 'hi' && hi && HI_CLIPS.has(`bots/${animal}/${event}-${index}`)) {
    return { url: `/audio/hi/bots/${animal}/${event}-${index}.mp3`, text: hi };
  }
  const text = BOT_LINES[animal]?.[event]?.[index] || '';
  return { url: CLIPS.has(`${animal}/${event}-${index}`) ? `/audio/bots/${animal}/${event}-${index}.mp3` : null, text };
}

/** Text of an Arena line in the current voice language (for the Arena's chat bubble). */
export const botLineText = (animal: BotAnimal, event: ReactionEvent, index: number): string => botClip(animal, event, index).text;

/** Says one Arena line for an animal (stops any line still playing). */
export async function speakBotLine(animal: BotAnimal, event: ReactionEvent, index: number): Promise<void> {
  stopBotVoice();
  const token = speakToken;
  const { url, text } = botClip(animal, event, index);
  if (url) {
    if (await playClip(url, () => token === speakToken)) return;
    console.warn('[voice] clip could not play, using speech:', url);
  }
  await speakText(animal, text, token);
}

// ---- Guide lines (walkthroughs and game intros, src/native/guideVoices.ts) ------------------------
const GUIDE_CLIPS = new Set<string>(GUIDE_CLIP_LIST as string[]);
const PLAYED_KEY = 'cm_guide_played';
const readPlayed = (): string[] => { try { return JSON.parse(localStorage.getItem(PLAYED_KEY) || '[]'); } catch { return []; } };

/** True once this guide line has been played on this phone (for "first time" lines). */
export const guideHeard = (id: string): boolean => readPlayed().includes(id);

// Subtitle bubble (GuideSubtitle.tsx): the line that is playing right now, or null.
export type GuideSubtitleLine = { animal: BotAnimal; text: string } | null;
let subtitle: GuideSubtitleLine = null;
const subtitleListeners = new Set<(s: GuideSubtitleLine) => void>();
function setSubtitle(s: GuideSubtitleLine) {
  if (s === subtitle) return;
  subtitle = s;
  subtitleListeners.forEach((f) => f(s));
}
export function useGuideSubtitle(): GuideSubtitleLine {
  const [s, set] = useState(subtitle);
  useEffect(() => { subtitleListeners.add(set); set(subtitle); return () => { subtitleListeners.delete(set); }; }, []);
  return s;
}

/**
 * Says one guide line in its animal's voice, with a subtitle bubble: the Hindi clip /audio/hi/guide/<id>.mp3
 * when Hindi is chosen (and the clip exists), otherwise the English clip /audio/guide/<id>.mp3. No clip = nothing
 * plays (no phone speech for guides). Nothing plays when Animal voices is Off. Stops any line still playing.
 * once: only the first time on this phone (remembered even when voices are off).
 * Resolves when the line has finished: true if it ended by itself (or was skipped), false if another line
 * or stopBotVoice() cut it off - so callers can play lines one after another.
 */
export async function speakGuide(id: string, opts: { once?: boolean } = {}): Promise<boolean> {
  const line = GUIDE_LINE_BY_ID[id];
  if (!line) return true;
  if (opts.once) {
    const played = readPlayed();
    if (played.includes(id)) return true;
    try { localStorage.setItem(PLAYED_KEY, JSON.stringify([...played, id].slice(-300))); } catch { /* ignore */ }
  }
  if (!voicesOn()) return true;
  const hi = voiceLang() === 'hi' && HI_CLIPS.has(`guide/${id}`) && HINDI_GUIDE_LINES[id];
  const url = hi ? `/audio/hi/guide/${id}.mp3` : GUIDE_CLIPS.has(id) ? `/audio/guide/${id}.mp3` : null;
  if (!url) return true;
  stopBotVoice();
  const token = speakToken;
  if (!(await playClip(url, () => token === speakToken))) { console.warn('[voice] guide clip could not play:', id); return true; }
  const a = current;
  if (!a || token !== speakToken) return false;
  setSubtitle({ animal: line.animal, text: hi || line.text });
  await new Promise<void>((done) => {
    if (a.ended) return done();
    a.addEventListener('ended', () => done(), { once: true });
    a.addEventListener('pause', () => done(), { once: true });
    a.addEventListener('error', () => done(), { once: true });
  });
  const natural = token === speakToken;
  if (natural) setSubtitle(null);
  return natural;
}

/** Says several guide lines one after another (stops if something else starts talking). */
export async function speakGuides(ids: string[], opts: { once?: boolean } = {}): Promise<void> {
  for (let k = 0; k < ids.length; k++) {
    if (!(await speakGuide(ids[k], opts))) return;
    if (k < ids.length - 1) await new Promise((r) => setTimeout(r, 350));
  }
}

/** Phone text-to-speech in the animal's voice (used when a clip is missing or can't play). */
async function speakText(animal: BotAnimal, text: string, token: number): Promise<void> {
  if (token !== speakToken || !text) return;
  const v = BOT_VOICES[animal];
  if (/[ऀ-ॿ]/.test(text)) { // a Hindi line whose clip couldn't play: phone's Hindi voice
    await TextToSpeech.speak({ text, rate: v.ttsRate, pitch: v.ttsPitch, volume: 1, category: 'ambient', lang: 'hi-IN' }).catch(() => {});
    return;
  }
  const gender = ANIMAL_GENDER[animal];
  const match = gender ? (await findVoices())[gender] : null;
  if (token !== speakToken) return;
  if (match && !badVoice.has(match.index)) {
    // Some phones list a voice that isn't downloaded: speak() then "finishes" at once and nothing is heard.
    // A real line takes well over 400 ms, so a faster finish means that voice is silent -> use the default.
    const t0 = Date.now();
    const ok = await TextToSpeech.speak({ text, rate: v.ttsRate, pitch: v.ttsPitch, volume: 1, category: 'ambient', lang: match.lang, voice: match.index })
      .then(() => Date.now() - t0 > 400, () => false);
    if (ok || token !== speakToken) return;
    badVoice.add(match.index);
    console.warn('[voice] phone voice silent or missing, using the default voice');
  }
  const opts = { text, rate: v.ttsRate, pitch: v.ttsPitch, volume: 1, category: 'ambient' };
  try {
    await TextToSpeech.speak({ ...opts, lang: await pickLang() });
  } catch {
    if (token !== speakToken || lang === 'en-US') return;
    lang = 'en-US'; // en-IN voice missing or broken on this phone
    await TextToSpeech.speak({ ...opts, lang }).catch(() => {});
  }
}

/**
 * Screen intro: says a guide line the first time this screen opens on this phone (after a short pause so the
 * screen appears first). Leaving the screen stops it. Pass enabled=false to wait (e.g. until loaded).
 */
export function useGuideIntro(id: string | string[], enabled = true, delayMs = 700): void {
  const key = Array.isArray(id) ? id.join(',') : id;
  useEffect(() => {
    const ids = key.split(',').filter((x) => !guideHeard(x));
    if (!enabled || ids.length === 0) return;
    const t = window.setTimeout(() => { speakGuides(ids, { once: true }); }, delayMs);
    return () => window.clearTimeout(t);
  }, [key, enabled, delayMs]);
  useEffect(() => () => stopBotVoice(), []);
}

/** "Hear it again": replays lines even if they were played before. */
export function replayGuide(ids: string | string[]): void {
  speakGuides(Array.isArray(ids) ? ids : [ids]);
}

/** A guide line's text in the language the animals speak (Hindi when chosen and recorded), for on-screen text. */
export function guideText(id: string): string {
  if (voiceLang() === 'hi' && HI_CLIPS.has(`guide/${id}`) && HINDI_GUIDE_LINES[id]) return HINDI_GUIDE_LINES[id];
  return GUIDE_LINE_BY_ID[id]?.text || '';
}
