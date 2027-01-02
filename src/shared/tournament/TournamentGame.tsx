// Same screens as in the app (src/native/tournament there). Change both.
/** A live tournament game. The server is the referee; this screen shows it, sends moves and never loses one. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Flag, Handshake, Smile, WifiOff } from 'lucide-react';
import { haptics } from '../../lib/haptics';
import { registerBackInterceptor } from '../backInterceptors';
import { BottomSheet } from '../shell';
import { sfxOn } from '../voice/voiceSettings';
import { keepAwake } from '../keepAwake';
import TournamentBoard from './TournamentBoard';
import { ask, CHEERS, clockText, fetchGame, nth, serverNow, ServerNo, useGame, WHY, words, type Face as FaceT, type Game, type Me, type Side } from './tournamentApi';
import { CARD, Face, Name, Trophy } from './parts';

const FIRST_MOVE = 30_000;
let ctx: AudioContext | null = null;
function knock(kind: 'move' | 'take' | 'low') {
  if (!sfxOn()) return;
  try {
    ctx = ctx || new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime;
    o.type = kind === 'low' ? 'sine' : 'triangle'; o.frequency.setValueAtTime(kind === 'take' ? 210 : kind === 'low' ? 880 : 320, t);
    if (kind !== 'low') o.frequency.exponentialRampToValueAtTime(90, t + 0.07);
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'low' ? 0.12 : 0.09));
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.14);
  } catch { /* no sound */ }
}

interface Mine { ply: number; uci: string; clock: [number, number]; last: number }

export default function TournamentGame({ tid, gid, uid, me, endsAt, onDone }: {
  key?: React.Key; tid: string; gid: string; uid: string; me: Me; endsAt: number; onDone: () => void;
}) {
  const live = useGame(tid, gid);
  const [asked, setAsked] = useState<Game | null>(null); // read by hand when the live connection is quiet
  const [mine, setMine] = useState<Mine | null>(null);    // my move, shown at once while the server checks it
  const [offline, setOffline] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'resign' | 'cheer' | null>(null);
  const [now, setNow] = useState(serverNow);

  // the newest of the two copies
  const g = useMemo(() => {
    if (!live) return asked || live;
    return asked && (asked.ply > live.ply || (asked.status === 'done' && live.status !== 'done')) ? asked : live;
  }, [live, asked]);
  const gRef = useRef(g); gRef.current = g;

  const side: Side = g && g.black.u === uid ? 'b' : 'w';
  const i = side === 'w' ? 0 : 1;
  const waiting = mine && g && mine.ply === g.ply && g.status === 'play' ? mine : null; // my move not confirmed yet
  const over = g?.status === 'done';

  const shown = useMemo(() => {
    const c = new Chess();
    if (!g) return { chess: c, last: '' };
    try {
      c.load(g.fen);
      if (waiting) c.move({ from: waiting.uci.slice(0, 2), to: waiting.uci.slice(2, 4), promotion: waiting.uci[4] });
    } catch { try { c.load(g.fen); } catch { /* keep the start position */ } }
    return { chess: c, last: waiting ? waiting.uci : g.moves.split(' ').pop() || '' };
  }, [g?.fen, g?.moves, waiting?.uci]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- clocks
  const ply = (g?.ply ?? 0) + (waiting ? 1 : 0);
  const turn: Side = ply % 2 ? 'b' : 'w';
  const base = waiting ? waiting.clock : g?.clock ?? [0, 0];
  const since = waiting ? waiting.last : g?.last ?? now;
  const left = (s: Side) => Math.max(0, base[s === 'w' ? 0 : 1] - (!over && ply >= 2 && turn === s ? now - since : 0));
  const firstLeft = ply < 2 && !over ? Math.max(0, since + FIRST_MOVE - now) : null;
  const myTurn = !over && turn === side;
  const soon = left(turn) < 11_000;
  useEffect(() => {
    if (over) return;
    const t = window.setInterval(() => setNow(serverNow()), soon ? 100 : 250);
    return () => window.clearInterval(t);
  }, [over, soon]);
  const myLeft = left(side);
  const beeped = useRef(false);
  useEffect(() => { if (myTurn && ply >= 2 && myLeft < 10_000 && !beeped.current) { beeped.current = true; knock('low'); haptics.medium(); } }, [myTurn, ply, myLeft]);

  // ---- leaving the app during a game is counted (fair play)
  const away = useRef(0);
  useEffect(() => {
    const fn = () => { if (document.hidden) { if (gRef.current?.status === 'play') away.current += 1; } else refetch(); };
    document.addEventListener('visibilitychange', fn);
    return () => document.removeEventListener('visibilitychange', fn);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refetch = () => { fetchGame(tid, gid).then((x) => { if (x) setAsked(x); }).catch(() => {}); };

  // ---- the other side moved: sound; my thinking time starts
  const seen = useRef(-1); const turnAt = useRef(performance.now()); const heard = useRef(performance.now());
  useEffect(() => {
    if (!g) return;
    heard.current = performance.now();
    if (g.ply !== seen.current) {
      if (seen.current >= 0 && g.ply % 2 === i) { knock(g.fen.split(' ')[4] === '0' ? 'take' : 'move'); haptics.light(); }
      seen.current = g.ply; turnAt.current = performance.now();
    }
  }, [g?.ply, g?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // No news for 10 seconds: ask the server directly, in case the live connection is stuck.
  useEffect(() => {
    if (over) return;
    const t = window.setInterval(() => { if (performance.now() - heard.current > 10_000) { heard.current = performance.now(); refetch(); } }, 3000);
    return () => window.clearInterval(t);
  }, [over, gid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- my move
  const sending = useRef(0);
  const sendMove = async (uci: string) => {
    const cur = gRef.current;
    if (!cur || cur.status !== 'play' || cur.ply % 2 !== i) return;
    const think = Math.round(performance.now() - turnAt.current);
    const t = serverNow();
    const clock = [...cur.clock] as [number, number];
    if (cur.ply >= 2) clock[i] = Math.max(0, clock[i] - (t - cur.last)) + cur.inc;
    setMine({ ply: cur.ply, uci, clock, last: t }); setNow(t);
    knock(/x/.test(uci) ? 'take' : 'move'); haptics.light();
    const run = ++sending.current;
    for (let attempt = 0; ; attempt++) {
      try {
        const a = await ask('move', { tid, gid, ply: cur.ply, uci, think, away: away.current }, 5000);
        setOffline(false);
        if (a.err && a.err !== 'over') { setMine(null); refetch(); } // the server has another position: show that one
        else if (a.ply > (gRef.current?.ply ?? 0) || a.status === 'done') window.setTimeout(() => { if ((gRef.current?.ply ?? 0) < a.ply || (a.status === 'done' && gRef.current?.status !== 'done')) refetch(); }, 1200);
        return;
      } catch (e) {
        if (run !== sending.current || (gRef.current && gRef.current.ply > cur.ply) || gRef.current?.status === 'done') { setOffline(false); return; }
        if (e instanceof ServerNo && e.code !== 'offline' && e.code !== 'server') { setMine(null); setNote(words(e)); return; }
        setOffline(true); // keep trying: sending the same move twice is safe
        await new Promise((r) => window.setTimeout(r, Math.min(4000, 400 * (attempt + 1))));
      }
    }
  };
  useEffect(() => () => { sending.current = -1; }, []);

  const act = async (type: string, extra: Record<string, unknown> = {}) => {
    try {
      const a = await ask('act', { tid, gid, type, ...extra });
      if (a.err && type !== 'flag') setNote(words(new ServerNo(a.err)));
    } catch (e) { if (type !== 'flag') setNote(words(e)); }
  };
  useEffect(() => { if (!note) return; const t = window.setTimeout(() => setNote(null), 2600); return () => window.clearTimeout(t); }, [note]);

  // ---- time is up (theirs, or a first move that never came): tell the referee
  const lastClaim = useRef(0);
  const out = !over && !!g && !waiting && (ply < 2 ? (firstLeft ?? 1) <= 0 : left(turn) <= 0);
  useEffect(() => {
    if (!out || Date.now() - lastClaim.current < 2000) return;
    lastClaim.current = Date.now();
    const t = window.setTimeout(() => act('flag'), 350);
    return () => window.clearTimeout(t);
  }, [out, now]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- full screen, screen stays on, Back asks first
  useEffect(() => { document.documentElement.classList.add('arena-live'); keepAwake(true); window.scrollTo(0, 0); return () => { document.documentElement.classList.remove('arena-live'); keepAwake(false); }; }, []);
  useEffect(() => registerBackInterceptor(() => { if (gRef.current?.status === 'play') setSheet((s) => (s ? null : 'resign')); return true; }), []);
  const doneRef = useRef(onDone); doneRef.current = onDone;
  const gone = g === null;
  useEffect(() => {
    if (!over && !gone) return;
    setSheet(null);
    if (over) { if (g!.result === side) haptics.success(); else haptics.medium(); }
    const t = window.setTimeout(() => doneRef.current(), over ? 4200 : 500);
    return () => window.clearTimeout(t);
  }, [over, gone]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!g) return <div className="p-10 text-center text-white">Opening your game…</div>;
  const foe = side === 'w' ? g.black : g.white;
  const self = side === 'w' ? g.white : g.black;
  const hot = !!self.f;
  const cheer = g.cheer && now - g.cheer.at < 4500 ? g.cheer : null;

  const bar = (f: FaceT, s: Side) => {
    const t = left(s); const on = !over && turn === s; const low = ply >= 2 && t < 10_000 && !over;
    return (
      <div className="relative flex items-center gap-3 px-3 h-16">
        <Face p={f.p} n={f.n} size={46} />
        <div className="flex-1 min-w-0">
          <p className="text-[17px] font-extrabold text-white leading-tight flex items-center gap-1.5 min-w-0"><Name n={f.n} t={f.t} /><span className={`font-medium ${'text-[#c6dfcb]'}`}>{f.r}</span></p>
          <p className="text-[13px] text-[#c6dfcb]">{f.k ? `${nth(f.k)}, ` : ''}{f.s} point{f.s === 1 ? '' : 's'}</p>
        </div>
        {cheer?.c === s && <span className="arena-pop absolute left-16 top-0 z-10 px-3 py-1.5 rounded-2xl bg-white text-[#12290a] text-sm font-extrabold shadow-lg">{CHEERS[cheer.i]}</span>}
        <div className={`min-w-[88px] h-11 rounded-xl flex items-center justify-center text-[22px] font-extrabold tabular-nums ${low && on ? 'bg-rose-600 text-white' : on ? 'bg-[#7dd13b] text-[#12290a]' : low ? 'bg-rose-950 text-rose-200' : 'bg-[#1d4a31] text-white'}`}>
          {t < 10_000 && ply >= 2 && !over ? (Math.ceil(t / 100) / 10).toFixed(1) : clockText(t)}
        </div>
      </div>
    );
  };

  const offer = g.draw && g.draw !== side && !over;
  const message = offline ? null
    : over ? null
    : firstLeft !== null && myTurn ? (firstLeft > 0 ? `Make your first move: ${Math.ceil(firstLeft / 1000)} seconds` : 'Make your first move now!')
    : firstLeft !== null ? `Waiting for ${foe.n}’s first move`
    : shown.chess.isCheck() && myTurn ? 'Check! Save your king.'
    : myTurn ? (hot ? 'Your move. You are on fire: a win counts double!' : me.fire === 1 ? 'Your move. Win this one and your next win counts double!' : 'Your move.')
    : g.draw === side ? 'You offered a draw.' : `${foe.n} is thinking.`;

  const res = over ? (g.result === 'd' ? 'd' : g.result === side ? 'w' : 'l') : null;
  const pts = res === 'w' ? (hot ? 4 : 2) : res === 'd' ? (hot ? 2 : 1) : 0;
  return (
    <div className="native-wide flex flex-col min-h-[calc(100dvh-var(--sat,0px)-var(--sab,0px))] bg-[#0c2b1e]">
      <div className="nl-top">
        <div className="flex items-center gap-2.5 h-11 px-4 bg-[#2b3312] text-white text-sm font-bold">
          <Trophy size={24} />
          <span className="flex-1 truncate">{me.rank && me.games ? `You are ${nth(me.rank)} with ${me.s} points` : 'Your tournament game'}</span>
          <span className="text-[#ffd976] tabular-nums">{endsAt > now ? `${clockText(endsAt - now)} left` : 'Last game'}</span>
        </div>
        {bar(foe, side === 'w' ? 'b' : 'w')}
      </div>
      <div className="nl-board relative">
        <TournamentBoard chess={shown.chess} side={side} canMove={!over} last={shown.last} onMove={sendMove} />
        {res && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55">
            <div className={`arena-pop mx-6 w-full max-w-[300px] rounded-3xl p-5 text-center ${res === 'w' ? 'bg-[#7dd13b] text-[#12290a]' : res === 'd' ? 'bg-[#ffc93c] text-[#2a1c03]' : 'bg-[#1d4a31] text-white border border-[#537a60]'}`}>
              <p className="text-3xl font-extrabold">{res === 'w' ? 'You won!' : res === 'd' ? 'Draw' : 'You lost'}</p>
              <p className="mt-1 text-sm font-semibold opacity-90">{WHY[g.why || ''] || ''}</p>
              <p className="mt-2 text-lg font-extrabold">{pts ? `+${pts} point${pts === 1 ? '' : 's'}${hot ? ' (double!)' : ''}` : g.why === 'noshow' ? 'Tap “Play again” when you are ready.' : endsAt > now ? 'Good try! The next game is coming.' : 'Good try!'}</p>
            </div>
          </div>
        )}
      </div>
      <div className="nl-side flex flex-col flex-1">
        {bar(self, side)}
        <div className="px-3 pt-1 space-y-2.5">
          {offline && <div role="status" className="flex items-center gap-2 rounded-[18px] bg-rose-950 border border-rose-500/50 px-4 py-3 text-white font-bold"><WifiOff className="w-5 h-5 shrink-0" /> No internet. Sending your move again…</div>}
          {offer && (
            <div className="rounded-[18px] bg-[#2b3312] border-2 border-[#f7b731] px-4 py-3 text-white">
              <p className="font-bold">{foe.n} offers a draw</p>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <button onClick={() => act('nodraw')} className="native-press h-12 rounded-xl bg-[#1d4a31] border border-[#537a60] font-bold">Play on</button>
                <button onClick={() => act('draw')} className="native-press h-12 rounded-xl bg-[#ffc93c] text-[#2a1c03] font-extrabold">Accept draw</button>
              </div>
            </div>
          )}
          {message && !offer && <div role="status" className={`${CARD} px-4 py-3 text-white font-bold leading-snug`}>{note || message}</div>}
        </div>
        <div className="mt-auto flex gap-2.5 px-3 pt-3" style={{ paddingBottom: 'calc(14px + var(--sab, 0px))' }}>
          <Act icon={<Flag className="w-5 h-5" />} label="Resign" off={over} go={() => setSheet('resign')} />
          <Act icon={<Handshake className="w-5 h-5" />} label="Draw" off={over || g.draw === side} go={() => act('draw')} />
          <Act icon={<Smile className="w-5 h-5" />} label="Cheer" off={false} go={() => setSheet('cheer')} />
        </div>
      </div>

      <BottomSheet open={sheet === 'resign'} onClose={() => setSheet(null)}>
        <p className="text-lg font-bold text-white">Resign this game?</p>
        <p className="mt-1 text-sm text-slate-300">{foe.n} gets the points, and you play someone new.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={() => setSheet(null)} className="native-press h-12 rounded-xl bg-slate-800 text-white font-semibold">Keep playing</button>
          <button onClick={() => { setSheet(null); act('resign'); }} className="native-press h-12 rounded-xl bg-rose-600 text-white font-bold">Resign</button>
        </div>
      </BottomSheet>
      <BottomSheet open={sheet === 'cheer'} onClose={() => setSheet(null)}>
        <p className="text-lg font-bold text-white">Say something nice</p>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {CHEERS.map((c, n) => <button key={c} onClick={() => { setSheet(null); haptics.light(); act('cheer', { cheer: n }); }} className="native-press h-12 rounded-xl bg-[#1d4a31] border border-[#537a60] text-white font-bold">{c}</button>)}
        </div>
      </BottomSheet>
    </div>
  );
}

function Act({ icon, label, off, go }: { icon: React.ReactNode; label: string; off: boolean; go: () => void }) {
  return (
    <button onClick={() => { haptics.light(); go(); }} disabled={off} className={`native-press flex-1 h-[62px] ${CARD} text-white text-[13px] font-bold flex flex-col items-center justify-center gap-1 disabled:opacity-40`}>
      {icon}{label}
    </button>
  );
}
