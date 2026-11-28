/**
 * App-only: subtitle bubble for the animal guide voices (speakGuide in botVoice.ts).
 * Shows the animal + the line while it plays, just above the bottom tabs; tap it to stop the voice.
 * It fades out when the clip ends. Nothing shows when Animal voices is Off (nothing plays then).
 */
import React, { useEffect, useState } from 'react';
import { stopBotVoice, useGuideSubtitle, type GuideSubtitleLine } from './botVoice';
import type { BotAnimal } from './animalVoices';
import { haptics } from '../lib/haptics';

const EMOJI: Record<BotAnimal, string> = { bunny: '🐰', fox: '🦊', bear: '🐻', eagle: '🦅', lion: '🦁' };

export default function GuideSubtitle({ navHidden }: { navHidden: boolean }) {
  const live = useGuideSubtitle();
  // Keep the last line on screen while it fades out.
  const [shown, setShown] = useState<GuideSubtitleLine>(null);
  useEffect(() => { if (live) setShown(live); }, [live]);
  const visible = !!live;
  if (!shown) return null;

  return (
    <button
      type="button"
      onClick={() => { haptics.light(); stopBotVoice(); }}
      aria-label="Stop the voice"
      onTransitionEnd={() => { if (!visible) setShown(null); }}
      className={`guide-subtitle fixed left-3 right-3 mx-auto max-w-md z-[70] flex items-start gap-2.5 rounded-2xl bg-slate-900/95 border border-amber-400/40 px-3.5 py-2.5 text-left shadow-xl shadow-black/50 transition-all duration-300 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'}`}
      style={{ bottom: navHidden ? 'calc(var(--sab) + 12px)' : 'calc(64px + var(--sab) + 10px)' }}
    >
      <span className="text-2xl leading-none mt-0.5" aria-hidden>{EMOJI[shown.animal]}</span>
      <span className="flex-1 min-w-0 text-sm leading-snug text-slate-100">{shown.text}</span>
      <span className="shrink-0 text-[10px] font-semibold text-slate-500 mt-1">Tap to stop</span>
    </button>
  );
}
