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
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { BOT_LINES, BOT_VOICES, type BotAnimal, type ReactionEvent } from './animalVoices';
import BOT_CLIPS from './botClips.json';
import { HINDI_BOT_LINES } from './hindiVoices';
import { voiceLang, voicesOn, setVoicesOn } from './voiceSettings';
import { clipUrl } from './voicePacks';
import { HI_CLIPS, onVoiceStop, playVoiceClip, stopAllVoices, playGuide, playGuides } from './guideVoice';

// The guide-line API lives in guideVoice.ts; these names are kept for the screens that already use them.
export { guideHeard, guideText, replayGuide, useGuideIntro, useGuideSubtitle, getVoiceLevel, type GuideSubtitleLine } from './guideVoice';
export const speakGuide = playGuide;
export const speakGuides = playGuides;

export const botVoiceOn = voicesOn;
export const setBotVoice = setVoicesOn;

/** Level 1-5 -> animal. */
export const LEVEL_ANIMAL: Record<number, BotAnimal> = { 1: 'bunny', 2: 'fox', 3: 'bear', 4: 'eagle', 5: 'lion' };

// Which clips ship with the app: written by scripts/generate-bot-voices.mjs, so no network check is needed.
const CLIPS = new Set<string>(BOT_CLIPS as string[]);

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

// One stop (stopAllVoices in guideVoice.ts) also stops the phone's speech.
onVoiceStop(() => { speakToken++; TextToSpeech.stop().catch(() => {}); });

/** Stops whatever an animal is saying right now (clip, phone speech, speech bubble). */
export const stopBotVoice = stopAllVoices;

/** The Arena line to use: the Hindi clip + text when Hindi is chosen and that clip exists, else English.
 *  Hindi clips come from the downloaded voice pack; not downloaded = Hindi text with no voice (packOnly). */
function botClip(animal: BotAnimal, event: ReactionEvent, index: number): { url: string | null; text: string; packOnly?: boolean } {
  const hi = HINDI_BOT_LINES[animal]?.[event]?.[index];
  if (voiceLang() === 'hi' && hi && HI_CLIPS.has(`bots/${animal}/${event}-${index}`)) {
    return { url: clipUrl('hi', `bots/${animal}/${event}-${index}.mp3`), text: hi, packOnly: true };
  }
  const text = BOT_LINES[animal]?.[event]?.[index] || '';
  return { url: CLIPS.has(`${animal}/${event}-${index}`) ? `/audio/bots/${animal}/${event}-${index}.mp3` : null, text };
}

/** Text of an Arena line in the current voice language (for the Arena's chat bubble). */
export const botLineText = (animal: BotAnimal, event: ReactionEvent, index: number): string => botClip(animal, event, index).text;

/** Says one Arena line for an animal (stops any line still playing). */
export async function speakBotLine(animal: BotAnimal, event: ReactionEvent, index: number): Promise<void> {
  if (!voicesOn()) return;
  stopBotVoice();
  const token = speakToken;
  const { url, text, packOnly } = botClip(animal, event, index);
  if (packOnly && !url) return; // Hindi voices not downloaded: the bubble shows the Hindi text, no voice
  if (url) {
    if (await playVoiceClip(url)) return;
    if (token !== speakToken) return;
    console.warn('[voice] clip could not play, using speech:', url);
  }
  await speakText(animal, text, token);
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

