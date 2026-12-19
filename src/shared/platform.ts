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
  /**
   * Shares a PNG image with a message (app: Android's share sheet; website: the browser's share, else a download).
   * Returns false only if nothing could be shared; closing the share sheet counts as done.
   */
  shareImage(o: ShareImage): Promise<boolean>;
  /** Shares text + link only (the image step failed). */
  shareText(o: { title: string; text: string; dialogTitle?: string }): Promise<boolean>;
  /** Saves a PNG (data URL) for the player (app: Documents > ChessMed; website: a download). */
  saveImage(dataUrl: string, fileName: string): Promise<boolean>;
  /** App: after the daily quiz, maybe offer the home-screen streak widget. Optional. */
  afterDailyQuiz?(streak: number): void;
  /** App: the start screen has drawn, so the launch screen can go. Optional. */
  startScreenReady?(): void;
}

export interface ShareImage {
  /** PNG as base64 (no "data:" prefix). */
  base64: string;
  fileName: string;
  title: string;
  text: string;
  dialogTitle?: string;
  /** If the image can't be stored, share the text alone instead of failing. */
  textIfNoFile?: boolean;
}

/** The website's address (links in shared messages and certificates). */
export const PUBLIC_ORIGIN = 'https://chessmed.com';

const isCancel = (e: unknown) => e instanceof DOMException ? e.name === 'AbortError' : /cancel|abort/i.test(String((e as Error)?.message || e));

function download(href: string, fileName: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function pngFile(base64: string, fileName: string): File {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], fileName, { type: 'image/png' });
}

/** Website defaults: every voice file is on the site, no device speech, Screen Wake Lock only. */
export const webPlatform: PlatformServices = {
  kind: 'web',
  packClipUrl: (lang, path) => `/audio/${lang}/${path}`,
  voicesReady: () => true,
  async shareImage({ base64, fileName, title, text }) {
    try {
      const file = pngFile(base64, fileName);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, text, files: [file] });
        return true;
      }
    } catch (e) {
      if (isCancel(e)) return true;
    }
    // No file sharing here (most desktop browsers): download the picture and copy the message.
    download(`data:image/png;base64,${base64}`, fileName);
    try { await navigator.clipboard?.writeText(text); } catch { /* ignore */ }
    return true;
  },
  async shareText({ title, text }) {
    try {
      if (navigator.share) { await navigator.share({ title, text }); return true; }
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      return isCancel(e);
    }
  },
  async saveImage(dataUrl, fileName) {
    try { download(dataUrl, fileName); return true; } catch { return false; }
  },
};

let current: PlatformServices = webPlatform;

/** The app calls this once at start-up. */
export function setPlatform(p: PlatformServices): void { current = p; }

/** The services for where this code runs now. */
export const platform = (): PlatformServices => current;
