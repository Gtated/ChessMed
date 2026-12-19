/**
 * App-only: the Android app's answers to src/shared/platform.ts. Installed by bootstrap.tsx before anything renders.
 *  - Voices in other languages come from the downloaded voice packs (voicePacks.ts), never straight from the site.
 *  - Missing Arena clips: the phone's text-to-speech (nativeTts.ts).
 *  - Keep-screen-on fallback: the native KeepAwake plugin (KeepAwakePlugin.java, FLAG_KEEP_SCREEN_ON; AAB 127+).
 *  - Sharing / saving pictures: Android's share sheet (file in the app cache), "Download" into Documents > ChessMed.
 *  - After the daily quiz: maybe offer the home-screen widget; the launch screen goes when Home has drawn.
 */
import { registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { setPlatform, type ShareImage } from '../shared/platform';
import { clipUrl, voicesReady } from './voicePacks';
import { speakNative, stopNativeSpeech } from './nativeTts';
import { maybeShowWidgetInvite } from './WidgetInvite';
import { markLaunchReady } from './LaunchScreen';
import { CERT_FOLDER } from './titleCertificates';

const cancelled = (e: any) => /cancel/i.test(String(e?.message || e));

async function shareImage({ base64, fileName, title, text, dialogTitle, textIfNoFile }: ShareImage): Promise<boolean> {
  let files: string[] | undefined;
  try {
    const { uri } = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
    files = [uri];
  } catch (e) {
    if (!textIfNoFile) { console.warn('Share failed:', e); return false; }
    console.warn('Share image failed, sharing text only:', e);
  }
  try {
    await Share.share({ title, text, files, dialogTitle });
    return true;
  } catch (e: any) {
    // Closing the sheet without picking an app also lands here - that is fine.
    if (cancelled(e)) return true;
    console.warn('Share failed:', e);
    return false;
  }
}

async function shareText({ title, text, dialogTitle }: { title: string; text: string; dialogTitle?: string }): Promise<boolean> {
  try {
    await Share.share({ title, text, dialogTitle });
    return true;
  } catch (e: any) {
    if (cancelled(e)) return true;
    console.warn('Share failed:', e);
    return false;
  }
}

async function saveImage(dataUrl: string, fileName: string): Promise<boolean> {
  try {
    await Filesystem.writeFile({ path: `${CERT_FOLDER}/${fileName}`, data: dataUrl.split(',')[1], directory: Directory.Documents, recursive: true });
    return true;
  } catch (e) {
    console.warn('Certificate download failed:', e);
    return false;
  }
}

interface KeepAwakePlugin {
  keepOn(): Promise<void>;
  allowSleep(): Promise<void>;
}
const NativeKeepAwake = registerPlugin<KeepAwakePlugin>('KeepAwake');

export function installAppPlatform(): void {
  setPlatform({
    kind: 'app',
    packClipUrl: clipUrl,
    voicesReady: (lang) => voicesReady(lang),
    speakLine: speakNative,
    stopSpeech: stopNativeSpeech,
    keepScreenOn: (on) => (on ? NativeKeepAwake.keepOn() : NativeKeepAwake.allowSleep()),
    shareImage,
    shareText,
    saveImage,
    afterDailyQuiz: maybeShowWidgetInvite,
    startScreenReady: markLaunchReady,
  });
}
