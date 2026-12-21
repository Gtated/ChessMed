/**
 * Website-only: "Get the app" strip at the top of Learn and Playzone. Never shown inside the Android app (the app
 * does not render WebScreens) or on iPhone / iPad (the app is Android-only). The ✕ hides it for 7 days.
 */
import React, { useState } from 'react';
import { Smartphone, X, Flame, Volume2 } from 'lucide-react';

const GOOGLE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.chessmed.twa&referrer=utm_source%3Dchessmed.com%26utm_medium%3Dweb_banner';
const HIDE_KEY = 'cm-app-banner-hidden-until';

function hiddenNow(): boolean {
  try {
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return true;
    return Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now();
  } catch { return false; }
}

export default function WebAppBanner() {
  const [hidden, setHidden] = useState(hiddenNow);
  if (hidden) return null;
  const close = () => {
    try { localStorage.setItem(HIDE_KEY, String(Date.now() + 7 * 24 * 3600 * 1000)); } catch { /* private mode */ }
    setHidden(true);
  };
  return (
    <div className="web-app-banner mx-4 mt-3 mb-1 relative overflow-hidden rounded-[18px] border border-[#22c55e]/40 bg-gradient-to-r from-[#22c55e]/20 via-[#111a2e] to-[#111a2e] px-4 py-3 flex items-center gap-3">
      <span className="shrink-0 w-11 h-11 rounded-xl bg-[#22c55e] text-[#0b1220] flex items-center justify-center shadow-[0_3px_0_#15803d]">
        <Smartphone className="w-6 h-6" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-white leading-tight truncate">Get the free ChessMed app</span>
        <span className="hidden xl:flex items-center gap-3 mt-0.5 text-xs text-slate-300 whitespace-nowrap">
          <span className="inline-flex items-center gap-1"><Volume2 className="w-3.5 h-3.5 text-[#22c55e]" /> Lessons with voices</span>
          <span className="inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-orange-400" /> Daily streak reminders</span>
          <span>Same account &amp; XP</span>
        </span>
        <span className="xl:hidden block text-xs text-slate-300 truncate">Voices, streak reminders, same account</span>
      </span>
      <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer"
        className="game-btn shrink-0 whitespace-nowrap px-4 py-2.5 bg-[#22c55e] text-[#0b1220] text-sm shadow-[0_4px_0_#15803d]">
        <span className="hidden sm:inline">Get it on </span>Google Play
      </a>
      <button onClick={close} aria-label="Hide"
        className="shrink-0 -mr-1 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
