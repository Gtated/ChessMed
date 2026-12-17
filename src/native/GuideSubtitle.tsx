/**
 * App-only: speech bubble for the animal guide voices (playGuide in guideVoice.ts).
 * While a line plays: the animal's talking face on the left, the line on the right (words light up as the
 * clip goes on) and the mute button, just above the bottom tabs. Tap the bubble to stop that line.
 * It slides away when the clip ends. Nothing shows while Animal voices is Off (nothing plays then).
 * During the app tour Bunny talks on the tour card instead, so the bubble stays hidden there.
 * Chess Basics (/play-zone/basics) shows Bear's bubble above the board instead, so it stays hidden there too.
 */
import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getVoiceLevel, stopAllVoices, useGuideSubtitle, voiceProgress, type GuideSubtitleLine } from '../shared/voice/guideVoice';
import AnimalFace from '../shared/ui/AnimalFace';
import AnimalMuteButton from './AnimalMuteButton';
import { haptics } from '../lib/haptics';
import { useVoicesOn } from '../shared/voice/voiceSettings';

/** How many words have been "spoken" so far (re-renders only when that number changes). */
function useSpokenWords(line: GuideSubtitleLine, words: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!line) return;
    setN(0);
    let raf = 0;
    const tick = () => {
      const { t, d } = voiceProgress();
      if (d > 0) setN(Math.min(words, Math.ceil((t / d) * words * 1.04)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [line, words]);
  return line ? n : words;
}

export default function GuideSubtitle({ navHidden }: { navHidden: boolean }) {
  const on = useVoicesOn();
  const { pathname } = useLocation();
  const live = useGuideSubtitle();
  // Keep the last line on screen while it slides out.
  const [shown, setShown] = useState<GuideSubtitleLine>(null);
  useEffect(() => { if (live) setShown(live); }, [live]);
  const words = shown ? shown.text.split(/\s+/).filter(Boolean) : [];
  const spoken = useSpokenWords(live, words.length);
  // The tour's Bunny, the lesson screen's Lion and Chess Basics' Bear show their own bubble.
  const inTour = !!shown && (shown.id.startsWith('tour-') || shown.id.startsWith('lesson:') || pathname.startsWith('/play-zone/basics'));
  const visible = !!live && !inTour;
  if (!shown || inTour || !on) return null; // muted: gone at once, no slide

  return (
    <div
      role="status"
      onClick={() => { haptics.light(); stopAllVoices(); }}
      onTransitionEnd={() => { if (!visible) setShown(null); }}
      className={`guide-subtitle fixed left-3 right-3 mx-auto max-w-md z-[70] flex items-center gap-2 rounded-2xl bg-slate-900/95 border border-amber-400/40 pl-1.5 pr-1 py-1.5 text-left shadow-xl shadow-black/50 transition-all duration-300 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none'}`}
      style={{ bottom: navHidden ? 'calc(var(--sab) + 12px)' : 'calc(64px + var(--sab) + 10px)' }}
    >
      <AnimalFace animal={shown.animal} getLevel={getVoiceLevel} size={88} className="shrink-0" />
      <p className="flex-1 min-w-0 py-1 text-sm leading-snug" aria-label={shown.text}>
        {words.map((w, k) => (
          <span key={k} className={`transition-colors duration-150 ${k < spoken ? 'text-white' : 'text-slate-500'}`}>{w}{k < words.length - 1 ? ' ' : ''}</span>
        ))}
      </p>
      <AnimalMuteButton small className="self-start" />
    </div>
  );
}
