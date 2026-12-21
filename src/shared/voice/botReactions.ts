/**
 * App-only: when and what the Arena animals say (see animalVoices.ts for the lines, botVoice.ts for speech).
 * Rules: at most one reaction every 6 s and at most one per move; "winning"/"losing" once per game each;
 * game-start / game-over lines always play. The line shows in the Arena's chat bubble and is spoken when
 * both the Sound and Voice switches are on. Animal voices Off (Voice / mute button): no line, no bubble.
 */
import { useEffect, useRef } from 'react';
import { BOT_LINES, SANTA_LINES, type ReactionEvent } from './animalVoices';
import { LEVEL_ANIMAL, botLineText, speakBotLine, stopBotVoice } from './botVoice';

const COOLDOWN_MS = 6000;
const BUBBLE_MS = 4500;

export type ReactionOpts = {
  level: number;
  emoji: string;
  name: string;
  setBotChat: (fn: (cur: string | null) => string | null) => void;
  soundOn: boolean;
  voiceOn: boolean;
};

export function useBotReactions(opts: ReactionOpts) {
  const o = useRef(opts);
  o.current = opts;
  const lastAt = useRef(0);
  const lastPly = useRef(-1);
  const saidOnce = useRef(new Set<ReactionEvent>());
  const timer = useRef<number | undefined>(undefined);

  // Stop talking when leaving the Arena or when the app goes to the background.
  useEffect(() => {
    const onVis = () => { if (document.hidden) stopBotVoice(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); window.clearTimeout(timer.current); stopBotVoice(); };
  }, []);
  // ...and the moment Sound or Voice is switched off.
  useEffect(() => { if (!opts.soundOn || !opts.voiceOn) stopBotVoice(); }, [opts.soundOn, opts.voiceOn]);

  /** Says a line for `event` after move number `ply`. `force` skips the limits (start / game over). */
  const say = (event: ReactionEvent, ply: number, force = false): boolean => {
    const now = Date.now();
    if (!force && (now - lastAt.current < COOLDOWN_MS || lastPly.current === ply)) return false;
    if (!o.current.voiceOn) return false;
    if ((event === 'bot_winning' || event === 'bot_losing') && saidOnce.current.has(event)) return false;
    const { level, emoji, name, setBotChat, soundOn, voiceOn } = o.current;
    const santa = level === 6; // 🎅 Santa Bot: his own lines, shown in the bubble (no recorded voice yet)
    const animal = LEVEL_ANIMAL[level] || 'bunny';
    const lines = santa ? SANTA_LINES[event] : BOT_LINES[animal][event];
    if (!lines?.length) return false;
    const index = Math.floor(Math.random() * lines.length);
    const text = santa ? lines[index] : botLineText(animal, event, index) || lines[index]; // Hindi when the animals speak Hindi
    lastAt.current = now; lastPly.current = ply; saidOnce.current.add(event);

    const msg = `${emoji} ${name}: “${text}”`;
    setBotChat(() => msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setBotChat((c) => (c === msg ? null : c)), BUBBLE_MS);
    if (soundOn && voiceOn && !santa) speakBotLine(animal, event, index);
    return true;
  };

  /** New game: forget what was said. */
  const reset = () => { lastAt.current = 0; lastPly.current = -1; saidOnce.current.clear(); stopBotVoice(); };

  return { say, reset };
}
