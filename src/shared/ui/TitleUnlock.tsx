/**
 * The title celebration (CM, FM, IM, GM, Super GM), shown once per title on this device.
 * Titles unlock by XP (titles.tsx, since 1.2.8). When a player's XP passes a title's threshold for the first time:
 *  1. "Title unlocked" (full screen): the red title plate zooms in with a gold glow, light rays, two confetti bursts,
 *     "You're now a CM!", the Lion cheers (voice clip, English or Hindi, only if voices are on) and the next goal.
 *  2. "Certificate unlocked": the certificate slides out of a gold envelope, a padlock opens, an UNLOCKED stamp lands,
 *     then Download / Send to family.
 * Which titles were already shown is kept in localStorage `cm_title_seen_<uid>`. The first time an account is seen
 * on this device, titles it CLAIMED before (old server claim: ownedTitles/title) count as already shown; titles it
 * reaches by XP alone are celebrated (highest one only).
 * Shown at calm moments only (a tab screen, or a result screen), and never on top of the streak celebration.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Send } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import { haptics } from '../../lib/haptics';
import { TITLES, TitleDef, TitleId, PlayerName, ownedTitleIds, nextTitle } from '../progress/titles';
import { drawTitleCertificate, rememberTitleEarned, saveCertificateToPhone, shareTitleCertificate } from '../progress/certificateShare';
import { isCalm, peekPending, streakShowing, subscribeStreakCelebration } from '../progress/streakCelebrationQueue';
import { playVoiceClip, stopAllVoices } from '../voice/guideVoice';
import { voicesOn, voiceLang } from '../voice/voiceSettings';
import { playSfx } from '../voice/sfx';
import { registerBackInterceptor } from '../backInterceptors';
import './titleCelebration.css';

const IS_APP = typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();
const seenKey = (uid: string) => `cm_title_seen_${uid}`;

function readSeen(uid: string): Set<string> | null {
  try {
    const v = localStorage.getItem(seenKey(uid));
    return v ? new Set(JSON.parse(v) as string[]) : null;
  } catch { return null; }
}
function writeSeen(uid: string, ids: Iterable<string>) {
  try { localStorage.setItem(seenKey(uid), JSON.stringify([...new Set(ids)])); } catch { /* storage blocked */ }
}

export function TitleUnlockHost({ pathname, calmRoute }: { pathname: string; calmRoute: boolean }) {
  const { user, userProfile } = usePlayAuth();
  const [won, setWon] = useState<TitleDef | null>(null);
  const uid = user?.uid && userProfile ? user.uid : null;
  const wonRef = useRef(won);
  wonRef.current = won;

  const tryShow = useRef<() => void>(() => {});
  tryShow.current = () => {
    if (!uid || !userProfile || wonRef.current) return;
    const owned = ownedTitleIds(userProfile);
    let seen = readSeen(uid);
    if (!seen) {
      // First look on this device: titles claimed before 1.2.8 are not news.
      seen = new Set(ownedTitleIds({ title: userProfile.title, ownedTitles: userProfile.ownedTitles, points: 0 }));
      writeSeen(uid, seen);
    }
    const fresh = TITLES.filter((t) => owned.has(t.id) && !seen!.has(t.id));
    if (!fresh.length) return;
    // Calm moments only, and never over (or just before) the daily streak celebration.
    if (!(calmRoute || isCalm()) || streakShowing() || peekPending()) return;
    for (const t of fresh) rememberTitleEarned(uid, t.id as TitleId);
    writeSeen(uid, [...seen, ...fresh.map((t) => t.id)]);
    setWon(fresh[fresh.length - 1]);
  };

  useEffect(() => subscribeStreakCelebration(() => tryShow.current()), []);
  useEffect(() => { tryShow.current(); }, [pathname, calmRoute, uid, userProfile?.points, userProfile?.title, userProfile?.ownedTitles?.length]);

  if (!won || !uid) return null;
  const name = userProfile?.fullName || userProfile?.username || 'Player';
  return <TitleCelebration won={won} uid={uid} name={name} points={userProfile?.points || 0} onClose={() => setWon(null)} />;
}

// ---- Voice: the Lion's line (public/audio/titles/<lang>/<id>.mp3, made by scripts/generate-title-voices.mjs) ----
async function cheer(id: string) {
  if (!voicesOn()) return;
  const lang = voiceLang() === 'hi' ? 'hi' : 'en';
  const ok = await playVoiceClip(`/audio/titles/${lang}/${id}.mp3`);
  if (!ok && lang === 'hi') await playVoiceClip(`/audio/titles/en/${id}.mp3`);
}

// ---- Confetti (one canvas, no library) ----
type P = { x: number; y: number; vx: number; vy: number; r: number; c: string; rot: number; vr: number; life: number; sq: boolean };
const GOLD = ['#fbbf24', '#fde68a', '#f59e0b', '#fff7ed', '#ef4444', '#22c55e', '#38bdf8', '#f472b6'];

function useConfetti(canvas: { current: HTMLCanvasElement | null }) {
  const parts = useRef<P[]>([]);
  const raf = useRef(0);
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => { cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; };
    size();
    window.addEventListener('resize', size);
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const ps = parts.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.vy += 520 * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
        if (p.life <= 0 || p.y > cv.clientHeight + 40) { ps.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life * 1.5);
        ctx.translate(p.x * dpr, p.y * dpr); ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        if (p.sq) ctx.fillRect(-p.r * dpr, -p.r * 0.6 * dpr, p.r * 2 * dpr, p.r * 1.2 * dpr);
        else { ctx.beginPath(); ctx.arc(0, 0, p.r * dpr, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf.current); window.removeEventListener('resize', size); };
  }, [canvas]);
  return (x: number, y: number, n: number, spread = 1) => {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4 * spread;
      const s = 380 + Math.random() * 520;
      parts.current.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + Math.random() * 4, c: GOLD[i % GOLD.length],
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, life: 2.2 + Math.random() * 1.4, sq: Math.random() > 0.4,
      });
    }
  };
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** "an FM", "an IM", "a CM", "a GM", "a Super GM" (letters are read out: F = "ef", I = "eye"...). */
const an = (w: string, t: TitleDef) => {
  const letters = /^[A-Z]{2,3}$/.test(t.short);
  const vowelSound = letters ? 'AEFHILMNORSX'.includes(t.short[0]) : /^[aeiou]/i.test(t.short);
  return `${w} ${vowelSound ? 'an' : 'a'} ${t.short}`;
};

/** Both steps: the title, then the certificate. */
export function TitleCelebration({ won, uid, name, points, onClose }: { won: TitleDef; uid: string; name: string; points: number; onClose: () => void }) {
  const [step, setStep] = useState<'title' | 'cert'>('title');
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => registerBackInterceptor(() => { closeRef.current(); return true; }), []);
  useEffect(() => () => stopAllVoices(), []);
  const body = (
    <div className="tc-root" role="dialog" aria-modal="true" aria-label={`Title unlocked: ${won.name}`}>
      {step === 'title'
        ? <TitleStep won={won} name={name} points={points} onNext={() => { stopAllVoices(); setStep('cert'); }} onClose={onClose} />
        : <CertStep won={won} uid={uid} name={name} onClose={onClose} />}
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(body, document.body) : body;
}

function TitleStep({ won, name, points, onNext, onClose }: { won: TitleDef; name: string; points: number; onNext: () => void; onClose: () => void }) {
  const fx = useRef<HTMLCanvasElement>(null);
  const burst = useConfetti(fx);
  const rank = TITLES.findIndex((t) => t.id === won.id);
  const next = nextTitle({ points, ownedTitles: TITLES.slice(0, rank + 1).map((t) => t.id) });
  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
    const cv = fx.current;
    const cx = () => (cv?.clientWidth || 360) / 2;
    const cy = () => (cv?.clientHeight || 640) * 0.34;
    const big = !reducedMotion();
    at(450, () => { haptics.success(); if (big) burst(cx(), cy(), 70 + rank * 25, 1); playSfx('complete'); });
    at(1300, () => { if (big) { burst(cx() * 0.35, cy() + 40, 40); burst(cx() * 1.65, cy() + 40, 40); } });
    at(900, () => { cheer(won.id); });
    if (rank >= 3 && big) at(2300, () => burst(cx(), cy(), 90, 1.2)); // GM and Super GM get a third burst
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`tc-col tc-r${rank}`}>
      <div className="tc-rays" aria-hidden="true" />
      <canvas ref={fx} className="tc-fx" aria-hidden="true" />
      <p className="tc-ribbon tc-in" style={{ animationDelay: '.15s' }}>TITLE UNLOCKED</p>
      <div className="tc-stage">
        <span className="tc-ring" aria-hidden="true" />
        <span className="tc-ring tc-ring2" aria-hidden="true" />
        <span className="tc-spark tc-s1" aria-hidden="true">✦</span>
        <span className="tc-spark tc-s2" aria-hidden="true">✦</span>
        <span className="tc-spark tc-s3" aria-hidden="true">✦</span>
        <div className={`tc-plate ${won.short.length > 3 ? 'tc-plate-wide' : ''}`}><span>{won.short}</span></div>
      </div>
      <h2 className="tc-h tc-in" style={{ animationDelay: '.9s' }}>{an("You're now", won)}!</h2>
      <p className="tc-sub tc-in" style={{ animationDelay: '1.05s' }}>{won.name} · {won.xp.toLocaleString('en-IN')} XP reached</p>
      <p className="tc-name tc-in" style={{ animationDelay: '1.2s' }}><PlayerName user={{ ownedTitles: [won.id] }} name={name} /></p>
      <p className="tc-note tc-in" style={{ animationDelay: '1.35s' }}>Your title now shows next to your name on the leaderboard and your profile.</p>
      {next && (
        <p className="tc-next tc-in" style={{ animationDelay: '1.5s' }}>
          Next: <b>{next.short}</b> {next.name} at {next.xp.toLocaleString('en-IN')} XP
        </p>
      )}
      <div className="tc-actions tc-in" style={{ animationDelay: '1.7s' }}>
        <button className="tc-btn tc-gold native-press" onClick={() => { haptics.light(); onNext(); }}>
          🎁 Open my certificate
        </button>
        <button className="tc-link" onClick={onClose}>Later</button>
      </div>
    </div>
  );
}

function CertStep({ won, uid, name, onClose }: { won: TitleDef; uid: string; name: string; onClose: () => void }) {
  const [img, setImg] = useState<string | null>(null);
  const [phase, setPhase] = useState(0); // 0 envelope, 1 out, 2 unlocked
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fx = useRef<HTMLCanvasElement>(null);
  const burst = useConfetti(fx);
  const cert = { uid, name, title: won, earned: new Date() };

  useEffect(() => {
    const t0 = window.setTimeout(() => {
      try { setImg(drawTitleCertificate(cert)); } catch (e) { console.warn('Certificate draw:', e); }
    }, 30);
    const timers = [
      window.setTimeout(() => { setPhase(1); haptics.light(); }, 700),
      window.setTimeout(() => {
        setPhase(2); haptics.success(); playSfx('star');
        if (!reducedMotion()) { const cv = fx.current; burst((cv?.clientWidth || 360) / 2, (cv?.clientHeight || 640) * 0.42, 60); }
      }, 1900),
      window.setTimeout(() => cheer('cert'), 2200),
    ];
    return () => { clearTimeout(t0); timers.forEach(clearTimeout); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const download = async () => {
    if (!img || busy) return;
    setBusy(true);
    const ok = await saveCertificateToPhone(img, `${won.short}-${name}`);
    setBusy(false);
    if (ok) { haptics.success(); setMsg(IS_APP ? 'Saved to your phone: Documents › ChessMed' : 'Downloaded! Check your Downloads folder.'); }
    else { setMsg('Pick Files or Photos to save it'); await shareTitleCertificate(cert, img); }
  };
  const send = async () => {
    if (!img || busy) return;
    const ok = await shareTitleCertificate(cert, img);
    if (!ok) setMsg('Could not open sharing. Try Download instead.');
  };

  return (
    <div className="tc-col tc-cert">
      <canvas ref={fx} className="tc-fx" aria-hidden="true" />
      <p className="tc-ribbon tc-in">CERTIFICATE UNLOCKED</p>
      <div className={`tc-env-wrap tc-p${phase}`}>
        <div className="tc-env-back" aria-hidden="true" />
        <div className="tc-paper">
          {img ? <img src={img} alt={`${won.name} certificate for ${name}`} /> : <div className="tc-paper-blank" />}
          <span className="tc-shine" aria-hidden="true" />
          <span className="tc-stamp" aria-hidden="true">UNLOCKED</span>
        </div>
        <div className="tc-env-front" aria-hidden="true"><span className="tc-seal">{won.short}</span></div>
        <span className="tc-lock" aria-hidden="true">{phase >= 2 ? '🔓' : '🔒'}</span>
      </div>
      <h2 className="tc-h tc-in" style={{ animationDelay: '2s' }}>Your certificate is ready!</h2>
      <p className="tc-note tc-in" style={{ animationDelay: '2.1s' }}>It has your name, your {won.short} title and today's date. Keep it or show your family.</p>
      <div className="tc-actions tc-in" style={{ animationDelay: '2.25s' }}>
        <div className="tc-row">
          <button className="tc-btn tc-green native-press" disabled={!img || busy} onClick={download}><Download className="w-5 h-5" /> Download</button>
          <button className="tc-btn tc-blue native-press" disabled={!img || busy} onClick={send}><Send className="w-5 h-5" /> Send to family</button>
        </div>
        {msg && <p className="tc-msg">{msg}</p>}
        <button className="tc-link" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}

/** Small CSS confetti burst (no library). Kept for other screens that use it. */
const CONFETTI_COLORS = ['#22c55e', '#facc15', '#f97316', '#38bdf8', '#f43f5e', '#ffffff'];
export function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="native-confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 7) * 0.08}s`,
            animationDuration: `${1.4 + (i % 5) * 0.25}s`,
            transform: `rotate(${i * 29}deg)`,
          }}
        />
      ))}
    </div>
  );
}
