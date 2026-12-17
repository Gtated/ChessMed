/**
 * Shared code (src/shared/**) runs in BOTH the Android app and the website. Everything that works differently
 * on the two goes through this small adapter, so shared code never imports a Capacitor plugin or src/native.
 *
 *  - Website: the defaults below (plain browser; voice files straight from the site's /audio folder).
 *  - Android app: src/native/appPlatform.ts calls setPlatform() at start-up (src/native/bootstrap.tsx), before
 *    anything renders: downloaded voice packs, the phone's text-to-speech, the native keep-screen-on flag.
 */
import type { BotAnimal } from './voice/animalVoices';

export interface PlatformServices {
  kind: 'app' | 'web';
  /**
   * URL of a clip in a non-English voice language, e.g. clipUrl('hi', 'lessons/val-01.mp3').
   * null = not available (app: voice pack not downloaded) -> the caller shows the bubble text with no voice.
   */
  packClipUrl(lang: string, path: string): string | null;
  /** True when the chosen voice language can play (app: English, or a downloaded pack). */
  voicesReady(lang: string): boolean;
  /**
   * Says a line with the device's own speech, used only when an Arena clip is missing or can't play.
   * isCurrent() turns false once something newer started (the line must then stay quiet). Optional.
   */
  speakLine?(animal: BotAnimal, text: string, isCurrent: () => boolean): Promise<void>;
  /** Stops the device's speech at once. Optional. */
  stopSpeech?(): void;
  /** Fallback keep-screen-on when the browser's Screen Wake Lock is missing or refused. Optional. */
  keepScreenOn?(on: boolean): Promise<void>;
}

/** Website defaults: every voice file is on the site, no device speech, Screen Wake Lock only. */
export const webPlatform: PlatformServices = {
  kind: 'web',
  packClipUrl: (lang, path) => `/audio/${lang}/${path}`,
  voicesReady: () => true,
};

let current: PlatformServices = webPlatform;

/** The app calls this once at start-up. */
export function setPlatform(p: PlatformServices): void { current = p; }

/** The services for where this code runs now. */
export const platform = (): PlatformServices => current;
