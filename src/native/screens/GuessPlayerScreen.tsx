import React, { useCallback, useEffect, useRef, useState } from 'react';
import { countStreakActivity } from '../streakActivity';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, Zap, UserSearch, ChevronRight, Lock, Eye, Trophy, Flame } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import {
  getDailyPlayerChallenge, checkPlayerGuessLogToday, submitPlayerGuess, getOrCreateUserProfile,
  getSuperstarKey, isSuperstarCompletedByUser, getAllCompletedSuperstars, deductUserEntryFee,
} from '../../lib/chessFirebase';
import type { PlayerGuessChallenge, UserProfile } from '../../types/chessPlay';
import { SEED_CHALLENGES } from '../../data/seedData';
import { haptics } from '../../lib/haptics';
import { Skeleton } from '../ui';
import { gameDayStr } from '../time';
import { GameHeader, SignInCard, BottomSheet, FeeRules, NotEnoughXpCard } from '../gameUi';

/**
 * App version of Guess the Player, played as a RUN (app only - the website still charges per superstar):
 *  - Pay the 150 XP entry fee ONCE (deductUserEntryFee) to start a run.
 *  - Keep guessing superstars. Each solve pays +150 / +100 / +75 XP by clues used (submitPlayerGuess, unchanged).
 *  - The run ends when a superstar is missed after all 3 clues. No extra XP is taken at that point
 *    (a miss is not sent to submitPlayerGuess, which would charge another 150 XP).
 * Challenge selection and name matching are the SAME as the website's GuessPlayerSection.
 */
const ENTRY_FEE = 150; // = GAME_XP_FEES['guess-player'].entryFee
const CLUE_XP = [150, 100, 75]; // = submitPlayerGuess's reward for 1 / 2 / 3 clues
const BLUR = [24, 12, 4];

type Status = 'playing' | 'won' | 'lost' | 'done';
type Result = { correct: boolean; xpDelta: number; alreadyCompleted: boolean };
type Run = { solved: number; xp: number };

/** Combining accent marks U+0300-U+036F (what NFD splits off "é" etc.) - same range as the website. */
const ACCENTS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');

/** Same matching rules as GuessPlayerSection.handleGuessSubmit. */
function isCorrectGuess(challenge: PlayerGuessChallenge, guess: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(ACCENTS, '').replace(/[^a-z0-9\s]/gi, ' ').replace(/\s+/g, ' ').trim();
  const g = norm(guess.toLowerCase().trim());
  const real = norm(challenge.name.toLowerCase().trim());
  if (g === real) return true;
  const aliases = (challenge.aliases || []).map((a) => a.toLowerCase().trim());
  if (aliases.some((a) => { const na = norm(a); return g === na || (g.length >= 3 && na === g); })) return true;
  const realTokens = real.split(/\s+/).filter((t) => t.length >= 2);
  const guessTokens = g.split(/\s+/).filter((t) => t.length >= 2);
  if (realTokens.some((t) => (t.length >= 3 && g === t) || (g.length >= 4 && t.includes(g)) || (t.length >= 4 && g.includes(t)))) return true;
  if (guessTokens.length > 0 && guessTokens.every((gt) => real.includes(gt))) return true;
  if (g.length >= 4 && (real.includes(g) || g.includes(real))) return true;
  return false;
}

/** The paid run survives leaving the screen or closing the app (kept on this phone only). */
const runKey = (uid: string) => `chessmed_guess_run_${uid}`;
function loadRun(uid: string): Run | null {
  try { const r = JSON.parse(localStorage.getItem(runKey(uid)) || 'null'); return r && typeof r.solved === 'number' ? r : null; } catch { return null; }
}
function saveRun(uid: string, run: Run | null) {
  try { if (run) localStorage.setItem(runKey(uid), JSON.stringify(run)); else localStorage.removeItem(runKey(uid)); } catch { /* ignore */ }
}

export default function GuessPlayerScreen() {
  const navigate = useNavigate();
  const { user, userProfile, loading: authLoading, refreshProfile } = usePlayAuth();
  const [challenge, setChallenge] = useState<PlayerGuessChallenge | null>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Status>('playing');
  const [clues, setClues] = useState(1);
  const [guess, setGuess] = useState('');
  const [wrong, setWrong] = useState<string[]>([]);
  const [shake, setShake] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [run, setRunState] = useState<Run | null>(null);
  const [completedKeys, setCompletedKeys] = useState<string[]>([]);
  const [allCompleted, setAllCompleted] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [ended, setEnded] = useState<Run | null>(null); // summary of the run that just ended
  const [sheetOpen, setSheetOpen] = useState(false);

  // Latest known profile. After paying the fee we must score against the NEW balance, even before the
  // context has refreshed - otherwise the next write would put the fee back.
  const profileRef = useRef<UserProfile | null>(userProfile);
  useEffect(() => { if (userProfile) profileRef.current = userProfile; }, [userProfile]);

  const setRun = (r: Run | null) => { setRunState(r); if (user) saveRun(user.uid, r); };
  useEffect(() => { if (user) setRunState(loadRun(user.uid)); }, [user?.uid]);

  /** Loads the next superstar to play: today's one, or the next one not solved yet. */
  const load = useCallback(async (after?: number) => {
    if (!user) { setLoading(false); return; }
    setLoading(true); setError(null); setWrong([]); setGuess(''); setResult(null); setSheetOpen(false); setClues(1);
    try {
      const today = gameDayStr();
      const solved = getAllCompletedSuperstars(user.uid, profileRef.current);
      setCompletedKeys(solved);
      const allSolved = SEED_CHALLENGES.length > 0 && SEED_CHALLENGES.every((c) => solved.includes(getSuperstarKey(c.name)));
      setAllCompleted(allSolved);

      let ch: PlayerGuessChallenge;
      let idx = 0;
      const unsolvedFrom = (start: number) => {
        for (let s = 0; s < SEED_CHALLENGES.length; s++) {
          const i = (start + s) % SEED_CHALLENGES.length;
          if (!solved.includes(getSuperstarKey(SEED_CHALLENGES[i].name))) return i;
        }
        return -1;
      };
      if (after !== undefined) {
        const next = unsolvedFrom(after + 1);
        idx = next === -1 ? (after + 1) % SEED_CHALLENGES.length : next;
        ch = { id: `seed_challenge_${idx}`, ...SEED_CHALLENGES[idx], date: today };
      } else {
        // Same first pick as GuessPlayerSection.loadChallenge.
        const daily = await getDailyPlayerChallenge(today);
        if (!daily) {
          idx = new Date().getDate() % SEED_CHALLENGES.length;
          ch = { id: `seed_challenge_${idx}`, ...SEED_CHALLENGES[idx], date: today };
        } else {
          ch = daily;
          const found = SEED_CHALLENGES.findIndex((c) => c.name.toLowerCase() === daily.name.toLowerCase());
          idx = found !== -1 ? found : 0;
        }
        const done = isSuperstarCompletedByUser(profileRef.current, user.uid, ch.name, ch.id) || solved.includes(getSuperstarKey(ch.name));
        if (done && !allSolved) {
          const next = unsolvedFrom(0);
          if (next !== -1) { idx = next; ch = { id: `seed_challenge_${next}`, ...SEED_CHALLENGES[next], date: today }; }
        }
      }
      setChallenge(ch);
      setIndex(idx);

      const key = getSuperstarKey(ch.name);
      if (isSuperstarCompletedByUser(profileRef.current, user.uid, key, ch.id) || solved.includes(key)) {
        setStatus('done'); setClues(3);
      } else {
        // An earlier miss does not lock a superstar in the app: a new run can try it again.
        const log = await checkPlayerGuessLogToday(user.uid, ch.id, ch.name);
        if (log && log.isCorrect) { setStatus('done'); setClues(3); setCompletedKeys((p) => (p.includes(key) ? p : [...p, key])); }
        else setStatus('playing');
      }
    } catch (e) {
      console.error('Guess the Player load failed:', e);
      setError('Connection issue - using a local challenge.');
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [user?.uid]);

  const ensureProfile = async (): Promise<UserProfile | null> => {
    if (profileRef.current || !user) return profileRef.current;
    try {
      const p = await getOrCreateUserProfile({ uid: user.uid, email: user.email || '', displayName: user.displayName, photoURL: user.photoURL });
      profileRef.current = p;
      refreshProfile().catch(() => {});
      return p;
    } catch { return null; }
  };

  /** Pays the entry fee once and starts a run. */
  const startRun = async () => {
    if (!user || paying) return;
    setPaying(true); setError(null);
    try {
      const profile = await ensureProfile();
      if (!profile) { setError('Your profile is still syncing. Please try again in a moment.'); return; }
      const r = await deductUserEntryFee(user.uid, profile, ENTRY_FEE, 'Guess the Player');
      if (!r.success) { haptics.error(); setError(`You need ${ENTRY_FEE} XP to start a run.`); return; }
      haptics.medium();
      profileRef.current = r.updatedProfile;
      setEnded(null);
      setRun({ solved: 0, xp: 0 });
      if (status !== 'playing') await load(index);
      countStreakActivity(user.uid).finally(() => refreshProfile().catch(() => {}));
    } catch (e) {
      console.error(e);
      setError('Could not start the run. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  const recordSolve = async () => {
    if (!challenge || !user) return;
    const profile = await ensureProfile();
    if (!profile) { setError('Your profile is still syncing. Please try again in a moment.'); return; }
    const r = await submitPlayerGuess(user.uid, profile, challenge, clues, true);
    profileRef.current = r.updatedProfile;
    const key = getSuperstarKey(challenge.name);
    setCompletedKeys((p) => (p.includes(key) ? p : [...p, key]));
    const xp = r.alreadyCompleted ? 0 : (r.log?.pointsAwarded ?? 0);
    const current = run || { solved: 0, xp: 0 };
    setRun({ solved: current.solved + 1, xp: current.xp + xp });
    setResult({ correct: true, xpDelta: xp, alreadyCompleted: !!r.alreadyCompleted });
    setStatus('won');
    setSheetOpen(true);
    refreshProfile().catch(() => {});
  };

  /** Missed after all 3 clues: the run is over. Nothing more is charged. */
  const endRun = () => {
    setEnded(run || { solved: 0, xp: 0 });
    setRun(null);
    setResult({ correct: false, xpDelta: 0, alreadyCompleted: false });
    setStatus('lost');
    setSheetOpen(true);
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!guess.trim() || !challenge || status !== 'playing' || submitting || !run) return;
    setSubmitting(true); setError(null);
    try {
      if (isCorrectGuess(challenge, guess)) {
        haptics.success();
        await recordSolve();
      } else {
        haptics.error();
        setShake(true); setTimeout(() => setShake(false), 400);
        const g = guess.trim();
        setWrong((w) => (w.includes(g) ? w : [...w, g]));
        setGuess('');
        if (clues === 3) endRun();
        else setError('Not quite. Unlock another clue for a bigger hint.');
      }
    } catch (err) {
      console.error(err);
      setError('Could not record your answer. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const unlockClue = () => {
    if (clues < 3 && status === 'playing') { haptics.selection(); setClues((c) => c + 1); setError(null); }
  };

  const nextSuperstar = () => { haptics.light(); load(index); };

  const header = (
    <GameHeader
      title="Guess the Player"
      subtitle={`${completedKeys.length} / ${SEED_CHALLENGES.length} superstars solved`}
      right={run ? (
        <span className="mr-2 px-3 py-1.5 rounded-full bg-fuchsia-400/10 border border-fuchsia-400/30 text-xs font-bold text-fuchsia-200 flex items-center gap-1">
          <Flame className="w-3.5 h-3.5" /> Run {run.solved}
        </span>
      ) : undefined}
    />
  );

  if (authLoading || (user && loading)) {
    return (
      <div className="pb-6">
        {header}
        <div className="px-4 space-y-3" aria-busy="true">
          <Skeleton className="h-64" /><Skeleton className="h-6 w-1/2" /><Skeleton className="h-16" /><Skeleton className="h-14" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <div className="pb-6">{header}<SignInCard game="Guess the Player" blurb="Pay 150 XP once, then name chess legends until you miss one." /></div>;
  }

  if (!challenge) {
    return <div className="pb-6">{header}<p className="mx-4 rounded-2xl border border-slate-800 p-4 text-sm text-slate-400">Couldn’t load a superstar. Check your connection and try again.</p></div>;
  }

  const points = userProfile?.points ?? 0;
  const revealed = status !== 'playing';
  const blur = revealed ? 0 : BLUR[clues - 1];

  // ---- No run yet: entry card (the fee is paid here, once per run) ----
  if (!run && !sheetOpen) {
    const lowXp = !!userProfile && points < ENTRY_FEE;
    return (
      <div className="pb-6">
        {header}
        {ended && (
          <div className="mx-4 mb-3 rounded-2xl p-4 bg-slate-900/80 border border-slate-800">
            <p className="text-sm text-slate-400">Last run</p>
            <p className="mt-0.5 text-lg font-bold text-white">{ended.solved} solved · <span className="text-emerald-300">+{ended.xp} XP</span></p>
          </div>
        )}
        {allCompleted ? (
          <div className="mx-4 rounded-2xl p-5 bg-green-500/10 border border-green-500/30 text-center">
            <Trophy className="w-10 h-10 mx-auto text-green-400" />
            <p className="mt-2 text-lg font-bold text-white">You’ve solved every superstar</p>
            <p className="mt-1 text-sm text-slate-300">No more XP to collect here. New legends are added over time.</p>
          </div>
        ) : lowXp ? (
          <NotEnoughXpCard fee={ENTRY_FEE} points={points} />
        ) : (
          <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
            <span className="w-12 h-12 rounded-xl bg-fuchsia-400/10 text-fuchsia-300 flex items-center justify-center"><UserSearch className="w-6 h-6" /></span>
            <p className="mt-3 text-lg font-bold text-white">Pay once, play until you miss</p>
            <p className="mt-1 text-sm text-slate-400">Name as many chess legends in a row as you can. Unlock clues if you’re stuck.</p>
            <div className="mt-4">
              <FeeRules rows={[
                { label: 'Entry fee (once per run)', value: `${ENTRY_FEE} XP`, tone: 'text-slate-100' },
                { label: 'Solve with 1 clue', value: `+${CLUE_XP[0]} XP`, tone: 'text-emerald-300' },
                { label: 'Solve with 2 clues', value: `+${CLUE_XP[1]} XP`, tone: 'text-emerald-300' },
                { label: 'Solve with 3 clues', value: `+${CLUE_XP[2]} XP`, tone: 'text-emerald-300' },
                { label: 'Miss after 3 clues', value: 'Run ends', tone: 'text-rose-300' },
              ]} />
            </div>
            <p className="mt-3 text-xs text-slate-500">You have {points.toLocaleString()} XP. Wrong guesses before the 3rd clue are free.</p>
            {error && <p className="mt-2 text-sm text-rose-300">{error}</p>}
            <button onClick={startRun} disabled={paying} className="native-press mt-4 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold disabled:opacity-60">
              {paying ? 'Starting…' : `Start run · ${ENTRY_FEE} XP`}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="pb-36">
      {header}

      {/* Photo */}
      <div className="mx-4 relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 aspect-square max-h-[46vh] w-[calc(100%-2rem)]">
        <img
          src={challenge.imageUrl}
          alt={revealed ? challenge.name : 'Mystery player'}
          className="w-full h-full object-cover transition-[filter] duration-500"
          style={{ filter: `blur(${blur}px)` }}
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-950/80 text-white">
          {revealed ? challenge.name : `Clue ${clues} of 3`}
        </span>
        {!revealed && <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-bold bg-green-500 text-slate-950">+{CLUE_XP[clues - 1]} XP</span>}
      </div>

      {/* Clue steps */}
      <div className="mx-4 mt-4 flex items-center gap-2" aria-label={`Clue ${clues} of 3`}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= clues ? 'bg-fuchsia-400' : 'bg-slate-800'}`} />
        ))}
      </div>
      <ul className="mx-4 mt-3 space-y-2">
        {challenge.clues.slice(0, 3).map((c, i) => {
          const open = revealed || i < clues;
          return (
            <li key={i} className={`flex gap-3 rounded-2xl p-3.5 border ${open ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-900/40 border-dashed border-slate-800'}`}>
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${open ? 'bg-fuchsia-400/15 text-fuchsia-300' : 'bg-slate-800 text-slate-500'}`}>{i + 1}</span>
              <p className={`text-sm leading-relaxed ${open ? 'text-slate-100' : 'text-slate-500'}`}>{open ? c : <span className="inline-flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Locked clue</span>}</p>
            </li>
          );
        })}
      </ul>

      {wrong.length > 0 && status === 'playing' && (
        <p className="mx-4 mt-3 text-xs text-slate-500">Tried: {wrong.join(', ')}</p>
      )}
      {error && <p className="mx-4 mt-3 text-sm text-rose-300">{error}</p>}

      {status === 'done' && (
        <p className="mx-4 mt-4 rounded-2xl p-3 bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-200">
          You’ve already solved {challenge.name}. Tap Next superstar to keep your run going.
        </p>
      )}

      {/* Bottom controls */}
      <div className="native-dock fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #0F172A 75%, rgba(15, 23, 42,0))' }}>
        {status === 'playing' ? (
          <form onSubmit={submit} className={shake ? 'native-shake' : ''}>
            <div className="flex gap-2">
              <input
                value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Type the player’s name"
                autoCapitalize="words" autoCorrect="off" enterKeyHint="go"
                className="flex-1 min-w-0 px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-white placeholder:text-slate-500 outline-none focus:border-green-500/60 text-base"
              />
              <button type="submit" disabled={!guess.trim() || submitting} className="native-press px-5 rounded-2xl bg-green-500 text-slate-950 font-extrabold disabled:opacity-40">
                {submitting ? '…' : 'Guess'}
              </button>
            </div>
            {clues < 3 ? (
              <button type="button" onClick={unlockClue} className="native-press mt-2 w-full py-3 rounded-2xl border border-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-1.5">
                <Eye className="w-4 h-4" /> Unlock clue {clues + 1} (reward drops to +{CLUE_XP[clues]} XP)
              </button>
            ) : (
              <p className="mt-2 text-center text-xs text-rose-300">Last clue: a wrong guess now ends your run.</p>
            )}
          </form>
        ) : status === 'done' && run ? (
          <button onClick={nextSuperstar} className="native-press w-full py-4 rounded-2xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
            Next superstar <ChevronRight className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      <BottomSheet open={sheetOpen && !!result} onClose={() => { setSheetOpen(false); if (result?.correct) nextSuperstar(); }}>
        {result && (
          <div className="text-center">
            {result.correct ? <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-400" /> : <XCircle className="w-14 h-14 mx-auto text-rose-400" />}
            <p className="mt-2 text-2xl font-extrabold text-white">{result.correct ? 'You got it!' : 'Run over'}</p>
            <p className="mt-1 text-slate-300">It was <b className="text-white">{challenge.name}</b>.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><Zap className="w-3.5 h-3.5 text-green-500" /> {result.correct ? 'This one' : 'Run XP'}</p>
                <p className="text-2xl font-extrabold text-emerald-300">+{result.correct ? result.xpDelta : (ended?.xp ?? 0)}</p>
              </div>
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
                <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><Flame className="w-3.5 h-3.5 text-fuchsia-300" /> Solved in run</p>
                <p className="text-2xl font-extrabold text-white">{result.correct ? (run?.solved ?? 0) : (ended?.solved ?? 0)}</p>
              </div>
            </div>
            {result.alreadyCompleted && <p className="text-xs text-slate-500 mt-2">Already solved before - no duplicate XP.</p>}
            {!result.correct && <p className="mt-3 text-sm text-slate-400">No extra XP was taken. Start a new run to keep playing.</p>}
            {result.correct ? (
              <button onClick={nextSuperstar} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold flex items-center justify-center gap-1">
                Next superstar <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={() => { haptics.light(); setSheetOpen(false); load(index); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-green-500 text-slate-950 font-bold">
                OK
              </button>
            )}
            <button onClick={() => { haptics.light(); setSheetOpen(false); navigate('/play-zone'); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">
              Back to games
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
