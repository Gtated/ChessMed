/**
 * App-only screens for voice packs (voicePacks.ts):
 *  - askVoicePack(lang) + <VoicePackHost/>: "Download Hindi voices (16 MB)? Wi-Fi is best." [Download] [Not now]
 *  - <VoiceLanguageList/>: More -> Animal voice language (Built in / Download · 16 MB / progress / Downloaded · Delete / Update · 0.4 MB)
 *  - <VoicePackBanner/>: once a day on Learn, when the chosen language isn't downloaded (or has an update)
 *  - <VoicePackProgress/>: a small progress strip (first-run tour)
 * Sizes always come from the pack's manifest, never hard-coded. App text stays English; only language names are not.
 */
import React, { useEffect, useState } from 'react';
import { Download, Check, X } from 'lucide-react';
import { haptics } from '../lib/haptics';
import { registerBackInterceptor } from './backButton';
import { setVoiceLang, VOICE_LANGUAGES, voiceLanguage, useVoicesOn, type VoiceLang, VOICE_SETTINGS_EVENT, voiceLang } from '../shared/voice/voiceSettings';
import { deletePack, downloadPack, formatMB, markPackDeclined, refreshPack, useVoicePack, type PackStatus } from './voicePacks';
import { speakBotLine } from '../shared/voice/botVoice';

const ASK_EVENT = 'cm:voice-pack-ask';
const BANNER_DAY_KEY = 'cm_vp_banner_day';

/** Opens the download question for a language's voice pack. */
export function askVoicePack(lang: string): void {
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: lang }));
}

const englishName = (lang: string) => voiceLanguage(lang)?.english || lang;
const sizeText = (s: PackStatus) => formatMB(s.state === 'update-available' ? s.needBytes : s.needBytes ?? s.totalBytes);

/** Mounted once (NativeShell): the download question sheet. */
export function VoicePackHost() {
  const [lang, setLang] = useState<string | null>(null);
  useEffect(() => {
    const open = (e: Event) => { const l = (e as CustomEvent<string>).detail; setLang(l); void refreshPack(l); };
    window.addEventListener(ASK_EVENT, open);
    return () => window.removeEventListener(ASK_EVENT, open);
  }, []);
  useEffect(() => (lang ? registerBackInterceptor(() => { markPackDeclined(lang); setLang(null); return true; }) : undefined), [lang]);
  if (!lang) return null;
  return <AskSheet lang={lang} onClose={() => setLang(null)} />;
}

function AskSheet({ lang, onClose }: { lang: string; onClose: () => void }) {
  const s = useVoicePack(lang);
  const name = englishName(lang);
  const update = s.state === 'update-available';
  const size = sizeText(s);
  const go = () => {
    haptics.medium();
    setVoiceLang(lang as VoiceLang);
    void downloadPack(lang);
    onClose();
  };
  const later = () => { haptics.selection(); markPackDeclined(lang); onClose(); };
  return (
    <div className="fixed inset-0 z-[110] bg-black/70 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={`Download ${name} voices`} onClick={later}>
      <div className="w-full max-w-md rounded-t-3xl bg-slate-900 border-t border-slate-700 px-5 pt-5" style={{ paddingBottom: 'calc(var(--sab, 0px) + 20px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <span className="shrink-0 w-11 h-11 rounded-2xl bg-amber-400/15 text-amber-300 flex items-center justify-center"><Download className="w-5 h-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold text-white leading-tight">
              {update ? `Update ${name} voices${size ? ` (${size})` : ''}?` : `Download ${name} voices${size ? ` (${size})` : ''}?`}
            </h2>
            <p className="mt-1 text-sm text-slate-400">Wi-Fi is best. Until it's done, the animals show their {name} words without a voice.</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" onClick={later} className="native-press py-3 rounded-xl bg-slate-800 text-slate-200 font-bold">Not now</button>
          <button type="button" onClick={go} className="native-press py-3 rounded-xl bg-amber-400 text-slate-950 font-black">{update ? 'Update' : 'Download'}</button>
        </div>
      </div>
    </div>
  );
}

/** A thin progress bar with "Hindi voices: 16 MB download". */
export function VoicePackProgress({ lang, className = '' }: { lang: string; className?: string }) {
  const s = useVoicePack(lang);
  if (s.state === 'built-in' || s.state === 'ready') return null;
  const name = englishName(lang);
  const label = s.state === 'downloading'
    ? `${name} voices: ${s.totalBytes ? `${formatMB(s.totalBytes)} download` : 'downloading'} · ${Math.round(s.progress * 100)}%`
    : s.failed ? `${name} voices: waiting for internet` : `${name} voices: ${formatMB(s.needBytes ?? s.totalBytes) || 'not'} downloaded`;
  return (
    <div className={className} aria-live="polite">
      <p className="text-[11px] font-semibold text-slate-400 text-left">{label}</p>
      <div className="mt-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full bg-amber-400 transition-[width] duration-300" style={{ width: `${Math.round(s.progress * 100)}%` }} />
      </div>
    </div>
  );
}

/** More -> Settings: one row per voice language. Picking one that isn't downloaded asks first. */
export function VoiceLanguageList() {
  const voices = useVoicesOn();
  const [lang, setLang] = useState<string>(voiceLang);
  useEffect(() => {
    const u = () => setLang(voiceLang());
    window.addEventListener(VOICE_SETTINGS_EVENT, u);
    VOICE_LANGUAGES.forEach((l) => { if (l.pack) void refreshPack(l.id); });
    return () => window.removeEventListener(VOICE_SETTINGS_EVENT, u);
  }, []);
  return (
    <ul role="radiogroup" aria-label="Animal voice language" className="mt-2 grid gap-2">
      {VOICE_LANGUAGES.map((l) => (
        <LangRow key={l.id} id={l.id} label={l.id === 'en' ? l.label : `${l.label} (${l.english})`} chosen={lang === l.id}
          onPick={(ready) => {
            haptics.selection();
            if (!ready) { askVoicePack(l.id); return; }
            setVoiceLang(l.id);
            if (voices) speakBotLine('bunny', 'game_start', 0); // a short sample in the chosen language
          }} />
      ))}
    </ul>
  );
}

function LangRow({ id, label, chosen, onPick }: { id: string; label: string; chosen: boolean; onPick: (ready: boolean) => void; key?: React.Key }) {
  const s = useVoicePack(id);
  const ready = s.state === 'built-in' || s.state === 'ready' || s.state === 'update-available';
  let right: React.ReactNode;
  if (s.state === 'built-in') right = <span className="text-xs text-slate-500">Built in</span>;
  else if (s.state === 'downloading') right = <span className="text-xs font-bold text-amber-300">{Math.round(s.progress * 100)}%</span>;
  else if (s.state === 'not-downloaded') right = (
    <button type="button" onClick={(e) => { e.stopPropagation(); haptics.selection(); askVoicePack(id); }} className="native-press text-xs font-bold text-amber-300">
      {s.failed ? 'Retry' : 'Download'}{s.totalBytes ? ` · ${formatMB(s.needBytes ?? s.totalBytes)}` : ''}
    </button>
  );
  else right = (
    <span className="flex items-center gap-2 text-xs">
      {s.state === 'update-available'
        ? <button type="button" onClick={(e) => { e.stopPropagation(); haptics.selection(); void downloadPack(id); }} className="native-press font-bold text-amber-300">Update{s.needBytes ? ` · ${formatMB(s.needBytes)}` : ''}</button>
        : <span className="text-slate-500">Downloaded</span>}
      <span className="text-slate-700">·</span>
      <button type="button" onClick={(e) => { e.stopPropagation(); haptics.selection(); void deletePack(id); }} className="native-press font-bold text-slate-400">Delete</button>
    </span>
  );
  return (
    <li>
      <div role="radio" aria-checked={chosen} tabIndex={0} onClick={() => onPick(ready)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onPick(ready); }}
        className={`native-press w-full rounded-xl px-3 py-2.5 border ${chosen ? 'border-amber-400/70 bg-amber-400/10' : 'border-slate-800 bg-slate-800/50'}`}>
        <div className="flex items-center gap-2.5">
          <span className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center ${chosen ? 'border-amber-400 bg-amber-400' : 'border-slate-600'}`}>
            {chosen && <Check className="w-3 h-3 text-slate-950" strokeWidth={4} />}
          </span>
          <span className="flex-1 min-w-0 text-sm font-semibold text-white truncate">{label}</span>
          {right}
        </div>
        {s.state === 'downloading' && (
          <div className="mt-2 h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div className="h-full rounded-full bg-amber-400 transition-[width] duration-300" style={{ width: `${Math.round(s.progress * 100)}%` }} />
          </div>
        )}
      </div>
    </li>
  );
}

/** Once a day (Learn): the chosen language's voices aren't downloaded yet, or an update is ready. */
export function VoicePackBanner({ className = '' }: { className?: string }) {
  const lang = voiceLang();
  const s = useVoicePack(lang);
  const today = new Date().toDateString();
  const [shownDay] = useState(() => { try { return localStorage.getItem(BANNER_DAY_KEY); } catch { return null; } });
  const [hidden, setHidden] = useState(false);
  const show = !hidden && shownDay !== today && (s.state === 'not-downloaded' || s.state === 'update-available');
  useEffect(() => { if (show) try { localStorage.setItem(BANNER_DAY_KEY, today); } catch { /* ignore */ } }, [show, today]);
  if (!show) return null;
  const name = englishName(lang);
  const size = sizeText(s);
  return (
    <div className={`flex items-center gap-2 rounded-2xl bg-slate-900 border border-amber-400/40 pl-3 pr-1.5 py-2 ${className}`} role="status">
      <Download className="w-4 h-4 text-amber-300 shrink-0" />
      <button type="button" onClick={() => { haptics.selection(); setHidden(true); askVoicePack(lang); }} className="native-press flex-1 min-w-0 text-left text-[13px] text-slate-200">
        {s.state === 'update-available' ? `New ${name} voices are ready. ` : `${name} voices aren't downloaded yet. `}
        <span className="font-bold text-amber-300">{s.state === 'update-available' ? 'Update' : 'Download'}{size ? ` (${size})` : ''}</span>
      </button>
      <button type="button" aria-label="Hide" onClick={() => setHidden(true)} className="native-press p-1.5 text-slate-500"><X className="w-4 h-4" /></button>
    </div>
  );
}
