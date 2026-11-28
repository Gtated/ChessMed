/**
 * App-only voice settings (Profile -> Settings), saved on the phone:
 *  - cm_voices_on   '1' | '0'   Animal voices on/off: one switch for the guide voices AND the Arena reactions
 *                               (it replaces the old Arena-only key chessmed_bot_voice_off, which is read once).
 *  - cm_voice_lang  'en' | 'hi' Language the ANIMALS speak (and their speech bubbles). The rest of the app stays
 *                               English. Default: Hindi when the phone's language is Hindi, otherwise English.
 */
export type VoiceLang = 'en' | 'hi';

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
  if (v === 'hi' || v === 'en') return v;
  try { return (navigator.language || '').toLowerCase().startsWith('hi') ? 'hi' : 'en'; } catch { return 'en'; }
}
export function setVoiceLang(lang: VoiceLang): void { write(LANG_KEY, lang); changed(); }
