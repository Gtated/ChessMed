/**
 * App-only: the phone's text-to-speech for the Arena animals (@capacitor-community/text-to-speech), used only when an
 * animal's clip is missing or can't play (src/shared/voice/botVoice.ts -> platform().speakLine). Registered by
 * src/native/appPlatform.ts. Uses the animal's ttsPitch/ttsRate from animalVoices.ts, in Indian English (en-IN),
 * US English as fallback; Bear, Eagle and Lion get a male phone voice, Bunny and Fox a female one when the phone has one.
 */
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { BOT_VOICES, type BotAnimal } from '../shared/voice/animalVoices';

const badVoice = new Set<number>(); // phone voices that turned out silent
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

/** Stops the phone's speech at once. */
export function stopNativeSpeech(): void {
  TextToSpeech.stop().catch(() => {});
}

/** Phone text-to-speech in the animal's voice. isCurrent() false = a newer line started: stay quiet. */
export async function speakNative(animal: BotAnimal, text: string, isCurrent: () => boolean): Promise<void> {
  if (!isCurrent() || !text) return;
  const v = BOT_VOICES[animal];
  if (/[ऀ-ॿ]/.test(text)) { // a Hindi line whose clip couldn't play: phone's Hindi voice
    await TextToSpeech.speak({ text, rate: v.ttsRate, pitch: v.ttsPitch, volume: 1, category: 'ambient', lang: 'hi-IN' }).catch(() => {});
    return;
  }
  const gender = ANIMAL_GENDER[animal];
  const match = gender ? (await findVoices())[gender] : null;
  if (!isCurrent()) return;
  if (match && !badVoice.has(match.index)) {
    // Some phones list a voice that isn't downloaded: speak() then "finishes" at once and nothing is heard.
    // A real line takes well over 400 ms, so a faster finish means that voice is silent -> use the default.
    const t0 = Date.now();
    const ok = await TextToSpeech.speak({ text, rate: v.ttsRate, pitch: v.ttsPitch, volume: 1, category: 'ambient', lang: match.lang, voice: match.index })
      .then(() => Date.now() - t0 > 400, () => false);
    if (ok || !isCurrent()) return;
    badVoice.add(match.index);
    console.warn('[voice] phone voice silent or missing, using the default voice');
  }
  const opts = { text, rate: v.ttsRate, pitch: v.ttsPitch, volume: 1, category: 'ambient' };
  try {
    await TextToSpeech.speak({ ...opts, lang: await pickLang() });
  } catch {
    if (!isCurrent() || lang === 'en-US') return;
    lang = 'en-US'; // en-IN voice missing or broken on this phone
    await TextToSpeech.speak({ ...opts, lang }).catch(() => {});
  }
}
