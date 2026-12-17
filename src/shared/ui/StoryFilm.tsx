import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import AnimalFace from './AnimalFace';
import type { BotAnimal } from '../voice/animalVoices';
import { getVoiceLevel, playStoryClip, stopAllVoices, storyClipsExist, storyLang } from '../voice/guideVoice';
import { voicesOn } from '../voice/voiceSettings';
import { filmTimeFor, type StoryFilm } from '../learn/storyFilms';
import { haptics } from '../../lib/haptics';

/**
 * App-only: a Learn story film (storyFilms.ts). LessonScreen shows it INSTEAD of the board while the story plays.
 *  - The film is public/films/<film>.html in a same-origin iframe (no sandbox). It never plays by itself:
 *    this screen owns the clock and seeks it every frame (window.filmSeek, or postMessage {type:'seek'}).
 *  - Voice: the covered steps' EXISTING clips, one after another at their `start` in public/films/<film>.cues.json.
 *    Story time = clip start + audio.currentTime; film time = filmTimeFor(...). Caption = last cue passed.
 *    After the last clip, the film runs on its own clock from talkEnd to end (definition card), then "Let's play".
 *  - Fallback (voices off, clip / cues missing, audio fails or muted): film time = real time, captions from FILM.starts.
 *    The film must say filmReady within 3 s, otherwise onDone(false) (the lesson plays its old steps).
 *  - Tap the film = pause / resume. Going to the background pauses; coming back resumes.
 *  - The story counts as watched (cm_film_seen_<lessonId>) once the talking part is over; only then is Skip shown.
 */
type Cues = { clips: { id: string; start: number }[]; cues: number[]; duration: number };
type FilmInfo = { starts: number[]; talkEnd: number; end: number };
type FilmWin = Window & { FILM?: FilmInfo; filmSeek?: (t: number) => void; filmSetLang?: (l: string) => void };

const seenKey = (lessonId: string) => `cm_film_seen_${lessonId}`;
export function filmSeen(lessonId: string): boolean {
  try { return localStorage.getItem(seenKey(lessonId)) === '1'; } catch { return false; }
}

const validFilm = (f: unknown): f is FilmInfo => {
  const x = f as FilmInfo | undefined;
  return !!x && Array.isArray(x.starts) && x.starts.length > 0 && typeof x.talkEnd === 'number' && typeof x.end === 'number';
};

export default function StoryFilmPlayer({ story, animal, onDone }: {
  story: StoryFilm; animal: BotAnimal; onDone: (watched: boolean) => void;
}) {
  const [lang] = useState(() => storyLang(story.covers));
  const [canSkip] = useState(() => filmSeen(story.lessonId));
  const [line, setLine] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ended, setEnded] = useState(false);
  const [voiced, setVoiced] = useState(false); // the teacher's voice is playing the story (caption shown bright)
  const frameRef = useRef<HTMLIFrameElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const pauseRef = useRef<(p: boolean) => void>(() => {});

  useEffect(() => {
    const s = {
      film: null as FilmInfo | null,
      cues: null as Cues | null,
      cuesDone: false,
      started: false,
      dead: false,
      mode: 'clock' as 'voice' | 'clock',
      clip: 0,
      voice: null as { audio: HTMLAudioElement; mine: () => boolean } | null,
      waitingClip: false,
      gapUntil: 0,
      gapLeft: 0,
      base: 0, // clock mode: film time = base + (now - since) while running
      since: 0,
      filmT: 0,
      line: 0,
      paused: false,
      bgPaused: false,
      ended: false,
    };
    const win = () => frameRef.current?.contentWindow as FilmWin | null | undefined;

    const show = (t: number, lineIdx: number) => {
      s.filmT = t;
      const w = win();
      try {
        if (w?.filmSeek) w.filmSeek(t);
        else w?.postMessage({ type: 'seek', t }, '*');
      } catch { /* film gone */ }
      if (barRef.current && s.film) barRef.current.style.width = `${Math.min(100, (t / s.film.end) * 100)}%`;
      if (lineIdx !== s.line) { s.line = lineIdx; setLine(lineIdx); }
    };
    const lastPassed = (marks: number[], t: number) => {
      let i = 0;
      for (let j = 0; j < marks.length; j++) if (t >= marks[j]) i = j;
      return i;
    };
    const markSeen = () => { try { localStorage.setItem(seenKey(story.lessonId), '1'); } catch { /* ignore */ } };
    const toClock = (fromT: number) => {
      s.mode = 'clock'; s.voice = null; s.gapUntil = 0; s.waitingClip = false;
      s.base = fromT; s.since = performance.now();
      setVoiced(false);
    };

    const startClip = async (i: number) => {
      const c = s.cues!;
      s.clip = i; s.waitingClip = true;
      const v = await playStoryClip(c.clips[i].id, lang);
      if (s.dead || s.mode !== 'voice') return;
      s.waitingClip = false;
      if (!v) { console.warn('[film] clip could not play, film runs on its own:', c.clips[i].id); toClock(s.filmT); return; }
      s.voice = v;
      setVoiced(true);
      if (s.paused) { try { v.audio.pause(); } catch { /* ignore */ } }
    };

    const begin = () => {
      if (s.started || !s.film || !s.cuesDone || s.dead) return;
      s.started = true;
      if (voicesOn() && s.cues && storyClipsExist(story.covers, lang)) { s.mode = 'voice'; startClip(0); }
      else toClock(0);
    };

    const finish = () => {
      if (s.ended) return;
      s.ended = true;
      markSeen();
      setEnded(true);
      setVoiced(false);
    };

    let raf = 0;
    const tick = () => {
      if (s.dead) return;
      raf = requestAnimationFrame(tick);
      if (!s.started || s.ended || s.paused || !s.film) return;
      const f = s.film;
      if (s.mode === 'voice') {
        const c = s.cues!;
        if (s.waitingClip) return; // hold the picture until the clip really plays
        if (s.gapUntil) {
          if (performance.now() < s.gapUntil) return; // the short pause between two clips: picture held
          s.gapUntil = 0;
          startClip(s.clip + 1);
          return;
        }
        const v = s.voice;
        if (!v || !v.mine()) { toClock(s.filmT); return; } // muted or cut off: the film goes on by itself
        const a = v.audio;
        if (a.ended) {
          if (s.clip + 1 < c.clips.length) {
            const next = c.clips[s.clip + 1].start;
            const gap = next - (c.clips[s.clip].start + (isFinite(a.duration) ? a.duration : 0));
            s.voice = null;
            s.gapUntil = performance.now() + Math.max(0, Math.min(2, gap)) * 1000;
            show(filmTimeFor(next, c.cues, c.duration, f.starts, f.talkEnd), lastPassed(c.cues, next));
            return;
          }
          markSeen();
          toClock(f.talkEnd); // the story is told: the definition card pops in on the film's own clock
          return;
        }
        const storyT = c.clips[s.clip].start + a.currentTime;
        show(filmTimeFor(storyT, c.cues, c.duration, f.starts, f.talkEnd), lastPassed(c.cues, storyT));
        return;
      }
      const t = s.base + (performance.now() - s.since) / 1000;
      if (t >= f.talkEnd) markSeen();
      if (t >= f.end) { show(f.end, f.starts.length - 1); finish(); return; }
      show(t, lastPassed(f.starts, Math.min(t, f.talkEnd)));
    };
    raf = requestAnimationFrame(tick);

    const setPause = (p: boolean) => {
      if (s.paused === p || s.ended || !s.started) return;
      const now = performance.now();
      if (p) {
        if (s.mode === 'clock') s.base += (now - s.since) / 1000;
        if (s.gapUntil) s.gapLeft = Math.max(0, s.gapUntil - now);
        if (s.voice?.mine()) { try { s.voice.audio.pause(); } catch { /* ignore */ } }
      } else {
        if (s.mode === 'clock') s.since = now;
        if (s.gapUntil) s.gapUntil = now + s.gapLeft;
        if (s.voice?.mine()) s.voice.audio.play().catch(() => { toClock(s.filmT); });
      }
      s.paused = p;
      setPaused(p);
    };
    pauseRef.current = setPause;

    // The film: ready when it says so (postMessage) or when its page has loaded with window.FILM.
    const ready = (f?: unknown) => {
      if (s.film || s.dead) return;
      const w = win();
      const info = validFilm(f) ? f : validFilm(w?.FILM) ? w!.FILM! : null;
      if (!info) return;
      s.film = info;
      try {
        if (w?.filmSetLang) w.filmSetLang(lang);
        else w?.postMessage({ type: 'lang', lang }, '*');
      } catch { /* ignore */ }
      show(0, 0);
      begin();
    };
    const onMsg = (e: MessageEvent) => {
      if (e.source !== win()) return;
      const d = e.data as { type?: string; film?: unknown } | null;
      if (d && d.type === 'filmReady') ready(d.film);
    };
    window.addEventListener('message', onMsg);
    const frame = frameRef.current;
    const onLoad = () => ready();
    frame?.addEventListener('load', onLoad);
    ready(); // already loaded (cached)
    const giveUp = window.setTimeout(() => {
      if (!s.film && !s.dead) { console.warn('[film] film did not load, playing the lesson steps'); doneRef.current(false); }
    }, 3000);

    // Timings for the voice; anything wrong = the film runs on its own clock.
    fetch(`/films/${story.film}.cues.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const c = j?.[lang] as Cues | undefined;
        const ok = !!c && Array.isArray(c.clips) && Array.isArray(c.cues) && typeof c.duration === 'number'
          && c.clips.map((x) => x.id).join() === story.covers.join() && c.cues.length === story.lines[lang].length;
        s.cues = ok ? c! : null;
        if (!ok) console.warn('[film] cues missing or do not match, film runs on its own clock');
      })
      .catch(() => { s.cues = null; })
      .finally(() => { s.cuesDone = true; begin(); });

    // App to the background: pause; back: go on.
    const onVis = () => {
      if (document.hidden) { if (!s.paused) { setPause(true); s.bgPaused = s.paused; } }
      else if (s.bgPaused) { s.bgPaused = false; setPause(false); }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      s.dead = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(giveUp);
      window.removeEventListener('message', onMsg);
      frame?.removeEventListener('load', onLoad);
      document.removeEventListener('visibilitychange', onVis);
      stopAllVoices();
    };
  }, [story, lang]);

  const lines = story.lines[lang];
  const caption = lines[Math.min(line, lines.length - 1)] || '';
  const hi = lang === 'hi';

  const close = () => { stopAllVoices(); doneRef.current(true); };

  return (
    <div className="mx-4 mt-1">
      {/* The film. Taps go to the wrapper (the iframe ignores them). Width is capped so short phones still fit the teacher + the button. */}
      <div
        className="relative mx-auto w-full overflow-hidden rounded-2xl bg-[#0b1220] native-press"
        style={{ aspectRatio: '360 / 440', maxWidth: 'calc((100dvh - 330px - var(--sat, 0px) - var(--sab, 0px)) * 360 / 440)', minWidth: 220 }}
        onClick={() => { if (ended) return; haptics.selection(); pauseRef.current(!paused); }}
        role="button" aria-label={paused ? 'Play the story' : 'Pause the story'}
      >
        <iframe
          ref={frameRef}
          src={`/films/${story.film}.html`}
          title={hi ? 'कहानी' : 'Story'}
          className="absolute inset-0 w-full h-full border-0"
          style={{ pointerEvents: 'none' }}
        />
        {paused && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
            <span className="w-16 h-16 rounded-full bg-slate-900/90 border border-white/20 flex items-center justify-center">
              <Play className="w-8 h-8 text-white fill-white ml-1" />
            </span>
          </div>
        )}
        {!paused && !ended && (
          <span className="pointer-events-none absolute left-2 top-2 w-7 h-7 rounded-full bg-black/30 flex items-center justify-center">
            <Pause className="w-3.5 h-3.5 text-white/70" />
          </span>
        )}
        {canSkip && !ended && (
          <button
            onClick={(e) => { e.stopPropagation(); haptics.light(); close(); }}
            className="native-press absolute right-2 top-2 px-3 py-1.5 rounded-full bg-black/55 border border-white/20 text-xs font-bold text-white flex items-center gap-1"
          >
            {hi ? 'छोड़ें' : 'Skip'} <SkipForward className="w-3.5 h-3.5" />
          </button>
        )}
        {/* Thin progress bar */}
        <div className="pointer-events-none absolute left-0 right-0 bottom-0 h-1 bg-black/40">
          <div ref={barRef} className="h-full bg-amber-400" style={{ width: '0%' }} />
        </div>
      </div>

      {/* The teacher (Lion / Bear / Fox) + the caption line, same bubble as the lesson */}
      <div className="mt-3 flex items-start gap-2">
        <div className="shrink-0 -ml-1"><AnimalFace animal={animal} getLevel={getVoiceLevel} size={64} /></div>
        <div className="relative flex-1 min-w-0 rounded-2xl rounded-tl-md bg-slate-900/90 border border-amber-400/30 px-3 py-2">
          <p className={`text-sm leading-snug line-clamp-3 ${voiced ? 'text-white' : 'text-slate-300'}`}
            style={{ height: 'calc(3 * 1.375 * 0.875rem)' }} aria-live="polite">{caption}</p>
        </div>
      </div>

      {ended && (
        <button
          onClick={() => { haptics.light(); close(); }}
          className="native-press mt-4 w-full py-4 rounded-2xl bg-green-500 text-slate-950 text-lg font-extrabold lesson-star-pop"
        >
          {hi ? 'चलिए खेलें ▶' : "Let's play ▶"}
        </button>
      )}
    </div>
  );
}
