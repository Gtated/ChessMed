/**
 * App-only: round 🔊 / 🔇 button wherever an animal can speak. It flips the one Animal voices switch
 * (cm_voices_on, voiceSettings.ts), so muting here mutes every screen and stays muted after a restart.
 * Muting cuts the voice off at once (guideVoice.ts listens) and hides the bubble / talking faces.
 * Separate from game sound switches (e.g. Square Sprint's beeps).
 */
import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { setVoicesOn, useVoicesOn } from '../shared/voice/voiceSettings';

export default function AnimalMuteButton({ className = '', small = false }: { className?: string; small?: boolean }) {
  const on = useVoicesOn();
  return (
    <button
      type="button"
      aria-label={on ? 'Mute animal voice' : 'Unmute animal voice'}
      aria-pressed={!on}
      onClick={(e) => { e.stopPropagation(); haptics.selection(); setVoicesOn(!on); }}
      className={`native-press shrink-0 w-11 h-11 flex items-center justify-center ${className}`}
    >
      <span className={`${small ? 'w-8 h-8' : 'w-9 h-9'} rounded-full flex items-center justify-center border ${on ? 'bg-slate-800/80 border-slate-700 text-amber-300' : 'bg-slate-800/50 border-slate-700/60 text-slate-500'}`}>
        {on ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
      </span>
    </button>
  );
}
