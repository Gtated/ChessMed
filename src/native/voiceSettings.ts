/**
 * App-only voice settings (Profile -> Settings), saved on the phone:
 *  - cm_voices_on   '1' | '0'   Animal voices on/off: one switch for the guide voices AND the Arena reactions
 *                               (it replaces the old Arena-only key chessmed_bot_voice_off, which is read once).
 *  - cm_voice_lang  'en' | 'hi' Language the ANIMALS speak (and their speech bubbles) and the first-run tour's text.
 *                               The rest of the app stays English. Asked once on the first launch (AppTour);
 *                               default English. Changeable in More.
 */
import { useEffect, useState } from 'react';

/**
 * Voice languages. English is built into the app; every other language is a voice pack the player downloads
 * (voicePacks.ts, published with `npm run voices:publish -- <id>`). Adding a language = its text files, its clips,
 * the pack, and one line here.
 */
export const VOICE_LANGUAGES = [
  { id: 'en', label: 'English', english: 'English', pack: false },
  { id: 'hi', label: 'हिन्दी', english: 'Hindi', pack: true },
] as const;
export type VoiceLang = (typeof VOICE_LANGUAGES)[number]['id'];
export const voiceLanguage = (id: string) => VOICE_LANGUAGES.find((l) => l.id === id);

const ON_KEY = 'cm_voices_on';
const OLD_OFF_KEY = 'chessmed_bot_voice_off';
const LANG_KEY = 'cm_voice_lang';
export const VOICE_SETTINGS_EVENT = 'cm:voice-settings';

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const changed = () => window.dispatchEvent(new Event(VOICE_SETTINGS_EVENT));

export function voicesOn(): boolean {
  const v = read(ON_KEY);
  if (v !== null) return v !== '0';
  return read(OLD_OFF_KEY) !== '1'; // keep what the player chose with the old Arena switch
}
export function setVoicesOn(on: boolean): void { write(ON_KEY, on ? '1' : '0'); changed(); }

export function voiceLang(): VoiceLang {
  const v = read(LANG_KEY);
  return (voiceLanguage(v || '')?.id ?? 'en') as VoiceLang;
}
/** React hook: Animal voices on/off, kept in sync with every switch / mute button. */
export function useVoicesOn(): boolean {
  const [on, setOn] = useState(voicesOn);
  useEffect(() => {
    const update = () => setOn(voicesOn());
    window.addEventListener(VOICE_SETTINGS_EVENT, update);
    return () => window.removeEventListener(VOICE_SETTINGS_EVENT, update);
  }, []);
  return on;
}

export function setVoiceLang(lang: VoiceLang): void { write(LANG_KEY, lang); changed(); }
/** True once a language was picked (first-run picker in AppTour, or More -> Settings). */
export function voiceLangChosen(): boolean { return read(LANG_KEY) !== null; }

// ---- Sound effects (Learn lessons: correct / wrong / star / complete) ----
// cm_sfx_on '1' | '0', default On. Separate from Animal voices: muting the animals keeps the sounds, and back.
const SFX_KEY = 'cm_sfx_on';
export function sfxOn(): boolean { return read(SFX_KEY) !== '0'; }
export function setSfxOn(on: boolean): void { write(SFX_KEY, on ? '1' : '0'); changed(); }
/** React hook: Sound effects on/off. */
export function useSfxOn(): boolean {
  const [on, setOn] = useState(sfxOn);
  useEffect(() => {
    const update = () => setOn(sfxOn());
    window.addEventListener(VOICE_SETTINGS_EVENT, update);
    return () => window.removeEventListener(VOICE_SETTINGS_EVENT, update);
  }, []);
  return on;
}
