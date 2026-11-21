import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, Zap, UserSearch, ChevronRight, ChevronLeft, Lock, Eye, Trophy } from 'lucide-react';
import { usePlayAuth } from '../../context/PlayAuthContext';
import {
  getDailyPlayerChallenge, checkPlayerGuessLogToday, submitPlayerGuess, getOrCreateUserProfile,
  getSuperstarKey, isSuperstarCompletedByUser, getAllCompletedSuperstars,
} from '../../lib/chessFirebase';
import type { PlayerGuessChallenge } from '../../types/chessPlay';
import { SEED_CHALLENGES } from '../../data/seedData';
import { haptics } from '../../lib/haptics';
import { Skeleton } from '../ui';
import { gameDayStr } from '../time';
import { GameHeader, SignInCard, BottomSheet, FeeRules } from '../gameUi';

/**
 * App version of Guess the Player. Challenge selection, name matching and scoring are the SAME as the
 * website's GuessPlayerSection; XP is applied only by submitPlayerGuess (150/100/75 XP by clues used,
 * -150 XP when the final guess fails). This screen never deducts XP itself. Mirror fixes in both files.
 */
const ENTRY_FEE = 150; // = submitPlayerGuess's entry fee
const CLUE_XP = [150, 100, 75]; // = submitPlayerGuess's reward for 1 / 2 / 3 clues
const BLUR = [24, 12, 4];

type Status = 'playing' | 'won' | 'lost' | 'done';
type Result = { correct: boolean; xpDelta: number; alreadyCompleted: boolean };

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
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [completedKeys, setCompletedKeys] = useState<string[]>([]);
  const [allCompleted, setAllCompleted] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Same selection steps as GuessPlayerSection.loadChallenge.
  const load = useCallback(async (indexToLoad?: number) => {
    if (!user) { setLoading(false); return; }
    setLoading(true); setError(null); setWrong([]); setGuess(''); setResult(null); setSheetOpen(false);
    try {
      const today = gameDayStr();
      const solved = getAllCompletedSuperstars(user.uid, userProfile);
      setCompletedKeys(solved);
      const allSolved = SEED_CHALLENGES.length > 0 && SEED_CHALLENGES.every((c) => solved.includes(getSuperstarKey(c.name)));
      setAllCompleted(allSolved);

      let ch: PlayerGuessChallenge;
      let idx = 0;
      if (indexToLoad !== undefined) {
        idx = (indexToLoad + SEED_CHALLENGES.length) % SEED_CHALLENGES.length;
        ch = { id: `seed_challenge_${idx}`, ...SEED_CHALLENGES[idx], date: today };
      } else {
        const daily = await getDailyPlayerChallenge(today);
        if (!daily) {
          idx = new Date().getDate() % SEED_CHALLENGES.length;
          ch = { id: `seed_challenge_${idx}`, ...SEED_CHALLENGES[idx], date: today };
        } else {
          ch = daily;
          const found = SEED_CHALLENGES.findIndex((c) => c.name.toLowerCase() === daily.name.toLowerCase());
          idx = found !== -1 ? found : 0;
        }
        const done = isSuperstarCompletedByUser(userProfile, user.uid, ch.name, ch.id) || solved.includes(getSuperstarKey(ch.name));
        if (done && !allSolved) {
          const next = SEED_CHALLENGES.findIndex((c) => !solved.includes(getSuperstarKey(c.name)));
          if (next !== -1) { idx = next; ch = { id: `seed_challenge_${next}`, ...SEED_CHALLENGES[next], date: today }; }
        }
      }
      setChallenge(ch);
      setIndex(idx);

      const key = getSuperstarKey(ch.name);
      if (isSuperstarCompletedByUser(userProfile, user.uid, key, ch.id) || solved.includes(key)) {
        setStatus('done'); setClues(3);
      } else {
        const log = await checkPlayerGuessLogToday(user.uid, ch.id, ch.name);
        if (log && log.isCorrect) { setStatus('done'); setClues(3); setCompletedKeys((p) => (p.includes(key) ? p : [...p, key])); }
        else if (log && !log.isCorrect) { setStatus('lost'); setClues(log.cluesRevealedCount || 3); }
        else { setStatus('playing'); setClues(1); }
      }
    } catch (e) {
      console.error('Guess the Player load failed:', e);
      setError('Connection issue - using a local challenge.');
    } finally {
      setLoading(false);
    }
  }, [user?.uid, userProfile]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [user?.uid]);

  const nextUnsolvedIndex = () => {
    for (let s = 1; s <= SEED_CHALLENGES.length; s++) {
      const i = (index + s) % SEED_CHALLENGES.length;
      if (!completedKeys.includes(getSuperstarKey(SEED_CHALLENGES[i].name))) return i;
    }
    return (index + 1) % SEED_CHALLENGES.length;
  };

  const record = async (correct: boolean) => {
    if (!challenge || !user) return;
    let profile = userProfile;
    if (!profile) {
      try {
        profile = await getOrCreateUserProfile({ uid: user.uid, email: user.email || '', displayName: user.displayName, photoURL: user.photoURL });
        await refreshProfile();
      } catch { /* handled below */ }
    }
    if (!profile) { setError('Your profile is still syncing. Please try again in a moment.'); return; }
    const r = await submitPlayerGuess(user.uid, profile, challenge, clues, correct);
    const key = getSuperstarKey(challenge.name);
    if (correct) setCompletedKeys((p) => (p.includes(key) ? p : [...p, key]));
    setResult({ correct, xpDelta: r.alreadyCompleted ? 0 : (r.log?.pointsAwarded ?? 0), alreadyCompleted: !!r.alreadyCompleted });
    setStatus(correct ? 'won' : 'lost');
    setSheetOpen(true);
    refreshProfile().catch(() => {});
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!guess.trim() || !challenge || status !== 'playing' || submitting) return;
    setSubmitting(true); setError(null);
    try {
      if (isCorrectGuess(challenge, guess)) {
        haptics.success();
        await record(true);
      } else {
        haptics.error();
        setShake(true); setTimeout(() => setShake(false), 400);
        const g = guess.trim();
        setWrong((w) => (w.includes(g) ? w : [...w, g]));
        setGuess('');
        if (clues === 3) await record(false); // final clue used: this was the last try (same as the website)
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

  const header = (
    <GameHeader
      title="Guess the Player"
      subtitle={`${completedKeys.length} / ${SEED_CHALLENGES.length} superstars solved`}
      right={challenge && !loading ? (
        <div className="flex">
          <button aria-label="Previous superstar" disabled={index <= 0} onClick={() => { haptics.light(); setStarted(false); load(index - 1); }} className="native-press w-10 h-10 rounded-full flex items-center justify-center text-slate-300 disabled:opacity-30"><ChevronLeft className="w-5 h-5" /></button>
          <button aria-label="Next superstar" disabled={index >= SEED_CHALLENGES.length - 1} onClick={() => { haptics.light(); setStarted(false); load(index + 1); }} className="native-press w-10 h-10 rounded-full flex items-center justify-center text-slate-300 disabled:opacity-30"><ChevronRight className="w-5 h-5" /></button>
        </div>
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
    return <div className="pb-6">{header}<SignInCard game="Guess the Player" blurb="Name the chess legend from the clues and earn up to 150 XP." /></div>;
  }

  if (!challenge) {
    return <div className="pb-6">{header}<p className="mx-4 rounded-2xl border border-slate-800 p-4 text-sm text-slate-400">Couldn’t load a superstar. Check your connection and try again.</p></div>;
  }

  const points = userProfile?.points ?? 0;
  const revealed = status !== 'playing';
  const blur = revealed ? 0 : BLUR[clues - 1];

  // ---- Entry: fee confirmation (no deduction here - see header comment) ----
  if (status === 'playing' && !started) {
    // Low XP only warns (same as the website) - the player can still play.
    const lowXp = !!userProfile && points < ENTRY_FEE;
    return (
      <div className="pb-6">
        {header}
        <div className="mx-4 rounded-2xl p-5 bg-slate-900/80 border border-slate-800">
          <span className="w-12 h-12 rounded-xl bg-fuchsia-400/10 text-fuchsia-300 flex items-center justify-center"><UserSearch className="w-6 h-6" /></span>
          <p className="mt-3 text-lg font-bold text-white">Who is this chess legend?</p>
          <p className="mt-1 text-sm text-slate-400">Read the clues, unlock more if you’re stuck, then type the name.</p>
          <div className="mt-4">
            <FeeRules rows={[
              { label: 'Entry fee', value: `${ENTRY_FEE} XP`, tone: 'text-slate-100' },
              { label: 'Solve with 1 clue', value: `+${CLUE_XP[0]} XP`, tone: 'text-emerald-300' },
              { label: 'Solve with 2 clues', value: `+${CLUE_XP[1]} XP`, tone: 'text-emerald-300' },
              { label: 'Solve with 3 clues', value: `+${CLUE_XP[2]} XP`, tone: 'text-emerald-300' },
              { label: 'Wrong after all 3 clues', value: `-${ENTRY_FEE} XP`, tone: 'text-rose-300' },
            ]} />
          </div>
          {lowXp ? (
            <div className="mt-3 rounded-xl p-3 bg-rose-500/10 border border-rose-500/25">
              <p className="text-sm font-semibold text-rose-200">Low XP: you have {points.toLocaleString()} XP</p>
              <p className="mt-1 text-xs text-slate-300">
                You can still play. Failing after all 3 clues takes up to {ENTRY_FEE} XP (your XP never goes below 0). Free games like Chess Basics and the Arena earn XP back.
              </p>
              <button onClick={() => { haptics.light(); navigate('/play-zone'); }} className="native-press mt-2 w-full py-2.5 rounded-lg border border-slate-600 text-slate-200 text-sm font-semibold">
                Earn XP in free games
              </button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">You have {points.toLocaleString()} XP. Wrong guesses before the 3rd clue cost nothing.</p>
          )}
          <button onClick={() => { haptics.medium(); setStarted(true); }} className="native-press mt-4 w-full py-3.5 rounded-xl bg-amber-400 text-slate-950 font-bold">
            Start · {ENTRY_FEE} XP entry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-36">
      {header}

      {allCompleted && (
        <div className="mx-4 mb-3 rounded-2xl p-3 bg-amber-400/10 border border-amber-400/30 flex items-center gap-2 text-sm text-amber-200">
          <Trophy className="w-4 h-4 shrink-0" /> You’ve mastered every superstar. No more XP to collect here.
        </div>
      )}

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
        {!revealed && <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950">+{CLUE_XP[clues - 1]} XP</span>}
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
          You’ve already solved {challenge.name}. Solved superstars can’t be replayed for XP.
        </p>
      )}

      {/* Bottom controls */}
      <div className="fixed left-0 right-0 z-50 px-4 pt-3" style={{ bottom: 'calc(64px + var(--sab, 0px))', background: 'linear-gradient(to top, #090d16 75%, rgba(9,13,22,0))' }}>
        {status === 'playing' ? (
          <form onSubmit={submit} className={shake ? 'native-shake' : ''}>
            <div className="flex gap-2">
              <input
                value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Type the player’s name"
                autoCapitalize="words" autoCorrect="off" enterKeyHint="go"
                className="flex-1 min-w-0 px-4 py-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-white placeholder:text-slate-500 outline-none focus:border-amber-400/60 text-base"
              />
              <button type="submit" disabled={!guess.trim() || submitting} className="native-press px-5 rounded-2xl bg-amber-400 text-slate-950 font-extrabold disabled:opacity-40">
                {submitting ? '…' : 'Guess'}
              </button>
            </div>
            {clues < 3 ? (
              <button type="button" onClick={unlockClue} className="native-press mt-2 w-full py-3 rounded-2xl border border-slate-700 text-slate-200 font-semibold flex items-center justify-center gap-1.5">
                <Eye className="w-4 h-4" /> Unlock clue {clues + 1} (reward drops to +{CLUE_XP[clues]} XP)
              </button>
            ) : (
              <p className="mt-2 text-center text-xs text-rose-300">Last clue: a wrong guess now costs {ENTRY_FEE} XP.</p>
            )}
          </form>
        ) : (
          <button onClick={() => { haptics.light(); setStarted(false); load(nextUnsolvedIndex()); }} className="native-press w-full py-4 rounded-2xl border border-slate-700 bg-slate-900 text-white font-bold flex items-center justify-center gap-1">
            Next superstar <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      <BottomSheet open={sheetOpen && !!result} onClose={() => setSheetOpen(false)}>
        {result && (
          <div className="text-center">
            {result.correct ? <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-400" /> : <XCircle className="w-14 h-14 mx-auto text-rose-400" />}
            <p className="mt-2 text-2xl font-extrabold text-white">{result.correct ? 'You got it!' : 'Out of clues'}</p>
            <p className="mt-1 text-slate-300">It was <b className="text-white">{challenge.name}</b>.</p>
            <div className="mt-4 rounded-2xl bg-slate-900 border border-slate-800 p-3">
              <p className="flex items-center justify-center gap-1 text-xs text-slate-400"><Zap className="w-3.5 h-3.5 text-amber-400" /> XP</p>
              <p className={`text-2xl font-extrabold ${result.xpDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{result.xpDelta >= 0 ? '+' : ''}{result.xpDelta}</p>
              {result.alreadyCompleted && <p className="text-xs text-slate-500 mt-1">Already solved before - no duplicate XP.</p>}
            </div>
            <button onClick={() => { haptics.light(); setStarted(false); load(nextUnsolvedIndex()); }} className="native-press mt-5 w-full py-3.5 rounded-xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-1">
              Next superstar <ChevronRight className="w-4 h-4" />
            </button>
            <button onClick={() => { haptics.light(); setSheetOpen(false); navigate('/play-zone'); }} className="native-press mt-2 w-full py-3 rounded-xl text-slate-300 font-semibold">
              Back to games
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
