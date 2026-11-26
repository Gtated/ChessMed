/**
 * App-only: makes the Arena animals talk.
 *  1. If a recorded clip exists at /audio/bots/<animal>/<event>-<index>.mp3 it is played.
 *  2. Otherwise the phone's text-to-speech says the line (@capacitor-community/text-to-speech), using the
 *     animal's pitch/rate from animalVoices.ts, in Indian English (en-IN) with US English as fallback.
 * The "voice" switch in the Arena is saved on the phone (default on).
 */
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { BOT_VOICES, type BotAnimal, type ReactionEvent } from './animalVoices';

export const BOT_VOICE_OFF_KEY = 'chessmed_bot_voice_off';
export const botVoiceOn = (): boolean => { try { return localStorage.getItem(BOT_VOICE_OFF_KEY) !== '1'; } catch { return true; } };
export const setBotVoice = (on: boolean): void => { try { localStorage.setItem(BOT_VOICE_OFF_KEY, on ? '0' : '1'); } catch { /* ignore */ } };

/** Level 1-5 -> animal. */
export const LEVEL_ANIMAL: Record<number, BotAnimal> = { 1: 'bunny', 2: 'fox', 3: 'bear', 4: 'eagle', 5: 'lion' };

// Which clip URLs exist (checked once each; nothing is shipped yet, so these are normally all "no").
const clipExists = new Map<string, Promise<boolean>>();
function hasClip(url: string): Promise<boolean> {
  let p = clipExists.get(url);
  if (!p) {
    p = fetch(url, { cache: 'force-cache' })
      // A missing file may come back as the app's index.html, so also check it is really audio.
      .then((r) => r.ok && (r.headers.get('content-type') || '').startsWith('audio'))
      .catch(() => false);
    clipExists.set(url, p);
  }
  return p;
}

let current: HTMLAudioElement | null = null;
let speakToken = 0;
let lang: string | null = null;

// ---- Male / female voice per animal -------------------------------------------------------------
// The phone's engine has several English voices. Bear and Lion use a male voice (deep and heavy),
// Bunny and Fox a female one (light), Eagle keeps the phone's default. When the right voice is found the
// pitch is eased a little, because a male voice is already deep (Lion at 0.6 on top would sound robotic).
// If no matching voice is on the phone, the animal uses the default voice with the pitch from animalVoices.ts.
type Gender = 'male' | 'female';
const ANIMAL_GENDER: Partial<Record<BotAnimal, Gender>> = { bunny: 'female', fox: 'female', bear: 'male', lion: 'male' };
const PITCH_WITH_MATCH: Partial<Record<BotAnimal, number>> = { bunny: 1.45, fox: 1.15, bear: 0.9, lion: 0.75 };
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
}

/** Says one line for an animal (stops any line still playing). */
export async function speakBotLine(animal: BotAnimal, event: ReactionEvent, index: number, text: string): Promise<void> {
  stopBotVoice();
  const token = speakToken;
  const url = `/audio/bots/${animal}/${event}-${index}.mp3`;
  if (await hasClip(url)) {
    if (token !== speakToken) return;
    const a = new Audio(url);
    current = a;
    a.play().catch(() => {});
    return;
  }
  if (token !== speakToken) return;
  const v = BOT_VOICES[animal];
  const gender = ANIMAL_GENDER[animal];
  const match = gender ? (await findVoices())[gender] : null;
  if (token !== speakToken) return;
  if (match) {
    const pitch = PITCH_WITH_MATCH[animal] ?? v.pitch;
    const ok = await TextToSpeech.speak({ text, rate: v.rate, pitch, volume: 1, category: 'ambient', lang: match.lang, voice: match.index })
      .then(() => true, () => false);
    if (ok || token !== speakToken) return;
    // That voice failed on this phone: fall through to the default voice below.
  }
  const opts = { text, rate: v.rate, pitch: v.pitch, volume: 1, category: 'ambient' };
  try {
    await TextToSpeech.speak({ ...opts, lang: await pickLang() });
  } catch {
    if (token !== speakToken || lang === 'en-US') return;
    lang = 'en-US'; // en-IN voice missing or broken on this phone
    await TextToSpeech.speak({ ...opts, lang }).catch(() => {});
  }
}
