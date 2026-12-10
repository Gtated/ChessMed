import { useGuideIntro } from '../botVoice';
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
import { useStreakCalm } from '../streakCelebrationQueue';

/**
 * App version of Guess the Player, played as a RUN (app only - the website still charges per superstar):
 *  - Pay the 150 XP entry fee ONCE (deductUserEntryFee) to start a run.
 *  - Keep guessing superstars. Each solve pays +150 / +100 / +75 XP by clues used (submitPlayerGuess, unchanged).
 *  - The run ends when a superstar is missed after all 3 clues. No extra XP is taken at that point
 *    (a miss is not sent to submitPlayerGuess, which would charge another 150 XP).
 * Challenge selection is the SAME as the website's GuessPlayerSection.
 * Answering is a 3-option choice (app only; kids don't need to spell names): the real name + two other legends.
 * A wrong pick before the 3rd clue opens the next clue with NEW wrong options, so a miss never gives the
 * answer away; a wrong pick on the 3rd clue ends the run (same as before).
 */
const ENTRY_FEE = 150; // = GAME_XP_FEES['guess-player'].entryFee
const CLUE_XP = [150, 100, 75]; // = submitPlayerGuess's reward for 1 / 2 / 3 clues
const BLUR = [24, 12, 4];

type Status = 'playing' | 'won' | 'lost' | 'done';
type Result = { correct: boolean; xpDelta: number; alreadyCompleted: boolean };
type Run = { solved: number; xp: number };

const OPTIONS = 3;
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** Three buttons in random order: the real name and two other legends (not ones already picked wrongly). */
function makeOptions(answer: string, avoid: string[]): string[] {
  const pool = [...new Set(SEED_CHALLENGES.map((c) => c.name))].filter((n) => n.toLowerCase() !== answer.toLowerCase());
  const fresh = shuffle(pool.filter((n) => !avoid.includes(n)));
  const decoys = [...fresh, ...shuffle(pool.filter((n) => avoid.includes(n)))].slice(0, OPTIONS - 1);
  return shuffle([answer, ...decoys]);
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
  useGuideIntro('guess-01'); // first visit: the animal guide explains this screen
  const navigate = useNavigate();
  const { user, userProfile, loading: authLoading, refreshProfile } = usePlayAuth();
  const [challenge, setChallenge] = useState<PlayerGuessChallenge | null>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Status>('playing');
  const [clues, setClues] = useState(1);
  const [options, setOptions] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null); // briefly shows which button was tapped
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
  // Daily streak celebration: may show after a result / the run summary.
  useStreakCalm(status === 'won' || status === 'lost' || !!ended);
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
    setLoading(true); setError(null); setWrong([]); setPicked(null); setResult(null); setSheetOpen(false); setClues(1);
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
      setOptions(makeOptions(ch.name, []));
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

  const choose = async (name: string) => {
    if (!challenge || status !== 'playing' || submitting || !run) return;
    setSubmitting(true); setError(null); setPicked(name);
    try {
      if (name === challenge.name) {
        haptics.success();
        await recordSolve();
      } else {
        haptics.error();
        setShake(true); setTimeout(() => setShake(false), 400);
        const tried = wrong.includes(name) ? wrong : [...wrong, name];
        setWrong(tried);
        await new Promise((res) => setTimeout(res, 450)); // let the red button show for a moment
        if (clues === 3) endRun();
        else {
          // Free miss: open the next clue with different wrong options.
          setClues((c) => c + 1);
          setOptions(makeOptions(challenge.name, tried));
          setError('Not quite! Here is another clue.');
        }
      }
    } catch (err) {
      console.error(err);
      setError('Could not record your answer. Please try again.');
    } finally {
      setPicked(null);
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
      guide={['guess-01']}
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
            <p className="mt-1 text-sm text-slate-400">Pick the right legend from three names, as many in a row as you can. Unlock clues if you’re stuck.</p>
            <div className="mt-4">
              <FeeRules rows={[
                { label: 'Entry fee (once per run)', value: `${ENTRY_FEE} XP`, tone: 'text-slate-100' },
                { label: 'Solve with 1 clue', value: `+${CLUE_XP[0]} XP`, tone: 'text-emerald-300' },
                { label: 'Solve with 2 clues', value: `+${CLUE_XP[1]} XP`, tone: 'text-emerald-300' },
                { label: 'Solve with 3 clues', value: `+${CLUE_XP[2]} XP`, tone: 'text-emerald-300' },
                { label: 'Miss after 3 clues', value: 'Run ends', tone: 'text-rose-300' },
              ]} />
            </div>
            <p className="mt-3 text-xs text-slate-500">You have {points.toLocaleString()} XP. A wrong pick before the 3rd clue is free and opens the next clue.</p>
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
    <div className={status === 'playing' ? 'pb-[19rem]' : 'pb-36'}>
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
          <div className={shake ? 'native-shake' : ''}>
            <p className="mb-2 text-center text-xs font-semibold text-slate-400">Who is this player?</p>
            <div className="grid grid-cols-1 gap-2">
              {options.map((name) => {
                const right = picked === name && name === challenge.name;
                const bad = picked === name && name !== challenge.name;
                return (
                  <button key={name} onClick={() => choose(name)} disabled={submitting}
                    className={`native-press min-h-[52px] px-4 py-3 rounded-2xl border-2 font-bold text-[15px] leading-tight transition-colors ${right ? 'bg-emerald-500 border-emerald-400 text-slate-950' : bad ? 'bg-rose-500/20 border-rose-500 text-rose-200' : 'bg-slate-900 border-slate-700 text-white'}`}>
                    {name}
                  </button>
                );
              })}
            </div>
            {clues < 3 ? (
              <button type="button" onClick={unlockClue} disabled={submitting} className="native-press mt-2 w-full py-3 rounded-2xl border border-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-1.5">
                <Eye className="w-4 h-4" /> Unlock clue {clues + 1} (reward drops to +{CLUE_XP[clues]} XP)
              </button>
            ) : (
              <p className="mt-2 text-center text-xs text-rose-300">Last clue: a wrong pick now ends your run.</p>
            )}
          </div>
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
