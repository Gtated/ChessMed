import React, { useEffect, useRef, useState } from 'react';
import { usePlayAuth } from '../context/PlayAuthContext';
import { haptics } from '../lib/haptics';
import AnimalFace from '../shared/ui/AnimalFace';
import { getVoiceLevel, lessonText, playLessonLine, stopAllVoices } from '../shared/voice/guideVoice';
import { playSfx } from '../shared/voice/sfx';
import { registerBackInterceptor } from './backButton';
import { keepAwake } from '../shared/keepAwake';
import { streakDayMarks } from '../shared/progress/streakFreeze';
import { STREAK_LINES } from '../shared/voice/streakLines';
import { istDayKey } from '../shared/progress/time';
import {
  isCalm, markCelebrated, peekPending, setStreakShowing, subscribeStreakCelebration, takePending, type PendingCelebration,
} from '../shared/progress/streakCelebrationQueue';
import './streakCelebration.css';

/**
 * App-only: the daily streak celebration (owner-approved preview: Claude outputs/streak/streak-celebration-preview.html).
 * A sleepy grey flame (or one frozen in ice after a Streak Freeze day) that the child taps to light today's streak;
 * the number rolls from yesterday's streak to today's, the Lion cheers (voice + bubble), this week's row lights,
 * milestones (7 / 14 / 21 / 28) get a crown / sunglasses / fireworks / legend flame and their real reward chips.
 * Shown by <StreakCelebrationHost/> (NativeShell) at a calm moment, once a day (streakCelebrationQueue.ts).
 */

const FIRE = ['#fbbf24', '#f97316', '#fde68a', '#fb7185', '#7dd3fc'];
const GOLD = ['#fbbf24', '#fde68a', '#f59e0b', '#fff7ed'];
const LEGEND = ['#f472b6', '#a78bfa', '#fde047', '#fff'];
const RIBBON: Record<number, string> = { 7: 'ONE WEEK!', 14: 'TWO WEEKS!', 21: 'THREE WEEKS!', 28: 'STREAK LEGEND!' };
const DAY_MS = 86400000;

type Particle = { x: number; y: number; vx: number; vy: number; life: number; c: string; r: number; sq: boolean; g: number; fade: number };
type BurstOpt = { at?: [number, number]; up?: boolean; speed?: number; lift?: number; size?: number; sq?: boolean; g?: number; fade?: number };

function lineFor(d: PendingCelebration): { id: string; text: string } {
  const id = d.milestone ? `streak-${d.milestone}` : d.to === 1 ? 'streak-first' : d.freezeUsed ? 'streak-freeze' : 'streak-day';
  return STREAK_LINES.find((l) => l.id === id) || STREAK_LINES[0];
}

/** This IST week, Monday to Sunday, marked like Home (lit / frozen / missed); today is popped in later. */
function weekDays(d: PendingCelebration) {
  const todayKey = istDayKey(new Date());
  const todayMs = Date.parse(todayKey);
  const mondayMs = todayMs - ((new Date(todayMs).getUTCDay() + 6) % 7) * DAY_MS;
  const keys = Array.from({ length: 7 }, (_, i) => new Date(mondayMs + i * DAY_MS).toISOString().slice(0, 10));
  const marks = streakDayMarks(todayKey, d.to, d.frozenDays, keys);
  return keys.map((key, i) => {
    const today = key === todayKey;
    const m = today ? undefined : marks.get(key);
    return { key, today, lit: m === 'lit', frozen: m === 'frozen', missed: !m && !today && key < todayKey, label: 'MTWTFSS'[i] };
  });
}

export default function StreakCelebration({ data, onClose }: { data: PendingCelebration; onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [line] = useState(() => lineFor(data));
  const [days] = useState(() => weekDays(data));
  const m = data.milestone;
  const prizes: [string, string][] = [];
  if (data.bonusXp > 0) prizes.push([`+${data.bonusXp} XP`, '']);
  if (data.badge && m) prizes.push([`${m}-day badge`, '']);
  if (data.freezeEarned) prizes.push(['+1 Streak Freeze', 'ice']);

  // Keep the screen on while it is open.
  useEffect(() => { keepAwake(true); return () => keepAwake(false); }, []);
  // Android back = Continue.
  useEffect(() => registerBackInterceptor(() => { closeRef.current(); return true; }), []);

  // The whole show, ported 1:1 from the preview (Web Animations API + a particle canvas, no libraries).
  useEffect(() => {
    const root = rootRef.current!;
    const fx = fxRef.current!;
    const $ = <T extends Element = HTMLElement>(k: string) => root.querySelector(`[data-k="${k}"]`) as unknown as T;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers: number[] = [];
    let loops: (Animation | undefined)[] = [];
    let state: 'idle' | 'sleep' | 'ice' | 'busy' | 'lit' = 'idle';
    let taps = 0;
    let cool = false;
    let dead = false;
    const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(() => { if (!dead) f(); }, ms)); };
    const anim = (el: Element | null, kf: Keyframe[], o: KeyframeAnimationOptions): Animation | undefined => {
      if (reduced || !el) return undefined;
      try { return el.animate(kf, o); } catch { return undefined; }
    };
    const attr = (k: string, name: string, v: string | number) => $(k)?.setAttribute(name, String(v));

    // ---- particles ----
    const ctx = fx.getContext('2d');
    let parts: Particle[] = [];
    let raf = 0;
    const dpr = window.devicePixelRatio || 1;
    const sizeFx = () => { fx.width = window.innerWidth * dpr; fx.height = window.innerHeight * dpr; };
    sizeFx();
    const stageXY = (): [number, number] => {
      const s = $('stage').getBoundingClientRect();
      return [(s.left + s.width / 2) * dpr, (s.top + s.height * 0.45) * dpr];
    };
    const tick = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, fx.width, fx.height);
      parts = parts.filter((p) => p.life > 0);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += p.g * dpr; p.vx *= 0.985; p.life -= p.fade;
        ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
        if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 12); ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); }
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      raf = parts.length && !dead ? requestAnimationFrame(tick) : 0;
    };
    const burst = (n: number, cols: string[], opt: BurstOpt = {}) => {
      if (reduced || !ctx) return;
      const [cx, cy] = opt.at || stageXY();
      for (let i = 0; i < n; i++) {
        const a = opt.up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.2 : Math.random() * Math.PI * 2;
        const s = (opt.speed || 5) * (0.4 + Math.random()) * dpr;
        parts.push({
          x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opt.lift ?? 2) * dpr, life: 1, c: cols[i % cols.length],
          r: (opt.size || 3) * (0.6 + Math.random() * 0.8) * dpr, sq: !!opt.sq && i % 2 === 0, g: opt.g ?? 0.18, fade: opt.fade || 0.012,
        });
      }
      if (!raf) tick();
    };

    // ---- flame looks ----
    const setLegend = () => {
      attr('fo0', 'stop-color', '#fef9c3'); attr('fo1', 'stop-color', '#f472b6');
      attr('fo2', 'stop-color', '#7c3aed'); attr('fi1', 'stop-color', '#fde047');
      root.classList.add('legend');
    };
    // Sunglasses fully cover the eyes: while they're on, both eye groups stay hidden.
    const eyes = (shut: boolean) => {
      if (cool) shut = false;
      attr('eyesOpen', 'opacity', shut || cool ? 0 : 1);
      attr('eyesShut', 'opacity', shut && !cool ? 1 : 0);
    };

    // ---- 1) the flame arrives asleep (or frozen in ice) ----
    const ice = data.freezeUsed;
    later(60, () => root.classList.add('on'));
    later(150, () => {
      const stage = $('stage');
      stage.classList.add('sleep'); eyes(true);
      anim(stage, [{ transform: 'translateY(60px) scale(.3)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.05)', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.2,1.4,.4,1)' });
      if (ice) {
        attr('iceG', 'opacity', 1); stage.classList.add('frozen'); $('hint').textContent = 'Tap 3 times to break the ice!';
      } else {
        attr('zz', 'opacity', 1);
        loops.push(anim($('zz'), [{ transform: 'translateY(0)', opacity: 0.3 }, { transform: 'translateY(-8px)', opacity: 1 }, { transform: 'translateY(0)', opacity: 0.3 }], { duration: 1600, iterations: Infinity }));
        $('hint').textContent = 'Tap to light today!';
      }
      loops.push(anim($('flame'), [{ transform: 'scale(1,1)' }, { transform: 'scale(1.03,.97)' }, { transform: 'scale(1,1)' }], { duration: 1800, iterations: Infinity }));
      state = ice ? 'ice' : 'sleep';
    });
    later(800, () => $('hint').classList.add('on'));
    // Lights by itself if nobody taps (reduced motion: after 1 s).
    later(reduced ? 1000 : ice ? 6000 : 3500, () => { if (state === 'sleep' || state === 'ice') light(); });

    const tapIce = () => {
      taps++;
      haptics.light();
      anim($('stage'), [{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 180 });
      burst(14, ['#e0f2fe', '#7dd3fc', '#fff'], { speed: 4, size: 3 });
      if (taps === 1) attr('crack1', 'opacity', 1);
      if (taps === 2) attr('crack2', 'opacity', 1);
      if (taps >= 3) {
        state = 'busy';
        attr('iceG', 'opacity', 0); $('stage').classList.remove('frozen');
        burst(50, ['#e0f2fe', '#7dd3fc', '#bae6fd', '#fff'], { speed: 7, size: 4, sq: true });
        $('hint').textContent = 'Brrr!'; eyes(false);
        anim($('flame'), Array.from({ length: 10 }, (_, i) => ({ transform: `translateX(${i % 2 ? 4 : -4}px)` })), { duration: 700 });
        later(800, light);
      }
    };

    // ---- 2) light it ----
    const light = () => {
      if (state === 'lit') return;
      state = 'lit';
      $('hint').classList.remove('on');
      attr('zz', 'opacity', 0); attr('iceG', 'opacity', 0);
      $('stage').classList.remove('sleep', 'frozen'); eyes(false);
      $('glow').style.opacity = '1';
      haptics.success();
      playSfx('complete');
      if (m === 28) setLegend();
      anim($('flame'), [{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 650, easing: 'ease-out' });
      loops.forEach((a) => a?.cancel()); loops = [];
      loops.push(anim($('outer'), [{ transform: 'scale(1,1)' }, { transform: 'scale(1.05,.95)' }, { transform: 'scale(.96,1.05)' }, { transform: 'scale(1,1)' }], { duration: 900, iterations: Infinity }));
      loops.push(anim($('inner'), [{ transform: 'translateY(0)' }, { transform: 'translateY(-3px)' }, { transform: 'translateY(0)' }], { duration: 600, iterations: Infinity }));
      burst(m ? 70 : 40, m === 28 ? LEGEND : FIRE, { speed: 6, sq: !!m });
      $('num').style.opacity = '1';
      later(250, () => { $('n1').style.transform = 'translateY(-90px)'; $('n2').style.transform = 'translateY(-90px)'; });
      later(700, () => $('lab').classList.add('show'));
      let t = 900;
      if (m) { later(t, () => { $('ribbon').classList.add('show'); special(m); }); t += 1300; }
      later(t, () => {
        $('say').classList.add('show');
        anim($('lion'), [{ transform: 'rotate(0)' }, { transform: 'rotate(-12deg) translateY(-4px)' }, { transform: 'rotate(12deg)' }, { transform: 'rotate(0)' }], { duration: 700, iterations: m ? 3 : 1 });
        playLessonLine(line.id, 'lion', line.text);
      });
      later(t + 300, () => $('week').classList.add('show'));
      later(t + 700, () => {
        const d = $('today');
        if (!d) return;
        d.classList.add('lit', 'pop');
        const i = d.querySelector('i'); if (i) i.textContent = '🔥';
      });
      if (prizes.length) later(t + 1000, () => { $('prize').classList.add('show'); burst(40, GOLD, { speed: 5, sq: true }); });
      later(t + (prizes.length ? 1400 : 1000), () => $('btn').classList.add('show'));
    };

    // ---- milestones ----
    const special = (ms: number) => {
      if (ms === 7) { // the King's crown drops on
        attr('crown', 'opacity', 1);
        anim($('crown'), [{ transform: 'translateY(-120px) rotate(-20deg)' }, { transform: 'translateY(6px) rotate(4deg)' }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,1.5,.5,1)' });
        later(650, () => burst(40, GOLD, { speed: 4, sq: true }));
      }
      if (ms === 14) { // cool sunglasses + a little dance
        attr('shades', 'opacity', 1);
        anim($('shades'), [{ transform: 'translateY(-70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'ease-out' });
        later(reduced ? 0 : 380, () => { cool = true; eyes(false); });
        later(500, () => anim($('flame'), [{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(0)' }], { duration: 900 }));
      }
      if (ms === 21) { // fireworks across the top
        const W = fx.width, H = fx.height;
        const cols = [['#f472b6', '#fde047'], ['#7dd3fc', '#a78bfa'], ['#fbbf24', '#fb7185']];
        ([[0.25, 0.14], [0.75, 0.12], [0.5, 0.06], [0.2, 0.3], [0.8, 0.28]] as const).forEach(([x, y], i) =>
          later(i * 260, () => burst(45, cols[i % 3], { at: [W * x, H * y], speed: 5, g: 0.06, fade: 0.018, lift: 0 })));
      }
      if (ms === 28) { // legend: crown + glasses + rainbow rain
        attr('crown', 'opacity', 1); attr('shades', 'opacity', 1); cool = true; eyes(false);
        anim($('crown'), [{ transform: 'translateY(-120px)' }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.3,1.5,.5,1)' });
        for (let i = 0; i < 4; i++) later(i * 300, () => burst(40, ['#f472b6', '#a78bfa', '#fde047', '#7dd3fc', '#fff'], { at: [fx.width * Math.random(), -10], speed: 2, g: 0.12, sq: true, up: false, lift: -2 }));
      }
    };

    // ---- 3) taps on the flame ----
    const tapFlame = () => {
      if (state === 'sleep') { light(); return; }
      if (state === 'ice') { tapIce(); return; }
      if (state !== 'lit') return;
      haptics.light();
      eyes(true); later(350, () => eyes(false));
      anim($('flame'), [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-26px) scale(1.08,.94)' }, { transform: 'translateY(0) scale(1.06,.92)' }, { transform: 'none' }], { duration: 500, easing: 'ease-out' });
      burst(12, m === 28 ? ['#f472b6', '#a78bfa', '#fde047'] : FIRE, { speed: 3, size: 2.5 });
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapFlame(); } };
    // The pupils follow the finger.
    const onMove = (e: PointerEvent) => {
      const r = $('stage').getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 120));
      const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.6)) / 120));
      attr('pupils', 'transform', `translate(${dx * 3} ${dy * 2})`);
    };
    const stage = $('stage');
    stage.addEventListener('click', tapFlame);
    stage.addEventListener('keydown', onKey as EventListener);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerdown', onMove);
    window.addEventListener('resize', sizeFx);
    return () => {
      dead = true;
      timers.forEach((t) => window.clearTimeout(t));
      loops.forEach((a) => a?.cancel());
      if (raf) cancelAnimationFrame(raf);
      stage.removeEventListener('click', tapFlame);
      stage.removeEventListener('keydown', onKey as EventListener);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerdown', onMove);
      window.removeEventListener('resize', sizeFx);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => { haptics.light(); stopAllVoices(); onClose(); };

  return (
    <div ref={rootRef} className="sc-root" role="dialog" aria-modal="true" aria-label="Daily streak">
      <div className="sc-col">
        <div data-k="glow" className="sc-glow" />
        <div data-k="stage" className="sc-stage" role="button" tabIndex={0} aria-label="Light today's streak">
          <svg viewBox="-70 -95 140 170" aria-hidden="true">
            <defs>
              <radialGradient id="sc-fo" cx="50%" cy="70%" r="65%"><stop data-k="fo0" offset="0" stopColor="#fde68a" /><stop data-k="fo1" offset=".45" stopColor="#fb923c" /><stop data-k="fo2" offset="1" stopColor="#ea580c" /></radialGradient>
              <radialGradient id="sc-fi" cx="50%" cy="75%" r="60%"><stop offset="0" stopColor="#fff7ed" /><stop data-k="fi1" offset="1" stopColor="#fbbf24" /></radialGradient>
              <linearGradient id="sc-ice" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e0f2fe" stopOpacity=".9" /><stop offset="1" stopColor="#38bdf8" stopOpacity=".6" /></linearGradient>
            </defs>
            <g data-k="flame" className="sc-flame">
              <g data-k="outer"><path d="M0 -74 C18 -46 46 -30 46 4 C46 38 24 60 0 60 C-24 60 -46 38 -46 4 C-46 -18 -30 -30 -24 -50 C-14 -36 -10 -30 -6 -26 C-8 -44 -6 -58 0 -74Z" fill="url(#sc-fo)" /></g>
              <g data-k="inner"><path d="M0 -26 C10 -10 24 0 24 20 C24 40 12 50 0 50 C-12 50 -24 40 -24 20 C-24 6 -14 -4 -10 -16 C-6 -8 -4 -6 -2 -4 C-4 -14 -4 -20 0 -26Z" fill="url(#sc-fi)" /></g>
              <g data-k="eyesOpen"><g data-k="pupils"><circle cx="-9" cy="22" r="4.5" fill="#7c2d12" /><circle cx="9" cy="22" r="4.5" fill="#7c2d12" /></g></g>
              <g data-k="eyesShut" opacity="0"><path d="M-14 22 Q-9 18 -4 22 M4 22 Q9 18 14 22" stroke="#7c2d12" strokeWidth="3" fill="none" strokeLinecap="round" /></g>
              <path d="M-7 32 Q0 38 7 32" stroke="#7c2d12" strokeWidth="3" fill="none" strokeLinecap="round" />
              <g data-k="zz" opacity="0" fontFamily="'Baloo 2', ui-rounded, sans-serif" fontWeight="800" fill="#cbd5e1"><text x="26" y="-30" fontSize="16">z</text><text x="38" y="-46" fontSize="20">Z</text></g>
              <g data-k="shades" opacity="0"><path d="M-27 19 H27" stroke="#0f172a" strokeWidth="3" /><rect x="-26" y="12" width="22" height="17" rx="6" fill="#0f172a" /><rect x="4" y="12" width="22" height="17" rx="6" fill="#0f172a" /><path d="M-21 16 l7 0 M9 16 l7 0" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".8" /></g>
              <g data-k="crown" opacity="0"><path d="M-26 -58 L-30 -86 L-14 -72 L0 -92 L14 -72 L30 -86 L26 -58 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="3" strokeLinejoin="round" /><rect x="-27" y="-62" width="54" height="8" rx="3" fill="#f59e0b" stroke="#b45309" strokeWidth="2" /><circle cx="0" cy="-74" r="4" fill="#ef4444" /><path d="M-3 -100 h6 M0 -103 v6" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" /></g>
            </g>
            <g data-k="iceG" opacity="0">
              <rect x="-58" y="-84" width="116" height="150" rx="16" fill="url(#sc-ice)" stroke="#e0f2fe" strokeWidth="3" />
              <path d="M-46 -70 L-30 -76 M40 -40 L48 -20" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
              <path data-k="crack1" opacity="0" d="M-10 -84 L-4 -50 L-18 -30 L-6 -6" stroke="#fff" strokeWidth="3" fill="none" />
              <path data-k="crack2" opacity="0" d="M58 0 L30 6 L22 26 L-8 30 L-30 50" stroke="#fff" strokeWidth="3" fill="none" />
            </g>
          </svg>
          <div data-k="hint" className="sc-hint" />
        </div>
        <div data-k="num" className="sc-num" aria-live="polite" aria-label={`${data.to} day streak`}>
          <span data-k="n1">{data.from}</span><span data-k="n2">{data.to}</span>
        </div>
        <div data-k="lab" className="sc-lab">day streak!</div>
        {m && <div data-k="ribbon" className="sc-ribbon">{RIBBON[m]}</div>}
        <div data-k="say" className="sc-say">
          <div data-k="lion" className="sc-lion"><AnimalFace animal="lion" getLevel={getVoiceLevel} size={52} motion="blink" /></div>
          <div className="sc-bub">{lessonText(line.id, line.text)}</div>
        </div>
        <div data-k="week" className="sc-week">
          {days.map((d) => (
            <div key={d.key} data-k={d.today ? 'today' : undefined} className={`sc-d ${d.frozen ? 'fr' : d.lit ? 'lit' : d.missed ? 'miss' : ''} ${d.today ? 'today' : ''}`}>
              <i>{d.frozen ? '❄' : d.lit ? '✓' : d.missed ? '✕' : ''}</i><b>{d.label}</b>
            </div>
          ))}
        </div>
        {prizes.length > 0 && (
          <div data-k="prize" className="sc-prize">
            {prizes.map(([t, c]) => <span key={t} className={`sc-chip ${c}`}>{t}</span>)}
          </div>
        )}
        <button data-k="btn" className="sc-btn native-press" onClick={close}>Continue</button>
      </div>
      <canvas ref={fxRef} className="sc-fx" style={{ width: '100vw', height: '100vh' }} />
    </div>
  );
}

/**
 * Mounted once in NativeShell: shows the waiting celebration at a calm moment (a result screen called
 * streakCalmPoint()) or, as a fallback, when the player moves to a tab screen. Signed-in accounts only.
 */
export function StreakCelebrationHost({ pathname, calmRoute }: { pathname: string; calmRoute: boolean }) {
  const { user } = usePlayAuth();
  const [open, setOpen] = useState<PendingCelebration | null>(null);
  const uid = user && !user.isAnonymous ? user.uid : null;
  const openRef = useRef(open);
  openRef.current = open;

  const tryShow = useRef<(routeCalm: boolean) => void>(() => {});
  tryShow.current = (routeCalm: boolean) => {
    if (openRef.current) return;
    const p = peekPending();
    if (!p) return;
    if (!uid || p.uid !== uid) { takePending(); return; } // guest / another account: never
    if (!routeCalm && !isCalm()) return;
    takePending();
    markCelebrated(uid);
    setOpen(p);
  };

  useEffect(() => subscribeStreakCelebration(() => tryShow.current(false)), []);
  // Fallback: the next move to a tab screen.
  useEffect(() => { if (calmRoute) tryShow.current(true); }, [pathname, calmRoute]);
  useEffect(() => { setStreakShowing(!!open); }, [open]);

  if (!open) return null;
  return <StreakCelebration data={open} onClose={() => setOpen(null)} />;
}
