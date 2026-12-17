/**
 * App-only: the Android app's answers to src/shared/platform.ts. Installed by bootstrap.tsx before anything renders.
 *  - Voices in other languages come from the downloaded voice packs (voicePacks.ts), never straight from the site.
 *  - Missing Arena clips: the phone's text-to-speech (nativeTts.ts).
 *  - Keep-screen-on fallback: the native KeepAwake plugin (KeepAwakePlugin.java, FLAG_KEEP_SCREEN_ON; AAB 127+).
 */
import { registerPlugin } from '@capacitor/core';
import { setPlatform } from '../shared/platform';
import { clipUrl, voicesReady } from './voicePacks';
import { speakNative, stopNativeSpeech } from './nativeTts';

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
  });
}
