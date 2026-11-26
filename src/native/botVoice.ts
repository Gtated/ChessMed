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
  const opts = { text, rate: v.rate, pitch: v.pitch, volume: 1, category: 'ambient' };
  try {
    await TextToSpeech.speak({ ...opts, lang: await pickLang() });
  } catch {
    if (token !== speakToken || lang === 'en-US') return;
    lang = 'en-US'; // en-IN voice missing or broken on this phone
    await TextToSpeech.speak({ ...opts, lang }).catch(() => {});
  }
}
