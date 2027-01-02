// Same screens as in the app (src/native/tournament there). Change both.
/**
 * One screen for a whole tournament: details, "You are in", waiting room, live leaderboard, results.
 * While a game is on it shows the live board instead. What you see follows the tournament by itself.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, Check, Clock, Download, Hourglass, Star } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { haptics } from '../../lib/haptics';
import { usePlayAuth } from '../../context/PlayAuthContext';
import PlayAuthModal from '../../components/PlayAuthModal';
import { BottomSheet } from '../shell';
import { BackButton, useGoBack } from '../shell';
import { ScreenLoader } from '../ui/basics';
import { countStreakActivity } from '../progress/streakActivity';
import { keepAwake } from '../keepAwake';
import '../screens/arena.css';
import TournamentGame from './TournamentGame';
import {
  ask, clockText, dayText, fetchPage, gameTime, loadNext, nth, ServerNo, serverNow, timeText, untilText, useArena, useBoard, useMe, useNow, words,
  type Arena, type Me, type Row,
} from './tournamentApi';
import { WEB } from './where';
import { CARD, Face, Flame, GOLD, GREEN_BTN, Medal, metalOf, Name, PLAIN_BTN, SOFT, Trophy } from './parts';

const LOBBY_MS = 10 * 60_000;      // the waiting room opens 10 minutes before the start
const NO_NEW_GAMES = 2 * 60_000;   // same as the server (referee.js)
const LATE_JOIN = 3 * 60_000;

export default function TournamentScreen() {
  const { tid = '' } = useParams();
  const { user } = usePlayAuth();
  const uid = user?.uid ?? null;
  const a = useArena(tid);
  const me = useMe(tid, uid);
  const now = useNow();
  useEffect(() => { void ask('time').catch(() => {}); }, []); // learn the server's clock early

  // A game that just ended stays on the screen until its result card is done.
  const [closed, setClosed] = useState<string | null>(null);
  const shownGame = useRef<string | null>(null);
  if (me?.gid && me.gid !== closed) shownGame.current = me.gid;
  const gid = shownGame.current && shownGame.current !== closed ? shownGame.current : null;
  useEffect(() => { if (gid && uid) countStreakActivity(uid, !!user?.isAnonymous).catch(() => {}); }, [gid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (a === undefined || (uid && me === undefined)) return <ScreenLoader />;
  if (!a || a.status === 'deleted') return <Plain title="Tournament" text="This tournament isn’t here any more." />;
  if (a.status === 'cancelled') return <Plain title={a.name} text="This tournament was cancelled." />;
  if (gid && uid && me) return <TournamentGame key={gid} tid={tid} gid={gid} uid={uid} me={me} endsAt={a.endsAt || 0} onDone={() => setClosed(gid)} />;
  if (a.status === 'checking' || a.status === 'finished') return <Results a={a} me={me || null} />;
  const joined = !!me && !me.left && !me.out;
  if (!joined) return <Details a={a} now={now} out={!!me?.out} />;
  if (a.status === 'live') return <Lobby a={a} me={me!} now={now} />;
  return a.startsAt - now > LOBBY_MS ? <Joined a={a} me={me!} now={now} /> : <Waiting a={a} now={now} />;
}

const Top = ({ title, right }: { title: string; right?: React.ReactNode }) => (
  <header className="flex items-center gap-1 px-2 pt-2 pb-3">
    <BackButton /><h1 className="flex-1 min-w-0 text-xl font-extrabold text-white truncate">{title}</h1>{right}
  </header>
);
function Plain({ title, text }: { title: string; text: string }) {
  const back = useGoBack();
  return <div><Top title={title} /><div className="px-4 space-y-4"><p className={`${CARD} p-4 text-white`}>{text}</p><button onClick={back} className={PLAIN_BTN}>Go back</button></div></div>;
}
const startOf = (a: Arena) => `${dayText(a.startsAt)}, ${timeText(a.startsAt)}`;

/* ---------------------------------------------------------------------------------------------- before joining */
const Fact = ({ icon, name, one, two }: { icon: React.ReactNode; name: string; one: string; two: string }) => (
    <div className={`${CARD} p-3`}>
      <p className={`flex items-center gap-1.5 text-[13px] ${SOFT}`}><span className="text-[#a8e05f]">{icon}</span>{name}</p>
      <p className="mt-1 font-bold text-white leading-snug">{one}<br />{two}</p>
    </div>
  );

function Details({ a, now, out }: { a: Arena; now: number; out: boolean }) {
  const { user } = usePlayAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);
  const wants = useRef(false);
  const [rules, setRules] = useState(false);
  const t = gameTime(a);
  const late = a.status === 'live' && (a.endsAt || 0) - now < LATE_JOIN;

  const join = async (again = false) => {
    if (!user || user.isAnonymous) { wants.current = true; setSignIn(true); return; }
    setBusy(true); setError(null);
    try {
      await ask('join', { tid: a.tid }, 15000);
      haptics.success(); void loadNext(user.uid, true);
    } catch (e) {
      // Accounts made before phone numbers were needed: ask for it now (VerifyAccountGate), then join by itself.
      if (e instanceof ServerNo && e.code === 'need-phone' && !again) {
        await auth.currentUser?.getIdToken(true).catch(() => null); // maybe verified a moment ago
        window.dispatchEvent(new CustomEvent('chessmed:need-phone'));
      } else setError(words(e));
    } finally { setBusy(false); }
  };
  const joinRef = useRef(join); joinRef.current = join;
  // Tapped Join, then signed in: join without a second tap.
  useEffect(() => { if (user && !user.isAnonymous && wants.current) { wants.current = false; setSignIn(false); void joinRef.current(); } }, [user]);
  useEffect(() => {
    const ok = async () => { await auth.currentUser?.getIdToken(true).catch(() => null); void joinRef.current(true); };
    window.addEventListener('chessmed:phone-ok', ok);
    return () => window.removeEventListener('chessmed:phone-ok', ok);
  }, []);

  const rating = a.minRating && a.maxRating ? `${a.minRating} to ${a.maxRating}` : a.maxRating ? `Up to ${a.maxRating}` : a.minRating ? `${a.minRating} and above` : 'Open to all';
  return (
    <div className="pb-6">
      <Top title="Tournament" />
      <div className="px-4 space-y-3.5">
        <div className="flex items-center gap-3.5">
          <Trophy size={72} />
          <div className="min-w-0"><h2 className="text-[26px] leading-[30px] font-extrabold text-white">{a.name}</h2><p className="mt-1.5 font-bold text-[#ffd976]">{a.test ? 'Test tournament' : a.link ? 'Free entry, by invitation' : 'Free entry'}</p></div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Fact icon={<CalendarDays className="w-4 h-4" />} name={a.status === 'live' ? 'Running now' : 'Starts'} one={dayText(a.startsAt)} two={timeText(a.startsAt)} />
          <Fact icon={<Hourglass className="w-4 h-4" />} name="Length" one={`${a.minutes} minutes`} two="play many games" />
          <Fact icon={<Clock className="w-4 h-4" />} name="Each game" one={t.top} two={t.sub} />
          <Fact icon={<Star className="w-4 h-4" />} name="Rating" one={rating} two={a.minRating || a.maxRating ? 'tournament rating' : 'everyone can play'} />
        </div>
        {a.prizes.length > 0 && <Prizes prizes={a.prizes} />}
        <div className={`${CARD} px-4 py-3.5 text-sm text-white leading-relaxed`}>
          <h3 className="text-base font-extrabold">How points work</h3>
          <p className="mt-1">Win 2 points, draw 1, loss 0.</p><p>Win 2 in a row and your next wins count double.</p>
        </div>
        {error && <p role="alert" className="rounded-2xl bg-rose-950 border border-rose-500/50 px-4 py-3 text-white font-semibold">{error}</p>}
        {out ? <p className={`${CARD} p-4 text-white`}>You were removed from this tournament.</p>
          : late ? <p className={`${CARD} p-4 text-white`}>This tournament is almost over. Join the next one!</p>
          : <button onClick={() => { haptics.light(); void join(); }} disabled={busy} className={GREEN_BTN}>{busy ? 'Joining…' : a.status === 'live' ? 'Join now, free' : 'Join free'}</button>}
        <div className="flex items-center justify-between text-sm pt-1">
          <span className={SOFT}>{a.joined ? `${a.joined} player${a.joined === 1 ? '' : 's'} joined` : 'Be the first to join'}</span>
          <button onClick={() => setRules(true)} className="min-h-11 px-2 -mr-2 text-[#c5f277] underline underline-offset-2">Full rules</button>
        </div>
      </div>
      <Rules open={rules} close={() => setRules(false)} a={a} />
      <PlayAuthModal isOpen={signIn} onClose={() => { wants.current = false; setSignIn(false); }} />
    </div>
  );
}

function Prizes({ prizes }: { prizes: string[] }) {
  return (
    <div className="rounded-[20px] border-2 border-[#80502c] bg-[#58341c] px-3 py-4 text-white">
      <h3 className="mx-1 text-[17px] font-extrabold">Prizes</h3>
      <div className="mt-3 flex gap-1.5">
        {prizes.slice(0, 3).map((p, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 text-center"><Medal place={i + 1} /><p className="text-[15px] font-extrabold">{nth(i + 1)}</p><p className="text-xs leading-4 text-[#f0dcc4]">{p}</p></div>
        ))}
      </div>
      {prizes.length > 3 && <ul className="mt-3 mx-1 space-y-1 text-sm text-[#f0dcc4]">{prizes.slice(3).map((p, i) => <li key={i} className="flex gap-2"><b className="w-9 text-white">{nth(i + 4)}</b>{p}</li>)}</ul>}
      <p className="mt-3 text-center text-[13px] text-[#f0dcc4]">Everyone who plays gets a certificate</p>
    </div>
  );
}

function Rules({ open, close, a }: { open: boolean; close: () => void; a: Arena }) {
  const t = gameTime(a);
  const list = [
    'Entry is free. You don’t need to pay, spend XP or write a review.',
    a.link ? 'You need a ChessMed account. For children, a parent should agree.' : 'You need a ChessMed account with a phone number. For children, this should be a parent’s number, and a parent should agree.',
    `Each game: ${t.top} for each player, ${t.sub}. You play a new opponent after every game.`,
    'Make your first move within 30 seconds, or you lose that game.',
    'Win 2 points, draw 1, loss 0. After 2 wins in a row, points count double until you don’t win.',
    'No new games start in the last 2 minutes. A game that is already running still counts.',
    'If two players have the same points, the one who beat stronger opponents is placed higher.',
    'Play by yourself. Help from a person, a book or a computer is not allowed. Every game can be checked, and players who cheat are removed.',
    a.prizes.length ? 'Results are final after ChessMed has checked them. Winners are called on the phone number in their account.' : 'Results are final after ChessMed has checked them.',
    'This tournament is run by ChessMed. Google is not a sponsor and is not involved.',
  ];
  return (
    <BottomSheet open={open} onClose={close}>
      <h2 className="text-lg font-bold text-white">Tournament rules</h2>
      <ol className="mt-3 space-y-2.5 text-sm text-slate-200 list-decimal pl-5">{list.map((r) => <li key={r}>{r}</li>)}</ol>
      <button onClick={close} className={`${GREEN_BTN} mt-5`}>Got it</button>
    </BottomSheet>
  );
}

/* ------------------------------------------------------------------------------------------------ joined, waiting */
const Tick = ({ children }: { children: React.ReactNode }) => <li className="flex gap-2.5"><Check className="w-5 h-5 shrink-0 text-[#a8e05f]" strokeWidth={3} /><span>{children}</span></li>;

function Joined({ a, me, now }: { a: Arena; me: Me; now: number }) {
  const navigate = useNavigate();
  const [ask2, setAsk2] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const leave = async () => { setAsk2(false); try { await ask('leave', { tid: a.tid }); } catch (e) { setError(words(e)); } };
  return (
    <div className="pb-6">
      <Top title={a.name} />
      <div className="px-4 space-y-5">
        <div className="pt-3 flex flex-col items-center text-center">
          <Face p={me.p} n={me.n} size={120} className="ring-[5px] ring-[#7dd13b]" />
          <h2 className="mt-4 text-[30px] leading-9 font-extrabold text-white">You are in, {me.n}!</h2>
          <p className="mt-2 text-[#d3e8d7] leading-snug">{startOf(a)}{a.joined ? <><br />{a.joined} player{a.joined === 1 ? ' has' : 's have'} joined</> : null}</p>
        </div>
        <div className={`${GOLD} px-4 py-4 flex items-center justify-between text-white`}><span className="font-bold">Starts in</span><span className="text-[26px] font-extrabold text-[#ffd976] tabular-nums">{untilText(a.startsAt - now)}</span></div>
        <ul className={`${CARD} p-4 space-y-2.5 text-[15px] text-white`}>
          <Tick>{WEB ? 'Open this page again 5 minutes before the start.' : 'We will remind you 15 minutes before the start.'}</Tick><Tick>Play by yourself. No help from anyone or any computer.</Tick><Tick>Every game is checked for fair play.</Tick>
        </ul>
        {error && <p role="alert" className="text-rose-300">{error}</p>}
        <button onClick={() => { haptics.light(); navigate('/play-zone/arena'); }} className={GREEN_BTN}>Practise in the Arena</button>
        <button onClick={() => setAsk2(true)} className="w-full min-h-11 font-bold text-[#c5f277] underline underline-offset-2">I can’t play, take me out</button>
      </div>
      <BottomSheet open={ask2} onClose={() => setAsk2(false)}>
        <p className="text-lg font-bold text-white">Leave the tournament?</p><p className="mt-1 text-sm text-slate-300">You can join again any time before it starts.</p>
        <div className="mt-4 grid grid-cols-2 gap-3"><button onClick={() => setAsk2(false)} className="native-press h-12 rounded-xl bg-slate-800 text-white font-semibold">Stay</button><button onClick={leave} className="native-press h-12 rounded-xl bg-rose-600 text-white font-bold">Leave</button></div>
      </BottomSheet>
    </div>
  );
}

/** Tells the server "I'm here" every 20 seconds while `on`. Stops (and takes the name off the list) when the screen closes. */
function useHere(tid: string, on: boolean) {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    if (!on) return;
    let stop = false; let timer = 0;
    const beat = async () => {
      let fine = true;
      if (!document.hidden) { try { await ask('ready', { tid }); } catch { fine = false; } }
      if (stop) return;
      setOk(fine);
      timer = window.setTimeout(beat, fine ? 20_000 : 4000);
    };
    void beat();
    const vis = () => { window.clearTimeout(timer); if (document.hidden) void ask('pause', { tid }).catch(() => {}); else void beat(); };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; window.clearTimeout(timer); document.removeEventListener('visibilitychange', vis); void ask('pause', { tid }).catch(() => {}); };
  }, [tid, on]);
  return ok;
}

function Waiting({ a, now }: { a: Arena; now: number }) {
  const back = useGoBack();
  const left = a.startsAt - now;
  const ok = useHere(a.tid, left < 60_000);
  useEffect(() => { keepAwake(true); return () => keepAwake(false); }, []);
  return (
    <div className="pb-6">
      <Top title={a.name} />
      <div className="px-4 space-y-5">
        <div className={`${GOLD} mt-2 px-4 py-6 text-center text-white`}>
          <p className="font-bold">{left > 0 ? 'Starting in' : 'Starting now'}</p>
          <p className="text-[68px] leading-[72px] font-extrabold text-[#ffd976] tabular-nums">{left > 0 ? clockText(left) : '0:00'}</p>
          <p className="mt-1 text-sm text-[#e9f5ea]">{left > -20_000 ? 'Your first opponent comes automatically' : 'Getting the games ready. This can take a minute.'}</p>
        </div>
        {!ok && <NoNet />}
        {!!a.faces?.length && (
          <div className={`${CARD} p-4 text-white`}>
            <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-extrabold">Players</h2><span className="text-xl font-extrabold text-[#a8e05f]">{a.joined}</span></div>
            <div className="mt-4 grid grid-cols-4 gap-3.5">{a.faces.slice(0, 8).map((f, i) => <div key={i} className="flex flex-col items-center gap-1.5 text-[13px] font-semibold min-w-0"><Face p={f.p} n={f.n} size={54} /><span className="max-w-full truncate">{f.n}</span></div>)}</div>
            {(a.joined || 0) > 8 && <p className={`mt-3 text-center text-[13px] ${SOFT}`}>and {(a.joined || 0) - 8} more</p>}
          </div>
        )}
        <ul className={`${CARD} p-4 space-y-2 text-sm text-white`}><Tick>{WEB ? 'Keep this page open in front, and stay on good internet.' : 'Keep the app open and stay on good internet.'}</Tick><Tick>If the internet drops, come back. Your clock keeps running.</Tick></ul>
        <button onClick={back} className={PLAIN_BTN}>{WEB ? 'Go back' : 'Back to the app'}</button>
      </div>
    </div>
  );
}
const NoNet = () => <p role="status" className="rounded-2xl bg-rose-950 border border-rose-500/50 px-4 py-3 text-white font-bold">No internet. We keep trying…</p>;

/* ------------------------------------------------------------------------------------------ between games: leaderboard */
let seenMiss: string | null = null;
function Lobby({ a, me, now }: { a: Arena; me: Me; now: number }) {
  const board = useBoard(a.tid);
  const [resting, setResting] = useState(false);
  // Missed the first move: probably not looking at the phone. No new opponent until "Play again".
  const missed = me.last?.ns ? me.last.g : null;
  useEffect(() => { if (missed && missed !== seenMiss) { seenMiss = missed; setResting(true); } }, [missed]);
  const [since] = useState(serverNow);
  const left = (a.endsAt || 0) - now;
  const noMore = left <= Math.min(NO_NEW_GAMES, a.minutes * 6000);
  const searching = !resting && !noMore && !a.paused;
  const ok = useHere(a.tid, searching);
  useEffect(() => { keepAwake(true); return () => keepAwake(false); }, []);
  const last = me.last && me.last.r !== 'x' ? me.last : null;
  const head = last ? (last.r === 'w' ? `You won! ${last.pts} points` : last.r === 'd' ? `Draw. ${last.pts} point${last.pts === 1 ? '' : 's'}` : 'Good try!') : 'You are in!';
  const sub = a.paused ? 'The tournament is paused. Please wait.' : noMore ? 'No new games. The last ones are finishing.'
    : resting ? (missed ? 'You missed your first move. Tap “Play again” when you are ready.' : 'You are taking a break.')
    : now - since > 25_000 ? 'Still looking. Somebody will be free soon…' : 'Finding your next opponent…';
  return (
    <div className="pb-6">
      <Top title="Live leaderboard" right={<span className="pr-3 text-xl font-extrabold text-[#ffd976] tabular-nums">{left > 0 ? clockText(left) : '0:00'}</span>} />
      <div className="px-4 space-y-4">
        <div role="status" className={`rounded-[20px] p-4 flex items-center gap-3.5 ${searching ? 'bg-[#7dd13b] text-[#12290a]' : 'bg-[#1d4a31] text-white border border-[#537a60]'}`}>
          <Face p={me.p} n={me.n} size={52} />
          <div className="flex-1 min-w-0"><p className="text-lg font-extrabold leading-tight">{head}</p><p className="mt-0.5 text-sm font-semibold">{sub}</p></div>
        </div>
        {!ok && searching && <NoNet />}
        <Table rows={board?.top || []} me={me} />
        {board && <p className={`text-center text-sm ${SOFT}`}>{board.players} player{board.players === 1 ? '' : 's'}, {board.games} game{board.games === 1 ? '' : 's'} played</p>}
        {!noMore && <button onClick={() => { haptics.light(); setResting((r) => !r); }} className={resting ? GREEN_BTN : PLAIN_BTN}>{resting ? 'Play again' : 'Take a break'}</button>}
      </div>
    </div>
  );
}

const TableRow = ({ r, mine }: { r: Row; mine: boolean; key?: React.Key }) => (
  <li className={`flex items-center gap-3 h-14 px-3.5 ${mine ? 'bg-[#2c5f1c]' : 'bg-[#123a26]'}`}>
    <span className={`w-7 font-extrabold ${r.k <= 3 ? 'text-[#ffd976]' : SOFT}`}>{r.k}</span>
    <Face p={r.p} n={r.n} size={38} />
    <div className="flex-1 min-w-0 text-white"><p className="text-[15px] font-bold leading-tight flex"><Name n={mine ? `${r.n} (you)` : r.n} t={r.t} /></p><p className="text-xs text-[#d3e8d7]">{r.r}</p></div>
    {r.f >= 2 && <span className="flex items-center gap-1 text-[13px] font-bold text-[#ffc08a]"><Flame />{r.f} wins</span>}
    <span className="min-w-[30px] text-right text-xl font-extrabold text-white tabular-nums">{r.s}</span>
  </li>
);
function Table({ rows, me }: { rows: Row[]; me: Me | null }) {
  if (!rows.length) return <p className={`${CARD} p-4 text-center ${SOFT}`}>The leaderboard fills up as games finish.</p>;
  const inTop = !me || me.out || rows.some((r) => r.u === me.u);
  return (
    <ol className="list-none rounded-[18px] overflow-hidden border border-[#2f5f42] bg-[#2f5f42] space-y-px">
      {rows.map((r) => <TableRow key={r.u} r={r} mine={r.u === me?.u} />)}
      {!inTop && me?.rank ? <TableRow r={{ u: me.u, n: me.n, p: me.p, t: me.t, r: me.r, s: me.s, f: me.fire, g: me.games, k: me.rank }} mine /> : null}
    </ol>
  );
}

/* --------------------------------------------------------------------------------------------------------- results */
/** One step of the podium. */
function Stand({ r, place }: { r?: Row; place: number }) {
    if (!r) return <div className="flex-1" />;
    const first = place === 1;
    return (
      <div className="flex-1 min-w-0 flex flex-col items-center gap-2 text-white">
        <span className="rounded-full" style={{ boxShadow: `0 0 0 4px ${metalOf(place)}` }}><Face p={r.p} n={r.n} size={first ? 88 : 70} /></span>
        <span className="mt-0.5 max-w-full font-extrabold truncate">{r.n}</span>
        <div className="w-full rounded-t-2xl bg-[#58341c] border-t-4 flex flex-col items-center gap-1.5 pt-3" style={{ borderColor: metalOf(place), height: first ? 150 : place === 2 ? 112 : 98 }}>
          {first ? <Trophy size={56} /> : <Medal place={place} size={46} />}<span className="text-[15px] font-extrabold">{r.s} points</span>
        </div>
      </div>
    );
  }

function Results({ a, me }: { a: Arena; me: Me | null }) {
  const navigate = useNavigate();
  const { userProfile } = usePlayAuth();
  const [pages, setPages] = useState<Row[][]>([]);
  const [all, setAll] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const podium = a.podium || [];
  const more = async () => { const p = await fetchPage(a.tid, pages.length).catch(() => []); setPages((x) => [...x, p]); setAll(true); };
  const played = !!me && me.games > 0 && !me.out;
  const certificate = async () => {
    setBusy(true); setMsg(null);
    try {
      const { drawTournamentCertificate, saveCertificateToPhone, shareTournamentCertificate, formatCertDate } = await import('../progress/certificateShare');
      const c = {
        code: `T-${a.tid.slice(0, 6).toUpperCase()}-${me!.u.slice(0, 4).toUpperCase()}`, name: userProfile?.fullName || me!.n, title: a.name,
        date: formatCertDate(new Date(a.startsAt)), standing: me!.rank ? `and finished ${nth(me!.rank)} of ${a.joined || ''} players`.replace('  ', ' ') : 'and played with great spirit',
      };
      const data = drawTournamentCertificate(c);
      if (await saveCertificateToPhone(data, a.name)) setMsg(WEB ? 'Saved in your downloads.' : 'Saved in Files › Documents › ChessMed.'); else await shareTournamentCertificate(c, data);
    } catch { setMsg('That didn’t work. Please try again.'); } finally { setBusy(false); }
  };
  return (
    <div className="pb-6">
      <Top title="Results" />
      <div className="px-4">
        <h2 className="text-center text-[26px] leading-8 font-extrabold text-white">{a.name}</h2>
        <p className={`mt-1 text-center ${SOFT}`}>{a.joined || 0} players, {a.games || 0} games</p>
        {podium.length > 0 && <div className="mt-7 flex items-end gap-2"><Stand r={podium[1]} place={2} /><Stand r={podium[0]} place={1} /><Stand r={podium[2]} place={3} /></div>}
        {played && (
          <div className={`p-4 bg-[#2c5f1c] text-white flex items-center gap-3.5 ${podium.length ? 'rounded-b-[20px]' : 'mt-5 rounded-[20px]'}`}>
            {me!.rank && me!.rank <= 3 ? <Medal place={me!.rank} size={50} /> : <Face p={me!.p} n={me!.n} size={50} />}
            <div><p className="text-lg font-extrabold">{me!.rank ? `You came ${nth(me!.rank)}, ${me!.n}!` : 'Well played!'}</p>
              <p className="text-sm">{me!.games} game{me!.games === 1 ? '' : 's'}: {me!.w} win{me!.w === 1 ? '' : 's'}, {me!.d} draw{me!.d === 1 ? '' : 's'}, {me!.l} loss{me!.l === 1 ? '' : 'es'}</p></div>
          </div>
        )}
        <div className="mt-5 space-y-4">
          <p className={`${CARD} px-4 py-3.5 text-sm text-white leading-relaxed`}>{a.status === 'checking'
            ? `ChessMed is checking the games for fair play, so places can still change.${a.prizes.length ? ' Then we call the winners’ parents about the prizes.' : ''}`
            : `These results are final.${a.prizes.length ? ' We call the winners’ parents about the prizes.' : ''}`}</p>
          {played && a.status === 'finished' && <button onClick={certificate} disabled={busy} className={GREEN_BTN}><Download className="w-5 h-5" /> {busy ? 'One moment…' : 'Get my certificate'}</button>}
          {played && a.status === 'checking' && <p className={`text-center text-sm ${SOFT}`}>Your certificate will be here when the results are final.</p>}
          {msg && <p role="status" className="text-center text-sm font-semibold text-[#ffd976]">{msg}</p>}
          {all && <Table rows={pages.flat()} me={me} />}
          {(!all || (pages[pages.length - 1]?.length === 100)) && <button onClick={() => { haptics.light(); void more(); }} className={PLAIN_BTN}>{all ? 'Show more' : 'See everyone'}</button>}
          <button onClick={() => navigate('/')} className="w-full min-h-11 font-bold text-[#c5f277] underline underline-offset-2">Back to Home</button>
        </div>
      </div>
    </div>
  );
}
