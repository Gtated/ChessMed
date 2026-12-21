import { useEffect, useRef } from 'react';
import './christmasSnow.css';

/**
 * ❄️ Christmas snow (Duolingo-style): gentle falling snow + little snow piles on the round Learn bubbles and big cards.
 * Season: 1 Dec - 6 Jan (same end date as the Santa Bot card). Outside it this renders nothing.
 *
 * While mounted it puts `cm-xmas` on <html>; the snow piles in christmasSnow.css only show under that class, so a
 * screen that is not inside a shell that mounts <ChristmasSnow/> (e.g. the website) looks exactly as before.
 * `falling` = show the falling flakes (the shell turns them off during games so the board stays clear).
 */
export function isChristmasSeason(now = new Date()): boolean {
  const m = now.getMonth(); // 0 = Jan, 11 = Dec
  return m === 11 || (m === 0 && now.getDate() <= 6);
}

type Flake = { x: number; y: number; r: number; vy: number; drift: number; phase: number; a: number };

export default function ChristmasSnow({ falling = true }: { falling?: boolean }) {
  const season = isChristmasSeason();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Snow piles on: mark <html> while the snow is mounted.
  useEffect(() => {
    if (!season) return;
    const root = document.documentElement;
    root.classList.add('cm-xmas');
    return () => root.classList.remove('cm-xmas');
  }, [season]);

  // Falling snow on a canvas (cheap: ~40 dots, pauses when the app is in the background).
  useEffect(() => {
    if (!season || !falling) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0;
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = Math.round(Math.min(60, Math.max(24, (w * h) / 14000)));
    const make = (y?: number): Flake => {
      const r = 1.2 + Math.random() * 2.6; // bigger flakes are nearer: fall faster, brighter
      return {
        x: Math.random() * w, y: y ?? Math.random() * h, r,
        vy: 18 + r * 12 + Math.random() * 10, // px per second
        drift: 10 + Math.random() * 18, phase: Math.random() * Math.PI * 2,
        a: 0.45 + (r / 3.8) * 0.5,
      };
    };
    const flakes: Flake[] = Array.from({ length: count }, () => make());

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += dt * 1.2;
        const x = f.x + Math.sin(f.phase) * f.drift;
        if (f.y - f.r > h) Object.assign(f, make(-f.r * 2));
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.a})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(tick); };
    const onVis = () => { if (document.hidden) cancelAnimationFrame(raf); else start(); };

    start();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [season, falling]);

  if (!season || !falling) return null;
  return <canvas ref={canvasRef} className="cm-snow-canvas" aria-hidden="true" />;
}
