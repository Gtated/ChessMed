import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * In-app messages (promotions / announcements) created in the admin panel.
 * Shared by the website and the Android app: pass platform="web" or platform="app".
 *
 * - Fetches active messages from GET /api/app-messages?platform=...
 *   (on start, when the app/tab comes back to the foreground, and every 5 minutes).
 * - Shows at most ONE message per session, and each message only once per device
 *   (seen ids are kept in localStorage).
 * - Buttons with a link starting with "/" open a page inside the app.
 *   Links that leave the app (https://..., WhatsApp, payments) are behind a simple
 *   parent check on platform="app" (Google Play Families policy).
 */

export interface AppMessage {
  id: string;
  title?: string;
  body?: string;
  image?: string;       // data:image/...;base64,... or https://...
  buttonText?: string;
  buttonLink?: string;  // "/play-zone/puzzles" (inside) or "https://..." (outside)
}

const SEEN_KEY = 'chessmed_seen_messages';
const SESSION_KEY = 'chessmed_message_shown_this_session';
const HIDDEN_PATH = /^\/(tournament-admin|admin|tournament\/admin|play-zone\/admin|play\/[^/]+|play-zone\/play\/)/;

const readSeen = (): string[] => {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { return []; }
};
const markSeen = (id: string) => {
  try {
    const seen = readSeen().filter((x) => x !== id);
    seen.push(id);
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-200)));
  } catch { /* storage unavailable: the message may show again, that's fine */ }
};
// The app's first-run tour (src/native/AppTour.tsx) must finish first, and a message never covers a replayed tour.
const TOUR_DONE_KEY = 'cm_app_tour_v1';
const tourOpen = () => typeof document !== 'undefined' && document.body?.dataset.cmTour === 'open';
const tourPending = (platform: string) => {
  if (platform !== 'app') return false;
  try { return localStorage.getItem(TOUR_DONE_KEY) !== '1'; } catch { return false; }
};
const shownThisSession = () => { try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch { return false; } };
const setShownThisSession = () => { try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* ignore */ } };

const makeQuestion = () => {
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  return { a, b, answer: a * b };
};

export default function AppMessagePopup({ platform = 'web' }: { platform?: 'web' | 'app' }) {
  const [message, setMessage] = useState<AppMessage | null>(null);
  const [gate, setGate] = useState<{ a: number; b: number; answer: number } | null>(null);
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const busy = useRef(false);

  const check = useCallback(async () => {
    if (busy.current || message || shownThisSession()) return;
    if (tourOpen() || tourPending(platform)) return; // after the tour
    if (HIDDEN_PATH.test(window.location.pathname)) return;
    busy.current = true;
    try {
      const res = await fetch('/api/app-messages?platform=' + platform);
      if (!res.ok) return;
      const data = await res.json();
      const seen = readSeen();
      const next = (data.messages || []).find((m: AppMessage) => m && m.id && !seen.includes(m.id));
      if (next) {
        setMessage(next);
        setShownThisSession();
      }
    } catch { /* offline: try again later */ } finally {
      busy.current = false;
    }
  }, [platform, message]);

  useEffect(() => {
    const first = setTimeout(check, 2500); // let the home screen appear first
    const timer = setInterval(check, 5 * 60 * 1000);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    let afterTour: ReturnType<typeof setTimeout> | undefined;
    const onTourClosed = () => { clearTimeout(afterTour); afterTour = setTimeout(check, 3000); };
    window.addEventListener('cm-tour-closed', onTourClosed);
    return () => { clearTimeout(first); clearTimeout(afterTour); clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('cm-tour-closed', onTourClosed); };
  }, [check]);

  // Never cover admin pages or a game in progress.
  if (!message || HIDDEN_PATH.test(location.pathname) || tourOpen()) return null;

  const close = () => { markSeen(message.id); setMessage(null); setGate(null); setGateInput(''); setGateError(''); };

  const openLink = (link: string) => {
    markSeen(message.id);
    setMessage(null);
    setGate(null);
    if (link.startsWith('/')) navigate(link);
    else window.open(link, '_blank', 'noopener,noreferrer');
  };

  const onButton = () => {
    const link = (message.buttonLink || '').trim();
    if (!link) { close(); return; }
    if (link.startsWith('/') || platform !== 'app') { openLink(link); return; }
    setGate(makeQuestion()); // leaving the app: ask a parent first
  };

  const submitGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (gate && Number(gateInput) === gate.answer) openLink((message.buttonLink || '').trim());
    else setGateError('Not quite. Please ask a parent to help.');
  };

  const posterOnly = !!message.image && !message.title && !message.body;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={message.title || 'ChessMed announcement'}
      style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(2,6,23,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ position: 'relative', width: '100%', maxWidth: '420px', maxHeight: '90vh', overflowY: 'auto', background: '#0F172A', border: '1px solid #1E293B', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,0.5)', color: '#fff' }}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          style={{ position: 'absolute', top: '10px', right: '10px', width: '40px', height: '40px', borderRadius: '999px', border: 'none', background: 'rgba(15,23,42,0.85)', color: '#fff', fontSize: '22px', lineHeight: '40px', cursor: 'pointer', zIndex: 2 }}
        >
          ×
        </button>

        {gate ? (
          <form onSubmit={submitGate} style={{ padding: '36px 24px 24px' }}>
            <p style={{ margin: '0 0 6px', fontWeight: 800, fontSize: '20px' }}>Ask a parent</p>
            <p style={{ margin: '0 0 16px', color: '#CBD5E1', fontSize: '15px' }}>This opens a page outside the app. Grown-ups only: what is {gate.a} × {gate.b}?</p>
            <label htmlFor="parent-gate" style={{ display: 'block', fontSize: '13px', color: '#94A3B8', marginBottom: '6px' }}>Answer</label>
            <input
              id="parent-gate"
              inputMode="numeric"
              value={gateInput}
              onChange={(e) => { setGateInput(e.target.value.replace(/[^0-9]/g, '')); setGateError(''); }}
              style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: '12px', border: '1px solid #334155', background: '#020617', color: '#fff', fontSize: '18px' }}
            />
            {gateError ? <p style={{ margin: '8px 0 0', color: '#FCA5A5', fontSize: '14px' }}>{gateError}</p> : null}
            <button type="submit" style={{ marginTop: '16px', width: '100%', padding: '14px', borderRadius: '12px', border: 'none', background: '#22C55E', color: '#04130A', fontWeight: 800, fontSize: '16px', cursor: 'pointer' }}>Continue</button>
          </form>
        ) : (
          <>
            {message.image ? (
              <img
                src={message.image}
                alt={message.title || 'ChessMed announcement'}
                onClick={posterOnly && message.buttonLink ? onButton : undefined}
                style={{ display: 'block', width: '100%', height: 'auto', borderRadius: posterOnly ? '20px' : '20px 20px 0 0', cursor: posterOnly && message.buttonLink ? 'pointer' : 'default' }}
              />
            ) : null}
            {!posterOnly || message.buttonText ? (
              <div style={{ padding: message.image ? '18px 22px 22px' : '40px 22px 22px' }}>
                {message.title ? <p style={{ margin: '0 0 8px', fontWeight: 800, fontSize: '21px', lineHeight: 1.25 }}>{message.title}</p> : null}
                {message.body ? <p style={{ margin: '0 0 18px', color: '#CBD5E1', fontSize: '15px', lineHeight: 1.5, whiteSpace: 'pre-line' }}>{message.body}</p> : null}
                <button
                  type="button"
                  onClick={onButton}
                  style={{ width: '100%', padding: '14px', borderRadius: '12px', border: 'none', background: '#22C55E', color: '#04130A', fontWeight: 800, fontSize: '16px', cursor: 'pointer' }}
                >
                  {message.buttonText || 'OK'}
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
