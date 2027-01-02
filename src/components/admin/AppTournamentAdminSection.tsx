import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { auth } from '../../lib/firebase';

/**
 * Admin: online tournaments inside the Android app. Create them, follow them live, check fair play warnings,
 * call the winners and make the results final. Talks to the tournament server (not the website's own server).
 */
const BASE = 'https://asia-southeast1-chessmed-bb8d2.cloudfunctions.net/tournament';

interface Row { u: string; n: string; s: number; g: number; k: number }
interface Arena {
  tid: string; name: string; startsAt: number; endsAt: number | null; minutes: number; limit: number; inc: number;
  minRating: number | null; maxRating: number | null; maxPlayers: number; prizes: string[]; test: boolean; link?: boolean; testers: string[];
  status: 'upcoming' | 'live' | 'checking' | 'finished' | 'cancelled'; joined?: number; games?: number; paused?: boolean; fair?: string; podium?: Row[];
}
interface Player { u: string; n: string; full: string; phone: string; r: number; rank: number | null; s: number; games: number; w: number; d: number; l: number; out: boolean; left: boolean }
interface Warning {
  u: string; n: string; rank: number | null; done: boolean; level: number; why?: string[]; count?: number; match?: number; loss?: number; avg?: number; awayGames?: number;
  games?: { g: string; n: number; match: number; foe: string }[];
}

const WORDS: Record<string, string> = {
  'admins-only': 'Only the admin account can do this. Please sign in with it.', 'sign-in': 'Please sign in again.',
  'already-started': 'This tournament has already started, so it can’t be changed.', 'not-now': 'That is not possible right now. The page will refresh.',
};
const FIELDS: Record<string, string> = { name: 'the name', startsAt: 'the date and time (it must be in the future)', minutes: 'the length (5 to 300 minutes)', limitMin: 'the minutes for each player (0.5 to 60)', incSec: 'the extra seconds (0 to 60)', minRating: 'the lowest rating', maxRating: 'the highest rating', maxPlayers: 'the most players (2 to 1500)' };

async function ask(name: string, body: Record<string, unknown> = {}): Promise<any> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as admin.');
  let res: Response; let data: any;
  try {
    res = await fetch(BASE + '/admin.' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await user.getIdToken()) }, body: JSON.stringify(body) });
    data = await res.json();
  } catch { throw new Error('The tournament server can’t be reached. Check the internet and try again.'); }
  if (!res.ok) throw new Error(data.err === 'check-field' ? 'Please check ' + (FIELDS[data.field] || data.field) + '.' : WORDS[data.err] || 'Something went wrong (' + data.err + ').');
  return data;
}

// The form shows and reads Indian time, whatever the computer is set to.
const IST = 5.5 * 3600 * 1000;
const toForm = (ms: number) => { const s = new Date(ms + IST).toISOString(); return { date: s.slice(0, 10), time: s.slice(11, 16) }; };
const fromForm = (date: string, time: string) => Date.parse(date + 'T' + time + ':00Z') - IST;
const when = (ms: number) => new Date(ms).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const STATUS: Record<string, [string, string]> = {
  upcoming: ['Coming up', 'bg-blue-500/15 text-blue-300'], live: ['Running now', 'bg-emerald-500/20 text-emerald-300'], checking: ['Waiting for you', 'bg-amber-400/20 text-amber-300'],
  finished: ['Results final', 'bg-slate-700 text-slate-200'], cancelled: ['Cancelled', 'bg-rose-500/15 text-rose-300'],
};
const input = 'w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500';
const label = 'block text-xs font-bold text-slate-300 mb-1.5';
const card = 'rounded-2xl border border-slate-800 bg-slate-900/70 p-5';
const green = 'px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black cursor-pointer disabled:opacity-50';
const plain = 'px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-sm font-bold cursor-pointer disabled:opacity-50';
const red = 'px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold cursor-pointer disabled:opacity-50';

export default function AppTournamentAdminSection() {
  const [list, setList] = useState<Arena[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<Arena | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setList((await ask('list')).list); setError(null); } catch (e: any) { setError(e.message); }
  }, []);
  useEffect(() => { void load(); const t = window.setInterval(() => { if (!document.hidden) void load(); }, 10000); return () => window.clearInterval(t); }, [load]);

  const current = list?.find((a) => a.tid === open) || null;
  return (
    <div className="space-y-5 text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-black text-white">App tournaments</h2><p className="text-sm text-slate-400 mt-1">Free online tournaments that children play inside the ChessMed app.</p></div>
        <button className={green} onClick={() => setForm('new')}>New tournament</button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}
      {form && <Form key={form === 'new' ? 'new' : form.tid} a={form === 'new' ? null : form} close={() => setForm(null)} saved={(tid) => { setForm(null); setOpen(tid); void load(); }} />}
      {!list && !error && <p className="text-sm text-slate-400">Loading…</p>}
      {list && list.length === 0 && !form && <p className={card + ' text-sm'}>No tournaments yet. Make the first one with “New tournament”.</p>}
      {list && list.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <button key={a.tid} onClick={() => setOpen(a.tid === open ? null : a.tid)} className={'text-left rounded-2xl border p-4 cursor-pointer ' + (a.tid === open ? 'border-emerald-500 bg-slate-800' : 'border-slate-800 bg-slate-900/70 hover:bg-slate-800')}>
              <div className="flex items-start justify-between gap-2"><b className="text-white">{a.name}</b><span className={'shrink-0 rounded-lg px-2 py-1 text-xs font-bold ' + STATUS[a.status][1]}>{STATUS[a.status][0]}</span></div>
              <p className="mt-2 text-sm text-slate-300">{when(a.startsAt)}</p>
              <p className="mt-1 text-sm text-slate-400">{a.joined || 0} players{a.test ? ' · hidden test' : a.link ? ' · by link' : ''}</p>
            </button>
          ))}
        </div>
      )}
      {current && <Detail key={current.tid} a={current} edit={() => setForm(current)} reload={load} />}
    </div>
  );
}

function Form({ a, close, saved }: { a: Arena | null; close: () => void; saved: (tid: string) => void; key?: React.Key }) {
  const start = a ? toForm(a.startsAt) : { date: toForm(Date.now() + 24 * 3600 * 1000).date, time: '17:00' };
  const [f, setF] = useState({
    name: a?.name || '', date: start.date, time: start.time, minutes: String(a?.minutes || 60), limitMin: String(a ? a.limit / 60 : 5), incSec: String(a?.inc ?? 3),
    minRating: a?.minRating ? String(a.minRating) : '', maxRating: a?.maxRating ? String(a.maxRating) : '', maxPlayers: String(a?.maxPlayers || 1000),
    prizes: (a?.prizes || ['Trophy and medal', 'Silver medal', 'Bronze medal']).join('\n'), see: a?.test ? 'test' : a?.link ? 'link' : 'all', testers: (a?.testers || []).join('\n'),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const put = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const perGame = Number(f.limitMin) * 2 + (Number(f.incSec) * 60) / 60;
  const save = async () => {
    setBusy(true); setError(null);
    try {
      const r = await ask('save', { tid: a?.tid, fields: { ...f, test: f.see === 'test', link: f.see === 'link', startsAt: fromForm(f.date, f.time), prizes: lines(f.prizes), testers: lines(f.testers) } });
      saved(r.tid);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const field = (k: 'date' | 'time' | 'minutes' | 'limitMin' | 'incSec' | 'minRating' | 'maxRating' | 'maxPlayers', text: string, type = 'number', hint = '') => (
    <label className="block"><span className={label}>{text}</span><input className={input} type={type} value={f[k]} onChange={put(k)} placeholder={hint} style={{ colorScheme: 'dark' }} /></label>
  );
  return (
    <div className={card + ' space-y-4'}>
      <h3 className="text-lg font-black text-white">{a ? 'Change tournament' : 'New tournament'}</h3>
      <label className="block"><span className={label}>Name</span><input className={input} value={f.name} onChange={put('name')} maxLength={60} placeholder="New Year Cup" /></label>
      <div className="grid gap-4 sm:grid-cols-3">{field('date', 'Date', 'date')}{field('time', 'Start time (India)', 'time')}{field('minutes', 'Length in minutes')}</div>
      <div className="grid gap-4 sm:grid-cols-3">{field('limitMin', 'Minutes for each player')}{field('incSec', 'Extra seconds for each move')}{field('maxPlayers', 'Most players')}</div>
      {perGame > 0 && Number(f.minutes) > 0 && <p className="text-sm text-slate-400">One game takes up to about {Math.round(perGame)} minutes, so a player gets about {Math.max(1, Math.round(Number(f.minutes) / (perGame * 0.7)))} games.</p>}
      <div className="grid gap-4 sm:grid-cols-2">{field('minRating', 'Lowest rating (empty = open to all)', 'number', 'No limit')}{field('maxRating', 'Highest rating (empty = open to all)', 'number', 'No limit')}</div>
      <label className="block"><span className={label}>Prizes, one on each line (first line = 1st place)</span><textarea className={input} rows={4} value={f.prizes} onChange={put('prizes')} /></label>
      <fieldset className="space-y-2.5"><legend className={label}>Who can play</legend>
        {[['all', 'Everyone in the app. It shows on Home.'], ['link', 'Only people who have the link, in a browser or the app. Nobody else sees it. No phone number needed, and ratings don’t change.'], ['test', 'Hidden test: only the accounts below. Ratings don’t change.']].map(([v, t]) => (
          <label key={v} className="flex items-start gap-3 text-sm cursor-pointer"><input type="radio" name="see" value={v} checked={f.see === v} onChange={put('see')} className="mt-0.5 w-5 h-5 shrink-0 accent-emerald-500" /><span>{t}</span></label>))}
      </fieldset>
      {f.see === 'test' && <label className="block"><span className={label}>Testers, one email on each line (your admin account is always included)</span><textarea className={input} rows={3} value={f.testers} onChange={put('testers')} placeholder="name@gmail.com" /></label>}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="flex gap-3"><button className={green} onClick={save} disabled={busy || !f.name.trim()}>{busy ? 'Saving…' : a ? 'Save changes' : f.see === 'test' ? 'Create hidden test' : f.see === 'link' ? 'Create with a link' : 'Create and show in the app'}</button><button className={plain} onClick={close}>Close</button></div>
    </div>
  );
}

function Detail({ a, edit, reload }: { a: Arena; edit: () => void; reload: () => Promise<void>; key?: React.Key }) {
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [fair, setFair] = useState<Warning[]>([]);
  const [sure, setSure] = useState<{ text: string; yes: string; go: () => Promise<any> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [copied, setCopied] = useState(false);
  const [game, setGame] = useState<{ gid: string; side: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setPlayers((await ask('players', { tid: a.tid })).players);
      if (a.status === 'checking' || a.status === 'finished') setFair((await ask('fair', { tid: a.tid })).fair);
      setError(null);
    } catch (e: any) { setError(e.message); }
  }, [a.tid, a.status]);
  useEffect(() => { void load(); const t = window.setInterval(() => { if (!document.hidden && a.status !== 'finished') void load(); }, 15000); return () => window.clearInterval(t); }, [load, a.status]);

  const run = async (go: () => Promise<any>) => {
    setBusy(true); setSure(null); setError(null);
    try { await go(); } catch (e: any) { setError(e.message); }
    await Promise.all([reload(), load()]); setBusy(false);
  };
  const control = (what: string) => () => ask('control', { tid: a.tid, what });
  const check = (text: string, yes: string, what: string) => setSure({ text, yes, go: control(what) });
  const remove = (p: { u: string; n: string }, back = false) => back ? run(() => ask('remove', { tid: a.tid, uid: p.u, back }))
    : setSure({ text: 'Remove ' + p.n + ' from the tournament? They lose their place, and losses against them no longer count. You can put them back until the results are final.', yes: 'Remove ' + p.n, go: () => ask('remove', { tid: a.tid, uid: p.u }) });

  const shown = useMemo(() => (players || []).filter((p) => !find || (p.full + ' ' + p.phone).toLowerCase().includes(find.toLowerCase())), [players, find]);
  const warnings = fair.filter((w) => w.done && w.level > 0);
  const checked = fair.filter((w) => w.done).length;
  const outIds = new Set((players || []).filter((p) => p.out).map((p) => p.u));
  const csv = () => {
    // A cell that starts with = + - @ would run as a formula in Excel.
    const cell = (v: unknown) => { const s = String(v ?? ''); return '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'; };
    const rows = [['Place', 'Name', 'Phone', 'Points', 'Games', 'Wins', 'Draws', 'Losses', 'Rating', 'Removed'], ...(players || []).map((p) => [p.rank || '', p.full, p.phone, p.s, p.games, p.w, p.d, p.l, p.r, p.out ? 'yes' : ''])];
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    const el = document.createElement('a'); el.href = url; el.download = a.name.replace(/[^\w]+/g, '-') + '-players.csv'; el.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className={card + ' space-y-4'}>
        <div><h3 className="text-lg font-black text-white">{a.name}</h3>
          <p className="text-sm text-slate-300 mt-1">{when(a.startsAt)}, {a.minutes} minutes. Each game {a.limit / 60} min{a.inc ? ' +' + a.inc + ' sec a move' : ''}. {a.minRating || a.maxRating ? 'Rating ' + (a.minRating || 'any') + ' to ' + (a.maxRating || 'any') : 'Open to all'}.</p>
          <p className="text-sm text-slate-400 mt-1">{players ? players.filter((p) => !p.left).length : a.joined || 0} players{a.games ? ', ' + a.games + ' games' : ''}{a.paused ? ' · PAUSED' : ''}</p>
          {a.link && <div className="mt-3 flex flex-wrap items-center gap-2.5"><code className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-emerald-300 break-all select-all">{'https://chessmed.com/tournament/' + a.tid}</code><button className={plain} onClick={() => { void navigator.clipboard?.writeText('https://chessmed.com/tournament/' + a.tid).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); }); }}>{copied ? 'Copied' : 'Copy link'}</button></div>}</div>
        <div className="flex flex-wrap gap-2.5">
          {a.status === 'upcoming' && <><button className={plain} onClick={edit} disabled={busy}>Change</button><button className={plain} disabled={busy} onClick={() => check('Start now? The first games begin in about one minute.', 'Start now', 'start')}>Start now</button><button className={red} disabled={busy} onClick={() => check('Cancel this tournament? It disappears from the app. This can’t be undone.', 'Cancel tournament', 'cancel')}>Cancel tournament</button></>}
          {a.status === 'live' && <>{a.paused ? <button className={green} disabled={busy} onClick={() => run(control('resume'))}>Continue</button> : <button className={plain} disabled={busy} onClick={() => check('Pause? Running games go on, but no new games start until you continue.', 'Pause', 'pause')}>Pause</button>}<button className={plain} disabled={busy} onClick={() => check('End now? Running games are finished first, then the results come.', 'End now', 'end')}>End now</button><button className={red} disabled={busy} onClick={() => check('Cancel while it is running? All games stop and there are no results. This can’t be undone.', 'Cancel tournament', 'cancel')}>Cancel tournament</button></>}
          {a.status === 'checking' && <button className={green} disabled={busy} onClick={() => check('Make the results final? Everyone sees the final places and can get a certificate.' + (a.test || a.link ? '' : ' New ratings are saved.') + ' This can’t be undone.', 'Make final', 'confirm')}>Make results final</button>}
          {(a.status === 'cancelled' || ((a.test || a.link) && a.status !== 'live' && a.status !== 'upcoming')) && <button className={plain} disabled={busy} onClick={() => check('Delete it from this list?', 'Delete', 'delete')}>Delete</button>}
          <button className={plain} onClick={csv} disabled={!players?.length}>Download players</button>
        </div>
        {sure && <div role="alertdialog" className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4"><p className="text-sm text-white">{sure.text}</p><div className="mt-3 flex gap-2.5"><button className={red} onClick={() => run(sure.go)}>{sure.yes}</button><button className={plain} onClick={() => setSure(null)}>No, go back</button></div></div>}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      </div>

      {(a.status === 'checking' || a.status === 'finished') && (
        <div className={card}>
          <h3 className="text-lg font-black text-white">Fair play check</h3>
          <p className="text-sm text-slate-400 mt-1">{a.fair === 'done' ? checked + ' players checked. ' : 'Still checking: ' + checked + ' players done so far. '}A warning is not proof. Look at the games, and talk to the parent before you remove anyone.</p>
          {a.fair === 'done' && warnings.length === 0 && <p className="mt-3 text-sm text-emerald-300 font-bold">Nothing unusual found.</p>}
          <ul className="mt-3 space-y-3">{warnings.map((w) => (
            <li key={w.u} className="rounded-xl border border-slate-700 bg-slate-950/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-white">{w.n}{w.rank ? ' (place ' + w.rank + ')' : ''}</b>
                <span className={'rounded-lg px-2 py-1 text-xs font-bold ' + (w.level === 3 ? 'bg-rose-500/20 text-rose-200' : w.level === 2 ? 'bg-amber-400/20 text-amber-200' : 'bg-slate-700 text-slate-200')}>{w.level === 3 ? 'Very unusual' : w.level === 2 ? 'Please check' : 'Small sign'}</span></div>
              <ul className="mt-2 text-sm list-disc pl-5 space-y-1">{(w.why || []).map((x) => <li key={x}>{x}</li>)}</ul>
              <p className="mt-2 text-xs text-slate-400">{w.count} moves looked at. About {w.avg} seconds for a move.</p>
              <div className="mt-3 flex flex-wrap gap-2">{(w.games || []).slice(0, 5).map((g) => <button key={g.g} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm cursor-pointer" onClick={() => setGame({ gid: g.g, side: w.u })}>Game against {g.foe} ({g.match}%)</button>)}
                {a.status === 'checking' && (outIds.has(w.u) ? <button className={plain} disabled={busy} onClick={() => remove(w, true)}>Put back</button> : <button className={red} disabled={busy} onClick={() => remove(w)}>Remove</button>)}</div>
            </li>))}</ul>
          {game && <GameView key={game.gid} tid={a.tid} gid={game.gid} side={game.side} close={() => setGame(null)} />}
        </div>
      )}

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-black text-white">Players</h3><input className={input + ' max-w-xs'} placeholder="Find a name or phone number" value={find} onChange={(e) => setFind(e.target.value)} /></div>
        {!players ? <p className="mt-3 text-sm text-slate-400">Loading…</p> : shown.length === 0 ? <p className="mt-3 text-sm text-slate-400">{find ? 'Nobody found.' : 'Nobody has joined yet.'}</p> : (
          <div className="mt-3 overflow-x-auto"><table className="w-full text-sm text-left">
            <thead><tr className="text-xs text-slate-400 border-b border-slate-800">{['Place', 'Name', 'Phone', 'Points', 'Games', 'Won', 'Draw', 'Lost', 'Rating', ''].map((h) => <th key={h} className="py-2 pr-4 font-bold">{h}</th>)}</tr></thead>
            <tbody>{shown.slice(0, 300).map((p) => (
              <tr key={p.u} className={'border-b border-slate-800/70 ' + (p.out ? 'opacity-50' : '')}>
                <td className="py-2.5 pr-4 font-bold text-white">{p.out ? '–' : p.games ? p.rank : ''}</td><td className="pr-4 text-white">{p.full}{p.left ? ' (left)' : ''}</td>
                <td className="pr-4 whitespace-nowrap">{p.phone ? <a className="text-emerald-300 underline" href={'tel:' + p.phone}>{p.phone}</a> : 'none'}</td>
                <td className="pr-4 font-bold">{p.s}</td><td className="pr-4">{p.games}</td><td className="pr-4">{p.w}</td><td className="pr-4">{p.d}</td><td className="pr-4">{p.l}</td><td className="pr-4">{p.r}</td>
                <td>{['upcoming', 'live', 'checking'].includes(a.status) && (p.out ? <button className="text-emerald-300 underline cursor-pointer" disabled={busy} onClick={() => remove(p, true)}>Put back</button> : <button className="text-rose-300 underline cursor-pointer" disabled={busy} onClick={() => remove(p)}>Remove</button>)}</td>
              </tr>))}</tbody></table>
            {shown.length > 300 && <p className="mt-3 text-sm text-slate-400">The first 300 are shown. Use the search, or “Download players” for everyone.</p>}</div>
        )}
      </div>
    </div>
  );
}

/** Play through one game, seen from the side of the player who got the warning. */
function GameView({ tid, gid, side, close }: { tid: string; gid: string; side: string; close: () => void; key?: React.Key }) {
  const [g, setG] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  useEffect(() => { ask('game', { tid, gid }).then((r) => setG(r.game)).catch((e) => setError(e.message)); }, [tid, gid]);
  const moves: string[] = useMemo(() => (g?.moves ? g.moves.split(' ') : []), [g]);
  const times: string[] = useMemo(() => (g?.times ? g.times.split(' ') : []), [g]);
  const { board, san } = useMemo(() => {
    const c = new Chess(); let last = '';
    for (const u of moves.slice(0, at)) last = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;
    return { board: c.board(), san: last };
  }, [moves, at]);
  if (error) return <p className="mt-4 text-sm text-rose-300">{error}</p>;
  if (!g) return <p className="mt-4 text-sm text-slate-400">Loading the game…</p>;
  const flip = g.black.u === side;
  const rows = flip ? [...board].reverse().map((r) => [...r].reverse()) : board;
  const mark = at ? moves[at - 1] : '';
  const name = (x: number, y: number) => 'abcdefgh'[flip ? 7 - x : x] + (flip ? y + 1 : 8 - y);
  return (
    <div className="mt-4 rounded-xl border border-slate-700 p-4">
      <div className="flex items-center justify-between gap-3"><p className="text-sm text-white font-bold">{g.white.n} (white) against {g.black.n} (black)</p><button className={plain} onClick={close}>Close</button></div>
      <div className="mt-3 w-full max-w-[400px]"><div className="grid grid-cols-8 aspect-square">
        {rows.flatMap((r, y) => r.map((p, x) => { const q = name(x, y); return (
          <div key={q} className="aspect-square flex items-center justify-center" style={{ background: mark && (mark.startsWith(q) || mark.slice(2, 4) === q) ? '#cdd26a' : (x + y) % 2 ? '#b58863' : '#f0d9b5' }}>
            {p && <img src={'/pieces/' + p.color + p.type.toUpperCase() + '.svg'} alt={p.color + p.type} className="w-[88%] h-[88%]" />}
          </div>); }))}
      </div></div>
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <button className={plain} onClick={() => setAt(0)}>Start</button><button className={plain} onClick={() => setAt(Math.max(0, at - 1))}>Back</button>
        <button className={plain} onClick={() => setAt(Math.min(moves.length, at + 1))}>Next</button><button className={plain} onClick={() => setAt(moves.length)}>End</button>
        <span className="text-sm">{at ? 'Move ' + Math.ceil(at / 2) + ': ' + san + ', ' + (Number(times[at - 1] || 0) / 10).toFixed(1) + ' seconds' : 'Start position'}</span>
      </div>
    </div>
  );
}
