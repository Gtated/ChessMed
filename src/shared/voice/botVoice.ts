/**
 * Makes the Arena animals talk (app and website), and plays the guide lines (walkthroughs, game intros: speakGuide).
 *  1. The animal's ElevenLabs clip at /audio/bots/<animal>/<event>-<index>.mp3 is played
 *     (made by scripts/generate-bot-voices.mjs, shipped inside the app and on the website).
 *  2. Only if that clip is missing, the device's speech says the line: platform().speakLine (src/shared/platform.ts;
 *     in the app the phone's text-to-speech, src/native/nativeTts.ts). Without it (website) the bubble shows only.
 * Only one line plays at a time: a new line always stops the one before it.
 * Voices on/off and the voice language (English / Hindi) come from voiceSettings.ts (Profile -> Settings);
 * the Arena's Voice button uses the same switch. Hindi clips: public/audio/hi/... (list: hindiClips.json).
 */
import { BOT_LINES, type BotAnimal, type BotSpeaker, type ReactionEvent } from './animalVoices';
import BOT_CLIPS from './botClips.json';
import { HINDI_BOT_LINES } from './hindiVoices';
import { voiceLang, voicesOn, setVoicesOn } from './voiceSettings';
import { platform } from '../platform';
import { HI_CLIPS, onVoiceStop, playVoiceClip, stopAllVoices, playGuide, playGuides } from './guideVoice';

// The guide-line API lives in guideVoice.ts; these names are kept for the screens that already use them.
export { guideHeard, guideText, replayGuide, useGuideIntro, useGuideSubtitle, getVoiceLevel, type GuideSubtitleLine } from './guideVoice';
export const speakGuide = playGuide;
export const speakGuides = playGuides;

export const botVoiceOn = voicesOn;
export const setBotVoice = setVoicesOn;

/** Level 1-5 -> animal. */
/** Level -> who talks (6 = 🎅 Santa Bot). */
export const LEVEL_ANIMAL: Record<number, BotSpeaker> = { 1: 'bunny', 2: 'fox', 3: 'bear', 4: 'eagle', 5: 'lion', 6: 'santa' };

// Which clips ship with the app: written by scripts/generate-bot-voices.mjs, so no network check is needed.
const CLIPS = new Set<string>(BOT_CLIPS as string[]);

let speakToken = 0;

// One stop (stopAllVoices in guideVoice.ts) also stops the device's speech.
onVoiceStop(() => { speakToken++; platform().stopSpeech?.(); });

/** Stops whatever an animal is saying right now (clip, phone speech, speech bubble). */
export const stopBotVoice = stopAllVoices;

/** The Arena line to use: the Hindi clip + text when Hindi is chosen and that clip exists, else English.
 *  Hindi clips: platform().packClipUrl (app: the downloaded voice pack; not downloaded = Hindi text with no voice). */
function botClip(animal: BotSpeaker, event: ReactionEvent, index: number): { url: string | null; text: string; packOnly?: boolean } {
  const hi = HINDI_BOT_LINES[animal as BotAnimal]?.[event]?.[index]; // Santa has no Hindi lines
  if (voiceLang() === 'hi' && hi && HI_CLIPS.has(`bots/${animal}/${event}-${index}`)) {
    return { url: platform().packClipUrl('hi', `bots/${animal}/${event}-${index}.mp3`), text: hi, packOnly: true };
  }
  const text = BOT_LINES[animal]?.[event]?.[index] || '';
  return { url: CLIPS.has(`${animal}/${event}-${index}`) ? `/audio/bots/${animal}/${event}-${index}.mp3` : null, text };
}

/** Text of an Arena line in the current voice language (for the Arena's chat bubble). */
export const botLineText = (animal: BotSpeaker, event: ReactionEvent, index: number): string => botClip(animal, event, index).text;

/** Says one Arena line for an animal (stops any line still playing). */
export async function speakBotLine(animal: BotSpeaker, event: ReactionEvent, index: number): Promise<void> {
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

/** The device's own speech in the animal's voice (used when a clip is missing or can't play). App only: the
 *  website has no speechLine, so the bubble text shows with no voice. */
async function speakText(animal: BotSpeaker, text: string, token: number): Promise<void> {
  if (token !== speakToken || !text) return;
  await platform().speakLine?.(animal as BotAnimal, text, () => token === speakToken);
}
